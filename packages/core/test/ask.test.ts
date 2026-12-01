import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type AskState, type ChatMessage, type SessionEvent, parseAskCommand } from "@prometheus/protocol";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderTranscript } from "../src/agent/handoff.ts";
import { ASK_SYSTEM_PROMPT, type AskContext, type AskModel, AskService, type AskStream, type AskStreamEvent, askPrompt } from "../src/ask/service.ts";
import { AskStore } from "../src/ask/store.ts";

const usage = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } };
const conversation = [
	{ role: "user", content: "fix the login test", timestamp: 1 },
	{ role: "assistant", content: [{ type: "text", text: "I chose plan A" }], provider: "p", model: "m", usage, stopReason: "stop", timestamp: 2 },
] as unknown as ChatMessage[];

/** A model call the test drives: it records the context and streams the given pieces, or waits to be aborted. */
function fakeModel(pieces: string[], opts: { hang?: boolean; fail?: string } = {}) {
	const calls: { context: AskContext; signal: AbortSignal; args: unknown[] }[] = [];
	const model: AskModel = {
		ref: { provider: "gw", id: "small" },
		contextWindow: 1000,
		stream(context, signal, ...rest: unknown[]): AskStream {
			calls.push({ context, signal, args: rest });
			let aborted = false;
			return {
				async *[Symbol.asyncIterator](): AsyncIterator<AskStreamEvent> {
					for (const delta of pieces) yield { type: "text_delta", delta };
					if (opts.hang) {
						if (!signal.aborted) await new Promise<void>((resolve) => signal.addEventListener("abort", () => resolve(), { once: true }));
						aborted = true;
					}
				},
				async result() {
					if (aborted) return { stopReason: "aborted", content: [] };
					if (opts.fail) return { stopReason: "error", errorMessage: opts.fail, content: [] };
					return { stopReason: "stop", content: [{ type: "text", text: pieces.join("") }] };
				},
			};
		},
	};
	return { model, calls };
}

let dir: string;
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "ask-"));
});
afterEach(() => {
	vi.useRealTimers();
	rmSync(dir, { recursive: true, force: true });
});

function harness(model: AskModel | undefined, messages: ChatMessage[] = conversation) {
	const store = new AskStore(() => dir, 50);
	const events: SessionEvent[] = [];
	const live = { messages };
	const service = new AskService({
		store,
		messages: () => live.messages,
		model: () => model,
		emit: (_id, e) => void events.push(e),
	});
	const settled = () => new Promise<AskState>((resolve) => {
		const check = () => {
			const last = [...events].reverse().find((e): e is Extract<SessionEvent, { type: "ask_update" }> => e.type === "ask_update");
			if (last && !last.ask.turns.some((t) => t.pending)) resolve(last.ask);
			else setTimeout(check, 1);
		};
		check();
	});
	return { store, service, events, live, settled };
}

describe("parseAskCommand", () => {
	it("takes the question after /btw and ignores other text", () => {
		expect(parseAskCommand("/btw why plan A?")).toBe("why plan A?");
		expect(parseAskCommand("  /btw  ")).toBe("");
		expect(parseAskCommand("/btwx no")).toBeUndefined();
		expect(parseAskCommand("hello /btw")).toBeUndefined();
	});
});

describe("renderTranscript", () => {
	it("keeps the newest lines within budget and marks the cut", () => {
		const many = Array.from({ length: 20 }, (_, i) => ({ role: "user", content: `message ${i} ${"x".repeat(50)}`, timestamp: i })) as unknown as ChatMessage[];
		const lines = renderTranscript(many, { totalChars: 200, toolResultChars: 10 });
		expect(lines[0]).toBe("[earlier messages omitted]");
		expect(lines.at(-1)).toContain("message 19");
		expect(lines.length).toBeLessThan(6);
	});
});

describe("askPrompt", () => {
	it("puts the conversation first, then earlier answered questions, then the question", () => {
		const text = askPrompt(conversation, [{ id: "1", question: "q1", answer: "a1", basedOn: 2, basedOnTurns: 2, at: 1 }], "q2");
		expect(text.indexOf("<conversation>")).toBe(0);
		expect(text).toContain("Assistant: I chose plan A");
		expect(text.indexOf("Q: q1\nA: a1")).toBeGreaterThan(text.indexOf("</conversation>"));
		expect(text.endsWith("q2")).toBe(true);
	});

	it("is identical for the same conversation, so the provider can cache it", () => {
		expect(askPrompt(conversation, [], "same")).toBe(askPrompt(conversation, [], "same"));
	});
});

describe("AskService", () => {
	it("streams an answer, saves it, and never passes tools", async () => {
		const { model, calls } = fakeModel(["Because ", "of the rule."]);
		const h = harness(model);
		const before = JSON.stringify(h.live.messages);
		h.service.send("s1", "why plan A?");
		const state = await h.settled();
		expect(state.turns).toHaveLength(1);
		expect(state.turns[0]).toMatchObject({ question: "why plan A?", answer: "Because of the rule.", basedOn: 2, basedOnTurns: 2, model: "gw/small" });
		expect(h.events.filter((e) => e.type === "ask_delta")).toHaveLength(2);
		expect(calls[0]!.context.systemPrompt).toBe(ASK_SYSTEM_PROMPT);
		expect(Object.keys(calls[0]!.context)).toEqual(["systemPrompt", "messages"]);
		expect(JSON.stringify(h.live.messages)).toBe(before);
		const saved = JSON.parse(readFileSync(join(dir, "s1.json"), "utf8"));
		expect(saved.turns[0].answer).toBe("Because of the rule.");
	});

	it("uses the latest conversation for every question", async () => {
		const { model, calls } = fakeModel(["ok"]);
		const h = harness(model);
		h.service.send("s1", "first");
		await h.settled();
		h.live.messages = [...conversation, { role: "user", content: "new message", timestamp: 3 } as unknown as ChatMessage];
		h.service.send("s1", "second");
		const state = await h.settled();
		expect(calls[1]!.context.messages[0]!.content).toContain("new message");
		expect(state.turns[1]!.basedOn).toBe(3);
		expect(state.turns[0]!.basedOn).toBe(2);
	});

	it("refuses a second question while one is being answered, and stops on abort", async () => {
		const { model } = fakeModel(["partial"], { hang: true });
		const h = harness(model);
		h.service.send("s1", "slow");
		expect(() => h.service.send("s1", "again")).toThrow(/askBusy/);
		h.service.abort("s1");
		const state = await h.settled();
		expect(state.turns[0]).toMatchObject({ answer: "partial", error: "stopped" });
	});

	it("records a model error on the turn", async () => {
		const h = harness(fakeModel([], { fail: "quota" }).model);
		h.service.send("s1", "q");
		const state = await h.settled();
		expect(state.turns[0]!.error).toBe("quota");
	});

	it("says so when no model can be called", () => {
		const h = harness(undefined);
		expect(() => h.service.send("s1", "q")).toThrow(/askNoModel/);
		expect(h.service.state("s1").effectiveModel).toBeUndefined();
	});

	it("rejects an empty question", () => {
		expect(() => harness(fakeModel([]).model).service.send("s1", "  ")).toThrow(/messageEmpty/);
	});

	it("survives a restart: a new store reads the saved thread", async () => {
		const h = harness(fakeModel(["kept"]).model);
		h.service.send("s1", "q");
		await h.settled();
		expect(new AskStore(() => dir).get("s1").turns[0]!.answer).toBe("kept");
	});

	it("clears with undo, and the undo expires", async () => {
		const h = harness(fakeModel(["a"]).model);
		h.service.send("s1", "q");
		await h.settled();
		const { undoToken } = h.service.clear("s1");
		expect(h.service.state("s1").turns).toHaveLength(0);
		expect(h.service.restore("s1", undoToken).turns).toHaveLength(1);
		const second = h.service.clear("s1");
		await new Promise((r) => setTimeout(r, 80));
		expect(() => h.service.restore("s1", second.undoToken)).toThrow(/askUndoExpired/);
	});

	it("keeps a chosen model across clearing", () => {
		const h = harness(fakeModel([]).model);
		h.service.setModel("s1", { provider: "gw", id: "big" });
		h.service.clear("s1");
		expect(h.service.state("s1").model).toEqual({ provider: "gw", id: "big" });
	});

	it("erase deletes the file", async () => {
		const h = harness(fakeModel(["a"]).model);
		h.service.send("s1", "q");
		await h.settled();
		h.service.erase("s1");
		expect(existsSync(join(dir, "s1.json"))).toBe(false);
	});
});

describe("AskStore", () => {
	it("sets a corrupt file aside and starts empty", () => {
		mkdirSync(dir, { recursive: true });
		writeFileSync(join(dir, "s1.json"), "{not json");
		expect(new AskStore(() => dir).get("s1").turns).toEqual([]);
		expect(readdirSync(dir)).toContain("s1.json.bad");
	});

	it("drops a turn that was still pending when the app stopped", () => {
		writeFileSync(join(dir, "s1.json"), JSON.stringify({ version: 1, turns: [{ id: "1", question: "q", answer: "", basedOn: 0, basedOnTurns: 0, at: 1, pending: true }] }));
		expect(new AskStore(() => dir).get("s1").turns).toEqual([]);
	});

	it("never uses the session id as a path", () => {
		const store = new AskStore(() => dir);
		store.save("../evil", { turns: [] });
		expect(readdirSync(dir)).toEqual(["___evil.json"]);
	});

	it("reports a failed save and keeps the thread in memory", () => {
		const file = join(dir, "blocked");
		writeFileSync(file, "a file where the folder should be");
		const store = new AskStore(() => file);
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		expect(store.save("s1", { turns: [] })).toBe(false);
		expect(store.unsaved("s1")).toBe(true);
		expect(store.get("s1")).toEqual({ turns: [] });
		warn.mockRestore();
	});
});
