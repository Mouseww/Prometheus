// Gemini CLI's sign-in reaches Gemini through Google's Code Assist API (cloudcode-pa), which takes the public Gemini API's
// generateContent request wrapped as `{ model, project, request }` and answers each chunk wrapped as `{ response }`.
// This fetch sits under PI's own Google implementation (the @google/genai SDK takes a custom fetch): it moves each request
// to Code Assist, signs it with the account's OAuth token instead of an API key, and unwraps the answers. Everything else,
// messages, tools, thinking and usage, stays PI's.
import { randomUUID } from "node:crypto";

export const CODE_ASSIST_ENDPOINT = "https://cloudcode-pa.googleapis.com";
/** The Gemini CLI release whose client this sign-in presents as (magpie uses the same form). */
export const GEMINI_CLI_VERSION = "0.61.0";

type FetchFn = typeof globalThis.fetch;

export interface CodeAssistTarget {
	token: string;
	projectId: string;
	endpoint?: string;
	/** The network fetch; tests replace it. */
	fetch?: FetchFn;
	/** Who the request says it comes from; Gemini CLI by default. */
	userAgent?: (model: string) => string | Promise<string>;
	/** The Code Assist body around the SDK's request; Gemini CLI's `{ model, project, user_prompt_id, request }` by default. */
	envelope?: (model: string, project: string, request: Record<string, unknown>) => Record<string, unknown>;
	/** Extra headers for a request, decided from the finished body. */
	headers?: (model: string, body: Record<string, unknown>) => Record<string, string>;
}

function geminiCliEnvelope(model: string, project: string, request: Record<string, unknown>): Record<string, unknown> {
	return { model, project, user_prompt_id: randomUUID(), request };
}

/** `GeminiCLI/<version>/<model> (<platform>; <arch>; terminal)`, as the CLI identifies itself. */
export function geminiCliUserAgent(model: string): string {
	const arch = process.arch === "x64" ? "x64" : process.arch;
	return `GeminiCLI/${GEMINI_CLI_VERSION}/${model} (${process.platform}; ${arch}; terminal)`;
}

/** The model and method of a public Gemini API URL (`…/models/<model>:<method>`). */
export function parseGeminiUrl(url: string): { model: string; method: string } | undefined {
	const m = /\/models\/([^/:?]+):([A-Za-z]+)/.exec(url);
	return m ? { model: decodeURIComponent(m[1] as string), method: m[2] as string } : undefined;
}

function requestUrl(input: Parameters<FetchFn>[0]): string {
	if (typeof input === "string") return input;
	if (input instanceof URL) return input.href;
	return input.url;
}

/** Rewrites each SSE `data:` line from `{ response: X }` to `X`; other lines pass through. */
export function unwrapSse(body: ReadableStream<Uint8Array>): ReadableStream<Uint8Array> {
	const encoder = new TextEncoder();
	let pending = "";
	const unwrapLine = (line: string): string => {
		if (!line.startsWith("data:")) return line;
		const raw = line.slice(5).trim();
		try {
			const parsed = JSON.parse(raw) as { response?: unknown };
			return parsed && typeof parsed === "object" && "response" in parsed ? `data: ${JSON.stringify(parsed.response)}` : line;
		} catch {
			return line;
		}
	};
	return body.pipeThrough(new TextDecoderStream() as unknown as ReadableWritablePair<string, Uint8Array>).pipeThrough(
		new TransformStream<string, Uint8Array>({
			transform(chunk, controller) {
				pending += chunk;
				const lines = pending.split("\n");
				pending = lines.pop() ?? "";
				if (lines.length) controller.enqueue(encoder.encode(`${lines.map((l) => unwrapLine(l.replace(/\r$/, ""))).join("\n")}\n`));
			},
			flush(controller) {
				if (pending) controller.enqueue(encoder.encode(unwrapLine(pending)));
			},
		}),
	);
}

/** A fetch that serves the Gemini SDK's requests from Code Assist for one signed-in account. */
export function codeAssistFetch(target: CodeAssistTarget): FetchFn {
	const endpoint = (target.endpoint ?? CODE_ASSIST_ENDPOINT).replace(/\/+$/, "");
	const send = target.fetch ?? globalThis.fetch;
	return async (input, init) => {
		const url = requestUrl(input);
		const parsed = parseGeminiUrl(url);
		if (!parsed) throw new Error(`Code Assist: unexpected request ${url}`);
		const stream = parsed.method === "streamGenerateContent";
		const request = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
		const body = (target.envelope ?? geminiCliEnvelope)(parsed.model, target.projectId, request);
		const headers = new Headers(init?.headers);
		headers.delete("x-goog-api-key");
		headers.set("authorization", `Bearer ${target.token}`);
		headers.set("content-type", "application/json");
		headers.set("user-agent", await (target.userAgent ?? geminiCliUserAgent)(parsed.model));
		if (stream) headers.set("accept", "text/event-stream");
		for (const [name, value] of Object.entries(target.headers?.(parsed.model, body) ?? {})) headers.set(name, value);
		const response = await send(`${endpoint}/v1internal:${parsed.method}${stream ? "?alt=sse" : ""}`, {
			method: "POST",
			headers,
			body: JSON.stringify(body),
			...(init?.signal ? { signal: init.signal } : {}),
		});
		// Errors keep Google's own error body, which the SDK reads as it would from the public API.
		if (!response.ok || !response.body) return response;
		const outHeaders = new Headers(response.headers);
		outHeaders.delete("content-length");
		if (stream) return new Response(unwrapSse(response.body), { status: response.status, headers: outHeaders });
		const json = (await response.json()) as { response?: unknown };
		return new Response(JSON.stringify(json && typeof json === "object" && "response" in json ? json.response : json), { status: response.status, headers: outHeaders });
	};
}
