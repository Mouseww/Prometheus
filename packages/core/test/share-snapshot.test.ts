import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { collectFiles, isSecretPath, packBundle, safeJoin, saveSnapshotFile, SNAPSHOT_VERSION, snapshotSlug, unpackBundle, writeFiles } from "../src/share/snapshot.ts";

const bundle = (over = {}) => ({ v: SNAPSHOT_VERSION as 1, name: "demo", createdAt: 1, messages: [{ role: "user", content: "hi" } as never], files: [], ...over });

describe("snapshot bundle", () => {
	it("round-trips through pack and unpack", () => {
		const out = unpackBundle(packBundle(bundle({ files: [{ path: "a/b.txt", data: Buffer.from("x").toString("base64") }] })));
		expect(out.name).toBe("demo");
		expect(out.messages).toHaveLength(1);
		expect(out.files[0]?.path).toBe("a/b.txt");
	});

	it("rejects garbage, a newer format and a file entry without data", () => {
		expect(() => unpackBundle("not base64 gzip")).toThrow();
		expect(() => unpackBundle(packBundle(bundle({ v: 2 as never })))).toThrow();
		expect(() => unpackBundle(packBundle(bundle({ files: [{ path: "a" }] as never })))).toThrow();
		expect(() => unpackBundle(gzipSync(Buffer.from("[]")).toString("base64"))).toThrow();
	});
});

describe("safeJoin", () => {
	const root = join(tmpdir(), "psnap-root");
	it("keeps paths inside the root", () => {
		expect(safeJoin(root, "a/b.txt").startsWith(root)).toBe(true);
	});
	it("refuses traversal, absolute and drive paths", () => {
		for (const bad of ["../x", "a/../../x", "/etc/passwd", "C:\\x", "C:x", "", "a\u0000b"]) expect(() => safeJoin(root, bad), bad).toThrow();
	});
});

describe("isSecretPath", () => {
	it("flags credentials and leaves ordinary files", () => {
		for (const p of [".env", ".env.local", "app/.env.production", "id_rsa", "keys/server.pem", ".ssh/config", "cfg/credentials.json", ".npmrc"]) expect(isSecretPath(p), p).toBe(true);
		for (const p of ["src/index.ts", "README.md", "environment.ts", "keyboard.ts"]) expect(isSecretPath(p), p).toBe(false);
	});
});

describe("collectFiles and writeFiles", () => {
	it("packs a plain folder without credentials or build output, and unpacks without overwriting", async () => {
		const src = mkdtempSync(join(tmpdir(), "psnap-src-"));
		mkdirSync(join(src, "node_modules/x"), { recursive: true });
		mkdirSync(join(src, "src"));
		writeFileSync(join(src, "src/a.ts"), "export {}");
		writeFileSync(join(src, ".env"), "SECRET=1");
		writeFileSync(join(src, "node_modules/x/i.js"), "x");
		const { files, skipped } = await collectFiles(src);
		expect(files.map((f) => f.path)).toEqual(["src/a.ts"]);
		expect(skipped).toEqual([{ path: ".env", reason: "secret" }]);

		const dest = mkdtempSync(join(tmpdir(), "psnap-dest-"));
		mkdirSync(join(dest, "src"));
		writeFileSync(join(dest, "src/a.ts"), "mine");
		expect(await writeFiles(dest, files)).toBe(0);
		expect(readFileSync(join(dest, "src/a.ts"), "utf8")).toBe("mine");
		const empty = mkdtempSync(join(tmpdir(), "psnap-empty-"));
		expect(await writeFiles(empty, files)).toBe(1);
		expect(readFileSync(join(empty, "src/a.ts"), "utf8")).toBe("export {}");
	});

	it("writes nothing when any path escapes the folder", async () => {
		const dest = mkdtempSync(join(tmpdir(), "psnap-bad-"));
		await expect(writeFiles(dest, [{ path: "ok.txt", data: "eA==" }, { path: "../evil.txt", data: "eA==" }])).rejects.toThrow();
		expect(() => readFileSync(join(dest, "ok.txt"))).toThrow();
	});
});

describe("snapshotSlug", () => {
	it("makes a folder-safe name and keeps non-latin letters", () => {
		expect(snapshotSlug("a/b: c")).toBe("a-b-c");
		expect(snapshotSlug("修复登录")).toBe("修复登录");
		expect(snapshotSlug(undefined)).toBe("snapshot");
		expect(snapshotSlug("///")).toBe("snapshot");
	});
});

describe("saveSnapshotFile", () => {
	it("never replaces an existing file", async () => {
		const dir = mkdtempSync(join(tmpdir(), "psnap-save-"));
		const first = await saveSnapshotFile(dir, "chat", "one");
		const second = await saveSnapshotFile(dir, "chat", "two");
		expect(first.endsWith("chat.psnap")).toBe(true);
		expect(second.endsWith("chat-2.psnap")).toBe(true);
		expect(readFileSync(first, "utf8")).toBe("one");
	});
});
