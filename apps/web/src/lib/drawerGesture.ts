/**
 * Pure decision helpers for the phone sidebar drawer's swipe gestures (see `MobileDrawer` in App.tsx).
 * Kept free of React so the thresholds can be unit tested; only `hasHorizontalScroller` reads the DOM.
 */

/** A swipe-to-open must start at least this far from the left edge: Android's system back gesture owns roughly 0..16 px. */
export const EDGE_START_MIN = 18;
/** ...and at most this far, so the drawer is still easy to grab from the left side. */
export const EDGE_START_MAX = 48;
/** Finger travel (px) before the gesture commits to horizontal or vertical. */
export const LOCK_DISTANCE = 10;
/** A flick faster than this (px/ms) decides the outcome regardless of distance. */
export const VELOCITY_THRESHOLD = 0.45;
/** Dragging past this share of the drawer width opens it. */
export const OPEN_RATIO = 0.35;
/** Dragging past this share of the drawer width closes it. */
export const CLOSE_RATIO = 0.3;

/** Horizontal wins only when clearly more horizontal than vertical, so diagonal scrolling stays a scroll. */
export function decideAxis(dx: number, dy: number): "horizontal" | "vertical" | null {
	if (Math.hypot(dx, dy) < LOCK_DISTANCE) return null;
	return Math.abs(dx) > Math.abs(dy) * 1.25 ? "horizontal" : "vertical";
}

/** `offsetPx` is how far the drawer was dragged out; velocity is positive towards the right. */
export function shouldOpenAfterDrag(offsetPx: number, width: number, velocityPxPerMs: number): boolean {
	return velocityPxPerMs >= VELOCITY_THRESHOLD || (velocityPxPerMs > -VELOCITY_THRESHOLD && offsetPx >= width * OPEN_RATIO);
}

/** `dragDeltaPx` is negative when dragging left (closing); velocity is positive towards the right. */
export function shouldCloseAfterDrag(dragDeltaPx: number, width: number, velocityPxPerMs: number): boolean {
	return velocityPxPerMs <= -VELOCITY_THRESHOLD || (velocityPxPerMs < VELOCITY_THRESHOLD && -dragDeltaPx >= width * CLOSE_RATIO);
}

/** Places where a horizontal swipe belongs to someone else: dialogs, text fields, and explicit opt-outs. */
const BLOCKING = '[aria-modal="true"], input, textarea, select, [contenteditable="true"], [data-no-drawer-swipe]';

/** True when a swipe starting on `el` should not drive the drawer: inside a modal/field, or on a horizontally scrollable ancestor. */
export function hasHorizontalScroller(el: EventTarget | null): boolean {
	const start = el instanceof Element ? el : null;
	if (!start) return false;
	if (start.closest(BLOCKING)) return true;
	for (let node: Element | null = start; node && node !== document.body; node = node.parentElement) {
		if (node.scrollWidth <= node.clientWidth + 2) continue;
		const overflowX = getComputedStyle(node).overflowX;
		if (overflowX === "auto" || overflowX === "scroll") return true;
	}
	return false;
}
