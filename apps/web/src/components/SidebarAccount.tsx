import clsx from "clsx";
import { useEffect, useState } from "react";
import { ChevronsUpDown, Info, LogOut, Server, Settings, UserRound } from "lucide-react";
import { clearSession, saveMode, saveRemote } from "../lib/backend.ts";
import type { BackendTarget } from "../lib/client.ts";
import { defineMessages, useT } from "../lib/i18n.ts";
import { PLATFORMS_CHANGED, platformName } from "../lib/platforms.ts";
import { usePrefs } from "../lib/prefs.ts";
import { Avatar, openProfile } from "./Profile.tsx";
import { openSettings, useStore } from "../lib/store.ts";
import { PlatformSwitcher } from "./PlatformSwitcher.tsx";
import { usePopover } from "./TitleBar.tsx";

const M = defineMessages({
	zh: { local: "本机", connected: "已连接", connecting: "正在连接…", settings: "设置", profile: "个人资料", server: "服务器", about: "关于 Prometheus", disconnect: "断开连接", account: "账号与设置" },
	en: { local: "This device", connected: "Connected", connecting: "Connecting…", settings: "Settings", profile: "Profile", server: "Server", about: "About Prometheus", disconnect: "Disconnect", account: "Account and settings" },
});

/**
 * The foot of the sidebar: who and where, nothing else. Settings, the server, the version and disconnecting open from it,
 * so addresses and version numbers do not sit on screen all the time.
 */
export function SidebarAccount({ target, onDisconnect }: { target: BackendTarget; onDisconnect: () => void }) {
	const t = useT(M);
	const conn = useStore((s) => s.conn);
	const { open, setOpen, ref } = usePopover();
	const local = target.label === "local";
	const [, bump] = useState(0);
	useEffect(() => {
		const h = () => bump((n) => n + 1);
		window.addEventListener(PLATFORMS_CHANGED, h);
		return () => window.removeEventListener(PLATFORMS_CHANGED, h);
	}, []);
	const profileName = usePrefs((p) => p.profileName);
	const place = local ? t("local") : platformName(target.httpBase, target.label);
	const mod = /Mac|iPhone|iPad/i.test(navigator.platform) ? "⌘" : "Ctrl";
	const row = "flex min-h-8 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-sm text-ink-200 transition-colors hover:bg-[rgb(var(--hair)/0.06)] max-md:min-h-11";
	const go = (run: () => void) => () => {
		setOpen(false);
		run();
	};

	return (
		<div ref={ref} className="relative border-t hairline p-2">
			{open && (
				<div role="menu" className="absolute right-2 bottom-full left-2 z-40 mb-1 animate-rise rounded-xl border border-ink-700 bg-pop p-1 shadow-[0_12px_32px_rgb(0_0_0/0.14)]">
					<button type="button" role="menuitem" onClick={go(() => openProfile())} className={row}>
						<UserRound className="size-4 text-ink-400" />
						<span className="flex-1">{t("profile")}</span>
					</button>
					<button type="button" role="menuitem" onClick={go(() => openSettings())} className={row}>
						<Settings className="size-4 text-ink-400" />
						<span className="flex-1">{t("settings")}</span>
						<kbd className="font-mono text-xs text-ink-500 max-md:hidden">{mod} ,</kbd>
					</button>
					<div className={clsx(row, "hover:bg-transparent")}>
						<Server className="size-4 text-ink-400" />
						<span className="flex-1 text-ink-400">{t("server")}</span>
						<span className="min-w-0 text-xs text-ink-400">
							<PlatformSwitcher target={target} />
						</span>
					</div>
					<button type="button" role="menuitem" onClick={go(() => openSettings("general"))} className={row}>
						<Info className="size-4 text-ink-400" />
						<span className="flex-1">{t("about")}</span>
						<span className="font-mono text-xs text-ink-500">v{__APP_VERSION__}</span>
					</button>
					<div className="mx-2 my-1 h-px bg-ink-800" />
					<button
						type="button"
						role="menuitem"
						onClick={go(() => {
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
			)}
			<button type="button" onClick={() => setOpen(!open)} aria-expanded={open} title={t("account")} className={clsx("flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-[rgb(var(--hair)/0.06)]", open && "bg-[rgb(var(--hair)/0.06)]")}>
				<Avatar name={profileName} fallback="P" className="size-8 text-sm">
					<span className={clsx("absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-ink-950", conn === "open" ? "bg-moss-400" : "animate-breathe bg-ember-400")} />
				</Avatar>
				<span className="flex min-w-0 flex-1 flex-col leading-tight">
					<span className="truncate text-sm font-medium text-ink-100">{profileName || place}</span>
					<span className="truncate text-xs text-ink-500">{profileName ? `${place} · ` : ""}{conn === "open" ? t("connected") : t("connecting")}</span>
				</span>
				<ChevronsUpDown className="size-4 shrink-0 text-ink-500" />
			</button>
		</div>
	);
}
