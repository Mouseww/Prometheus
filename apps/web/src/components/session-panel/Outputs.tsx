import { ChevronRight, FileText } from "lucide-react";
import { useMemo, useState } from "react";
import { defineMessages, useT } from "../../lib/i18n.ts";
import { writtenFiles } from "../../lib/outputs.ts";
import { requestReview, useChangedFiles } from "../../lib/sessionChanges.ts";
import { openFile, pluginActive, useStore } from "../../lib/store.ts";
import { LineCounts } from "../DiffReview.tsx";
import { PanelSection } from "./PanelSection.tsx";

const M = defineMessages({
	zh: { title: "产出", drag: "拖动调整顺序", none: "本次对话还没有写入文件", files: "{n} 个文件", more: "还有 {n} 个文件", less: "收起", review: "审查改动" },
	en: { title: "Output", drag: "Drag to reorder", none: "No files written in this chat yet", files: "{n} files", more: "{n} more files", less: "Show less", review: "Review changes" },
});

const PEEK = 5;
const norm = (p: string) => p.replace(/\\/g, "/").toLowerCase();
const baseName = (p: string) => p.split(/[\\/]/).filter(Boolean).pop() ?? p;
const dirName = (p: string) => {
	const i = Math.max(p.lastIndexOf("/"), p.lastIndexOf("\\"));
	return i > 0 ? p.slice(0, i) : "";
};

interface Item {
	path: string;
	/** Present when git knows the file: the row opens the diff review and shows line counts. */
	counts?: { added: number; deleted: number; binary?: boolean };
}

/** Files this chat produced: the ones git sees as changed (with +/-, opening the review), then any other files it wrote. */
export function Outputs() {
	const t = useT(M);
	const messages = useStore((s) => s.session?.messages);
	const cwd = useStore((s) => s.session?.cwd ?? "");
	const viewer = useStore((s) => pluginActive(s.plugins, "workbench"));
	const changed = useChangedFiles((s) => s.files);
	const written = useMemo(() => writtenFiles(messages ?? []), [messages]);
	const [all, setAll] = useState(false);

	const items = useMemo<Item[]>(() => {
		const known = changed.map((f) => norm(f.path));
		const extra = written.filter((w) => !known.some((k) => norm(w).endsWith(k)));
		return [...changed.map((f) => ({ path: f.path, counts: { added: f.added, deleted: f.deleted, binary: f.binary } })), ...extra.map((path) => ({ path }))];
	}, [changed, written]);

	const totals = changed.reduce((a, f) => ({ added: a.added + f.added, deleted: a.deleted + f.deleted }), { added: 0, deleted: 0 });
	const summary =
		items.length === 0 ? (
			t("none")
		) : (
			<span className="inline-flex items-center gap-1.5">
				{t("files", { n: items.length })}
				{changed.length > 0 && <LineCounts {...totals} />}
			</span>
		);
	const shown = all ? items : items.slice(0, PEEK);

	return (
		<PanelSection id="outputs" title={t("title")} summary={summary} dragLabel={t("drag")}>
			{items.length === 0 ? (
				<p className="text-xs text-ink-500">{t("none")}</p>
			) : (
				<ul>
					{shown.map((f) => (
						<li key={f.path}>
							<button
								type="button"
								disabled={!f.counts && !viewer}
								onClick={() => (f.counts ? requestReview(f.path) : openFile(f.path, cwd))}
								title={f.path}
								className="-mx-1.5 flex min-h-7.5 w-[calc(100%+0.75rem)] items-center gap-2.5 rounded-md px-1.5 text-left text-sm text-ink-200 enabled:hover:bg-[rgb(var(--hair)/0.06)]"
							>
								<FileText className="size-4 shrink-0 text-ink-500" />
								<span className="min-w-0 flex-1 truncate">
									{baseName(f.path)}
									{dirName(f.path) && <span className="ml-1.5 text-xs text-ink-500">{dirName(f.path)}</span>}
								</span>
								{f.counts && <LineCounts {...f.counts} />}
							</button>
						</li>
					))}
				</ul>
			)}
			{(items.length > PEEK || changed.length > 0) && (
				<div className="flex min-h-7 items-center gap-2.5 text-sm text-ink-500">
					<span className="size-4 shrink-0" />
					{items.length > PEEK ? (
						<button type="button" onClick={() => setAll(!all)} className="hover:text-ink-300">
							{all ? t("less") : t("more", { n: items.length - PEEK })}
						</button>
					) : (
						<span />
					)}
					{changed.length > 0 && (
						<button type="button" onClick={() => requestReview()} className="ml-auto inline-flex items-center gap-0.5 text-xs text-ink-400 hover:text-ink-200">
							{t("review")}
							<ChevronRight className="size-3" />
						</button>
					)}
				</div>
			)}
		</PanelSection>
	);
}
