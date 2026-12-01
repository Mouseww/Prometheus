// Claude Code SDK messages -> chat messages and wire events (CcMapper), with synthetic streams.
import type { ChatMessage, SessionEvent } from "@prometheus/protocol";
import { describe, expect, it } from "vitest";
import { CcMapper } from "../src/agent/claude-code/event-map.ts";

const ev = (event: unknown) => ({ type: "stream_event", event });
const start = () => ev({ type: "message_start", message: { model: "m", usage: {} } });
const text = (index: number, body: string) => [
	ev({ type: "content_block_start", index, content_block: { type: "text" } }),
	ev({ type: "content_block_delta", index, delta: { type: "text_delta", text: body } }),
	ev({ type: "content_block_stop", index }),
];
const tool = (index: number, id: string) => [
	ev({ type: "content_block_start", index, content_block: { type: "tool_use", id, name: "Read" } }),
	ev({ type: "content_block_delta", index, delta: { type: "input_json_delta", partial_json: '{"file_path":"a.txt"}' } }),
	ev({ type: "content_block_stop", index }),
];
const stop = (reason = "tool_use") => [ev({ type: "message_delta", delta: { stop_reason: reason }, usage: {} }), ev({ type: "message_stop" })];
const result = (id: string) => ({ type: "user", message: { role: "user", content: [{ type: "tool_result", tool_use_id: id, content: "ok" }] } });

function run(stream: unknown[], end?: (m: CcMapper) => void): { mapper: CcMapper; events: SessionEvent[] } {
	const events: SessionEvent[] = [];
	const mapper = new CcMapper({ provider: "p", emit: (e) => events.push(e), now: () => 1 });
	mapper.user("read both");
	for (const msg of stream) mapper.handle(msg);
	end?.(mapper);
	return { mapper, events };
}

/** The chat list a client builds from the events (apps/web store `reduce`): start appends, end replaces a last message of the same role. */
function clientList(events: SessionEvent[]): ChatMessage[] {
	const list: ChatMessage[] = [];
	for (const e of events) {
		if (e.type === "message_start") list.push(e.message);
		else if (e.type === "message_end") {
			if (list.at(-1)?.role === e.message.role) list[list.length - 1] = e.message;
			else list.push(e.message);
		}
	}
	return list;
}

const shape = (list: ChatMessage[]) => list.map((m) => (m.role === "toolResult" ? `toolResult:${m.toolCallId}` : m.role));

describe("CcMapper: tool results that come back while the reply is still streaming", () => {
	// Claude Code runs a tool as soon as its block is complete, so its result can arrive before the reply ends.
	const midStream = [start(), ...text(0, "Reading both."), ...tool(1, "t1"), result("t1"), ...tool(2, "t2"), ...stop(), result("t2")];

	it("keeps the reply whole and puts the results after it", () => {
		const { mapper } = run(midStream);
		expect(shape(mapper.messages)).toEqual(["user", "assistant", "toolResult:t1", "toolResult:t2"]);
		const reply = mapper.messages[1];
		expect(reply?.role === "assistant" && reply.content.map((c) => c.type)).toEqual(["text", "toolCall", "toolCall"]);
	});

	it("gives a client the same list, with the reply shown once", () => {
		const { mapper, events } = run(midStream);
		expect(shape(clientList(events))).toEqual(shape(mapper.messages));
	});

	it("still reports the finished tool at once, before the reply ends", () => {
		const { events } = run(midStream);
		const done = events.findIndex((e) => e.type === "tool_execution_end" && e.toolCallId === "t1");
		const replyEnd = events.findIndex((e) => e.type === "message_end" && e.message.role === "assistant");
		expect(done).toBeGreaterThan(-1);
		expect(done).toBeLessThan(replyEnd);
	});

	it("keeps a held result when the run stops in the middle of the reply", () => {
		const { mapper, events } = run([start(), ...text(0, "Reading."), ...tool(1, "t1"), result("t1")], (m) => m.finish(true));
		expect(shape(mapper.messages)).toEqual(["user", "assistant", "toolResult:t1"]);
		expect(shape(clientList(events))).toEqual(shape(mapper.messages));
	});

	it("leaves results that come after the reply where they were", () => {
		const { mapper, events } = run([start(), ...tool(0, "t1"), ...stop(), result("t1"), start(), ...text(0, "Done."), ...stop("end_turn")]);
		expect(shape(mapper.messages)).toEqual(["user", "assistant", "toolResult:t1", "assistant"]);
		expect(shape(clientList(events))).toEqual(shape(mapper.messages));
	});
});

describe("CcMapper: context size of a resumed transcript", () => {
	const reply = (totalTokens: number) => ({ role: "assistant", content: [], usage: { totalTokens }, stopReason: "stop", timestamp: 1 }) as unknown as ChatMessage;
	const make = () => new CcMapper({ provider: "p", emit: () => undefined, now: () => 1 });

	it("takes the last reply's usage, so a chat opened from history shows its size before anything is sent", () => {
		const mapper = make();
		expect(mapper.lastContext).toBe(0);
		mapper.setMessages([reply(1200), reply(3400)]);
		expect(mapper.lastContext).toBe(3400);
	});

	it("keeps the known size when the history carries no usage, and clears it for an empty history", () => {
		const mapper = make();
		mapper.setMessages([reply(500)]);
		mapper.setMessages([{ role: "user", content: "hi", timestamp: 1 } as ChatMessage]);
		expect(mapper.lastContext).toBe(500);
		mapper.setMessages([]);
		expect(mapper.lastContext).toBe(0);
	});
});
