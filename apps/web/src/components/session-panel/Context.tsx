import clsx from "clsx";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import type { ContextCategory, ContextItem, SessionStats } from "@bambao/protocol";
import { fmtTokens } from "../../lib/format.ts";
import { defineMessages, useT } from "../../lib/i18n.ts";
import { call, refreshStats, toast, useStore } from "../../lib/store.ts";
import { PanelSection } from "./PanelSection.tsx";

const M = defineMessages({
	zh: {
		title: "上下文",
		drag: "拖动调整顺序",
		used: "已使用 {p}",
		estimated: "估算",
		unanalyzed: "对话内容（估算）",
		unanalyzedHint: "发送一条消息后，这里会显示详细分类",
		untilCompact: "距自动压缩还剩 {n}",
		compact: "压缩会话",
		compacting: "开始压缩上下文…",
		usage: "累计用量",
		input: "输入 {n}",
		output: "输出 {n}",
		cacheHit: "缓存命中 {p}",
		mcpTools: "MCP 工具",
		memoryFiles: "记忆文件",
		agents: "自定义智能体",
		skills: "Skills",
		// Claude Code's context rows, by their stable id.
		system_prompt: "系统提示词",
		system_tools: "系统工具",
		mcp_tools: "MCP 工具",
		mcp_instructions: "MCP 服务器指令",
		mcp_tools_deferred: "MCP 工具（延迟加载）",
		system_tools_deferred: "系统工具（延迟加载）",
		custom_agents: "自定义智能体",
		memory_files: "记忆文件",
		messages: "消息",
		autocompact_buffer: "自动压缩缓冲区",
		compact_buffer: "压缩缓冲区",
		free_space: "可用空间",
		// Estimated parts for runtimes without their own report.
		system: "系统提示词",
		tools: "工具定义",
		user: "用户消息",
		assistant: "助手回复",
		toolResults: "工具结果",
		other: "其他",
	},
	en: {
		title: "Context",
		drag: "Drag to reorder",
		used: "{p} used",
		estimated: "estimate",
		unanalyzed: "Conversation (estimate)",
		unanalyzedHint: "Send a message to see the detailed breakdown",
		untilCompact: "{n} left before auto-compact",
		compact: "Compact",
		compacting: "Compacting context…",
		usage: "Usage so far",
		input: "In {n}",
		output: "Out {n}",
		cacheHit: "Cache hit {p}",
		mcpTools: "MCP tools",
		memoryFiles: "Memory files",
		agents: "Custom agents",
		skills: "Skills",
		system_prompt: "System prompt",
		system_tools: "System tools",
		mcp_tools: "MCP tools",
		mcp_instructions: "MCP server instructions",
		mcp_tools_deferred: "MCP tools (deferred)",
		system_tools_deferred: "System tools (deferred)",
		custom_agents: "Custom agents",
		memory_files: "Memory files",
		messages: "Messages",
		autocompact_buffer: "Auto-compact buffer",
		compact_buffer: "Compact buffer",
		free_space: "Free space",
		system: "System prompt",
		tools: "Tool definitions",
		user: "User messages",
		assistant: "Assistant replies",
		toolResults: "Tool results",
		other: "Other",
	},
});

type Key = keyof (typeof M)["zh"];

/** Colour per context row; rows without one of their own share a neutral grey so the coloured few stand out. */
const COLORS: Record<string, string> = {
	messages: "#3b82f6",
	system_tools: "#f97316",
	mcp_tools: "#10b981",
	memory_files: "#14b8a6",
	user: "#60a5fa",
	assistant: "#3b82f6",
	toolResults: "#f97316",
	tools: "#a855f7",
};
const NEUTRAL = "#8b8b93";
const BUFFER = "var(--color-ink-600)";
const FREE = "rgb(var(--hair) / 0.14)";

interface Row {
	key: string;
	label: string;
	tokens: number;
	color: string;
	kind: ContextCategory["kind"];
}

/** Rows of the context list: the runtime's own report when there is one, else the local estimate. */
function contextRows(stats: SessionStats, label: (id: string, fallback: string) => string): Row[] {
	if (stats.detail) {
		return stats.detail.categories
			.filter((c) => c.tokens > 0)
			.map((c, i) => ({
				key: c.id ?? `${c.name}-${i}`,
				label: c.id ? label(c.id, c.name) : c.name,
				tokens: c.tokens,
				color: c.kind === "free" ? FREE : c.kind === "buffer" || c.kind === "deferred" ? BUFFER : (COLORS[c.id ?? ""] ?? NEUTRAL),
				kind: c.kind,
			}));
	}
	const parts = (["system", "tools", "user", "assistant", "toolResults", "other"] as const).map((k) => ({ key: k, label: label(k, k), tokens: stats.breakdown[k] ?? 0, color: COLORS[k] ?? NEUTRAL, kind: "used" as const }));
	const free = Math.max(stats.contextWindow - stats.contextTokens, 0);
	// A resumed Claude Code chat has a total but no breakdown until its first turn: show the total as one row rather than only the free space.
	const split: Row[] = parts.filter((p) => p.tokens > 0);
	if (split.length === 0 && stats.contextTokens > 0) split.push({ key: "unanalyzed", label: label("unanalyzed", "estimate"), tokens: stats.contextTokens, color: NEUTRAL, kind: "used" });
	return [...split, ...(free > 0 ? [{ key: "free_space", label: label("free_space", "free"), tokens: free, color: FREE, kind: "free" as const }] : [])];
}

const pct = (n: number, of: number) => (of > 0 ? `${((n / of) * 100).toFixed(1)}%` : "");

function RowGroup({ rows, window_, muted }: { rows: Row[]; window_: number; muted?: boolean }) {
	if (rows.length === 0) return null;
	return (
		<ul className="mb-2.5">
			{rows.map((r) => {
				const deferred = r.kind === "deferred";
				return (
					<li key={r.key} className={clsx("grid min-h-7 grid-cols-[0.875rem_1fr_3.25rem_3.25rem] items-center gap-2.5 text-sm tabular-nums", muted ? "text-ink-400" : "text-ink-200")}>
						<span className="size-3 rounded-[3px]" style={{ background: r.color }} />
						<span className="truncate">{r.label}</span>
						<span className={clsx("text-right", deferred ? "text-ink-500" : "text-ink-400")}>{fmtTokens(r.tokens)}</span>
						<span className={clsx("text-right", deferred ? "text-ink-500" : muted ? "text-ink-400" : "font-semibold text-ink-100")}>{deferred ? "—" : pct(r.tokens, window_)}</span>
					</li>
				);
			})}
		</ul>
	);
}

/** A count row that unfolds into what it is made of, heaviest first; a plain row when the runtime did not list the items. */
function ItemGroup({ label, count, items }: { label: string; count: number; items?: ContextItem[] }) {
	const [open, setOpen] = useState(false);
	const sorted = useMemo(() => [...(items ?? [])].sort((a, b) => b.tokens - a.tokens), [items]);
	if (sorted.length === 0)
		return (
			<div className="flex min-h-7 items-center gap-2 text-sm text-ink-400">
				<span className="size-3.5 shrink-0" />
				<span className="flex-1">{label}</span>
				<span className="text-ink-500 tabular-nums">{count}</span>
			</div>
		);
	return (
		<div>
			<button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex min-h-7 w-full items-center gap-2 text-left text-sm text-ink-400 hover:text-ink-200">
				{open ? <ChevronDown className="size-3.5 shrink-0" /> : <ChevronRight className="size-3.5 shrink-0" />}
				<span className="flex-1">{label}</span>
				<span className="text-ink-500 tabular-nums">{count}</span>
			</button>
			{open && (
				<ul className="mb-1 max-h-60 overflow-y-auto pl-5.5">
					{sorted.map((it, i) => (
						<li key={`${i}-${it.name}`} className="flex min-h-6 items-center gap-2 text-xs text-ink-400" title={it.title ? `${it.name}
${it.title}` : it.name}>
							<span className="min-w-0 flex-1 truncate">{it.name}</span>
							<span className="shrink-0 text-ink-500 tabular-nums">{fmtTokens(it.tokens)}</span>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}

/** How full the context is and what fills it, grouped as in-window, reserve and deferred, then the compact action. */
export function Context() {
	const t = useT(M);
	const sessionId = useStore((s) => s.session?.id);
	const stats = useStore((s) => s.session?.stats);
	const compacting = useStore((s) => s.session?.banner?.kind === "compaction");
	const streaming = useStore((s) => s.session?.isStreaming ?? false);
	const [starting, setStarting] = useState(false);
	if (!stats || !(stats.contextWindow > 0)) return null;
	const label = (id: string, fallback: string) => {
		const v = t(id as Key);
		return v === id ? fallback : v;
	};
	const rows = contextRows(stats, label);
	const window_ = stats.contextWindow;
	const used = stats.contextTokens;
	const detail = stats.detail;
	const usedPct = `${Math.round((used / window_) * 100)}%`;
	const counts = detail
		? ([
				["mcpTools", detail.mcpTools],
				["memoryFiles", detail.memoryFiles],
				["agents", detail.agents],
				["skills", detail.skills ?? 0],
			] as const).filter(([, n]) => n > 0)
		: [];
	const prompt = stats.inputTokens + stats.cacheReadTokens;
	const compact = async () => {
		if (!sessionId || starting || compacting) return;
		setStarting(true);
		const ok = await call((c) => c.rpc("chat.compact", { sessionId })).finally(() => setStarting(false));
		if (ok === undefined) return;
		toast(t("compacting"));
		void refreshStats();
	};
	return (
		<PanelSection id="context" title={t("title")} summary={t("used", { p: usedPct })} dragLabel={t("drag")}>
			<div className="mb-2 flex items-baseline justify-between">
				<span className="text-sm font-semibold text-ink-100">
					{t("used", { p: usedPct })}
					{stats.contextEstimated && <span className="ml-1.5 text-xs font-normal text-ink-500">{t("estimated")}</span>}
				</span>
				<span className="text-sm text-ink-400 tabular-nums">
					{fmtTokens(used)} / {fmtTokens(window_)}
				</span>
			</div>
			{/* One bar, a segment per in-window row: the list below reads as its legend. */}
			<div className="mb-3 flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-[rgb(var(--hair)/0.08)]">
				{rows
					.filter((r) => r.kind === "used")
					.map((r) => (
						<span key={r.key} className="h-full" style={{ width: `${(r.tokens / window_) * 100}%`, background: r.color }} />
					))}
			</div>
			<RowGroup rows={rows.filter((r) => r.kind === "used")} window_={window_} />
			{rows.some((r) => r.key === "unanalyzed") && <p className="-mt-1.5 mb-2.5 text-xs text-ink-500">{t("unanalyzedHint")}</p>}
			<RowGroup rows={rows.filter((r) => r.kind === "buffer" || r.kind === "free")} window_={window_} muted />
			<RowGroup rows={rows.filter((r) => r.kind === "deferred")} window_={window_} muted />
			{counts.length > 0 && (
				<div className="mb-2.5">
					{counts.map(([k, n]) => (
						<ItemGroup key={k} label={t(k)} count={n} items={k === "skills" ? undefined : detail?.items?.[k]} />
					))}
				</div>
			)}
			{prompt + stats.outputTokens > 0 && (
				<>
					<div className="mb-1 text-xs text-ink-500">{t("usage")}</div>
					<div className="mb-2 flex flex-wrap items-center gap-x-1.5 text-xs text-ink-400 tabular-nums">
						<span>{t("input", { n: fmtTokens(stats.inputTokens + stats.cacheReadTokens + stats.cacheWriteTokens) })}</span>
						<span className="text-ink-600">·</span>
						<span>{t("output", { n: fmtTokens(stats.outputTokens) })}</span>
						{stats.cacheReadTokens > 0 && (
							<>
								<span className="text-ink-600">·</span>
								<span>{t("cacheHit", { p: `${Math.round((stats.cacheReadTokens / prompt) * 100)}%` })}</span>
							</>
						)}
					</div>
				</>
			)}
			<div className="flex items-center justify-between gap-2">
				<span className="min-w-0 truncate text-xs text-ink-500">{detail?.autoCompactAt ? t("untilCompact", { n: fmtTokens(Math.max(detail.autoCompactAt - used, 0)) }) : ""}</span>
				<button
					type="button"
					disabled={streaming || starting || compacting}
					onClick={() => void compact()}
					className="inline-flex shrink-0 items-center gap-0.5 text-xs text-ink-400 transition-colors enabled:hover:text-ink-200 disabled:opacity-40"
				>
					{t("compact")}
					<ChevronRight className="size-3" />
				</button>
			</div>
		</PanelSection>
	);
}
