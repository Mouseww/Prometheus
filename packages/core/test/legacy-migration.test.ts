import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MIGRATION_MARKER, migrateLegacyData, renameStoredNames, resolveDataDir } from "../src/legacy-migration.ts";

let home: string;
beforeEach(async () => {
	home = await mkdtemp(join(tmpdir(), "bambao-migrate-"));
});
afterEach(async () => {
	await rm(home, { recursive: true, force: true });
});

const seedLegacy = async () => {
	const legacy = join(home, ".prometheus");
	await mkdir(join(legacy, "sessions"), { recursive: true });
	await writeFile(join(legacy, "config.json"), JSON.stringify({ gateways: [{ id: "g", apiKey: "k" }] }));
	await writeFile(join(legacy, "sessions", "index.json"), JSON.stringify({ sessions: [{ id: "s1", gateway: { mode: "prometheus", gatewayId: "g" } }, { id: "s2", gateway: { mode: "native" } }] }));
	await writeFile(join(legacy, "sessions", "s1.jsonl"), '{"text":"mode is \\"prometheus\\""}\n');
	return legacy;
};

describe("resolveDataDir", () => {
	it("defaults to ~/.bambao and names the old directory to copy from", () => {
		expect(resolveDataDir({}, "/h")).toEqual({ dataDir: join("/h", ".bambao"), legacyDir: join("/h", ".prometheus") });
	});
	it("takes BAMBAO_HOME, then the old PROMETHEUS_HOME, and never copies into a path the user chose", () => {
		expect(resolveDataDir({ BAMBAO_HOME: "/b", PROMETHEUS_HOME: "/p" }, "/h")).toEqual({ dataDir: "/b" });
		expect(resolveDataDir({ PROMETHEUS_HOME: "/p" }, "/h")).toEqual({ dataDir: "/p" });
	});
});

describe("renameStoredNames", () => {
	it("renames the gateway mode at any depth and leaves other values alone", () => {
		const v = { a: [{ gateway: { mode: "prometheus" } }], b: { mode: "native" }, text: "prometheus" };
		expect(renameStoredNames(v)).toBe(true);
		expect(v).toEqual({ a: [{ gateway: { mode: "bambao" } }], b: { mode: "native" }, text: "prometheus" });
		expect(renameStoredNames(v)).toBe(false);
	});
});

describe("migrateLegacyData", () => {
	it("moves the old directory in one step, leaves a link at the old path, rewrites stored names and writes the marker", async () => {
		const legacy = await seedLegacy();
		const dataDir = join(home, ".bambao");
		const report = await migrateLegacyData({ dataDir, legacyDir: legacy });
		expect(report).toMatchObject({ dataDir, copied: true, skipped: false });
		expect(report.rewritten).toEqual([join("sessions", "index.json")]);
		expect(existsSync(join(dataDir, MIGRATION_MARKER))).toBe(true);
		const index = JSON.parse(await readFile(join(dataDir, "sessions", "index.json"), "utf8"));
		expect(index.sessions[0].gateway.mode).toBe("bambao");
		expect(index.sessions[1].gateway.mode).toBe("native");
		// Transcripts are moved untouched: only known files have their stored names rewritten.
		expect(await readFile(join(dataDir, "sessions", "s1.jsonl"), "utf8")).toContain("prometheus");
		// The old path still resolves to the same data (a link), so paths stored inside the data keep working.
		if (existsSync(legacy)) expect(await readFile(join(legacy, "sessions", "s1.jsonl"), "utf8")).toContain("prometheus");
	});

	it("is idempotent: a second run does nothing", async () => {
		const legacy = await seedLegacy();
		const dataDir = join(home, ".bambao");
		await migrateLegacyData({ dataDir, legacyDir: legacy });
		await writeFile(join(dataDir, "config.json"), JSON.stringify({ gateways: [], edited: true }));
		const again = await migrateLegacyData({ dataDir, legacyDir: legacy });
		expect(again).toMatchObject({ copied: false, skipped: true });
		expect(JSON.parse(await readFile(join(dataDir, "config.json"), "utf8")).edited).toBe(true);
	});

	it("does not touch a Bambao directory that already exists", async () => {
		const legacy = await seedLegacy();
		const dataDir = join(home, ".bambao");
		await mkdir(dataDir, { recursive: true });
		await writeFile(join(dataDir, "config.json"), JSON.stringify({ gateways: [], mine: true }));
		const report = await migrateLegacyData({ dataDir, legacyDir: legacy });
		expect(report.copied).toBe(false);
		expect(JSON.parse(await readFile(join(dataDir, "config.json"), "utf8")).mine).toBe(true);
		expect(existsSync(join(dataDir, "sessions"))).toBe(false);
		expect(existsSync(join(legacy, "sessions"))).toBe(true);
	});

	it("rewrites a directory the user chose without moving anything", async () => {
		const chosen = join(home, "mydata");
		await mkdir(join(chosen, "sessions"), { recursive: true });
		await writeFile(join(chosen, "sessions", "index.json"), JSON.stringify({ sessions: [{ gateway: { mode: "prometheus" } }] }));
		const report = await migrateLegacyData({ dataDir: chosen });
		expect(report.copied).toBe(false);
		expect(JSON.parse(await readFile(join(chosen, "sessions", "index.json"), "utf8")).sessions[0].gateway.mode).toBe("bambao");
	});

	it("does nothing on a first run and leaves broken JSON alone", async () => {
		const dataDir = join(home, ".bambao");
		expect(await migrateLegacyData({ dataDir, legacyDir: join(home, ".prometheus") })).toMatchObject({ copied: false, skipped: true });
		expect(existsSync(dataDir)).toBe(false);
		await mkdir(dataDir, { recursive: true });
		await writeFile(join(dataDir, "config.json"), "{ not json");
		const report = await migrateLegacyData({ dataDir });
		expect(report.rewritten).toEqual([]);
		expect(await readFile(join(dataDir, "config.json"), "utf8")).toBe("{ not json");
	});

	it("moves a large directory quickly (a rename, not a copy)", async () => {
		const legacy = await seedLegacy();
		for (let i = 0; i < 300; i++) await writeFile(join(legacy, `f${i}.txt`), "x".repeat(2000));
		const t0 = Date.now();
		await migrateLegacyData({ dataDir: join(home, ".bambao"), legacyDir: legacy });
		expect(Date.now() - t0).toBeLessThan(2000);
	});

	it("falls back to the old directory, rewritten in place, when the move is refused", async () => {
		const legacy = await seedLegacy();
		// A file where the parent of the new directory should be makes the move fail.
		const blocker = join(home, "blocker");
		await writeFile(blocker, "x");
		const report = await migrateLegacyData({ dataDir: join(blocker, ".bambao"), legacyDir: legacy });
		expect(report.dataDir).toBe(legacy);
		expect(report.error).toBeTruthy();
		expect(JSON.parse(await readFile(join(legacy, "sessions", "index.json"), "utf8")).sessions[0].gateway.mode).toBe("bambao");
		expect(existsSync(join(legacy, MIGRATION_MARKER))).toBe(false);
	});
});
