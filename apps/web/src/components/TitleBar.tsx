import clsx from "clsx";
import { Code, ExternalLink, FolderOpen, FolderTree, FileDiff, GitBranch, Globe, Minus, PanelLeft, PanelRight, PanelRightClose, PanelRightOpen, Square, SquareTerminal, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BranchPicker } from "./BranchPicker.tsx";
import { isDesktopShell, isLoopbackHost, isMac } from "../lib/backend.ts";
import { localizeError } from "../lib/errors.ts";
import { defineMessages, useT } from "../lib/i18n.ts";
import { call, NO_SUBAGENTS, pluginActive, toggleSubagentPanel, toggleWorkbenchKind, toggleWorkbenchPanel, useStore } from "../lib/store.ts";
import { TURN_DONE_EVENT } from "../lib/notify.ts";
import { Flame } from "./ui.tsx";

/** The brand flame burns brighter while the agent works and flares once when a turn finishes. */
function BrandFlame({ live }: { live: boolean }) {
	const [flare, setFlare] = useState(0);
	useEffect(() => {
		const on = () => setFlare((n) => n + 1);
		window.addEventListener(TURN_DONE_EVENT, on);
		return () => window.removeEventListener(TURN_DONE_EVENT, on);
	}, []);
	return (
		<span key={flare} className={clsx("brand-flame pointer-events-none relative grid place-items-center", live && "is-live", flare > 0 && "is-flare")}>
			<Flame className="size-5" />
		</span>
	);
}

const M = defineMessages({
	zh: {
		changes: "文件变更",
		changesN: "审查本对话修改的 {n} 个文件",
		changesNone: "本对话还没有未提交的文件变更",
		terminal: "终端",
		browser: "内置浏览器",
		folder: "文件夹",
		foldClose: "收起侧边栏",
		foldOpen: "展开侧边栏",
		subagents: "子代理",
		toggleSidebar: "切换侧栏",
		minimize: "最小化",
		maximize: "最大化",
		close: "关闭",
		newChat: "新会话",
		knowledge: "知识库",
		memory: "记忆",
		settings: "设置",
		openIn: "在其他应用中打开",
	},
	en: {
		changes: "File changes",
		changesN: "Review the {n} files changed in this chat",
		changesNone: "No uncommitted file changes in this chat yet",
		terminal: "Terminal",
		browser: "Built-in browser",
		folder: "Folder",
		foldClose: "Collapse side panel",
		foldOpen: "Expand side panel",
		subagents: "Subagents",
		toggleSidebar: "Toggle sidebar",
		minimize: "Minimize",
		maximize: "Maximize",
		close: "Close",
		newChat: "New chat",
		knowledge: "Knowledge",
		memory: "Memory",
		settings: "Settings",
		openIn: "Open in…",
	},
});

export function usePopover() {
	const [open, setOpen] = useState(false);
	const ref = useRef<HTMLDivElement>(null);
	useEffect(() => {
		if (!open) return;
		const close = (e: MouseEvent) => {
			const target = e.target as Element;
			// Menus portalled to <body> (FloatingMenu) live outside `ref` but belong to it.
			if (!ref.current?.contains(target) && !target.closest?.("[data-floating-menu]")) setOpen(false);
		};
		const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
		document.addEventListener("mousedown", close);
		document.addEventListener("keydown", esc);
		return () => {
			document.removeEventListener("mousedown", close);
			document.removeEventListener("keydown", esc);
		};
	}, [open]);
	return { open, setOpen, ref };
}

function SubagentToggle() {
	const t = useT(M);
	const open = useStore((s) => s.subagentUi.open);
	const count = useStore((s) => (s.session?.subagents ?? NO_SUBAGENTS).length);
	const live = useStore((s) => (s.session?.subagents ?? NO_SUBAGENTS).some((r) => r.state === "running" || r.state === "queued"));
	// Nothing to show until the conversation has used a subagent.
	if (count === 0) return null;
	return (
		<button
			type="button"
			onClick={toggleSubagentPanel}
			aria-pressed={open}
			className={clsx("relative rounded-lg p-1.5 hover:bg-[rgb(var(--hair)/0.08)] max-md:p-2.5", open ? "bg-ember-500/12 text-ember-400" : "text-ink-400 hover:text-ink-100")}
			title={t("subagents")}
			aria-label={t("subagents")}
		>
			<PanelRight className="size-4" />
			{live && <span className="absolute top-1 right-1 size-1.5 rounded-full bg-ember-400" />}
		</button>
	);
}

/** Folds the whole side panel (files, shell, browser) away and back, keeping every tab. */
function WorkbenchFold() {
	const t = useT(M);
	const has = useStore((s) => s.workbench.tabs.length > 0);
	const collapsed = useStore((s) => s.workbench.collapsed ?? false);
	if (!has) return null;
	const Icon = collapsed ? PanelRightOpen : PanelRightClose;
	return (
		<button
			type="button"
			onClick={toggleWorkbenchPanel}
			aria-pressed={!collapsed}
			className={clsx("rounded-lg p-1.5 hover:bg-[rgb(var(--hair)/0.08)] max-md:p-2.5", collapsed ? "text-ink-400 hover:text-ink-100" : "bg-ember-500/12 text-ember-400")}
			title={collapsed ? t("foldOpen") : t("foldClose")}
			aria-label={collapsed ? t("foldOpen") : t("foldClose")}
		>
			<Icon className="size-4" />
		</button>
	);
}

function TerminalToggle() {
	const t = useT(M);
	const enabled = useStore((s) => pluginActive(s.plugins, "terminal"));
	const open = useStore((s) => !s.workbench.collapsed && s.workbench.tabs.some((x) => x.id === s.workbench.active && x.kind === "terminal"));
	const cwd = useStore((s) => s.session?.cwd ?? "");
	if (!enabled) return null;
	return (
		<button
			type="button"
			onClick={() => toggleWorkbenchKind("terminal", cwd)}
			aria-pressed={open}
			className={clsx("rounded-lg p-1.5 hover:bg-[rgb(var(--hair)/0.08)] max-md:p-2.5", open ? "bg-ember-500/12 text-ember-400" : "text-ink-400 hover:text-ink-100")}
			title={t("terminal")}
			aria-label={t("terminal")}
		>
			<SquareTerminal className="size-4" />
		</button>
	);
}

function BrowserToggle() {
	const t = useT(M);
	const enabled = useStore((s) => pluginActive(s.plugins, "browser") && pluginActive(s.plugins, "workbench"));
	const open = useStore((s) => !s.workbench.collapsed && s.workbench.tabs.some((x) => x.id === s.workbench.active && x.kind === "browser"));
	const cwd = useStore((s) => s.session?.cwd ?? "");
	if (!enabled) return null;
	return (
		<button
			type="button"
			onClick={() => toggleWorkbenchKind("browser", cwd)}
			aria-pressed={open}
			className={clsx("rounded-lg p-1.5 hover:bg-[rgb(var(--hair)/0.08)] max-md:p-2.5", open ? "bg-ember-500/12 text-ember-400" : "text-ink-400 hover:text-ink-100")}
			title={t("browser")}
			aria-label={t("browser")}
		>
			<Globe className="size-4" />
		</button>
	);
}

function FolderToggle() {
	const t = useT(M);
	const enabled = useStore((s) => pluginActive(s.plugins, "folder"));
	const open = useStore((s) => !s.workbench.collapsed && s.workbench.tabs.some((x) => x.id === s.workbench.active && x.kind === "folder"));
	const cwd = useStore((s) => s.session?.cwd ?? "");
	if (!enabled) return null;
	return (
		<button
			type="button"
			onClick={() => toggleWorkbenchKind("folder", cwd)}
			aria-pressed={open}
			className={clsx("rounded-lg p-1.5 hover:bg-[rgb(var(--hair)/0.08)] max-md:p-2.5", open ? "bg-ember-500/12 text-ember-400" : "text-ink-400 hover:text-ink-100")}
			title={t("folder")}
			aria-label={t("folder")}
		>
			<FolderTree className="size-4" />
		</button>
	);
}

/** Hands the workspace folder to the file manager or an installed editor. Only offered when the server is this machine. */
function OpenInMenu() {
	const t = useT(M);
	const client = useStore((s) => s.client);
	const path = useStore((s) => s.workspaces.find((w) => w.id === s.session?.workspaceId)?.path);
	const local = client ? isLoopbackHost(client.target.httpBase) : false;
	const { open, setOpen, ref } = usePopover();
	const [apps, setApps] = useState<{ id: string; label: string }[]>([]);

	useEffect(() => {
		if (open && local) void call((c) => c.rpc("system.apps", {})).then((list) => list && setApps(list));
	}, [open, local]);

	if (!local || !path) return null;
	return (
		<div ref={ref} className="relative">
			<button type="button" onClick={() => setOpen(!open)} className="rounded-md p-1.5 text-ink-400 hover:bg-ink-800 hover:text-ink-100" title={t("openIn")} aria-label={t("openIn")}>
				<ExternalLink className="size-4" />
			</button>
			{open && (
				<div className="absolute top-full right-0 z-40 mt-2 w-52 animate-rise sheen rounded-xl border border-ink-700 bg-pop p-1.5">
					<div className="px-2.5 pt-1 pb-1.5 text-xs font-semibold tracking-wide text-ink-500">{t("openIn")}</div>
					{apps.map((a) => (
						<button
							key={a.id}
							type="button"
							onClick={async () => {
								setOpen(false);
								await call((c) => c.rpc("system.openIn", { app: a.id, path }));
							}}
							className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-ink-200 hover:bg-ink-800"
						>
							{a.id === "files" ? <FolderOpen className="size-4 text-ink-400" /> : <Code className="size-4 text-ink-400" />}
							{localizeError(a.label)}
						</button>
					))}
				</div>
			)}
		</div>
	);
}

/** Opens the review of this chat's edited files; the count comes from the changes strip above the composer. */
function ChangesToggle() {
	const t = useT(M);
	const [n, setN] = useState(0);
	useEffect(() => {
		const on = (e: Event) => setN(Number((e as CustomEvent).detail) || 0);
		window.addEventListener("prom:changes", on);
		return () => window.removeEventListener("prom:changes", on);
	}, []);
	return (
		<button
			type="button"
			disabled={n === 0}
			onClick={() => window.dispatchEvent(new Event("prom:review"))}
			title={n > 0 ? t("changesN", { n }) : t("changesNone")}
			aria-label={t("changes")}
			className="relative rounded-lg p-1.5 text-ink-400 hover:bg-[rgb(var(--hair)/0.08)] hover:text-ink-100 disabled:opacity-40 disabled:hover:bg-transparent max-md:p-2.5"
		>
			<FileDiff className="size-4" />
			{n > 0 && <span className="absolute -top-0.5 -right-0.5 grid min-w-4 place-items-center rounded-full bg-ember-500 px-1 text-[10px] leading-4 font-medium text-white">{n}</span>}
		</button>
	);
}

function SessionTools() {
	const session = useStore((s) => s.session);
	if (!session) return null;
	return (
		<div className="flex items-center gap-1">
			{Object.entries(session.statuses).map(([k, v]) => (
				<span key={k} className="hidden rounded-md bg-ink-850 px-2 py-0.5 font-mono text-[11px] text-ink-400 md:inline">
					{v}
				</span>
			))}
			<ChangesToggle />
			<OpenInMenu />
			<FolderToggle />
			<TerminalToggle />
			<BrowserToggle />
			<WorkbenchFold />
			<SubagentToggle />
		</div>
	);
}

/** macOS: red / yellow / green dots on the left; their glyphs appear while the pointer is over the group. */
function TrafficLights() {
	const t = useT(M);
	const act = async (op: "minimize" | "toggleMaximize" | "close") => {
		const { getCurrentWindow } = await import("@tauri-apps/api/window");
		await getCurrentWindow()[op]();
	};
	const dot = "grid size-3 place-items-center rounded-full text-black/60 [&>svg]:size-2 [&>svg]:opacity-0 group-hover/tl:[&>svg]:opacity-100";
	return (
		<div className="group/tl mr-1 ml-2 flex items-center gap-2 px-1" data-no-drag>
			<button type="button" className={clsx(dot, "bg-[#ff5f57]")} onClick={() => void act("close")} aria-label={t("close")} title={t("close")}>
				<X strokeWidth={3.5} />
			</button>
			<button type="button" className={clsx(dot, "bg-[#febc2e]")} onClick={() => void act("minimize")} aria-label={t("minimize")} title={t("minimize")}>
				<Minus strokeWidth={3.5} />
			</button>
			<button type="button" className={clsx(dot, "bg-[#28c840]")} onClick={() => void act("toggleMaximize")} aria-label={t("maximize")} title={t("maximize")}>
				<Square strokeWidth={3.5} />
			</button>
		</div>
	);
}

function WindowControls() {
	const t = useT(M);
	const act = async (op: "minimize" | "toggleMaximize" | "close") => {
		const { getCurrentWindow } = await import("@tauri-apps/api/window");
		await getCurrentWindow()[op]();
	};
	const base = "grid h-full w-11 place-items-center text-ink-400 transition-colors";
	return (
		<div className="ml-1 flex h-full items-stretch">
			<button type="button" className={clsx(base, "hover:bg-ink-800 hover:text-ink-100")} onClick={() => void act("minimize")} aria-label={t("minimize")}>
				<Minus className="size-4" />
			</button>
			<button type="button" className={clsx(base, "hover:bg-ink-800 hover:text-ink-100")} onClick={() => void act("toggleMaximize")} aria-label={t("maximize")}>
				<Square className="size-3" />
			</button>
			<button type="button" className={clsx(base, "hover:bg-rose-500 hover:text-white")} onClick={() => void act("close")} aria-label={t("close")}>
				<X className="size-4" />
			</button>
		</div>
	);
}

export function TitleBar({ onToggleSidebar, bare }: { onToggleSidebar?: () => void; bare?: boolean }) {
	const t = useT(M);
	const session = useStore((s) => s.session);
	const workspaces = useStore((s) => s.workspaces);
	const title = useStore((s) => s.title);
	const summary = useStore((s) => s.sessions.find((x) => x.id === s.session?.id));
	const desktop = isDesktopShell();
	const mac = isMac();
	const ws = workspaces.find((w) => w.id === session?.workspaceId);
	const firstUser = session?.messages.find((m) => m.role === "user");
	const firstText = firstUser ? (typeof firstUser.content === "string" ? firstUser.content : firstUser.content.map((c) => (c.type === "text" ? c.text : "")).join("")).replace(/^<skill name="([^"]*)"[^>]*>[\s\S]*?<\/skill>\s*/, "/skill:$1 ") : "";
	// The chat's own name first; the runtime-set window title tracks the latest prompt, so it only fills in when nothing else names the chat. The server's first message beats the loaded page, which may start mid-chat.
	const name = session?.name || summary?.name || localizeError(summary?.firstMessage ?? "").replace(/\s+/g, " ").slice(0, 60) || firstText.trim().replace(/\s+/g, " ").slice(0, 60) || title || t("newChat");

	let heading: React.ReactNode = null;
	if (bare) {
		heading = null;
	} else {
		const branch = session?.worktree?.branch;
		const plain = Boolean(ws) && !session?.worktree;
		heading = (
			<span className="flex min-w-0 items-center gap-1.5 text-[13.5px]" data-tauri-drag-region>
				{ws && (
					<>
						<span className="shrink-0 text-ink-400 max-sm:hidden" title={ws.path} data-tauri-drag-region>
							{ws.name}
						</span>
						<span className="shrink-0 text-ink-600 max-sm:hidden" data-tauri-drag-region>
							/
						</span>
					</>
				)}
				<span className="truncate font-semibold text-ink-100" title={name} data-tauri-drag-region>
					{name}
				</span>
				{plain && <BranchPicker down />}
				{branch && (
					<span className="flex shrink-0 items-center gap-1 rounded-full bg-ink-800 px-2 py-0.5 font-mono text-[11px] text-ink-400 max-sm:hidden" data-tauri-drag-region>
						<GitBranch className="size-3" />
						{branch}
					</span>
				)}
			</span>
		);
	}

	return (
		<header className="titlebar glass relative z-30 flex min-h-11 shrink-0 items-center gap-2 pl-2" data-tauri-drag-region>
			{mac && <TrafficLights />}
			{onToggleSidebar && (
				<button type="button" onClick={onToggleSidebar} className="rounded-md p-1.5 text-ink-400 hover:bg-ink-800 hover:text-ink-100 max-md:p-2.5" aria-label={t("toggleSidebar")}>
					<PanelLeft className="size-4" />
				</button>
			)}
			<span className="flex items-center gap-1.5 pr-2 pl-1" data-tauri-drag-region>
				{bare && <BrandFlame live={Boolean(session?.isStreaming)} />}
				{bare && <span className="pointer-events-none font-display text-sm font-semibold tracking-tight max-sm:hidden">Prometheus</span>}
			</span>
			<div className="flex min-w-0 flex-1 items-center gap-2 self-stretch px-1" data-tauri-drag-region>
				{heading}
			</div>
			{!bare && <SessionTools />}
			{desktop && !mac ? <WindowControls /> : <span className="w-2" />}
		</header>
	);
}
