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
	/** Opens a folder in the phone's Files app; false when no Files app could show it. */
	openFolder?: (path: string) => boolean;
}

declare global {
	interface Window {
		BambaoHost?: AndroidHost;
		/**
		 * The other direction: the shell asks the page what a back gesture should close (lib/back.ts answers, and
		 * `false` means the shell backgrounds the app).
		 */
		BambaoBack?: () => boolean;
	}
}

/**
 * Shows a folder in the phone's own Files app. Resolves false where there is no such bridge (every other platform) or
 * the phone could not show it, so the caller can use its usual way or fall back to the in-app folder view.
 */
export function openFolderInFiles(path: string): boolean {
	try {
		return window.BambaoHost?.openFolder?.(path) === true;
	} catch {
		return false;
	}
}

let frameDark: boolean | null = null;

/** Tells the shell the resolved theme: the Android system bars, and the window border of the Windows desktop app. A no-op in browsers. */
export function syncNativeTheme(dark: boolean): void {
	try {
		window.BambaoHost?.theme?.(dark);
	} catch {
		// A refused call means the bridge is missing or changed; the UI has to keep working either way.
	}
	if (frameDark === dark || window.BambaoHost || !("__TAURI_INTERNALS__" in window)) return;
	frameDark = dark;
	// The system draws the whole window frame (win_frame.rs); the page only reports the theme and always fills the window.
	void import("@tauri-apps/api/core")
		.then(({ invoke }) => invoke("frame_theme", { dark }))
		.catch(() => {
			// An older shell without the command keeps its default border.
		});
}

/**
 * macOS hides the traffic lights in full screen, so the room the title bars keep for them is empty space there.
 * `data-fullscreen` on <html> lets the CSS drop that room (`.mac-lights`, styles.css) while the window is full screen.
 */
export function watchFullscreen(): void {
	if (!("__TAURI_INTERNALS__" in window) || window.BambaoHost) return;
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
