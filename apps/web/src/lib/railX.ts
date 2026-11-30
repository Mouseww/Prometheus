// A horizontal strip of tabs or chips that scrolls without showing a scrollbar (pair with the `rail-x` class).
// Trackpads scroll it sideways on their own; a mouse wheel only scrolls vertically, so while the strip overflows
// sideways the wheel is turned into a sideways scroll. The item marked `data-active` is kept in view.
import { type RefObject, useEffect } from "react";

/** Whether the strip is laid out sideways and longer than it is wide (a strip that turns into a column never is). */
export function overflowsX(el: Pick<HTMLElement, "scrollWidth" | "clientWidth">): boolean {
	return el.scrollWidth > el.clientWidth + 1;
}

/** How far a wheel event should move the strip sideways, or 0 to leave the event alone. */
export function wheelToX(e: Pick<WheelEvent, "deltaX" | "deltaY" | "ctrlKey">): number {
	if (e.ctrlKey) return 0; // pinch zoom
	if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return 0; // already sideways (trackpad, shift+wheel)
	return e.deltaY;
}

export function useRailX(ref: RefObject<HTMLElement | null>, active?: unknown): void {
	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		const onWheel = (e: WheelEvent) => {
			const dx = wheelToX(e);
			if (dx === 0 || !overflowsX(el)) return;
			el.scrollLeft += dx;
			e.preventDefault();
		};
		el.addEventListener("wheel", onWheel, { passive: false });
		return () => el.removeEventListener("wheel", onWheel);
	}, [ref]);

	useEffect(() => {
		const el = ref.current;
		if (!el || !overflowsX(el)) return;
		el.querySelector<HTMLElement>("[data-active='true']")?.scrollIntoView({ block: "nearest", inline: "nearest" });
	}, [ref, active]);
}
