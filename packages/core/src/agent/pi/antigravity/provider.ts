// Antigravity (Google's agentic IDE) through its Google sign-in, registered with PI as a native provider: Gemini, Claude
// and GPT-OSS on the account's Antigravity allowance. Streaming is PI's own Google implementation over Code Assist, as
// for Gemini CLI, with Antigravity's identity and request shape. Google may suspend an account it sees used from another
// agent; the sign-in panel says so before the user signs in.
import { type Api, type AssistantMessageEventStream, createAssistantMessageEventStream, createProvider, lazyOAuth, type Model, type OAuthAuth, type Provider, type SimpleStreamOptions, type StreamOptions, type TranscriptContext } from "@earendil-works/pi-ai";
import { googleGenerativeAIApi } from "@earendil-works/pi-ai/api/google-generative-ai.lazy";
import { codeAssistFetch } from "../gemini-cli/code-assist-fetch.ts";
import { apiKeyOf, parseApiKey } from "../gemini-cli/google-oauth.ts";
import { codeAssistCall } from "../gemini-cli/oauth.ts";
import { ANTIGRAVITY_ENDPOINT, ANTIGRAVITY_PROVIDER, antigravityUserAgent, antigravityVersion } from "./app.ts";
import { fallbackModels, modelsFromReply, type AvailableModelsReply } from "./models.ts";
import { type AntigravityCredential, antigravityClient, login, refresh } from "./oauth.ts";
import { antigravityEnvelope, antigravityHeaders } from "./request.ts";

const ZERO_USAGE = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } };

function errorStream(model: Model<Api>, err: unknown): AssistantMessageEventStream {
	const stream = createAssistantMessageEventStream();
	stream.push({
		type: "error",
		reason: "error",
		error: { role: "assistant", content: [], api: model.api, provider: model.provider, model: model.id, usage: ZERO_USAGE, stopReason: "error", errorMessage: err instanceof Error ? err.message : String(err), timestamp: Date.now() },
	});
	stream.end();
	return stream;
}

function viaAntigravity<O extends StreamOptions>(call: (model: Model<Api>, context: TranscriptContext, options: O) => AssistantMessageEventStream) {
	return (model: Model<Api>, context: TranscriptContext, options?: O): AssistantMessageEventStream => {
		try {
			const { token, projectId } = parseApiKey(options?.apiKey, "Antigravity");
			const fetch = codeAssistFetch({
				token,
				projectId,
				endpoint: ANTIGRAVITY_ENDPOINT,
				userAgent: async () => antigravityUserAgent(await antigravityVersion()),
				envelope: antigravityEnvelope,
				headers: antigravityHeaders,
				...(options?.fetch ? { fetch: options.fetch } : {}),
			});
			// The SDK insists on an API key; the fetch drops it and signs with the OAuth token instead.
			return call({ ...model, baseUrl: ANTIGRAVITY_ENDPOINT }, context, { ...(options as O), apiKey: "code-assist", fetch });
		} catch (err) {
			return errorStream(model, err);
		}
	};
}

const oauth: OAuthAuth = {
	name: "Google Antigravity",
	isSubscription: true,
	loginLabel: "Sign in with Google",
	login: (interaction) => login(interaction),
	refresh: (credential, signal) => refresh(credential as AntigravityCredential, signal),
	toAuth: async (credential) => ({ apiKey: apiKeyOf(credential) }),
};

export function antigravityProvider(): Provider {
	const streams = googleGenerativeAIApi();
	return createProvider({
		id: ANTIGRAVITY_PROVIDER,
		name: "Antigravity",
		baseUrl: ANTIGRAVITY_ENDPOINT,
		auth: { oauth: lazyOAuth({ name: oauth.name, isSubscription: true, loginLabel: oauth.loginLabel, load: async () => oauth }) },
		models: fallbackModels(),
		// The account's own list; the fallback list stays when this fails or comes back empty.
		fetchModels: async (context) => {
			const credential = context.credential;
			if (credential?.type !== "oauth" || typeof credential.projectId !== "string") return [];
			const reply = await codeAssistCall<AvailableModelsReply>("fetchAvailableModels", credential.access, { project: credential.projectId }, fetch, context.signal, await antigravityClient(ANTIGRAVITY_ENDPOINT));
			const models = modelsFromReply(reply);
			return models.length ? models : fallbackModels();
		},
		api: {
			stream: viaAntigravity<StreamOptions>((m, c, o) => streams.stream(m, c, o)),
			streamSimple: viaAntigravity<SimpleStreamOptions>((m, c, o) => streams.streamSimple(m, c, o)),
		},
	});
}
