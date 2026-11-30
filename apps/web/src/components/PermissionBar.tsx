import clsx from "clsx";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import type { PermissionPrompt } from "@prometheus/protocol";

type ToolPrompt = Extract<PermissionPrompt, { kind: "tool" }>;
import { defineMessages, useT } from "../lib/i18n.ts";
import { respondUI, useStore } from "../lib/store.ts";

const M = defineMessages({
	zh: { run: "要运行", edit: "要修改", write: "要写入", tool: "要使用 {tool}", allow: "允许", deny: "不允许", always: "始终允许 {rule}", more: "还有 {n} 个待确认", details: "查看完整内容" },
	en: { run: "Run", edit: "Edit", write: "Write", tool: "Use {tool}", allow: "Allow", deny: "Don't allow", always: "Always allow {rule}", more: "{n} more waiting", details: "Show everything" },
});

/** The permission questions of the open conversation, asked right above the composer instead of in a window over the app. */
export function PermissionBar() {
	const t = useT(M);
	const sessionId = useStore((s) => s.session?.id);
	const queue = useStore((s) => s.uiQueue);
	const [expanded, setExpanded] = useState(false);
	const mine = queue.filter((q) => q.sessionId === sessionId && q.request.method === "permission" && (q.request as PermissionPrompt).kind !== "plan");
	const head = mine[0];
	if (!head || !sessionId) return null;
	const prompt = head.request as ToolPrompt;
	const id = head.request.id;
	const answer = (value: string) => {
		setExpanded(false);
		void respondUI(sessionId, id, { value });
	};
	const verb = prompt.toolName === "bash" || prompt.toolName === "powershell" ? t("run") : prompt.toolName === "edit" ? t("edit") : prompt.toolName === "write" ? t("write") : t("tool", { tool: prompt.toolName });
	const long = prompt.summary.includes("\n") || prompt.summary.length > 90 || Boolean(prompt.detail);

	return (
		<div className="chat-col mx-auto mb-2 w-full px-3 md:px-5" role="alertdialog" aria-label={verb}>
			<div className="overflow-hidden rounded-xl border border-ink-700 bg-pop shadow-[0_2px_12px_rgb(0_0_0/0.08)] animate-rise">
				<div className="flex items-center gap-2.5 px-3.5 py-2">
					<span className="size-2 shrink-0 rounded-full bg-ember-500" />
					<span className="shrink-0 text-sm text-ink-300">{verb}</span>
					<code className={clsx("min-w-0 flex-1 rounded bg-ink-850 px-1.5 py-0.5 font-mono text-xs text-ink-100", expanded ? "break-all whitespace-pre-wrap" : "truncate")}>{prompt.summary}</code>
					{long && (
						<button type="button" onClick={() => setExpanded(!expanded)} aria-expanded={expanded} title={t("details")} aria-label={t("details")} className="grid size-6 shrink-0 place-items-center rounded-md text-ink-500 hover:bg-ink-800 hover:text-ink-100">
							<ChevronDown className={clsx("size-3.5 transition-transform", expanded && "rotate-180")} />
						</button>
					)}
					<div className="flex shrink-0 items-center gap-1.5">
						<button type="button" onClick={() => answer("deny")} className="rounded-lg border border-ink-700 px-3 py-1 text-sm text-ink-200 hover:bg-ink-800">
							{t("deny")}
						</button>
						<button type="button" autoFocus onClick={() => answer("allow")} className="rounded-lg bg-ink-100 px-3 py-1 text-sm font-medium text-ink-950 hover:opacity-85">
							{t("allow")}
						</button>
					</div>
				</div>
				{expanded && prompt.detail && <pre className="max-h-48 overflow-auto border-t hairline px-3.5 py-2 font-mono text-xs break-all whitespace-pre-wrap text-ink-400">{prompt.detail}</pre>}
				{(prompt.alwaysLabel || mine.length > 1) && (
					<div className="flex items-center justify-between gap-3 border-t hairline px-3.5 py-1.5 text-xs text-ink-500">
						{prompt.alwaysLabel ? (
							<button type="button" onClick={() => answer("always")} className="truncate text-left hover:text-ink-100">
								{t("always", { rule: prompt.alwaysLabel })}
							</button>
						) : (
							<span />
						)}
						{mine.length > 1 && <span className="shrink-0">{t("more", { n: mine.length - 1 })}</span>}
					</div>
				)}
			</div>
		</div>
	);
}
