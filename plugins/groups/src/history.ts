import type { Bot, GroupMessage } from "./types.ts";

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 30;
const MAX_CHARS = 20_000;

const num = (v: unknown): number | undefined => (v !== undefined && v !== null && v !== "" && Number.isFinite(Number(v)) ? Math.round(Number(v)) : undefined);

/** Full text of the messages a group_history call asks for, capped in total size with a hint on how to continue. */
export function readHistory(all: readonly GroupMessage[], bots: readonly Pick<Bot, "id" | "name">[], p: Record<string, unknown>): string {
	const from = num(p.from);
	const to = num(p.to);
	const limit = Math.min(MAX_LIMIT, Math.max(1, num(p.limit) ?? DEFAULT_LIMIT));
	const speaker = typeof p.speaker === "string" ? p.speaker.trim().replace(/^@/, "").toLowerCase() : "";
	const query = typeof p.query === "string" ? p.query.trim().toLowerCase() : "";
	const name = (m: GroupMessage) => (m.from.kind === "user" ? "用户" : m.from.kind === "system" ? "系统" : (bots.find((b) => b.id === (m.from as { botId: string }).botId)?.name ?? "已移出的成员"));
	const hits = all.filter((m) => (from === undefined || m.seq >= from) && (to === undefined || m.seq <= to) && (!speaker || name(m).toLowerCase() === speaker) && (!query || m.text.toLowerCase().includes(query)));
	// Without a start, the most recent ones; with one, reading forward from it.
	const picked = from === undefined ? hits.slice(-limit) : hits.slice(0, limit);
	const out: string[] = [];
	let size = 0;
	for (const m of picked) {
		const block = `#${m.seq} ${name(m)}：\n${m.text}`;
		if (out.length && size + block.length > MAX_CHARS) break;
		out.push(block);
		size += block.length;
	}
	if (!out.length) return "没有符合条件的消息。";
	const left = from === undefined ? 0 : hits.length - out.length;
	const next = left > 0 ? `\n\n（还有 ${left} 条，用 from=${(hits[out.length] as GroupMessage).seq} 继续）` : "";
	return out.join("\n\n---\n\n") + next;
}
