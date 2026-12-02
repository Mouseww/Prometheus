import { describe, expect, it } from "vitest";
import { DEFAULT_ORDER, isDefaultOrder, moveSection, resolveOrder } from "../src/lib/panelOrder.ts";

describe("resolveOrder", () => {
	it("falls back to the default order when nothing is saved", () => {
		expect(resolveOrder([])).toEqual([...DEFAULT_ORDER]);
	});
	it("keeps a saved order", () => {
		const saved = ["context", "progress", "outputs", "environment", "connectors"];
		expect(resolveOrder(saved)).toEqual(saved);
	});
	it("drops unknown and repeated ids", () => {
		expect(resolveOrder(["context", "bogus", "context", "progress", "outputs", "environment", "connectors"])).toEqual(["context", "progress", "outputs", "environment", "connectors"]);
	});
	it("puts a section missing from the saved order back before its default successor", () => {
		expect(resolveOrder(["connectors", "context", "progress", "environment"])).toEqual(["connectors", "outputs", "context", "progress", "environment"]);
	});
});

describe("moveSection", () => {
	it("moves before and after a target", () => {
		expect(moveSection(DEFAULT_ORDER, "context", "progress", false)).toEqual(["context", "progress", "outputs", "environment", "connectors"]);
		expect(moveSection(DEFAULT_ORDER, "progress", "connectors", true)).toEqual(["outputs", "context", "environment", "connectors", "progress"]);
	});
	it("leaves the order alone when dropped on itself", () => {
		expect(moveSection(DEFAULT_ORDER, "outputs", "outputs", true)).toEqual([...DEFAULT_ORDER]);
	});
	it("tells the default order apart", () => {
		expect(isDefaultOrder(DEFAULT_ORDER)).toBe(true);
		expect(isDefaultOrder(moveSection(DEFAULT_ORDER, "context", "progress", false))).toBe(false);
	});
});
