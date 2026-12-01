import { describe, expect, it, vi } from "vitest";
import { ANTIGRAVITY_PROVIDER, FALLBACK_VERSION, antigravityUserAgent, antigravityVersion, versionFromManifest } from "../src/agent/pi/antigravity/app.ts";
import { modelsFromReply, toModel } from "../src/agent/pi/antigravity/models.ts";
import { discoverProject } from "../src/agent/pi/antigravity/oauth.ts";
import { antigravityProvider } from "../src/agent/pi/antigravity/provider.ts";
import { antigravityEnvelope, antigravityHeaders, sessionId, shapeGenerationConfig } from "../src/agent/pi/antigravity/request.ts";
import { plainSchema } from "../src/agent/pi/antigravity/schema.ts";
import { waitForOAuthCallback } from "../src/agent/pi/gemini-cli/callback.ts";

const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
const sse = (...objs: unknown[]) => objs.map((o) => `data: ${JSON.stringify(o)}\r\n\r\n`).join("");
const chunk = (text: string, finish?: string) => ({ response: { candidates: [{ content: { role: "model", parts: [{ text }] }, ...(finish ? { finishReason: finish } : {}) }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 2, totalTokenCount: 7 } } });

describe("Antigravity identity", () => {
	it("reads the release version from the updater manifest", () => {
		expect(versionFromManifest("version: 2.10.3\npath: x.zip\n")).toBe("2.10.3");
		expect(versionFromManifest("version: '2.11.0'\n")).toBe("2.11.0");
		expect(versionFromManifest("version: beta\n")).toBeUndefined();
	});

	it("keeps the last known version when the updater cannot be read", async () => {
		const v = await antigravityVersion((async () => new Response("nope", { status: 500 })) as unknown as typeof fetch);
		expect(v).toMatch(/^\d+(\.\d+)+$/);
		expect(antigravityUserAgent("2.9.1")).toMatch(/^antigravity\/hub\/2\.9\.1 (windows|darwin|linux|\w+)\/\w+$/);
	});
});

describe("Antigravity tool schemas", () => {
	it("inlines references, folds unions and keeps only Google's keywords", () => {
		const out = plainSchema({
			$schema: "http://json-schema.org/draft-07/schema#",
			type: "object",
			additionalProperties: false,
			$defs: { Mode: { type: "string", enum: ["a", "b"] } },
			properties: {
				mode: { $ref: "#/$defs/Mode" },
				path: { type: ["string", "null"], description: "where" },
				kind: { const: "file" },
				either: { anyOf: [{ type: "null" }, { type: "integer", minimum: 1 }] },
				list: { type: "array", items: { type: "string" } },
				node: { $ref: "#" },
			},
			required: ["mode", "ghost"],
		});
		expect(out).toEqual({
			type: "object",
			properties: {
				mode: { type: "string", enum: ["a", "b"] },
				path: { type: "string", nullable: true, description: "where" },
				kind: { type: "string", enum: ["file"] },
				either: { type: "integer", minimum: 1, nullable: true },
				list: { type: "array", items: { type: "string" } },
				node: { type: "object" },
			},
			required: ["mode"],
		});
	});

	it("merges allOf members", () => {
		expect(plainSchema({ allOf: [{ type: "object", properties: { a: { type: "string" } }, required: ["a"] }, { properties: { b: { type: "number" } } }] })).toEqual({
			type: "object",
			properties: { a: { type: "string" }, b: { type: "number" } },
			required: ["a"],
		});
	});
});

describe("Antigravity requests", () => {
	it("gives each model family the thinking settings it takes", () => {
		expect(shapeGenerationConfig("gpt-oss-120b-medium", { thinkingConfig: { thinkingBudget: -1 }, temperature: 1 })).toEqual({ temperature: 1 });
		expect(shapeGenerationConfig("claude-sonnet-4-6", { thinkingConfig: { includeThoughts: true } })).toEqual({});
		expect(shapeGenerationConfig("claude-opus-4-6-thinking", { thinkingConfig: { includeThoughts: true, thinkingBudget: -1 } })).toEqual({ maxOutputTokens: 64_000, thinkingConfig: { includeThoughts: true, thinkingBudget: 16_384 } });
		expect(shapeGenerationConfig("claude-opus-4-6-thinking", { maxOutputTokens: 8_000, thinkingConfig: { thinkingBudget: 32_000 } })).toEqual({ maxOutputTokens: 8_000, thinkingConfig: { includeThoughts: true, thinkingBudget: 3_904 } });
		expect(shapeGenerationConfig("claude-opus-4-6-thinking", { thinkingConfig: { thinkingBudget: 0 } })).toEqual({});
		expect(shapeGenerationConfig("gemini-pro-agent", { thinkingConfig: { includeThoughts: true, thinkingBudget: -1 } })).toEqual({ thinkingConfig: { includeThoughts: true, thinkingLevel: "HIGH" } });
		const gemini = { thinkingConfig: { thinkingLevel: "LOW" } };
		expect(shapeGenerationConfig("gemini-3-flash", gemini)).toBe(gemini);
	});

	it("wraps the request as Antigravity does, with one session id per conversation", () => {
		const request = { contents: [{ role: "user", parts: [{ text: "hello" }] }], tools: [{ functionDeclarations: [{ name: "read", parametersJsonSchema: { type: "object", properties: { p: { type: "string" } } } }] }] };
		const body = antigravityEnvelope("claude-opus-4-6-thinking", "proj", request);
		expect(body).toMatchObject({ model: "claude-opus-4-6-thinking", project: "proj", userAgent: "antigravity", requestType: "agent" });
		expect(String(body.requestId)).toMatch(/^agent-[0-9a-f]+$/);
		const inner = body.request as { sessionId: string; tools: { functionDeclarations: Record<string, unknown>[] }[] };
		expect(inner.sessionId).toMatch(/^-\d+$/);
		expect(inner.sessionId).toBe(sessionId({ contents: [{ role: "user", parts: [{ text: "hello" }] }, { role: "model", parts: [{ text: "hi" }] }] }));
		expect(inner.tools[0]!.functionDeclarations[0]).toEqual({ name: "read", parameters: { type: "object", properties: { p: { type: "string" } } } });
		expect(antigravityHeaders("claude-opus-4-6-thinking", { request: { generationConfig: { thinkingConfig: { thinkingBudget: 1 } } } })).toEqual({ "anthropic-beta": "interleaved-thinking-2025-05-14" });
		expect(antigravityHeaders("gemini-3-flash", { request: { generationConfig: { thinkingConfig: {} } } })).toEqual({});
	});
});

describe("Antigravity models", () => {
	it("lists the account's chat models in picker order", () => {
		const models = modelsFromReply({
			models: {
				"gemini-3-flash": { displayName: "Gemini 3 Flash", maxTokens: 1_000_000, maxOutputTokens: 60_000 },
				"claude-sonnet-4-6": { displayName: "Claude Sonnet 4.6" },
				"tab_flash_lite_preview": { displayName: "tab" },
				"chat_99": {},
				"gemini-2.5-pro": { displayName: "hidden" },
				"gpt-oss-120b-medium": { displayName: "GPT-OSS", disabled: true },
			},
			agentModelSorts: [{ groups: [{ modelIds: ["claude-sonnet-4-6", "gemini-3-flash"] }] }],
		});
		expect(models.map((m) => m.id)).toEqual(["claude-sonnet-4-6", "gemini-3-flash"]);
		expect(models[1]).toMatchObject({ provider: ANTIGRAVITY_PROVIDER, contextWindow: 1_000_000, maxTokens: 60_000, name: "Gemini 3 Flash (Antigravity)", cost: { input: 0 } });
		expect(toModel("claude-sonnet-4-6", "x")).toMatchObject({ reasoning: false, contextWindow: 200_000 });
		expect(toModel("claude-opus-4-6-thinking", "x").reasoning).toBe(true);
		expect(toModel("gpt-oss-120b-medium", "x")).toMatchObject({ reasoning: false, input: ["text"] });
	});
});

describe("Antigravity sign-in", () => {
	it("uses the project Antigravity already has", async () => {
		const f = vi.fn(async (url: string) => (url.includes(":loadCodeAssist") ? json({ cloudaicompanionProject: { id: "ag-proj" } }) : new Response("", { status: 404 })));
		expect(await discoverProject("t", () => {}, f as unknown as typeof fetch)).toBe("ag-proj");
		const call = f.mock.calls.find(([u]) => String(u).includes(":loadCodeAssist")) as unknown as [string, RequestInit];
		expect(call[0]).toBe("https://cloudcode-pa.googleapis.com/v1internal:loadCodeAssist");
		expect(JSON.parse(String(call[1].body))).toEqual({ metadata: { ideType: "ANTIGRAVITY" } });
		expect(new Headers(call[1].headers).get("user-agent")).toMatch(/^antigravity\/hub\//);
	});

	it("onboards the account on its default tier", async () => {
		const f = vi.fn(async (url: string) => {
			if (url.includes(":loadCodeAssist")) return json({ allowedTiers: [{ id: "legacy-tier", isDefault: true }] });
			if (url.includes(":onboardUser")) return json({ done: true, response: { cloudaicompanionProject: "new-proj" } });
			return new Response("", { status: 404 });
		});
		expect(await discoverProject("t", () => {}, f as unknown as typeof fetch)).toBe("new-proj");
		const call = f.mock.calls.find(([u]) => String(u).includes(":onboardUser")) as unknown as [string, RequestInit];
		expect(call[0]).toBe("https://daily-cloudcode-pa.googleapis.com/v1internal:onboardUser");
		expect(JSON.parse(String(call[1].body))).toMatchObject({ tier_id: "free-tier", metadata: { ide_type: "ANTIGRAVITY", ide_name: "antigravity" } });
	});

	it("says why Google will not serve the account", async () => {
		const f = vi.fn(async (url: string) =>
			url.includes(":loadCodeAssist") ? json({ ineligibleTiers: [{ reasonMessage: "Not available in your region" }] }) : url.includes(":onboardUser") ? json({ done: true, response: {} }) : new Response("", { status: 404 }),
		);
		await expect(discoverProject("t", () => {}, f as unknown as typeof fetch)).rejects.toThrow(/Not available in your region/);
	});

	it("listens on localhost for the browser coming back", async () => {
		const cb = await waitForOAuthCallback({ path: "/oauth-callback", state: "s", host: "localhost" });
		expect(cb.redirectUri).toMatch(/^http:\/\/localhost:\d+\/oauth-callback$/);
		await fetch(`${cb.redirectUri}?code=c1&state=s`);
		expect(await cb.code).toBe("c1");
		cb.close();
	});
});

describe("Antigravity provider", () => {
	it("streams a reply through PI's Google implementation as Antigravity", async () => {
		await antigravityVersion((async () => new Response(`version: ${FALLBACK_VERSION}\n`)) as unknown as typeof fetch);
		const provider = antigravityProvider();
		const model = provider.getModels().find((m) => m.id === "gemini-3-flash")!;
		const send = vi.fn(async () => new Response(sse(chunk("Hi"), chunk(" there", "STOP")), { headers: { "content-type": "text/event-stream" } }));
		const events = provider.streamSimple(model, { messages: [{ role: "user", content: [{ type: "text", text: "hi" }], timestamp: Date.now() }] } as never, {
			apiKey: JSON.stringify({ token: "tok", projectId: "proj" }),
			fetch: send as unknown as typeof fetch,
		});
		let final: { content: { text?: string }[]; stopReason: string } | undefined;
		for await (const e of events) if (e.type === "done") final = e.message as never;
		expect(final?.stopReason).toBe("stop");
		expect(final?.content.map((c) => c.text).join("")).toBe("Hi there");
		const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit];
		expect(url).toBe("https://daily-cloudcode-pa.googleapis.com/v1internal:streamGenerateContent?alt=sse");
		expect(new Headers(init.headers).get("user-agent")).toMatch(/^antigravity\/hub\//);
		expect(JSON.parse(String(init.body))).toMatchObject({ model: "gemini-3-flash", project: "proj", requestType: "agent", userAgent: "antigravity" });
	});

	it("answers a missing sign-in with an error message", async () => {
		const provider = antigravityProvider();
		const last = await provider.streamSimple(provider.getModels()[0]!, { messages: [] } as never, { apiKey: "" }).result();
		expect(last.stopReason).toBe("error");
		expect(last.errorMessage).toMatch(/Antigravity sign-in/);
	});
});
