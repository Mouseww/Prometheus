/**
 * Bridge the Android shell injects into the WebView (see `MainActivity` in
 * apps/desktop/scripts/android-runtime.ts). It lets the page tell the system bars how to look, which the
 * shell cannot work out on its own: the app theme is a user preference, unrelated to the phone's dark mode.
 */
interface AndroidHost {
	/** True for a dark app theme (light bar icons); false for a light one (dark bar icons). */
	theme?: (dark: boolean) => void;
	/** Saves a download link into the phone's Downloads folder via DownloadManager. */
	download?: (url: string, name: string) => void;
	/** Status bar height in CSS px (the WebView reports 0 for safe-area-inset-top without a cutout). */
	safeTop?: () => number;
}

declare global {
	interface Window {
		PrometheusHost?: AndroidHost;
		/**
		 * The other direction: the shell asks the page what a back gesture should close (lib/back.ts answers, and
		 * `false` means the shell backgrounds the app).
		 */
		PrometheusBack?: () => boolean;
	}
}

let frameDark: boolean | null = null;

/** Tells the shell the resolved theme: the Android system bars, and the window border of the Windows desktop app. A no-op in browsers. */
export function syncNativeTheme(dark: boolean): void {
	try {
		window.PrometheusHost?.theme?.(dark);
	} catch {
		// A refused call means the bridge is missing or changed; the UI has to keep working either way.
	}
	if (frameDark === dark || window.PrometheusHost || !("__TAURI_INTERNALS__" in window)) return;
	frameDark = dark;
	void import("@tauri-apps/api/core")
		.then(({ invoke }) => invoke<boolean>("frame_theme", { dark }))
		.then((drawn) => {
			if (drawn) drawFrame();
		})
		.catch(() => {
			// An older shell without the command keeps its default border.
		});
}

let framed = false;

/**
 * Windows 10 rounds the window by clipping it, which leaves no system border or shadow: the page draws a 1px edge instead
 * (styles.css, `data-frame`). A maximized window fills the screen and has no edge to draw.
 */
function drawFrame(): void {
	if (framed) return;
	framed = true;
	const root = document.documentElement;
	root.dataset.frame = "drawn";
	const sync = () =>
		void import("@tauri-apps/api/window")
			.then(({ getCurrentWindow }) => getCurrentWindow().isMaximized())
			.then((max) => {
				root.dataset.maximized = max ? "true" : "false";
			})
			.catch(() => undefined);
	sync();
	window.addEventListener("resize", sync);
}
