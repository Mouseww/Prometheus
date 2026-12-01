// Turns the Gemini API request PI's Google implementation builds into the one Antigravity sends: its envelope, tools in
// Google's plain Schema, thinking settings each model family takes, and a session id fixed per conversation.
import { createHash, randomBytes } from "node:crypto";
import { plainSchema } from "./schema.ts";

type Json = Record<string, unknown>;

const CLAUDE_THINKING_BETA = "interleaved-thinking-2025-05-14";
/** Claude's thinking budget when PI leaves it to the model (Claude needs a number). */
const CLAUDE_DEFAULT_BUDGET = 16_384;
const CLAUDE_MAX_OUTPUT = 64_000;
/** Room for the answer after Claude's thinking. */
const CLAUDE_ANSWER_ROOM = 4_096;
const LEVEL_BUDGET: Record<string, number> = { MINIMAL: 1_024, LOW: 4_096, MEDIUM: 10_240, HIGH: 24_576, XHIGH: 32_768 };

const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

export const isClaude = (model: string): boolean => model.toLowerCase().startsWith("claude");
export const isClaudeThinking = (model: string): boolean => isClaude(model) && model.toLowerCase().includes("thinking");

/** `-<number>` from the conversation's first user text, so every turn of one conversation carries the same. */
export function sessionId(request: Json): string {
	const contents = Array.isArray(request.contents) ? (request.contents as unknown[]) : [];
	const firstUser = contents.find((c): c is Json => isObject(c) && c.role === "user");
	const parts = Array.isArray(firstUser?.parts) ? (firstUser.parts as unknown[]) : [];
	const text = parts.map((p) => (isObject(p) && typeof p.text === "string" ? p.text : "")).find((t) => t) ?? randomBytes(16).toString("hex");
	const n = createHash("sha256").update(text).digest().readBigUInt64BE(0) & 0x7fffffffffffffffn;
	return `-${n}`;
}

function plainTools(tools: unknown): unknown {
	if (!Array.isArray(tools)) return tools;
	return tools.map((t) => {
		if (!isObject(t) || !Array.isArray(t.functionDeclarations)) return t;
		const functionDeclarations = (t.functionDeclarations as unknown[]).map((d) => {
			if (!isObject(d)) return d;
			const { parametersJsonSchema, parameters, ...rest } = d;
			return { ...rest, parameters: plainSchema(parametersJsonSchema ?? parameters ?? { type: "object", properties: {} }) };
		});
		return { ...t, functionDeclarations };
	});
}

function claudeThinking(config: Json, thinking: Json): Json {
	const level = typeof thinking.thinkingLevel === "string" ? thinking.thinkingLevel.toUpperCase() : undefined;
	const asked = typeof thinking.thinkingBudget === "number" ? thinking.thinkingBudget : undefined;
	const { thinkingConfig: _, ...rest } = config;
	if (asked === 0) return rest;
	const maxOut = typeof config.maxOutputTokens === "number" ? config.maxOutputTokens : CLAUDE_MAX_OUTPUT;
	let budget = asked !== undefined && asked > 0 ? asked : level ? (LEVEL_BUDGET[level] ?? CLAUDE_DEFAULT_BUDGET) : CLAUDE_DEFAULT_BUDGET;
	if (budget > maxOut - CLAUDE_ANSWER_ROOM) budget = Math.max(1_024, maxOut - CLAUDE_ANSWER_ROOM);
	return { ...rest, maxOutputTokens: Math.max(maxOut, budget + CLAUDE_ANSWER_ROOM), thinkingConfig: { includeThoughts: true, thinkingBudget: budget } };
}

/** The thinking settings the model takes: none for gpt-oss and plain Claude, a budget for thinking Claude, a level for Gemini's agent model. */
export function shapeGenerationConfig(model: string, config: unknown): unknown {
	if (!isObject(config)) return config;
	const id = model.toLowerCase();
	const thinking = isObject(config.thinkingConfig) ? config.thinkingConfig : undefined;
	if (id.startsWith("gpt-oss") || (isClaude(id) && !isClaudeThinking(id))) {
		const { thinkingConfig: _, ...rest } = config;
		return rest;
	}
	if (isClaudeThinking(id)) return claudeThinking(config, thinking ?? {});
	// gemini-pro-agent is Gemini 3.1 Pro under another id; PI does not know it takes levels.
	if (id.startsWith("gemini-pro-agent") && thinking && typeof thinking.thinkingBudget === "number") {
		const { thinkingBudget, ...t } = thinking;
		return { ...config, thinkingConfig: { ...t, thinkingLevel: thinkingBudget === 0 ? "LOW" : "HIGH" } };
	}
	return config;
}

/** Antigravity's Code Assist body for one SDK request. */
export function antigravityEnvelope(model: string, project: string, request: Json): Json {
	const shaped: Json = { ...request, sessionId: sessionId(request) };
	if (request.tools !== undefined) shaped.tools = plainTools(request.tools);
	if (request.generationConfig !== undefined) shaped.generationConfig = shapeGenerationConfig(model, request.generationConfig);
	return { model, project, request: shaped, userAgent: "antigravity", requestType: "agent", requestId: `agent-${randomBytes(12).toString("hex")}` };
}

/** Thinking Claude streams its thoughts between tool calls only when asked to. */
export function antigravityHeaders(model: string, body: Json): Record<string, string> {
	const request = isObject(body.request) ? body.request : {};
	const config = isObject(request.generationConfig) ? request.generationConfig : {};
	return isClaudeThinking(model) && isObject(config.thinkingConfig) ? { "anthropic-beta": CLAUDE_THINKING_BETA } : {};
}
