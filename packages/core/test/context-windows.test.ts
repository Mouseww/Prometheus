import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { WindowMemory } from "../src/agent/context-windows.ts";

let dir = "";
beforeEach(() => {
	dir = mkdtempSync(join(tmpdir(), "windows-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("WindowMemory", () => {
	it("returns nothing for a model that never reported", () => {
		expect(new WindowMemory(join(dir, "w.json")).get("claude-code", "opus")).toBeUndefined();
	});

	it("remembers a reported window across restarts, per model", () => {
		const file = join(dir, "w.json");
		new WindowMemory(file).set("claude-code", "opus", 1_000_000);
		const again = new WindowMemory(file);
		expect(again.get("claude-code", "opus")).toBe(1_000_000);
		expect(again.get("claude-code", "sonnet")).toBeUndefined();
	});

	it("ignores a zero or negative window, and survives a broken file", () => {
		const file = join(dir, "w.json");
		const memory = new WindowMemory(file);
		memory.set("codex", "m", 0);
		memory.set("codex", "m", -5);
		expect(memory.get("codex", "m")).toBeUndefined();
		const broken = new WindowMemory(join(dir, "missing", "none.json"));
		expect(broken.get("codex", "m")).toBeUndefined();
	});
});
