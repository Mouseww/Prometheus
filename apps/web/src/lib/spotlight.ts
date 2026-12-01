/**
 * Cursor spotlight: elements with the `spotlight` class get a soft glow under the pointer (see styles.css).
 * One delegated listener writes the pointer position into --spot-x / --spot-y; no per-component state.
 */
export function installSpotlight(): void {
	if (window.matchMedia("(pointer: coarse)").matches) return;
	let frame = 0;
	let last: PointerEvent | null = null;
	const apply = () => {
		frame = 0;
		const e = last;
		if (!e || !(e.target instanceof Element)) return;
		const el = e.target.closest<HTMLElement>(".spotlight");
		if (!el) return;
		const r = el.getBoundingClientRect();
		el.style.setProperty("--spot-x", `${e.clientX - r.left}px`);
		el.style.setProperty("--spot-y", `${e.clientY - r.top}px`);
	};
	document.addEventListener(
		"pointermove",
		(e) => {
			last = e;
			if (!frame) frame = requestAnimationFrame(apply);
		},
		{ passive: true },
	);
}
