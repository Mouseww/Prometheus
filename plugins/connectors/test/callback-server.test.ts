import { afterEach, describe, expect, it } from "vitest";
import { CALLBACK_PATH, callbackPort, createCallbackServer, DEFAULT_CALLBACK_PORT, isLoopbackUrl } from "../src/callback-server.ts";

const PORT = 47_991;
let server: ReturnType<typeof createCallbackServer> | undefined;

afterEach(() => {
	server?.close();
	server = undefined;
});

describe("callback port", () => {
	it("defaults to a fixed port and accepts a valid override only", () => {
		expect(callbackPort({})).toBe(DEFAULT_CALLBACK_PORT);
		expect(callbackPort({ PROMETHEUS_OAUTH_CALLBACK_PORT: "50000" })).toBe(50000);
		expect(callbackPort({ PROMETHEUS_OAUTH_CALLBACK_PORT: "abc" })).toBe(DEFAULT_CALLBACK_PORT);
		expect(callbackPort({ PROMETHEUS_OAUTH_CALLBACK_PORT: "70000" })).toBe(DEFAULT_CALLBACK_PORT);
	});

	it("treats only loopback redirect hosts as local", () => {
		expect(isLoopbackUrl(`http://127.0.0.1:53211${CALLBACK_PATH}`)).toBe(true);
		expect(isLoopbackUrl(`http://localhost:7420${CALLBACK_PATH}`)).toBe(true);
		expect(isLoopbackUrl(`https://prometheus.example.com${CALLBACK_PATH}`)).toBe(false);
		expect(isLoopbackUrl("not a url")).toBe(false);
	});
});

describe("loopback callback server", () => {
	it("serves the callback path on the fixed port and nothing else", async () => {
		const seen: string[] = [];
		server = createCallbackServer(async (url, res) => {
			seen.push(url.searchParams.get("state") ?? "");
			res.writeHead(200).end("ok");
		}, PORT);
		const uri = await server.ensure();
		expect(uri).toBe(`http://localhost:${PORT}${CALLBACK_PATH}`);
		expect(await server.ensure()).toBe(uri);

		const hit = await fetch(`http://127.0.0.1:${PORT}${CALLBACK_PATH}?state=abc&code=1`);
		expect(hit.status).toBe(200);
		expect(seen).toEqual(["abc"]);
		expect((await fetch(`http://127.0.0.1:${PORT}/other`)).status).toBe(404);
	});

	it("explains a busy port instead of failing silently", async () => {
		server = createCallbackServer(async (_u, res) => void res.end(), PORT);
		await server.ensure();
		const second = createCallbackServer(async (_u, res) => void res.end(), PORT);
		await expect(second.ensure()).rejects.toThrow(/被占用/);
		second.close();
	});
});
