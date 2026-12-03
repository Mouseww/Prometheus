import type { ChatMessage } from "@bambao/protocol";
import clsx from "clsx";
import { Code, Ellipsis, Share2, ExternalLink, FolderOpen, FolderTree, FileDiff, GitBranch, List, Globe, MessageCircleQuestion, Minus, PanelLeft, PanelRight, PanelRightClose, PanelRightOpen, Square, SquareTerminal, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BranchPicker } from "./BranchPicker.tsx";
import { isDesktopShell, isLoopbackHost, isMac } from "../lib/backend.ts";
import { localizeError } from "../lib/errors.ts";
import { defineMessages, useT } from "../lib/i18n.ts";
import { requestReview } from "../lib/sessionChanges.ts";
import { openFolderInFiles } from "../lib/native.ts";
import { call, NO_SUBAGENTS, openFolderTab, pluginActive, toggleSubagentPanel, toggleWorkbenchKind, toggleWorkbenchPanel, useSessionPick, useStore } from "../lib/store.ts";
import { TURN_DONE_EVENT } from "../lib/notify.ts";
import { SpaceSwitcher } from "./SpaceSwitcher.tsx";
import { BrandMark } from "./ui.tsx";
import { ShareDialog } from "./share/ShareDialog.tsx";
import { setPrefs, usePrefs } from "../lib/prefs.ts";

/** The brand mark glows while the agent works and pops once when a turn finishes. */
function LiveBrandMark({ live, className = "size-5 max-md:size-6" }: { live: boolean; className?: string }) {
	const [flare, setFlare] = useState(0);
	useEffect(() => {
		const on = () => setFlare((n) => n + 1);
		window.addEventListener(TURN_DONE_EVENT, on);
		return () => window.removeEventListener(TURN_DONE_EVENT, on);
	}, []);
	return (
		<span key={flare} className={clsx("brand-mark pointer-events-none relative grid place-items-center", live && "is-live", flare > 0 && "is-flare")}>
			<BrandMark className={className} />
		</span>
	);
}

const M = defineMessages({
	zh: {
		changes: "文件变更",
		showPanel: "显示会话侧栏",
		hidePanel: "隐藏会话侧栏",
		changesN: "审查本对话修改的 {n} 个文件",
		changesNone: "本对话还没有未提交的文件变更",
		terminal: "终端",
		ask: "问一下：基于这段对话回答，不进对话 (Ctrl+J)",
		browser: "内置浏览器",
		folder: "文件夹",
		foldClose: "收起侧边栏",
		foldOpen: "展开侧边栏",
		subagents: "子代理",
		toggleSidebar: "切换侧栏",
		worktreeHint: "独立工作树：这个对话在自己的 git 分支里改文件，不影响主目录",
		minimize: "最小化",
		maximize: "最大化",
		close: "关闭",
		newChat: "新会话",
		groups: "群组",
		knowledge: "知识库",
		memory: "记忆",
		settings: "设置",
		openIn: "在其他应用中打开",
		more: "更多",
		calm: "简洁",
		detailed: "详细",
		share: "分享",
		running: "运行中",
		thinkingOn: "详细视图：正在显示思考和全部步骤（点击切回简洁）",
		thinkingOff: "切换到详细视图，查看思考过程和全部步骤",
	},
	en: {
		changes: "File changes",
		showPanel: "Show session panel",
		hidePanel: "Hide session panel",
		changesN: "Review the {n} files changed in this chat",
		changesNone: "No uncommitted file changes in this chat yet",
		terminal: "Terminal",
		ask: "Ask about this conversation without adding to it (Ctrl+J)",
		browser: "Built-in browser",
		folder: "Folder",
		foldClose: "Collapse side panel",
		foldOpen: "Expand side panel",
		subagents: "Subagents",
		toggleSidebar: "Toggle sidebar",
		worktreeHint: "Own worktree: this chat edits files on its own git branch, leaving the main folder alone",
		minimize: "Minimize",
		maximize: "Maximize",
		close: "Close",
		newChat: "New chat",
		groups: "Groups",
		knowledge: "Knowledge",
		memory: "Memory",
		settings: "Settings",
		openIn: "Open in…",
		more: "More",
		calm: "Calm",
		detailed: "Detailed",
		share: "Share",
		running: "Running",
		thinkingOn: "Detailed view: showing thinking and every step (click for the calm view)",
		thinkingOff: "Switch to the detailed view to see thinking and every step",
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

/** 问一下: the side thread of the conversation (also Ctrl/Cmd+J and /btw). */
function AskToggle() {
	const t = useT(M);
	const open = useStore((s) => !s.workbench.collapsed && s.workbench.tabs.some((x) => x.id === s.workbench.active && x.kind === "ask"));
	const cwd = useStore((s) => s.session?.cwd ?? "");
	return (
		<button
			type="button"
			onClick={() => toggleWorkbenchKind("ask", cwd)}
			aria-pressed={open}
			className={clsx("rounded-lg p-1.5 hover:bg-[rgb(var(--hair)/0.08)] max-md:p-2.5", open ? "bg-ember-500/12 text-ember-400" : "text-ink-400 hover:text-ink-100")}
			title={t("ask")}
			aria-label={t("ask")}
		>
			<MessageCircleQuestion className="size-4" />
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
								// On the phone the host cannot start a file manager; the shell does, and the host call stays for editors.
									if (a.id === "files" && openFolderInFiles(path)) return;
									if (a.id === "files" && window.BambaoHost) return void openFolderTab(path);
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
function SessionPanelToggle() {
	const t = useT(M);
	const open = usePrefs((p) => p.sessionPanel);
	return (
		<button
			type="button"
			onClick={() => setPrefs({ sessionPanel: !open })}
			aria-pressed={open}
			title={open ? t("hidePanel") : t("showPanel")}
			aria-label={open ? t("hidePanel") : t("showPanel")}
			className={clsx("rounded-lg p-1.5 hover:bg-[rgb(var(--hair)/0.08)] hover:text-ink-100 max-md:p-2.5", open ? "bg-[rgb(var(--hair)/0.1)] text-ink-100" : "text-ink-400")}
		>
			<List className="size-4" />
		</button>
	);
}

function ChangesToggle() {
	const t = useT(M);
	const [n, setN] = useState(0);
	useEffect(() => {
		const on = (e: Event) => setN(Number((e as CustomEvent).detail) || 0);
		window.addEventListener("prom:changes", on);
		return () => window.removeEventListener("prom:changes", on);
	}, []);
	// Opens the changes tab beside the chat; pressed again while it is in front, folds the side panel like the other tabs.
	const open = useStore((s) => !s.workbench.collapsed && s.workbench.tabs.some((x) => x.id === s.workbench.active && x.kind === "changes"));
	return (
		<button
			type="button"
			disabled={n === 0}
			onClick={() => (open ? toggleWorkbenchPanel() : requestReview())}
			aria-pressed={open}
			title={n > 0 ? t("changesN", { n }) : t("changesNone")}
			aria-label={t("changes")}
			className={clsx(
				"relative rounded-lg p-1.5 hover:bg-[rgb(var(--hair)/0.08)] disabled:opacity-40 disabled:hover:bg-transparent max-md:p-2.5",
				open ? "bg-ember-500/12 text-ember-400" : "text-ink-400 hover:text-ink-100",
			)}
		>
			<FileDiff className="size-4" />
			{n > 0 && <span className="absolute top-0 right-0 grid min-w-3.5 place-items-center rounded-full bg-ember-500 px-1 text-xs leading-4 font-medium text-white">{n}</span>}
		</button>
	);
}

/**
 * The less common tools sit behind one button so the bar stays quiet. On a phone the panel toggles join them (`PHONE_ONLY`),
 * so the chat title keeps the room; running subagents then mark this button instead of their own.
 */
function MoreTools() {
	const t = useT(M);
	const { open, setOpen, ref } = usePopover();
	const subagentsLive = useStore((s) => (s.session?.subagents ?? NO_SUBAGENTS).some((r) => r.state === "running" || r.state === "queued"));
	return (
		<div ref={ref} className="relative">
			<button
				type="button"
				onClick={() => setOpen(!open)}
				aria-expanded={open}
				title={t("more")}
				aria-label={t("more")}
				className={clsx("relative rounded-lg p-1.5 hover:bg-[rgb(var(--hair)/0.08)] max-md:p-2.5", open ? "bg-ink-800 text-ink-100" : "text-ink-400 hover:text-ink-100")}
			>
				<Ellipsis className="size-4" />
				{subagentsLive && <span className="absolute top-1 right-1 size-1.5 rounded-full bg-ember-400 md:hidden" />}
			</button>
			{open && (
				<div className="absolute top-full right-0 z-40 mt-2 flex animate-rise items-center gap-1 rounded-xl border border-ink-700 bg-pop p-1.5 sheen">
					<span className={PHONE_ONLY}>
						<AskToggle />
						<SessionPanelToggle />
						<PanelToggles />
					</span>
					<OpenInMenu />
					<FolderToggle />
					<BrowserToggle />
				</div>
			)}
		</div>
	);
}

/** Shown only below the `md` breakpoint (phones), or only from it up; `contents` keeps the children in the parent's row. */
const PHONE_ONLY = "contents md:hidden";
const WIDE_ONLY = "contents max-md:hidden";

/** The toggles that sit in the title bar's capsule on a wide screen and in the "more" menu on a phone. */
function PanelToggles() {
	return (
		<>
			<TerminalToggle />
			<WorkbenchFold />
			<SubagentToggle />
		</>
	);
}

/** Calm or detailed: whether thinking and every step of a finished turn are shown. Words, not an icon, so it reads at a glance. */
function ViewSwitch() {
	const t = useT(M);
	const detailed = usePrefs((p) => p.showThinking);
	const seg = (on: boolean) => clsx("h-7 rounded-md px-3 text-xs transition-colors", on ? "bg-pop text-ink-100 shadow-[0_1px_2px_rgb(0_0_0/0.1)]" : "text-ink-400 hover:text-ink-100");
	return (
		<div role="radiogroup" className="flex h-8 items-center rounded-[10px] bg-ink-850 p-0.5 max-sm:hidden" title={detailed ? t("thinkingOn") : t("thinkingOff")}>
			<button type="button" role="radio" aria-checked={!detailed} onClick={() => setPrefs({ showThinking: false })} className={seg(!detailed)}>
				{t("calm")}
			</button>
			<button type="button" role="radio" aria-checked={detailed} onClick={() => setPrefs({ showThinking: true })} className={seg(detailed)}>
				{t("detailed")}
			</button>
		</div>
	);
}

const SHARE_FIELDS = ["id", "name"] as const;

/** The open chat shared from the title bar; only where sharing is managed (on the machine itself). */
function ShareButton() {
	const t = useT(M);
	const session = useSessionPick(SHARE_FIELDS);
	const hasMessages = useStore((s) => (s.session?.messages.length ?? 0) > 0);
	const canShare = useStore((s) => s.client?.local ?? false);
	const [open, setOpen] = useState(false);
	if (!session || !canShare || !hasMessages) return null;
	return (
		<>
			<button type="button" onClick={() => setOpen(true)} className="flex h-8 items-center gap-1.5 rounded-[10px] border border-ink-700 px-3 text-sm font-medium text-ink-100 transition-colors hover:bg-ink-800 max-md:hidden">
				<Share2 className="size-3.5" />
				{t("share")}
			</button>
			{open && <ShareDialog scope={{ kind: "session", sessionId: session.id }} name={session.name || t("newChat")} onClose={() => setOpen(false)} />}
		</>
	);
}

function SessionTools() {
	const statuses = useStore((s) => s.session?.statuses);
	if (!statuses) return null;
	return (
		<div className="flex items-center gap-2">
			{Object.entries(statuses).map(([k, v]) => (
				<span key={k} className="hidden rounded-md bg-ink-850 px-2 py-0.5 font-mono text-xs text-ink-400 md:inline">
					{v}
				</span>
			))}
			<ViewSwitch />
			{/* The tools as one capsule, so they read as a toolbar rather than loose icons. On a phone only the changes (with their
			    count) and "more" stay here; the rest move into that menu so the chat title is not squeezed to a single character. */}
			<div className="flex h-8 items-center gap-0.5 rounded-[10px] bg-ink-850 p-0.5">
				<span className={WIDE_ONLY}>
					<AskToggle />
					<SessionPanelToggle />
				</span>
				<ChangesToggle />
				<span className={WIDE_ONLY}>
					<PanelToggles />
				</span>
				<MoreTools />
			</div>
			<ShareButton />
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

/** The top of the sidebar: brand and the fold button, level with the title bar beside it. Holds the macOS traffic lights' room. */
export function SidebarHeader({ onToggleSidebar }: { onToggleSidebar: () => void }) {
	const t = useT(M);
	const live = useStore((s) => Boolean(s.session?.isStreaming));
	const hasAssistant = useStore((s) => Boolean(s.assistant));
	return (
		<div className="titlebar glass box-content flex h-11 shrink-0 items-center gap-2 border-r hairline pr-2 pl-3" data-tauri-drag-region>
			{isMac() && <span className="mac-lights w-[56px] shrink-0" data-tauri-drag-region />}
			<span className="flex min-w-0 flex-1 items-center gap-2" data-tauri-drag-region>
				<LiveBrandMark live={live} className="size-[18px] shrink-0 max-md:size-6" />
				<span className="pointer-events-none truncate font-display text-sm font-semibold tracking-tight max-md:text-lg">Bambao</span>
			</span>
			{hasAssistant && <SpaceSwitcher />}
			<button type="button" onClick={onToggleSidebar} className="rounded-md p-1.5 text-ink-400 hover:bg-ink-800 hover:text-ink-100" aria-label={t("toggleSidebar")} title={t("toggleSidebar")}>
				<PanelLeft className="size-4" />
			</button>
		</div>
	);
}

const TITLE_FIELDS = ["id", "name", "workspaceId", "worktree", "isStreaming"] as const;

/** The first user prompt as plain text (a leading skill block shown as `/skill:name`); "" when there is none. */
function firstPromptText(messages: readonly ChatMessage[] | undefined): string {
	const first = messages?.find((m) => m.role === "user");
	if (!first || first.role !== "user") return "";
	const raw = typeof first.content === "string" ? first.content : first.content.map((c) => (c.type === "text" ? c.text : "")).join("");
	return raw.replace(/^<skill name="([^"]*)"[^>]*>[\s\S]*?<\/skill>\s*/, "/skill:$1 ");
}

export function TitleBar({ onToggleSidebar, bare, sidebarShown = false }: { onToggleSidebar?: () => void; bare?: boolean; /** The sidebar has its own header with the fold button (and the traffic-lights room), so this bar skips both. */ sidebarShown?: boolean }) {
	const t = useT(M);
	const session = useSessionPick(TITLE_FIELDS);
	// The first prompt as text, derived in the selector so streamed frames (new message arrays) do not re-render the bar.
	const firstText = useStore((s) => firstPromptText(s.session?.messages));
	const workspaces = useStore((s) => s.workspaces);
	const title = useStore((s) => s.title);
	const summary = useStore((s) => s.sessions.find((x) => x.id === s.session?.id));
	const desktop = isDesktopShell();
	const mac = isMac();
	// The groups page is not the open chat: name the page and leave the chat's project out.
	const onGroups = useStore((s) => s.view === "groups");
	const ws = onGroups ? undefined : workspaces.find((w) => w.id === session?.workspaceId);
	// The chat's own name first; the runtime-set window title tracks the latest prompt, so it only fills in when nothing else names the chat. The server's first message beats the loaded page, which may start mid-chat.
	const chatName = session?.name || summary?.name || localizeError(summary?.firstMessage ?? "").replace(/\s+/g, " ").slice(0, 60) || firstText.trim().replace(/\s+/g, " ").slice(0, 60) || title || t("newChat");
	const name = onGroups ? t("groups") : chatName;

	let heading: React.ReactNode = null;
	if (bare) {
		heading = null;
	} else {
		const branch = session?.worktree?.branch;
		const plain = Boolean(ws) && !session?.worktree;
		heading = (
			<span className="flex min-w-0 items-center gap-1.5 text-sm" data-tauri-drag-region>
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
				{!onGroups && session?.isStreaming && <span className="size-2 shrink-0 animate-breathe rounded-full bg-ember-500 shadow-[0_0_0_3px_rgb(var(--glow)/0.15)]" title={t("running")} data-tauri-drag-region />}
				{/* No 40vw cap on a phone: there the title is the only thing left in this row. */}
				<span className="max-w-[min(26rem,40vw)] truncate font-semibold text-ink-100 max-sm:max-w-none" title={name} data-tauri-drag-region>
					{name}
				</span>
				{/* On a phone the branch is picked from the run settings under the composer, like the branch chip below hides. */}
				{plain && (
					<span className="contents max-sm:hidden">
						<BranchPicker down />
					</span>
				)}
				{branch && (
					<span className="flex shrink-0 items-center gap-1 rounded-full bg-ember-500/15 px-2 py-0.5 font-mono text-xs text-ember-400 max-sm:hidden" title={t("worktreeHint")} data-tauri-drag-region>
						<GitBranch className="size-3" />
						{branch}
					</span>
				)}
			</span>
		);
	}

	return (
		<header className="titlebar glass relative z-30 flex min-h-11 shrink-0 items-center gap-2 pl-2" data-tauri-drag-region>
			{/* macOS draws its own traffic lights over this bar (titleBarStyle Overlay); leave them room. */}
			{mac && !sidebarShown && <span className="mac-lights w-[68px] shrink-0" data-tauri-drag-region />}
			{onToggleSidebar && !sidebarShown && (
				<button type="button" onClick={onToggleSidebar} className="rounded-md p-1.5 text-ink-400 hover:bg-ink-800 hover:text-ink-100 max-md:p-2.5" aria-label={t("toggleSidebar")}>
					<PanelLeft className="size-4" />
				</button>
			)}
			{/* Empty unless bare; on a phone that empty gap was taken from the chat title. */}
			<span className={clsx("flex items-center gap-1.5 pr-2 pl-1", !bare && "max-md:hidden")} data-tauri-drag-region>
				{bare && <LiveBrandMark live={Boolean(session?.isStreaming)} />}
				{bare && <span className="pointer-events-none font-display text-sm font-semibold tracking-tight max-sm:hidden max-md:text-lg">Bambao</span>}
			</span>
			<div className="flex min-w-0 flex-1 items-center gap-2 self-stretch px-1" data-tauri-drag-region>
				{heading}
			</div>
			{!bare && !onGroups && <SessionTools />}
			{desktop && !mac ? <WindowControls /> : <span className="w-2" />}
		</header>
	);
}
