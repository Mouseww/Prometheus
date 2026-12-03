import type { PermissionMode, ShareLevel } from "@bambao/protocol";
import { describe, expect, it } from "vitest";
import { assertShareMayCall, levelFor, SHARE_CREATE_METHOD, SHARE_GLOBAL_READS, SHARE_SESSION_METHODS, type ShareFacts } from "../src/share/policy.ts";
import type { ShareGrant } from "../src/share/store.ts";
import { rpcMethodNames } from "./support/rpc-methods.ts";

const grant = (over: Partial<ShareGrant> = {}): ShareGrant => ({
	id: "g1",
	secretHash: "x",
	label: "guest",
	scope: { kind: "workspace", workspaceId: "ws1" },
	level: "operate",
	maxMode: "acceptEdits",
	status: "active",
	createdAt: 0,
	...over,
});

const modes: Record<string, PermissionMode> = { s1: "default", s2: "default", auto: "auto" };
const facts: ShareFacts = {
	workspaceOfSession: (id) => ({ s1: "ws1", auto: "ws1", s2: "ws2" })[id],
	workspaceOfDir: (dir) => (dir === "/proj" ? "ws1" : "other"),
	modeOf: (id) => modes[id],
};

const allowed = (g: ShareGrant, method: string, params: unknown): boolean => {
	try {
		assertShareMayCall(g, method, params, facts);
		return true;
	} catch {
		return false;
	}
};

describe("share policy: every RPC method against every level", () => {
	const levels: ShareLevel[] = ["view", "chat", "operate"];
	const order = (l: ShareLevel) => levels.indexOf(l);

	it("allows exactly the listed methods per level and denies the rest", () => {
		for (const method of rpcMethodNames()) {
			for (const level of levels) {
				const g = grant({ level });
				const params = method === SHARE_CREATE_METHOD ? { cwd: "/proj" } : method === "permission.set" ? { sessionId: "s1", mode: "default" } : { sessionId: "s1" };
				const needed = levelFor(method);
				const expected = SHARE_GLOBAL_READS.has(method) || (method === SHARE_CREATE_METHOD && order(level) >= order("chat")) || (needed !== undefined && order(level) >= order(needed));
				expect(allowed(g, method, params), `${level} ${method}`).toBe(expected);
			}
		}
	});

	it("never opens the dangerous methods, whatever the level", () => {
		const dangerous = ["message.fork", "sync.exportSession", "sync.export", "session.delete", "settings.set", "gateway.list", "plugin.call", "plugin.install", "workspace.add", "fs.dirs", "system.open", "network.set", "runtime.env", "share.create", "share.list", "share.update", "share.revoke", "snapshot.export", "snapshot.import", "agent.install", "kb.search", "usage.stats", "panel.link"];
		for (const m of dangerous) expect(allowed(grant({ level: "operate" }), m, { sessionId: "s1" }), m).toBe(false);
	});

	it("only lists methods that exist", () => {
		const all = new Set(rpcMethodNames());
		for (const m of [...SHARE_GLOBAL_READS, SHARE_CREATE_METHOD, ...Object.values(SHARE_SESSION_METHODS).flatMap((s) => [...s])]) expect(all.has(m), m).toBe(true);
	});
});

describe("share policy: scope and mode", () => {
	it("keeps a workspace share inside its workspace", () => {
		expect(allowed(grant(), "session.open", { sessionId: "s1" })).toBe(true);
		expect(allowed(grant(), "session.open", { sessionId: "s2" })).toBe(false);
		expect(allowed(grant(), "session.open", { sessionId: "unknown" })).toBe(false);
		expect(allowed(grant(), "session.open", {})).toBe(false);
		expect(allowed(grant(), SHARE_CREATE_METHOD, { cwd: "/elsewhere" })).toBe(false);
		expect(allowed(grant(), SHARE_CREATE_METHOD, {})).toBe(false);
	});

	it("keeps a session share on its one session and lets it start nothing", () => {
		const g = grant({ scope: { kind: "session", sessionId: "s1" } });
		expect(allowed(g, "chat.prompt", { sessionId: "s1" })).toBe(true);
		expect(allowed(g, "chat.prompt", { sessionId: "s2" })).toBe(false);
		expect(allowed(g, SHARE_CREATE_METHOD, { cwd: "/proj" })).toBe(false);
	});

	it("refuses to drive a session above the ceiling, and to raise a mode past it", () => {
		expect(() => assertShareMayCall(grant({ level: "chat" }), "chat.prompt", { sessionId: "auto" }, facts)).toThrow(expect.objectContaining({ code: "shareModeTooHigh" }));
		expect(allowed(grant(), "permission.set", { sessionId: "s1", mode: "acceptEdits" })).toBe(true);
		expect(allowed(grant({ maxMode: "default" }), "permission.set", { sessionId: "s1", mode: "acceptEdits" })).toBe(false);
		expect(allowed(grant(), "permission.set", { sessionId: "s1", mode: "auto" })).toBe(false);
		expect(allowed(grant(), "permission.set", { sessionId: "s1", mode: "bypassPermissions" })).toBe(false);
		expect(allowed(grant(), "permission.set", { sessionId: "s1", mode: "plan" })).toBe(true);
	});

	it("lets an operate guest on a workspace share switch runtime, but not a chat share or a lower level", () => {
		expect(allowed(grant(), "session.switchRuntime", { sessionId: "s1", runtime: "pi" })).toBe(true);
		expect(allowed(grant({ level: "chat" }), "session.switchRuntime", { sessionId: "s1", runtime: "pi" })).toBe(false);
		expect(allowed(grant({ scope: { kind: "session", sessionId: "s1" } }), "session.switchRuntime", { sessionId: "s1", runtime: "pi" })).toBe(false);
	});

	it("lets the owner raise the ceiling to bypassPermissions or auto", () => {
		const bypass = grant({ maxMode: "bypassPermissions" });
		expect(allowed(bypass, "permission.set", { sessionId: "s1", mode: "bypassPermissions" })).toBe(true);
		expect(allowed(bypass, "permission.set", { sessionId: "s1", mode: "acceptEdits" })).toBe(true);
		expect(allowed(bypass, "permission.set", { sessionId: "s1", mode: "auto" })).toBe(false);
		const auto = grant({ maxMode: "auto" });
		expect(allowed(auto, "permission.set", { sessionId: "s1", mode: "auto" })).toBe(true);
		expect(allowed(auto, "permission.set", { sessionId: "s1", mode: "bypassPermissions" })).toBe(true);
	});
});
