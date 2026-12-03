// Characterization tests for BambaoHost's RPC surface. They pin CURRENT behavior ahead of the
// AgentRuntime refactor (docs/agent-runtime.md §3); no model or network is involved.
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SessionManager } from "@earendil-works/pi-coding-agent";
import { type SessionEvent, THINKING_LEVELS } from "@bambao/protocol";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { OPEN_TURNS, PAGE_TURNS, BambaoHost, tailPage, turnStart } from "../src/host.ts";

// PI's getAgentDir() reads this; it decides where sessions, auth.json, models.json and settings.json live.
const AGENT_DIR_ENV = "PI_CODING_AGENT_DIR";

let root: string;
let cwd: string;
let host: BambaoHost;
let previousAgentDir: string | undefined;
const events: { sessionId: string; event: SessionEvent }[] = [];
let sessionsChanged = 0;

/** Writes a session file the way PI does once a conversation exists (an empty session is never written). */
function seedSession(text: string): { id: string; file: string } {
	const sm = SessionManager.create(cwd);
	sm.appendMessage({ role: "user", content: [{ type: "text", text }], timestamp: Date.now() });
	const file = sm.getSessionFile();
	if (!file) throw new Error("seeded session has no file");
	return { id: sm.getSessionId(), file };
}

/** A conversation of `turns` question/answer pairs, written the way PI writes it. */
function seedLong(turns: number): { id: string } {
	const sm = SessionManager.create(cwd);
	for (let i = 0; i < turns; i++) {
		sm.appendMessage({ role: "user", content: [{ type: "text", text: `question ${i}` }], timestamp: 1000 + i * 2 });
		sm.appendMessage({
			role: "assistant",
			content: [{ type: "text", text: `answer ${i}` }],
			api: "openai-completions",
			provider: "x",
			model: "m",
			usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } },
			stopReason: "stop",
			timestamp: 1001 + i * 2,
		});
	}
	return { id: sm.getSessionId() };
}

beforeAll(async () => {
	root = await mkdtemp(join(tmpdir(), "bambao-host-"));
	cwd = join(root, "work");
	await mkdir(cwd);
	previousAgentDir = process.env[AGENT_DIR_ENV];
	process.env[AGENT_DIR_ENV] = join(root, "agent");
	host = await BambaoHost.create({
		dataDir: join(root, "data"),
		cwd,
		listener: {
			event: (sessionId, event) => void events.push({ sessionId, event }),
			uiRequest: () => {},
			uiResolved: () => {},
			sessionsChanged: () => void sessionsChanged++,
			gatewaysChanged: () => {},
			pluginsChanged: () => {},
			pluginNotify: () => {},
		},
	});
}, 60_000);

afterAll(async () => {
	await host?.dispose();
	if (previousAgentDir === undefined) delete process.env[AGENT_DIR_ENV];
	else process.env[AGENT_DIR_ENV] = previousAgentDir;
	if (root) await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

describe("BambaoHost RPC (characterization)", () => {
	it("rejects unknown methods", async () => {
		await expect(host.call("no.such.method" as never, {} as never)).rejects.toMatchObject({ code: "notFound" });
	});

	it("session.create returns a full snapshot of a new, idle session", async () => {
		const before = sessionsChanged;
		const snap = await host.call("session.create", { cwd, name: "  First  " });
		expect(Object.keys(snap).sort()).toEqual(
			[
				"availableThinkingLevels",
				"cwd",
				"id",
				"isStreaming",
				"messages",
				"model",
				"name",
				"pendingUI",
				"permissionMode",
				"capabilities",
				"runtime",
				"queue",
				"statuses",
				"subagents",
				"thinkingLevel",
				"widgets",
				"workspaceId",
			].sort(),
		);
		expect(typeof snap.id).toBe("string");
		expect(snap.id.length).toBeGreaterThan(0);
		expect(snap.name).toBe("First");
		expect(typeof snap.workspaceId).toBe("string");
		expect(snap.messages).toEqual([]);
		expect(snap.isStreaming).toBe(false);
		expect(snap.permissionMode).toBe("default");
		expect(snap.queue).toEqual({ steering: [], followUp: [] });
		expect(snap.pendingUI).toEqual([]);
		expect(snap.subagents).toEqual([]);
		expect(Array.isArray(snap.availableThinkingLevels)).toBe(true);
		expect(sessionsChanged).toBeGreaterThan(before);
	});

	it("session.create applies the configured thinking effort, or leaves the model alone", async () => {
		// The stub model reports its own levels; whatever it offers is what the session may start at.
		const plain = await host.call("session.create", { cwd, name: "thinking-plain" });
		const levels = plain.availableThinkingLevels;
		const offered = levels.includes("low") ? "low" : levels.includes("off") ? "off" : undefined;

		if (offered) {
			await host.call("settings.set", { defaultThinking: offered });
			const snap = await host.call("session.create", { cwd, name: "thinking" });
			expect(snap.thinkingLevel).toBe(offered);
		}

		// A level this model does not offer is dropped rather than forced on it.
		const missing = THINKING_LEVELS.find((l) => !levels.includes(l));
		if (missing) {
			await host.call("settings.set", { defaultThinking: missing });
			const next = await host.call("session.create", { cwd, name: "thinking-unsupported" });
			expect(next.thinkingLevel).not.toBe(missing);
			expect(next.thinkingLevel).toBe(plain.thinkingLevel);
		}
		await host.call("settings.set", { defaultThinking: "" });
	});

	it("session.create rejects a missing working directory", async () => {
		await expect(host.call("session.create", { cwd: join(root, "missing") })).rejects.toMatchObject({ code: "workdirNotFound" });
	});

	it("session.list omits a fresh empty session (PI writes no file until a message exists)", async () => {
		const snap = await host.call("session.create", { cwd });
		const list = await host.call("session.list", {});
		expect(list.some((s) => s.id === snap.id)).toBe(false);
	});

	it("session.list includes a session that has a file on disk", async () => {
		const seeded = seedSession("hello from disk");
		const list = await host.call("session.list", {});
		const hit = list.find((s) => s.id === seeded.id);
		expect(hit).toMatchObject({ id: seeded.id, messageCount: 1, firstMessage: "hello from disk", live: false, running: false, archived: false });
	});

	it("session.open returns the same session, live or from disk", async () => {
		const created = await host.call("session.create", { cwd, name: "reopen" });
		const again = await host.call("session.open", { sessionId: created.id });
		expect(again.id).toBe(created.id);
		expect(again.name).toBe("reopen");

		const seeded = seedSession("open me");
		const opened = await host.call("session.open", { sessionId: seeded.id });
		expect(opened.id).toBe(seeded.id);
		expect(opened.messages).toHaveLength(1);
		expect((await host.call("session.open", { sessionId: seeded.id })).id).toBe(seeded.id);
		expect((await host.call("session.list", {})).find((s) => s.id === seeded.id)?.live).toBe(true);
	});

	it("session.open of an unknown id fails with sessionNotFound", async () => {
		await expect(host.call("session.open", { sessionId: "does-not-exist" })).rejects.toMatchObject({ code: "sessionNotFound" });
	});

	it("session.rename trims the name; it shows in snapshots and, for saved sessions, in the list", async () => {
		const created = await host.call("session.create", { cwd });
		expect(await host.call("session.rename", { sessionId: created.id, name: "  Renamed  " })).toBeNull();
		expect((await host.call("session.open", { sessionId: created.id })).name).toBe("Renamed");

		const seeded = seedSession("rename me");
		await host.call("session.rename", { sessionId: seeded.id, name: "Saved name" });
		expect((await host.call("session.list", {})).find((s) => s.id === seeded.id)?.name).toBe("Saved name");
	});

	it("tools.list is non-empty and hides exit_plan_mode", async () => {
		const { id } = await host.call("session.create", { cwd });
		const tools = await host.call("tools.list", { sessionId: id });
		expect(tools.length).toBeGreaterThan(0);
		for (const t of tools) {
			expect(typeof t.name).toBe("string");
			expect(typeof t.description).toBe("string");
			expect(typeof t.active).toBe("boolean");
		}
		expect(tools.map((t) => t.name)).not.toContain("exit_plan_mode");
	});

	it("session-scoped calls require the session to be open", async () => {
		await expect(host.call("tools.list", { sessionId: "not-open" })).rejects.toMatchObject({ code: "sessionNotOpen" });
	});

	it("commands.list returns an array of commands", async () => {
		const { id } = await host.call("session.create", { cwd });
		const commands = await host.call("commands.list", { sessionId: id });
		expect(Array.isArray(commands)).toBe(true);
		for (const c of commands) expect(["extension", "prompt", "skill", "builtin"]).toContain(c.source);
		expect(commands.some((c) => c.name === "goal" && c.source === "builtin")).toBe(true);
	});

	it("/goal commands are handled by the host, and the goal shows in the snapshot", async () => {
		const { id } = await host.call("session.create", { cwd });
		expect(await host.call("chat.prompt", { sessionId: id, text: "/goal clear" })).toEqual({ disposition: "handled" });
		expect(await host.call("goal.control", { sessionId: id, action: "pause" })).toBeNull();
		// No model is configured here, so the first turn cannot start: the goal is kept, paused, with the reason.
		const goal = await host.call("goal.set", { sessionId: id, objective: "  ship it  ", maxTurns: 3 });
		expect(goal).toMatchObject({ objective: "ship it", maxTurns: 3, turns: 1 });
		const snap = await host.call("session.open", { sessionId: id });
		expect(snap.goal?.objective).toBe("ship it");
		expect(events.some((e) => e.sessionId === id && e.event.type === "goal_update")).toBe(true);
		expect(await host.call("goal.control", { sessionId: id, action: "clear" })).toBeNull();
		expect((await host.call("session.open", { sessionId: id })).goal).toBeUndefined();
	});

	it("permission.set emits permission_mode_changed and toggles exit_plan_mode in the context", async () => {
		const { id } = await host.call("session.create", { cwd });
		const toolTokens = async () => (await host.call("session.stats", { sessionId: id })).breakdown.tools;
		const base = await toolTokens();

		expect(await host.call("permission.set", { sessionId: id, mode: "plan" })).toBeNull();
		expect(events).toContainEqual({ sessionId: id, event: { type: "permission_mode_changed", mode: "plan" } });
		expect((await host.call("session.open", { sessionId: id })).permissionMode).toBe("plan");
		// exit_plan_mode is hidden from tools.list, but becoming active adds its definition to the context.
		expect(await toolTokens()).toBeGreaterThan(base);
		expect((await host.call("tools.list", { sessionId: id })).map((t) => t.name)).not.toContain("exit_plan_mode");

		await host.call("permission.set", { sessionId: id, mode: "default" });
		expect(events).toContainEqual({ sessionId: id, event: { type: "permission_mode_changed", mode: "default" } });
		expect(await toolTokens()).toBe(base);

		await expect(host.call("permission.set", { sessionId: id, mode: "bogus" as never })).rejects.toMatchObject({ code: "unknownPermissionMode" });
	});

	it("session.stats reports an estimated context for an empty session", async () => {
		const { id } = await host.call("session.create", { cwd });
		const stats = await host.call("session.stats", { sessionId: id });
		expect(stats.contextEstimated).toBe(true);
		expect(stats.breakdown.user).toBe(0);
		expect(stats.breakdown.assistant).toBe(0);
		expect(stats.breakdown.system).toBeGreaterThan(0);
		expect(stats.totalCost).toBe(0);
		expect(stats.inputTokens).toBe(0);
		expect(stats.outputTokens).toBe(0);
	});

	it("settings.get returns the host settings object", async () => {
		const settings = await host.call("settings.get", {});
		expect(typeof settings.autoCompaction).toBe("boolean");
		expect(settings.workspaceRoot).toBe("");
		expect(settings.defaultAgent).toBe("pi");
	});

	it("settings.set stores the default agent of new chats and rejects unknown ones", async () => {
		expect((await host.call("settings.set", { defaultAgent: "codex" })).defaultAgent).toBe("codex");
		expect((await host.call("settings.get", {})).defaultAgent).toBe("codex");
		await expect(host.call("settings.set", { defaultAgent: "nope" })).rejects.toMatchObject({ code: "notFound" });
		expect((await host.call("settings.set", { defaultAgent: "pi" })).defaultAgent).toBe("pi");
	});

	it("settings.set stores the default permission mode of new chats and rejects unknown ones", async () => {
		expect((await host.call("settings.get", {})).defaultPermission).toBe("default");
		expect((await host.call("settings.set", { defaultPermission: "plan" })).defaultPermission).toBe("plan");
		expect((await host.call("settings.get", {})).defaultPermission).toBe("plan");
		await expect(host.call("settings.set", { defaultPermission: "yolo" as never })).rejects.toMatchObject({ code: "unknownPermissionMode" });
		expect((await host.call("settings.set", { defaultPermission: "default" })).defaultPermission).toBe("default");
	});

	it("settings.set stores the default thinking effort of new chats and rejects unknown ones", async () => {
		expect((await host.call("settings.get", {})).defaultThinking).toBeUndefined();
		expect((await host.call("settings.set", { defaultThinking: "high" })).defaultThinking).toBe("high");
		expect((await host.call("settings.get", {})).defaultThinking).toBe("high");
		await expect(host.call("settings.set", { defaultThinking: "turbo" as never })).rejects.toMatchObject({ code: "generic" });
		// Empty means "let the model decide", which is the unset state again.
		expect((await host.call("settings.set", { defaultThinking: "" })).defaultThinking).toBeUndefined();
	});

	it("settings.set stores the auto-compaction threshold and falls back to the default", async () => {
		expect((await host.call("settings.get", {})).compactPercent).toBe(80);
		expect((await host.call("settings.set", { compactPercent: 60 })).compactPercent).toBe(60);
		expect((await host.call("settings.get", {})).compactPercent).toBe(60);
		// Out of range is not honoured; the server keeps the default rather than clamping to something unintended.
		expect((await host.call("settings.set", { compactPercent: 5 })).compactPercent).toBe(80);
		expect((await host.call("settings.set", { compactPercent: 100 })).compactPercent).toBe(80);
		expect((await host.call("settings.set", { compactPercent: 95 })).compactPercent).toBe(95);
	});

	it("/btw goes to the side thread, never into the conversation; deleting the chat deletes the thread", async () => {
		const seeded = seedSession("ask about me");
		await host.call("session.open", { sessionId: seeded.id });
		const before = readFileSync(seeded.file, "utf8");
		const commands = await host.call("commands.list", { sessionId: seeded.id });
		expect(commands.some((c) => c.name === "btw" && c.source === "builtin")).toBe(true);
		// No gateway here: the question is refused with a clear reason instead of being sent to the chat.
		await expect(host.call("chat.prompt", { sessionId: seeded.id, text: "/btw why?" })).rejects.toMatchObject({ code: "askNoModel" });
		const state = await host.call("ask.get", { sessionId: seeded.id });
		expect(state).toMatchObject({ turns: [] });
		expect(state.effectiveModel).toBeUndefined();
		expect(readFileSync(seeded.file, "utf8")).toBe(before);
		await host.call("ask.clear", { sessionId: seeded.id });
		const askFile = join(root, "data", "sessions", "ask", `${seeded.id}.json`);
		expect(existsSync(askFile)).toBe(true);
		await host.call("session.delete", { sessionId: seeded.id });
		expect(existsSync(askFile)).toBe(false);
	});

	it("session.delete removes a saved session and its file", async () => {
		const seeded = seedSession("delete me");
		await host.call("session.open", { sessionId: seeded.id });
		expect((await host.call("session.list", {})).some((s) => s.id === seeded.id)).toBe(true);
		expect(await host.call("session.delete", { sessionId: seeded.id })).toBeNull();
		expect(existsSync(seeded.file)).toBe(false);
		expect((await host.call("session.list", {})).some((s) => s.id === seeded.id)).toBe(false);
		await expect(host.call("tools.list", { sessionId: seeded.id })).rejects.toMatchObject({ code: "sessionNotOpen" });
	});

	it("message.fork resumes the new session from its fork, names it \"(fork)\" and returns the editor text", async () => {
		const sm = SessionManager.create(cwd);
		const usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } };
		sm.appendMessage({ role: "user", content: [{ type: "text", text: "question" }], timestamp: 1000 });
		sm.appendMessage({ role: "assistant", content: [{ type: "text", text: "answer" }], api: "anthropic-messages", provider: "p", model: "m", usage, stopReason: "stop", timestamp: 2000 });
		sm.appendMessage({ role: "user", content: [{ type: "text", text: "follow up" }], timestamp: 3000 });
		const id = sm.getSessionId();
		await host.call("session.open", { sessionId: id });
		await host.call("session.rename", { sessionId: id, name: "Base" });

		const atReply = await host.call("message.fork", { sessionId: id, ref: { index: 1, role: "assistant", timestamp: 2000 } });
		expect(atReply.snapshot.id).not.toBe(id);
		expect(atReply.snapshot.name).toBe("Base (fork)");
		expect(atReply.snapshot.messages).toHaveLength(2);
		expect(atReply.editorText).toBeUndefined();

		const atUser = await host.call("message.fork", { sessionId: id, ref: { index: 2, role: "user", timestamp: 3000 } });
		expect(atUser.editorText).toBe("follow up");
		expect(atUser.snapshot.messages).toHaveLength(2);
		expect(atUser.snapshot.id).not.toBe(atReply.snapshot.id);
	});

	it("session.delete of a never-saved session closes it; it cannot be reopened", async () => {
		const { id } = await host.call("session.create", { cwd });
		expect(await host.call("session.delete", { sessionId: id })).toBeNull();
		await expect(host.call("tools.list", { sessionId: id })).rejects.toMatchObject({ code: "sessionNotOpen" });
		await expect(host.call("session.open", { sessionId: id })).rejects.toMatchObject({ code: "sessionNotFound" });
	});
});

describe("long conversations are sent in pieces", () => {
	const roles = (n: number) => Array.from({ length: n }, (_, i) => ({ role: i % 2 === 0 ? "user" : "assistant" }));

	it("turnStart cuts at a user message, never inside a turn", () => {
		const m = roles(10); // 5 turns
		expect(turnStart(m, 10, 2)).toBe(6);
		expect(turnStart(m, 10, 5)).toBe(0);
		expect(turnStart(m, 10, 9)).toBe(0);
		expect(turnStart(m, 6, 2)).toBe(2);
	});

	it("session.open with tail sends the latest turns and says where they start; session.messages fills in the rest", async () => {
		const { id } = seedLong(30);
		const opened = await host.call("session.open", { sessionId: id, tail: 5 });
		expect(opened.messages).toHaveLength(10);
		expect(opened.messageOffset).toBe(50);
		expect(JSON.stringify(opened.messages[0])).toContain("question 25");

		const earlier = await host.call("session.messages", { sessionId: id, before: opened.messageOffset!, turns: 10 });
		expect(earlier.offset).toBe(30);
		expect(earlier.messages).toHaveLength(20);
		expect(JSON.stringify(earlier.messages[0])).toContain("question 15");

		// Asking for more than a page gets a page.
		const capped = await host.call("session.messages", { sessionId: id, before: earlier.offset, turns: 100 });
		expect(capped.offset).toBe(earlier.offset - PAGE_TURNS * 2);
		const rest = await host.call("session.messages", { sessionId: id, before: capped.offset });
		expect(rest.offset).toBe(0);

		// Together the pieces are the whole conversation, in order.
		const all = [...rest.messages, ...capped.messages, ...earlier.messages, ...opened.messages];
		expect(all).toHaveLength(60);
		all.forEach((m, i) => expect(JSON.stringify(m)).toContain(i % 2 === 0 ? `"question ${i / 2}"` : `"answer ${(i - 1) / 2}"`));
	});

	it("the server decides how much goes out: a few turns by default, never more than asked for or its limit", async () => {
		const { id } = seedLong(30);
		const byDefault = await host.call("session.open", { sessionId: id });
		expect(byDefault.messages).toHaveLength(OPEN_TURNS * 2);
		expect(byDefault.messageOffset).toBe(60 - OPEN_TURNS * 2);
		const greedy = await host.call("session.open", { sessionId: id, tail: 1000 });
		expect(greedy.messages).toHaveLength(OPEN_TURNS * 2);
	});

	it("tailPage stops early at a turn boundary once the page is big, but always sends one whole turn", () => {
		const big = "x".repeat(4000);
		const m = Array.from({ length: 20 }, (_, i) => ({ role: i % 2 === 0 ? "user" : "assistant", content: big, timestamp: i }) as never);
		// Each turn is ~8 KB: a 20 KB budget takes three turns (the third crosses it), not the ten asked for.
		const page = tailPage(m, 20, 10, 20_000);
		expect(page.offset).toBe(14);
		expect(page.messages).toHaveLength(6);
		const tiny = tailPage(m, 20, 10, 10);
		expect(tiny.offset).toBe(18);
		expect(tailPage(m, 20, 100, Infinity)).toEqual({ messages: m, offset: 0 });
	});

	it("a conversation shorter than the tail is sent whole, without an offset", async () => {
		const { id } = seedLong(3);
		const opened = await host.call("session.open", { sessionId: id, tail: 12 });
		expect(opened.messages).toHaveLength(6);
		expect(opened.messageOffset).toBeUndefined();
	});
});

describe("huge tool results", () => {
	it("travel cut to their start, and the full text is fetched on request", async () => {
		const sm = SessionManager.create(cwd);
		const big = "line\n".repeat(100_000); // 500k chars
		sm.appendMessage({ role: "user", content: [{ type: "text", text: "read it" }], timestamp: 1 } as never);
		sm.appendMessage({ role: "toolResult", toolCallId: "t1", toolName: "read", content: [{ type: "text", text: big }], isError: false, timestamp: 2 } as never);
		const snap = await host.call("session.open", { sessionId: sm.getSessionId(), tail: 5 });
		const r = snap.messages[1] as { content: { text: string }[]; truncatedChars?: number };
		expect(r.truncatedChars).toBe(big.length);
		expect(r.content[0]!.text.length).toBeLessThan(20_000);
		expect(JSON.stringify(snap).length).toBeLessThan(40_000);

		const full = await host.call("session.toolResult", { sessionId: sm.getSessionId(), toolCallId: "t1" });
		expect(full.content[0]).toEqual({ type: "text", text: big });
		await expect(host.call("session.toolResult", { sessionId: sm.getSessionId(), toolCallId: "nope" })).rejects.toThrow();
	});

	it("leave large pictures out of the conversation and return them on request", async () => {
		const sm = SessionManager.create(cwd);
		const shot = "A".repeat(3_000_000);
		sm.appendMessage({ role: "user", content: [{ type: "text", text: "look" }], timestamp: 1 } as never);
		sm.appendMessage({ role: "toolResult", toolCallId: "t1", toolName: "shot", content: [{ type: "text", text: "ok" }, { type: "image", data: shot, mimeType: "image/png" }, { type: "image", data: "tiny", mimeType: "image/png" }], isError: false, timestamp: 2 } as never);
		const snap = await host.call("session.open", { sessionId: sm.getSessionId(), tail: 5 });
		const r = snap.messages[1] as { content: { type: string; data?: string; omittedChars?: number }[]; truncatedChars?: number };
		expect(r.content[1]).toEqual({ type: "image", data: "", mimeType: "image/png", omittedChars: shot.length });
		expect(r.content[2]!.data).toBe("tiny");
		expect(r.truncatedChars).toBeUndefined();
		expect(JSON.stringify(snap).length).toBeLessThan(40_000);

		const full = await host.call("session.toolResult", { sessionId: sm.getSessionId(), toolCallId: "t1" });
		expect((full.content[1] as { data: string }).data).toBe(shot);
	});

	it("small results are untouched", async () => {
		const sm = SessionManager.create(cwd);
		sm.appendMessage({ role: "user", content: [{ type: "text", text: "x" }], timestamp: 1 } as never);
		sm.appendMessage({ role: "toolResult", toolCallId: "t1", toolName: "read", content: [{ type: "text", text: "ok" }], isError: false, timestamp: 2 } as never);
		const snap = await host.call("session.open", { sessionId: sm.getSessionId() });
		expect((snap.messages[1] as { truncatedChars?: number }).truncatedChars).toBeUndefined();
	});
});

describe("session.warm", () => {
	const live = () => (host as unknown as { live: Map<string, unknown> }).live;

	it("opens a conversation ahead of the click, keeps only a few unclaimed, and a real open claims it", async () => {
		const ids = [seedLong(1).id, seedLong(1).id, seedLong(1).id, seedLong(1).id, seedLong(1).id];
		for (const id of ids) await host.call("session.warm", { sessionId: id });
		// The oldest were released; the latest three stay open.
		expect(live().has(ids[0]!)).toBe(false);
		expect(live().has(ids[1]!)).toBe(false);
		expect(ids.slice(2).every((id) => live().has(id))).toBe(true);

		// Opening for real claims it, so later warm-ups do not close it.
		await host.call("session.open", { sessionId: ids[2]!, tail: 5 });
		for (const id of [seedLong(1).id, seedLong(1).id, seedLong(1).id]) await host.call("session.warm", { sessionId: id });
		expect(live().has(ids[2]!)).toBe(true);
	});

	it("does nothing for a conversation that is already open", async () => {
		const { id } = seedLong(1);
		await host.call("session.open", { sessionId: id });
		await host.call("session.warm", { sessionId: id });
		await host.call("session.warm", { sessionId: seedLong(1).id });
		await host.call("session.warm", { sessionId: seedLong(1).id });
		await host.call("session.warm", { sessionId: seedLong(1).id });
		await host.call("session.warm", { sessionId: seedLong(1).id });
		expect(live().has(id)).toBe(true);
	});
});

describe("chat.prompt with files", () => {
	it("stores the file in the temporary folder before the model is asked, and does not call a files-only message empty", async () => {
		const { UPLOAD_ROOT } = await import("../src/uploads.ts");
		const { id } = seedSession("hi");
		await host.call("session.open", { sessionId: id });
		const data = Buffer.from("PK\u0003\u0004fake-docx").toString("base64");
		// No model is configured in this test, so the prompt itself fails; what matters is that it got that far.
		const err = await host.call("chat.prompt", { sessionId: id, text: "", files: [{ name: "合同.docx", data }] }).then(() => undefined, (e: unknown) => e as { code?: string });
		expect(err?.code).not.toBe("messageEmpty");
		const dir = join(UPLOAD_ROOT, id);
		expect(existsSync(dir)).toBe(true);
		await host.call("session.delete", { sessionId: id });
		await new Promise((r) => setTimeout(r, 200));
		expect(existsSync(dir)).toBe(false);
	});

	it("refuses an invalid file before anything is sent", async () => {
		const { id } = seedSession("hi");
		await host.call("session.open", { sessionId: id });
		await expect(host.call("chat.prompt", { sessionId: id, text: "x", files: [{ name: "a.pdf", data: "%%%" }] })).rejects.toMatchObject({ code: "fileBadBase64" });
	});
});

describe("file.stat / file.read", () => {
	it("serve a file of the conversation's folder in pieces, and nothing outside it", async () => {
		const { writeFileSync } = await import("node:fs");
		const payload = Buffer.from(Array.from({ length: 9000 }, (_, i) => i % 200));
		writeFileSync(join(cwd, "result.bin"), payload);
		writeFileSync(join(root, "private.txt"), "no");
		const { id } = seedSession("hi");
		await host.call("session.open", { sessionId: id });

		expect(await host.call("file.stat", { sessionId: id, path: "result.bin" })).toEqual({ exists: true, name: "result.bin", size: 9000 });
		// The owner may open an absolute path outside the folder (a guest may not: see share-host.test.ts); a relative way out stays closed.
		expect(await host.call("file.stat", { sessionId: id, path: join(root, "private.txt") })).toMatchObject({ exists: true, name: "private.txt" });
		expect(await host.call("file.stat", { sessionId: id, path: "../private.txt" })).toEqual({ exists: false });

		const parts: Buffer[] = [];
		for (let offset = 0; ; ) {
			const piece = await host.call("file.read", { sessionId: id, path: "result.bin", offset, length: 4000 });
			const part = Buffer.from(piece.data, "base64");
			parts.push(part);
			offset += part.length;
			if (piece.eof) break;
		}
		expect(Buffer.concat(parts)).toEqual(payload);
		await expect(host.call("file.read", { sessionId: id, path: "../private.txt", offset: 0, length: 10 })).rejects.toMatchObject({ code: "fileNotFound" });
		await expect(host.call("file.stat", { sessionId: "no-such-session", path: "result.bin" })).resolves.toEqual({ exists: false });
	});
});
