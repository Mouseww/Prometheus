// Tiny RPC client for the demo server's WebSocket, shared by the v2 seed and capture scripts.
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repo = resolve(fileURLToPath(new URL("../../..", import.meta.url)));
const require = createRequire(join(repo, "apps/server/package.json"));
const { WebSocket } = require("ws");

export async function connect(port = Number(process.env.PROMO_PORT ?? 7430), token = "") {
	let ws;
	for (let i = 0; i < 120 && !ws; i++) {
		try {
			const sock = new WebSocket(`ws://127.0.0.1:${port}/ws${token ? `?token=${encodeURIComponent(token)}` : ""}`);
			await new Promise((ok, bad) => { sock.once("open", ok); sock.once("error", bad); });
			ws = sock;
		} catch {
			await new Promise((r) => setTimeout(r, 500));
		}
	}
	if (!ws) throw new Error(`server on :${port} did not come up`);
	let seq = 0;
	const pending = new Map();
	const listeners = new Set();
	ws.on("message", (raw) => {
		const f = JSON.parse(raw.toString());
		if (f.type === "response") pending.get(f.id)?.(f);
		else for (const l of listeners) l(f);
	});
	const rpc = (method, params = {}) => new Promise((ok, bad) => {
		const id = `s${++seq}`;
		pending.set(id, (f) => (pending.delete(id), f.ok ? ok(f.data) : bad(new Error(`${method}: ${f.error}`))));
		ws.send(JSON.stringify({ type: "rpc", id, method, params }));
	});
	const plug = (plugin, method, params = {}) => rpc("plugin.call", { plugin, method, params });
	return { rpc, plug, on: (l) => listeners.add(l), close: () => ws.close() };
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
