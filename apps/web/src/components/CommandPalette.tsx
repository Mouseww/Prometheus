import clsx from "clsx";
import { AlarmClock, BookOpen, Brain, CornerDownLeft, GitBranch, MessageSquare, Plus, Search, Settings, Workflow } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { defineMessages, useT } from "../lib/i18n.ts";
import { openSession, openSettings, pluginActive, type SettingsTab, setView, startNewChat, startPersonalChat, useSpace, useStore } from "../lib/store.ts";

const M = defineMessages({
	zh: {
		placeholder: "搜索会话，或输入命令…",
		empty: "没有匹配的结果",
		actions: "命令",
		sessions: "会话",
		settings: "设置",
		newChat: "新对话",
		knowledge: "知识库",
		memory: "记忆",
		automations: "自动化",
		flows: "流程编排",
		git: "Git",
		openSettings: "打开设置",
		hint: "↑↓ 选择 · 回车打开 · Esc 关闭",
		general: "通用",
		appearance: "外观",
		chat: "对话",
		agents: "Agent",
		account: "Bambao 账号",
		gateways: "AI 网关",
		voice: "语音输入",
		channels: "IM 通道",
		modes: "模式",
		subagents: "子代理",
		skills: "技能",
		mcp: "MCP",
		connectors: "连接器",
		ssh: "SSH",
		market: "PI 插件市场",
		plugins: "Bambao 插件",
		runtimes: "运行环境",
		network: "网络访问",
		shares: "共享",
		veil: "隐私面罩",
		platforms: "多平台",
		usage: "用量统计",
		logs: "错误日志",
		about: "关于",
	},
	en: {
		placeholder: "Search chats, or type a command…",
		empty: "No matches",
		actions: "Commands",
		sessions: "Chats",
		settings: "Settings",
		newChat: "New chat",
		knowledge: "Knowledge",
		memory: "Memory",
		automations: "Automations",
		flows: "Flows",
		git: "Git",
		openSettings: "Open settings",
		hint: "↑↓ select · Enter open · Esc close",
		general: "General",
		appearance: "Appearance",
		chat: "Chat",
		agents: "Agents",
		account: "Bambao account",
		gateways: "AI Gateways",
		voice: "Voice input",
		channels: "IM channels",
		modes: "Modes",
		subagents: "Subagents",
		skills: "Skills",
		mcp: "MCP",
		connectors: "Connectors",
		ssh: "SSH",
		market: "PI marketplace",
		plugins: "Bambao plugins",
		runtimes: "Runtimes",
		network: "Network access",
		shares: "Sharing",
		veil: "Privacy veil",
		platforms: "Platforms",
		usage: "Usage",
		logs: "Error log",
		about: "About",
	},
});

const TABS: SettingsTab[] = ["general", "appearance", "chat", "agents", "gateways", "voice", "channels", "modes", "subagents", "skills", "mcp", "connectors", "ssh", "market", "plugins", "runtimes", "network", "shares", "veil", "platforms", "usage", "logs", "about"];

interface Item {
	id: string;
	group: "actions" | "sessions" | "settings";
	label: string;
	hint?: string;
	icon: typeof Search;
	run: () => void;
}

/** Opens the palette from anywhere (the sidebar's search row uses this). */
export function openPalette(): void {
	window.dispatchEvent(new Event("bambao:palette"));
}

/** Ctrl/Cmd+K: jump to a chat, a page or a settings tab, or start a new chat. Ctrl/Cmd+N starts a new chat. */
export function CommandPalette() {
	const t = useT(M);
	const [open, setOpen] = useState(false);
	const [q, setQ] = useState("");
	const [index, setIndex] = useState(0);
	const space = useSpace();
	const sessions = useStore((s) => s.sessions);
	const plugins = useStore((s) => s.plugins);
	const input = useRef<HTMLInputElement>(null);

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			const mod = e.ctrlKey || e.metaKey;
			if (mod && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "k") {
				e.preventDefault();
				setOpen((v) => !v);
			} else if (mod && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "n") {
				e.preventDefault();
				void (space === "personal" ? startPersonalChat() : startNewChat());
			}
		};
		const onOpen = () => setOpen(true);
		window.addEventListener("keydown", onKey);
		window.addEventListener("bambao:palette", onOpen);
		return () => {
			window.removeEventListener("keydown", onKey);
			window.removeEventListener("bambao:palette", onOpen);
		};
	}, [space]);

	useEffect(() => {
		if (open) {
			setQ("");
			setIndex(0);
			requestAnimationFrame(() => input.current?.focus());
		}
	}, [open]);

	const items = useMemo<Item[]>(() => {
		const close = (fn: () => void) => () => {
			setOpen(false);
			fn();
		};
		const list: Item[] = [
			{ id: "new", group: "actions", label: t("newChat"), icon: Plus, run: close(() => void (space === "personal" ? startPersonalChat() : startNewChat())) },
			{ id: "knowledge", group: "actions", label: t("knowledge"), icon: BookOpen, run: close(() => setView("knowledge")) },
			{ id: "memory", group: "actions", label: t("memory"), icon: Brain, run: close(() => setView("memory")) },
		];
		if (pluginActive(plugins, "automations")) list.push({ id: "automations", group: "actions", label: t("automations"), icon: AlarmClock, run: close(() => setView("automations")) });
		if (pluginActive(plugins, "flows")) list.push({ id: "flows", group: "actions", label: t("flows"), icon: Workflow, run: close(() => setView("flows")) });
		if (space === "work" && pluginActive(plugins, "git")) list.push({ id: "git", group: "actions", label: t("git"), icon: GitBranch, run: close(() => setView("git")) });
		for (const tab of TABS) list.push({ id: `set-${tab}`, group: "settings", label: t(tab), hint: t("settings"), icon: Settings, run: close(() => openSettings(tab)) });
		for (const s of sessions) {
			const label = s.name || s.firstMessage || s.id;
			list.push({ id: `s-${s.id}`, group: "sessions", label, icon: MessageSquare, run: close(() => void openSession(s.id)) });
		}
		return list;
	}, [t, space, plugins, sessions]);

	const shown = useMemo(() => {
		const needle = q.trim().toLowerCase();
		const hit = needle ? items.filter((i) => i.label.toLowerCase().includes(needle)) : items.filter((i) => i.group === "actions").concat(items.filter((i) => i.group === "sessions").slice(0, 8));
		return hit.slice(0, 40);
	}, [items, q]);

	useEffect(() => setIndex(0), [q]);

	if (!open) return null;
	const onKey = (e: React.KeyboardEvent) => {
		if (e.key === "Escape") setOpen(false);
		else if (e.key === "ArrowDown") (e.preventDefault(), setIndex((i) => Math.min(shown.length - 1, i + 1)));
		else if (e.key === "ArrowUp") (e.preventDefault(), setIndex((i) => Math.max(0, i - 1)));
		else if (e.key === "Enter") shown[index]?.run();
	};
	let last = "";
	return (
		<div className="fixed inset-0 z-[70] flex animate-backdrop items-start justify-center bg-black/35 p-4 pt-[12vh] backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
			<div role="dialog" aria-modal aria-label={t("placeholder")} className="sheen flex max-h-[70vh] w-full max-w-xl animate-pop flex-col overflow-hidden rounded-2xl border border-ink-700 bg-pop" onKeyDown={onKey}>
				<div className="flex items-center gap-2.5 border-b hairline px-4">
					<Search className="size-4 shrink-0 text-ink-500" />
					<input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("placeholder")} className="w-full bg-transparent py-3.5 text-base text-ink-100 placeholder:text-ink-500 focus:outline-none" />
				</div>
				<div className="min-h-0 flex-1 overflow-y-auto p-1.5">
					{shown.length === 0 && <div className="px-3 py-8 text-center text-sm text-ink-500">{t("empty")}</div>}
					{shown.map((it, i) => {
						const head = it.group !== last ? t(it.group) : null;
						last = it.group;
						return (
							<div key={it.id}>
								{head && <div className="px-3 pt-2 pb-1 text-xs font-semibold text-ink-500">{head}</div>}
								<button
									type="button"
									onClick={it.run}
									onMouseMove={() => setIndex(i)}
									className={clsx("cmd-row relative flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm max-md:min-h-11", i === index ? "is-active" : "", i === index ? "bg-[rgb(var(--hair)/0.08)] text-ink-100" : "text-ink-300")}
								>
									<it.icon className="size-4 shrink-0 text-ink-400" />
									<span className="min-w-0 flex-1 truncate">{it.label}</span>
									{it.hint && <span className="shrink-0 text-xs text-ink-500">{it.hint}</span>}
									{i === index && <CornerDownLeft className="size-3.5 shrink-0 text-ink-500" />}
								</button>
							</div>
						);
					})}
				</div>
				<div className="border-t hairline px-4 py-2 text-xs text-ink-500 max-md:hidden">{t("hint")}</div>
			</div>
		</div>
	);
}
