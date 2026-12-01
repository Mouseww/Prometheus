import { describe, expect, it } from "vitest";
import { advanceFreshTracker, createFreshTracker } from "../src/lib/freshMessages.ts";

const sorted = (set: ReadonlySet<number>) => [...set].sort((a, b) => a - b);

describe("fresh message tracking", () => {
	it("treats the history present at mount as not fresh", () => {
		const tracker = createFreshTracker(12);
		expect(tracker.highWater).toBe(12);
		for (let i = 0; i < 12; i++) expect(tracker.fresh.has(i)).toBe(false);
	});

	it("does not mark earlier history fresh when it is loaded in front", () => {
		const tracker = createFreshTracker(12);
		// offset drops while messages.length grows by the same amount, so `total` is unchanged
		expect(advanceFreshTracker(tracker, 12)).toBe(tracker);
		expect(tracker.fresh.size).toBe(0);
	});

	it("marks live arrivals fresh and keeps them fresh", () => {
		let tracker = createFreshTracker(12);
		tracker = advanceFreshTracker(tracker, 13);
		expect(sorted(tracker.fresh)).toEqual([12]);
		tracker = advanceFreshTracker(tracker, 14);
		expect(sorted(tracker.fresh)).toEqual([12, 13]);
		expect(tracker.highWater).toBe(14);
		// later updates with the same total change nothing
		expect(advanceFreshTracker(tracker, 14)).toBe(tracker);
	});

	it("treats full history hydrating after an empty preview as initial content", () => {
		const tracker = advanceFreshTracker(createFreshTracker(0), 10);
		expect(tracker.highWater).toBe(10);
		expect(tracker.fresh.size).toBe(0);
	});

	it("animates the first exchange of a brand-new empty chat", () => {
		let tracker = createFreshTracker(0);
		tracker = advanceFreshTracker(tracker, 1);
		expect(sorted(tracker.fresh)).toEqual([0]);
		tracker = advanceFreshTracker(tracker, 2);
		expect(sorted(tracker.fresh)).toEqual([0, 1]);
		expect(tracker.highWater).toBe(2);
	});

	it("forgets removed indices after a truncation so the replacement animates again", () => {
		let tracker = createFreshTracker(12);
		tracker = advanceFreshTracker(tracker, 14);
		expect(sorted(tracker.fresh)).toEqual([12, 13]);
		tracker = advanceFreshTracker(tracker, 12);
		expect(tracker.highWater).toBe(12);
		expect(tracker.fresh.size).toBe(0);
		tracker = advanceFreshTracker(tracker, 13);
		expect(sorted(tracker.fresh)).toEqual([12]);
	});
});
