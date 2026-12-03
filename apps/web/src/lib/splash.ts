/**
 * The launch animation lives in index.html so it paints before the bundle loads. The app calls
 * `dismissSplash()` once it has something to show; the splash then plays out its minimum length
 * (so the panda never stops halfway up) and hands over with the app rising in underneath.
 */

/** Long enough for the panda to rise, blink and the wordmark to settle. */
const MIN_MS = 1500;
const OUT_MS = 520;

let dismissed = false;

export function dismissSplash(): void {
	if (dismissed) return;
	dismissed = true;
	const el = document.getElementById("splash");
	if (!el) return;
	const still = el.classList.contains("sp-still");
	const t0 = (window as { __splashT0?: number }).__splashT0 ?? 0;
	const wait = still ? 0 : Math.max(0, MIN_MS - (performance.now() - t0));
	window.setTimeout(() => {
		const root = document.documentElement;
		root.style.removeProperty("background");
		if (!still) root.dataset.entering = "";
		el.classList.add("sp-out");
		window.setTimeout(() => {
			el.remove();
			delete root.dataset.entering;
		}, OUT_MS + 300);
	}, wait);
}

function splashZh(): boolean {
	let lang = "";
	try {
		lang = (JSON.parse(localStorage.getItem("bambao.prefs") || "{}") as { lang?: string }).lang ?? "";
	} catch {
		// Unreadable prefs: fall back to the browser language.
	}
	return (lang || navigator.language || "").toLowerCase().startsWith("zh");
}

/** Says what start-up is doing right now, so a slow launch shows progress instead of a frozen logo. No-op once the splash is gone. */
export function setSplashStatus(zh: string, en: string): void {
	const hint = document.querySelector<HTMLElement>("#splash .sp-hint");
	if (hint) hint.textContent = splashZh() ? zh : en;
}
