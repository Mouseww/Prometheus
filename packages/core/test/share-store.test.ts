import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ShareStore } from "../src/share/store.ts";
import { decodeCredential, encodeCredential, formatToken, parseToken } from "../src/share/token.ts";

const ws = { kind: "workspace" as const, workspaceId: "abc123" };

describe("share tokens and credentials", () => {
	it("round-trips a credential and rejects tampered or foreign input", () => {
		const token = formatToken("0123456789abcdef", "A".repeat(43));
		const text = encodeCredential({ url: "https://x.trycloudflare.com", token });
		expect(decodeCredential(`  ${text}\n`)).toEqual({ url: "https://x.trycloudflare.com", token });
		expect(decodeCredential("prometheus-share:!!!")).toBeUndefined();
		expect(decodeCredential(encodeCredential({ url: "file:///etc/passwd", token }))).toBeUndefined();
		expect(decodeCredential(encodeCredential({ url: "https://x", token: "pshare.short.x" }))).toBeUndefined();
		expect(decodeCredential("something else")).toBeUndefined();
	});

	it("decodes what the web client writes (apps/web/test/share.test.ts holds the same string)", () => {
		const fromWeb =
			"prometheus-share:eyJ2IjoxLCJ1cmwiOiJodHRwczovL-a1i-ivlS5leGFtcGxlLmNvbSIsInQiOiJwc2hhcmUuMDEyMzQ1Njc4OWFiY2RlZi5BQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBIn0";
		expect(decodeCredential(fromWeb)).toEqual({ url: "https://测试.example.com", token: `pshare.0123456789abcdef.${"A".repeat(43)}` });
	});

	it("parses only well-formed tokens", () => {
		expect(parseToken(formatToken("0123456789abcdef", "A".repeat(43)))).toEqual({ grantId: "0123456789abcdef", secret: "A".repeat(43) });
		for (const bad of ["", "pshare.", "pshare.0123456789abcdef", `pshare.0123456789abcdef.${"A".repeat(43)}.x`, `pshare.XYZ.${"A".repeat(43)}`, `other.0123456789abcdef.${"A".repeat(43)}`]) {
			expect(parseToken(bad), bad).toBeUndefined();
		}
	});
});

describe("ShareStore", () => {
	let dir: string;
	let now: number;
	let store: ShareStore;

	beforeEach(async () => {
		dir = await mkdtemp(join(tmpdir(), "shares-"));
		now = 1_000_000;
		store = new ShareStore(join(dir, "shares.json"), () => now);
	});

	afterEach(async () => {
		await store.flush();
		await rm(dir, { recursive: true, force: true });
	});

	it("creates a grant whose token verifies, and stores only the hash", async () => {
		const { grant, token } = store.create({ label: " 小王 ", scope: ws, level: "chat", maxMode: "default" });
		expect(grant).toMatchObject({ label: "小王", level: "chat", status: "active", createdAt: now });
		expect(grant).not.toHaveProperty("secretHash");
		expect(store.verify(token)?.id).toBe(grant.id);
		await store.flush();
		const file = await readFile(join(dir, "shares.json"), "utf8");
		expect(file).not.toContain(parseToken(token)!.secret);
	});

	it("rejects a wrong secret, a paused, an expired and a revoked grant", () => {
		const { grant, token } = store.create({ label: "a", scope: ws, level: "view", maxMode: "default", expiresAt: now + 1000 });
		const wrong = formatToken(grant.id, "B".repeat(43));
		expect(store.verify(wrong)).toBeUndefined();
		store.update({ id: grant.id, status: "paused" });
		expect(store.verify(token)).toBeUndefined();
		store.update({ id: grant.id, status: "active" });
		expect(store.verify(token)).toBeDefined();
		now += 1000;
		expect(store.verify(token)).toBeUndefined();
		store.update({ id: grant.id, expiresAt: null });
		expect(store.verify(token)).toBeDefined();
		store.revoke(grant.id);
		expect(store.verify(token)).toBeUndefined();
		expect(() => store.update({ id: grant.id, status: "active" })).toThrow(expect.objectContaining({ code: "shareRevoked" }));
	});

	it("validates input", () => {
		expect(() => store.create({ label: "", scope: ws, level: "view", maxMode: "default" })).toThrow(expect.objectContaining({ code: "shareInvalid" }));
		expect(() => store.create({ label: "a", scope: ws, level: "admin" as never, maxMode: "default" })).toThrow(expect.objectContaining({ code: "shareInvalid" }));
		expect(() => store.create({ label: "a", scope: ws, level: "view", maxMode: "auto" as never })).toThrow(expect.objectContaining({ code: "shareInvalid" }));
		expect(() => store.create({ label: "a", scope: { kind: "x" } as never, level: "view", maxMode: "default" })).toThrow(expect.objectContaining({ code: "shareInvalid" }));
		expect(() => store.create({ label: "a", scope: ws, level: "view", maxMode: "default", expiresAt: now - 1 })).toThrow(expect.objectContaining({ code: "shareInvalid" }));
		expect(() => store.update({ id: "nope" })).toThrow(expect.objectContaining({ code: "shareNotFound" }));
	});

	it("tells listeners about owner changes and survives a reload", async () => {
		const seen: string[] = [];
		store.onChange((g) => seen.push(`${g.id}:${g.level}:${g.status}`));
		const { grant, token } = store.create({ label: "a", scope: ws, level: "operate", maxMode: "acceptEdits" });
		store.update({ id: grant.id, level: "view" });
		store.revoke(grant.id);
		expect(seen).toEqual([`${grant.id}:operate:active`, `${grant.id}:view:active`, `${grant.id}:view:revoked`]);
		await store.flush();
		const again = new ShareStore(join(dir, "shares.json"), () => now);
		await again.load();
		expect(again.list()).toMatchObject([{ id: grant.id, level: "view", status: "revoked" }]);
		expect(again.verify(token)).toBeUndefined();
	});
});
