import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";

export const CALLBACK_PATH = "/plugins/connectors/oauth/callback";
export const DEFAULT_CALLBACK_PORT = 47420;
const IDLE_MS = 10 * 60_000;
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

export type CallbackHandler = (url: URL, res: ServerResponse) => Promise<void>;

/** OAuth platforms that match callbacks exactly (Atlassian, Feishu, Bitbucket) need a port that does not change between runs. */
export function callbackPort(env: Readonly<Record<string, string | undefined>> = process.env): number {
	const n = Number(env.PROMETHEUS_OAUTH_CALLBACK_PORT);
	return Number.isInteger(n) && n > 0 && n < 65536 ? n : DEFAULT_CALLBACK_PORT;
}

export const loopbackCallbackUrl = (port: number): string => `http://localhost:${port}${CALLBACK_PATH}`;

/** True when the browser doing the sign-in runs on the same machine as the server. */
export function isLoopbackUrl(raw: string): boolean {
	try {
		return LOOPBACK_HOSTS.has(new URL(raw).hostname);
	} catch {
		return false;
	}
}

function listen(server: Server, port: number, host: string): Promise<boolean> {
	return new Promise((resolve, reject) => {
		const onError = (err: NodeJS.ErrnoException) => {
			server.off("listening", onListening);
			// IPv6 may simply be unavailable; only IPv4 is mandatory.
			if (host === "::1" && (err.code === "EADDRNOTAVAIL" || err.code === "EAFNOSUPPORT")) resolve(false);
			else reject(err);
		};
		const onListening = () => {
			server.off("error", onError);
			resolve(true);
		};
		server.once("error", onError);
		server.once("listening", onListening);
		server.listen(port, host);
	});
}

/** A loopback listener on a fixed port that serves only the OAuth callback and stops after it has been idle. */
export function createCallbackServer(handler: CallbackHandler, port: number = callbackPort()) {
	let servers: Server[] = [];
	let starting: Promise<void> | undefined;
	let idle: NodeJS.Timeout | undefined;

	const onRequest = (req: IncomingMessage, res: ServerResponse) => {
		const url = new URL(req.url ?? "/", "http://localhost");
		if (req.method !== "GET" || url.pathname !== CALLBACK_PATH) {
			res.writeHead(404).end();
			return;
		}
		handler(url, res).catch(() => {
			if (!res.headersSent) res.writeHead(500);
			res.end();
		});
	};

	const close = () => {
		if (idle) clearTimeout(idle);
		for (const s of servers) s.close();
		servers = [];
		starting = undefined;
	};

	async function start(): Promise<void> {
		const v4 = createServer(onRequest);
		try {
			await listen(v4, port, "127.0.0.1");
		} catch (err) {
			const code = (err as NodeJS.ErrnoException).code;
			throw new Error(code === "EADDRINUSE" ? `授权回调端口 ${port} 被占用，请关闭占用程序，或设置 PROMETHEUS_OAUTH_CALLBACK_PORT 后在 OAuth 应用里登记对应地址` : `无法监听授权回调端口 ${port}：${String(err)}`);
		}
		const v6 = createServer(onRequest);
		servers = (await listen(v6, port, "::1").catch(() => false)) ? [v4, v6] : [v4];
	}

	return {
		url: loopbackCallbackUrl(port),
		/** Start listening (once) and push the idle shutdown back. */
		async ensure(): Promise<string> {
			starting ??= start().catch((err: unknown) => {
				starting = undefined;
				throw err;
			});
			await starting;
			if (idle) clearTimeout(idle);
			idle = setTimeout(close, IDLE_MS);
			idle.unref();
			return loopbackCallbackUrl(port);
		},
		close,
	};
}
