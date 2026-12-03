import { setSplashStatus } from "./splash.ts";
import type { BackendTarget } from "./client.ts";
import { localizeError } from "./errors.ts";
import { defineMessages, tr } from "./i18n.ts";

const M = defineMessages({
	zh: {
		timeout: "连接超时",
		unreachable: "无法连接到服务器",
		closed: "连接被服务器关闭，请检查地址和域名白名单",
		usesToken: "该服务器使用访问令牌而不是密码",
		noLoginNeeded: "该服务器不需要登录",
		loginFailed: "登录失败",
	},
	en: {
		timeout: "Connection timed out",
		unreachable: "Cannot reach the server",
		closed: "The server closed the connection. Check the address and the domain allowlist",
		usesToken: "This server uses an access token, not a password",
		noLoginNeeded: "This server does not require signing in",
		loginFailed: "Sign-in failed",
	},
});

const REMOTE_KEY = "bambao.remote";
const TOKEN_KEY = "bambao.token";
const MODE_KEY = "bambao.mode";

export interface RemoteConfig {
	url: string;
	token?: string;
}

export type ConnectionMode = "local" | "remote";

export function isTauri(): boolean {
	return "__TAURI_INTERNALS__" in window;
}

export function isAndroid(): boolean {
	return /Android/i.test(navigator.userAgent);
}

/** True when the primary pointer is a finger: autofocus there only pops up the soft keyboard. */
export function isTouchPrimary(): boolean {
	return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
}

/** The Tauri desktop shell: frameless window, tray and self-updater exist only here. */
/** macOS desktop shell: window controls follow the system convention (traffic lights on the left). */
export function isMac(): boolean {
	return isDesktopShell() && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
}

export function isDesktopShell(): boolean {
	return isTauri() && !isAndroid();
}

/** Fired with the new local `BackendTarget` after `restartLocalBackend`; the app reconnects to it. */
export const BACKEND_RESTARTED_EVENT = "bambao:backend-restarted";

/**
 * Stops and starts the desktop app's own server, e.g. after the PI agent was installed or updated: the server loads the PI
 * packages when it starts. Desktop only.
 */
export async function restartLocalBackend(): Promise<void> {
	const { invoke } = await import("@tauri-apps/api/core");
	await invoke("stop_local_backend");
	const target = await startLocal();
	window.dispatchEvent(new CustomEvent<BackendTarget>(BACKEND_RESTARTED_EVENT, { detail: target }));
}

export function targetFromUrl(url: string, token?: string): BackendTarget {
	const u = new URL(url);
	const wsProtocol = u.protocol === "https:" ? "wss:" : "ws:";
	return { wsUrl: `${wsProtocol}//${u.host}/ws`, httpBase: u.origin, token: token || undefined, label: u.host };
}

export function loadRemote(): RemoteConfig | null {
	try {
		const raw = localStorage.getItem(REMOTE_KEY);
		return raw ? (JSON.parse(raw) as RemoteConfig) : null;
	} catch {
		return null;
	}
}

const HISTORY_KEY = "bambao.serverHistory";

/** Servers connected to before, most recent first; tokens/sessions are kept so switching back needs no re-login. */
export function loadServerHistory(): RemoteConfig[] {
	try {
		const list = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]") as RemoteConfig[];
		return Array.isArray(list) ? list.filter((x) => x && typeof x.url === "string") : [];
	} catch {
		return [];
	}
}

export function rememberServer(config: RemoteConfig): void {
	const rest = loadServerHistory().filter((x) => x.url !== config.url);
	const prev = loadServerHistory().find((x) => x.url === config.url);
	const entry = { url: config.url, token: config.token ?? prev?.token };
	localStorage.setItem(HISTORY_KEY, JSON.stringify([entry, ...rest].slice(0, 10)));
}

export function forgetServer(url: string): void {
	localStorage.setItem(HISTORY_KEY, JSON.stringify(loadServerHistory().filter((x) => x.url !== url)));
}

export function saveRemote(config: RemoteConfig | null): void {
	if (config) {
		localStorage.setItem(REMOTE_KEY, JSON.stringify(config));
		rememberServer(config);
	} else localStorage.removeItem(REMOTE_KEY);
}

export function saveSameOriginToken(token: string | null): void {
	if (token && !isTauri() && location.protocol.startsWith("http")) rememberServer({ url: location.origin, token });
	if (token) localStorage.setItem(TOKEN_KEY, token);
	else localStorage.removeItem(TOKEN_KEY);
}

export function loadMode(): ConnectionMode | null {
	const v = localStorage.getItem(MODE_KEY);
	return v === "local" || v === "remote" ? v : null;
}

export function saveMode(mode: ConnectionMode | null): void {
	if (mode) localStorage.setItem(MODE_KEY, mode);
	else localStorage.removeItem(MODE_KEY);
}

/** Desktop builds spawn a local server; Android does too when the APK carries a Node runtime, otherwise it is a thin client. */
export async function localSupported(): Promise<boolean> {
	if (!isTauri()) return false;
	try {
		const { invoke } = await import("@tauri-apps/api/core");
		return await invoke<boolean>("local_supported");
	} catch {
		return false;
	}
}

/** Runtimes the installer leaves out and the app installs on first use (ids from runtimes.json). */
export type SetupComponent = "node" | "pi-agent";

/** The local backend cannot start until these are installed; not a crash, so the UI offers the install instead of an error. */
export class SetupNeeded extends Error {
	readonly missing: SetupComponent[];
	constructor(missing: SetupComponent[], detail: string) {
		super(detail);
		this.name = "SetupNeeded";
		this.missing = missing;
	}
}

/** Reads the desktop shell's `SETUP_NEEDED:node,pi-agent` error; undefined for anything else. */
export function parseSetupNeeded(err: unknown): SetupNeeded | undefined {
	if (err instanceof SetupNeeded) return err;
	const text = err instanceof Error ? err.message : String(err);
	const m = /^SETUP_NEEDED:([a-z,-]+)/.exec(text);
	if (!m) return undefined;
	const missing = (m[1] ?? "").split(",").filter((x): x is SetupComponent => x === "node" || x === "pi-agent");
	return missing.length ? new SetupNeeded(missing, text) : undefined;
}

/** Start (or reuse) the bundled local server and return its address with the one-time token. */
export async function startLocal(): Promise<BackendTarget> {
	const { invoke } = await import("@tauri-apps/api/core");
	let info: { port: number; token: string } | null;
	setSplashStatus("正在启动本地服务（加载 Node）…", "Starting the local server (loading Node)…");
	const stages: Record<string, [string, string]> = {
		data: ["正在读取数据目录…", "Reading the data folder…"],
		knowledge: ["正在加载知识库…", "Loading knowledge bases…"],
		plugins: ["正在加载插件…", "Loading plugins…"],
		agent: ["正在加载 Agent 运行环境…", "Loading the agent runtime…"],
		sessions: ["正在读取会话索引…", "Reading the session index…"],
	};
	let unlisten: (() => void) | undefined;
	try {
		const { listen } = await import("@tauri-apps/api/event");
		unlisten = await listen<string>("backend-progress", (e) => {
			const text = stages[e.payload];
			if (text) setSplashStatus(text[0], text[1]);
		});
	} catch {
		// No event bridge: the generic text stays.
	}
	try {
		info = await invoke<{ port: number; token: string } | null>("start_local_backend");
	} catch (err) {
		unlisten?.();
		throw parseSetupNeeded(err) ?? (err instanceof Error ? err : new Error(String(err)));
	}
	unlisten?.();
	if (!info) throw new Error("local mode unavailable");
	setSplashStatus("本地服务已就绪，正在连接…", "Server is up, connecting…");
	return { ...targetFromUrl(`http://127.0.0.1:${info.port}`, info.token), label: "local" };
}

/**
 * Desktop: the saved mode decides (local spawns the server). Browser: same origin as the page,
 * unless a remote server was saved.
 */
export async function discoverBackend(): Promise<BackendTarget | null> {
	const mode = loadMode();
	if (isTauri()) {
		if (mode === "local") return startLocal();
		const remote = loadRemote();
		if (mode === "remote") {
			const r = remote ?? loadServerHistory()[0];
			return r ? targetFromUrl(r.url, r.token) : null;
		}
		return null;
	}
	const remote = loadRemote();
	if (remote) return targetFromUrl(remote.url, remote.token);
	if (location.protocol.startsWith("http")) {
		return targetFromUrl(location.origin, localStorage.getItem(TOKEN_KEY) ?? undefined);
	}
	return null;
}

export type PasswordLogin = { ok: true; token: string } | { ok: false; message: string };

/** Signs in with the server's login password over a throwaway socket; on success the session token replaces the password. */
export function passwordLogin(target: BackendTarget, secret: string): Promise<PasswordLogin> {
	return new Promise((resolve) => {
		let settled = false;
		const done = (r: PasswordLogin) => {
			if (settled) return;
			settled = true;
			clearTimeout(timer);
			ws.close();
			resolve(r);
		};
		const ws = new WebSocket(target.wsUrl);
		const timer = setTimeout(() => done({ ok: false, message: tr(M, "timeout") }), 15_000);
		ws.onerror = () => done({ ok: false, message: tr(M, "unreachable") });
		ws.onclose = () => done({ ok: false, message: tr(M, "closed") });
		ws.onmessage = (ev) => {
			let f: { type?: string; login?: string; authRequired?: boolean; token?: string; message?: string };
			try {
				f = JSON.parse(String(ev.data));
			} catch {
				return;
			}
			if (f.type === "hello") {
				if (f.login === "password") ws.send(JSON.stringify({ type: "login", password: secret }));
				else done({ ok: false, message: f.authRequired ? tr(M, "usesToken") : tr(M, "noLoginNeeded") });
			} else if (f.type === "login_failed") done({ ok: false, message: f.message ? localizeError(f.message) : tr(M, "loginFailed") });
			else if (f.type === "auth_ok" && f.token) done({ ok: true, token: f.token });
		};
	});
}

/** Remember a signed-in session for the page's own server or a saved remote one. */
export function saveSession(target: BackendTarget, token: string): void {
	if (!isTauri() && target.httpBase === location.origin && !loadRemote()) saveSameOriginToken(token);
	else saveRemote({ url: target.httpBase, token });
}

/** Forget the saved session of the server this page is connected to. */
export function clearSession(target: BackendTarget): void {
	if (target.httpBase === location.origin) saveSameOriginToken(null);
	localStorage.setItem(HISTORY_KEY, JSON.stringify(loadServerHistory().map((x) => (x.url === target.httpBase ? { url: x.url } : x))));
	const remote = loadRemote();
	if (remote && new URL(remote.url).origin === target.httpBase) saveRemote({ url: remote.url });
}

/** Exchange the token for an HttpOnly cookie so plugin panel iframes can load protected routes. */
export async function establishCookie(target: BackendTarget): Promise<void> {
	if (!target.token || target.httpBase !== location.origin) return;
	await fetch(`${target.httpBase}/api/login`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ token: target.token }),
		credentials: "include",
	}).catch(() => {});
}

/** True when the URL points at this very machine, where server-side native dialogs are visible to the user. */
export function isLoopbackHost(url: string): boolean {
	try {
		const h = new URL(url).hostname.replace(/^\[|\]$/g, "");
		return h === "localhost" || h === "127.0.0.1" || h === "::1" || h.startsWith("127.");
	} catch {
		return false;
	}
}
