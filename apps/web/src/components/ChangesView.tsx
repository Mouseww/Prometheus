import clsx from "clsx";
import { ChevronRight, Maximize2 } from "lucide-react";
import { useEffect, useState } from "react";
import type { GitDiff } from "@bambao/protocol";
import { defineMessages, useT } from "../lib/i18n.ts";
import { usePrefs } from "../lib/prefs.ts";
import { useChangedFiles, useWorktreeLive } from "../lib/sessionChanges.ts";
import type { WorkbenchTab } from "../lib/store.ts";
import { DiffReview, LineCounts } from "./DiffReview.tsx";
import { DiffText } from "./DiffText.tsx";
import { WorktreeControls } from "./WorktreePanel.tsx";

const M = defineMessages({
	zh: {
		title: "本对话改了 {n} 个文件",
		vsHead: "相对上次提交的未提交变更",
		vsBase: "相对本对话开始时的版本",
		none: "本对话还没有改动文件",
		files: "文件",
		fullscreen: "全屏审查",
	},
	en: {
		title: "{n} files changed in this chat",
		vsHead: "Uncommitted changes since the last commit",
		vsBase: "Against where this chat started",
		none: "No files changed in this chat yet",
		files: "Files",
		fullscreen: "Full-screen review",
	},
});

const LETTER: Record<string, string> = { M: "text-ember-300", A: "text-moss-400", D: "text-rose-400", T: "text-sky-400" };
const split = (p: string) => {
	const i = Math.max(p.lastIndexOf("/"), p.lastIndexOf("\\"));
	return { dir: i >= 0 ? p.slice(0, i) : "", name: p.slice(i + 1) };
};

/**
 * The changes tab: the chat's changed files on top (foldable), the chosen file's diff below, updating as the agent edits.
 * The same content as the full-screen review, which one button still opens.
 */
export function ChangesView({ tab }: { tab: Extract<WorkbenchTab, { kind: "changes" }> }) {
	const t = useT(M);
	const files = useChangedFiles((s) => s.files);
	const loadDiff = useChangedFiles((s) => s.loadDiff);
	const worktree = useWorktreeLive((s) => s.live);
	// Merging moves here while the session panel is open; otherwise the strip above the input keeps it.
	const panelOpen = usePrefs((p) => p.sessionPanel);
	const [picked, setPicked] = useState<string | undefined>(tab.path);
	const [diff, setDiff] = useState<GitDiff | null>(null);
	const [listOpen, setListOpen] = useState(true);
	const [full, setFull] = useState(false);

	// A new request from outside (a file row in the strip or the panel) picks its file again.
	useEffect(() => {
		if (tab.path) setPicked(tab.path);
	}, [tab.path, tab.pick]);
	// Keep a valid selection as the list changes under us.
	useEffect(() => {
		if (files.length === 0) return setPicked(undefined);
		if (!picked || !files.some((f) => f.path === picked)) setPicked(files[0]?.path);
	}, [files, picked]);
	// The file's +/- counts change when the agent edits it again: reload its diff then too.
	const stamp = files.find((f) => f.path === picked);
	const version = stamp ? `${stamp.added}:${stamp.deleted}` : "";
	useEffect(() => {
		if (!picked) return setDiff(null);
		let live = true;
		void loadDiff(picked).then((d) => live && setDiff(d ?? { text: "", truncated: false }));
		return () => {
			live = false;
		};
	}, [picked, loadDiff, version]);

	if (files.length === 0) return <p className="p-4 text-sm text-ink-500">{t("none")}</p>;
	const totals = files.reduce((a, f) => ({ added: a.added + f.added, deleted: a.deleted + f.deleted }), { added: 0, deleted: 0 });
	const current = picked ? split(picked) : null;

	return (
		<div className="flex h-full flex-col">
			<div className="flex shrink-0 items-center gap-2 border-b hairline px-3 py-2">
				<div className="min-w-0 flex-1">
					<div className="flex items-center gap-2 text-sm font-medium text-ink-100">
						<span className="truncate">{t("title", { n: files.length })}</span>
						<LineCounts {...totals} />
					</div>
					<div className="truncate text-xs text-ink-500">{t(worktree ? "vsBase" : "vsHead")}</div>
				</div>
				<button type="button" onClick={() => setFull(true)} className="grid size-6 shrink-0 place-items-center rounded text-ink-400 hover:bg-ink-800 hover:text-ink-100" title={t("fullscreen")} aria-label={t("fullscreen")}>
					<Maximize2 className="size-3.5" />
				</button>
			</div>
			<button
				type="button"
				onClick={() => setListOpen(!listOpen)}
				aria-expanded={listOpen}
				className="flex shrink-0 items-center gap-1 px-3 pt-2 pb-1 text-left text-xs font-semibold text-ink-400 hover:text-ink-200"
			>
				<ChevronRight className={clsx("size-3.5 transition-transform", listOpen && "rotate-90")} />
				{t("files")}
				<span className="font-normal text-ink-500">{files.length}</span>
			</button>
			{listOpen && (
				<ul className="max-h-[38%] shrink-0 overflow-y-auto border-b hairline px-1.5 pb-1.5">
					{files.map((f) => {
						const { dir, name } = split(f.path);
						return (
							<li key={f.path}>
								<button
									type="button"
									onClick={() => setPicked(f.path)}
									title={f.path}
									className={clsx("flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-sm", picked === f.path ? "bg-ink-800 text-ink-100" : "text-ink-300 hover:bg-ink-850")}
								>
									<span className={clsx("w-3 shrink-0 text-center font-mono text-xs", LETTER[f.status] ?? "text-ink-400")}>{f.status}</span>
									<span className="min-w-0 flex-1 truncate">
										{name}
										{dir && <span className="ml-1.5 text-xs text-ink-500">{dir}</span>}
									</span>
									<LineCounts added={f.added} deleted={f.deleted} binary={f.binary} />
								</button>
							</li>
						);
					})}
				</ul>
			)}
			{picked && current && (
				<div className="flex min-h-0 flex-1 flex-col">
					<div className="flex shrink-0 items-center gap-2 border-b hairline px-3 py-1.5 text-sm" title={picked}>
						<span className="min-w-0 flex-1 truncate">
							<span className="font-semibold text-ink-100">{current.name}</span>
							{current.dir && <span className="ml-1.5 text-xs text-ink-500">{current.dir}</span>}
						</span>
						{stamp && <LineCounts added={stamp.added} deleted={stamp.deleted} binary={stamp.binary} />}
					</div>
					<DiffText diff={diff} path={picked} />
				</div>
			)}
			{worktree && panelOpen && (
				<div className="shrink-0 border-t hairline">
					<WorktreeControls status={worktree.status} files={files} refresh={worktree.refresh} open />
				</div>
			)}
			{full && <DiffReview title={t("title", { n: files.length })} subtitle={t(worktree ? "vsBase" : "vsHead")} files={files} initial={picked} loadDiff={loadDiff} onClose={() => setFull(false)} />}
		</div>
	);
}
