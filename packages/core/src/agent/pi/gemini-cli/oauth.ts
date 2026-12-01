// Google sign-in as Gemini CLI does it, then the Code Assist project the account's requests are billed to. Ported from
// pi-ai 0.70 (MIT, removed from PI in 0.71) onto PI 1.x's OAuthAuth interface, with the project asked for in the
// sign-in itself when Google wants one (Code Assist Standard/Enterprise) instead of only through an environment variable.
import { CODE_ASSIST_ENDPOINT, geminiCliUserAgent } from "./code-assist-fetch.ts";
import { accountEmail, apiKeyOf, browserSignIn, codeFromPaste, failure, type GoogleApp, type Interaction, parseApiKey as parseKey, refreshTokens } from "./google-oauth.ts";

export { apiKeyOf, codeFromPaste };

// Gemini CLI's own OAuth client. It is an "installed application" client: Google documents that its secret cannot be kept
// secret and is not treated as one; it ships in the open-source gemini-cli the same way.
const GEMINI_CLI_APP: GoogleApp = {
	clientId: "681255809395-oo8ft2oprdrnp9e3aqf6av3hmdib135j.apps.googleusercontent.com",
	clientSecret: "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",
	scopes: ["https://www.googleapis.com/auth/cloud-platform", "https://www.googleapis.com/auth/userinfo.email", "https://www.googleapis.com/auth/userinfo.profile"],
	callbackPath: "/oauth2callback",
	loopbackHost: "127.0.0.1",
};
const TIER_FREE = "free-tier";

type FetchFn = typeof globalThis.fetch;

export interface GeminiCliCredential {
	type: "oauth";
	access: string;
	refresh: string;
	expires: number;
	projectId: string;
	email?: string;
	[key: string]: unknown;
}

/** Where a Code Assist call goes and who it says it is; Gemini CLI's by default. */
export interface CodeAssistClient {
	endpoint?: string;
	userAgent?: string;
	headers?: Record<string, string>;
}

const CLIENT_METADATA = { ideType: "IDE_UNSPECIFIED", platform: "PLATFORM_UNSPECIFIED", pluginType: "GEMINI" } as const;

function codeAssistHeaders(token: string, client: CodeAssistClient = {}): Record<string, string> {
	return { authorization: `Bearer ${token}`, "content-type": "application/json", "user-agent": client.userAgent ?? geminiCliUserAgent("gemini-2.5-pro"), ...client.headers };
}

/** POST `v1internal:<method>` on Code Assist. */
export async function codeAssistCall<T>(method: string, token: string, body: unknown, fetchFn: FetchFn = fetch, signal?: AbortSignal, client: CodeAssistClient = {}): Promise<T> {
	const res = await fetchFn(`${client.endpoint ?? CODE_ASSIST_ENDPOINT}/v1internal:${method}`, { method: "POST", headers: codeAssistHeaders(token, client), body: JSON.stringify(body), ...(signal ? { signal } : {}) });
	if (!res.ok) throw await failure(method, res);
	return (await res.json()) as T;
}

interface LoadCodeAssistReply {
	currentTier?: { id?: string };
	allowedTiers?: { id?: string; isDefault?: boolean }[];
	cloudaicompanionProject?: string;
}

interface Operation {
	name?: string;
	done?: boolean;
	response?: { cloudaicompanionProject?: { id?: string } };
}

const PROJECT_HINT = "Google wants a Google Cloud project for this account (Gemini Code Assist Standard/Enterprise). Enter its project ID:";

/** The Code Assist project of the account: the one it has, a free one Google provisions, or one the user names. */
export async function discoverProject(token: string, ask: (message: string) => Promise<string>, progress: (message: string) => void, fetchFn: FetchFn = fetch, signal?: AbortSignal): Promise<string> {
	const envProject = process.env.GOOGLE_CLOUD_PROJECT?.trim() || process.env.GOOGLE_CLOUD_PROJECT_ID?.trim() || undefined;
	progress("Checking the account's Code Assist project…");
	const load = await codeAssistCall<LoadCodeAssistReply>("loadCodeAssist", token, { cloudaicompanionProject: envProject, metadata: { ...CLIENT_METADATA, duetProject: envProject } }, fetchFn, signal);
	if (load.currentTier) {
		if (load.cloudaicompanionProject) return load.cloudaicompanionProject;
		return envProject ?? (await askProject(ask));
	}
	const tierId = load.allowedTiers?.find((t) => t.isDefault)?.id ?? TIER_FREE;
	// Only the free tier gets a project provisioned by Google; the others bring their own.
	const project = tierId === TIER_FREE ? undefined : (envProject ?? (await askProject(ask)));
	progress("Setting up Code Assist for the account (this can take a moment)…");
	const first = await codeAssistCall<Operation>("onboardUser", token, { tierId, ...(project ? { cloudaicompanionProject: project } : {}), metadata: { ...CLIENT_METADATA, ...(project ? { duetProject: project } : {}) } }, fetchFn, signal);
	const op = await awaitOnboarding(first, token, fetchFn, signal);
	const id = op.response?.cloudaicompanionProject?.id ?? project;
	if (!id) throw new Error("Google did not provide a Code Assist project for this account. Set GOOGLE_CLOUD_PROJECT or sign in again and enter a project ID.");
	return id;
}

async function askProject(ask: (message: string) => Promise<string>): Promise<string> {
	const id = (await ask(PROJECT_HINT)).trim();
	if (!id) throw new Error("A Google Cloud project ID is needed for this account.");
	return id;
}

/** Polls Code Assist's long-running onboarding until it is done. */
export async function awaitOnboarding<T extends { name?: string; done?: boolean }>(first: T, token: string, fetchFn: FetchFn, signal: AbortSignal | undefined, client: CodeAssistClient = {}, waitMs = 5000): Promise<T> {
	let op = first;
	for (let attempt = 0; !op.done && op.name; attempt++) {
		if (attempt >= 24) throw new Error("Code Assist did not finish setting up the account; try again later.");
		await new Promise((r) => setTimeout(r, waitMs));
		const res = await fetchFn(`${client.endpoint ?? CODE_ASSIST_ENDPOINT}/v1internal/${op.name}`, { headers: codeAssistHeaders(token, client), ...(signal ? { signal } : {}) });
		if (!res.ok) throw await failure("Code Assist setup", res);
		op = (await res.json()) as T;
	}
	return op;
}

export async function login(interaction: Interaction, fetchFn: FetchFn = fetch): Promise<GeminiCliCredential> {
	const tokens = await browserSignIn(GEMINI_CLI_APP, interaction, fetchFn);
	const email = await accountEmail(tokens.access, fetchFn);
	const projectId = await discoverProject(
		tokens.access,
		(message) => interaction.prompt({ type: "text", message }),
		(message) => interaction.notify({ type: "progress", message }),
		fetchFn,
		interaction.signal,
	);
	return { type: "oauth", ...tokens, projectId, ...(email ? { email } : {}) };
}

export async function refresh(credential: GeminiCliCredential, signal: AbortSignal, fetchFn: FetchFn = fetch): Promise<GeminiCliCredential> {
	if (!credential.projectId) throw new Error("The Gemini CLI sign-in has no Code Assist project; sign in again.");
	return { ...credential, ...(await refreshTokens(GEMINI_CLI_APP, credential.refresh, signal, fetchFn)) };
}

export function parseApiKey(apiKey: string | undefined): { token: string; projectId: string } {
	return parseKey(apiKey, "Gemini CLI");
}
