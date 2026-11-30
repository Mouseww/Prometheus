import { describe, expect, it } from "vitest";
import { isNewer, isPrerelease } from "../src/lib/version.ts";

describe("isNewer", () => {
	it("compares numerically, not as text", () => {
		expect(isNewer("0.4.10", "0.4.9")).toBe(true);
		expect(isNewer("0.5.0", "0.4.99")).toBe(true);
		expect(isNewer("1.0.0", "0.9.9")).toBe(true);
	});

	it("is false for equal and older versions", () => {
		expect(isNewer("0.4.5", "0.4.5")).toBe(false);
		expect(isNewer("0.4.4", "0.4.5")).toBe(false);
	});

	it("accepts a v prefix and uneven lengths", () => {
		expect(isNewer("v0.4.5", "0.4.4")).toBe(true);
		expect(isNewer("0.5", "0.4.9")).toBe(true);
		expect(isNewer("0.4", "0.4.0")).toBe(false);
	});
});

describe("pre-releases", () => {
	it("a release is newer than its own previews, and previews are newer than the last release", () => {
		expect(isNewer("0.34.0", "0.34.0-preview.3")).toBe(true);
		expect(isNewer("0.34.0-preview.1", "0.34.0")).toBe(false);
		expect(isNewer("0.34.0-preview.1", "0.33.2")).toBe(true);
		expect(isNewer("0.33.2", "0.34.0-preview.1")).toBe(false);
	});

	it("orders preview numbers numerically", () => {
		expect(isNewer("0.34.0-preview.10", "0.34.0-preview.9")).toBe(true);
		expect(isNewer("0.34.0-preview.2", "0.34.0-preview.10")).toBe(false);
		expect(isNewer("0.34.0-preview.2", "0.34.0-preview.2")).toBe(false);
	});

	it("detects previews", () => {
		expect(isPrerelease("v0.34.0-preview.1")).toBe(true);
		expect(isPrerelease("0.34.0")).toBe(false);
	});
});
