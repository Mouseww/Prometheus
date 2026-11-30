import clsx from "clsx";
import { WrapText } from "lucide-react";
import { useMemo, useState } from "react";
import type { GitDiff } from "@prometheus/protocol";
import { type DiffRow, parseDiff } from "../lib/diffParse.ts";
import { highlightLines, languageFor } from "../lib/highlight.ts";
import { defineMessages, useT } from "../lib/i18n.ts";

const M = defineMessages({
	zh: {
		loading: "加载中…",
		truncated: "（差异过长，已截断）",
		noDiff: "没有可显示的差异（可能是二进制文件）",
		wrap: "自动换行",
		showAll: "显示其余 {n} 行",
		showLess: "收起",
	},
	en: {
		loading: "Loading…",
		truncated: "(diff too long, truncated)",
		noDiff: "No diff to show (binary file?)",
		wrap: "Wrap long lines",
		showAll: "Show the other {n} lines",
		showLess: "Show less",
	},
});

const PLAIN_LIMIT = 200;

/** Highlighted HTML per code row. Each hunk is coloured as one piece so strings and comments carry across its lines. */
function highlightRows(rows: DiffRow[], language: string | null): Map<DiffRow, string> | null {
	if (!language) return null;
	const out = new Map<DiffRow, string>();
	let group: DiffRow[] = [];
	const flush = () => {
		if (group.length === 0) return;
		const lines = highlightLines(group.map((r) => (r.kind === "hunk" ? "" : r.text)).join("\n"), language);
		if (lines) group.forEach((r, i) => lines[i] !== undefined && out.set(r, lines[i] as string));
		group = [];
	};
	for (const r of rows) {
		if (r.kind === "hunk") flush();
		else group.push(r);
	}
	flush();
	return out;
}

/** A file's diff for reading: numbered lines, the function each change sits in, optional wrapping; a wholly new file as plain code. */
export function DiffText({ diff, path }: { diff: GitDiff | null; path: string }) {
	const t = useT(M);
	const [wrap, setWrap] = useState(false);
	const [all, setAll] = useState(false);
	const parsed = useMemo(() => (diff ? parseDiff(diff.text) : null), [diff]);
	// Colour per hunk, in the order the lines are shown (so old and new lines of a change read in one stream).
	const colored = useMemo(() => (parsed ? highlightRows(parsed.rows, languageFor(path)) : null), [parsed, path]);
	if (!diff || !parsed) return <p className="p-4 text-sm text-ink-500">{t("loading")}</p>;
	if (!diff.text.trim() || parsed.rows.length === 0) return <p className="p-4 text-sm text-ink-500">{t("noDiff")}</p>;

	// A file that is entirely new (or gone) is not a change to read line by line: plain code, with a card that says so.
	const whole = parsed.created || parsed.removed;
	const lineCount = parsed.rows.filter((r) => r.kind !== "hunk").length;
	const plain = parsed.rows.filter((r) => r.kind !== "hunk");
	const shown = whole ? (all ? plain : plain.slice(0, PLAIN_LIMIT)) : parsed.rows;
	const hidden = whole ? Math.max(0, lineCount - PLAIN_LIMIT) : 0;

	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<div className="flex items-center justify-end border-b hairline px-3 py-1">
				<button type="button" onClick={() => setWrap(!wrap)} aria-pressed={wrap} title={t("wrap")} className={clsx("flex items-center gap-1.5 rounded-md px-2 py-1 text-xs", wrap ? "bg-ink-800 text-ink-100" : "text-ink-500 hover:bg-ink-800 hover:text-ink-200")}>
					<WrapText className="size-3.5" />
					{t("wrap")}
				</button>
			</div>
			<div className="diff-code min-h-0 flex-1 overflow-auto font-mono text-xs leading-5">
				<div className={clsx(!wrap && "w-max min-w-full")}>
					{shown.map((r, i) =>
						r.kind === "hunk" ? (
							<div key={i} className="border-y hairline bg-ink-850 px-4 py-1 font-sans text-xs text-ink-500">
								{r.label || "…"}
							</div>
						) : (
							<div key={i} className={clsx("grid grid-cols-[3rem_3rem_1.25rem_1fr]", r.kind === "add" && "bg-moss-400/10", r.kind === "del" && "bg-rose-400/10")}>
								<span className={clsx("pr-2 text-right select-none", r.kind === "del" ? "bg-rose-400/15 text-rose-400" : "text-ink-600")}>{r.old ?? ""}</span>
								<span className={clsx("pr-2 text-right select-none", r.kind === "add" ? "bg-moss-400/15 text-moss-400" : "text-ink-600")}>{r.now ?? ""}</span>
								<span className={clsx("text-center select-none", r.kind === "add" ? "text-moss-400" : "text-rose-400")}>{r.kind === "add" ? "+" : r.kind === "del" ? "−" : ""}</span>
								<span className={clsx("pr-4 text-ink-100", wrap ? "break-all whitespace-pre-wrap" : "whitespace-pre", r.kind === "del" && "opacity-80")} {...(colored?.get(r) ? { dangerouslySetInnerHTML: { __html: colored.get(r) as string } } : { children: r.text || " " })} />
							</div>
						),
					)}
				</div>
				{whole && lineCount > PLAIN_LIMIT && (
					<button type="button" onClick={() => setAll(!all)} className="mx-3 my-2 rounded-md px-2 py-1 font-sans text-xs text-ink-400 hover:bg-ink-800 hover:text-ink-100">
						{all ? t("showLess") : t("showAll", { n: hidden })}
					</button>
				)}
				{diff.truncated && <div className="px-4 py-2 font-sans text-ink-500">{t("truncated")}</div>}
			</div>
		</div>
	);
}
