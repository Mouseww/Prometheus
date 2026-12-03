import { appendFile, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { collectUsage, UsageIndex } from "../src/usage.ts";

const usage = (input: number, output: number, cost: number) => ({ input, output, cacheRead: 5, cacheWrite: 0, totalTokens: input + output, cost: { total: cost } });
const reply = (timestamp: string, model: string, u: ReturnType<typeof usage> | (ReturnType<typeof usage> & { reasoning: number })) =>
	JSON.stringify({ type: "message", timestamp, message: { role: "assistant", provider: "p", model, usage: u, content: [] } });

describe("collectUsage", () => {
	it("aggregates assistant usage by model and day, ignoring other lines", async () => {
		const dir = await mkdtemp(join(tmpdir(), "usage-"));
		const file = join(dir, "s.jsonl");
		await writeFile(
			file,
			[
				JSON.stringify({ type: "session", id: "s" }),
				JSON.stringify({ type: "message", timestamp: "2026-10-14T10:00:00", message: { role: "user", content: "usage" } }),
				reply("2026-10-14T10:00:01", "a", usage(100, 10, 0.5)),
				reply("2026-10-14T11:00:00", "a", usage(50, 5, 0.25)),
				reply("2026-10-15T09:00:00", "b", usage(1, 2, 0)),
				"not json \"usage\"",
			].join("\n"),
		);

		const stats = await collectUsage([file, join(dir, "missing.jsonl")], 0, new Date("2026-10-15T12:00:00"));
		expect(stats.sessions).toBe(1);
		expect(stats.totals).toMatchObject({ input: 151, output: 17, cacheRead: 15, cost: 0.75, requests: 3 });
		expect(stats.byModel.map((m) => m.model)).toEqual(["a", "b"]);
		expect(stats.byDay.map((d) => [d.date, d.requests])).toEqual([["2026-10-14", 2], ["2026-10-15", 1]]);
	});

	it("limits to the requested number of days", async () => {
		const dir = await mkdtemp(join(tmpdir(), "usage-"));
		const file = join(dir, "s.jsonl");
		await writeFile(file, [reply("2026-10-10T10:00:00", "a", usage(100, 0, 1)), reply("2026-10-15T10:00:00", "a", usage(7, 0, 0))].join("\n"));

		const stats = await collectUsage([file], 1, new Date("2026-10-15T12:00:00"));
		expect(stats.totals.input).toBe(7);
		expect(stats.byDay).toHaveLength(1);
	});

	it("reads only what was appended, and again from the start when a file was rewritten", async () => {
		const dir = await mkdtemp(join(tmpdir(), "usage-"));
		const file = join(dir, "s.jsonl");
		const cache = join(dir, "cache", "u.json");
		const now = new Date("2026-10-15T12:00:00");
		await writeFile(file, reply("2026-10-15T10:00:00", "a", usage(1, 0, 0)) + "\n");
		const index = new UsageIndex(cache);
		expect((await index.collect([file], 0, now)).totals.input).toBe(1);

		// A half-written line is not counted, and is counted once it is complete.
		const second = reply("2026-10-15T10:01:00", "a", usage(10, 0, 0));
		await appendFile(file, second.slice(0, 40));
		expect((await index.collect([file], 0, now)).totals.input).toBe(1);
		await appendFile(file, second.slice(40) + "\n");
		expect((await index.collect([file], 0, now)).totals).toMatchObject({ input: 11, requests: 2 });

		// A new process starts from the saved cache and still sees the same, plus later appends.
		await new Promise((r) => setTimeout(r, 50));
		await appendFile(file, reply("2026-10-15T10:02:00", "a", usage(100, 0, 0)) + "\n");
		expect((await new UsageIndex(cache).collect([file], 0, now)).totals).toMatchObject({ input: 111, requests: 3 });

		// Rewritten (shorter or different) content is read from the start, not mixed with the old entries.
		await writeFile(file, reply("2026-10-15T10:00:00", "b", usage(5, 0, 0)) + "\n" + reply("2026-10-15T10:01:00", "b", usage(5, 0, 0)) + "\n" + reply("2026-10-15T10:02:00", "b", usage(5, 0, 0)) + "\n");
		const after = await index.collect([file], 0, now);
		expect(after.totals).toMatchObject({ input: 15, requests: 3 });
		expect(after.byModel.map((m) => m.model)).toEqual(["b"]);
	});

	it("sums reasoning tokens apart from output", async () => {
		// Some providers bill thinking outside `output`; dropping it here under-reported the totals they were charged for.
		const dir = await mkdtemp(join(tmpdir(), "usage-"));
		const file = join(dir, "s.jsonl");
		await writeFile(
			file,
			[
				reply("2026-10-15T10:00:00", "a", { ...usage(10, 20, 0), reasoning: 30 }),
				reply("2026-10-15T10:01:00", "a", usage(1, 2, 0)),
			].join("\n"),
		);

		const stats = await collectUsage([file], 0, new Date("2026-10-15T12:00:00"));
		expect(stats.totals.reasoning).toBe(30);
		expect(stats.totals.output).toBe(22);
	});
});
