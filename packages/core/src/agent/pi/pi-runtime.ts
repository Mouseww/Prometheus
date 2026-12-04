// PiRuntime: the in-process PI agent behind the AgentRuntime interface. Owns everything PI-specific that
// used to sit in host.ts: the ModelRuntime, resource loading, session creation and native storage.
import { readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import {
	createAgentSession,
	createCodemodeExtension,
	createMcpExtension,
	createToolSearchExtension,
	DefaultResourceLoader,
	getAgentDir,
	type InlineExtension,
	ModelRuntime,
	SessionManager,
	SettingsManager,
	VERSION as PI_VERSION,
} from "@earendil-works/pi-coding-agent";
import { parsePiModels, toProviderConfig } from "@bambao/gateway";
import { AppError, encodeError, type ModelInfo, type UsageStats } from "@bambao/protocol";
import { createPiRunner, type SubagentRuntime } from "@bambao/subagents";
import { oversizedImageGuard, skipPiImageAutoResize } from "../../images.ts";
import type { PermissionGate } from "../../permission-gate.ts";
import { pluginBuilderExtension } from "../../plugin-tool.ts";
import type { Runtime } from "../../runtime.ts";
import { UsageIndex } from "../../usage.ts";
import type { AgentRuntime, GatewayChoice, NativeSessionInfo, ResumeInit, RuntimeHealth, RuntimeSession, SessionInit, SessionRef } from "../types.ts";
import { PendingForks } from "./forks.ts";
import { SessionScanner } from "./session-scan.ts";
import { applyCompactPercent, DEFAULT_COMPACT_PERCENT } from "./compaction.ts";
import { raiseRetryBudget } from "./retry.ts";
import { PiRuntimeSession } from "./pi-session.ts";
import { SubscriptionLogins } from "./subscriptions.ts";
import { geminiCliProvider } from "./gemini-cli/provider.ts";
import { antigravityProvider } from "./antigravity/provider.ts";

// Mirrors PI's CLI built-ins (main() adds them for the TUI); names keep `builtin:<name>` settings working.
const builtInExtensions: InlineExtension[] = [
	{ name: "codemode", factory: createCodemodeExtension(), replaceable: true, builtin: true },
	{ name: "tool-search", factory: createToolSearchExtension(), replaceable: true, builtin: true },
	{ name: "mcp", factory: createMcpExtension(), replaceable: true, builtin: true },
];

/** How long package/skill discovery results are shared between sessions opened close together. */
const DISCOVERY_TTL_MS = 10_000;

export interface PiRuntimeOptions {
	/** The bootstrapped Bambao runtime: plugins, dynamic extension and gateway config. */
	runtime: Runtime;
	/** Working directory for host-level settings. */
	cwd: string;
}

export class PiRuntime implements AgentRuntime {
	readonly kind = "pi" as const;
	readonly modelRuntime: ModelRuntime;
	readonly agentDir: string;
	private readonly runtime: Runtime;
	private readonly cwd: string;
	private registered = new Set<string>();
	private settingsManager: SettingsManager | undefined;
	/** Managers of forked sessions that have not been resumed yet; dropped when the session that made them is disposed. */
	private readonly forks = new PendingForks();
	private subscriptions: SubscriptionLogins | undefined;

	private constructor(options: PiRuntimeOptions, agentDir: string, modelRuntime: ModelRuntime) {
		this.runtime = options.runtime;
		this.cwd = options.cwd;
		this.agentDir = agentDir;
		this.modelRuntime = modelRuntime;
	}

	static async start(options: PiRuntimeOptions): Promise<PiRuntime> {
		const agentDir = getAgentDir();
		// Shares PI's auth.json/models.json so `/login` credentials from the TUI work here too.
		const modelRuntime = await ModelRuntime.create({ authPath: join(agentDir, "auth.json"), modelsPath: join(agentDir, "models.json") });
		// Subscriptions PI does not carry itself (it dropped Gemini CLI and Antigravity in 0.71); a failure only loses that vendor.
		const own: [string, () => Parameters<typeof modelRuntime.registerNativeProvider>[0]][] = [
			["Gemini CLI", () => geminiCliProvider(modelRuntime.getModels("google"))],
			["Antigravity", () => antigravityProvider()],
		];
		for (const [name, make] of own) {
			try {
				modelRuntime.registerNativeProvider(make());
			} catch (err) {
				console.warn(`[prometheus] ${name} provider unavailable: ${err instanceof Error ? err.message : err}`);
			}
		}
		const runtime = new PiRuntime(options, agentDir, modelRuntime);
		runtime.prewarm();
		return runtime;
	}

	/**
	 * Does the slow first-time work in the background, so the first chat the user opens and the first visit to the
	 * statistics page are not the ones that pay for it: loading PI's extension code and scanning skills, and building
	 * the usage index of existing transcripts. Failures are ignored; the real calls then do the work themselves.
	 */
	private prewarm(): void {
		const timer = setTimeout(() => {
			// Opening a chat waits for this instead of repeating it: two loaders loading the same extension code at once
			// would both block the event loop, which is the stutter the warm-up is meant to prevent.
			this.warming = (async () => {
				try {
					const loader = new DefaultResourceLoader({ cwd: this.cwd, agentDir: this.agentDir, extensionFactories: builtInExtensions });
					const restore = this.withDiscoveryCache(loader, this.cwd);
					try {
						await loader.reload();
					} finally {
						restore();
					}
				} catch {
					// Nothing to warm.
				}
			})();
			// The usage index reads in slices and yields between them, so it can run alongside whatever the user does.
			void this.warming.then(() => this.collectUsage(0)).catch(() => undefined);
		}, 300);
		timer.unref?.();
	}

	private warming: Promise<void> | undefined;

	get version(): string {
		return PI_VERSION;
	}

	async probe(): Promise<RuntimeHealth> {
		return { available: true, version: PI_VERSION };
	}

	// ---------- models & gateways ----------

	async listModels(gateway: GatewayChoice): Promise<ModelInfo[]> {
		const models = await this.modelRuntime.getAvailable();
		return models
			.filter((m) => gateway.mode === "native" || m.provider === gateway.gatewayId)
			.map(
				(m): ModelInfo => ({
					provider: m.provider,
					id: m.id,
					name: m.name,
					reasoning: Boolean(m.reasoning),
					vision: Array.isArray(m.input) && m.input.includes("image"),
					contextWindow: m.contextWindow,
				}),
			);
	}

	getModel(provider: string, id: string): ReturnType<ModelRuntime["getModel"]> {
		return this.modelRuntime.getModel(provider, id);
	}

	getModels(): ReturnType<ModelRuntime["getModels"]> {
		return this.modelRuntime.getModels();
	}

	completeSimple(...args: Parameters<ModelRuntime["completeSimple"]>): ReturnType<ModelRuntime["completeSimple"]> {
		return this.modelRuntime.completeSimple(...args);
	}

	streamSimple(...args: Parameters<ModelRuntime["streamSimple"]>): ReturnType<ModelRuntime["streamSimple"]> {
		return this.modelRuntime.streamSimple(...args);
	}

	/** Ids of the Bambao gateways currently registered as PI providers. */
	get registeredGateways(): ReadonlySet<string> {
		return this.registered;
	}

	/** Gateways declared in the PI agent's own models.json (the file PI's /login and manual setups use). */
	async readPiGateways(): Promise<ReturnType<typeof parsePiModels>> {
		let raw: string;
		try {
			raw = await readFile(join(this.agentDir, "models.json"), "utf8");
		} catch {
			return [];
		}
		const auth = await readFile(join(this.agentDir, "auth.json"), "utf8").then(
			(a) => {
				try {
					return JSON.parse(a) as unknown;
				} catch {
					return undefined;
				}
			},
			() => undefined,
		);
		try {
			return parsePiModels(JSON.parse(raw), process.env, auth);
		} catch {
			throw new AppError("catalogInvalid");
		}
	}

	/** Registers the enabled Bambao gateways as PI providers and drops the ones that went away. */
	syncGateways(): void {
		const next = new Set<string>();
		for (const g of this.runtime.config.gateways()) {
			if (g.enabled === false) continue;
			try {
				const config = toProviderConfig(g);
				this.modelRuntime.registerProvider(g.id, config as Parameters<ModelRuntime["registerProvider"]>[1]);
				next.add(g.id);
			} catch (err) {
				console.warn(`[prometheus] 网关注册失败 ${g.id}: ${err instanceof Error ? err.message : err}`);
			}
		}
		for (const id of this.registered) if (!next.has(id)) this.modelRuntime.unregisterProvider(id);
		this.registered = next;
	}

	/** OAuth sign-ins to subscription vendors; their credentials go into PI's auth.json like the TUI's `/login`. */
	subscriptionLogins(onChange: () => void): SubscriptionLogins {
		this.subscriptions ??= new SubscriptionLogins({ runtime: this.modelRuntime, deviceId: () => this.settings().getOrCreateDeviceId(), onChange });
		return this.subscriptions;
	}

	/** Cancels sign-ins still waiting for the browser. */
	disposeSubscriptions(): void {
		this.subscriptions?.dispose();
	}

	// ---------- host-level settings ----------

	private settings(): SettingsManager {
		this.settingsManager ??= SettingsManager.create(this.cwd, this.agentDir);
		return this.settingsManager;
	}

	autoCompaction(): boolean {
		return this.settings().getCompactionEnabled();
	}

	/** Compaction threshold in percent of the context window; the built-in default when unset. */
	compactPercent(): number {
		const set = this.runtime.config.get().compactPercent;
		return set >= 1 ? set : DEFAULT_COMPACT_PERCENT;
	}

	async setAutoCompaction(enabled: boolean): Promise<void> {
		this.settings().setCompactionEnabled(enabled);
		await this.settings().flush();
	}

	// ---------- sessions ----------

	private readonly discovery = new Map<string, { at: number; value: unknown }>();

	/** Forgets what resource discovery found, so the next session sees new or removed skills and packages at once. */
	invalidateDiscovery(): void {
		this.discovery.clear();
	}

	/**
	 * Opening a chat builds a loader that scans packages and every skill folder (~150 ms on a warm disk), and each switch,
	 * fork and resend does it again for the same folders. For the loader's first `reload()` only, the two pure scans
	 * (package resolution, skill loading) are answered from a short-lived shared copy; later reloads of that loader
	 * (`refreshTools`) use PI's own code again. Anything unexpected in PI's internals just leaves the loader untouched.
	 */
	private withDiscoveryCache(loader: DefaultResourceLoader, cwd: string): () => void {
		const l = loader as unknown as {
			packageManager?: { resolve?: (...a: unknown[]) => Promise<unknown> };
			updateSkillsFromPaths?: (paths: string[], meta: unknown) => void;
			skills?: unknown;
			skillDiagnostics?: unknown;
		};
		const pm = l.packageManager;
		if (typeof pm?.resolve !== "function" || typeof l.updateSkillsFromPaths !== "function") return () => {};
		const fresh = (key: string) => {
			const hit = this.discovery.get(key);
			return hit && Date.now() - hit.at < DISCOVERY_TTL_MS ? hit : undefined;
		};
		const resolve = pm.resolve.bind(pm);
		const updateSkills = l.updateSkillsFromPaths.bind(loader);
		pm.resolve = (...args: unknown[]) => {
			if (args.length) return resolve(...args);
			const key = `resolve\0${cwd}`;
			const hit = fresh(key);
			if (hit) return hit.value as Promise<unknown>;
			const pending = resolve();
			this.discovery.set(key, { at: Date.now(), value: pending });
			pending.catch(() => this.discovery.delete(key));
			return pending;
		};
		l.updateSkillsFromPaths = (paths, meta) => {
			const key = `skills\0${cwd}\0${JSON.stringify(paths)}`;
			const hit = fresh(key)?.value as { skills: unknown; diagnostics: unknown } | undefined;
			if (hit) {
				l.skills = hit.skills;
				l.skillDiagnostics = hit.diagnostics;
				return;
			}
			updateSkills(paths, meta);
			this.discovery.set(key, { at: Date.now(), value: { skills: l.skills, diagnostics: l.skillDiagnostics } });
		};
		return () => {
			delete (pm as { resolve?: unknown }).resolve;
			delete (l as { updateSkillsFromPaths?: unknown }).updateSkillsFromPaths;
		};
	}

	/** One loader per session: its extension runtime is invalidated when that session is disposed or reloaded, so sharing it would break sibling sessions. */
	private async loader(cwd: string, gate: PermissionGate, subagents: SubagentRuntime | undefined): Promise<DefaultResourceLoader> {
		// Read the current caps first: the tool description states them, and it is built with the extension.
		await subagents?.currentLimits();
		await this.warming;
		const loader = new DefaultResourceLoader({
			cwd,
			agentDir: this.agentDir,
			// PI's own built-ins (MCP client, codemode, tool search) come first, as in the TUI.
			extensionFactories: [...builtInExtensions, oversizedImageGuard as never, this.runtime.dynamicExtension(), pluginBuilderExtension(this.runtime.plugins), gate.extension(), ...(subagents ? [subagents.extension()] : [])],
			// The app has its own `subagent` tool; the pi-subagents package would register a second one under the same name.
			extensionsOverride: (base) => ({ ...base, extensions: base.extensions.filter((x) => !/pi-subagents/i.test(`${x.path} ${x.resolvedPath}`)) }),
		});
		const restore = this.withDiscoveryCache(loader, cwd);
		try {
			await loader.reload();
		} finally {
			restore();
		}
		return loader;
	}

	/**
	 * Runner for subagents that use PI. It inherits model and thinking level from the parent chat, read
	 * lazily because the parent session does not exist yet when its subagent runtime is built.
	 */
	subagentRunner(parent: () => RuntimeSession | undefined): ReturnType<typeof createPiRunner> {
		return createPiRunner({
			modelRuntime: this.modelRuntime,
			agentDir: this.agentDir,
			parentModel: () => {
				const s = parent();
				return s instanceof PiRuntimeSession ? s.inherited().model : undefined;
			},
			parentThinking: () => {
				const s = parent();
				return s instanceof PiRuntimeSession ? s.inherited().thinking : undefined;
			},
		});
	}

	create(init: SessionInit): Promise<RuntimeSession> {
		const manager = SessionManager.create(init.cwd);
		// A conversation continued from another runtime becomes real PI history: plain user text and assistant text, no tool traffic.
		for (const m of init.history ?? []) {
			const msg = m as any;
			if (msg.role === "user") {
				const content = typeof msg.content === "string" ? msg.content : (msg.content ?? []).filter((b: any) => b.type === "text");
				if (typeof content === "string" ? content.trim() : content.length) manager.appendMessage({ role: "user", content, timestamp: msg.timestamp } as never);
			} else if (msg.role === "assistant") {
				const content = (msg.content ?? []).filter((b: any) => b.type === "text" && String(b.text ?? "").trim());
				if (content.length) manager.appendMessage({ ...msg, content, stopReason: "stop" } as never);
			}
		}
		return this.attach(manager, init);
	}

	async resume(ref: SessionRef, init: ResumeInit): Promise<RuntimeSession> {
		const forked = this.forks.take(ref.id);
		if (forked) {
			return this.attach(forked, init);
		}
		if (!ref.path) throw new AppError("sessionNotFound", { id: ref.id });
		return this.attach(SessionManager.open(ref.path), init);
	}

	private async attach(sessionManager: SessionManager, init: ResumeInit): Promise<PiRuntimeSession> {
		const cwd = sessionManager.getCwd();
		const { permission: gate, ui: bridge, subagents, hooks } = init;
		const settingsManager = SettingsManager.create(cwd, this.agentDir);
		// PI auto-resize needs Photon WASM. A failed load drops every picture with
		// "Image omitted: could not be resized". The web UI already shrinks attachments.
		skipPiImageAutoResize(settingsManager);
		raiseRetryBudget(settingsManager);
		const { session } = await createAgentSession({
			cwd,
			agentDir: this.agentDir,
			modelRuntime: this.modelRuntime,
			sessionManager,
			settingsManager,
			resourceLoader: await this.loader(cwd, gate, subagents),
		});
		const adapter = new PiRuntimeSession({
			session,
			modelRuntime: this.modelRuntime,
			gate,
			hooks,
			notifyError: (message) => bridge.context().notify(message, "error"),
			keepFork: (manager) => this.forks.keep(session.sessionId, manager),
			onDispose: () => this.forks.dropFrom(session.sessionId),
			onModelChanged: (window) => applyCompactPercent(settingsManager, this.compactPercent(), window),
		});
		// The threshold is a share of this model's window, so it is set after the session knows its model.
		applyCompactPercent(settingsManager, this.compactPercent(), session.model?.contextWindow ?? 0);
		hooks?.created?.(adapter);
		subagents?.restore(session.messages);
		gate.ask = (prompt, signal) => bridge.askPermission(prompt, signal);
		gate.onModeChange = (mode) => {
			bridge.auto = mode === "auto";
			if (bridge.auto) bridge.autoResolvePending();
			adapter.onPermissionMode(mode);
		};
		await session.bindExtensions({
			uiContext: bridge.context(),
			mode: "rpc",
			onError: (err) => bridge.context().notify(encodeError(new AppError("extensionError", { error: String(err.error) })), "error"),
		});
		return adapter;
	}

	// ---------- native storage ----------

	private listing: Promise<NativeSessionInfo[]> | undefined;

	/** Concurrent callers share one directory scan: every run start/settle asks for the list, and each scan parses every session file. */
	listNative(opts?: { since?: number; match?: (cwd: string) => boolean; keep?: ReadonlySet<string> }): Promise<NativeSessionInfo[]> {
		// Narrowed scans are cheap (cached) and differ per caller, so only the full listing is shared.
		if (opts && (opts.since !== undefined || opts.match)) return this.scanNative(opts);
		this.listing ??= this.scanNative(opts).finally(() => {
			this.listing = undefined;
		});
		return this.listing;
	}

	private scanner: SessionScanner | undefined;

	private get sessionScanner(): SessionScanner {
		this.scanner ??= new SessionScanner(join(this.agentDir, "sessions"), join(this.runtime.dataDir, "cache", "pi-session-scan.json"));
		return this.scanner;
	}

	private async scanNative(opts?: { since?: number; match?: (cwd: string) => boolean; keep?: ReadonlySet<string> }): Promise<NativeSessionInfo[]> {
		return this.sessionScanner.scan(opts);
	}

	findPath(id: string): Promise<string | undefined> {
		return this.sessionScanner.findPath(id);
	}

	listPaths(): Promise<string[]> {
		return this.sessionScanner.listPaths();
	}

	async deleteNative(ref: SessionRef): Promise<void> {
		if (ref.path?.endsWith(".jsonl")) await rm(ref.path, { force: true });
	}

	private usageIndex: UsageIndex | undefined;

	async collectUsage(days: number): Promise<UsageStats> {
		// PI's own listAll() parses every transcript just to name the files; the folder listing is enough, and the index reads only what changed.
		this.usageIndex ??= new UsageIndex(join(this.runtime.dataDir, "cache", "pi-usage.json"));
		return this.usageIndex.collect(await this.sessionScanner.listPaths(), Number.isInteger(days) && days > 0 ? days : 0);
	}
}
