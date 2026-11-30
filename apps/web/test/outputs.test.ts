import { describe, expect, it } from "vitest";
import type { ChatMessage } from "@prometheus/protocol";
import { writtenFiles } from "../src/lib/outputs.ts";

const call = (name: string, path?: unknown) => ({ type: "toolCall", id: `${name}-${String(path)}`, name, arguments: path === undefined ? {} : { path } });
const assistant = (...content: unknown[]) => ({ role: "assistant", content, timestamp: 0 }) as unknown as ChatMessage;

describe("writtenFiles", () => {
	it("lists written and edited files once, latest first", () => {
		const messages = [assistant(call("write", "a.ts"), call("read", "x.ts")), { role: "user", content: "hi", timestamp: 0 } as unknown as ChatMessage, assistant(call("edit", "b.ts"), call("edit", "a.ts"))];
		expect(writtenFiles(messages)).toEqual(["a.ts", "b.ts"]);
	});

	it("skips calls without a path", () => {
		expect(writtenFiles([assistant(call("write"), call("edit", ""), call("write", 3))])).toEqual([]);
	});
});
