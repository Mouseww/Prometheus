import type { Bot, Group, GroupMessage } from "./types.ts";

/** Words that address every member at once. */
const EVERYONE = ["所有人", "全体成员", "全体", "everyone", "all"];

export const PASS = "[PASS]";
const MAX_PROMPT_MESSAGES = 40;
const MAX_LINE = 4000;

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

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…（已截断）` : s);

/** Group messages as "name: text" lines, newest last, capped. */
export function transcript(messages: readonly GroupMessage[], bots: readonly Named[], selfId: string): string {
	return messages
		.slice(-MAX_PROMPT_MESSAGES)
		.map((m) => `${speakerName(m, bots, selfId)}: ${clip(m.text, MAX_LINE)}`)
		.join("\n\n");
}

export interface TurnPromptInput {
	group: Pick<Group, "name">;
	bot: Named;
	/** Messages the bot has not been shown yet (its own excluded by the caller or not). */
	fresh: readonly GroupMessage[];
	bots: readonly Named[];
	/** Who called on this bot, when it was @-mentioned. */
	calledBy?: string;
}

/** The message a bot's session receives for one turn. */
export function turnPrompt({ group, bot, fresh, bots, calledBy }: TurnPromptInput): string {
	const lines = transcript(fresh.filter((m) => !(m.from.kind === "bot" && m.from.botId === bot.id)), bots, bot.id);
	const head = lines ? `群「${group.name}」里的新消息：\n\n${lines}\n\n` : `群「${group.name}」里没有新消息。\n\n`;
	const called = calledBy ? `${calledBy} 点名让你回答。` : "";
	return `${head}---\n${called}现在轮到你（${bot.name}）发言。直接说你要说的话，开头不要写自己的名字。没有可补充的就只回复 ${PASS}。`;
}

export interface GroupSectionInput {
	group: Pick<Group, "name" | "topic" | "members">;
	bot: Bot;
	bots: readonly Bot[];
	roomDir: string;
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
- 回复要简洁，除非用户要的是长篇成稿。
- 群共享文件夹是 ${roomDir}，所有成员都能看到；要交付的文件写在这里，并在回复里说出文件名。
- 你在无人值守地运行，不能向用户提问；拿不准时按最合理的理解去做，并说明假设。`;
}
