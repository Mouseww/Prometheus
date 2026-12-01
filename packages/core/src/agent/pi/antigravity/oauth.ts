// Antigravity's Google sign-in and the Code Assist project it sets the account up with, as magpie does it: the project
// loadCodeAssist names, else the one onboarding provisions for the account's default tier.
import { awaitOnboarding, type CodeAssistClient, codeAssistCall } from "../gemini-cli/oauth.ts";
import { accountEmail, browserSignIn, type Interaction, refreshTokens } from "../gemini-cli/google-oauth.ts";
import { ANTIGRAVITY_APP, ANTIGRAVITY_ENDPOINT, ANTIGRAVITY_LOAD_ENDPOINT, antigravityUserAgent, antigravityVersion } from "./app.ts";

type FetchFn = typeof globalThis.fetch;

export interface AntigravityCredential {
	type: "oauth";
	access: string;
	refresh: string;
	expires: number;
	projectId: string;
	email?: string;
	[key: string]: unknown;
}

/** Code Assist names a project as an id or as `{ id, name }`. */
type ProjectRef = string | { id?: string } | undefined;

interface LoadReply {
	currentTier?: { id?: string };
	allowedTiers?: { id?: string; isDefault?: boolean }[];
	ineligibleTiers?: { reasonMessage?: string }[];
	cloudaicompanionProject?: ProjectRef;
}

interface Operation {
	name?: string;
	done?: boolean;
	response?: { cloudaicompanionProject?: ProjectRef };
}

const projectId = (p: ProjectRef): string | undefined => (typeof p === "string" ? p || undefined : p?.id || undefined);

export async function antigravityClient(endpoint: string, extraUserAgent = "", headers: Record<string, string> = {}, fetchFn: FetchFn = fetch): Promise<CodeAssistClient> {
	return { endpoint, userAgent: `${antigravityUserAgent(await antigravityVersion(fetchFn))}${extraUserAgent}`, headers };
}

/** The account's Antigravity project. */
export async function discoverProject(token: string, progress: (message: string) => void, fetchFn: FetchFn = fetch, signal?: AbortSignal, pollMs?: number): Promise<string> {
	progress("Checking the account's Antigravity project…");
	const load = await codeAssistCall<LoadReply>("loadCodeAssist", token, { metadata: { ideType: "ANTIGRAVITY" } }, fetchFn, signal, await antigravityClient(ANTIGRAVITY_LOAD_ENDPOINT, "", {}, fetchFn));
	const existing = projectId(load.cloudaicompanionProject);
	if (existing) return existing;

	let tier = load.allowedTiers?.find((t) => t.isDefault)?.id;
	if (!tier || tier === "legacy-tier") tier = "free-tier";
	progress("Setting up Antigravity for the account (this can take a moment)…");
	const version = await antigravityVersion(fetchFn);
	const client = await antigravityClient(ANTIGRAVITY_ENDPOINT, " google-api-nodejs-client/10.3.0", { "x-goog-api-client": "gl-node/22.21.1" }, fetchFn);
	const first = await codeAssistCall<Operation>("onboardUser", token, { tier_id: tier, metadata: { ide_type: "ANTIGRAVITY", ide_version: version, ide_name: "antigravity" } }, fetchFn, signal, client);
	const op = await awaitOnboarding(first, token, fetchFn, signal, client, pollMs);
	const id = projectId(op.response?.cloudaicompanionProject);
	if (id) return id;
	const reason = load.ineligibleTiers?.find((t) => t.reasonMessage)?.reasonMessage;
	throw new Error(reason ? `Antigravity won't serve this Google account: ${reason}` : "Antigravity hasn't set this Google account up (it gave no project). Sign in to the Antigravity app with it once, then try again.");
}

export async function login(interaction: Interaction, fetchFn: FetchFn = fetch): Promise<AntigravityCredential> {
	const tokens = await browserSignIn(ANTIGRAVITY_APP, interaction, fetchFn);
	const email = await accountEmail(tokens.access, fetchFn);
	const project = await discoverProject(tokens.access, (message) => interaction.notify({ type: "progress", message }), fetchFn, interaction.signal);
	return { type: "oauth", ...tokens, projectId: project, ...(email ? { email } : {}) };
}

export async function refresh(credential: AntigravityCredential, signal: AbortSignal, fetchFn: FetchFn = fetch): Promise<AntigravityCredential> {
	if (!credential.projectId) throw new Error("The Antigravity sign-in has no project; sign in again.");
	return { ...credential, ...(await refreshTokens(ANTIGRAVITY_APP, credential.refresh, signal, fetchFn)) };
}
