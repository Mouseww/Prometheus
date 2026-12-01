import { beforeEach, describe, expect, it, vi } from "vitest";

// What the page believes about its pointer; the matchMedia stub reads it on every call.
let coarse = true;
const vibrate = vi.fn<(pattern: number | number[]) => boolean>(() => true);
const hostHaptic = vi.fn<(kind: string) => void>();

vi.stubGlobal("window", globalThis);
vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
vi.stubGlobal("navigator", { language: "en-US", vibrate });
vi.stubGlobal("matchMedia", (query: string) => ({
	matches: query === "(pointer: coarse)" ? coarse : false,
	addEventListener: () => undefined,
	removeEventListener: () => undefined,
	addListener: () => undefined,
	removeListener: () => undefined,
}));
vi.stubGlobal("document", { querySelector: () => ({}), documentElement: { classList: { add: () => undefined, remove: () => undefined, toggle: () => undefined }, style: { setProperty: () => undefined }, dataset: {} }, addEventListener: () => undefined, visibilityState: "visible" });
// Both modules read browser globals while loading, so they are imported after the stubs exist.
const { haptic } = await import("../src/lib/haptics.ts");
const { setPrefs } = await import("../src/lib/prefs.ts");

const host = globalThis as { PrometheusHost?: { haptic?: (kind: string) => void } };

beforeEach(() => {
	vibrate.mockClear();
	hostHaptic.mockClear();
	delete host.PrometheusHost;
	coarse = true;
	setPrefs({ motion: true });
});

describe("haptic", () => {
	it("is silent when motion is off", () => {
		host.PrometheusHost = { haptic: hostHaptic };
		setPrefs({ motion: false });
		haptic("tap");
		expect(hostHaptic).not.toHaveBeenCalled();
		expect(vibrate).not.toHaveBeenCalled();

		delete host.PrometheusHost;
		haptic("confirm");
		expect(vibrate).not.toHaveBeenCalled();
	});

	it("uses the Android bridge when present, without also vibrating", () => {
		host.PrometheusHost = { haptic: hostHaptic };
		haptic("confirm");
		expect(hostHaptic).toHaveBeenCalledTimes(1);
		expect(hostHaptic).toHaveBeenCalledWith("confirm");
		expect(vibrate).not.toHaveBeenCalled();
	});

	it("falls back to navigator.vibrate when the bridge throws", () => {
		host.PrometheusHost = {
			haptic: () => {
				throw new Error("bridge gone");
			},
		};
		haptic("tap");
		expect(vibrate).toHaveBeenCalledWith(8);
	});

	it("vibrates on touch-primary devices without the bridge", () => {
		haptic("tap");
		expect(vibrate).toHaveBeenLastCalledWith(8);
		haptic("confirm");
		expect(vibrate).toHaveBeenLastCalledWith(14);
		haptic("nudge");
		expect(vibrate).toHaveBeenLastCalledWith([8, 36, 10]);
		expect(vibrate).toHaveBeenCalledTimes(3);
	});

	it("defaults to a tap", () => {
		haptic();
		expect(vibrate).toHaveBeenCalledWith(8);
	});

	it("stays silent on mouse-driven desktops", () => {
		coarse = false;
		haptic("tap");
		haptic("confirm");
		haptic("nudge");
		expect(vibrate).not.toHaveBeenCalled();
	});
});
