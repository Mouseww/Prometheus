/**
 * A short title for a new conversation, written by the model from the first message.
 *
 * The sidebar and title bar would otherwise show the first message cut off at a fixed length,
 * which for a long request is just its opening words. The call runs beside the first turn, so the
 * title appears while the answer is still being written.
 */

/** Longest title kept; the sidebar row cuts anything wider anyway. */
export const TITLE_MAX_CHARS = 40;
/** How much of the first message the model sees: the opening is enough to name the topic. */
export const TITLE_INPUT_LIMIT = 2000;
/** A title that has not arrived by then is no longer "the first step"; the cut-off message stays. */
export const TITLE_TIMEOUT_MS = 20_000;

const SYSTEM_PROMPT = [
	"You write the title of a chat conversation from its first message.",
	"Reply with the title only: no quotes, no label, no explanation, no trailing punctuation.",
	"Summarise the topic or task; do not copy the opening words.",
	"Use the language of the message. Chinese: at most 15 characters. Other languages: at most 6 words.",
].join("\n");

export interface TitleRequest {
	systemPrompt: string;
	messages: { role: "user"; content: string; timestamp: number }[];
}

export function titleRequest(firstMessage: string): TitleRequest {
	return {
		systemPrompt: SYSTEM_PROMPT,
		messages: [{ role: "user", content: firstMessage.trim().slice(0, TITLE_INPUT_LIMIT), timestamp: Date.now() }],
	};
}

const THINK_BLOCK = /<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi;
const LABEL = /^(?:title|标题|会话标题|主题)\s*[:：]\s*/i;
const WRAPPERS = /^["'“”‘’「」『』《》`*_#\s]+|["'“”‘’「」『』《》`*_\s]+$/g;
const TRAILING_PUNCT = /[.。!！?？,，;；:：、\s]+$/;

/** The model's reply reduced to one clean line, or null when nothing usable is left. */
export function cleanTitle(reply: string): string | null {
	const line = reply
		.replace(THINK_BLOCK, "")
		.split(/\r?\n/)
		.map((l) => l.trim())
		.find((l) => l.length > 0);
	if (!line) return null;
	const title = line.replace(WRAPPERS, "").replace(LABEL, "").replace(WRAPPERS, "").replace(TRAILING_PUNCT, "").replace(WRAPPERS, "").trim();
	if (!title) return null;
	return [...title].slice(0, TITLE_MAX_CHARS).join("");
}
