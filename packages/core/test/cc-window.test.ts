import { describe, expect, it } from "vitest";
import { autoCompactWindowOf, gatewayWindowEnv } from "../src/agent/claude-code/cc-window.ts";

describe("gatewayWindowEnv", () => {
	it("passes the gateway's window and the user's auto-compact window", () => {
		expect(gatewayWindowEnv(1_048_576, {}, { autoCompactWindow: 400000 })).toEqual({ CLAUDE_CODE_MAX_CONTEXT_TOKENS: "1048576", CLAUDE_CODE_AUTO_COMPACT_WINDOW: "400000" });
	});
	it("prefers the settings env over the top-level key", () => {
		expect(autoCompactWindowOf({ env: { CLAUDE_CODE_AUTO_COMPACT_WINDOW: "300000" }, autoCompactWindow: 400000 })).toBe("300000");
	});
	it("leaves variables already set alone", () => {
		expect(gatewayWindowEnv(1_000_000, { CLAUDE_CODE_MAX_CONTEXT_TOKENS: "500000", CLAUDE_CODE_AUTO_COMPACT_WINDOW: "200000" }, { autoCompactWindow: 400000 })).toEqual({});
	});
	it("adds nothing without a window or a setting", () => {
		expect(gatewayWindowEnv(undefined, {}, null)).toEqual({});
		expect(autoCompactWindowOf({ autoCompactWindow: "abc" })).toBeUndefined();
	});
});
