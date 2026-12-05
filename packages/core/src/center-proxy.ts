// Loopback signing proxy for the default Bambao gateway (BamBao.Center docs/integration.md §4.0).
// When the server runs in client-only mode every /ai/api request needs a handshake ticket and an HMAC signature.
// The model SDKs cannot sign per request, so they talk to this proxy; it adds the three X-Bambao-* headers and
// forwards the call, streaming the response untouched.
import { createHmac } from "node:crypto";
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { request as httpsRequest } from "node:https";
import { request as httpRequest } from "node:http";
import type { AddressInfo } from "node:net";

export interface Ticket {
	ticket: string;
	signKey: string;
	/** Epoch ms after which a new handshake is due (a little before the real expiry). */
	renewAt: number;
}

export interface SigningProxyOptions {
	/** Origin of the Center, e.g. https://bambao.us.goldras.edu.kg */
	origin: string;
	/** A valid ticket, or undefined when signed out or the handshake is not required. */
	ticket: (force: boolean) => Promise<Ticket | undefined>;
}

const BODY_LIMIT = 64 * 1024 * 1024;
const SKIP = new Set(["host", "connection", "content-length", "transfer-encoding", "x-bambao-ticket", "x-bambao-ts", "x-bambao-sig"]);

export function signRequest(signKey: string, method: string, path: string, now = Date.now()): { ts: string; sig: string } {
	const ts = String(Math.floor(now / 1000));
	const sig = createHmac("sha256", Buffer.from(signKey, "base64url")).update(`${ts}\n${method.toUpperCase()}\n${path}`).digest("hex");
	return { ts, sig };
}

export class SigningProxy {
	private server: Server | undefined;
	private port = 0;
	private readonly opts: SigningProxyOptions;

	constructor(opts: SigningProxyOptions) {
		this.opts = opts;
	}

	/** `http://127.0.0.1:<port>`; starts the listener on first use. */
	async start(): Promise<string> {
		if (!this.server) {
			const server = createServer((req, res) => {
				this.handle(req, res).catch((err: unknown) => this.fail(res, 502, err instanceof Error ? err.message : String(err)));
			});
			await new Promise<void>((resolve, reject) => {
				server.once("error", reject);
				server.listen(0, "127.0.0.1", () => resolve());
			});
			server.unref();
			this.server = server;
			this.port = (server.address() as AddressInfo).port;
		}
		return `http://127.0.0.1:${this.port}`;
	}

	stop(): void {
		this.server?.close();
		this.server = undefined;
	}

	private fail(res: ServerResponse, status: number, message: string): void {
		if (res.headersSent) return void res.destroy();
		res.writeHead(status, { "content-type": "application/json" });
		res.end(JSON.stringify({ error: { message, type: "proxy_error" } }));
	}

	private async body(req: IncomingMessage): Promise<Buffer> {
		const chunks: Buffer[] = [];
		let size = 0;
		for await (const c of req) {
			size += (c as Buffer).length;
			if (size > BODY_LIMIT) throw new Error("request too large");
			chunks.push(c as Buffer);
		}
		return Buffer.concat(chunks);
	}

	private send(req: IncomingMessage, body: Buffer, ticket: Ticket | undefined): Promise<{ status: number; headers: Record<string, string | string[] | undefined>; stream: IncomingMessage }> {
		const url = new URL(req.url ?? "/", this.opts.origin);
		const headers: Record<string, string | string[]> = {};
		for (const [k, v] of Object.entries(req.headers)) if (v !== undefined && !SKIP.has(k)) headers[k] = v;
		headers["content-length"] = String(body.length);
		if (ticket) {
			const { ts, sig } = signRequest(ticket.signKey, req.method ?? "GET", `${url.pathname}${url.search}`);
			headers["x-bambao-ticket"] = ticket.ticket;
			headers["x-bambao-ts"] = ts;
			headers["x-bambao-sig"] = sig;
		}
		const send = url.protocol === "https:" ? httpsRequest : httpRequest;
		return new Promise((resolve, reject) => {
			const out = send(url, { method: req.method, headers }, (stream) => resolve({ status: stream.statusCode ?? 502, headers: stream.headers, stream }));
			out.once("error", reject);
			out.end(body);
		});
	}

	private async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
		const body = await this.body(req);
		let ticket = await this.opts.ticket(false);
		let up = await this.send(req, body, ticket);
		if (up.status === 401) {
			// Only a definite ticket_expired is worth a fresh handshake; the error body is tiny, so peek at it.
			const chunks: Buffer[] = [];
			for await (const c of up.stream) chunks.push(c as Buffer);
			const text = Buffer.concat(chunks);
			if (text.includes("ticket_expired")) {
				ticket = await this.opts.ticket(true);
				up = await this.send(req, body, ticket);
			} else {
				res.writeHead(up.status, passHeaders(up.headers));
				res.end(text);
				return;
			}
		}
		res.writeHead(up.status, passHeaders(up.headers));
		res.on("close", () => up.stream.destroy());
		up.stream.pipe(res);
	}
}

function passHeaders(h: Record<string, string | string[] | undefined>): Record<string, string | string[]> {
	const out: Record<string, string | string[]> = {};
	for (const [k, v] of Object.entries(h)) if (v !== undefined && k !== "connection" && k !== "transfer-encoding" && k !== "content-length") out[k] = v;
	return out;
}
