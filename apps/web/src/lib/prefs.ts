import type { SyncScope } from "@bambao/protocol";
import { create } from "zustand";

export type ThemeMode = "dark" | "light" | "system";
export type Contrast = "normal" | "high";
export type Skin = "bamboo" | "ember" | "slate" | "ocean" | "forest" | "violet" | "rose";
export type Lang = "zh" | "en";
/** What the send button does while the agent is replying: wait for the turn to end, or cut in after the current tool call. */
export type SendMode = "followUp" | "steer";

export const SKINS: { id: Skin; swatch: string }[] = [
	{ id: "bamboo", swatch: "#12a566" },
	{ id: "ember", swatch: "#ff5a1f" },
	{ id: "ocean", swatch: "#2f8cff" },
	{ id: "forest", swatch: "#2fb36b" },
	{ id: "violet", swatch: "#8b5cf6" },
	{ id: "rose", swatch: "#f43f6e" },
	{ id: "slate", swatch: "#71717a" },
];

interface Prefs {
	theme: ThemeMode;
	skin: Skin;
	/** High contrast: stronger hairlines and secondary text (projectors, compressed video). */
	contrast: Contrast;
	lang: Lang;
	/** Desktop: closing the window hides it to the tray instead of quitting. */
	closeToTray: boolean;
	sendMode: SendMode;
	/** Detailed view: thinking and every step of a finished turn are shown open instead of folded away. */
	showThinking: boolean;
	/** Name the user gave themselves; shown at the foot of the sidebar. Stays on this device. */
	profileName: string;
	/** The session panel on the right (environment, context, connectors, output files) is open. */
	sessionPanel: boolean;
	/** Order of the session panel's sections, as the user dragged them; empty means the default. Applies to every chat. */
	sessionPanelOrder: string[];
	/** Sections of the session panel the user folded or opened, by id; missing ids use the section's default. */
	sessionPanelFolded: Record<string, boolean>;
	/** Avatar colour (one of PROFILE_COLORS); empty means the first. */
	profileColor: string;
	/** The first-run name card has been answered or skipped. Users from before it existed count as asked. */
	profileAsked: boolean;
	/** System notification when an agent turn finishes. */
	notifyOnDone: boolean;
	/** Only notify while the window is hidden or not focused. */
	notifyBackgroundOnly: boolean;
	/** Chat column width in px; null follows the window size. */
	chatWidth: number | null;
	/** Decorative motion (transitions, flame caret, theme ripple). Off also skips the splash animation. */
	motion: boolean;
	/** The "ignition" splash shown while the app starts. */
	splash: boolean;
	/** Enter sends the message (Shift+Enter breaks the line); off means Enter only breaks the line. */
	enterToSend: boolean;
	/** Desktop: download and install updates by itself while no agent is running. */
	idleUpdate: boolean;
	/** Also look for and offer preview (pre-release) builds. Off: only stable releases. */
	previewChannel: boolean;
	/** Display names the user gave models, keyed by `provider/id`. Only changes what is shown. */
	modelAliases: Record<string, string>;
	/** Platform sync. Nothing syncs by itself until `auto` is switched on. */
	sync: SyncPrefs;
}

export interface SyncPrefs {
	auto: boolean;
	/** Saved platform to sync with. */
	peerId: string;
	direction: "pull" | "push";
	scopes: SyncScope[];
	intervalMin: number;
	/** Whether gateways that exist on both sides are replaced by the source's. */
	overwrite: boolean;
	/** Epoch ms of the last successful run; chats changed since then are the ones moved. */
	lastRun: number;
}

export const DEFAULT_SYNC: SyncPrefs = { auto: false, peerId: "", direction: "pull", scopes: ["gateways", "settings"], intervalMin: 30, overwrite: true, lastRun: 0 };

export const aliasKey = (provider: string, id: string) => `${provider}/${id}`;

const KEY = "bambao.prefs";
export const PROFILE_COLORS = ["#12a566", "#e8622c", "#3b82f6", "#16a34a", "#9333ea", "#64748b"];
// Touch keyboards have no comfortable Enter-to-send: there, Enter breaks the line unless the user opts in.
const touchFirst = window.matchMedia("(pointer: coarse)").matches;

function mergeSaved(fallback: Prefs, saved: Partial<Prefs>): Prefs {
	return { ...fallback, ...saved, sync: { ...DEFAULT_SYNC, ...saved.sync } };
}

function load(): Prefs {
	const fallback: Prefs = {
		theme: "light",
		skin: "bamboo",
		contrast: "normal",
		lang: navigator.language.toLowerCase().startsWith("zh") ? "zh" : "en",
		closeToTray: true,
		sendMode: "followUp",
		showThinking: false,
		profileName: "",
		sessionPanel: false,
		sessionPanelOrder: [],
		sessionPanelFolded: {},
		profileColor: "",
		profileAsked: localStorage.getItem(KEY) !== null,
		chatWidth: null,
		notifyOnDone: false,
		notifyBackgroundOnly: true,
		motion: true,
		splash: true,
		enterToSend: !touchFirst,
		idleUpdate: true,
		previewChannel: false,
		modelAliases: {},
		sync: DEFAULT_SYNC,
	};
	try {
		return mergeSaved(fallback, JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Prefs>);
	} catch {
		return fallback;
	}
}

export const usePrefs = create<Prefs>(load);

import { onMediaChange } from "./media.ts";
import { syncNativeTheme } from "./native.ts";
const media = window.matchMedia("(prefers-color-scheme: light)");

function apply(p: Prefs): void {
	const root = document.documentElement;
	const light = p.theme === "light" || (p.theme === "system" && media.matches);
	root.dataset.theme = light ? "light" : "dark";
	root.dataset.skin = p.skin;
	root.dataset.contrast = p.contrast;
	root.dataset.motion = p.motion ? "on" : "off";
	root.lang = p.lang === "zh" ? ["zh", "CN"].join("-") : "en";
	root.style.colorScheme = light ? "light" : "dark";
	// Android: the status bar icons follow the app theme, not the phone's (the two can differ).
	syncNativeTheme(!light);
	// Keep the Android status bar in step with the resolved theme (a fixed dark value made light mode unreadable).
	let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
	if (!meta) {
		meta = document.createElement("meta");
		meta.name = "theme-color";
		document.head.appendChild(meta);
	}
	meta.content = light ? "#ffffff" : "#1b1b1d";
}

apply(usePrefs.getState());
usePrefs.subscribe((p) => {
	apply(p);
	localStorage.setItem(KEY, JSON.stringify(p));
});
onMediaChange(media, () => apply(usePrefs.getState()));

export function setPrefs(p: Partial<Prefs>): void {
	usePrefs.setState(p);
}
