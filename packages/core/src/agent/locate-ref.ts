import type { MessageRef } from "@bambao/protocol";

/**
 * Where a client's message reference points in the server's list. The index is tried first; when the lists have drifted
 * apart (the client's copy was built from live events and the server's from the stored branch), the message is looked up
 * by role and timestamp instead, taking the match closest to the index. -1 when it is not there.
 */
export function findRef(list: readonly { role: string; timestamp?: number }[], ref: MessageRef): number {
	const same = (m: { role: string; timestamp?: number } | undefined) => !!m && m.role === ref.role && m.timestamp === ref.timestamp;
	if (same(list[ref.index])) return ref.index;
	// Without a timestamp a match says nothing about which message is meant.
	if (ref.timestamp === undefined) return -1;
	let best = -1;
	for (let i = 0; i < list.length; i++) if (same(list[i]) && (best < 0 || Math.abs(i - ref.index) < Math.abs(best - ref.index))) best = i;
	return best;
}
