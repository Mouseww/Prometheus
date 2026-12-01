/**
 * Which messages arrived live (and may play the entrance animation), by absolute index in the conversation.
 * Messages present when the list mounted, revealed from earlier history, or hydrated in bulk after an empty preview never enter `fresh`.
 * An index stays in `fresh` once added: the animation runs once when its element mounts, and removing the class mid-run would cut it short.
 */
export interface FreshTracker {
	highWater: number;
	fresh: ReadonlySet<number>;
}

export function createFreshTracker(initialTotal: number): FreshTracker {
	return { highWater: initialTotal, fresh: new Set() };
}

/** `total` is `offset + messages.length`. Pure, so it is safe to call while rendering. */
export function advanceFreshTracker(prev: FreshTracker, total: number): FreshTracker {
	if (total === prev.highWater) return prev;
	// The conversation got shorter (delete, retry, edit): forget indices that no longer exist so a replacement reply animates again.
	if (total < prev.highWater) return { highWater: total, fresh: new Set([...prev.fresh].filter((k) => k < total)) };
	// Full history arriving after an empty preview is initial content, not a live arrival.
	if (prev.highWater === 0 && total > 2) return { highWater: total, fresh: prev.fresh };
	const fresh = new Set(prev.fresh);
	for (let k = prev.highWater; k < total; k++) fresh.add(k);
	return { highWater: total, fresh };
}
