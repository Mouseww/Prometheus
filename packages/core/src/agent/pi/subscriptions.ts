// Subscription sign-ins (Claude Pro/Max, ChatGPT, Codex, Copilot, SuperGrok, Kimi Code...): the vendor's own OAuth
// flow, run by PI's ModelRuntime. The credential lands in PI's auth.json, which is what makes the vendor's models
// available, so a sign-in here also works in the PI TUI and the other way round.
//
// A flow runs on the server; the UI polls its state. Whatever the vendor's flow wants from the user (open a page,
// type a device code, paste the code or address the page ends on, pick an option) is kept on the flow as state,
// and answers come back through `answer`.
import { randomUUID } from "node:crypto";
import { AppError, type SubscriptionInfo, type SubscriptionLoginState, type SubscriptionPrompt } from "@prometheus/protocol";

/** The parts of PI's AuthPrompt / AuthEvent a sign-in flow uses. Kept structural so tests need no PI. */
export type AuthPromptLike = { signal?: AbortSignal } & (
	| { type: "text" | "secret" | "manual_code"; message: string; placeholder?: string }
	| { type: "select"; message: string; options: readonly { id: string; label: string; description?: string }[] }
);

export type AuthEventLike =
	| { type: "info"; message: string; links?: readonly { url: string; label?: string }[] }
	| { type: "auth_url"; url: string; instructions?: string }
	| { type: "device_code"; userCode: string; verificationUri: string; intervalSeconds?: number; expiresInSeconds?: number }
	| { type: "progress"; message: string };

export interface AuthInteractionLike {
	signal?: AbortSignal;
	prompt(prompt: AuthPromptLike): Promise<string>;
	notify(event: AuthEventLike): void;
}

interface ProviderLike {
	id: string;
	name: string;
	auth?: { oauth?: { name: string; loginLabel?: string; isSubscription?: boolean } };
}

/** The slice of PI's ModelRuntime the sign-ins use. */
export interface OAuthRuntime {
	getProviders(): readonly ProviderLike[];
	getModels(providerId: string): readonly unknown[];
	isUsingOAuth(providerId: string): boolean;
	hasConfiguredAuth(providerId: string): boolean;
	login(providerId: string, type: "oauth", interaction: AuthInteractionLike, options?: { getDeviceId?: () => string }): Promise<unknown>;
	logout(providerId: string): Promise<void>;
	/** Re-reads a provider's model list (dynamic providers list what the account has). */
	refresh?(options: { providers: readonly string[] }): Promise<unknown>;
}

export interface SubscriptionLoginsOptions {
	runtime: OAuthRuntime;
	/** This installation's stable id; some vendors (OpenAI) register the app under it. */
	deviceId?: () => string;
	/** Called after a sign-in finishes or a sign-out, so model lists can refresh. */
	onChange?: () => void;
	/** How long a flow waits for the user before it fails. */
	timeoutMs?: number;
}

/** Vendors magpie signs in to come first, in its order; the rest follow by name. */
const PREFERRED_ORDER = ["anthropic", "openai-codex", "openai", "github-copilot", "google-gemini-cli", "google-antigravity", "xai", "kimi-coding"];
const DEFAULT_TIMEOUT_MS = 10 * 60_000;
/** A finished flow stays readable this long, for a UI that polls a little late. */
const KEEP_FINISHED_MS = 10 * 60_000;

interface PendingPrompt {
	id: string;
	prompt: SubscriptionPrompt;
	resolve: (value: string) => void;
	reject: (err: Error) => void;
}

interface Flow {
	state: SubscriptionLoginState;
	abort: AbortController;
	pending?: PendingPrompt;
	finishedAt?: number;
	timer?: ReturnType<typeof setTimeout>;
}

function toPrompt(p: AuthPromptLike): SubscriptionPrompt {
	if (p.type === "select") return { kind: "select", message: p.message, options: p.options.map((o) => ({ ...o })) };
	const kind = p.type === "manual_code" ? "code" : p.type;
	return { kind, message: p.message, ...(p.placeholder ? { placeholder: p.placeholder } : {}) };
}

function rank(id: string): number {
	const i = PREFERRED_ORDER.indexOf(id);
	return i === -1 ? PREFERRED_ORDER.length : i;
}

function errorText(err: unknown): string {
	return err instanceof Error ? err.message : String(err);
}

export class SubscriptionLogins {
	private readonly runtime: OAuthRuntime;
	private readonly deviceId?: () => string;
	private readonly onChange?: () => void;
	private readonly timeoutMs: number;
	private readonly flows = new Map<string, Flow>();

	constructor(options: SubscriptionLoginsOptions) {
		this.runtime = options.runtime;
		this.deviceId = options.deviceId;
		this.onChange = options.onChange;
		this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
	}

	list(): SubscriptionInfo[] {
		return this.runtime
			.getProviders()
			.filter((p) => p.auth?.oauth)
			.map((p): SubscriptionInfo => {
				const oauth = p.auth?.oauth as NonNullable<NonNullable<ProviderLike["auth"]>["oauth"]>;
				const signedIn = this.runtime.isUsingOAuth(p.id);
				return {
					id: p.id,
					name: oauth.name || p.name,
					...(oauth.loginLabel ? { loginLabel: oauth.loginLabel } : {}),
					subscription: oauth.isSubscription === true,
					signedIn,
					otherAuth: !signedIn && this.runtime.hasConfiguredAuth(p.id),
					models: this.runtime.getModels(p.id).length,
				};
			})
			.sort((a, b) => rank(a.id) - rank(b.id) || a.name.localeCompare(b.name));
	}

	start(provider: string): SubscriptionLoginState {
		if (!this.runtime.getProviders().some((p) => p.id === provider && p.auth?.oauth)) throw new AppError("notFound", { what: provider });
		this.prune();
		// One sign-in per vendor: a newer one replaces the older.
		for (const flow of this.flows.values()) if (flow.state.provider === provider && flow.state.status === "waiting") this.finish(flow, { status: "canceled" });

		const flow: Flow = { state: { id: randomUUID(), provider, status: "waiting" }, abort: new AbortController() };
		this.flows.set(flow.state.id, flow);
		flow.timer = setTimeout(() => this.finish(flow, { status: "failed", error: "The sign-in timed out; start it again." }), this.timeoutMs);
		flow.timer.unref?.();

		const interaction: AuthInteractionLike = {
			signal: flow.abort.signal,
			prompt: (p) => this.ask(flow, p),
			notify: (e) => this.note(flow, e),
		};
		const options = this.deviceId ? { getDeviceId: this.deviceId } : undefined;
		this.runtime.login(provider, "oauth", interaction, options).then(
			async () => {
				// A provider that lists the account's own models reads them now, before the pickers refresh.
				await this.runtime.refresh?.({ providers: [provider] }).catch(() => undefined);
				if (this.finish(flow, { status: "done" })) this.onChange?.();
			},
			(err: unknown) => this.finish(flow, flow.abort.signal.aborted ? { status: "canceled" } : { status: "failed", error: errorText(err) }),
		);
		return this.snapshot(flow);
	}

	status(id: string): SubscriptionLoginState {
		return this.snapshot(this.need(id));
	}

	answer(id: string, promptId: string, value: string): SubscriptionLoginState {
		const flow = this.need(id);
		const pending = flow.pending;
		// A stale answer (the prompt was already answered or withdrawn) is ignored rather than misapplied.
		if (pending && pending.id === promptId) {
			flow.pending = undefined;
			flow.state = { ...flow.state, prompt: undefined };
			pending.resolve(value);
		}
		return this.snapshot(flow);
	}

	cancel(id: string): SubscriptionLoginState {
		const flow = this.need(id);
		this.finish(flow, { status: "canceled" });
		return this.snapshot(flow);
	}

	async logout(provider: string): Promise<void> {
		for (const flow of this.flows.values()) if (flow.state.provider === provider && flow.state.status === "waiting") this.finish(flow, { status: "canceled" });
		await this.runtime.logout(provider);
		this.onChange?.();
	}

	/** Cancels every running flow, e.g. when the host shuts down. */
	dispose(): void {
		for (const flow of this.flows.values()) this.finish(flow, { status: "canceled" });
		this.flows.clear();
	}

	private need(id: string): Flow {
		const flow = this.flows.get(id);
		if (!flow) throw new AppError("notFound", { what: id });
		return flow;
	}

	private snapshot(flow: Flow): SubscriptionLoginState {
		return structuredClone(flow.state);
	}

	private ask(flow: Flow, p: AuthPromptLike): Promise<string> {
		if (flow.state.status !== "waiting") return Promise.reject(new Error("The sign-in is over."));
		// A flow asks one thing at a time; a new question withdraws the old one.
		flow.pending?.reject(new Error("Superseded by a newer prompt."));
		return new Promise<string>((resolve, reject) => {
			const pending: PendingPrompt = { id: randomUUID(), prompt: toPrompt(p), resolve, reject };
			flow.pending = pending;
			flow.state = { ...flow.state, prompt: { ...pending.prompt, id: pending.id } };
			// The vendor's flow withdraws a prompt when the browser came back on its own (callback beat the paste).
			p.signal?.addEventListener(
				"abort",
				() => {
					if (flow.pending !== pending) return;
					flow.pending = undefined;
					flow.state = { ...flow.state, prompt: undefined };
					reject(new Error("Prompt withdrawn."));
				},
				{ once: true },
			);
		});
	}

	private note(flow: Flow, e: AuthEventLike): void {
		if (flow.state.status !== "waiting") return;
		switch (e.type) {
			case "auth_url":
				flow.state = { ...flow.state, url: e.url, ...(e.instructions ? { instructions: e.instructions } : {}) };
				return;
			case "device_code":
				flow.state = {
					...flow.state,
					url: e.verificationUri,
					deviceCode: { userCode: e.userCode, verificationUri: e.verificationUri, ...(e.expiresInSeconds ? { expiresAt: Date.now() + e.expiresInSeconds * 1000 } : {}) },
				};
				return;
			case "info":
				flow.state = { ...flow.state, message: e.message, ...(e.links?.length ? { links: e.links.map((l) => ({ ...l })) } : {}) };
				return;
			case "progress":
				flow.state = { ...flow.state, message: e.message };
				return;
		}
	}

	/** Ends a flow once; returns whether this call was the one that ended it. */
	private finish(flow: Flow, end: { status: Exclude<SubscriptionLoginState["status"], "waiting">; error?: string }): boolean {
		if (flow.state.status !== "waiting") return false;
		if (flow.timer) clearTimeout(flow.timer);
		const pending = flow.pending;
		flow.pending = undefined;
		flow.state = { ...flow.state, status: end.status, prompt: undefined, ...(end.error ? { error: end.error } : {}) };
		flow.finishedAt = Date.now();
		if (end.status !== "done") flow.abort.abort();
		pending?.reject(new Error("The sign-in is over."));
		return true;
	}

	private prune(): void {
		const now = Date.now();
		for (const [id, flow] of this.flows) if (flow.finishedAt && now - flow.finishedAt > KEEP_FINISHED_MS) this.flows.delete(id);
	}
}
