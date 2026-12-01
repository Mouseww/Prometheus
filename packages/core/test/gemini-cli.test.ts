import { describe, expect, it, vi } from "vitest";
import { codeAssistFetch, parseGeminiUrl } from "../src/agent/pi/gemini-cli/code-assist-fetch.ts";
import { codeFromPaste, discoverProject, login, parseApiKey } from "../src/agent/pi/gemini-cli/oauth.ts";
import { GEMINI_CLI_PROVIDER, geminiCliProvider, modelIdsFromQuota, toModel } from "../src/agent/pi/gemini-cli/provider.ts";
import type { AuthEventLike, AuthPromptLike } from "../src/agent/pi/subscriptions.ts";

const sse = (...objs: unknown[]) => objs.map((o) => `data: ${JSON.stringify(o)}\r\n\r\n`).join("");
const chunk = (text: string, finish?: string) => ({ response: { candidates: [{ content: { role: "model", parts: [{ text }] }, ...(finish ? { finishReason: finish } : {}) }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 2, totalTokenCount: 7 } } });

/** A Response whose body arrives in pieces, cut at arbitrary places. */
function pieces(text: string, size: number): Response {
	const enc = new TextEncoder();
	const body = new ReadableStream<Uint8Array>({
		start(c) {
			for (let i = 0; i < text.length; i += size) c.enqueue(enc.encode(text.slice(i, i + size)));
			c.close();
		},
	});
	return new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } });
}

describe("Code Assist fetch", () => {
	it("reads the model and method from a Gemini API URL", () => {
		expect(parseGeminiUrl("https://x/models/gemini-2.5-pro:streamGenerateContent?alt=sse")).toEqual({ model: "gemini-2.5-pro", method: "streamGenerateContent" });
		expect(parseGeminiUrl("https://x/other")).toBeUndefined();
	});

	it("moves the request to Code Assist, signs it with the token, and unwraps the stream", async () => {
		const send = vi.fn(async () => pieces(sse(chunk("he"), chunk("llo", "STOP")), 7));
		const f = codeAssistFetch({ token: "tok", projectId: "proj-1", fetch: send as unknown as typeof fetch });
		const res = await f("https://cloudcode-pa.googleapis.com/models/gemini-2.5-pro:streamGenerateContent?alt=sse", {
			method: "POST",
			headers: { "x-goog-api-key": "code-assist", "x-goog-api-client": "sdk" },
			body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "hi" }] }] }),
		});
		const [url, init] = send.mock.calls[0] as unknown as [string, RequestInit];
		expect(url).toBe("https://cloudcode-pa.googleapis.com/v1internal:streamGenerateContent?alt=sse");
		const headers = new Headers(init.headers);
		expect(headers.get("authorization")).toBe("Bearer tok");
		expect(headers.get("x-goog-api-key")).toBeNull();
		expect(headers.get("user-agent")).toMatch(/^GeminiCLI\/[\d.]+\/gemini-2.5-pro /);
		const body = JSON.parse(String(init.body)) as Record<string, unknown>;
		expect(body).toMatchObject({ model: "gemini-2.5-pro", project: "proj-1", request: { contents: [{ role: "user", parts: [{ text: "hi" }] }] } });
		const text = await res.text();
		const datas = text.split("\n").filter((l) => l.startsWith("data:")).map((l) => JSON.parse(l.slice(5)));
		expect(datas).toHaveLength(2);
		expect(datas[1].candidates[0].content.parts[0].text).toBe("llo");
	});

	it("passes Google's errors through untouched", async () => {
		const err = new Response(JSON.stringify({ error: { code: 429, message: "quota" } }), { status: 429 });
		const f = codeAssistFetch({ token: "t", projectId: "p", fetch: (async () => err) as unknown as typeof fetch });
		const res = await f("https://x/models/gemini-2.5-pro:streamGenerateContent?alt=sse", { body: "{}" });
		expect(res.status).toBe(429);
	});
});

describe("Gemini CLI provider", () => {
	it("streams a reply through PI's Google implementation", async () => {
		const provider = geminiCliProvider([]);
		const model = provider.getModels().find((m) => m.id === "gemini-2.5-pro")!;
		expect(model).toMatchObject({ provider: GEMINI_CLI_PROVIDER, cost: { input: 0, output: 0 } });
		const fake = vi.fn(async () => pieces(sse(chunk("Hello"), chunk(" there", "STOP")), 11));
		const events = provider.streamSimple(model, { messages: [{ role: "user", content: [{ type: "text", text: "hi" }], timestamp: Date.now() }] } as never, {
			apiKey: JSON.stringify({ token: "tok", projectId: "proj" }),
			fetch: fake as unknown as typeof fetch,
		});
		let final: { content: { type: string; text?: string }[]; stopReason: string } | undefined;
		for await (const e of events) if (e.type === "done") final = e.message as never;
		expect(final?.stopReason).toBe("stop");
		expect(final?.content.map((c) => c.text).join("")).toBe("Hello there");
		expect(String((fake.mock.calls[0] as unknown as [string])[0])).toContain("/v1internal:streamGenerateContent");
	});

	it("answers a missing sign-in with an error message, not a throw", async () => {
		const provider = geminiCliProvider([]);
		const model = provider.getModels()[0]!;
		const events = provider.streamSimple(model, { messages: [] } as never, { apiKey: "" });
		const last = await events.result();
		expect(last.stopReason).toBe("error");
		expect(last.errorMessage).toMatch(/sign in again/);
	});

	it("takes capabilities from PI's Google catalogue and lists the account's models", () => {
		const google = [{ id: "gemini-2.5-pro", name: "Gemini 2.5 Pro", api: "google-generative-ai", provider: "google", reasoning: true, input: ["text"], contextWindow: 5, maxTokens: 6, cost: { input: 1, output: 2, cacheRead: 0, cacheWrite: 0 } }] as never;
		expect(toModel("gemini-2.5-pro", google)).toMatchObject({ contextWindow: 5, name: "Gemini 2.5 Pro (Gemini CLI)", cost: { input: 0 } });
		expect(toModel("gemini-9-ultra", google)).toMatchObject({ contextWindow: 1_048_576, provider: GEMINI_CLI_PROVIDER });
		expect(modelIdsFromQuota({ buckets: [{ modelId: "gemini-2.5-pro" }, { modelId: "gemini-2.5-pro_vertex" }, { modelId: "gemini-2.5-pro" }, { modelId: "gemini-3-flash" }] })).toEqual(["gemini-2.5-pro", "gemini-3-flash"]);
	});
});

describe("Gemini CLI sign-in", () => {
	const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });

	it("uses the account's existing project", async () => {
		const f = vi.fn(async () => json({ currentTier: { id: "standard-tier" }, cloudaicompanionProject: "proj-x" }));
		expect(await discoverProject("t", async () => "", () => {}, f as unknown as typeof fetch)).toBe("proj-x");
	});

	it("onboards a free account and takes the project Google provisions", async () => {
		const f = vi.fn(async (url: string) =>
			url.endsWith(":loadCodeAssist") ? json({ allowedTiers: [{ id: "free-tier", isDefault: true }] }) : json({ done: true, response: { cloudaicompanionProject: { id: "free-proj" } } }),
		);
		expect(await discoverProject("t", async () => "", () => {}, f as unknown as typeof fetch)).toBe("free-proj");
		const onboard = JSON.parse(String((f.mock.calls[1] as unknown as [string, RequestInit])[1].body));
		expect(onboard).toMatchObject({ tierId: "free-tier" });
		expect(onboard.cloudaicompanionProject).toBeUndefined();
	});

	it("asks for a project when the account's tier needs one", async () => {
		const ask = vi.fn(async () => " my-gcp-project ");
		const f = vi.fn(async (url: string) => (url.endsWith(":loadCodeAssist") ? json({ currentTier: { id: "standard-tier" } }) : json({})));
		expect(await discoverProject("t", ask, () => {}, f as unknown as typeof fetch)).toBe("my-gcp-project");
		expect(ask).toHaveBeenCalledOnce();
	});

	it("reads a pasted address or code, and rejects another sign-in's address", () => {
		expect(codeFromPaste("http://127.0.0.1:1/oauth2callback?code=abc&state=s1", "s1")).toBe("abc");
		expect(codeFromPaste("  rawcode ", "s1")).toBe("rawcode");
		expect(() => codeFromPaste("http://127.0.0.1:1/oauth2callback?code=abc&state=other", "s1")).toThrow();
		expect(() => parseApiKey("nope")).toThrow(/sign in again/);
	});

	it("signs in through the browser callback", async () => {
		const google = vi.fn(async (url: string, init?: RequestInit) => {
			if (url.includes("oauth2.googleapis.com/token")) {
				const form = new URLSearchParams(String(init?.body));
				expect(form.get("code")).toBe("the-code");
				expect(form.get("code_verifier")).toBeTruthy();
				return json({ access_token: "acc", refresh_token: "ref", expires_in: 3600 });
			}
			if (url.includes("userinfo")) return json({ email: "me@example.com" });
			return json({ currentTier: { id: "free-tier" }, cloudaicompanionProject: "proj-z" });
		});
		const ac = new AbortController();
		const events: AuthEventLike[] = [];
		const interaction = {
			signal: ac.signal,
			prompt: (p: AuthPromptLike) => new Promise<string>((_, reject) => p.signal?.addEventListener("abort", () => reject(new Error("withdrawn")))),
			notify: (e: AuthEventLike) => {
				events.push(e);
				if (e.type !== "auth_url") return;
				// The "browser": Google sends it back to the loopback address with the code.
				const auth = new URL(e.url);
				void fetch(`${auth.searchParams.get("redirect_uri")}?code=the-code&state=${auth.searchParams.get("state")}`);
			},
		};
		const credential = await login(interaction, google as unknown as typeof fetch);
		expect(credential).toMatchObject({ type: "oauth", access: "acc", refresh: "ref", projectId: "proj-z", email: "me@example.com" });
		expect(credential.expires).toBeGreaterThan(Date.now());
		const authUrl = new URL((events.find((e) => e.type === "auth_url") as { url: string }).url);
		expect(authUrl.searchParams.get("redirect_uri")).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/oauth2callback$/);
		expect(authUrl.searchParams.get("access_type")).toBe("offline");
	});
});
