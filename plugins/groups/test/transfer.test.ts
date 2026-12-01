import { describe, expect, it } from "vitest";
import { exportJson, exportMarkdown, forwardText, parseImport } from "../src/transfer.ts";
import type { Bot, Group, GroupMessage } from "../src/types.ts";

const bot = (id: string, name: string): Bot => ({ id, name, avatar: "x", intro: "i", persona: "p", runtime: "codex", createdAt: 0 });
const group: Group = { id: "g", name: "G", topic: "t", members: ["a"], mode: "host", access: "readonly", maxHops: 8, sessions: { a: "s" }, cursor: {}, createdAt: 0, updatedAt: 0 };
const msg: GroupMessage = { id: "m", seq: 1, at: 0, from: { kind: "bot", botId: "a" }, text: "hi @写手\nline2" };

describe("transfer", () => {
	it("exports setup without sessions and imports it back", () => {
		const json = exportJson(group, [bot("a", "写手")]);
		expect(json).not.toContain("\"s\"");
		const data = parseImport(json);
		expect(data.name).toBe("G");
		expect(data.bots[0]?.runtime).toBe("codex");
	});
	it("rejects foreign files", () => {
		expect(() => parseImport("{}")).toThrow();
		expect(() => parseImport("nope")).toThrow();
	});
	it("forward quotes the text and disarms @", () => {
		const t = forwardText("G", msg, [bot("a", "写手")]);
		expect(t.startsWith("> 转发自「G」· 写手\n> hi ＠写手\n> line2")).toBe(true);
	});
	it("markdown export lists speakers", () => {
		expect(exportMarkdown(group, [bot("a", "写手")], [msg])).toContain("**写手**");
	});
});
