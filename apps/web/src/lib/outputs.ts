import type { ChatMessage } from "@prometheus/protocol";

/** Files the agent wrote or edited in this chat, latest first. */
export function writtenFiles(messages: ChatMessage[]): string[] {
	const seen = new Set<string>();
	const out: string[] = [];
	for (let i = messages.length - 1; i >= 0; i--) {
		const m = messages[i]!;
		if (m.role !== "assistant") continue;
		for (let j = m.content.length - 1; j >= 0; j--) {
			const c = m.content[j]!;
			if (c.type !== "toolCall" || (c.name !== "write" && c.name !== "edit")) continue;
			const path = c.arguments?.path;
			if (typeof path !== "string" || !path || seen.has(path)) continue;
			seen.add(path);
			out.push(path);
		}
	}
	return out;
}
