// Claude Code: regenerate (retry), edit-and-resend and fork from a message, through the host's RPC surface.
// Runs the real Agent SDK against the scripted fake model, so the transcript semantics are the SDK's own.
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ChatMessage, SessionEvent, SessionSnapshot } from "@prometheus/protocol";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrometheusHost } from "../src/host.ts";
import { FakeLlm, type FakeBlock } from "./support/fake-llm.ts";

const AGENT_DIR_ENV = "PI_CODING_AGENT_DIR";
const llm = new FakeLlm();
let root: string;
let cwd: string;
let host: PrometheusHost;
let previous: string | undefined;
let events: { sessionId: string; event: SessionEvent }[] = [];

const gateway = { mode: "prometheus" as const, gatewayId: "fake", model: { provider: "fake", id: "fake-model" } };

// What the model says, by what it was asked. Claude Code also makes side requests of its own (titles and the like),
// so replies cannot simply be queued in order.
const answers = new Map<string, FakeBlock[][]>();
const willSay = (asked: string, ...replies: string[]): void => void answers.set(asked, [...(answers.get(asked) ?? []), ...replies.map((text) => [{ type: "text" as const, text }])]);
/** The model answers `asked` by running a shell command; once the result comes back it says "tool-done". */
const willRun = (asked: string, command: string): void => void answers.set(asked, [...(answers.get(asked) ?? []), [{ type: "tool_use", name: "Bash", input: { command } }]]);
const isChatTurn = (req: { body: { tools?: unknown[] } }): boolean => Array.isArray(req.body.tools) && req.body.tools.length > 0;
llm.responder = (req) => {
	// Side requests (the title of the chat quotes the first message) carry no tools; only the chat turns are scripted.
	if (!isChatTurn(req)) return undefined;
	if (req.lastUser.startsWith("[tool_result]")) return [{ type: "text", text: "tool-done" }];
	for (const [asked, replies] of answers) {
		if (replies.length && req.lastUser.includes(asked)) return replies.shift()!;
	}
	return undefined;
};

async function settled(id: string, timeoutMs = 60_000): Promise<void> {
	const start = Date.now();
	while (Date.now() - start < timeoutMs) {
		if (events.some((e) => e.sessionId === id && e.event.type === "agent_settled")) return;
		await new Promise((r) => setTimeout(r, 50));
	}
	throw new Error("did not settle");
}

const textOf = (m: ChatMessage): string => {
	const c = (m as { content: unknown }).content;
	if (typeof c === "string") return c;
	return Array.isArray(c) ? c.map((p: { text?: string }) => p.text ?? "").join("") : "";
};
/** "user:hello", "assistant:hi": the conversation as the chat shows it, tool plumbing left out. */
const shown = (s: SessionSnapshot): string[] => s.messages.filter((m) => m.role === "user" || m.role === "assistant").map((m) => `${m.role}:${textOf(m)}`);
const refAt = (s: SessionSnapshot, index: number) => ({ index, role: s.messages[index]!.role, timestamp: s.messages[index]!.timestamp });
const lastSent = (): string => JSON.stringify(llm.requests.filter(isChatTurn).at(-1)!.body.messages);

async function say(id: string, text: string): Promise<void> {
	events = [];
	await host.call("chat.prompt", { sessionId: id, text });
	await settled(id);
}

const OLD = ["user:first question", "assistant:first-answer", "user:second question", "assistant:second-answer-OLD"];

/** A session that has had two exchanges. */
async function twoTurns(): Promise<{ id: string; snap: SessionSnapshot }> {
	willSay("first question", "first-answer");
	willSay("second question", "second-answer-OLD");
	const created = await host.call("session.create", { cwd, runtime: "claude-code", gateway });
	await say(created.id, "first question");
	await say(created.id, "second question");
	return { id: created.id, snap: await host.call("session.open", { sessionId: created.id }) };
}

beforeAll(async () => {
	await llm.start();
	root = await mkdtemp(join(tmpdir(), "prometheus-hostcc-rewind-"));
	cwd = join(root, "work");
	await mkdir(cwd);
	previous = process.env[AGENT_DIR_ENV];
	process.env[AGENT_DIR_ENV] = join(root, "agent");
	host = await PrometheusHost.create({
		dataDir: join(root, "data"),
		cwd,
		builtinPlugins: [],
		listener: {
			event: (sessionId, event) => void events.push({ sessionId, event }),
			uiRequest: () => {},
			uiResolved: () => {},
			sessionsChanged: () => {},
			gatewaysChanged: () => {},
			pluginsChanged: () => {},
			pluginNotify: () => {},
		},
	});
	await host.call("gateway.save", {
		gateway: { id: "fake", name: "fake", format: "anthropic-messages", baseUrl: llm.baseUrl, auth: { type: "native" }, apiKey: "k", models: [{ id: "fake-model", name: "fake" }] },
	});
}, 90_000);

afterAll(async () => {
	await host?.dispose();
	await llm.stop();
	if (previous === undefined) delete process.env[AGENT_DIR_ENV];
	else process.env[AGENT_DIR_ENV] = previous;
	if (root) await rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
});

describe("Claude Code: retry, edit and fork", { timeout: 180_000 }, () => {
	it("declares what it can do, so the chat can grey out the rest", async () => {
		const list = await host.call("runtime.list", {});
		const cc = list.find((r) => r.kind === "claude-code")!;
		expect(cc.capabilities.fork).toBe(true);
		expect(cc.capabilities.rewind).toBe(true);
		expect(cc.capabilities.deleteMessage).toBe(false);
	});

	it("retry answers the last message again and the old answer leaves the context", async () => {
		const { id, snap } = await twoTurns();
		expect(shown(snap)).toEqual(OLD);
		willSay("second question", "second-answer-NEW");
		events = [];
		await host.call("message.retry", { sessionId: id, ref: refAt(snap, 2) });
		await settled(id);
		expect(shown(await host.call("session.open", { sessionId: id }))).toEqual(["user:first question", "assistant:first-answer", "user:second question", "assistant:second-answer-NEW"]);
		expect(lastSent()).toContain("first-answer");
		expect(lastSent()).not.toContain("second-answer-OLD");
		await host.call("session.delete", { sessionId: id });
	});

	it("retry also works from the very first message", async () => {
		const { id, snap } = await twoTurns();
		willSay("first question", "first-answer-NEW");
		events = [];
		await host.call("message.retry", { sessionId: id, ref: refAt(snap, 0) });
		await settled(id);
		expect(shown(await host.call("session.open", { sessionId: id }))).toEqual(["user:first question", "assistant:first-answer-NEW"]);
		expect(lastSent()).not.toContain("second question");
		await host.call("session.delete", { sessionId: id });
	});

	it("edit resends a message with new words", async () => {
		const { id, snap } = await twoTurns();
		willSay("second reworded", "second-answer-EDITED");
		events = [];
		await host.call("message.edit", { sessionId: id, ref: refAt(snap, 2), text: "second reworded" });
		await settled(id);
		expect(shown(await host.call("session.open", { sessionId: id }))).toEqual(["user:first question", "assistant:first-answer", "user:second reworded", "assistant:second-answer-EDITED"]);
		await host.call("session.delete", { sessionId: id });
	});

	it("the rewound conversation is what comes back after closing and reopening", async () => {
		const { id, snap } = await twoTurns();
		willSay("second question", "second-answer-NEW");
		events = [];
		await host.call("message.retry", { sessionId: id, ref: refAt(snap, 2) });
		await settled(id);
		await host.call("session.close", { sessionId: id });
		expect(shown(await host.call("session.open", { sessionId: id }))).toEqual(["user:first question", "assistant:first-answer", "user:second question", "assistant:second-answer-NEW"]);
		await host.call("session.delete", { sessionId: id });
	});

	it("fork at an answer starts a new session that holds the conversation up to it", async () => {
		const { id, snap } = await twoTurns();
		const forked = await host.call("message.fork", { sessionId: id, ref: refAt(snap, 1) });
		expect(forked.snapshot.id).not.toBe(id);
		expect(forked.snapshot.runtime).toBe("claude-code");
		expect(shown(forked.snapshot)).toEqual(["user:first question", "assistant:first-answer"]);
		// the original is untouched
		expect(shown(await host.call("session.open", { sessionId: id }))).toEqual(OLD);
		// and the fork carries on from there without the later turns
		willSay("third question", "third-answer");
		await say(forked.snapshot.id, "third question");
		expect(lastSent()).toContain("first-answer");
		expect(lastSent()).not.toContain("second question");
		await host.call("session.delete", { sessionId: forked.snapshot.id });
		await host.call("session.delete", { sessionId: id });
	});

	it("fork at a question starts just before it and hands its text back for editing", async () => {
		const { id, snap } = await twoTurns();
		const forked = await host.call("message.fork", { sessionId: id, ref: refAt(snap, 2) });
		expect(forked.editorText).toBe("second question");
		expect(shown(forked.snapshot)).toEqual(["user:first question", "assistant:first-answer"]);
		await host.call("session.delete", { sessionId: forked.snapshot.id });
		await host.call("session.delete", { sessionId: id });
	});

	it("retry and fork cut at whole exchanges when a reply used a tool", async () => {
		willSay("first question", "first-answer");
		willRun("tool question", "echo hi");
		const created = await host.call("session.create", { cwd, runtime: "claude-code", gateway });
		const id = created.id;
		await host.call("permission.set", { sessionId: id, mode: "bypassPermissions" });
		await say(id, "first question");
		await say(id, "tool question");
		const snap = await host.call("session.open", { sessionId: id });
		const last = snap.messages.length - 1;
		expect(snap.messages[last]!.role).toBe("assistant");
		const spoken = (s: SessionSnapshot): string[] => shown(s).filter((line) => line.split(":")[1]);
		expect(spoken(snap)).toEqual(["user:first question", "assistant:first-answer", "user:tool question", "assistant:tool-done"]);

		// a fork at the closing reply keeps the whole exchange, tool call and result included
		const forked = await host.call("message.fork", { sessionId: id, ref: refAt(snap, last) });
		expect(spoken(forked.snapshot)).toEqual(spoken(snap));
		await host.call("session.delete", { sessionId: forked.snapshot.id });

		// and retrying from that reply runs the tool question again, over the first exchange only
		willRun("tool question", "echo again");
		events = [];
		await host.call("message.retry", { sessionId: id, ref: refAt(snap, last) });
		await settled(id);
		expect(spoken(await host.call("session.open", { sessionId: id }))).toEqual(["user:first question", "assistant:first-answer", "user:tool question", "assistant:tool-done"]);
		expect(JSON.stringify(llm.requests.filter(isChatTurn).at(-1)!.body.messages)).toContain("echo again");
		await host.call("session.delete", { sessionId: id });
	});

	it("deleting a message is refused with a plain reason, not a generic failure", async () => {
		const { id, snap } = await twoTurns();
		await expect(host.call("message.delete", { sessionId: id, ref: refAt(snap, 2) })).rejects.toMatchObject({ code: "notSupported" });
		await host.call("session.delete", { sessionId: id });
	});
});
