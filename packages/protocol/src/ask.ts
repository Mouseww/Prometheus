// 问一下 (/btw): a read-only side thread next to a conversation. Questions are answered from a snapshot of the
// conversation by a plain model call with no tools; nothing is written to the conversation itself.
// The host side lives in packages/core/src/ask/, the panel in apps/web/src/components/AskPanel.tsx.

import type { ModelRef } from "./index.ts";

/** What the composer recognises as a question for the side thread instead of the conversation. */
export const ASK_COMMAND = "/btw";

/** How long a cleared thread can still be restored. */
export const ASK_UNDO_MS = 5_000;

export interface AskTurn {
	id: string;
	question: string;
	/** The answer so far; complete once `pending` is false. */
	answer: string;
	/** Messages of the conversation the answer was based on (its whole length at the time of the question). */
	basedOn: number;
	/** User and assistant messages among them, the count shown to the user. */
	basedOnTurns: number;
	/** `provider/model` that answered. */
	model?: string;
	/** Epoch ms when the question was asked. */
	at: number;
	/** Set when the answer failed or was stopped. */
	error?: string;
	/** True while the answer is still being written. */
	pending?: boolean;
}

export interface AskThread {
	turns: AskTurn[];
	/** The model chosen for this thread; absent means the conversation's own (or the first gateway's). */
	model?: ModelRef;
}

export interface AskState extends AskThread {
	/** The model a new question would use, or absent when no model can be called directly (no gateway). */
	effectiveModel?: ModelRef;
	/** The last save failed: the thread works but will not survive a restart. */
	unsaved?: boolean;
}

/** Parses `/btw question`; returns the question, or undefined when the text is not one. */
export function parseAskCommand(text: string): string | undefined {
	const t = text.trimStart();
	if (!t.startsWith(ASK_COMMAND)) return undefined;
	const rest = t.slice(ASK_COMMAND.length);
	if (rest && !/^\s/.test(rest)) return undefined;
	return rest.trim();
}
