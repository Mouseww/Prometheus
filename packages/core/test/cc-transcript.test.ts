import { describe, expect, it } from "vitest";
import { transcriptToMessages } from "../src/agent/claude-code/transcript.ts";

const user = (content: unknown) => ({ type: "user", message: { content }, timestamp: 1 });

describe("transcriptToMessages", () => {
	it("keeps what the user typed", () => {
		const out = transcriptToMessages([user("hello")], "anthropic");
		expect(out).toHaveLength(1);
		expect(out[0]).toMatchObject({ role: "user", content: "hello" });
	});

	it("drops the bookkeeping Claude Code writes for a slash command", () => {
		const out = transcriptToMessages(
			[
				user("<command-name>/model</command-name>\n<command-message>model</command-message>\n<command-args>opus</command-args>"),
				user("<local-command-stdout>Set model to `opus (claude-opus-5-5)`</local-command-stdout>"),
				user([{ type: "text", text: "<local-command-caveat>Caveat: ...</local-command-caveat>" }]),
				user("go on"),
			],
			"anthropic",
		);
		expect(out.map((m) => (m.role === "user" ? m.content : ""))).toEqual(["go on"]);
	});
});
