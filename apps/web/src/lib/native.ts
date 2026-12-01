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
	/** Plays a short system haptic click without needing VIBRATE permission. */
	haptic?: (kind: string) => void;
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
		.then(({ invoke }) => invoke<FrameMetrics | null>("frame_theme", { dark }))
		.then((frame) => {
			if (frame) drawFrame(frame);
		})
		.catch(() => {
			// An older shell without the command keeps its default border.
		});
}

/**
 * What the page must leave free around itself, in CSS pixels (`win_frame::PageFrame`). Windows 10 only: there DWM draws no
 * corners, so the page draws them — and the window's shadow and resize border land outside the space it leaves free.
 */
interface FrameMetrics {
	corner: number;
	border: number;
	top: number;
	right: number;
	bottom: number;
	left: number;
}

let framed = false;

/**
 * Windows 10 draws the window frame in the page: rounded corners, a themed 1px edge, and the DWM shadow showing through the
 * gap the window keeps around the content (styles.css, `data-frame`). The values come from the native side because they are
 * the window's own resize border and shadow; they are re-read when the window is resized or its zoom changes, and dropped
 * while maximized (a maximized window fills the screen and has no edge to draw).
 */
function drawFrame(frame: FrameMetrics): void {
	const root = document.documentElement;
	const write = (m: FrameMetrics | null) => {
		const set = (name: string, value: number | undefined) => {
			if (value === undefined) root.style.removeProperty(name);
			else root.style.setProperty(name, `${value}px`);
		};
		set("--frame-corner", m?.corner);
		set("--frame-border", m?.border);
		set("--frame-top", m?.top);
		set("--frame-right", m?.right);
		set("--frame-bottom", m?.bottom);
		set("--frame-left", m?.left);
		root.dataset.frame = m ? "drawn" : "system";
	};
	write(frame);
	if (framed) return;
	framed = true;
	// The inset depends on whether the window is maximized and on its zoom (the resize border is DPI dependent).
	void import("@tauri-apps/api/window").then(({ getCurrentWindow }) => {
		const win = getCurrentWindow();
		let pending = 0;
		const refresh = () => {
			window.clearTimeout(pending);
			pending = window.setTimeout(() => {
				void import("@tauri-apps/api/core")
					.then(({ invoke }) => invoke<FrameMetrics | null>("page_frame"))
					.then((next) => write(next))
					.catch(() => undefined);
			}, 60);
		};
		void win
			.isMaximized()
			.then((max) => {
				if (max) write(null);
			})
			.catch(() => undefined);
		void win.onResized(refresh).catch(() => undefined);
		void win.onScaleChanged(refresh).catch(() => undefined);
	});
}

/**
 * macOS hides the traffic lights in full screen, so the room the title bars keep for them is empty space there.
 * `data-fullscreen` on <html> lets the CSS drop that room (`.mac-lights`, styles.css) while the window is full screen.
 */
export function watchFullscreen(): void {
	if (!("__TAURI_INTERNALS__" in window) || window.PrometheusHost) return;
	void import("@tauri-apps/api/window").then(({ getCurrentWindow }) => {
		const win = getCurrentWindow();
		let timer = 0;
		const read = () =>
			void win
				.isFullscreen()
				.then((on) => {
					if (on) document.documentElement.dataset.fullscreen = "";
					else delete document.documentElement.dataset.fullscreen;
				})
				.catch(() => undefined);
		const soon = () => {
			window.clearTimeout(timer);
			timer = window.setTimeout(read, 60);
		};
		read();
		void win.onResized(soon).catch(() => undefined);
	});
}
