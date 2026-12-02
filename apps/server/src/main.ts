import "./legacy-env.ts";
import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { delimiter, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { builtinPlugins } from "@bambao/builtin-plugins";
import { DEFAULT_LAN_PORT, isShareIdentity, isShareToken, BambaoHost } from "@bambao/core";
import { AppError, type ClientFrame, encodeBinaryFrame, encodeError, type Identity, type NetworkPatch, type NetworkStatus, PROTOCOL_VERSION, type RuntimeEnv, type ServerFrame, type ShareGrantView } from "@bambao/protocol";
import { WebSocket, WebSocketServer } from "ws";
import {
	type Access,
	accessFor,
	checkPasswordRules,
	hashPassword,
	isForwarded,
	isLoopbackSocket,
	lanAddresses,
	LoginLimiter,
	networkRequestAllowed,
	hostAllowed,
	newSecret,
	normalizeHosts,
	signSession,
	verifyPassword,
	verifySession,
} from "./network.ts";
import { actors, type CredentialResult, mayReceive } from "./auth.ts";
import { isLoopbackAddress, originAllowed, parseCookies, tokensEqual } from "./security.ts";
import { defaultWebRoot, serveStatic } from "./static.ts";
import { QuickTunnel } from "./tunnel.ts";

const HOST = process.env.BAMBAO_HOST ?? "127.0.0.1";
const PORT = Number(process.env.BAMBAO_PORT ?? 7420);
const TOKEN = process.env.BAMBAO_TOKEN ?? "";
const WEB_ROOT = process.env.BAMBAO_WEB_ROOT ?? defaultWebRoot(dirname(fileURLToPath(import.meta.url)));
const EXTRA_ORIGINS = new Set((process.env.BAMBAO_ALLOWED_ORIGINS ?? "").split(",").map((s) => s.trim()).filter(Boolean));
const AUTH_TIMEOUT_MS = 15_000;
/** Protocol-level ping interval; a client that never answers the next one is dropped so it can reconnect cleanly. */
const HEARTBEAT_MS = 25_000;
const MAX_FRAME_BYTES = 32 * 1024 * 1024;
const COOKIE = "prometheus_token";
/** An operator who binds a non-loopback HOST manages exposure themselves; a token on loopback (the desktop app) still allows these settings. */
const MANAGED = !isLoopbackAddress(HOST);

if (!isLoopbackAddress(HOST) && !TOKEN) {
	console.error(`[prometheus] 监听非回环地址 ${HOST} 时必须设置 BAMBAO_TOKEN，已拒绝启动`);
	process.exit(1);
}
if (TOKEN && TOKEN.length < 16) {
	console.error("[prometheus] BAMBAO_TOKEN 至少需要 16 个字符");
	process.exit(1);
}

type Kind = "main" | "network";

interface Client {
	id: string;
	ws: WebSocket;
	authed: boolean;
	sessions: Set<string>;
	access: Access;
	kind: Kind;
	/** Plugin topics this client watches, as `<plugin>\0<topic>`. */
	watches: Set<string>;
	/** Set for a share guest; absent means the machine's own user. */
	identity?: Identity;
}

const clients = new Set<Client>();
/** A client further behind than this misses droppable stream messages (video frames) until it catches up. */
const STREAM_BACKLOG = 2 * 1024 * 1024;
const MAX_WATCHES = 64;
const watchKey = (plugin: string, topic: string) => `${plugin}\0${topic}`;

function publishPluginEvent(plugin: string, topic: string, data: unknown, options?: { binary?: Uint8Array; droppable?: boolean }): void {
	const key = watchKey(plugin, topic);
	let text: string | undefined;
	let bytes: Uint8Array | undefined;
	for (const c of clients) {
		if (!c.authed || !c.watches.has(key) || c.ws.readyState !== WebSocket.OPEN) continue;
		if (options?.droppable && c.ws.bufferedAmount > STREAM_BACKLOG) continue;
		if (options?.binary) {
			bytes ??= encodeBinaryFrame({ type: "plugin.event", plugin, topic, data }, options.binary);
			c.ws.send(bytes, { binary: true, compress: false });
		} else {
			text ??= JSON.stringify({ type: "plugin.event", plugin, topic, data } satisfies ServerFrame);
			c.ws.send(text);
		}
	}
}

/** Tells the plugin how many clients watch the topic now. */
function reportWatchers(key: string): void {
	let count = 0;
	for (const c of clients) if (c.authed && c.watches.has(key)) count++;
	const [plugin = "", topic = ""] = key.split("\0");
	host.runtime.plugins.setWatchers(plugin, topic, count);
}

function send(client: Client, frame: ServerFrame): void {
	if (client.ws.readyState === WebSocket.OPEN) client.ws.send(JSON.stringify(frame));
}

/** Sends to the signed-in clients that may answer for the session: local ones, and guests whose grant allows it. */
function broadcastToActors(frame: ServerFrame, sessionId: string): void {
	const data = JSON.stringify(frame);
	for (const c of actors(clients, (grantId) => host.shares.mayRespond(grantId, sessionId))) {
		if (c.ws.readyState === WebSocket.OPEN) c.ws.send(data);
	}
}

function broadcast(frame: ServerFrame, sessionId?: string): void {
	const data = JSON.stringify(frame);
	for (const c of clients) {
		if (!c.authed || c.ws.readyState !== WebSocket.OPEN) continue;
		if (sessionId && !c.sessions.has(sessionId)) continue;
		// Checked per frame, not at subscribe time only: a grant can be narrowed or revoked while the guest is connected.
		if (!mayReceive(c.identity, sessionId, frame.type, (grantId, id) => host.shares.maySee(grantId, id))) continue;
		c.ws.send(data);
	}
}

const host = await BambaoHost.create({
	dataDir: process.env.BAMBAO_HOME,
	cwd: process.env.BAMBAO_CWD,
	builtinPlugins,
	listener: {
		event: (sessionId, event) => broadcast({ type: "event", sessionId, event }, sessionId),
		uiRequest: (sessionId, request) =>
			request.method === "permission" ? broadcastToActors({ type: "ui.request", sessionId, request }, sessionId) : broadcast({ type: "ui.request", sessionId, request }, sessionId),
		uiResolved: (sessionId, requestId) => broadcastToActors({ type: "ui.resolved", sessionId, requestId }, sessionId),
		sessionsChanged: () => broadcast({ type: "sessions.changed" }),
		gatewaysChanged: () => broadcast({ type: "gateways.changed" }),
		pluginsChanged: () => broadcast({ type: "plugins.changed" }),
		pluginNotify: (plugin) => broadcast({ type: "plugin.notify", plugin }),
		pluginEvent: publishPluginEvent,
	},
});

const config = host.runtime.config;
const tunnel = new QuickTunnel(config.dataDir);
process.on("exit", () => tunnel.stop());

// ---------- who is asking ----------

/** The password is checked on the network listener, and on the main one only for requests that came through a proxy. */
function accessOf(req: IncomingMessage, kind: Kind): Access {
	return accessFor({
		listener: kind,
		tokenSet: Boolean(TOKEN),
		managed: MANAGED,
		passwordSet: Boolean(config.network().passwordHash),
		forwarded: isForwarded(req),
		loopbackSocket: isLoopbackSocket(req.socket.remoteAddress),
	});
}

const allowedHosts = (): string[] => [...config.network().allowedHosts, ...(tunnel.host() ? [tunnel.host() as string] : [])];

/** Whether this request may talk to us at all (Host/Origin rules differ per listener). */
function requestAllowed(req: IncomingMessage, kind: Kind, access: Access): boolean {
	if (access.mode === "deny") return false;
	if (kind === "network" || access.mode === "password") return networkRequestAllowed(req, allowedHosts(), EXTRA_ORIGINS);
	return originAllowed(req, { tokenRequired: Boolean(TOKEN), extraOrigins: EXTRA_ORIGINS });
}

/**
 * A share guest's own Bambao runs at its own origin, so its socket arrives with a foreign Origin. The Origin rule guards
 * credentials a browser attaches by itself (cookies); a socket here signs in with its first frame instead, so a foreign
 * page could only get in with a share token it already holds. Such a socket is therefore let in for share tokens only.
 */
function shareOnlyAllowed(req: IncomingMessage, access: Access): boolean {
	return access.mode === "password" && hostAllowed(req.headers.host, allowedHosts());
}

/** A share token first (guests), then the machine owner's token or password. */
function checkCredential(access: Access, secret: string): CredentialResult {
	if (access.mode === "none") return { ok: true };
	// A share token is only honoured where a credential is asked for anyway (the password listener, the tunnel, a token server).
	if (isShareToken(secret)) {
		if (access.mode === "deny") return { ok: false };
		const identity = host.shares.identityFor(secret);
		return identity ? { ok: true, identity } : { ok: false };
	}
	if (access.mode === "token" && tokensEqual(secret, TOKEN)) return { ok: true };
	if (access.mode === "password" && verifySession(config.network().secret, secret)) return { ok: true };
	return { ok: false };
}

function validCredential(access: Access, secret: string): boolean {
	if (access.mode === "none") return true;
	if (access.mode === "token") return tokensEqual(secret, TOKEN);
	if (access.mode === "password") return verifySession(config.network().secret, secret);
	return false;
}

function httpAuthorized(req: IncomingMessage, kind: Kind): boolean {
	const access = accessOf(req, kind);
	if (access.mode === "none") return true;
	const header = req.headers.authorization;
	if (header?.startsWith("Bearer ") && validCredential(access, header.slice(7))) return true;
	const cookie = parseCookies(req.headers.cookie)[COOKIE];
	return cookie !== undefined && validCredential(access, cookie);
}

// ---------- login ----------

/** 5 free tries per address, then 2s, 4s, ... up to 15 minutes; plus a coarse global brake against distributed guessing. */
const byAddress = new LoginLimiter(5, 2000, 15 * 60 * 1000);
const global = new LoginLimiter(40, 1000, 5 * 60 * 1000);

function clientKey(req: IncomingMessage): string {
	return req.socket.remoteAddress ?? "unknown";
}

type LoginResult = { ok: true; token: string } | { ok: false; message: string; retryAfter?: number };

async function tryLogin(req: IncomingMessage, password: unknown): Promise<LoginResult> {
	const key = clientKey(req);
	const wait = Math.max(byAddress.wait(key), global.wait("*"));
	if (wait > 0) return { ok: false, message: encodeError(new AppError("loginTooMany", { wait })), retryAfter: wait };
	const stored = config.network().passwordHash;
	const secret = config.network().secret;
	if (!stored || !secret) return { ok: false, message: encodeError(new AppError("loginNoPassword")) };
	// Count the attempt before the slow hash so a burst of parallel guesses cannot all slip past the limiter.
	byAddress.fail(key);
	global.fail("*");
	const ok = typeof password === "string" && (await verifyPassword(password, stored));
	if (!ok) return { ok: false, message: encodeError(new AppError("loginWrongPassword")) };
	byAddress.reset(key);
	global.refund("*");
	return { ok: true, token: signSession(secret) };
}

// ---------- listeners ----------

async function readJson(req: IncomingMessage, limit = 64 * 1024): Promise<unknown> {
	let size = 0;
	const chunks: Buffer[] = [];
	for await (const chunk of req) {
		size += (chunk as Buffer).length;
		if (size > limit) throw new AppError("bodyTooLarge");
		chunks.push(chunk as Buffer);
	}
	return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function json(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}): void {
	res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store", ...headers });
	res.end(JSON.stringify(body));
}

function cookieHeader(value: string, req: IncomingMessage, maxAgeS?: number): string {
	const secure = req.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
	const age = maxAgeS === undefined ? "" : `; Max-Age=${maxAgeS}`;
	return `${COOKIE}=${encodeURIComponent(value)}; HttpOnly; SameSite=Strict; Path=/${age}${secure}`;
}

// ---------- on-demand runtimes ----------

let appliedBins: string[] = [];
let appliedEnv: string[] = [];

/** Pi's bash tool copies process.env on every spawn, so changing it here reaches the next command without a restart. */
function applyRuntimeEnv(next: RuntimeEnv): void {
	const strs = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
	if (!strs(next.bins) || typeof next.env !== "object" || next.env === null) throw new Error("invalid runtime env");
	const key = Object.keys(process.env).find((k) => k.toLowerCase() === "path") ?? "PATH";
	const rest = (process.env[key] ?? "").split(delimiter).filter((p) => p && !appliedBins.includes(p));
	process.env[key] = [...next.bins, ...rest].join(delimiter);
	appliedBins = [...next.bins];
	for (const k of appliedEnv) delete process.env[k];
	appliedEnv = [];
	for (const [k, v] of Object.entries(next.env)) {
		if (typeof v !== "string" || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(k) || k.toLowerCase() === "path") continue;
		process.env[k] = v;
		appliedEnv.push(k);
	}
}

async function handleHttp(req: IncomingMessage, res: ServerResponse, kind: Kind): Promise<void> {
	const url = new URL(req.url ?? "/", "http://x");
	const access = accessOf(req, kind);
	if (!requestAllowed(req, kind, access)) return json(res, 403, { error: "forbidden" });
	const needsLogin = access.mode !== "none";

	if (url.pathname === "/api/health") return json(res, 200, { ok: true, protocol: PROTOCOL_VERSION, authRequired: needsLogin, login: access.mode === "password" ? "password" : access.mode === "token" ? "token" : undefined });

	// Exchanges a credential for an HttpOnly cookie so plugin panel iframes can load authenticated routes.
	if (url.pathname === "/api/login" && req.method === "POST") {
		const body = (await readJson(req).catch(() => ({}))) as { token?: unknown; password?: unknown };
		if (access.mode === "password" && typeof body.password === "string") {
			const result = await tryLogin(req, body.password);
			if (!result.ok) return json(res, result.retryAfter ? 429 : 401, { error: result.message, retryAfter: result.retryAfter });
			return json(res, 200, { ok: true, token: result.token }, { "set-cookie": cookieHeader(result.token, req, 30 * 24 * 3600) });
		}
		if (needsLogin && (typeof body.token !== "string" || !validCredential(access, body.token))) return json(res, 401, { error: "invalid token" });
		return json(res, 200, { ok: true }, needsLogin ? { "set-cookie": cookieHeader(String(body.token), req) } : {});
	}
	if (url.pathname === "/api/logout" && req.method === "POST") return json(res, 200, { ok: true }, { "set-cookie": cookieHeader("", req, 0) });

	// One-time link from `file.link`: the system browser (which has no login) streams the file with a save name.
	if (url.pathname.startsWith("/api/download/") && (req.method === "GET" || req.method === "HEAD")) {
		const file = host.takeDownload(decodeURIComponent(url.pathname.slice("/api/download/".length)));
		if (!file) return json(res, 404, { error: "not found" });
		// ?view=1 on an HTML file renders it in the browser instead of saving it. The sandbox CSP gives the page an opaque
		// origin, so its scripts cannot reach this server's cookie or API.
		const view = url.searchParams.get("view") === "1" && /\.html?$/i.test(file.name);
		res.writeHead(200, {
			"content-type": view ? "text/html; charset=utf-8" : "application/octet-stream",
			"content-length": file.size,
			...(view
				? { "content-security-policy": "sandbox allow-scripts allow-forms allow-popups allow-modals" }
				: { "content-disposition": `attachment; filename="download"; filename*=UTF-8''${encodeURIComponent(file.name)}` }),
			"cache-control": "no-store",
			"x-content-type-options": "nosniff",
		});
		if (req.method === "HEAD") return void res.end();
		const stream = createReadStream(file.path);
		stream.on("error", () => res.destroy());
		res.on("close", () => stream.destroy());
		stream.pipe(res);
		return;
	}

	if (url.pathname.startsWith("/plugins/")) {
		// A panel page is loaded by a sandboxed iframe that may not carry the cookie; it brings a pass instead.
		const passed = req.method === "GET" && host.panelTicketValid(url.searchParams.get("pt"));
		// Platform callbacks (/plugins/<name>/hook/*) cannot carry our login; the plugin verifies each one itself.
		// The OAuth redirect comes back from another site, so the SameSite=Strict login cookie is not sent; the flow's one-time `state` and PKCE verifier protect it.
		const hook = /^\/plugins\/[^/]+\/hook\//.test(url.pathname) || (req.method === "GET" && url.pathname === "/plugins/connectors/oauth/callback");
		if (!passed && !hook && !httpAuthorized(req, kind)) return json(res, 401, { error: "unauthorized" });
		const route = host.runtime.plugins.routes.find((r) => r.method === req.method && r.path === url.pathname);
		if (!route) return json(res, 404, { error: "not found" });
		await route.handler(req, res);
		return;
	}

	if (await serveStatic(WEB_ROOT, req, res)) return;
	json(res, 404, { error: "not found" });
}

function makeServer(kind: Kind): Server {
	const server = createServer((req, res) => {
		handleHttp(req, res, kind).catch((err: unknown) => {
			console.error("[prometheus] HTTP 错误", err);
			if (!res.headersSent) json(res, 500, { error: "internal error" });
			else res.end();
		});
	});
	server.on("upgrade", (req, socket, head) => {
		const { pathname } = new URL(req.url ?? "/", "http://x");
		const access = accessOf(req, kind);
		const allowed = pathname === "/ws" && requestAllowed(req, kind, access);
		const shareOnly = pathname === "/ws" && !allowed && shareOnlyAllowed(req, access);
		if (!allowed && !shareOnly) {
			socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
			socket.destroy();
			return;
		}
		wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req, kind, shareOnly));
	});
	return server;
}

/**
 * permessage-deflate: conversations are JSON text and shrink several times over, which is what decides how long opening
 * one takes on a slow link. Browsers negotiate it on their own. Small frames (streamed deltas, acks) are sent as they are,
 * where compressing would cost more time than it saves bytes; the context kept between frames makes the rest smaller still.
 */
const wss = new WebSocketServer({
	noServer: true,
	maxPayload: MAX_FRAME_BYTES,
	perMessageDeflate: {
		threshold: 1024,
		zlibDeflateOptions: { level: 6, memLevel: 8 },
		concurrencyLimit: 8,
	},
});

// ---------- network settings ----------

const main = makeServer("main");
let net: Server | undefined;
let netError: string | undefined;
let mainPort = PORT;

function networkStatus(canEdit: boolean): NetworkStatus {
	const n = config.network();
	return {
		managed: MANAGED,
		lan: n.lan,
		port: n.port || DEFAULT_LAN_PORT,
		allowedHosts: n.allowedHosts,
		passwordSet: Boolean(n.passwordHash),
		listening: Boolean(net?.listening),
		...(netError ? { error: netError } : {}),
		addresses: net?.listening ? lanAddresses() : [],
		localPort: mainPort,
		canEdit: canEdit && !MANAGED,
		tunnel: tunnel.status(),
	};
}

function stopNetwork(): Promise<void> {
	const current = net;
	net = undefined;
	if (!current) return Promise.resolve();
	for (const c of clients) if (c.kind === "network") c.ws.close(1001, "network access closed");
	return new Promise((done) => {
		current.close(() => done());
		current.closeAllConnections?.();
	});
}

function startNetwork(): Promise<void> {
	return new Promise((done) => {
		const n = config.network();
		const server = makeServer("network");
		netError = undefined;
		server.once("error", (err: NodeJS.ErrnoException) => {
			netError = err.code === "EADDRINUSE" ? encodeError(new AppError("portInUse", { port: n.port })) : err.code === "EACCES" ? encodeError(new AppError("portDenied", { port: n.port })) : err.message;
			net = undefined;
			done();
		});
		server.listen(n.port, "0.0.0.0", () => {
			net = server;
			console.log(`[prometheus] 局域网访问已开启 0.0.0.0:${n.port}`);
			done();
		});
	});
}

/** Brings the network listener in line with the saved settings; never listens without a password. */
async function applyNetwork(): Promise<void> {
	await stopNetwork();
	const n = config.network();
	if (MANAGED || !n.lan || !n.passwordHash) return;
	await startNetwork();
}

async function updateNetwork(patch: NetworkPatch): Promise<NetworkStatus> {
	if (MANAGED) throw new AppError("listenManaged");
	const cur = config.network();
	let { passwordHash, secret } = cur;
	if (patch.password !== undefined) {
		passwordHash = await hashPassword(checkPasswordRules(patch.password));
		secret = newSecret();
	}
	if (patch.revokeSessions) secret = newSecret();
	const lan = patch.lan ?? cur.lan;
	if (lan && !passwordHash) throw new AppError("lanNeedsPassword");
	if (patch.tunnel && !passwordHash) throw new AppError("tunnelNeedsPassword");
	let port = cur.port;
	if (patch.port !== undefined) {
		if (!Number.isInteger(patch.port) || patch.port < 1024 || patch.port > 65535) throw new AppError("portRange");
		if (patch.port === mainPort) throw new AppError("portOccupiedBySelf");
		port = patch.port;
	}
	const allowedHosts = patch.allowedHosts === undefined ? cur.allowedHosts : normalizeHosts(patch.allowedHosts);
	await config.setNetwork({ lan, port, allowedHosts, passwordHash, secret: secret ?? newSecret() });
	const rebind = patch.lan !== undefined || patch.port !== undefined || patch.password !== undefined || patch.revokeSessions;
	if (rebind) await applyNetwork();
	// Signed-in devices on the old password lose access at once; the settings page itself is local and stays.
	if (patch.password !== undefined || patch.revokeSessions) for (const c of clients) if (c.access.mode === "password") c.ws.close(4003, "unauthorized");
	// The tunnel forwards to the main listener, where proxied requests must sign in with the password.
	if (patch.tunnel === true) tunnel.start(mainPort);
	else if (patch.tunnel === false) tunnel.stop();
	return networkStatus(true);
}

// ---------- shares ----------

/** Expiry has no event of its own, so connected guests are checked this often. */
const SHARE_SWEEP_MS = 15_000;

/** Applies an owner's change to connected guests at once: a grant that stopped working disconnects them, a narrowed one is re-filtered and announced. */
function applyShareChange(grant: ShareGrantView): void {
	for (const c of clients) {
		if (!isShareIdentity(c.identity) || c.identity.share.grantId !== grant.id) continue;
		if (!host.shares.grantOf(grant.id)) {
			c.ws.close(4003, "share revoked");
			continue;
		}
		for (const id of [...c.sessions]) if (!host.shares.maySee(grant.id, id)) c.sessions.delete(id);
		send(c, { type: "share.changed", grant });
	}
}

host.shares.store.onChange(applyShareChange);
setInterval(() => {
	for (const c of clients) if (isShareIdentity(c.identity) && !host.shares.grantOf(c.identity.share.grantId)) c.ws.close(4003, "share expired");
}, SHARE_SWEEP_MS).unref();

// ---------- websocket ----------

wss.on("connection", (ws: WebSocket, req: IncomingMessage, kind: Kind, shareOnly = false) => {
	const access = accessOf(req, kind);
	const client: Client = { id: randomUUID(), ws, authed: access.mode === "none", sessions: new Set(), access, kind, watches: new Set() };
	clients.add(client);
	const login = access.mode === "password" ? "password" : access.mode === "token" ? "token" : undefined;
	send(client, { type: "hello", protocol: PROTOCOL_VERSION, authRequired: access.mode !== "none", ...(login ? { login } : {}), local: access.local });
	const authTimer = client.authed ? undefined : setTimeout(() => ws.close(4001, "auth timeout"), AUTH_TIMEOUT_MS);

	let alive = true;
	ws.on("pong", () => {
		alive = true;
	});
	const heartbeat = setInterval(() => {
		if (!alive) return ws.terminate();
		alive = false;
		try {
			ws.ping();
		} catch {
			ws.terminate();
		}
	}, HEARTBEAT_MS);

	// Without a listener a socket error (bad frame, oversized message) is thrown as an uncaught exception and kills the server.
	ws.on("error", (err) => {
		console.error("[prometheus] WebSocket 错误", err.message);
		ws.terminate();
	});

	ws.on("close", () => {
		clearTimeout(authTimer);
		clearInterval(heartbeat);
		clients.delete(client);
		try {
			for (const key of client.watches) reportWatchers(key);
		} catch (err) {
			console.error("[prometheus] 更新订阅失败", err);
		}
	});

	ws.on("message", async (raw) => {
		try {
			await onMessage(raw);
		} catch (err) {
			console.error("[prometheus] 处理消息失败", err);
		}
	});

	async function onMessage(raw: import("ws").RawData): Promise<void> {
		let frame: ClientFrame;
		try {
			frame = JSON.parse(raw.toString()) as ClientFrame;
		} catch {
			return send(client, { type: "error", message: encodeError(new AppError("invalidJsonFrame")) });
		}

		if (!client.authed) {
			// A socket from a foreign origin may only present a share token (see shareOnlyAllowed).
			const token = frame.type === "auth" && typeof frame.token === "string" ? frame.token : undefined;
			const checked = token !== undefined && (!shareOnly || isShareToken(token)) ? checkCredential(access, token) : undefined;
			if (checked?.ok) {
				client.authed = true;
				if (checked.identity) client.identity = checked.identity;
				clearTimeout(authTimer);
				return send(client, { type: "auth_ok" });
			}
			if (frame.type === "login" && access.mode === "password" && !shareOnly) {
				const result = await tryLogin(req, frame.password);
				if (!result.ok) {
					send(client, { type: "login_failed", message: result.message, ...(result.retryAfter ? { retryAfter: result.retryAfter } : {}) });
					// Leave the socket open for another try until the auth timer runs out; the limiter slows guessing.
					return;
				}
				client.authed = true;
				clearTimeout(authTimer);
				return send(client, { type: "auth_ok", token: result.token });
			}
			return ws.close(4003, "unauthorized");
		}

		switch (frame.type) {
			case "auth":
			case "login":
				return send(client, { type: "auth_ok" });
			case "ping":
				return send(client, { type: "pong" });
			case "subscribe":
				if (isShareIdentity(client.identity) && !host.shares.maySee(client.identity.share.grantId, frame.sessionId)) return;
				client.sessions.add(frame.sessionId);
				return;
			case "unsubscribe":
				client.sessions.delete(frame.sessionId);
				return;
			case "plugin.watch":
			case "plugin.unwatch": {
				if (typeof frame.plugin !== "string" || typeof frame.topic !== "string" || frame.plugin.length > 64 || frame.topic.length > 64) return;
				if (isShareIdentity(client.identity)) return;
				const key = watchKey(frame.plugin, frame.topic);
				if (frame.type === "plugin.watch") {
					if (client.watches.has(key) || client.watches.size >= MAX_WATCHES) return;
					client.watches.add(key);
				} else if (!client.watches.delete(key)) return;
				reportWatchers(key);
				return;
			}
			case "rpc": {
				try {
					let data: unknown;
					if (isShareIdentity(client.identity) && (frame.method === "network.get" || frame.method === "network.set" || frame.method === "runtime.env")) throw new AppError("shareForbidden", { method: frame.method });
					if (frame.method.startsWith("share.") && frame.method !== "share.whoami" && (!access.local || client.identity)) throw new AppError("shareLocalOnly");
					if (frame.method === "network.get") data = networkStatus(access.local && !client.identity);
					else if (frame.method === "network.set") {
						// Only the machine itself, with nothing in between, may open or reshape network access.
						if (!access.local || client.identity) throw new AppError("networkLocalOnly");
						data = await updateNetwork(frame.params as NetworkPatch);
					} else if (frame.method === "runtime.env") {
						// Changes what every command the agent runs inherits, so only the machine itself may do it.
						if (!access.local || client.identity) throw new AppError("networkLocalOnly");
						applyRuntimeEnv(frame.params as RuntimeEnv);
						data = null;
					} else {
						data = await host.call(frame.method, frame.params as never, client.identity ? { identity: client.identity } : undefined);
						if (frame.method === "session.create" || frame.method === "session.open") client.sessions.add((data as { id: string }).id);
					}
					send(client, { type: "response", id: frame.id, ok: true, data });
				} catch (err) {
					send(client, { type: "response", id: frame.id, ok: false, error: encodeError(err) });
				}
				return;
			}
			default:
				send(client, { type: "error", message: encodeError(new AppError("unknownFrameType")) });
		}
	}
});

// A stray error from a plugin or an agent must not take the whole server (and every connection) down.
process.on("uncaughtException", (err) => console.error("[prometheus] uncaughtException", err));
process.on("unhandledRejection", (err) => console.error("[prometheus] unhandledRejection", err));

main.listen(PORT, HOST, () => {
	const addr = main.address();
	mainPort = addr && typeof addr === "object" ? addr.port : PORT;
	const url = `http://${HOST.includes(":") ? `[${HOST}]` : HOST}:${mainPort}`;
	console.log(`[prometheus] 已启动 ${url}  (鉴权: ${TOKEN ? "令牌" : "仅本机"})`);
	// Machine-readable line for the desktop shell to detect readiness.
	console.log(`[bambao] 启动耗时 ${Math.round(process.uptime() * 1000)}ms (进程启动到监听端口)`);
		console.log(`BAMBAO_READY ${mainPort}`);
	void applyNetwork();
});

async function shutdown(): Promise<void> {
	for (const c of clients) c.ws.close(1001, "server shutdown");
	main.close();
	tunnel.stop();
	await stopNetwork();
	await host.dispose().catch(() => {});
	process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
// Desktop shell holds our stdin; when it exits (even if killed) the pipe closes and we follow.
if (process.env.BAMBAO_PARENT_WATCH === "1") {
	process.stdin.on("end", shutdown);
	process.stdin.on("error", shutdown);
	process.stdin.resume();
}
