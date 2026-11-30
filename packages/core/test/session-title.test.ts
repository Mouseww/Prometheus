import { describe, expect, it } from "vitest";
import { cleanTitle, titleRequest, TITLE_INPUT_LIMIT, TITLE_MAX_CHARS } from "../src/session-title.ts";

describe("cleanTitle", () => {
	it("keeps a plain short title", () => {
		expect(cleanTitle("修复侧边栏毛玻璃效果")).toBe("修复侧边栏毛玻璃效果");
	});

	it("strips quotes, a label prefix, markdown and trailing punctuation", () => {
		expect(cleanTitle('"Fix the login bug."')).toBe("Fix the login bug");
		expect(cleanTitle("标题：「重构会话列表」。")).toBe("重构会话列表");
		expect(cleanTitle("Title: **Plan the release**")).toBe("Plan the release");
		expect(cleanTitle("# Write a weekly report")).toBe("Write a weekly report");
	});

	it("uses the first non-empty line only", () => {
		expect(cleanTitle("\n\n会话标题生成\n解释：这是因为……")).toBe("会话标题生成");
	});

	it("drops a thinking block some models leave in the text", () => {
		expect(cleanTitle("<think>user wants a title</think>\nDeploy checklist")).toBe("Deploy checklist");
	});

	it("caps the length", () => {
		expect(cleanTitle("字".repeat(100))?.length).toBe(TITLE_MAX_CHARS);
	});

	it("returns null when nothing usable is left", () => {
		expect(cleanTitle("")).toBeNull();
		expect(cleanTitle('  "" 。 ')).toBeNull();
	});
});

describe("titleRequest", () => {
	it("puts the trimmed message in a single user turn and limits its size", () => {
		const req = titleRequest(`  ${"a".repeat(TITLE_INPUT_LIMIT + 500)}  `);
		expect(req.systemPrompt).toContain("title");
		expect(req.messages).toHaveLength(1);
		const content = req.messages[0]!.content;
		expect(typeof content === "string" && content.length).toBeLessThanOrEqual(TITLE_INPUT_LIMIT);
	});
});
