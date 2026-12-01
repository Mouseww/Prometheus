import clsx from "clsx";
import { Bot, FolderOpen, GitBranch, LoaderCircle, User } from "lucide-react";
import { type CSSProperties, type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { defineMessages, useT } from "../lib/i18n.ts";
import { ModePicker } from "./ModePicker.tsx";
import { chooseWorkspace, draftWorktreeOn, pluginActive, useStore } from "../lib/store.ts";
import { BranchPicker } from "./BranchPicker.tsx";
import { RuntimeMenu, useSelectedRuntime } from "./RuntimeMenu.tsx";
import { usePopover } from "./TitleBar.tsx";
import { WorkspaceFolders } from "./WorkspaceFolders.tsx";
import { WorkspaceList } from "./WorkspacePicker.tsx";
import { WorktreeSwitch } from "./WorktreePanel.tsx";

const M = defineMessages({
	zh: {
		title: "运行设置",
		hint: "在哪里做、由谁来做",
		workspace: "工作区",
		branch: "分支",
		worktree: "工作树",
		preparing: "正在准备工作区…",
		preparingShort: "· 准备中…",
		preparingShortWt: "· 正在创建工作树…",
		preparingWorktree: "正在创建独立工作树，可能需要几秒…",
		worktreeHint: "这次对话会在独立的 git 工作树里工作",
		engine: "Agent",
		mode: "模式",
		pick: "选择工作区",
		personal: "个人空间",
	},
	en: {
		title: "Run settings",
		hint: "Where the work happens and who does it",
		workspace: "Workspace",
		branch: "Branch",
		worktree: "worktree",
		preparing: "Preparing the workspace…",
		preparingShort: "· preparing…",
		preparingShortWt: "· creating worktree…",
		preparingWorktree: "Creating the chat's own worktree; this can take a few seconds…",
		worktreeHint: "This chat will work in its own git worktree",
		engine: "Agent",
		mode: "Mode",
		pick: "Choose workspace",
		personal: "Personal space",
	},
});

function Row({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className="flex min-h-9 items-center gap-3 px-3.5">
			<span className="w-14 shrink-0 text-xs text-ink-500">{label}</span>
			<div className="flex min-w-0 flex-1 items-center justify-end">{children}</div>
		</div>
	);
}

/**
 * One chip in the composer row that stands for "where and with what": the workspace (or personal space) and the agent.
 * Everything that used to sit around the composer (workspace, branch, worktree, agent, mode) opens from here, so the
 * composer itself keeps a single quiet row.
 */
export function RunSettings({ newChat, personal }: { newChat: boolean; personal: boolean }) {
	const t = useT(M);
	// A folder just picked shows at once, while its chat is still being created (a worktree checkout can take seconds).
	const pending = useStore((s) => s.pendingWorkspace);
	const workspace = useStore((s) => {
		const path = s.pendingWorkspace ?? (s.session ? null : s.draftWorkspace);
		return path ? s.workspaces.find((w) => w.path === path) : s.workspaces.find((w) => w.id === s.session?.workspaceId);
	});
	const draftPath = useStore((s) => (s.session ? null : s.draftWorkspace));
	const runtime = useSelectedRuntime(newChat ? "draft" : "session");
	const hasModes = useStore((s) => pluginActive(s.plugins, "modes"));
	const hasGit = useStore((s) => pluginActive(s.plugins, "git"));
	const { open, setOpen, ref } = usePopover();
	const place = usePlacement(open, ref.current);
	const panelRef = useRef<HTMLDivElement>(null);
	const listRef = useRef<HTMLDivElement>(null);
	const [listMax, setListMax] = useState<number | null>(null);
	// The workspace list is the one part that can give: it takes whatever height the rest of the panel leaves on that side.
	useLayoutEffect(() => {
		const panel = panelRef.current;
		const list = listRef.current;
		if (!place || !panel || !list) return setListMax(null);
		const rest = panel.offsetHeight - list.offsetHeight;
		setListMax(Math.max(LIST_MIN, place.room - rest));
	}, [place]);
	// Outside the popover: the folder dialog is a portal and would otherwise count as an outside click.
	const [addingFolder, setAddingFolder] = useState(false);
	// In an open chat the title bar names the workspace, so the button shows what it changes there: the agent.
	const existing = !newChat && !personal;
	// Whether the chat about to start gets its own worktree, said on the button so it is known before sending.
	// Same order as the server: the project's own override, then the global setting and the new-chat switch.
	const worktree = useStore((s) => {
		if (personal || !newChat || !workspace) return false;
		const override = workspace.worktree ?? "inherit";
		if (override !== "inherit") return override === "on";
		const mode = s.hostSettings?.worktreeMode ?? "ask";
		return mode === "on" || (mode === "ask" && draftWorktreeOn(s));
	});
	const shown = pending ?? draftPath;
	const pendingName = shown ? (workspace?.name ?? shown.split(/[\\/]/).filter(Boolean).pop() ?? shown) : null;
	const label = personal ? t("personal") : existing ? (runtime?.name ?? t("title")) : (pendingName ?? workspace?.name ?? t("pick"));
	const Icon = personal ? User : existing ? Bot : FolderOpen;

	return (
		<div ref={ref} className="relative min-w-0 shrink">
			<button
				type="button"
				onClick={() => setOpen(!open)}
				aria-expanded={open}
				title={pending ? (worktree ? t("preparingWorktree") : t("preparing")) : (workspace?.path ?? t("title"))}
				className={clsx(
					"flex min-w-0 max-w-[min(20rem,100%)] items-center gap-1.5 rounded-full px-2.5 py-1 text-sm transition-colors",
					open ? "bg-ink-800 text-ink-100" : "text-ink-400 hover:bg-ink-800 hover:text-ink-100",
				)}
			>
				{pending ? <LoaderCircle className="size-3.5 shrink-0 animate-spin" /> : <Icon className="size-3.5 shrink-0" />}
				<span className="min-w-0 truncate">{label}</span>
				{/* Sent before the chat was ready: say what the wait is, in words, not only with the spinner. */}
				{pending && <span className="shrink-0 text-ember-400">{worktree ? t("preparingShortWt") : t("preparingShort")}</span>}
				{worktree && (
					<span title={t("worktreeHint")} className="flex shrink-0 items-center gap-1 text-ink-500">
						· <GitBranch className="size-3" />
						<span className="@max-[40rem]:hidden">{t("worktree")}</span>
					</span>
				)}
				{runtime && !existing && <span className="min-w-0 shrink-[2] truncate text-ink-500 @max-[40rem]:hidden">· {runtime.name}</span>}
			</button>
			{open &&
				place &&
				createPortal(
				// Portalled and fixed to the window: the new-chat page scrolls inside its own box, which clipped the panel's top.
				<div ref={panelRef} data-floating-menu style={place.style} className="fixed z-50 w-[min(22rem,calc(100vw-2rem))] animate-rise rounded-xl border border-ink-700 bg-pop py-2 sheen">
					<div className="px-3.5 pb-2">
						<div className="text-sm font-medium text-ink-100">{t("title")}</div>
						<div className="text-xs text-ink-500">{t("hint")}</div>
					</div>
					{!personal && newChat && (
						<>
							<div className="px-3.5 pb-1 text-xs text-ink-500">{t("workspace")}</div>
							{/* Only the list scrolls: the Agent, mode and branch menus below open outside the panel and must not be clipped. */}
							<div ref={listRef} className="overflow-y-auto" style={listMax !== null ? { maxHeight: listMax } : undefined}>
								<WorkspaceList
									onPicked={() => setOpen(false)}
									onAdd={() => {
										setOpen(false);
										setAddingFolder(true);
									}}
								/>
							</div>
							<div className="mx-3.5 my-1.5 h-px bg-ink-800" />
							{workspace && hasGit && (
								<Row label={t("branch")}>
									<BranchPicker />
								</Row>
							)}
							<div className="px-3.5 py-1.5">
								<WorktreeSwitch block />
							</div>
						</>
					)}
					{/* An open chat's workspace is already in the title bar; here it would only repeat it. */}
					{newChat && !personal && <div className="mx-3.5 my-1.5 h-px bg-ink-800" />}
					<Row label={t("engine")}>
						<RuntimeMenu mode={newChat ? "draft" : "session"} />
					</Row>
					{/* The desktop composer row carries the mode itself; this is the phone's way to it. */}
					{hasModes && (
						<div className="md:hidden">
							<Row label={t("mode")}>
								<ModePicker />
							</Row>
						</div>
					)}
				</div>,
				document.body,
			)}
			{addingFolder && <WorkspaceFolders onClose={() => setAddingFolder(false)} onDone={(w) => void chooseWorkspace(w.path)} />}
		</div>
	);
}

const GAP = 8;
const EDGE = 12;
/** The workspace list never shrinks below about three rows. */
const LIST_MIN = 104;

/** Where the panel goes: on the side of the button with more room (below on the new-chat page, above in a chat), never past the window. */
function usePlacement(open: boolean, anchor: HTMLElement | null): { style: CSSProperties; room: number } | null {
	const [style, setStyle] = useState<{ style: CSSProperties; room: number } | null>(null);
	useLayoutEffect(() => {
		if (!open || !anchor) return setStyle(null);
		const measure = () => {
			const r = anchor.getBoundingClientRect();
			const above = r.top - GAP - EDGE;
			const below = window.innerHeight - r.bottom - GAP - EDGE;
			const left = Math.max(EDGE, Math.min(r.left, window.innerWidth - EDGE - Math.min(352, window.innerWidth - 32)));
			setStyle(below > above ? { style: { top: r.bottom + GAP, left }, room: below } : { style: { bottom: window.innerHeight - r.top + GAP, left }, room: above });
		};
		measure();
		window.addEventListener("resize", measure);
		return () => window.removeEventListener("resize", measure);
	}, [open, anchor]);
	return style;
}
