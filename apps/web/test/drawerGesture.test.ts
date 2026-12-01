import { describe, expect, it } from "vitest";
import { CLOSE_RATIO, LOCK_DISTANCE, OPEN_RATIO, VELOCITY_THRESHOLD, decideAxis, shouldCloseAfterDrag, shouldOpenAfterDrag } from "../src/lib/drawerGesture.ts";

const WIDTH = 300;
const SLOW = VELOCITY_THRESHOLD / 4;
const FAST = VELOCITY_THRESHOLD * 2;

describe("decideAxis", () => {
	it("waits until the finger has travelled far enough", () => {
		expect(decideAxis(0, 0)).toBeNull();
		expect(decideAxis(LOCK_DISTANCE - 1, 0)).toBeNull();
		expect(decideAxis(0, -(LOCK_DISTANCE - 1))).toBeNull();
		expect(decideAxis(LOCK_DISTANCE / 2, LOCK_DISTANCE / 2)).toBeNull();
	});

	it("locks horizontal when clearly more horizontal than vertical", () => {
		expect(decideAxis(LOCK_DISTANCE, 0)).toBe("horizontal");
		expect(decideAxis(-40, 5)).toBe("horizontal");
		expect(decideAxis(30, -10)).toBe("horizontal");
	});

	it("locks vertical for vertical motion", () => {
		expect(decideAxis(0, LOCK_DISTANCE)).toBe("vertical");
		expect(decideAxis(3, -40)).toBe("vertical");
	});

	it("keeps steep or near-diagonal motion a scroll", () => {
		expect(decideAxis(30, 30)).toBe("vertical");
		expect(decideAxis(30, 25)).toBe("vertical");
		expect(decideAxis(-30, 30)).toBe("vertical");
	});
});

describe("shouldOpenAfterDrag", () => {
	it("opens on a fast right flick even at a small offset", () => {
		expect(shouldOpenAfterDrag(5, WIDTH, FAST)).toBe(true);
		expect(shouldOpenAfterDrag(0, WIDTH, VELOCITY_THRESHOLD)).toBe(true);
	});

	it("stays closed on a fast left flick even past the ratio", () => {
		expect(shouldOpenAfterDrag(WIDTH * 0.9, WIDTH, -FAST)).toBe(false);
		expect(shouldOpenAfterDrag(WIDTH * OPEN_RATIO + 1, WIDTH, -VELOCITY_THRESHOLD)).toBe(false);
	});

	it("opens when a slow drag passes the open ratio", () => {
		expect(shouldOpenAfterDrag(WIDTH * OPEN_RATIO, WIDTH, SLOW)).toBe(true);
		expect(shouldOpenAfterDrag(WIDTH * OPEN_RATIO + 1, WIDTH, 0)).toBe(true);
		expect(shouldOpenAfterDrag(WIDTH * OPEN_RATIO + 1, WIDTH, -SLOW)).toBe(true);
	});

	it("stays closed when a slow drag falls short of the open ratio", () => {
		expect(shouldOpenAfterDrag(WIDTH * OPEN_RATIO - 1, WIDTH, SLOW)).toBe(false);
		expect(shouldOpenAfterDrag(0, WIDTH, 0)).toBe(false);
	});
});

describe("shouldCloseAfterDrag", () => {
	it("closes on a fast left flick even at a small negative delta", () => {
		expect(shouldCloseAfterDrag(-5, WIDTH, -FAST)).toBe(true);
		expect(shouldCloseAfterDrag(0, WIDTH, -VELOCITY_THRESHOLD)).toBe(true);
	});

	it("stays open on a fast right flick", () => {
		expect(shouldCloseAfterDrag(-WIDTH * 0.9, WIDTH, FAST)).toBe(false);
		expect(shouldCloseAfterDrag(-WIDTH * CLOSE_RATIO - 1, WIDTH, VELOCITY_THRESHOLD)).toBe(false);
	});

	it("closes when a slow drag left passes the close ratio", () => {
		expect(shouldCloseAfterDrag(-WIDTH * CLOSE_RATIO, WIDTH, -SLOW)).toBe(true);
		expect(shouldCloseAfterDrag(-WIDTH * CLOSE_RATIO - 1, WIDTH, 0)).toBe(true);
		expect(shouldCloseAfterDrag(-WIDTH * CLOSE_RATIO - 1, WIDTH, SLOW)).toBe(true);
	});

	it("stays open when a slow drag is smaller than the close ratio", () => {
		expect(shouldCloseAfterDrag(-WIDTH * CLOSE_RATIO + 1, WIDTH, -SLOW)).toBe(false);
		expect(shouldCloseAfterDrag(0, WIDTH, 0)).toBe(false);
	});
});
