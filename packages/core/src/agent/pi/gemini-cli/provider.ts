// Gemini through a Gemini CLI (Google account) sign-in, registered with PI as a native provider. PI removed its own in 0.71;
// this one keeps the same id and credential shape, so an old PI sign-in in auth.json keeps working. Streaming is PI's own
// Google implementation over `codeAssistFetch`, so it follows PI's upgrades.
import { type Api, type AssistantMessageEventStream, createAssistantMessageEventStream, createProvider, lazyOAuth, type Model, type OAuthAuth, type Provider, type SimpleStreamOptions, type StreamOptions, type TranscriptContext } from "@earendil-works/pi-ai";
import { googleGenerativeAIApi } from "@earendil-works/pi-ai/api/google-generative-ai.lazy";
import { CODE_ASSIST_ENDPOINT, codeAssistFetch } from "./code-assist-fetch.ts";
import { apiKeyOf, codeAssistCall, type GeminiCliCredential, login, parseApiKey, refresh } from "./oauth.ts";

export const GEMINI_CLI_PROVIDER = "google-gemini-cli";

/** What Gemini CLI offers when the account's own list cannot be read (offline, before the first refresh). */
export const DEFAULT_MODEL_IDS = ["gemini-2.5-pro", "gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-3-pro-preview", "gemini-3-flash-preview", "gemini-3.1-pro-preview"];

const ZERO_COST = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };

/**
 * A Code Assist model id as a PI model: PI's Google catalogue entry of the same id when it has one (its thinking levels,
 * limits and inputs), else a Gemini default. Subscription use costs nothing per token.
 */
export function toModel(id: string, google: readonly Model<Api>[]): Model<Api> {
	const known = google.find((m) => m.id === id);
	const pretty = id.replace(/^gemini-/, "Gemini ").replace(/-/g, " ");
	const base: Model<Api> = known ?? ({ id, name: pretty, api: "google-generative-ai", provider: GEMINI_CLI_PROVIDER, reasoning: true, input: ["text", "image"], contextWindow: 1_048_576, maxTokens: 65_536 } as Model<Api>);
	return { ...base, provider: GEMINI_CLI_PROVIDER, baseUrl: CODE_ASSIST_ENDPOINT, cost: ZERO_COST, name: `${known?.name ?? pretty} (Gemini CLI)` };
}

interface QuotaReply {
	buckets?: { modelId?: string }[];
}

/** The models the account has an allowance of, by Code Assist's ids (`_vertex` twins left out). */
export function modelIdsFromQuota(reply: QuotaReply): string[] {
	const ids = (reply.buckets ?? []).map((b) => b.modelId ?? "").filter((id) => id && !id.endsWith("_vertex"));
	return [...new Set(ids)].sort();
}

function errorStream(model: Model<Api>, err: unknown): AssistantMessageEventStream {
	const stream = createAssistantMessageEventStream();
	const message = {
		role: "assistant" as const,
		content: [],
		api: model.api,
		provider: model.provider,
		model: model.id,
		usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { ...ZERO_COST, total: 0 } },
		stopReason: "error" as const,
		errorMessage: err instanceof Error ? err.message : String(err),
		timestamp: Date.now(),
	};
	stream.push({ type: "error", reason: "error", error: message });
	stream.end();
	return stream;
}

/** Calls PI's Google implementation for one request, sent to Code Assist as the signed-in account. */
function viaCodeAssist<O extends StreamOptions>(call: (model: Model<Api>, context: TranscriptContext, options: O) => AssistantMessageEventStream) {
	return (model: Model<Api>, context: TranscriptContext, options?: O): AssistantMessageEventStream => {
		try {
			const { token, projectId } = parseApiKey(options?.apiKey);
			// The SDK insists on an API key; the fetch drops it and signs with the OAuth token instead.
			return call({ ...model, baseUrl: CODE_ASSIST_ENDPOINT }, context, { ...(options as O), apiKey: "code-assist", fetch: codeAssistFetch({ token, projectId, ...(options?.fetch ? { fetch: options.fetch } : {}) }) });
		} catch (err) {
			return errorStream(model, err);
		}
	};
}

const oauth: OAuthAuth = {
	name: "Google Gemini (Gemini CLI)",
	isSubscription: true,
	loginLabel: "Sign in with Google",
	login: (interaction) => login(interaction),
	refresh: (credential, signal) => refresh(credential as GeminiCliCredential, signal),
	toAuth: async (credential) => ({ apiKey: apiKeyOf(credential) }),
};

/** `google` is PI's Google catalogue, the source of each model's capabilities. */
export function geminiCliProvider(google: readonly Model<Api>[]): Provider {
	const streams = googleGenerativeAIApi();
	return createProvider({
		id: GEMINI_CLI_PROVIDER,
		name: "Gemini CLI",
		baseUrl: CODE_ASSIST_ENDPOINT,
		auth: { oauth: lazyOAuth({ name: oauth.name, isSubscription: true, loginLabel: oauth.loginLabel, load: async () => oauth }) },
		models: DEFAULT_MODEL_IDS.map((id) => toModel(id, google)),
		// The account's own list, read with its (refreshed) sign-in; the static list stays when this fails.
		fetchModels: async (context) => {
			const credential = context.credential;
			if (credential?.type !== "oauth" || typeof credential.projectId !== "string") return [];
			const reply = await codeAssistCall<QuotaReply>("retrieveUserQuota", credential.access, { project: credential.projectId }, fetch, context.signal);
			const ids = modelIdsFromQuota(reply);
			return (ids.length ? ids : DEFAULT_MODEL_IDS).map((id) => toModel(id, google));
		},
		api: {
			stream: viaCodeAssist<StreamOptions>((m, c, o) => streams.stream(m, c, o)),
			streamSimple: viaCodeAssist<SimpleStreamOptions>((m, c, o) => streams.streamSimple(m, c, o)),
		},
	});
}
