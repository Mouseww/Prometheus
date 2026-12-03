import { describe, expect, it } from "vitest";
import type { ChatMessage } from "@bambao/protocol";
import { editedPaths } from "../src/lib/editedPaths.ts";

const call = (name: string, path?: unknown) => ({ type: "toolCall", id: `${name}-${String(path)}`, name, arguments: path === undefined ? {} : { path } });
const assistant = (...content: unknown[]) => ({ role: "assistant", content, timestamp: 0 }) as unknown as ChatMessage;
const user = { role: "user", content: "hi", timestamp: 0 } as unknown as ChatMessage;

describe("editedPaths", () => {
	it("lists files written or edited, once each, ignoring other tools and empty paths", () => {
		const messages = [assistant(call("write", "a.ts"), call("read", "x.ts"), call("edit", "")), user, assistant(call("edit", "b.ts"), call("edit", "a.ts"))];
		expect(editedPaths(messages)).toEqual(["a.ts", "b.ts"]);
	});

	it("follows a streamed message that is replaced by a newer copy", () => {
		const first = assistant(call("edit", "a.ts"));
		const history = [first];
		expect(editedPaths(history)).toEqual(["a.ts"]);
		// The store never mutates a message: a streamed update swaps in a new object, which must be read afresh.
		const grown = assistant(call("edit", "a.ts"), call("write", "c.ts"));
		expect(editedPaths([grown])).toEqual(["a.ts", "c.ts"]);
		// The earlier object still answers for itself.
		expect(editedPaths(history)).toEqual(["a.ts"]);
	});

	it("returns a fresh array the caller may keep", () => {
		const messages = [assistant(call("edit", "a.ts"))];
		const a = editedPaths(messages);
		a.push("mutated");
		expect(editedPaths(messages)).toEqual(["a.ts"]);
	});
});
