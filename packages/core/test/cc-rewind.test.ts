// Finding a chat message in a Claude Code transcript (regenerate, edit, fork).
import { describe, expect, it } from "vitest";
import { bodyText, chainOf, locatePrompt, type RawEntry } from "../src/agent/claude-code/rewind.ts";

const user = (uuid: string, content: unknown, extra: Partial<RawEntry> = {}): RawEntry => ({ type: "user", uuid, message: { content }, ...extra });
const reply = (uuid: string, text = "reply"): RawEntry => ({ type: "assistant", uuid, message: { content: [{ type: "text", text }] } });
const toolUse = (uuid: string): RawEntry => ({ type: "assistant", uuid, message: { content: [{ type: "tool_use", id: "t1", name: "Bash", input: {} }] } });
const toolResult = (uuid: string): RawEntry => user(uuid, [{ type: "tool_result", tool_use_id: "t1", content: "ok" }]);

describe("chainOf", () => {
	it("marks the messages the user typed and leaves tool results and sub-agent output out of that", () => {
		const chain = chainOf([user("u1", "hello"), toolUse("a1"), toolResult("r1"), reply("a2"), user("u2", "from a sub-agent", { parent_tool_use_id: "t9" })]);
		expect(chain.map((e) => [e.uuid, e.prompt])).toEqual([["u1", true], ["a1", false], ["r1", false], ["a2", false]]);
	});

	it("reads a prompt made of blocks, pictures included", () => {
		const [entry] = chainOf([user("u1", [{ type: "text", text: "look " }, { type: "image", source: {} }, { type: "text", text: "here" }])]);
		expect(entry).toMatchObject({ prompt: true, text: "look here" });
	});
});

describe("locatePrompt", () => {
	const raw = [user("u1", "one"), reply("a1"), user("u2", "two"), toolUse("a2"), toolResult("r2"), reply("a3"), user("u3", "three"), reply("a4")];
	const chain = chainOf(raw);
	const chat = ["one", "two", "three"];

	it("finds the chat's message in the transcript and reports the entries around it", () => {
		expect(locatePrompt(chain, chat, 2)).toEqual({ prompt: expect.objectContaining({ uuid: "u3" }), beforeUuid: "a3", turnEndUuid: "a4" });
		// the middle exchange has a tool call: it ends at the last reply before the next prompt
		expect(locatePrompt(chain, chat, 1)).toEqual({ prompt: expect.objectContaining({ uuid: "u2" }), beforeUuid: "a1", turnEndUuid: "a3" });
	});

	it("has nothing before the first prompt", () => {
		expect(locatePrompt(chain, chat, 0).beforeUuid).toBeUndefined();
	});

	it("still finds the right prompt when the chat starts with messages that were never in the transcript", () => {
		// the first two came from another agent; they have no entry, the rest line up
		const seeded = ["from pi", "also from pi", ...chat];
		expect(locatePrompt(chain, seeded, 3).prompt.uuid).toBe("u2");
		expect(() => locatePrompt(chain, seeded, 1)).toThrowError(expect.objectContaining({ code: "messageNotFound" }));
	});

	it("skips user entries the chat never shows: an interruption, a background task's notice", () => {
		// Claude Code writes these as user text; counting them as prompts put every earlier message out of reach
		const noisy = chainOf([
			user("u1", "one"),
			toolUse("a1"),
			user("x1", "[Request interrupted by user]"),
			user("u2", "two"),
			reply("a2"),
			user("x2", "<task-notification>\n<task-id>b1</task-id>\n</task-notification>"),
			reply("a3"),
			user("u3", "three"),
			reply("a4"),
		]);
		expect(locatePrompt(noisy, chat, 0)).toEqual({ prompt: expect.objectContaining({ uuid: "u1" }), beforeUuid: undefined, turnEndUuid: "x1" });
		// the reply to the task notice belongs to the exchange the chat shows it in, so a fork at it keeps it
		expect(locatePrompt(noisy, chat, 1)).toEqual({ prompt: expect.objectContaining({ uuid: "u2" }), beforeUuid: "x1", turnEndUuid: "a3" });
	});

	it("tells repeated messages apart by their order", () => {
		const repeated = chainOf([user("u1", "go on"), reply("a1"), user("u2", "two"), reply("a2"), user("x1", "[Request interrupted by user]"), user("u3", "go on"), reply("a3")]);
		expect(locatePrompt(repeated, ["go on", "two", "go on"], 0).prompt.uuid).toBe("u1");
		expect(locatePrompt(repeated, ["go on", "two", "go on"], 2).prompt.uuid).toBe("u3");
	});

	it("refuses a message the transcript no longer agrees with", () => {
		expect(() => locatePrompt(chain, ["one", "two", "something else"], 2)).toThrowError(expect.objectContaining({ code: "messageChanged" }));
		expect(() => locatePrompt(chain, chat, 5)).toThrowError(expect.objectContaining({ code: "messageNotFound" }));
	});

	it("ignores surrounding whitespace when comparing text", () => {
		expect(locatePrompt(chain, ["one", "two", "  three\n"], 2).prompt.uuid).toBe("u3");
	});
});

describe("bodyText", () => {
	it("joins text blocks and skips the rest", () => {
		expect(bodyText("plain")).toBe("plain");
		expect(bodyText([{ type: "text", text: "a" }, { type: "image" }, { type: "text", text: "b" }])).toBe("ab");
		expect(bodyText(undefined)).toBe("");
	});
});
