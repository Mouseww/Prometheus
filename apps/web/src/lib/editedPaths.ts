import type { ChatMessage } from "@bambao/protocol";

const EDIT_TOOLS = new Set(["edit", "write"]);
const NONE: readonly string[] = [];

/**
 * Paths edited by one message. Messages are never changed in place (a streamed update replaces the object), so the
 * answer is cached per object: a long history is not rescanned on every streamed frame, only the message still growing.
 */
const perMessage = new WeakMap<ChatMessage, readonly string[]>();
function pathsOf(m: ChatMessage): readonly string[] {
	if (m.role !== "assistant") return NONE;
	const cached = perMessage.get(m);
	if (cached) return cached;
	const found: string[] = [];
	for (const block of m.content) {
		if (block?.type !== "toolCall" || !EDIT_TOOLS.has(block.name)) continue;
		const p = block.arguments?.path;
		if (typeof p === "string" && p) found.push(p);
	}
	const result = found.length ? found : NONE;
	perMessage.set(m, result);
	return result;
}

/** Files the agent wrote or edited in this conversation, as the tool calls named them (absolute or cwd-relative). */
export function editedPaths(messages: readonly ChatMessage[]): string[] {
	const seen = new Set<string>();
	for (const m of messages) for (const p of pathsOf(m)) seen.add(p);
	return [...seen];
}
