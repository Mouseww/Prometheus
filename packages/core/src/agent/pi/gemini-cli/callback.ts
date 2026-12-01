// The loopback address Google sends the browser back to after sign-in. A free port on 127.0.0.1 (Google accepts any loopback
// port for installed-app clients), checked against the sign-in's `state`, closed as soon as one answer arrived.
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";

export interface OAuthCallback {
	redirectUri: string;
	/** Resolves with the code once the browser comes back; rejects on an error answer, a wrong state or `close()`. */
	code: Promise<string>;
	close(): void;
}

const page = (title: string, body: string) =>
	`<!doctype html><meta charset="utf-8"><title>${title}</title><body style="font-family:system-ui;padding:3rem;text-align:center"><h2>${title}</h2><p>${body}</p></body>`;

export interface CallbackOptions {
	path: string;
	state: string;
	/** The host name in the redirect address. "localhost" also listens on ::1, which some browsers try first. */
	host?: "127.0.0.1" | "localhost";
	signal?: AbortSignal;
}

export async function waitForOAuthCallback(options: CallbackOptions): Promise<OAuthCallback> {
	let settle: { resolve: (code: string) => void; reject: (err: Error) => void } | undefined;
	const code = new Promise<string>((resolve, reject) => {
		settle = { resolve, reject };
	});
	// The race in login() may leave this promise unobserved once a pasted code won.
	code.catch(() => undefined);
	const server = createServer((req, res) => answer(req, res));
	const answer = (req: IncomingMessage, res: ServerResponse) => {
		const url = new URL(req.url ?? "/", "http://127.0.0.1");
		if (url.pathname !== options.path) {
			res.writeHead(404).end();
			return;
		}
		const error = url.searchParams.get("error");
		const got = url.searchParams.get("code");
		res.writeHead(error || !got ? 400 : 200, { "content-type": "text/html; charset=utf-8" });
		if (error) {
			res.end(page("Sign-in did not complete", `Google answered: ${error.replace(/[<>&"]/g, "")}`));
			settle?.reject(new Error(`Google sign-in failed: ${error}`));
		} else if (!got || url.searchParams.get("state") !== options.state) {
			res.end(page("Sign-in did not complete", "This answer does not belong to the sign-in in Bambao. Start it again."));
			settle?.reject(new Error("The browser came back from another sign-in; start again."));
		} else {
			res.end(page("Signed in", "You can close this tab and return to Bambao."));
			settle?.resolve(got);
		}
	};
	const listen = (s: Server, port: number, host: string) =>
		new Promise<void>((resolve, reject) => {
			s.once("error", reject);
			s.listen(port, host, () => resolve());
		});
	await listen(server, 0, "127.0.0.1");
	const address = server.address();
	const port = typeof address === "object" && address ? address.port : 0;
	// Best effort: a browser that resolves localhost to ::1 first still reaches the same port.
	const v6 = options.host === "localhost" ? createServer((req, res) => answer(req, res)) : undefined;
	if (v6) await listen(v6, port, "::1").catch(() => undefined);
	let closed = false;
	const close = () => {
		if (closed) return;
		closed = true;
		server.close();
		if (v6?.listening) v6.close();
		settle?.reject(new Error("The sign-in is over."));
	};
	options.signal?.addEventListener("abort", close, { once: true });
	return { redirectUri: `http://${options.host ?? "127.0.0.1"}:${port}${options.path}`, code, close };
}
