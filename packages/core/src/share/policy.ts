// What a share guest may call. Deny by default: a method added later stays closed to guests until it is listed here,
// and a test walks every RPC method against these lists. Each call is checked against the grant as it is right now.
import { AppError, type PermissionMode, type ShareLevel, type ShareMaxMode } from "@bambao/protocol";
import { accessOfMode, clampAccess } from "../access.ts";
import type { ShareGrant } from "./store.ts";

/** Reads that are not about one session and expose no secrets. List results are filtered to the scope afterwards. */
export const SHARE_GLOBAL_READS: ReadonlySet<string> = new Set(["host.info", "session.list", "workspace.list", "runtime.list", "model.list", "runtime.models", "settings.get", "share.whoami"]);

/** Per level, the session-bound methods it adds; each level also has everything of the ones before it. */
export const SHARE_SESSION_METHODS: Readonly<Record<ShareLevel, ReadonlySet<string>>> = {
	view: new Set(["session.open", "session.messages", "session.toolResult", "session.stats", "file.stat", "file.read", "file.link", "commands.list", "tools.list", "subagent.detail"]),
	chat: new Set(["chat.prompt", "chat.abort", "chat.unqueue"]),
	operate: new Set(["ui.respond", "permission.set", "model.set", "thinking.set", "chat.compact", "subagent.stop", "session.switchRuntime"]),
};

/** Starts a chat, so it needs `chat` and a workspace share; it carries a directory, not a session id. */
export const SHARE_CREATE_METHOD = "session.create";

const ORDER: readonly ShareLevel[] = ["view", "chat", "operate"];

/** What the policy needs to know about this machine; the host answers from its live state. */
export interface ShareFacts {
	/** Workspace a session belongs to (its worktree maps back to the project), or undefined when the session is unknown. */
	workspaceOfSession(sessionId: string): string | undefined;
	/** Workspace id a directory would belong to. */
	workspaceOfDir(dir: string): string;
	/** Permission mode of an open session; undefined when it is not open. */
	modeOf(sessionId: string): PermissionMode | undefined;
}

export function levelAtLeast(level: ShareLevel, wanted: ShareLevel): boolean {
	return ORDER.indexOf(level) >= ORDER.indexOf(wanted);
}

/** The lowest level that allows a session-bound method, or undefined when no level does. */
export function levelFor(method: string): ShareLevel | undefined {
	return ORDER.find((level) => SHARE_SESSION_METHODS[level].has(method));
}

/** Whether a permission mode stays within the grant's ceiling. auto needs an auto ceiling; bypassPermissions needs one of those two. */
export function modeWithin(mode: PermissionMode, maxMode: ShareMaxMode): boolean {
	if (mode === "auto" && maxMode !== "auto") return false;
	const access = accessOfMode(mode);
	return clampAccess(access, accessOfMode(maxMode)) === access;
}

export function sessionInScope(grant: ShareGrant, sessionId: string, facts: ShareFacts): boolean {
	if (grant.scope.kind === "session") return grant.scope.sessionId === sessionId;
	return facts.workspaceOfSession(sessionId) === grant.scope.workspaceId;
}

export function workspaceInScope(grant: ShareGrant, workspaceId: string): boolean {
	return grant.scope.kind === "workspace" && grant.scope.workspaceId === workspaceId;
}

function paramOf(params: unknown, key: string): unknown {
	return params && typeof params === "object" ? (params as Record<string, unknown>)[key] : undefined;
}

/** Throws unless the grant (already known to be usable) allows this call. */
export function assertShareMayCall(grant: ShareGrant, method: string, params: unknown, facts: ShareFacts): void {
	if (SHARE_GLOBAL_READS.has(method)) return;

	if (method === SHARE_CREATE_METHOD) {
		if (!levelAtLeast(grant.level, "chat") || grant.scope.kind !== "workspace") throw new AppError("shareForbidden", { method });
		const cwd = paramOf(params, "cwd");
		if (typeof cwd !== "string" || !cwd.trim() || !workspaceInScope(grant, facts.workspaceOfDir(cwd))) throw new AppError("shareOutOfScope");
		return;
	}

	const needed = levelFor(method);
	if (!needed || !levelAtLeast(grant.level, needed)) throw new AppError("shareForbidden", { method });
	const sessionId = paramOf(params, "sessionId");
	if (typeof sessionId !== "string" || !sessionInScope(grant, sessionId, facts)) throw new AppError("shareOutOfScope");

	// The chat continues as a new session in the same folder, which only a workspace share can follow; a single-chat share would lose it.
	if (method === "session.switchRuntime" && grant.scope.kind !== "workspace") throw new AppError("shareOutOfScope");
	if (method === "chat.prompt") {
		const mode = facts.modeOf(sessionId);
		if (mode && !modeWithin(mode, grant.maxMode)) throw new AppError("shareModeTooHigh", { mode });
	}
	if (method === "permission.set") {
		const mode = paramOf(params, "mode");
		if (typeof mode !== "string" || !modeWithin(mode as PermissionMode, grant.maxMode)) throw new AppError("shareModeTooHigh", { mode: String(mode) });
	}
}
