import clsx from "clsx";
import { Bot, ChevronDown, FolderOpen, User } from "lucide-react";
import { type ReactNode, useState } from "react";
import { defineMessages, useT } from "../lib/i18n.ts";
import { chooseWorkspace, pluginActive, useStore } from "../lib/store.ts";
import { BranchPicker } from "./BranchPicker.tsx";
import { ModePicker } from "./ModePicker.tsx";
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
	const workspace = useStore((s) => s.workspaces.find((w) => w.id === s.session?.workspaceId));
	const runtime = useSelectedRuntime(newChat ? "draft" : "session");
	const hasModes = useStore((s) => pluginActive(s.plugins, "modes"));
	const hasGit = useStore((s) => pluginActive(s.plugins, "git"));
	const { open, setOpen, ref } = usePopover();
	// Outside the popover: the folder dialog is a portal and would otherwise count as an outside click.
	const [addingFolder, setAddingFolder] = useState(false);
	// In an open chat the title bar names the workspace, so the button shows what it changes there: the agent.
	const existing = !newChat && !personal;
	const label = personal ? t("personal") : existing ? (runtime?.name ?? t("title")) : (workspace?.name ?? t("pick"));
	const Icon = personal ? User : existing ? Bot : FolderOpen;

	return (
		<div ref={ref} className="relative min-w-0 shrink">
			<button
				type="button"
				onClick={() => setOpen(!open)}
				aria-expanded={open}
				title={workspace?.path ?? t("title")}
				className={clsx(
					"flex min-w-0 max-w-[min(16rem,100%)] items-center gap-1.5 rounded-full px-2.5 py-1 text-sm transition-colors",
					open ? "bg-ink-800 text-ink-100" : "text-ink-400 hover:bg-ink-800 hover:text-ink-100",
				)}
			>
				<Icon className="size-3.5 shrink-0" />
				<span className="min-w-0 truncate">{label}</span>
				{runtime && !existing && <span className="min-w-0 shrink-[2] truncate text-ink-500 @max-[40rem]:hidden">· {runtime.name}</span>}
				<ChevronDown className="size-3 shrink-0 opacity-60" />
			</button>
			{open && (
				<div className="absolute bottom-full left-0 z-40 mb-2 w-[min(22rem,calc(100vw-2rem))] animate-rise rounded-xl border border-ink-700 bg-pop py-2 sheen">
					<div className="px-3.5 pb-2">
						<div className="text-sm font-medium text-ink-100">{t("title")}</div>
						<div className="text-xs text-ink-500">{t("hint")}</div>
					</div>
					{!personal && newChat && (
						<>
							<div className="px-3.5 pb-1 text-xs text-ink-500">{t("workspace")}</div>
							<WorkspaceList
								onPicked={() => setOpen(false)}
								onAdd={() => {
									setOpen(false);
									setAddingFolder(true);
								}}
							/>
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
					{hasModes && (
						<Row label={t("mode")}>
							<ModePicker />
						</Row>
					)}
				</div>
			)}
			{addingFolder && <WorkspaceFolders onClose={() => setAddingFolder(false)} onDone={(w) => void chooseWorkspace(w.path)} />}
		</div>
	);
}
