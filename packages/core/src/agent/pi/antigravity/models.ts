// Antigravity's models as PI models: the account's own list from fetchAvailableModels (in the order Antigravity's model
// picker shows them), else the list magpie falls back to. Subscription use costs nothing per token.
import type { Api, Model } from "@earendil-works/pi-ai";
import { ANTIGRAVITY_ENDPOINT, ANTIGRAVITY_PROVIDER } from "./app.ts";
import { isClaude, isClaudeThinking } from "./request.ts";

const ZERO_COST = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };

/** What Antigravity offers when it doesn't say (magpie's list). */
export const FALLBACK_MODELS: readonly { id: string; name: string }[] = [
	{ id: "gemini-pro-agent", name: "Gemini 3.1 Pro (High)" },
	{ id: "gemini-3.1-pro-low", name: "Gemini 3.1 Pro (Low)" },
	{ id: "gemini-3-flash", name: "Gemini 3 Flash" },
	{ id: "gemini-3.1-flash-lite", name: "Gemini 3.1 Flash Lite" },
	{ id: "claude-opus-4-6-thinking", name: "Claude Opus 4.6 (Thinking)" },
	{ id: "claude-sonnet-4-6", name: "Claude Sonnet 4.6" },
	{ id: "gpt-oss-120b-medium", name: "GPT-OSS 120B (Medium)" },
];

/** Listed by Antigravity but not chat models. */
const HIDDEN = new Set(["chat_20706", "chat_23310", "tab_flash_lite_preview", "tab_jump_flash_lite_preview", "gemini-2.5-flash-thinking", "gemini-2.5-pro"]);

export interface AvailableModel {
	displayName?: string;
	disabled?: boolean;
	maxTokens?: number;
	maxOutputTokens?: number;
	supportsImages?: boolean;
}

export interface AvailableModelsReply {
	models?: Record<string, AvailableModel>;
	agentModelSorts?: { groups?: { modelIds?: string[] }[] }[];
}

export function toModel(id: string, name: string, info: AvailableModel = {}): Model<Api> {
	const lower = id.toLowerCase();
	const gptOss = lower.startsWith("gpt-oss");
	const claude = isClaude(lower);
	return {
		id,
		name: `${name} (Antigravity)`,
		api: "google-generative-ai",
		provider: ANTIGRAVITY_PROVIDER,
		baseUrl: ANTIGRAVITY_ENDPOINT,
		reasoning: claude ? isClaudeThinking(lower) : !gptOss,
		input: (info.supportsImages ?? !gptOss) ? ["text", "image"] : ["text"],
		cost: ZERO_COST,
		contextWindow: info.maxTokens || (claude ? 200_000 : gptOss ? 131_072 : 1_048_576),
		maxTokens: info.maxOutputTokens || (claude ? 64_000 : gptOss ? 32_768 : 65_536),
	} as Model<Api>;
}

export const fallbackModels = (): Model<Api>[] => FALLBACK_MODELS.map((m) => toModel(m.id, m.name));

function prettyName(id: string): string {
	return id.replace(/-/g, " ").replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

/** The account's chat models, picker order first. */
export function modelsFromReply(reply: AvailableModelsReply): Model<Api>[] {
	const all = reply.models ?? {};
	const usable = Object.entries(all).filter(([id, m]) => !HIDDEN.has(id) && !m.disabled && !/^(chat|tab)_/.test(id));
	const order = (reply.agentModelSorts ?? []).flatMap((s) => (s.groups ?? []).flatMap((g) => g.modelIds ?? []));
	const rank = (id: string) => {
		const i = order.indexOf(id);
		return i === -1 ? order.length : i;
	};
	return usable.sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b)).map(([id, m]) => toModel(id, m.displayName || prettyName(id), m));
}
