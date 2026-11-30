import type { Update } from "@tauri-apps/plugin-updater";
import { create } from "zustand";
import { isAndroid, isDesktopShell, isTauri, localSupported } from "./backend.ts";
import { usePrefs } from "./prefs.ts";
import { useStore } from "./store.ts";
import { isNewer, isPrerelease } from "./version.ts";

export type UpdatePhase = "idle" | "checking" | "uptodate" | "available" | "installing" | "error";

interface UpdaterState {
	phase: UpdatePhase;
	version: string | null;
	notes: string | null;
	error: string | null;
	/** The prompt dialog is hidden once dismissed; the settings button can reopen it. */
	dismissed: boolean;
	/** Download progress while installing: bytes received, and the total (null when the server did not say). */
	received: number;
	total: number | null;
	/** True once the download is done and the app is stopping the server / installing. */
	downloaded: boolean;
	/** The offered version is a preview build (pre-release channel). */
	preview: boolean;
}

export const useUpdater = create<UpdaterState>(() => ({
	phase: "idle",
	version: null,
	notes: null,
	error: null,
	dismissed: false,
	received: 0,
	total: null,
	downloaded: false,
	preview: false,
}));

/** Resolves the running download's cancel race. The updater plugin cannot abort the transfer itself, so a cancel
 *  stops waiting for it and never installs it; the next attempt starts a fresh download. */
let cancelDownload: (() => void) | null = null;

/** Cancels the update download in progress (no-op once it is finished and installing). */
export function cancelUpdate(): void {
	if (!useUpdater.getState().downloaded) cancelDownload?.();
}

let pending: Update | null = null;
/** Android: where the new APK is downloaded from (the system installer takes over from there). */
let apkUrl: string | null = null;

const RELEASES_API = "https://api.github.com/repos/Mouseww/Prometheus/releases/latest";
/** Includes pre-releases, which `/releases/latest` never returns. */
const RELEASES_LIST_API = "https://api.github.com/repos/Mouseww/Prometheus/releases?per_page=20";

interface GhRelease {
	tag_name?: string;
	body?: string;
	draft?: boolean;
	assets?: { name: string; browser_download_url: string }[];
}

/** The newest published release by version, previews included. Null when GitHub cannot be reached. */
async function newestRelease(): Promise<GhRelease | null> {
	const res = await fetch(RELEASES_LIST_API, { headers: { Accept: "application/vnd.github+json" } });
	if (!res.ok) throw new Error(`GitHub ${res.status}`);
	const list = ((await res.json()) as GhRelease[]).filter((x) => x.tag_name && !x.draft);
	return list.reduce<GhRelease | null>((best, x) => (!best || isNewer(x.tag_name!, best.tag_name!) ? x : best), null);
}

const errText = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** Desktop uses the signed Tauri updater; Android (no such plugin) installs the APK from the release page. */
export async function updaterSupported(): Promise<boolean> {
	return (isDesktopShell() && (await localSupported())) || (isTauri() && isAndroid());
}

async function checkAndroid(silent: boolean): Promise<void> {
	useUpdater.setState({ phase: "checking", error: null });
	try {
		let release: GhRelease | null;
		if (usePrefs.getState().previewChannel) release = await newestRelease();
		else {
			const res = await fetch(RELEASES_API, { headers: { Accept: "application/vnd.github+json" } });
			if (!res.ok) throw new Error(`GitHub ${res.status}`);
			release = (await res.json()) as GhRelease;
		}
		if (!release) throw new Error("no release");
		const tag = release.tag_name ?? "";
		const apk = release.assets?.find((a) => /android.*\.apk$/i.test(a.name));
		if (!tag || !isNewer(tag, __APP_VERSION__) || !apk) {
			apkUrl = null;
			useUpdater.setState({ phase: silent ? "idle" : "uptodate" });
			return;
		}
		apkUrl = apk.browser_download_url;
		useUpdater.setState({ phase: "available", version: tag.replace(/^v/, ""), notes: release.body ?? null, dismissed: false, preview: isPrerelease(tag) });
	} catch (e) {
		useUpdater.setState(silent ? { phase: "idle" } : { phase: "error", error: errText(e) });
	}
}

/**
 * Desktop, preview channel on: finds the newest release (previews included), then asks the app to check that release's own
 * signed manifest. The plugin's JS `check()` cannot change its endpoints, hence the app command `updater_check_at`.
 */
async function checkPreview(): Promise<Update | null> {
	const release = await newestRelease();
	const manifest = release?.assets?.find((a) => a.name === "latest.json")?.browser_download_url;
	if (!manifest) return null;
	const { invoke } = await import("@tauri-apps/api/core");
	const { Update } = await import("@tauri-apps/plugin-updater");
	const meta = await invoke<ConstructorParameters<typeof Update>[0] | null>("updater_check_at", { endpoints: [manifest, `https://ghfast.top/${manifest}`] });
	return meta ? new Update(meta) : null;
}

/** `silent` checks (startup) never surface "up to date" or errors. */
export async function checkForUpdate(silent = false): Promise<void> {
	const { phase } = useUpdater.getState();
	if (phase === "checking" || phase === "installing" || !(await updaterSupported())) return;
	if (isAndroid()) return checkAndroid(silent);
	useUpdater.setState({ phase: "checking", error: null });
	try {
		const { check } = await import("@tauri-apps/plugin-updater");
		// A failed preview lookup (offline GitHub API) falls back to the stable endpoints rather than reporting an error.
		const update = usePrefs.getState().previewChannel ? await checkPreview().catch(() => check()) : await check();
		if (!update) {
			pending = null;
			useUpdater.setState({ phase: silent ? "idle" : "uptodate" });
			return;
		}
		pending = update;
		useUpdater.setState({ phase: "available", version: update.version, notes: update.body ?? null, dismissed: false, preview: isPrerelease(update.version) });
	} catch (e) {
		useUpdater.setState(silent ? { phase: "idle" } : { phase: "error", error: errText(e) });
	}
}

export function dismissUpdate(): void {
	useUpdater.setState({ dismissed: true });
}

export function showUpdate(): void {
	useUpdater.setState({ dismissed: false });
}

/** Hands the APK link to the system, which downloads it and offers the install; the dialog stays so the user can retry. */
async function installAndroid(): Promise<void> {
	if (!apkUrl) return;
	try {
		const { openUrl } = await import("@tauri-apps/plugin-opener");
		await openUrl(apkUrl);
	} catch (e) {
		useUpdater.setState({ phase: "error", error: errText(e), dismissed: false });
	}
}

/** No agent is working: no chat is streaming and no session in the list is running (automations and goals show up there too). */
export function agentsIdle(): boolean {
	const s = useStore.getState();
	return !s.session?.isStreaming && !s.sessions.some((x) => x.running);
}

const IDLE_TICK_MS = 30_000;
/** How long everything must stay quiet before an update is installed on its own. */
const IDLE_NEEDED_MS = 2 * 60_000;
const RECHECK_MS = 6 * 60 * 60_000;

/**
 * Idle auto-update (desktop, setting "Update when idle", on by default): checks for a new version every few hours and, once
 * no agent has been running for two minutes, downloads and installs it. If an agent starts while the download runs, the
 * install (which restarts the backend) waits until it is quiet again. Returns the stop function.
 */
export function startIdleUpdater(): () => void {
	let idleSince: number | null = null;
	let lastCheck = Date.now();
	let busy = false;
	const tick = async () => {
		if (busy || !usePrefs.getState().idleUpdate || isAndroid() || !(await updaterSupported())) return;
		if (!agentsIdle()) {
			idleSince = null;
			return;
		}
		idleSince ??= Date.now();
		const { phase } = useUpdater.getState();
		if (phase === "installing" || phase === "checking") return;
		if (phase !== "available" && Date.now() - lastCheck > RECHECK_MS) {
			lastCheck = Date.now();
			await checkForUpdate(true);
		}
		if (useUpdater.getState().phase !== "available" || Date.now() - idleSince < IDLE_NEEDED_MS) return;
		busy = true;
		try {
			// The dialog is for updates the user decides on; this one happens quietly.
			useUpdater.setState({ dismissed: true });
			await installUpdate(true);
		} finally {
			busy = false;
		}
	};
	const timer = setInterval(() => void tick(), IDLE_TICK_MS);
	return () => clearInterval(timer);
}

/** Downloads first, then stops the local server (its files are locked on Windows) and installs. `whenIdle`: wait for a quiet moment before the restart. */
export async function installUpdate(whenIdle = false): Promise<void> {
	if (isAndroid()) return installAndroid();
	const update = pending;
	if (!update) return;
	useUpdater.setState({ phase: "installing", error: null, received: 0, total: null, downloaded: false });
	const cancelled = new Promise<"cancelled">((resolve) => {
		cancelDownload = () => resolve("cancelled");
	});
	try {
		const { invoke } = await import("@tauri-apps/api/core");
		let received = 0;
		const done = update.download((ev) => {
			if (ev.event === "Started") useUpdater.setState({ total: ev.data.contentLength ?? null });
			else if (ev.event === "Progress") {
				received += ev.data.chunkLength;
				useUpdater.setState({ received });
			}
		});
		const outcome = await Promise.race([done.then(() => "done" as const), cancelled]);
		if (outcome === "cancelled") {
			done.catch(() => {});
			useUpdater.setState({ phase: "available", dismissed: false });
			return;
		}
		useUpdater.setState({ downloaded: true });
		cancelDownload = null;
		if (whenIdle) {
			// Restarting the backend would cut a running agent short: hold on until nothing runs (or the user turned this off).
			while (!agentsIdle()) {
				if (!usePrefs.getState().idleUpdate) {
					useUpdater.setState({ phase: "available", dismissed: false });
					return;
				}
				await new Promise((r) => setTimeout(r, 10_000));
			}
		}
		await invoke("stop_local_backend");
		await update.install();
		await invoke("relaunch_app");
	} catch (e) {
		useUpdater.setState({ phase: "error", error: errText(e), dismissed: false });
	}
}
