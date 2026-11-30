// Finding a message of the chat in Claude Code's transcript, for regenerate, edit and fork.
// The chat shows a list of messages; the transcript is a chain of entries with uuids. They are matched by counting
// user prompts from the end (a chat continued from another agent starts with messages that have no entry), and
// the match is checked against the text so a stale position is refused instead of cutting the wrong place.
import { AppError } from "@prometheus/protocol";

/** One main-chain entry of a transcript (SDK `getSessionMessages`). */
export interface RawEntry {
	type: string;
	uuid: string;
	message?: { content?: unknown };
	parent_tool_use_id?: string | null;
}

export interface ChainEntry {
	uuid: string;
	/** A message the user typed (not a tool result handed back to the model). */
	prompt: boolean;
	text: string;
}

export interface Located {
	/** The user prompt the position belongs to. */
	prompt: ChainEntry;
	/** The entry just before it; undefined when it opens the chat. */
	beforeUuid: string | undefined;
	/** The last entry of the exchange the prompt starts (just before the next prompt, or the end of the chat). */
	turnEndUuid: string;
}

/** Text of a message body: a plain string, or the text parts of a block list. */
export function bodyText(content: unknown): string {
	if (typeof content === "string") return content;
	if (!Array.isArray(content)) return "";
	return content.map((c: { type?: string; text?: unknown }) => (c?.type === "text" ? String(c.text ?? "") : "")).join("");
}

function isPrompt(entry: RawEntry): boolean {
	if (entry.type !== "user") return false;
	const content = entry.message?.content;
	if (typeof content === "string") return true;
	if (!Array.isArray(content)) return false;
	if (content.some((c: { type?: string }) => c?.type === "tool_result")) return false;
	return content.some((c: { type?: string }) => c?.type === "text" || c?.type === "image");
}

/** The entries of the main conversation (sub-agent output left out), in order. */
export function chainOf(raw: RawEntry[]): ChainEntry[] {
	return raw
		.filter((e) => !e.parent_tool_use_id && typeof e.uuid === "string" && (e.type === "user" || e.type === "assistant"))
		.map((e) => ({ uuid: e.uuid, prompt: isPrompt(e), text: isPrompt(e) ? bodyText(e.message?.content) : "" }));
}

/**
 * The prompt that is `fromEnd` prompts before the last one, with the entries around it.
 * `text` is what the chat shows for that message; a different transcript text means the chat and the transcript have drifted apart.
 */
export function locatePrompt(chain: ChainEntry[], fromEnd: number, text: string): Located {
	const at: number[] = [];
	chain.forEach((e, i) => e.prompt && at.push(i));
	const index = at[at.length - 1 - fromEnd];
	if (index === undefined) throw new AppError("messageNotFound");
	const prompt = chain[index]!;
	if (prompt.text.trim() !== text.trim()) throw new AppError("messageChanged");
	const next = at[at.length - fromEnd];
	const turnEnd = chain[(next ?? chain.length) - 1]!;
	return { prompt, beforeUuid: index > 0 ? chain[index - 1]!.uuid : undefined, turnEndUuid: turnEnd.uuid };
}
