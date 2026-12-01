// Google's browser sign-in for an installed-app OAuth client (PKCE, a loopback callback raced with a pasted address),
// shared by the Google apps Bambao signs in as: Gemini CLI and Antigravity. Each app brings its own client and scopes.
import { createHash, randomBytes } from "node:crypto";
import type { AuthInteractionLike, AuthPromptLike } from "../subscriptions.ts";
import { waitForOAuthCallback } from "./callback.ts";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const USERINFO_URL = "https://www.googleapis.com/oauth2/v1/userinfo?alt=json";
/** Access tokens are treated as expired this long before Google says, so a request never goes out with one about to lapse. */
const EXPIRY_MARGIN_MS = 5 * 60_000;

type FetchFn = typeof globalThis.fetch;

/** An app's OAuth client. Installed-app clients: Google documents their secret as not secret; the apps ship it openly. */
export interface GoogleApp {
	clientId: string;
	clientSecret: string;
	scopes: readonly string[];
	/** The callback's path, as the app's own sign-in uses it. */
	callbackPath: string;
	/** The loopback host name the redirect address uses. */
	loopbackHost: "127.0.0.1" | "localhost";
}

export interface Interaction extends AuthInteractionLike {
	signal: AbortSignal;
}

export interface GoogleTokens {
	access: string;
	refresh: string;
	expires: number;
}

interface TokenReply {
	access_token: string;
	refresh_token?: string;
	expires_in: number;
}

export async function failure(what: string, res: Response): Promise<Error> {
	const text = await res.text().catch(() => "");
	return new Error(`${what} failed (${res.status}): ${text.slice(0, 300)}`);
}

async function tokenRequest(app: GoogleApp, params: Record<string, string>, fetchFn: FetchFn, signal?: AbortSignal): Promise<TokenReply> {
	const res = await fetchFn(TOKEN_URL, {
		method: "POST",
		headers: { "content-type": "application/x-www-form-urlencoded" },
		body: new URLSearchParams({ client_id: app.clientId, client_secret: app.clientSecret, ...params }),
		...(signal ? { signal } : {}),
	});
	if (!res.ok) throw await failure("Google token request", res);
	return (await res.json()) as TokenReply;
}

export async function accountEmail(token: string, fetchFn: FetchFn): Promise<string | undefined> {
	const res = await fetchFn(USERINFO_URL, { headers: { authorization: `Bearer ${token}` } }).catch(() => undefined);
	if (!res?.ok) return undefined;
	const data = (await res.json().catch(() => ({}))) as { email?: string };
	return data.email;
}

/** The code from what the user pasted: the whole address the browser ended on, or just the code. */
export function codeFromPaste(input: string, state: string): string {
	const value = input.trim();
	if (!/^https?:\/\//i.test(value)) return value;
	const url = new URL(value);
	const pastedState = url.searchParams.get("state");
	if (pastedState && pastedState !== state) throw new Error("The pasted address belongs to another sign-in; start again.");
	const code = url.searchParams.get("code");
	if (!code) throw new Error("The pasted address has no sign-in code.");
	return code;
}

/** Runs the browser sign-in and returns the account's tokens. */
export async function browserSignIn(app: GoogleApp, interaction: Interaction, fetchFn: FetchFn = fetch): Promise<GoogleTokens> {
	const verifier = randomBytes(32).toString("base64url");
	const challenge = createHash("sha256").update(verifier).digest("base64url");
	const state = randomBytes(16).toString("base64url");
	const callback = await waitForOAuthCallback({ path: app.callbackPath, state, host: app.loopbackHost, signal: interaction.signal });
	try {
		const query = new URLSearchParams({
			client_id: app.clientId,
			response_type: "code",
			redirect_uri: callback.redirectUri,
			scope: app.scopes.join(" "),
			code_challenge: challenge,
			code_challenge_method: "S256",
			state,
			access_type: "offline",
			prompt: "consent",
		});
		interaction.notify({ type: "auth_url", url: `${AUTH_URL}?${query}`, instructions: "Sign in with your Google account in the browser." });
		// The browser coming back and a pasted address race; whichever comes first wins and withdraws the other.
		const withdraw = new AbortController();
		const pasted: AuthPromptLike = { type: "manual_code", message: "Paste the address the browser ended on (or the code)", signal: withdraw.signal };
		const code = await Promise.race([callback.code, interaction.prompt(pasted).then((v) => codeFromPaste(v, state))]).finally(() => {
			withdraw.abort();
			callback.close();
		});
		interaction.notify({ type: "progress", message: "Exchanging the sign-in code…" });
		const tokens = await tokenRequest(app, { code, grant_type: "authorization_code", redirect_uri: callback.redirectUri, code_verifier: verifier }, fetchFn, interaction.signal);
		if (!tokens.refresh_token) throw new Error("Google returned no refresh token; sign in again.");
		return { access: tokens.access_token, refresh: tokens.refresh_token, expires: Date.now() + tokens.expires_in * 1000 - EXPIRY_MARGIN_MS };
	} finally {
		callback.close();
	}
}

export async function refreshTokens(app: GoogleApp, refreshToken: string, signal: AbortSignal | undefined, fetchFn: FetchFn = fetch): Promise<GoogleTokens> {
	const tokens = await tokenRequest(app, { refresh_token: refreshToken, grant_type: "refresh_token" }, fetchFn, signal);
	return { access: tokens.access_token, refresh: tokens.refresh_token ?? refreshToken, expires: Date.now() + tokens.expires_in * 1000 - EXPIRY_MARGIN_MS };
}

/** Request auth: the token and project travel together in `apiKey`, which only these providers read. */
export function apiKeyOf(credential: { access: string; projectId?: unknown }): string {
	return JSON.stringify({ token: credential.access, projectId: credential.projectId });
}

export function parseApiKey(apiKey: string | undefined, app = "Google"): { token: string; projectId: string } {
	try {
		const parsed = JSON.parse(apiKey ?? "") as { token?: unknown; projectId?: unknown };
		if (typeof parsed.token === "string" && typeof parsed.projectId === "string" && parsed.token && parsed.projectId) return { token: parsed.token, projectId: parsed.projectId };
	} catch {
		// fall through
	}
	throw new Error(`The ${app} sign-in is incomplete; sign in again from Subscription sign-in.`);
}
