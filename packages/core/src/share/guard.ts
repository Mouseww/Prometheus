// The host's view of point-to-point sharing: turns a token into an identity, checks each call a guest makes against its
// grant as it is right now, and filters what lists show. The server asks it which events and requests a guest may see.
import { AppError, type Identity } from "@prometheus/protocol";
import { assertShareMayCall, levelAtLeast, sessionInScope, type ShareFacts } from "./policy.ts";
import { type ShareGrant, type ShareStore, usable } from "./store.ts";

export const SHARE_USER_PREFIX = "share:";

export function isShareIdentity(identity: Identity | undefined): identity is Identity & { share: { grantId: string } } {
	return typeof identity?.share?.grantId === "string";
}

export class ShareGuard {
	readonly store: ShareStore;
	private readonly facts: ShareFacts;
	private readonly now: () => number;

	constructor(store: ShareStore, facts: ShareFacts, now: () => number = Date.now) {
		this.store = store;
		this.facts = facts;
		this.now = now;
	}

	/** The identity a valid token stands for; undefined for a wrong, paused, revoked or expired one. */
	identityFor(token: string): Identity | undefined {
		const grant = this.store.verify(token);
		if (!grant) return undefined;
		return { userId: `${SHARE_USER_PREFIX}${grant.id}`, name: grant.label, share: { grantId: grant.id } };
	}

	/** The grant behind a share identity, only while it is usable. */
	grantOf(grantId: string): ShareGrant | undefined {
		const grant = this.store.get(grantId);
		return grant && usable(grant, this.now()) ? grant : undefined;
	}

	assertMayCall(grantId: string, method: string, params: unknown): ShareGrant {
		const grant = this.grantOf(grantId);
		if (!grant) throw new AppError("shareRevoked", { id: grantId });
		assertShareMayCall(grant, method, params, this.facts);
		return grant;
	}

	/** Events, snapshots and non-permission UI requests of this session may reach the guest. */
	maySee(grantId: string, sessionId: string): boolean {
		const grant = this.grantOf(grantId);
		return !!grant && sessionInScope(grant, sessionId, this.facts);
	}

	/** Permission requests of this session may reach the guest (it could answer them). */
	mayRespond(grantId: string, sessionId: string): boolean {
		const grant = this.grantOf(grantId);
		return !!grant && levelAtLeast(grant.level, "operate") && sessionInScope(grant, sessionId, this.facts);
	}

	/** Narrows a list result to the grant's scope (session.list, workspace.list). */
	filterResult(grantId: string, method: string, result: unknown): unknown {
		const grant = this.grantOf(grantId);
		if (!grant || !Array.isArray(result)) return result;
		if (method === "session.list") return result.filter((s: { id?: unknown }) => typeof s?.id === "string" && sessionInScope(grant, s.id, this.facts));
		if (method === "workspace.list") {
			if (grant.scope.kind !== "workspace") return [];
			const id = grant.scope.workspaceId;
			return result.filter((w: { id?: unknown }) => w?.id === id);
		}
		return result;
	}
}
