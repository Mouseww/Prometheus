// Point-to-point sharing, the parts the owner's screens need without React: which address to hand out, how a credential is
// written (must match decodeCredential in packages/core/src/share/token.ts), and expiry choices.
import { type NetworkStatus, PERMISSION_MODES, type PermissionMode, type ShareGrantView } from "@bambao/protocol";

export const CREDENTIAL_PREFIX = "bambao-share:";
/** Credentials handed out before the rename start with the old name and stay valid. */
const LEGACY_CREDENTIAL_PREFIX = "prometheus-share:";

export type AddressKind = "tunnel" | "domain" | "lan";
export interface ShareAddress {
	url: string;
	kind: AddressKind;
}

function base64url(text: string): string {
	const bytes = new TextEncoder().encode(text);
	let binary = "";
	for (const b of bytes) binary += String.fromCharCode(b);
	return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** The text handed to the guest: where to connect plus the token. */
export function encodeCredential(url: string, token: string): string {
	return `${CREDENTIAL_PREFIX}${base64url(JSON.stringify({ v: 1, url, t: token }))}`;
}

const TOKEN_RE = /^pshare\.([a-f0-9]{16})\.[A-Za-z0-9_-]{43}$/;

/** Reads a pasted credential: an http(s) address plus a well-formed token, or undefined. `grantId` keys the saved entry. */
export function decodeCredential(text: string): { url: string; token: string; grantId: string } | undefined {
	const trimmed = text.trim();
	const prefix = [CREDENTIAL_PREFIX, LEGACY_CREDENTIAL_PREFIX].find((p) => trimmed.startsWith(p));
	if (!prefix) return undefined;
	let data: unknown;
	try {
		const b64 = trimmed.slice(prefix.length).replace(/-/g, "+").replace(/_/g, "/");
		const binary = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
		data = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
	} catch {
		return undefined;
	}
	const { v, url, t } = (data ?? {}) as { v?: unknown; url?: unknown; t?: unknown };
	if (v !== 1 || typeof url !== "string" || typeof t !== "string") return undefined;
	const match = TOKEN_RE.exec(t);
	if (!match) return undefined;
	try {
		const parsed = new URL(url);
		if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return undefined;
		return { url: parsed.origin, token: t, grantId: match[1] as string };
	} catch {
		return undefined;
	}
}

/** A new address typed by the guest after the owner's address changed: http(s) origin or undefined. */
export function normalizeAddress(text: string): string | undefined {
	try {
		const u = new URL(text.trim());
		return u.protocol === "http:" || u.protocol === "https:" ? u.origin : undefined;
	} catch {
		return undefined;
	}
}

/**
 * Where a guest can reach this machine, best first: the public tunnel, then domains the owner set up (behind HTTPS), then
 * LAN addresses. Only addresses that would accept a share token are listed, which needs the login password to be set.
 */
export function shareAddresses(status: NetworkStatus | null | undefined): ShareAddress[] {
	if (!status || status.managed || !status.passwordSet) return [];
	const out: ShareAddress[] = [];
	if (status.tunnel.state === "on" && status.tunnel.url) out.push({ url: status.tunnel.url, kind: "tunnel" });
	for (const host of status.allowedHosts) if (!host.startsWith("*.")) out.push({ url: `https://${host}`, kind: "domain" });
	if (status.listening) for (const a of status.addresses) out.push({ url: `http://${a}:${status.port}`, kind: "lan" });
	return out;
}

/** Why nothing can be shared yet, or undefined when an address exists. */
export function shareBlocker(status: NetworkStatus | null | undefined): "managed" | "noPassword" | "noAddress" | undefined {
	if (!status) return "noAddress";
	if (status.managed) return "managed";
	if (!status.passwordSet) return "noPassword";
	return shareAddresses(status).length ? undefined : "noAddress";
}

export const EXPIRY_CHOICES = ["never", "1d", "7d", "30d"] as const;
export type ExpiryChoice = (typeof EXPIRY_CHOICES)[number];
const DAY = 24 * 60 * 60 * 1000;

export function expiryFrom(choice: ExpiryChoice, now: number = Date.now()): number | undefined {
	switch (choice) {
		case "1d":
			return now + DAY;
		case "7d":
			return now + 7 * DAY;
		case "30d":
			return now + 30 * DAY;
		default:
			return undefined;
	}
}

export type GrantState = "active" | "paused" | "revoked" | "expired";

/** What the owner's list shows: an active grant past its expiry is shown as expired. */
export function grantState(grant: ShareGrantView, now: number = Date.now()): GrantState {
	if (grant.status !== "active") return grant.status;
	return grant.expiresAt !== undefined && grant.expiresAt <= now ? "expired" : "active";
}

/** Newest first, revoked ones last. */
export function sortGrants(grants: readonly ShareGrantView[]): ShareGrantView[] {
	return [...grants].sort((a, b) => Number(a.status === "revoked") - Number(b.status === "revoked") || b.createdAt - a.createdAt);
}

/**
 * Permission modes a guest may switch a shared chat to, matching the owner's check (modeWithin in core): none below the
 * operate level, otherwise those within the grant's ceiling. Undefined grant means our own chat: every mode.
 */
export function modesFor(grant: ShareGrantView | undefined): readonly PermissionMode[] {
	if (!grant) return PERMISSION_MODES;
	if (grant.level !== "operate") return [];
	const full = grant.maxMode === "bypassPermissions" || grant.maxMode === "auto";
	return PERMISSION_MODES.filter((m) => m === "default" || m === "plan" || (m === "acceptEdits" && (grant.maxMode === "acceptEdits" || full)) || (m === "bypassPermissions" && full) || (m === "auto" && grant.maxMode === "auto"));
}

/** Whether a guest may continue the chat in another agent runtime: operate level on a workspace share (the new chat is a new session in that folder). */
export function runtimeLocked(grant: ShareGrantView | undefined): boolean {
	return !!grant && (grant.level !== "operate" || grant.scope.kind !== "workspace");
}

/** A shared chat whose grant may not change the model, thinking level or permission mode (anything below operate). */
export function settingsLocked(grant: ShareGrantView | undefined): boolean {
	return !!grant && grant.level !== "operate";
}
