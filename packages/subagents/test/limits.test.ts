import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_LIMITS, LimitsStore, normalizeLimits } from "../src/limits.ts";

let dir: string;
beforeEach(async () => {
	dir = await mkdtemp(join(tmpdir(), "subagents-limits-"));
});
afterEach(async () => {
	await rm(dir, { recursive: true, force: true });
});

const settings = async () => JSON.parse(await readFile(join(dir, "settings.json"), "utf8"));

describe("subagent limits", () => {
	it("defaults when nothing is configured, and survives a broken settings file", async () => {
		expect(await LimitsStore.at(dir).read()).toEqual(DEFAULT_LIMITS);
		await writeFile(join(dir, "settings.json"), "{not json");
		expect(await LimitsStore.at(dir).read()).toEqual(DEFAULT_LIMITS);
	});

	it("clamps hand-edited values so a bad number cannot wedge the runtime", () => {
		expect(normalizeLimits({ maxParallel: 0, maxBatch: 0, maxActive: 0 })).toMatchObject({ maxParallel: 1, maxBatch: 1, maxActive: 1 });
		expect(normalizeLimits({ maxParallel: 99, maxBatch: 99, maxActive: 99 })).toMatchObject({ maxParallel: 8, maxBatch: 16, maxActive: 24 });
		expect(normalizeLimits({ maxParallel: "3.6", maxActive: 2 })).toMatchObject({ maxParallel: 4, maxActive: 4 });
	});

	it("keeps a queue possible: batch and active are never below the parallel cap", () => {
		const l = normalizeLimits({ maxParallel: 4, maxBatch: 1, maxActive: 2 });
		expect(l.maxActive).toBe(4);
		expect(l.maxBatch).toBe(4);
	});

	it("writes only subagents.limits and leaves the rest of settings.json alone", async () => {
		await writeFile(join(dir, "settings.json"), JSON.stringify({ theme: "x", subagents: { agentOverrides: { scout: { model: "gw/fast" } } } }));
		const store = LimitsStore.at(dir);
		expect(await store.write({ maxParallel: 3 })).toMatchObject({ maxParallel: 3, maxBatch: DEFAULT_LIMITS.maxBatch });
		const s = await settings();
		expect(s.theme).toBe("x");
		expect(s.subagents.agentOverrides).toEqual({ scout: { model: "gw/fast" } });
		expect(s.subagents.limits).toMatchObject({ maxParallel: 3 });
		expect(await store.read()).toMatchObject({ maxParallel: 3 });
	});
});
