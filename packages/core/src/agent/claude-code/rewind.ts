// Finding a message of the chat in Claude Code's transcript, for regenerate, edit and fork.
// The chat shows a list of messages; the transcript is a chain of entries with uuids. The two do not hold the same user
// messages: the transcript also has user text the chat never shows (an interruption, a background task's notice), and a
// chat continued from another agent starts with messages that have no entry. So the chat's messages are paired with the
// transcript's prompts by their text, from the end, skipping what has no partner on either side; a message without a
// partner is refused instead of cutting at the wrong place.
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
 * The transcript prompt of the chat's user message number `at`, with the entries around it. `texts` are the chat's user
 * messages in order, as it shows them. The exchange it starts runs up to the next chat message that has an entry, so the
 * replies to an interruption or a task notice stay with the exchange the chat shows them in.
 */
export function locatePrompt(chain: ChainEntry[], texts: readonly string[], at: number): Located {
	if (at < 0 || at >= texts.length) throw new AppError("messageNotFound");
	const pairs = pairPrompts(chain, texts);
	const index = pairs[at]!;
	if (index < 0) {
		// Ahead of everything the transcript holds, the chat began with another agent: there is nothing to go back to.
		// Anywhere else the transcript no longer has that text, so the chat is out of date.
		const first = pairs.findIndex((i) => i >= 0);
		throw new AppError(first < 0 || at < first ? "messageNotFound" : "messageChanged");
	}
	const next = pairs.slice(at + 1).find((i) => i >= 0);
	const turnEnd = chain[(next ?? chain.length) - 1]!;
	return { prompt: chain[index]!, beforeUuid: index > 0 ? chain[index - 1]!.uuid : undefined, turnEndUuid: turnEnd.uuid };
}

/**
 * For each chat message, the index of its transcript prompt (-1 when it has none). Paired from the end by equal text,
 * each prompt used once and in order, so repeated messages ("go on") keep their places.
 */
function pairPrompts(chain: ChainEntry[], texts: readonly string[]): number[] {
	const pairs = texts.map(() => -1);
	let free = chain.length;
	for (let k = texts.length - 1; k >= 0; k--) {
		const want = texts[k]!.trim();
		for (let i = free - 1; i >= 0; i--) {
			const entry = chain[i]!;
			if (entry.prompt && entry.text.trim() === want) {
				pairs[k] = i;
				free = i;
				break;
			}
		}
	}
	return pairs;
}
