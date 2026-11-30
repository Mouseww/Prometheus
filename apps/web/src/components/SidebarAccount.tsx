import clsx from "clsx";
import { Check, LogOut, Monitor, Server, Settings, Settings2 } from "lucide-react";
import { useEffect, useState } from "react";
import { clearSession, isTauri, localSupported, saveMode, saveRemote } from "../lib/backend.ts";
import type { BackendTarget } from "../lib/client.ts";
import { defineMessages, useT } from "../lib/i18n.ts";
import { loadPlatforms, PLATFORMS_CHANGED, platformName, samePlatform, switchLocal, switchPlatform } from "../lib/platforms.ts";
import { usePrefs } from "../lib/prefs.ts";
import { openSettings, useStore } from "../lib/store.ts";
import { Avatar, openProfile } from "./Profile.tsx";
import { usePopover } from "./TitleBar.tsx";

const M = defineMessages({
	zh: {
		local: "本机",
		connected: "已连接",
		connecting: "正在连接…",
		settings: "设置",
		profile: "个人资料",
		server: "切换服务器",
		manage: "管理平台…",
		disconnect: "断开连接",
	},
	en: {
		local: "This device",
		connected: "Connected",
		connecting: "Connecting…",
		settings: "Settings",
		profile: "Profile",
		server: "Switch server",
		manage: "Manage platforms…",
		disconnect: "Disconnect",
	},
});

const tap = "rounded-lg transition-colors hover:bg-[rgb(var(--hair)/0.06)]";
const row = "flex min-h-8 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-sm text-ink-200 transition-colors hover:bg-[rgb(var(--hair)/0.06)] max-md:min-h-11";

/** The saved platforms' names follow edits made in the Platforms page. */
function usePlatformsVersion(): void {
	const [, bump] = useState(0);
	useEffect(() => {
		const h = () => bump((n) => n + 1);
		window.addEventListener(PLATFORMS_CHANGED, h);
		return () => window.removeEventListener(PLATFORMS_CHANGED, h);
	}, []);
}

/** Servers to switch to, the platforms page and disconnecting: everything about where the app is connected. */
function ServerMenu({ target, onPick, onDisconnect }: { target: BackendTarget; onPick: () => void; onDisconnect: () => void }) {
	const t = useT(M);
	const [canLocal, setCanLocal] = useState(false);
	useEffect(() => {
		if (isTauri()) void localSupported().then(setCanLocal);
	}, []);
	const local = target.label === "local";
	const list = loadPlatforms();
	// A server reached by address but never saved still shows, ticked, so the menu always says where the app is.
	const unsaved = !local && !list.some((p) => samePlatform(p.url, target.httpBase));
	const any = canLocal || unsaved || list.length > 0;
	const pick = (run: () => void) => () => {
		onPick();
		run();
	};
	return (
		<div role="menu" className="absolute right-2 bottom-full left-2 z-40 mb-1 animate-rise rounded-xl border border-ink-700 bg-pop p-1 shadow-[0_12px_32px_rgb(0_0_0/0.14)]">
			<div className="max-h-64 overflow-y-auto">
				{unsaved && (
					<div role="menuitemradio" aria-checked className={clsx(row, "hover:bg-transparent")} title={target.httpBase}>
						<Server className="size-4 shrink-0 text-ink-400" />
						<span className="min-w-0 flex-1 truncate">{target.label}</span>
						<Check className="size-3.5 shrink-0 text-ink-300" />
					</div>
				)}
				{canLocal && (
					<button type="button" role="menuitemradio" aria-checked={local} onClick={pick(() => !local && void switchLocal())} className={row}>
						<Monitor className="size-4 text-ink-400" />
						<span className="flex-1">{t("local")}</span>
						{local && <Check className="size-3.5 text-ink-300" />}
					</button>
				)}
				{list.map((p) => {
					const active = !local && samePlatform(p.url, target.httpBase);
					return (
						<button key={p.id} type="button" role="menuitemradio" aria-checked={active} title={p.url} onClick={pick(() => !active && switchPlatform(p))} className={row}>
							<Server className="size-4 shrink-0 text-ink-400" />
							<span className="min-w-0 flex-1 truncate">{p.name}</span>
							{active && <Check className="size-3.5 shrink-0 text-ink-300" />}
						</button>
					);
				})}
			</div>
			{any && <div className="mx-2 my-1 h-px bg-ink-800" />}
			<button type="button" role="menuitem" onClick={pick(() => openSettings("platforms"))} className={row}>
				<Settings2 className="size-4 text-ink-400" />
				{t("manage")}
			</button>
			<button
				type="button"
				role="menuitem"
				onClick={pick(() => {
					saveRemote(null);
					saveMode(null);
					clearSession(target);
					onDisconnect();
				})}
				className={clsx(row, "hover:text-rose-400")}
			>
				<LogOut className="size-4 text-ink-400" />
				{t("disconnect")}
			</button>
		</div>
	);
}

/**
 * The foot of the sidebar, three places to click: the avatar opens the profile, the name and machine open the server menu,
 * the gear opens settings. The version and "About" live in settings.
 */
export function SidebarAccount({ target, onDisconnect }: { target: BackendTarget; onDisconnect: () => void }) {
	const t = useT(M);
	const conn = useStore((s) => s.conn);
	const profileName = usePrefs((p) => p.profileName);
	const { open, setOpen, ref } = usePopover();
	usePlatformsVersion();
	const local = target.label === "local";
	const place = local ? t("local") : platformName(target.httpBase, target.label);
	const mod = /Mac|iPhone|iPad/i.test(navigator.platform) ? "⌘" : "Ctrl";
	const Machine = local ? Monitor : Server;

	return (
		<div ref={ref} className="relative flex items-center gap-0.5 border-t hairline p-2">
			{open && <ServerMenu target={target} onPick={() => setOpen(false)} onDisconnect={onDisconnect} />}
			<button type="button" onClick={() => openProfile()} title={t("profile")} aria-label={t("profile")} className={clsx(tap, "grid size-11 shrink-0 place-items-center")}>
				<Avatar name={profileName || place} fallback="P" className="size-8 text-sm">
					<span className={clsx("absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-ink-950", conn === "open" ? "bg-moss-400" : "animate-breathe bg-ember-400")} />
				</Avatar>
			</button>
			<button
				type="button"
				onClick={() => setOpen(!open)}
				aria-expanded={open}
				title={t("server")}
				className={clsx(tap, "flex min-h-11 min-w-0 flex-1 flex-col justify-center px-1.5 text-left leading-tight", open && "bg-[rgb(var(--hair)/0.06)]")}
			>
				{profileName && <span className="truncate text-sm font-medium text-ink-100">{profileName}</span>}
				<span className={clsx("flex min-w-0 items-center gap-1.5", profileName ? "text-xs text-ink-500" : "text-sm font-medium text-ink-100")}>
					<Machine className={clsx("shrink-0", profileName ? "size-3.5" : "size-4 text-ink-400")} />
					<span className="truncate">{profileName ? `${place} · ${conn === "open" ? t("connected") : t("connecting")}` : place}</span>
				</span>
				{!profileName && <span className="truncate text-xs text-ink-500">{conn === "open" ? t("connected") : t("connecting")}</span>}
			</button>
			<button type="button" onClick={() => openSettings()} title={`${t("settings")} (${mod} ,)`} aria-label={t("settings")} className={clsx(tap, "grid size-11 shrink-0 place-items-center text-ink-400 hover:text-ink-100")}>
				<Settings className="size-4" />
			</button>
		</div>
	);
}
