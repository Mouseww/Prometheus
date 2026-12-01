/**
 * Whether an assistant turn is the one currently being generated.
 *
 * A new send sets `streaming` before the next user message is in the transcript, so the
 * previous reply is still lastIndex (or still looks like it is awaiting the next model
 * call). Treating that finished turn as live unfolds every collapsed step and the
 * conversation jumps.
 */
export function assistantTurnLive(input: {
	streaming: boolean;
	/** Fresh prompt echoed as a pending bubble; not yet a user message in `messages`. */
	pending: boolean;
	lastInGroup: number;
	lastIndex: number;
	lastNonResult: number;
	stopReason?: string;
}): boolean {
	if (!input.streaming) return false;
	// The next prompt is on screen as a placeholder: no existing turn belongs to this run yet.
	if (input.pending) return false;
	const awaitingNext = input.lastInGroup < input.lastIndex && input.lastNonResult === input.lastInGroup;
	if (awaitingNext) return true;
	if (input.lastInGroup !== input.lastIndex) return false;
	// Completed reply that is still last while the next run has started (or has not produced tokens yet).
	if (input.stopReason && input.stopReason !== "pending" && input.stopReason !== "toolUse") return false;
	return true;
}

export type AssistantBlockLike = { type: string; text?: string; thinking?: string };
export type AssistantMessageLike = { stopReason?: string; content: AssistantBlockLike[] };

/**
 * How a finished assistant turn is shown: intermediate tools/thinking fold away, one
 * closing answer stays. History pages often end on a tool call (no trailing text on
 * the last message); those must still fold, or lazy-loaded turns explode open.
 */
export function turnPresentation(group: AssistantMessageLike[], live: boolean, countThinking = true): {
	fold: boolean;
	/** `group` index of the message that holds the visible answer. */
	finalMessage: number;
	/** Block index of that answer, or -1 when the turn has no text to keep visible. */
	finalAt: number;
	steps: number;
} {
	const last = group.length - 1;
	let finalMessage = Math.max(0, last);
	let finalAt = -1;
	const failed = group[last] && (group[last].stopReason === "error" || group[last].stopReason === "aborted");
	const from = failed ? last : 0;
	outer: for (let g = last; g >= from; g--) {
		const content = group[g]?.content ?? [];
		for (let i = content.length - 1; i >= 0; i--) {
			const b = content[i];
			if (b?.type === "text" && b.text?.trim()) {
				finalMessage = g;
				finalAt = i;
				break outer;
			}
		}
	}
	let steps = 0;
	group.forEach((msg, gi) => {
		msg.content.forEach((b, i) => {
			if (!b || (gi === finalMessage && i === finalAt)) return;
			if (b.type === "toolCall" || (countThinking && b.type === "thinking" && b.thinking?.trim()) || (b.type === "text" && b.text?.trim())) steps++;
		});
	});
	return { fold: !live && !failed && steps > 0, finalMessage, finalAt, steps };
}

/**
 * Whether a live reply shows the "thinking" status line: before anything arrives, and while the model is thinking but
 * its thinking is not on screen (the calm view hides it; an empty thinking block shows nothing in either view). Without
 * it the calm view sat unchanged for as long as the model thought.
 */
export function showsPondering(content: (AssistantBlockLike | null | undefined)[], live: boolean, detailed: boolean): boolean {
	if (!live) return false;
	const last = lastBlock(content);
	if (!last) return true;
	if (last.type !== "thinking") return false;
	return !detailed || !last.thinking?.trim();
}

/**
 * Whether a live reply already says it is thinking, in either view: the status line (`showsPondering`) or the header of
 * the thinking block that is streaming in the detailed view. The line between tool rounds stays hidden then.
 */
export function showsThinkingStatus(content: (AssistantBlockLike | null | undefined)[], live: boolean): boolean {
	if (!live) return false;
	const last = lastBlock(content);
	return !last || last.type === "thinking";
}

/** Wait before the line between tool rounds appears, and how long it stays after it is no longer wanted. */
const GATE_SHOW_MS = 350;
const GATE_HIDE_MS = 500;

/**
 * What the "thinking" line between tool rounds does next. Between two rounds the state flips within milliseconds, so the
 * line shows after a short wait and hides a moment late. It goes at once (`delay` 0, no fade) when the turn is no longer
 * live or another "thinking" is already on screen (`covered`): holding it then is what showed two at the same time.
 */
export function ponderingGate(want: boolean, live: boolean, covered: boolean): { show: boolean; delay: number } {
	if (!live || covered) return { show: false, delay: 0 };
	return want ? { show: true, delay: GATE_SHOW_MS } : { show: false, delay: GATE_HIDE_MS };
}

function lastBlock(content: (AssistantBlockLike | null | undefined)[]): AssistantBlockLike | undefined {
	for (let i = content.length - 1; i >= 0; i--) {
		const block = content[i];
		if (block) return block;
	}
	return undefined;
}
