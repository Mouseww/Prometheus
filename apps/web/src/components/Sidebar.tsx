import clsx from "clsx";
import { sessionSpace } from "../lib/spaces.ts";
import { Collapse, BrandMark } from "./ui.tsx";
import { confirmDialog, promptDialog } from "../lib/dialogs.ts";
import {
	Archive,
	ArchiveRestore,
	AlarmClock,
	Workflow,
	BookOpen,
	Brain,
	ChevronDown,
	ChevronUp,
	Ellipsis,
	ChevronRight,
	ChevronsDownUp,
	FolderOpen,
	FolderSearch,
	FolderPlus,
	GitBranch,
	Home,
	Users,
	LoaderCircle,
	
	MoreHorizontal,
	Pencil,
	Plug,
	Plus,
	PuzzleIcon,
	Search,
	Share2,
	SquarePen,
	Trash2,
	X,
} from "lucide-react";
import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { PanelInfo, SessionSummary, WorkspaceInfo } from "@bambao/protocol";
import type { BackendTarget } from "../lib/client.ts";
import { localizeError } from "../lib/errors.ts";
import { defineMessages, relativeTime, useT } from "../lib/i18n.ts";
import { usePrefs } from "../lib/prefs.ts";
import { delegationTitle, groupByAge, type AgeGroup, spaceOf } from "../lib/spaces.ts";
import { SidebarAccount } from "./SidebarAccount.tsx";
import {
	archiveSession,
	call,
	deleteSession,
	newChatIn,
	openFolderTab,
	openSession,
	prefetchSession,
	
	pluginActive,
	loadWorkspaceSessions,
	startPersonalChat,
	useSpace,
	renameSession,
	setView,
	openSettings,
	startNewChat,
	useSessionPick,
	useStore,
} from "../lib/store.ts";
import { openPalette } from "./CommandPalette.tsx";
import { WorkspaceFolders } from "./WorkspaceFolders.tsx";
import { ShareDialog } from "./share/ShareDialog.tsx";
import { SharedWithMe } from "./share/SharedWithMe.tsx";
import { usePopover } from "./TitleBar.tsx";
import { openFolderInFiles } from "../lib/native.ts";
import { useIsMobile } from "../lib/viewport.ts";

const M = defineMessages({
	zh: {
		knowledge: "知识库",
		memory: "记忆",
		connectors: "连接器",
		automations: "自动化",
		flows: "流程编排",
		git: "Git",
		settings: "设置",
		searchCommands: "搜索与命令",
		search: "搜索",
		more: "更多",
		moreProjects: "更多项目（{n}）",
		fewerProjects: "收起",
		runningN: "{n} 个运行中",
		askingN: "{n} 个等你回答",
		workspaces: "工作区",
		collapseEvery: "收起全部工作区",
		showMore: "再显示 {n} 条",
		showAll: "展开全部 {n} 条",
		showLess: "收起",
		openFolder: "打开项目目录",
		newChat: "在此工作区新建对话",
		newSession: "新会话",
		startChat: "新对话",
		home: "主页",
		groups: "群组",
		delegated: "委派",
		asking: "等你回答",
		worktreeHint: "独立工作树：这个对话在自己的 git 分支里改文件，不影响主目录",
		mainThread: "Bambao",
		mainThreadHint: "助理的长期对话：它有自己的家，需要时把活派到你的项目里",
		conversations: "对话",
		ageToday: "今天",
		ageWeek: "近 7 天",
		ageEarlier: "更早",
		noConversations: "还没有个人对话，点上面的「新对话」开始",
		messages: "{n} 条",
		archived: "已归档 ({n})",
		rename: "重命名",
		share: "分享…",
		archive: "归档",
		unarchive: "取消归档",
		delete: "删除",
		confirmDelete: "永久删除会话「{name}」？此操作不可撤销。",
		removeWorkspace: "从列表移除",
		confirmRemove: "从列表移除工作区「{name}」？会话文件不会被删除。",
		renameWorkspace: "重命名工作区",
		revealWorkspace: "在文件管理器中打开",
		manageFolders: "管理文件夹",
		empty: "暂无对话",
		disconnect: "断开连接",
		local: "本机",
		noWorkspace: "打开一个项目目录开始对话",
		about: "关于 / 版本",
	},
	en: {
		knowledge: "Knowledge",
		memory: "Memory",
		connectors: "Connectors",
		automations: "Automations",
		flows: "Flows",
		git: "Git",
		settings: "Settings",
		searchCommands: "Search & commands",
		search: "Search",
		more: "More",
		moreProjects: "More projects ({n})",
		fewerProjects: "Show less",
		runningN: "{n} running",
		askingN: "{n} waiting for you",
		workspaces: "Workspaces",
		collapseEvery: "Collapse every workspace",
		showMore: "Show {n} more",
		showAll: "Show all {n}",
		showLess: "Collapse",
		openFolder: "Open project folder",
		newChat: "New chat in this workspace",
		newSession: "New chat",
		startChat: "New chat",
		home: "Home",
		groups: "Groups",
		delegated: "Delegated",
		asking: "Needs you",
		worktreeHint: "Own worktree: this chat edits files on its own git branch, leaving the main folder alone",
		mainThread: "Bambao",
		mainThreadHint: "The assistant's long-running chat: it has a home of its own and hands work to your projects when needed",
		conversations: "Chats",
		ageToday: "Today",
		ageWeek: "Last 7 days",
		ageEarlier: "Earlier",
		noConversations: "No personal chats yet. Press New chat above to start",
		messages: "{n} msgs",
		archived: "Archived ({n})",
		rename: "Rename",
		share: "Share…",
		archive: "Archive",
		unarchive: "Unarchive",
		delete: "Delete",
		confirmDelete: "Permanently delete \"{name}\"? This cannot be undone.",
		removeWorkspace: "Remove from list",
		confirmRemove: "Remove workspace \"{name}\" from the list? Session files are kept.",
		renameWorkspace: "Rename workspace",
		revealWorkspace: "Open in file manager",
		manageFolders: "Manage folders",
		empty: "No chats yet",
		disconnect: "Disconnect",
		local: "Local",
		noWorkspace: "Open a project folder to start",
		about: "About / version",
	},
});

const menuItem = "flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm max-md:py-2.5";

/**
 * Dropdown rendered in a portal with fixed coordinates: the sidebar list scrolls and clips (overflow, Collapse, the mobile drawer's
 * transform), which cut an absolutely positioned menu off. It flips above the button near the bottom edge and stays inside the screen.
 */
function FloatingMenu({ anchor, width, onClose, children }: { anchor: RefObject<HTMLElement | null>; width: number; onClose: () => void; children: ReactNode }) {
	const box = useRef<HTMLDivElement>(null);
	const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
	useLayoutEffect(() => {
		const a = anchor.current?.getBoundingClientRect();
		const h = box.current?.offsetHeight ?? 0;
		if (!a) return;
		const margin = 8;
		const w = Math.min(width, window.innerWidth - margin * 2);
		const left = Math.max(margin, Math.min(a.right - w, window.innerWidth - w - margin));
		const below = a.bottom + 4;
		const top = below + h > window.innerHeight - margin ? Math.max(margin, a.top - 4 - h) : below;
		setPos({ left, top });
	}, [anchor, width]);
	useEffect(() => {
		const close = () => onClose();
		window.addEventListener("resize", close);
		window.addEventListener("scroll", close, true);
		return () => {
			window.removeEventListener("resize", close);
			window.removeEventListener("scroll", close, true);
		};
	}, [onClose]);
	return createPortal(
		<div
			ref={box}
			data-floating-menu
			style={{ position: "fixed", left: pos?.left ?? 0, top: pos?.top ?? 0, width: Math.min(width, window.innerWidth - 16), visibility: pos ? "visible" : "hidden" }}
			className="sheen z-[200] animate-rise rounded-xl border border-ink-700 bg-pop p-1"
			onClick={(e) => e.stopPropagation()}
		>
			{children}
		</div>,
		document.body,
	);
}

function SessionMenu({ s, onRename }: { s: SessionSummary; onRename: () => void }) {
	const t = useT(M);
	const { open, setOpen, ref } = usePopover();
	const [sharing, setSharing] = useState(false);
	// Sharing is managed on the machine itself only (the server refuses share.* from anywhere else).
	const canShare = useStore((st) => st.client?.local ?? false);
	const title = s.name || localizeError(s.firstMessage ?? "") || t("newSession");
	return (
		<div ref={ref} className="relative" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
			<button
				type="button"
				onClick={() => setOpen(!open)}
				className={clsx("rounded p-0.5 text-ink-500 hover:bg-ink-700 hover:text-ink-100 max-md:p-1.5", open ? "opacity-100" : "opacity-0 group-hover:opacity-100 focus:opacity-100 nohover:opacity-100")}
				aria-label="menu"
			>
				<MoreHorizontal className={clsx("size-4", !open && "invisible group-hover:visible focus:visible nohover:visible")} />
			</button>
			{open && (
				<FloatingMenu anchor={ref} width={160} onClose={() => setOpen(false)}>
					<button
						type="button"
						className={clsx(menuItem, "text-ink-200 hover:bg-ink-800")}
						onClick={() => {
							setOpen(false);
							onRename();
						}}
					>
						<Pencil className="size-3.5" /> {t("rename")}
					</button>
					{canShare && (
						<button
							type="button"
							className={clsx(menuItem, "text-ink-200 hover:bg-ink-800")}
							onClick={() => {
								setOpen(false);
								setSharing(true);
							}}
						>
							<Share2 className="size-3.5" /> {t("share")}
						</button>
					)}
					<button
						type="button"
						className={clsx(menuItem, "text-ink-200 hover:bg-ink-800")}
						onClick={() => {
							setOpen(false);
							void archiveSession(s.id, !s.archived);
						}}
					>
						{s.archived ? <ArchiveRestore className="size-3.5" /> : <Archive className="size-3.5" />} {s.archived ? t("unarchive") : t("archive")}
					</button>
					<button
						type="button"
						className={clsx(menuItem, "text-rose-400 hover:bg-rose-400/10")}
						onClick={() => {
							setOpen(false);
							void confirmDialog(t("confirmDelete", { name: title })).then((ok) => { if (ok) void deleteSession(s.id); });
						}}
					>
						<Trash2 className="size-3.5" /> {t("delete")}
					</button>
				</FloatingMenu>
			)}
			{sharing && <ShareDialog scope={{ kind: "session", sessionId: s.id }} name={title} onClose={() => setSharing(false)} />}
		</div>
	);
}

function SessionRow({ s, active: isCurrent }: { s: SessionSummary; active: boolean }) {
	const t = useT(M);
	// On the groups page (or another page) the open chat is not what is on screen: its row must still be clickable and not look selected.
	const onChat = useStore((st) => st.view === "chat");
	const active = isCurrent && onChat;
	const lang = usePrefs((p) => p.lang);
	const [editing, setEditing] = useState(false);
	const [name, setName] = useState("");
	const delegated = useStore((st) => Boolean(st.assistant?.delegated.has(s.id)));
	const asking = useStore((st) => Boolean(st.assistant?.pending.some((q) => q.sessionId === s.id)) || st.uiQueue.some((q) => q.sessionId === s.id && q.request.method === "permission"));
	const title = (delegated ? delegationTitle(s.name) : s.name) || localizeError(s.firstMessage ?? "") || t("newSession");
	// Clicked, contents still on the way (or only the copy from the last visit is shown).
	const mark = useStore((st) => (st.session?.id === s.id ? undefined : st.marks[s.id]));
	const loading = useStore((st) => st.opening?.id === s.id || (st.session?.id === s.id && !!st.session.preview));
	const startRename = () => {
		setName(s.name || localizeError(s.firstMessage ?? "") || "");
		setEditing(true);
	};

	if (editing) {
		return (
			<form
				className="px-1 py-0.5"
				onSubmit={(e) => {
					e.preventDefault();
					setEditing(false);
					if (name.trim() && name.trim() !== s.name) void renameSession(s.id, name.trim());
				}}
			>
				<input
					autoFocus
					value={name}
					onChange={(e) => setName(e.target.value)}
					onBlur={() => setEditing(false)}
					onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
					className="w-full rounded-md border border-ember-500/50 bg-ink-900 px-2 py-1 text-sm text-ink-100 focus:outline-none"
				/>
			</form>
		);
	}

	return (
		<div
			role="button"
			tabIndex={0}
			onClick={() => {
				if (!onChat) setView("chat");
				if (!isCurrent) void openSession(s.id);
			}}
			onKeyDown={(e) => {
				if (e.key !== "Enter") return;
				if (!onChat) setView("chat");
				if (!isCurrent) void openSession(s.id);
			}}
			onPointerEnter={() => !active && prefetchSession(s.id)}
			onFocus={() => !active && prefetchSession(s.id)}
			onDoubleClick={startRename}
			className={clsx(
				"group relative flex cursor-pointer items-center gap-2 rounded-lg py-1.5 pr-1.5 pl-4 transition-colors max-md:min-h-11",
				active ? "bg-[rgb(var(--hair)/0.08)]" : "hover:bg-[rgb(var(--hair)/0.05)]",
				s.archived && "opacity-60",
			)}
		>
			{/* One line: status, title, and the age on the right; the age gives way to the menu button on hover. */}
			<div className="flex min-w-0 flex-1 items-center gap-1.5 text-sm text-ink-200">
				{/* The status sits in the row's left gutter, out of the flow: when it came and went inline (the spinner while a chat opens) the title was pushed right and back. */}
				<span className="pointer-events-none absolute top-1/2 left-1 grid size-3 -translate-y-1/2 place-items-center">
					{loading ? (
						<LoaderCircle className="size-3 animate-spin text-ember-400" />
					) : s.running ? (
						<span className="size-1.5 animate-breathe rounded-full bg-ember-500" />
					) : mark ? (
						<span className={clsx("size-1.5 rounded-full", mark === "error" ? "bg-rose-400" : "bg-moss-400")} />
					) : null}
				</span>
				{s.worktree?.state === "active" && (
					<span className="flex shrink-0" title={`${t("worktreeHint")}
${s.worktree.branch}`}>
						<GitBranch className="size-3.5 text-ember-400" aria-label={s.worktree.branch} />
					</span>
				)}
				{delegated && <span className="shrink-0 rounded bg-ink-800 px-1 text-xs leading-4 text-ink-300">{t("delegated")}</span>}
				{asking && <span className="shrink-0 rounded bg-amber-500/20 px-1 text-xs leading-4 text-amber-300">{t("asking")}</span>}
				<span className="truncate" title={t("messages", { n: s.messageCount })}>
					{title}
				</span>
			</div>
			{/* Touch screens have no hover, so the menu button sits beside the age instead of on top of it.
			    The age is clipped rather than overlapping when the row is narrow: it may lose its left end, never run under the menu. */}
			<div className="relative flex h-6 min-w-0 shrink-0 items-center justify-end overflow-hidden nohover:gap-0.5">
				<span className="min-w-0 truncate whitespace-nowrap text-xs text-ink-500 group-hover:invisible nohover:visible">{relativeTime(s.modified, lang)}</span>
				<div className="absolute inset-y-0 right-0 flex items-center nohover:static nohover:shrink-0">
					<SessionMenu s={s} onRename={startRename} />
				</div>
			</div>
		</div>
	);
}

/**
 * Which workspaces are folded open.
 *
 * Kept in one module-level store rather than per-component state so the choice survives the sidebar
 * re-rendering (it does on every session refresh) and so "collapse all" can reach every group.
 * Only the workspace you are in starts open: everything else would push the rest of the list off
 * screen as soon as it has history.
 */
const EXPANDED_KEY = "bambao.expandedWorkspaces";

function readExpanded(): Set<string> {
	try {
		const raw = JSON.parse(localStorage.getItem(EXPANDED_KEY) ?? "[]") as unknown;
		return new Set(Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string") : []);
	} catch {
		return new Set();
	}
}

const expanded = { ids: readExpanded() };
const expandedListeners = new Set<() => void>();

function writeExpanded(next: Set<string>): void {
	expanded.ids = next;
	try {
		localStorage.setItem(EXPANDED_KEY, JSON.stringify([...next]));
	} catch {
		/* Private mode: the in-memory set still works for this run. */
	}
	for (const fn of expandedListeners) fn();
}

export function collapseAllWorkspaces(): void {
	writeExpanded(new Set());
}

/** Open/closed state of one workspace, with the current chat's workspace forced open. */
function useExpanded(id: string) {
	const [isOpen, setOpen] = useState(() => expanded.ids.has(id));
	useEffect(() => {
		const sync = () => setOpen(expanded.ids.has(id));
		expandedListeners.add(sync);
		return () => {
			expandedListeners.delete(sync);
		};
	}, [id]);
	return {
		isOpen,
		toggle: () => {
			const next = new Set(expanded.ids);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			writeExpanded(next);
		},
		show: () => {
			if (expanded.ids.has(id)) return;
			writeExpanded(new Set([...expanded.ids, id]));
		},
	};
}

/** Folders named by a hash or a long hex id read badly in a list; show "parent/name" instead when the name looks generated. */
function displayName(w: WorkspaceInfo): string {
	if (!/^[0-9a-f]{6,}$/i.test(w.name)) return w.name;
	const parts = w.path.split(/[\\/]+/).filter(Boolean);
	const parent = parts[parts.length - 2];
	return parent && !/^[0-9a-f]{6,}$/i.test(parent) ? `${parent}/${w.name.slice(0, 6)}` : w.name;
}

/** How many projects the list shows before "more projects": the newest ones, plus the open one and any with work in flight. */
const PROJECTS_SHOWN = 5;
const SIDEBAR_FIELDS = ["id", "workspaceId"] as const;

/** How many chats a workspace shows before the "show more" step, so one big folder cannot bury the rest. */
const PAGE = 8;

function WorkspaceGroup({ w, sessions, activeId, current }: { w: WorkspaceInfo; sessions: SessionSummary[]; activeId?: string; current: boolean }) {
	const t = useT(M);
	const [showArchived, setShowArchived] = useState(false);
	const [limit, setLimit] = useState(PAGE);
	const live = sessions.filter((s) => !s.archived);
	const archived = sessions.filter((s) => s.archived);
	const menu = usePopover();
	const isMobile = useIsMobile();
	const [foldersOf, setFoldersOf] = useState<WorkspaceInfo | null>(null);
	const [sharing, setSharing] = useState(false);
	const canShare = useStore((st) => st.client?.local ?? false);
	// One collapsed workspace at a time per app run (plus whichever is open), remembered per folder.
	const open = useExpanded(w.id);
	// Opening a chat in here is a request to see this workspace, not to leave it folded.
	useEffect(() => {
		if (current) open.show();
	}, [current]);

	// A folded workspace costs nothing: its chats are fetched when it is first opened (and then kept fresh).
	useEffect(() => {
		if (open.isOpen || current) void loadWorkspaceSessions(w.id);
	}, [open.isOpen, current, w.id]);

	const shown = live.length > limit ? live.slice(0, limit) : live;
	const askingIds = useStore((st) => st.assistant?.pending);
	const askingCount = live.filter((x) => askingIds?.some((q) => q.sessionId === x.id)).length;
	const runningCount = live.filter((x) => x.running).length;

	return (
		<div className="mb-1">
			<div className="group flex items-center gap-1 rounded-lg px-1.5 py-1 hover:bg-[rgb(var(--hair)/0.05)] max-md:min-h-11">
				<button type="button" onClick={() => open.toggle()} className="flex min-w-0 flex-1 items-center gap-1.5 text-left" title={w.path}>
					{open.isOpen ? <ChevronDown className="size-3.5 shrink-0 text-ink-500" /> : <ChevronRight className="size-3.5 shrink-0 text-ink-500" />}
					<FolderOpen className={clsx("size-4 shrink-0", current ? "text-ink-100" : "text-ink-400")} />
					<span className="truncate text-sm font-medium text-ink-200">{displayName(w)}</span>
					{live.length > 0 && <span className="ml-1 font-mono text-xs text-ink-600">{live.length}</span>}
					{!open.isOpen && askingCount > 0 && <span className="shrink-0 rounded-full bg-ember-500/15 px-1.5 text-xs leading-4 text-ember-400" title={t("askingN", { n: askingCount })}>{t("asking")}</span>}
					{!open.isOpen && runningCount > 0 && <LoaderCircle className="size-3 shrink-0 animate-spin text-ember-400" aria-label={t("runningN", { n: runningCount })} />}
				</button>
				<div ref={menu.ref} className="relative flex items-center">
					<button
						type="button"
						onClick={() => menu.setOpen(!menu.open)}
						className={clsx("rounded p-0.5 text-ink-500 hover:bg-ink-700 hover:text-ink-100", menu.open ? "opacity-100" : "opacity-0 group-hover:opacity-100 nohover:opacity-100")}
						aria-label="menu"
					>
						<MoreHorizontal className="size-4" />
					</button>
					{menu.open && (
						<FloatingMenu anchor={menu.ref} width={208} onClose={() => menu.setOpen(false)}>
							<button
								type="button"
								className={clsx(menuItem, "text-ink-200 hover:bg-ink-800")}
								onClick={() => {
									menu.setOpen(false);
									// On the phone the Files app is started from the shell; if it cannot show the folder, browse it in the side panel.
									if (isMobile) {
										if (!openFolderInFiles(w.path)) openFolderTab(w.path);
									} else void call((c) => c.rpc("workspace.open", { id: w.id }));
								}}
							>
								<FolderSearch className="size-3.5" /> {t("revealWorkspace")}
							</button>
							<button
								type="button"
								className={clsx(menuItem, "text-ink-200 hover:bg-ink-800")}
								onClick={() => {
									menu.setOpen(false);
									void promptDialog(t("renameWorkspace"), w.name).then((name) => { if (name) void call((c) => c.rpc("workspace.rename", { id: w.id, name })); });
								}}
							>
								<Pencil className="size-3.5" /> {t("rename")}
							</button>
							<button
								type="button"
								className={clsx(menuItem, "text-ink-200 hover:bg-ink-800")}
								onClick={() => {
									menu.setOpen(false);
									setFoldersOf(w);
								}}
							>
								<FolderPlus className="size-3.5" /> {t("manageFolders")}
							</button>
							{canShare && (
								<button
									type="button"
									className={clsx(menuItem, "text-ink-200 hover:bg-ink-800")}
									onClick={() => {
										menu.setOpen(false);
										setSharing(true);
									}}
								>
									<Share2 className="size-3.5" /> {t("share")}
								</button>
							)}
							<button
								type="button"
								className={clsx(menuItem, "text-rose-400 hover:bg-rose-400/10")}
								onClick={() => {
									menu.setOpen(false);
									void confirmDialog(t("confirmRemove", { name: w.name })).then((ok) => { if (ok) void call((c) => c.rpc("workspace.remove", { id: w.id })); });
								}}
							>
								<X className="size-3.5" /> {t("removeWorkspace")}
							</button>
						</FloatingMenu>
					)}
				</div>
				<button type="button" onClick={() => void newChatIn(w)} className="rounded p-0.5 text-ink-500 hover:bg-ink-700 hover:text-ember-300" title={t("newChat")}>
					<Plus className="size-4" />
				</button>
				{foldersOf && <WorkspaceFolders existing={foldersOf} onClose={() => setFoldersOf(null)} />}
				{sharing && <ShareDialog scope={{ kind: "workspace", workspaceId: w.id }} name={w.name} onClose={() => setSharing(false)} />}
			</div>
			<Collapse open={open.isOpen}>
				<div className="mt-0.5 ml-3 space-y-0.5">
					{live.length === 0 && <div className="px-3 py-1.5 text-xs text-ink-600">{t("empty")}</div>}
					{shown.map((s) => (
						<SessionRow key={s.id} s={s} active={s.id === activeId} />
					))}
					{live.length > PAGE && (
						<button
							type="button"
							onClick={() => setLimit(live.length > limit + PAGE * 4 ? live.length : limit + PAGE)}
							className="w-full rounded-md px-3 py-1 text-left text-xs text-ink-500 hover:bg-ink-850 hover:text-ink-300"
						>
							{limit >= live.length ? t("showLess") : live.length - limit > PAGE * 4 ? t("showAll", { n: live.length }) : t("showMore", { n: Math.min(PAGE, live.length - limit) })}
						</button>
					)}
					{archived.length > 0 && (
						<>
							<button type="button" onClick={() => setShowArchived(!showArchived)} className="flex items-center gap-1 px-2 py-1 text-xs text-ink-500 hover:text-ink-300">
								{showArchived ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
								<Archive className="size-3" /> {t("archived", { n: archived.length })}
							</button>
							<Collapse open={showArchived}>
								{archived.map((s) => (
									<SessionRow key={s.id} s={s} active={s.id === activeId} />
								))}
							</Collapse>
						</>
					)}
				</div>
			</Collapse>
		</div>
	);
}

const AGE_LABEL: Record<AgeGroup, "ageToday" | "ageWeek" | "ageEarlier"> = { today: "ageToday", week: "ageWeek", earlier: "ageEarlier" };

/** Personal space: one row per conversation. The assistant's main chat is pinned on top, the rest are grouped by age. */
function PersonalList({ sessions, mainId, activeId }: { sessions: SessionSummary[]; mainId: string | null; activeId?: string }) {
	const t = useT(M);
	const [showArchived, setShowArchived] = useState(false);
	// Bambao (the assistant) is a group, not one eternal chat: the long-running main chat is just another row in it.
	const main = sessions.find((s) => s.id === mainId);
	const live = sessions.filter((s) => !s.archived);
	const archived = sessions.filter((s) => s.archived);
	const groups = useMemo(() => groupByAge(live), [live]);
	return (
		<div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3 [scrollbar-gutter:stable]">
			<div title={t("mainThreadHint")} className="mb-1 flex w-full items-center gap-2 px-2.5 py-1.5 text-sm text-ink-300">
				<BrandMark className="size-4 shrink-0" />
				<span className="min-w-0 flex-1 truncate">{t("mainThread")}</span>
				{main?.running && <span className="size-1.5 animate-breathe rounded-full bg-amber-400" />}
				<button type="button" onClick={() => void startPersonalChat()} title={t("startChat")} className="rounded-md p-1 text-ink-400 hover:bg-ink-800 hover:text-ember-300">
					<Plus className="size-3.5" />
				</button>
			</div>
			{groups.length === 0 && archived.length === 0 && <div className="px-3 py-3 text-xs text-ink-600">{t("noConversations")}</div>}
			{groups.map((g) => (
				<div key={g.key} className="mt-2">
					<div className="px-2 pb-1 text-xs font-semibold tracking-wide text-ink-500">{t(AGE_LABEL[g.key])}</div>
					<div className="space-y-0.5">
						{g.items.map((s) => (
							<SessionRow key={s.id} s={s} active={s.id === activeId} />
						))}
					</div>
				</div>
			))}
			{archived.length > 0 && (
				<>
					<button type="button" onClick={() => setShowArchived(!showArchived)} className="mt-2 flex items-center gap-1 px-2 py-1 text-xs text-ink-500 hover:text-ink-300">
						{showArchived ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
						<Archive className="size-3" /> {t("archived", { n: archived.length })}
					</button>
					<Collapse open={showArchived}>
						{archived.map((s) => (
							<SessionRow key={s.id} s={s} active={s.id === activeId} />
						))}
					</Collapse>
				</>
			)}
		</div>
	);
}

export function Sidebar({ target, onDisconnect }: { target: BackendTarget; onDisconnect: () => void }) {
	const t = useT(M);
	const sessions = useStore((s) => s.sessions);
	const allWorkspaces = useStore((s) => s.workspaces);
	const assistant = useStore((s) => s.assistant);
	const space = useSpace();
	// The assistant's home is the personal space, not a project: it never shows up in the project list.
	const workspaces = useMemo(() => allWorkspaces.filter((w) => spaceOf(w.path, assistant?.home ?? null) === "work"), [allWorkspaces, assistant]);
	// Only the id and project of the open chat: the whole session object changes on every streamed frame.
	const active = useSessionPick(SIDEBAR_FIELDS);
	// The row clicked lights up at once, before its contents arrive.
	const openingId = useStore((s) => s.opening?.id);
	const view = useStore((s) => s.view);
	const conn = useStore((s) => s.conn);
	const plugins = useStore((s) => s.plugins);
	const [panels, setPanels] = useState<PanelInfo[]>([]);
	const [picking, setPicking] = useState(false);

	useEffect(() => {
		if (conn !== "open") return;
		void call((c) => c.rpc("plugin.list", {})).then((list) => list && setPanels(list.flatMap((p) => (p.status === "loaded" ? p.panels : []))));
	}, [conn, plugins]);

	// The personal space lists its chats directly, so the assistant's own folders are loaded with it.
	useEffect(() => {
		if (!assistant) return;
		for (const w of allWorkspaces) if (spaceOf(w.path, assistant.home) === "personal") void loadWorkspaceSessions(w.id);
	}, [assistant, allWorkspaces]);

	const grouped = useMemo(() => {
		const map = new Map<string, SessionSummary[]>();
		for (const s of sessions) map.set(s.workspaceId, [...(map.get(s.workspaceId) ?? []), s]);
		return map;
	}, [sessions]);
	const personal = useMemo(() => (assistant ? sessions.filter((s) => sessionSpace(s, assistant.home) === "personal") : []), [sessions, assistant]);

	const mod = /Mac|iPhone|iPad/i.test(navigator.platform) ? "⌘" : "Ctrl";
	const navClass = (on: boolean) =>
		clsx("flex min-h-8 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm transition-colors max-md:min-h-11", on ? "bg-[rgb(var(--hair)/0.08)] text-ink-100" : "text-ink-200 hover:bg-[rgb(var(--hair)/0.05)]");
	// Plugin-backed entries come and go as plugins are switched on and off, with no restart.
	const tools = [
		...(space === "personal" ? [{ view: "home" as const, label: t("home"), icon: Home }] : []),
		...(pluginActive(plugins, "groups") ? [{ view: "groups" as const, label: t("groups"), icon: Users }] : []),
		...(pluginActive(plugins, "automations") ? [{ view: "automations" as const, label: t("automations"), icon: AlarmClock }] : []),
		...(pluginActive(plugins, "flows") ? [{ view: "flows" as const, label: t("flows"), icon: Workflow }] : []),
		...(space === "work" && pluginActive(plugins, "git") ? [{ view: "git" as const, label: t("git"), icon: GitBranch }] : []),
	];

	const [allProjects, setAllProjects] = useState(false);
	// Newest first (by the latest chat, else when the project was last used); the open project and anything running or waiting always stay visible.
	const ranked = useMemo(() => {
		const stamp = (w: WorkspaceInfo) => Math.max(Date.parse(w.lastUsedAt) || 0, ...(grouped.get(w.id) ?? []).map((x) => Date.parse(x.modified) || 0));
		return [...workspaces].sort((a, b) => stamp(b) - stamp(a));
	}, [workspaces, grouped]);
	const pinned = (w: WorkspaceInfo) => w.id === active?.workspaceId || (grouped.get(w.id) ?? []).some((x) => x.running);
	const visible = allProjects ? ranked : ranked.filter((w, i) => i < PROJECTS_SHOWN || pinned(w));
	const hiddenCount = ranked.length - visible.length;
	const nav = [{ view: "knowledge" as const, label: t("knowledge"), icon: BookOpen }];
	// Everything else folds into "More": built-in tools and plugin panels alike, so a new plugin entry never makes the sidebar taller.
	const extras = [
		{ key: "memory", label: t("memory"), icon: Brain, on: view === "memory", run: () => setView("memory") },
		{ key: "connectors", label: t("connectors"), icon: Plug, on: false, run: () => openSettings("connectors") },
		...tools.filter((x) => x.view !== "home" && x.view !== "groups").map((x) => ({ key: x.view, label: x.label, icon: x.icon, on: view === x.view, run: () => setView(x.view) })),
		...panels.map((p) => ({ key: `${p.plugin}:${p.id}`, label: p.title, icon: PuzzleIcon, on: typeof view === "object" && view.panel === p.url, run: () => setView({ panel: p.url }) })),
	];
	const extraActive = extras.some((x) => x.on);
	const more = usePopover();
	const home = tools.find((x) => x.view === "home");
	const groupsEntry = tools.find((x) => x.view === "groups");

	return (
		<aside className="glass flex w-full min-w-0 shrink-0 flex-col border-r hairline max-md:w-full">
			{/* Where to go: the same quiet rows for a new chat, search, home, knowledge and the rest. */}
			<nav className="space-y-0.5 px-2 pt-2.5">
				<button type="button" onClick={() => void (space === "personal" ? startPersonalChat() : startNewChat())} className={navClass(false)} title={`${t("startChat")} (${mod} N)`}>
					<SquarePen className="size-4 text-ink-400" />
					<span className="flex-1 text-left">{t("startChat")}</span>
					<kbd className="font-mono text-xs text-ink-500 max-md:hidden">{mod} N</kbd>
				</button>
				<button type="button" onClick={() => openPalette()} className={navClass(false)}>
					<Search className="size-4 text-ink-400" />
					<span className="flex-1 text-left">{t("search")}</span>
					<kbd className="font-mono text-xs text-ink-500 max-md:hidden">{mod} K</kbd>
				</button>
				{home && (
					<button type="button" onClick={() => setView("home")} className={navClass(view === "home")}>
						<home.icon className={clsx("size-4", view === "home" ? "text-ink-100" : "text-ink-400")} />
						{home.label}
					</button>
				)}
				{groupsEntry && (
					<button type="button" onClick={() => setView("groups")} className={navClass(view === "groups")}>
						<groupsEntry.icon className={clsx("size-4", view === "groups" ? "text-ink-100" : "text-ink-400")} />
						{groupsEntry.label}
					</button>
				)}
				{nav.map((n) => (
					<button key={n.view} type="button" onClick={() => setView(n.view)} className={navClass(view === n.view)}>
						<n.icon className={clsx("size-4", view === n.view ? "text-ink-100" : "text-ink-400")} />
						{n.label}
					</button>
				))}
				{extras.length > 0 && (
					<div ref={more.ref} className="relative">
						<button type="button" onClick={() => more.setOpen(!more.open)} aria-expanded={more.open} className={navClass(extraActive)}>
							<Ellipsis className={clsx("size-4", extraActive ? "text-ink-100" : "text-ink-400")} />
							<span className="flex-1 text-left">{t("more")}</span>
							<ChevronDown className={clsx("size-3.5 text-ink-500 transition-transform", more.open && "rotate-180")} />
						</button>
						{more.open && (
							<div className="sheen absolute top-full left-0 z-40 mt-1 w-full animate-rise overflow-hidden rounded-xl border border-ink-700 bg-pop p-1">
								{extras.map((n) => (
									<button
										key={n.key}
										type="button"
										onClick={() => {
											more.setOpen(false);
											n.run();
										}}
										className={navClass(n.on)}
									>
										<n.icon className={clsx("size-4", n.on ? "text-ink-100" : "text-ink-400")} />
										<span className="truncate">{n.label}</span>
									</button>
								))}
							</div>
						)}
					</div>
				)}
			</nav>
			{space === "personal" ? (
				<>
					<div className="px-3 pt-3 pb-1.5"><span className="px-1 text-xs font-semibold tracking-wide text-ink-500">{t("conversations")}</span></div>
					<PersonalList sessions={personal} mainId={assistant?.mainId ?? null} activeId={openingId ?? active?.id} />
				</>
			) : (
				<>
			<div className="flex items-center justify-between px-3 pt-3 pb-1.5">
				<span className="px-1 text-xs font-semibold tracking-wide text-ink-500">{t("workspaces")}</span>
				<div className="flex items-center gap-0.5">
					{workspaces.length > 1 && (
						<button type="button" onClick={() => collapseAllWorkspaces()} className="rounded-md p-1 text-ink-500 hover:bg-ink-800 hover:text-ink-200" title={t("collapseEvery")}>
							<ChevronsDownUp className="size-4" />
						</button>
					)}
					<button type="button" onClick={() => setPicking(true)} className="rounded-md p-1 text-ink-400 hover:bg-ink-800 hover:text-ember-300" title={t("openFolder")}>
						<FolderPlus className="size-4" />
					</button>
				</div>
			</div>
			<div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3 [scrollbar-gutter:stable]">
				{workspaces.length === 0 && (
					<button
						type="button"
						onClick={() => setPicking(true)}
						className="mt-2 flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-ink-700 px-4 py-6 text-sm text-ink-400 hover:border-ink-500 hover:text-ink-200"
					>
						<FolderPlus className="size-5 text-ink-400" />
						{t("noWorkspace")}
					</button>
				)}
				{visible.map((w) => (
					<WorkspaceGroup key={w.id} w={w} sessions={grouped.get(w.id) ?? []} activeId={openingId ?? active?.id} current={active?.workspaceId === w.id} />
				))}
				{(hiddenCount > 0 || (allProjects && ranked.length > PROJECTS_SHOWN)) && (
					<button type="button" onClick={() => setAllProjects(!allProjects)} className="mt-1 flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-ink-500 hover:bg-[rgb(var(--hair)/0.05)] hover:text-ink-300 max-md:min-h-11">
						{allProjects ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
						{allProjects ? t("fewerProjects") : t("moreProjects", { n: hiddenCount })}
					</button>
				)}
				<SharedWithMe activeId={openingId ?? active?.id} />
			</div>
				</>
			)}

			<SidebarAccount target={target} onDisconnect={onDisconnect} />

			{picking && (
				<WorkspaceFolders onClose={() => setPicking(false)} onDone={(w) => void newChatIn(w)} />
			)}
		</aside>
	);
}
