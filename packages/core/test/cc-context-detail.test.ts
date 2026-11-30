import { describe, expect, it } from "vitest";
import { contextDetailOf } from "../src/agent/claude-code/cc-session.ts";

const reply = (over: Record<string, unknown> = {}) =>
	({
		categories: [
			{ id: "messages", name: "Messages", tokens: 134_000, color: "blue", kind: "used" },
			{ id: "mcp_tools_deferred", name: "MCP tools (deferred)", tokens: 90_000, color: "grey", isDeferred: true },
			{ name: "Since last update", tokens: 32_000, color: "purple", kind: "used" },
		],
		totalTokens: 255_000,
		maxTokens: 400_000,
		rawMaxTokens: 400_000,
		percentage: 64,
		gridRows: [],
		model: "claude",
		memoryFiles: [{ path: "a", type: "project", tokens: 1 }],
		mcpTools: [{ name: "t", serverName: "s", tokens: 1 }, { name: "u", serverName: "s", tokens: 1 }],
		agents: [],
		skills: { totalSkills: 9, includedSkills: 7, tokens: 1, skillFrontmatter: [] },
		isAutoCompactEnabled: true,
		autoCompactThreshold: 365_000,
		apiUsage: null,
		...over,
	}) as never;

describe("contextDetailOf", () => {
	it("keeps rows, kinds and counts from Claude Code's report", () => {
		const d = contextDetailOf(reply());
		expect(d.categories).toEqual([
			{ id: "messages", name: "Messages", tokens: 134_000, kind: "used" },
			{ id: "mcp_tools_deferred", name: "MCP tools (deferred)", tokens: 90_000, kind: "deferred" },
			{ name: "Since last update", tokens: 32_000, kind: "used" },
		]);
		expect(d).toMatchObject({ mcpTools: 2, memoryFiles: 1, agents: 0, skills: 7, autoCompactAt: 365_000 });
	});

	it("leaves the auto-compact point out when Claude Code does not compact by itself", () => {
		expect(contextDetailOf(reply({ isAutoCompactEnabled: false })).autoCompactAt).toBeUndefined();
	});
});
