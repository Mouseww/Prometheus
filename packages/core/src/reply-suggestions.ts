/**
 * Suggested replies: what the user most plausibly sends next, written by the model after a turn ends.
 *
 * This is one separate model call with no tools. It reads a trimmed copy of the last few messages and
 * never writes anything back, so the conversation's history, its context window and its prompt cache
 * are untouched. The user pays for every call, which is why the feature hangs off an optional plugin
 * the user can switch off (see SUGGESTIONS_PLUGIN).
 */
import type { ChatMessage, ReplySuggestion } from "@bambao/protocol";

/** The built-in plugin whose on/off state is the switch for this feature (stored in config.json, so every client agrees). */
export const SUGGESTIONS_PLUGIN = "suggestions";
/** A suggestion that has not arrived by then is stale: the user has started typing. */
export const SUGGEST_TIMEOUT_MS = 15_000;
/** How many of the latest user/assistant text messages the model sees. */
export const SUGGEST_MESSAGES = 6;
/** Per message: the end of an assistant reply is where its question or offer usually is. */
export const SUGGEST_MESSAGE_CHARS = 1500;
export const MAX_SUGGESTIONS = 3;
/** A reply longer than this, or with a line break, is a "long" one: shown as a card, never taken by Tab. */
export const SHORT_REPLY_CHARS = 60;
const MAX_REPLY_CHARS = 2000;

const SYSTEM_PROMPT = [
	"You predict the next message the USER will send in a chat with an AI assistant.",
	"Write each suggestion exactly as the user would type it, in the user's voice and language. Never answer as the assistant.",
	`Give 1 to ${MAX_SUGGESTIONS} suggestions, most likely first. Make them short: Chinese at most 20 characters, other languages at most 12 words.`,
	"Good suggestions accept or pick one of the options the assistant offered, ask the obvious follow-up, or ask for the next step.",
	"Only when the assistant asked the user to provide a plan, list or details, you may add one longer multi-line suggestion that fills it in.",
	"If nothing sensible comes next (the conversation is finished, or the assistant needs information only the user has), return an empty list.",
	'Reply with a JSON array of strings only, e.g. ["好的，开始吧", "先给我看看方案"]. No code fence, no explanation.',
].join("\n");

export interface SuggestRequest {
	systemPrompt: string;
	messages: { role: "user"; content: string; timestamp: number }[];
}

function textOf(message: ChatMessage): string {
	if (message.role === "user") {
		const content = message.content;
		if (typeof content === "string") return content;
		return content.map((c) => (c.type === "text" ? c.text : "[image]")).join("\n");
	}
	if (message.role === "assistant") return message.content.map((c) => (c.type === "text" ? c.text : "")).join("");
	return "";
}

function clip(text: string, keepEnd: boolean): string {
	const t = text.trim();
	if (t.length <= SUGGEST_MESSAGE_CHARS) return t;
	return keepEnd ? `…${t.slice(-SUGGEST_MESSAGE_CHARS)}` : `${t.slice(0, SUGGEST_MESSAGE_CHARS)}…`;
}

/**
 * The request for the side call, or null when there is nothing to suggest for: the last message must be a finished
 * assistant reply with text (not an error, an abort, or a turn still calling tools).
 */
export function suggestRequest(messages: readonly ChatMessage[]): SuggestRequest | null {
	const last = messages.at(-1);
	if (!last || last.role !== "assistant" || last.stopReason !== "stop" || !textOf(last).trim()) return null;
	const lines: string[] = [];
	for (let i = messages.length - 1; i >= 0 && lines.length < SUGGEST_MESSAGES; i--) {
		const m = messages[i];
		if (!m || (m.role !== "user" && m.role !== "assistant")) continue;
		const text = textOf(m).trim();
		if (!text) continue;
		const isUser = m.role === "user";
		lines.push(`<${isUser ? "user" : "assistant"}>\n${clip(text, !isUser)}\n</${isUser ? "user" : "assistant"}>`);
	}
	const transcript = lines.reverse().join("\n\n");
	return {
		systemPrompt: SYSTEM_PROMPT,
		messages: [
			{
				role: "user",
				content: `<conversation>\n${transcript}\n</conversation>\n\nWhat will the user send next? JSON array only.`,
				timestamp: Date.now(),
			},
		],
	};
}

const THINK_BLOCK = /<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi;
const FENCE = /```(?:json)?\s*([\s\S]*?)```/i;

function parseArray(reply: string): unknown[] {
	const body = reply.replace(THINK_BLOCK, "");
	const fenced = FENCE.exec(body)?.[1] ?? body;
	const start = fenced.indexOf("[");
	const end = fenced.lastIndexOf("]");
	if (start < 0 || end <= start) return [];
	try {
		const parsed: unknown = JSON.parse(fenced.slice(start, end + 1));
		return Array.isArray(parsed) ? parsed : [];
	} catch {
		return [];
	}
}

/** Whether a suggestion is too long for Tab and the one-line chip: it is shown as an expandable card instead. */
export function isLongReply(text: string): boolean {
	return text.includes("\n") || [...text].length > SHORT_REPLY_CHARS;
}

/** The model's reply as clean, distinct suggestions; empty when it is unusable. */
export function parseSuggestions(reply: string): ReplySuggestion[] {
	const seen = new Set<string>();
	const out: ReplySuggestion[] = [];
	for (const item of parseArray(reply)) {
		if (typeof item !== "string") continue;
		const text = item.trim().slice(0, MAX_REPLY_CHARS);
		if (!text || seen.has(text)) continue;
		seen.add(text);
		out.push({ text, long: isLongReply(text) });
		if (out.length >= MAX_SUGGESTIONS) break;
	}
	return out;
}
