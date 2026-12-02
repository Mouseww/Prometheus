// Share tokens and credentials. A token is `pshare.<grantId>.<secret>`: the id finds the grant, the secret proves it.
// Only sha256(secret) is stored. A credential is what the owner hands over: the token plus where to reach this machine.
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const TOKEN_PREFIX = "pshare.";
export const CREDENTIAL_PREFIX = "bambao-share:";
/** Credentials handed out before the rename start with the old name and stay valid. */
const LEGACY_CREDENTIAL_PREFIX = "prometheus-share:";

const ID_RE = /^[a-f0-9]{16}$/;
const SECRET_RE = /^[A-Za-z0-9_-]{43}$/;

export interface ShareCredential {
	/** Address of the sharing machine (LAN address or tunnel URL). */
	url: string;
	token: string;
}

export function newGrantId(): string {
	return randomBytes(8).toString("hex");
}

export function newSecret(): string {
	return randomBytes(32).toString("base64url");
}

export function hashSecret(secret: string): string {
	return createHash("sha256").update(secret, "utf8").digest("hex");
}

export function formatToken(grantId: string, secret: string): string {
	return `${TOKEN_PREFIX}${grantId}.${secret}`;
}

export function isShareToken(value: string): boolean {
	return value.startsWith(TOKEN_PREFIX);
}

/** Splits a token into its parts, or undefined when it is not well formed. */
export function parseToken(token: string): { grantId: string; secret: string } | undefined {
	if (!isShareToken(token)) return undefined;
	const [grantId = "", secret = "", ...rest] = token.slice(TOKEN_PREFIX.length).split(".");
	if (rest.length || !ID_RE.test(grantId) || !SECRET_RE.test(secret)) return undefined;
	return { grantId, secret };
}

/** Constant-time comparison of a presented secret against the stored hash. */
export function secretMatches(secret: string, storedHash: string): boolean {
	const a = Buffer.from(hashSecret(secret), "hex");
	const b = Buffer.from(storedHash, "hex");
	return a.length === b.length && timingSafeEqual(a, b);
}

export function encodeCredential(credential: ShareCredential): string {
	const body = JSON.stringify({ v: 1, url: credential.url, t: credential.token });
	return `${CREDENTIAL_PREFIX}${Buffer.from(body, "utf8").toString("base64url")}`;
}

/** Parses a pasted credential; rejects anything that is not an http(s) address plus a well-formed token. */
export function decodeCredential(text: string): ShareCredential | undefined {
	const trimmed = text.trim();
	const prefix = [CREDENTIAL_PREFIX, LEGACY_CREDENTIAL_PREFIX].find((p) => trimmed.startsWith(p));
	if (!prefix) return undefined;
	let data: unknown;
	try {
		data = JSON.parse(Buffer.from(trimmed.slice(prefix.length), "base64url").toString("utf8"));
	} catch {
		return undefined;
	}
	if (!data || typeof data !== "object") return undefined;
	const { v, url, t } = data as { v?: unknown; url?: unknown; t?: unknown };
	if (v !== 1 || typeof url !== "string" || typeof t !== "string" || !parseToken(t)) return undefined;
	try {
		const parsed = new URL(url);
		if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return undefined;
	} catch {
		return undefined;
	}
	return { url, token: t };
}
