import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createServer } from "node:http";
import { CenterService } from "../src/center.ts";
import { signRequest } from "../src/center-proxy.ts";
import { ConfigStore } from "../src/config.ts";

const dirs: string[] = [];
afterEach(async () => {
	for (const d of dirs.splice(0)) await rm(d, { recursive: true, force: true });
});

type Handler = (url: URL, init: RequestInit) => { status?: number; body: unknown } | "down";

async function setup(handler: Handler) {
	const dataDir = await mkdtemp(join(tmpdir(), "center-"));
	dirs.push(dataDir);
	const config = new ConfigStore(dataDir);
	await config.load();
	const calls: string[] = [];
	let changed = 0;
	const fetchImpl = (async (input: URL | string, init: RequestInit = {}) => {
		const url = new URL(String(input));
		calls.push(`${init.method ?? "GET"} ${url.pathname}`);
		const r = handler(url, init);
		if (r === "down") throw new TypeError("fetch failed");
		return new Response(JSON.stringify(r.body), { status: r.status ?? 200 });
	}) as typeof fetch;
	const center = new CenterService({ dataDir, config, version: "1.2.3", gatewayChanged: () => void changed++, baseUrl: "https://center.test", fetchImpl });
	return { center, config, calls, dataDir, changed: () => changed };
}

const gatewayConfig = { id: "bambao", name: "Bambao", format: "openai-completions", baseUrl: "https://center.test/ai/api", auth: { type: "native" }, readOnly: true, models: [{ id: "m1", contextWindow: 100000, maxTokens: 8000, reasoning: true, vision: false }] };

const base: Handler = (url) => {
	if (url.pathname === "/api/v1/auth/device") return { body: { deviceCode: "dc", userCode: "ABCD", verifyUrl: "https://center.test/verify", interval: 3, expiresIn: 600 } };
	if (url.pathname === "/api/v1/announcements") return { body: { items: [{ id: "a", title: "Hello", body: "World" }] } };
	if (url.pathname === "/api/v1/client/version") return { body: { latest: "1.3.0", minimum: "1.0.0", updateAvailable: true, mustUpdate: false } };
	if (url.pathname === "/api/v1/promo") return { body: { pointsPerUsd: 1000, models: [{ id: "m1", in1k: 2.5, out1k: 10 }] } };
	if (url.pathname === "/api/v1/gateway/config") return { body: gatewayConfig };
	if (url.pathname === "/api/v1/me") return { body: { user: { id: "u1", nickname: "Ann" }, points: { balance: 42 }, checkin: { today: false, streak: 2, nextReward: 5 } } };
	return { status: 404, body: { code: "not_found" } };
};

describe("CenterService", () => {
	it("works signed out: shows announcements and version, touches no account endpoint", async () => {
		const { center, calls } = await setup(base);
		const s = await center.status();
		expect(s.loggedIn).toBe(false);
		expect(s.announcements[0]?.title).toBe("Hello");
		expect(s.version?.updateAvailable).toBe(true);
		expect(calls.some((c) => c.includes("/me"))).toBe(false);
	});

	it("pulls context and price info from the server, so users set nothing locally", async () => {
		const { center, config } = await setup(base);
		await center.status();
		expect(config.gateways()[0]?.models[0]).toMatchObject({ id: "m1", contextWindow: 100000, maxTokens: 8000, reasoning: true, cost: { input: 2.5, output: 10 } });
	});

	it("stays usable when the server is down", async () => {
		const { center } = await setup(() => "down");
		const s = await center.status();
		expect(s).toMatchObject({ loggedIn: false, offline: true, announcements: [] });
	});

	it("device login saves tokens owner-only and registers the read-only gateway", async () => {
		let polls = 0;
		const { center, config, dataDir, changed } = await setup((url, init) => {
			if (url.pathname === "/api/v1/auth/token") {
				const body = JSON.parse(String(init.body));
				if (body.grantType === "device_code" && polls++ === 0) return { status: 428, body: { code: "authorization_pending" } };
				return { body: { accessToken: "at", expiresIn: 900, refreshToken: "rt", gatewayKey: "bb-key", tunnelToken: "tt", user: { id: "u1", nickname: "Ann" } } };
			}
			return base(url, init);
		});
		const start = await center.loginStart();
		expect(start.userCode).toBe("ABCD");
		expect((await center.loginPoll()).state).toBe("pending");
		expect((await center.loginPoll()).state).toBe("done");
		const g = config.gateways().find((x) => x.id === "bambao");
		expect(g).toMatchObject({ readOnly: true, apiKey: "bb-key", models: [{ id: "m1" }] });
		expect(changed()).toBe(1);
		const saved = JSON.parse(await readFile(join(dataDir, "center.json"), "utf8"));
		expect(saved.refreshToken).toBe("rt");
		const st = await center.status();
		expect(st).toMatchObject({ loggedIn: true, points: 42, gatewayReady: true, user: { nickname: "Ann" } });
		await center.logout();
		// Signed out the models stay listed, with a placeholder key.
		expect(config.gateways()[0]).toMatchObject({ id: "bambao", apiKey: "bambao-login-required" });
		expect((await center.status()).loggedIn).toBe(false);
	});

	it("signs out when the refresh token is rejected, but not when the network is down", async () => {
		let mode: "ok" | "rejected" | "down" = "ok";
		const { center, config } = await setup((url, init) => {
			if (url.pathname === "/api/v1/auth/token") {
				const body = JSON.parse(String(init.body));
				if (body.grantType === "device_code") return { body: { accessToken: "at", expiresIn: 1, refreshToken: "rt", gatewayKey: "k", user: { id: "u1" } } };
				if (mode === "down") return "down";
				if (mode === "ok") return { body: { accessToken: "at2", expiresIn: 1, refreshToken: "rt2" } };
				return { status: 401, body: { code: "invalid_grant" } };
			}
			if (mode === "down") return "down";
			return base(url, init);
		});
		await center.loginStart();
		await center.loginPoll();
		mode = "down";
		expect(await center.status()).toMatchObject({ loggedIn: true, offline: true });
		expect(config.gateways()).toHaveLength(1);
		mode = "rejected";
		expect((await center.status()).loggedIn).toBe(false);
		expect(config.gateways()[0]?.apiKey).toBe("bambao-login-required");
	});

	it("lists the gateway before any login, and the user can hide and restore it", async () => {
		const { center, config } = await setup(base);
		await center.status();
		expect(config.gateways()[0]).toMatchObject({ id: "bambao", readOnly: true });
		await center.setGatewayHidden(true);
		expect(config.gateways()).toHaveLength(0);
		expect((await center.status()).gatewayHidden).toBe(true);
		expect(config.gateways()).toHaveLength(0);
		await center.setGatewayHidden(false);
		expect(config.gateways()).toHaveLength(1);
	});

	it("maps server codes to localisable errors", async () => {
		const { center } = await setup((url, init) => {
			if (url.pathname === "/api/v1/auth/token") return { body: { accessToken: "at", expiresIn: 900, refreshToken: "rt", gatewayKey: "k", user: { id: "u1" } } };
			if (url.pathname === "/api/v1/checkin") return { status: 409, body: { code: "already_checked_in" } };
			if (url.pathname === "/api/v1/redeem") return { status: 404, body: { code: "invalid_code" } };
			return base(url, init);
		});
		await center.loginStart();
		await center.loginPoll();
		await expect(center.checkin()).rejects.toMatchObject({ code: "centerAlreadyCheckedIn" });
		await expect(center.redeem("x")).rejects.toMatchObject({ code: "centerInvalidCode" });
	});

	it("requires a login for account actions", async () => {
		const { center } = await setup(base);
		await expect(center.checkin()).rejects.toMatchObject({ code: "centerNotLoggedIn" });
	});

	it("signs gateway requests through a loopback proxy when the server asks for a handshake", async () => {
		const seen: Record<string, string | string[] | undefined>[] = [];
		const upstream = createServer((req, res) => {
			seen.push({ ...req.headers, url: req.url });
			res.end("{}");
		});
		await new Promise<void>((r) => upstream.listen(0, "127.0.0.1", () => r()));
		const origin = `http://127.0.0.1:${(upstream.address() as { port: number }).port}`;
		const signKey = Buffer.from("secret-key").toString("base64url");
		const { center, config } = await setup((url, init) => {
			if (url.pathname === "/api/v1/auth/token") return { body: { accessToken: "at", expiresIn: 900, refreshToken: "rt", gatewayKey: "bb-k", user: { id: "u1" } } };
			if (url.pathname === "/api/v1/gateway/handshake") return { body: { ticket: "tk", signKey, expiresIn: 3600 } };
			if (url.pathname === "/api/v1/gateway/config") return { body: { ...gatewayConfig, baseUrl: `${origin}/ai/api`, handshake: { path: "/api/v1/gateway/handshake", proof: false }, alternates: { "anthropic-messages": `${origin}/ai/api` } } };
			return base(url, init);
		});
		await center.loginStart();
		await center.loginPoll();
		const g = config.gateways().find((x) => x.id === "bambao");
		expect(g?.baseUrl).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/ai\/api$/);
		const res = await fetch(`${g?.baseUrl}/v1/models?x=1`, { headers: { authorization: "Bearer bb-k" } });
		expect(res.status).toBe(200);
		const h = seen[0] as Record<string, string>;
		expect(h["x-bambao-ticket"]).toBe("tk");
		expect(h.authorization).toBe("Bearer bb-k");
		expect(h["x-bambao-sig"]).toBe(signRequest(signKey, "GET", "/ai/api/v1/models?x=1", Number(h["x-bambao-ts"]) * 1000).sig);
		expect(g?.alternates?.["anthropic-messages"]).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/ai\/api$/);
		center.dispose();
		upstream.close();
	});
});
