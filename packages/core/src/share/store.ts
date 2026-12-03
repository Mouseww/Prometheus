// Point-to-point share grants, kept in `<dataDir>/shares.json`. Written like OwnerStore: queued, temp file then rename.
// Every change replaces the grant object, so a view handed out earlier never changes under its holder.
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { AppError, type ShareCreateInput, type ShareGrantView, type ShareLevel, type ShareMaxMode, type ShareScope, type ShareUpdateInput } from "@bambao/protocol";
import { formatToken, hashSecret, newGrantId, newSecret, parseToken, secretMatches } from "./token.ts";

export interface ShareGrant extends ShareGrantView {
	secretHash: string;
}

interface SharesFile {
	version: 1;
	grants: ShareGrant[];
}

const LEVELS: readonly ShareLevel[] = ["view", "chat", "operate"];
const MAX_MODES: readonly ShareMaxMode[] = ["default", "acceptEdits", "bypassPermissions", "auto"];
const MAX_LABEL = 80;
const MAX_GRANTS = 200;
/** lastSeenAt is for the owner's list, not an audit trail: persisting it at most this often keeps a busy guest from rewriting the file. */
const SEEN_PERSIST_MS = 60_000;

export function viewOf(grant: ShareGrant): ShareGrantView {
	const { secretHash: _hidden, ...view } = grant;
	return view;
}

/** Whether the grant lets anyone in right now. */
export function usable(grant: ShareGrant, now: number): boolean {
	return grant.status === "active" && (grant.expiresAt === undefined || grant.expiresAt > now);
}

function checkLabel(value: unknown): string {
	if (typeof value !== "string" || !value.trim()) throw new AppError("shareInvalid", { field: "label" });
	return value.trim().slice(0, MAX_LABEL);
}

function checkLevel(value: unknown): ShareLevel {
	if (!LEVELS.includes(value as ShareLevel)) throw new AppError("shareInvalid", { field: "level" });
	return value as ShareLevel;
}

function checkMaxMode(value: unknown): ShareMaxMode {
	if (!MAX_MODES.includes(value as ShareMaxMode)) throw new AppError("shareInvalid", { field: "maxMode" });
	return value as ShareMaxMode;
}

function checkScope(value: unknown): ShareScope {
	const s = value as { kind?: unknown; workspaceId?: unknown; sessionId?: unknown } | null;
	if (s?.kind === "workspace" && typeof s.workspaceId === "string" && s.workspaceId) return { kind: "workspace", workspaceId: s.workspaceId };
	if (s?.kind === "session" && typeof s.sessionId === "string" && s.sessionId) return { kind: "session", sessionId: s.sessionId };
	throw new AppError("shareInvalid", { field: "scope" });
}

function checkExpiry(value: unknown, now: number): number | undefined {
	if (value === undefined || value === null) return undefined;
	if (typeof value !== "number" || !Number.isFinite(value) || value <= now) throw new AppError("shareInvalid", { field: "expiresAt" });
	return value;
}

function isGrant(value: unknown): value is ShareGrant {
	const g = value as Partial<ShareGrant> | null;
	return (
		!!g &&
		typeof g.id === "string" &&
		typeof g.secretHash === "string" &&
		typeof g.label === "string" &&
		LEVELS.includes(g.level as ShareLevel) &&
		MAX_MODES.includes(g.maxMode as ShareMaxMode) &&
		(g.status === "active" || g.status === "paused" || g.status === "revoked") &&
		typeof g.createdAt === "number" &&
		!!g.scope
	);
}

export class ShareStore {
	private grants = new Map<string, ShareGrant>();
	private writing: Promise<void> = Promise.resolve();
	private persistedSeen = new Map<string, number>();
	private readonly listeners = new Set<(grant: ShareGrantView) => void>();

	private readonly file: string;
	private readonly now: () => number;

	constructor(file: string, now: () => number = Date.now) {
		this.file = file;
		this.now = now;
	}

	async load(): Promise<void> {
		if (!existsSync(this.file)) return;
		try {
			const data = JSON.parse(await readFile(this.file, "utf8")) as Partial<SharesFile>;
			const grants = Array.isArray(data.grants) ? data.grants.filter(isGrant) : [];
			this.grants = new Map(grants.map((g) => [g.id, g]));
		} catch {
			this.grants = new Map();
		}
	}

	/** Called with the new view after every change the owner makes (not for lastSeenAt). */
	onChange(listener: (grant: ShareGrantView) => void): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	list(): ShareGrantView[] {
		return [...this.grants.values()].sort((a, b) => b.createdAt - a.createdAt).map(viewOf);
	}

	get(id: string): ShareGrant | undefined {
		return this.grants.get(id);
	}

	/** Grants that let someone in right now. */
	hasUsable(): boolean {
		const now = this.now();
		return [...this.grants.values()].some((g) => usable(g, now));
	}

	create(input: ShareCreateInput): { grant: ShareGrantView; token: string } {
		if (this.grants.size >= MAX_GRANTS) throw new AppError("shareLimit");
		const now = this.now();
		const secret = newSecret();
		const grant: ShareGrant = {
			id: newGrantId(),
			secretHash: hashSecret(secret),
			label: checkLabel(input?.label),
			scope: checkScope(input?.scope),
			level: checkLevel(input?.level),
			maxMode: checkMaxMode(input?.maxMode),
			status: "active",
			createdAt: now,
			...(input?.expiresAt !== undefined ? { expiresAt: checkExpiry(input.expiresAt, now) } : {}),
		};
		this.put(grant);
		return { grant: viewOf(grant), token: formatToken(grant.id, secret) };
	}

	update(input: ShareUpdateInput): ShareGrantView {
		const current = this.require(input?.id);
		if (current.status === "revoked") throw new AppError("shareRevoked", { id: current.id });
		const now = this.now();
		const { expiresAt: _old, ...rest } = current;
		const expiresAt = input.expiresAt === undefined ? current.expiresAt : checkExpiry(input.expiresAt, now);
		const next: ShareGrant = {
			...rest,
			...(input.label !== undefined ? { label: checkLabel(input.label) } : {}),
			...(input.level !== undefined ? { level: checkLevel(input.level) } : {}),
			...(input.maxMode !== undefined ? { maxMode: checkMaxMode(input.maxMode) } : {}),
			...(input.status !== undefined ? { status: input.status === "paused" ? "paused" : "active" } : {}),
			...(expiresAt !== undefined ? { expiresAt } : {}),
		};
		this.put(next);
		return viewOf(next);
	}

	/** Final: the token stops working for good. The record stays so the owner can see what was shared. */
	revoke(id: string): ShareGrantView {
		const current = this.require(id);
		if (current.status === "revoked") return viewOf(current);
		const next: ShareGrant = { ...current, status: "revoked" };
		this.put(next);
		return viewOf(next);
	}

	/** The grant a token stands for, if the token is genuine and the grant usable now. Records the visit. */
	verify(token: string): ShareGrant | undefined {
		const parts = parseToken(token);
		if (!parts) return undefined;
		const grant = this.grants.get(parts.grantId);
		if (!grant || !secretMatches(parts.secret, grant.secretHash)) return undefined;
		const now = this.now();
		if (!usable(grant, now)) return undefined;
		const seen: ShareGrant = { ...grant, lastSeenAt: now };
		this.grants.set(grant.id, seen);
		if (now - (this.persistedSeen.get(grant.id) ?? 0) >= SEEN_PERSIST_MS) {
			this.persistedSeen.set(grant.id, now);
			this.save();
		}
		return seen;
	}

	flush(): Promise<void> {
		return this.writing;
	}

	private require(id: unknown): ShareGrant {
		const grant = typeof id === "string" ? this.grants.get(id) : undefined;
		if (!grant) throw new AppError("shareNotFound", { id: String(id) });
		return grant;
	}

	private put(grant: ShareGrant): void {
		this.grants.set(grant.id, grant);
		this.save();
		const view = viewOf(grant);
		for (const listener of [...this.listeners]) {
			try {
				listener(view);
			} catch (err) {
				console.error("[prometheus] share listener failed", err);
			}
		}
	}

	private save(): void {
		const body = JSON.stringify({ version: 1, grants: [...this.grants.values()] } satisfies SharesFile);
		this.writing = this.writing
			.then(async () => {
				await mkdir(dirname(this.file), { recursive: true });
				const tmp = `${this.file}.tmp`;
				await writeFile(tmp, body, { encoding: "utf8", mode: 0o600 });
				await rename(tmp, this.file);
			})
			.catch((err: unknown) => console.error("[prometheus] saving shares failed", err));
	}
}
