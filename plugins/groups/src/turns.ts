import type { Bot, Group, GroupMessage } from "./types.ts";

/** Words that address every member at once. */
const EVERYONE = ["所有人", "全体成员", "全体", "everyone", "all"];

export const PASS = "[PASS]";

type Named = Pick<Bot, "id" | "name">;

/**
 * Bot ids addressed with @name, in the order they appear. Longer names win over names that are their prefix
 * ("@写手长" is not "@写手"). Returns "all" when the text addresses everyone. Only `bots` count.
 */
export function parseMentions(text: string, bots: readonly Named[]): string[] | "all" {
	const lower = text.toLowerCase();
	for (const word of EVERYONE) {
		const re = new RegExp(`@${word}(?![\\p{L}\\p{N}_])`, "iu");
		if (re.test(lower)) return "all";
	}
	const byLength = [...bots].filter((b) => b.name.trim()).sort((a, b) => b.name.length - a.name.length);
	const hits: { at: number; id: string }[] = [];
	const taken: boolean[] = new Array(text.length).fill(false);
	for (const bot of byLength) {
		const needle = `@${bot.name.toLowerCase()}`;
		let from = 0;
		for (;;) {
			const at = lower.indexOf(needle, from);
			if (at < 0) break;
			from = at + needle.length;
			if (taken[at]) continue;
			for (let i = at; i < at + needle.length; i++) taken[i] = true;
			hits.push({ at, id: bot.id });
		}
	}
	const ordered = hits.sort((a, b) => a.at - b.at).map((h) => h.id);
	return ordered.filter((id, i) => ordered.indexOf(id) === i);
}

/**
 * Mentions of `members` only. Names are matched against every bot first, so "@写手Pro" never counts as "@写手"
 * just because 写手Pro is not in this group.
 */
export function memberMentions(text: string, members: readonly string[], bots: readonly Named[]): string[] | "all" {
	const found = parseMentions(text, bots);
	return found === "all" ? "all" : found.filter((id) => members.includes(id));
}

/** Who answers a user message, in order. */
export function planRound(group: Pick<Group, "members" | "mode">, text: string, bots: readonly Named[]): string[] {
	const ordered = group.members.filter((id) => bots.some((b) => b.id === id));
	if (!ordered.length) return [];
	const mentioned = memberMentions(text, ordered, bots);
	if (mentioned === "all") return ordered;
	if (mentioned.length) return mentioned;
	return group.mode === "all" ? ordered : [ordered[0] as string];
}

/** Members a bot's reply hands on to (never the speaker itself). */
export function handoffs(reply: string, speakerId: string, group: Pick<Group, "members">, bots: readonly Named[]): string[] {
	const others = group.members.filter((id) => id !== speakerId && bots.some((b) => b.id === id));
	const mentioned = memberMentions(reply, others, bots);
	return mentioned === "all" ? others : mentioned;
}

/** The queue after a reply: hand-offs join the end unless they are already waiting. */
export function extendQueue(queue: readonly string[], next: readonly string[]): string[] {
	return [...queue, ...next.filter((id, i) => !queue.includes(id) && next.indexOf(id) === i)];
}

/** The bot chose to stay quiet (or produced nothing). */
export function isPass(text: string): boolean {
	const t = text.trim();
	return !t || /^\[?\s*pass\s*\]?[.。!！]?$/i.test(t);
}

/** Models like to start with their own name ("写手：..."); the UI already shows who spoke. */
export function cleanReply(text: string, name: string): string {
	const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return text.replace(new RegExp(`^\\s*(\\*\\*)?${escaped}(\\*\\*)?\\s*[:：]\\s*`), "").trim();
}

function speakerName(m: GroupMessage, bots: readonly Named[], selfId: string): string {
	if (m.from.kind === "user") return "用户";
	if (m.from.kind === "system") return "系统";
	if (m.from.botId === selfId) return "你";
	return bots.find((b) => b.id === (m.from as { botId: string }).botId)?.name ?? "已移出的成员";
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);
const flat = (s: string) => s.replace(/\s+/g, " ").trim();

/** Replies longer than this are asked to end with a "[摘要]" line. */
export const SUMMARY_MIN = 300;
const SUMMARY_MAX = 80;
/** Full-text part of a turn prompt, in characters; older entries drop to one line beyond it. */
export const FULL_BUDGET = 12_000;
const INDEX_ON_REBUILD = 15;

/** Splits a trailing "[摘要] ..." line off a reply. */
export function extractSummary(text: string): { text: string; summary?: string } {
	const m = /\n[ \t]*\[摘要\][:：]?[ \t]*([^\n]+)\s*$/.exec(text);
	if (!m) return { text };
	const summary = flat(m[1] ?? "").slice(0, SUMMARY_MAX);
	return { text: text.slice(0, m.index).trimEnd(), ...(summary ? { summary } : {}) };
}

/** Rule-based one-liner: the opening, plus mentions, file names, status words and a closing question when they fell outside it. */
export function fallbackSummary(text: string): string {
	const t = flat(text);
	const head = clip(t, SUMMARY_MAX);
	if (t.length <= SUMMARY_MAX) return head;
	const extras: string[] = [];
	const add = (v: string | undefined) => {
		if (v && !head.includes(v) && !extras.includes(v)) extras.push(v);
	};
	for (const x of t.match(/@[\p{L}\p{N}_]+/gu) ?? []) add(x);
	for (const x of t.match(/[\w一-龥-]+\.[A-Za-z0-9]{1,5}\b/g) ?? []) add(x);
	for (const x of t.match(/未通过|已完成|完成|出错|失败|通过/g) ?? []) add(x);
	const q = /[^。！？!?.]*[？?]\s*$/.exec(t);
	if (q) add(clip(q[0].trim(), 40));
	return extras.length ? `${head} [${extras.slice(0, 6).join(" ")}]` : head;
}

const oneLine = (m: GroupMessage, bots: readonly Named[], selfId: string) => `#${m.seq} ${speakerName(m, bots, selfId)}：${m.summary ?? fallbackSummary(m.text)}`;

/** Messages as "#seq name: text" blocks, newest last, full text. */
export function transcript(messages: readonly GroupMessage[], bots: readonly Named[], selfId: string): string {
	return messages.map((m) => `#${m.seq} ${speakerName(m, bots, selfId)}: ${m.text}`).join("\n\n");
}

export interface TurnPromptInput {
	group: Pick<Group, "name" | "mode" | "members">;
	bot: Named;
	/** Messages the bot has not been shown yet; on a rebuild, all of them. */
	fresh: readonly GroupMessage[];
	bots: readonly Named[];
	/** Who called on this bot, when it was @-mentioned. */
	calledBy?: string;
	/** The bot's session is new or was lost: give an index instead of replaying. */
	rebuilt?: boolean;
	/** Messages in the group in total. */
	total?: number;
}

const isSelf = (m: GroupMessage, botId: string) => m.from.kind === "bot" && m.from.botId === botId;

/** Whether the bot must see message `i` of `list` in full. */
function mustRead(list: readonly GroupMessage[], i: number, { group, bot }: TurnPromptInput, lastOther: number): boolean {
	const m = list[i] as GroupMessage;
	if (m.from.kind === "user") return true;
	if (m.mentions?.includes(bot.id)) return true;
	if (m.from.kind !== "bot") return false;
	if (group.mode === "host" && group.members[0] === bot.id) return true;
	const speaker = m.from.botId;
	// A reply from someone this bot called on in an earlier message of its own.
	if (list.slice(0, i).some((p) => isSelf(p, bot.id) && (p.mentions ?? []).includes(speaker))) return true;
	// Round table: the member who just spoke.
	return group.mode === "all" && i === lastOther;
}

/** The message a bot's session receives for one turn: what concerns it in full, the rest as one-line index entries. */
export function turnPrompt(input: TurnPromptInput): string {
	const { group, bot, fresh, bots, calledBy, rebuilt } = input;
	// Own messages stay in `visible` only so hand-offs can be traced; they are never shown back.
	const visible = fresh.filter((m) => !(m.from.kind === "system" && m.status === "error") && !isPass(m.text));
	let lastOther = -1;
	visible.forEach((m, i) => {
		if (m.from.kind === "bot" && !isSelf(m, bot.id)) lastOther = i;
	});
	const full = new Set<number>();
	visible.forEach((m, i) => {
		if (!isSelf(m, bot.id) && mustRead(visible, i, input, lastOther)) full.add(i);
	});
	// Over budget: the oldest drop to a line; the latest user message always stays whole.
	const latestUser = [...visible.keys()].reverse().find((i) => visible[i]?.from.kind === "user");
	let size = [...full].reduce((n, i) => n + (visible[i]?.text.length ?? 0), 0);
	for (const i of [...full].sort((a, b) => a - b)) {
		if (size <= FULL_BUDGET) break;
		if (i === latestUser) continue;
		full.delete(i);
		size -= visible[i]?.text.length ?? 0;
	}
	const indexed = visible.filter((m, i) => !full.has(i) && !isSelf(m, bot.id));
	const shownIndex = rebuilt ? indexed.slice(-INDEX_ON_REBUILD) : indexed;
	const fulls = visible.filter((_, i) => full.has(i));

	const parts: string[] = [];
	if (rebuilt) parts.push(`群「${group.name}」共 ${input.total ?? fresh.length} 条消息。你是新加入或刚重置的，需要背景时用 group_history 工具查（可按 #编号、发言者、关键词）。`);
	else parts.push(`群「${group.name}」里的新消息：`);
	if (shownIndex.length) parts.push(`## 其他消息（摘要，要看全文用 group_history）\n${shownIndex.map((m) => oneLine(m, bots, bot.id)).join("\n")}`);
	if (fulls.length) parts.push(`## 需要你回应的消息\n${transcript(fulls, bots, bot.id)}`);
	if (!shownIndex.length && !fulls.length) parts.push("没有新消息。");
	const called = calledBy ? `${calledBy} 点名让你回答。` : "";
	return `${parts.join("\n\n")}\n\n---\n${called}现在轮到你（${bot.name}）发言。直接说你要说的话，开头不要写自己的名字。没有可补充的就只回复 ${PASS}。`;
}

export interface GroupSectionInput {
	group: Pick<Group, "name" | "topic" | "members"> & Partial<Pick<Group, "mode">>;
	bot: Bot;
	bots: readonly Bot[];
	roomDir: string;
}

/** How several rounds of talk work for this bot, depending on the group's mode and its seat. */
function turnRule(group: GroupSectionInput["group"], bot: Bot): string {
	if (group.mode === "all") return `- 这是圆桌讨论，会进行多轮：看到其他成员的发言后，可以回应、追问、反驳或补充，不要只重复自己说过的。想不出新的内容就回复 ${PASS}；大家都 PASS 时讨论结束。`;
	if (group.members[0] === bot.id) return `- 你是主持人。成员回答后发言权会回到你：任务还没完成就继续 @ 下一位成员安排下一步，完成了就给用户汇总结论；没有要补充的就回复 ${PASS} 结束这一轮。`;
	return `- 你回答后发言权会回到主持人，由他决定是继续讨论还是汇总。需要其他成员配合时可以直接 @ 他。`;
}

/** System prompt section for a bot's session in a group: who it is, who else is here, the rules of the room. */
export function groupSection({ group, bot, bots, roomDir }: GroupSectionInput): string {
	const others = group.members
		.filter((id) => id !== bot.id)
		.map((id) => bots.find((b) => b.id === id))
		.filter((b): b is Bot => Boolean(b))
		.map((b) => `- ${b.name}：${b.intro || "（无简介）"}`)
		.join("\n");
	return `# 你在一个群聊里
你是「${bot.name}」，在群「${group.name}」里和用户以及其他 AI 成员一起协作。${group.topic ? `群话题：${group.topic}。` : ""}

## 你的人设
${bot.persona.trim() || "（未设置，做一个有帮助的成员）"}

## 其他成员
${others || "（没有其他成员）"}

## 群聊规矩
- 只以「${bot.name}」的身份说话，不要替其他成员发言，不要模拟对话。
- 需要别的成员接手时，用 @名字 点名（例如 @${bots.find((b) => b.id !== bot.id && group.members.includes(b.id))?.name ?? "成员"}），并说清楚要他做什么。@ 会立刻让对方发言，所以只在需要对方现在接手时才用；只是提到某人（比如"以后可以再找写手"）就直接写名字，不加 @。
- 没有新的、有用的内容可补充时，只回复 ${PASS}。
${turnRule(group, bot)}
- 你会收到「需要你回应的消息」原文，和其他消息的一行摘要（#编号）。要看某条全文或更早的讨论，调用 group_history 工具，不要凭摘要猜。
- 回复超过 ${SUMMARY_MIN} 字时，在末尾另起一行写 "[摘要] 一句话"（不超过 ${SUMMARY_MAX} 字，写结论和要别人做的事），其他成员会看到它而不是全文。短回复不用写。
- 回复要简洁，除非用户要的是长篇成稿。
- 群共享文件夹是 ${roomDir}，所有成员都能看到；要交付的文件写在这里，并在回复里说出文件名。
- 你在无人值守地运行，不能向用户提问；拿不准时按最合理的理解去做，并说明假设。`;
}
