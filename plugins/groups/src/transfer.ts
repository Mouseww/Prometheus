import type { Bot, Group, GroupMessage } from "./types.ts";
import { InputError } from "./store.ts";

const FORMAT = "bambao-group";

export interface ImportData {
	name: string;
	topic: string;
	mode: unknown;
	access: unknown;
	maxHops: unknown;
	network?: boolean;
	mcp?: boolean;
	bots: Record<string, unknown>[];
}

const botOf = (b: Bot) => ({ name: b.name, avatar: b.avatar, intro: b.intro, persona: b.persona, ...(b.runtime ? { runtime: b.runtime } : {}), ...(b.model ? { model: b.model } : {}) });

/** Group setup without messages or sessions: members, personas, mode, access. */
export function exportJson(group: Group, bots: readonly Bot[]): string {
	const members = group.members.map((id) => bots.find((b) => b.id === id)).filter((b): b is Bot => Boolean(b));
	return JSON.stringify({ format: FORMAT, version: 1, name: group.name, topic: group.topic, mode: group.mode, access: group.access, maxHops: group.maxHops, ...(group.network !== undefined ? { network: group.network } : {}), ...(group.mcp !== undefined ? { mcp: group.mcp } : {}), bots: members.map(botOf) }, null, 2);
}

export function parseImport(raw: unknown): ImportData {
	let d: unknown = raw;
	if (typeof raw === "string") {
		try {
			d = JSON.parse(raw);
		} catch {
			throw new InputError("not a group file");
		}
	}
	const o = d as Record<string, unknown> | null;
	if (!o || typeof o !== "object" || o.format !== FORMAT || !Array.isArray(o.bots)) throw new InputError("not a group file");
	const bots = o.bots.filter((b): b is Record<string, unknown> => !!b && typeof b === "object").slice(0, 20);
	return { name: String(o.name ?? ""), topic: String(o.topic ?? ""), mode: o.mode, access: o.access, maxHops: o.maxHops, ...(typeof o.network === "boolean" ? { network: o.network } : {}), ...(typeof o.mcp === "boolean" ? { mcp: o.mcp } : {}), bots };
}

const who = (m: GroupMessage, bots: readonly Pick<Bot, "id" | "name">[]): string =>
	m.from.kind === "user" ? "用户" : m.from.kind === "system" ? "系统" : (bots.find((b) => b.id === (m.from as { botId: string }).botId)?.name ?? "已移出的成员");

export function exportMarkdown(group: Group, bots: readonly Bot[], messages: readonly GroupMessage[]): string {
	const head = `# ${group.name}\n\n${group.topic ? `${group.topic}\n\n` : ""}`;
	const body = messages.map((m) => `**${who(m, bots)}** · ${new Date(m.at).toLocaleString("zh-CN")}\n\n${m.text}`).join("\n\n---\n\n");
	return head + body + "\n";
}

/** A forwarded message as quoted text. "@" is made inert so the target group's names are not triggered by accident. */
export function forwardText(groupName: string, m: GroupMessage, bots: readonly Pick<Bot, "id" | "name">[]): string {
	const quoted = m.text.replace(/@/g, "＠").split("\n").map((l) => `> ${l}`).join("\n");
	return `> 转发自「${groupName}」· ${who(m, bots)}\n${quoted}`;
}
