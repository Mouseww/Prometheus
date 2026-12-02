import { latestTodos } from "@bambao/protocol";

export type Todo = ReturnType<typeof latestTodos>[number];

/**
 * The checklist worth showing: the one the agent is working through, and the one it left unfinished when it stopped to
 * ask the user something. A finished list, or an unfinished one from an earlier turn, goes away once the agent is idle.
 * Cheap enough to run on every render, which cannot go stale the way a memo keyed on the messages array can while the
 * last message is still being extended.
 */
export function currentTodos(messages: Parameters<typeof latestTodos>[0], streaming: boolean): Todo[] {
	let from = messages.length - 1;
	while (from > 0 && messages[from]?.role !== "user") from--;
	const thisTurn = latestTodos(messages.slice(Math.max(0, from)));
	const open = (list: Todo[]) => list.some((x) => x.status !== "completed");
	if (streaming) {
		// The user's answer starts a new turn; the list from before it is still the one being worked.
		if (thisTurn.length) return thisTurn;
		const earlier = latestTodos(messages);
		return open(earlier) ? earlier : [];
	}
	return open(thisTurn) ? thisTurn : [];
}
