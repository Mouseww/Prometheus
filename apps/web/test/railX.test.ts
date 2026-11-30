import { describe, expect, it } from "vitest";
import { overflowsX, wheelToX } from "../src/lib/railX.ts";

describe("rail strips", () => {
	it("only takes over a vertical mouse wheel", () => {
		expect(wheelToX({ deltaX: 0, deltaY: 100, ctrlKey: false })).toBe(100);
		expect(wheelToX({ deltaX: 0, deltaY: -40, ctrlKey: false })).toBe(-40);
		// trackpad or shift+wheel already scrolls sideways; pinch zoom is not a scroll
		expect(wheelToX({ deltaX: 30, deltaY: 10, ctrlKey: false })).toBe(0);
		expect(wheelToX({ deltaX: 0, deltaY: 100, ctrlKey: true })).toBe(0);
		expect(wheelToX({ deltaX: 0, deltaY: 0, ctrlKey: false })).toBe(0);
	});

	it("leaves a strip alone when it fits or is laid out as a column", () => {
		expect(overflowsX({ scrollWidth: 900, clientWidth: 600 })).toBe(true);
		expect(overflowsX({ scrollWidth: 600, clientWidth: 600 })).toBe(false);
		expect(overflowsX({ scrollWidth: 601, clientWidth: 600 })).toBe(false);
	});
});
