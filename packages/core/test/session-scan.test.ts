import { appendFileSync, utimesSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { SessionScanner } from "../src/agent/pi/session-scan.ts";

let root: string;
beforeEach(() => {
	root = mkdtempSync(join(tmpdir(), "scan-"));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

const line = (o: unknown) => `${JSON.stringify(o)}\n`;
const header = (id: string) => line({ type: "session", id, cwd: "/p", timestamp: "2026-01-01T00:00:00.000Z" });
const msg = (role: string, text: string, ts: number) => line({ type: "message", timestamp: "2026-01-01T00:00:00.000Z", message: { role, content: text, timestamp: ts } });

function write(name: string, body: string) {
	const dir = join(root, "sessions", "d1");
	mkdirSync(dir, { recursive: true });
	const file = join(dir, name);
	writeFileSync(file, body);
	return file;
}
const scanner = () => new SessionScanner(join(root, "sessions"), join(root, "cache", "scan.json"));

describe("SessionScanner", () => {
	it("summarises a session like PI's own listing", async () => {
		write("a.jsonl", header("a") + msg("user", "hello", 1000) + msg("assistant", "hi", 2000));
		const [s] = await scanner().scan();
		expect(s).toMatchObject({ cwd: "/p", messageCount: 2, firstMessage: "hello" });
		expect(s?.ref).toMatchObject({ runtime: "pi", id: "a" });
		expect(s?.modified).toBe(new Date(2000).toISOString());
	});

	it("re-reads only a file that changed, and keeps the cache across instances", async () => {
		const file = write("a.jsonl", header("a") + msg("user", "one", 1000));
		write("b.jsonl", header("b") + msg("user", "two", 500));
		await scanner().scan();
		appendFileSync(file, msg("assistant", "more", 3000));
		const list = await scanner().scan();
		expect(list.map((x) => x.ref.id)).toEqual(["a", "b"]);
		expect(list[0]?.messageCount).toBe(2);
		expect(list[1]?.messageCount).toBe(1);
	});

	it("ignores non-session files and forgets deleted ones", async () => {
		const gone = write("gone.jsonl", header("gone") + msg("user", "x", 1));
		write("junk.jsonl", "not json\n");
		const sc = scanner();
		expect((await sc.scan()).map((x) => x.ref.id)).toEqual(["gone"]);
		rmSync(gone);
		expect(await sc.scan()).toEqual([]);
	});

	it("skips files outside the window unless kept, without forgetting them", async () => {
		const old = write("old.jsonl", header("old") + msg("user", "x", 1));
		const kept = write("kept.jsonl", header("kept") + msg("user", "y", 1));
		write("new.jsonl", header("new") + msg("user", "z", Date.now()));
		const past = new Date(Date.now() - 10 * 86_400_000);
		utimesSync(old, past, past);
		utimesSync(kept, past, past);
		const sc = scanner();
		const since = Date.now() - 86_400_000;
		expect((await sc.scan({ since, keep: new Set([kept]) })).map((x) => x.ref.id).sort()).toEqual(["kept", "new"]);
		expect((await sc.scan()).map((x) => x.ref.id).sort()).toEqual(["kept", "new", "old"]);
	});

	it("parses only the sessions of the asked-for folder, and finds a file by id", async () => {
		const other = line({ type: "session", id: "o", cwd: "/other", timestamp: "2026-01-01T00:00:00.000Z" });
		write("2026_a.jsonl", header("a") + msg("user", "x", 1));
		const o = write("2026_o.jsonl", other + msg("user", "y", 1));
		const sc = scanner();
		expect((await sc.scan({ match: (cwd) => cwd === "/p" })).map((x) => x.ref.id)).toEqual(["a"]);
		expect((await sc.scan({ match: (cwd) => cwd === "/p", keep: new Set([o]) })).map((x) => x.ref.id).sort()).toEqual(["a", "o"]);
		expect((await sc.scan({ match: (cwd) => cwd === "/other" })).map((x) => x.ref.id)).toEqual(["o"]);
		expect(await sc.findPath("o")).toBe(o);
		expect(await sc.findPath("nope")).toBeUndefined();
	});
});
