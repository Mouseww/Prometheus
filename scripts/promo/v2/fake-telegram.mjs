// Preloaded into the demo server (node --import) so the real Telegram channel code runs without a real bot.
// getUpdates hands out messages queued in $PROMO_TG_DIR/inbox.json; sendMessage replies are appended to outbox.json,
// which the phone mock-up (v2/telegram.html) renders. Only api.telegram.org is intercepted.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.env.PROMO_TG_DIR;
if (dir) {
	const inbox = join(dir, "inbox.json");
	const outbox = join(dir, "outbox.json");
	const read = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : []);
	const json = (body) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
	const real = globalThis.fetch;
	globalThis.fetch = async (input, init) => {
		const url = String(input?.url ?? input);
		const m = url.match(/^https:\/\/api\.telegram\.org\/bot[^/]+\/(\w+)/);
		if (!m) return real(input, init);
		const body = init?.body ? JSON.parse(String(init.body)) : {};
		if (m[1] === "getUpdates") {
			for (let i = 0; i < 20; i++) {
				const fresh = read(inbox).filter((u) => u.update_id >= (body.offset ?? 0));
				if (fresh.length) return json({ ok: true, result: fresh });
				await new Promise((r) => setTimeout(r, 500));
				if (init?.signal?.aborted) throw new Error("aborted");
			}
			return json({ ok: true, result: [] });
		}
		if (m[1] === "sendMessage") {
			writeFileSync(outbox, JSON.stringify([...read(outbox), { at: Date.now(), chat_id: body.chat_id, text: body.text }], null, 1));
			return json({ ok: true, result: { message_id: Date.now() } });
		}
		return json({ ok: true, result: true });
	};
}
