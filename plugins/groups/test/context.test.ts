import { describe, expect, it } from "vitest";
import { readHistory } from "../src/history.ts";
import { extractSummary, fallbackSummary, FULL_BUDGET, turnPrompt } from "../src/turns.ts";
import type { GroupMessage } from "../src/types.ts";

const bots = [
	{ id: "h", name: "主持人" },
	{ id: "w", name: "写手" },
	{ id: "c", name: "评审" },
];
const m = (seq: number, from: GroupMessage["from"], text: string, extra: Partial<GroupMessage> = {}): GroupMessage => ({ id: `m${seq}`, seq, at: 0, from, text, ...extra });
const U = { kind: "user" } as const;
const B = (botId: string) => ({ kind: "bot", botId }) as const;
const group = (mode: "host" | "all") => ({ name: "G", mode, members: ["h", "w", "c"] });

describe("summary", () => {
	it("splits a trailing summary line off", () => {
		expect(extractSummary("正文\n[摘要] 一句话")).toEqual({ text: "正文", summary: "一句话" });
		expect(extractSummary("没有摘要")).toEqual({ text: "没有摘要" });
	});
	it("falls back to the opening plus mentions and a closing question", () => {
		const s = fallbackSummary(`${"铺垫".repeat(60)} 请 @评审 看 draft.md 可以吗？`);
		expect(s).toContain("@评审");
		expect(s).toContain("draft.md");
		expect(s).toContain("可以吗？");
	});
});

describe("layered prompt", () => {
	const writer = bots[1] as { id: string; name: string };
	it("gives the user's words in full and other bots as one line", () => {
		const fresh = [m(1, U, "写首诗"), m(2, B("c"), "长".repeat(500), { summary: "评审的结论" })];
		const p = turnPrompt({ group: group("host"), bot: writer, fresh, bots });
		expect(p).toContain("#1 用户: 写首诗");
		expect(p).toContain("#2 评审：评审的结论");
		expect(p).not.toContain("长".repeat(100));
	});
	it("shows the host every member's full reply", () => {
		const p = turnPrompt({ group: group("host"), bot: bots[0] as { id: string; name: string }, fresh: [m(2, B("c"), "完整评审意见")], bots });
		expect(p).toContain("#2 评审: 完整评审意见");
	});
	it("shows a reply from someone the bot called on, and drops passes and errors", () => {
		const fresh = [m(1, B("w"), "请 @评审 看", { mentions: ["c"] }), m(2, B("c"), "评审的完整回复"), m(3, { kind: "system" }, "出错了", { status: "error" }), m(4, B("h"), "[PASS]")];
		const p = turnPrompt({ group: group("all"), bot: writer, fresh, bots });
		expect(p).toContain("#2 评审: 评审的完整回复");
		expect(p).not.toContain("出错了");
		expect(p).not.toContain("#4");
	});
	it("demotes the oldest full messages over budget but keeps the latest user message", () => {
		const big = "x".repeat(FULL_BUDGET - 100);
		const fresh = [m(1, U, big), m(2, U, big), m(3, U, "最新")];
		const p = turnPrompt({ group: group("host"), bot: writer, fresh, bots });
		expect(p).toContain("#3 用户: 最新");
		expect(p).toContain("#1 用户：");
	});
	it("on a rebuild gives the total and an index, not a replay", () => {
		const fresh = Array.from({ length: 30 }, (_, i) => m(i + 1, B("c"), `发言${i + 1}`));
		const p = turnPrompt({ group: group("host"), bot: writer, fresh, bots, rebuilt: true, total: 30 });
		expect(p).toContain("共 30 条");
		expect(p).toContain("#30 评审：发言30");
		expect(p).not.toContain("#10 评审");
	});
});

describe("group_history", () => {
	const all = [m(1, U, "苹果"), m(2, B("w"), "香蕉"), m(3, B("w"), "苹果派"), m(4, B("c"), "梨")];
	it("filters by speaker, keyword and range", () => {
		expect(readHistory(all, bots, { speaker: "写手" })).toContain("#3");
		expect(readHistory(all, bots, { speaker: "写手" })).not.toContain("#1");
		expect(readHistory(all, bots, { query: "苹果" })).toContain("#3");
		expect(readHistory(all, bots, { from: 2, to: 2 })).toContain("香蕉");
		expect(readHistory(all, bots, { query: "没有" })).toBe("没有符合条件的消息。");
	});
	it("continues with from= when limited", () => {
		expect(readHistory(all, bots, { from: 1, limit: 2 })).toContain("from=3");
	});
});
