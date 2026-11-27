import { isShareIdentity } from "@prometheus/core";
import type { Identity } from "@prometheus/protocol";

export interface CredentialResult {
	ok: boolean;
	/** Set for a point-to-point share guest; absent means the machine's own user. */
	identity?: Identity;
}

/**
 * The signed-in clients a permission request goes to: every local client, plus share guests whose grant lets them answer
 * for this session (`shareMayRespond`). A guest is never admitted merely by being connected.
 */
export function actors<C extends { authed: boolean; identity?: Identity }>(clients: Iterable<C>, shareMayRespond?: (grantId: string) => boolean): C[] {
	const out: C[] = [];
	for (const c of clients) {
		if (!c.authed) continue;
		if (isShareIdentity(c.identity)) {
			if (shareMayRespond?.(c.identity.share.grantId)) out.push(c);
		} else out.push(c);
	}
	return out;
}

/** Whether a frame about `sessionId` (or about no session) may reach this client. Guests see only their scope. */
export function mayReceive(identity: Identity | undefined, sessionId: string | undefined, frameType: string, shareMaySee: (grantId: string, sessionId: string) => boolean): boolean {
	if (!isShareIdentity(identity)) return true;
	if (sessionId === undefined) return frameType === "sessions.changed";
	return shareMaySee(identity.share.grantId, sessionId);
}
