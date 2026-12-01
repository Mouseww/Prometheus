import { usePrefs } from "./prefs.ts";

/** How strong a touch should feel: a light press, a completed action, or a playful poke. */
export type HapticKind = "tap" | "confirm" | "nudge";

/** `navigator.vibrate` patterns (ms) for browsers without the Android bridge. */
const PATTERN: Record<HapticKind, number | number[]> = {
	tap: 8,
	confirm: 14,
	nudge: [8, 36, 10],
};

/**
 * A short tactile click for touch interactions. The Android shell plays a system haptic through `PrometheusHost`
 * (no VIBRATE permission needed); elsewhere only touch-primary devices vibrate, so mouse-driven desktops stay silent.
 * Off with the motion preference, and it never throws: haptics are decoration, not behaviour.
 */
export function haptic(kind: HapticKind = "tap"): void {
	if (typeof window === "undefined" || !usePrefs.getState().motion) return;
	if (window.PrometheusHost?.haptic) {
		try {
			window.PrometheusHost.haptic(kind);
			return;
		} catch {
			// A broken bridge falls through to the web API.
		}
	}
	if (typeof window.matchMedia !== "function" || !window.matchMedia("(pointer: coarse)").matches) return;
	if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
	try {
		navigator.vibrate(PATTERN[kind]);
	} catch {
		// Vibration can be refused (no user activation, policy); nothing to recover.
	}
}
