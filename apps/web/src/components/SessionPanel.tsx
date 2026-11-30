import clsx from "clsx";
import { FileText, Folder, GitBranch, Laptop, Server, Sparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ContextCategory, McpServerState, SessionStats } from "@prometheus/protocol";
import { fmtTokens } from "../lib/format.ts";
import { defineMessages, useT } from "../lib/i18n.ts";
import { usePanelWidth } from "../lib/panelWidth.ts";
import { platformName } from "../lib/platforms.ts";
import { writtenFiles } from "../lib/outputs.ts";
import { usePrefs } from "../lib/prefs.ts";
import { call, openFile, openSettings, pluginActive, refreshStats, toast, useStore } from "../lib/store.ts";
import { useIsMobile } from "../lib/viewport.ts";
import { BranchPicker } from "./BranchPicker.tsx";
import { ResizeHandle } from "./ResizeHandle.tsx";

const M = defineMessages({
	zh: {
		title: "会话侧栏",
		env: "环境",
		local: "本电脑",
		personal: "个人对话",
		context: "上下文",
		used: "已使用 {p}",
		estimated: "估算",
		untilCompact: "距自动压缩还剩 {n}",
		compact: "压缩会话",
		compacting: "开始压缩上下文…",
		mcpTools: "MCP 工具",
		memoryFiles: "记忆文件",
		agents: "自定义智能体",
		skills: "Skills",
		connectors: "连接器",
		manage: "管理",
		more: "显示更多",
		less: "收起",
		failed: "连接失败",
		needsAuth: "需要授权",
		pending: "连接中…",
		disabled: "已停用",
		outputs: "输出内容",
		noOutputs: "本次对话还没有写入文件",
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
		title: "Session panel",
		env: "Environment",
		local: "This computer",
		personal: "Personal chat",
		context: "Context",
		used: "{p} used",
		estimated: "estimate",
		untilCompact: "{n} left before auto-compact",
		compact: "Compact",
		compacting: "Compacting context…",
		mcpTools: "MCP tools",
		memoryFiles: "Memory files",
		agents: "Custom agents",
		skills: "Skills",
		connectors: "Connectors",
		manage: "Manage",
		more: "Show more",
		less: "Show less",
		failed: "Failed",
		needsAuth: "Needs sign-in",
		pending: "Connecting…",
		disabled: "Disabled",
		outputs: "Output",
		noOutputs: "No files written in this chat yet",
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
	memory_files: "#14b8a6",
	user: "#60a5fa",
	assistant: "#3b82f6",
	toolResults: "#f97316",
	system: "#8b8b93",
	tools: "#a855f7",
	autocompact_buffer: "#b4b4bb",
	compact_buffer: "#b4b4bb",
};
const NEUTRAL = "#8b8b93";
const FREE = "rgb(var(--hair) / 0.12)";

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
				color: c.kind === "free" ? FREE : (COLORS[c.id ?? ""] ?? (c.kind === "buffer" ? "#b4b4bb" : NEUTRAL)),
				kind: c.kind,
			}));
	}
	const parts = (["system", "tools", "user", "assistant", "toolResults", "other"] as const).map((k) => ({ key: k, label: label(k, k), tokens: stats.breakdown[k] ?? 0, color: COLORS[k] ?? NEUTRAL, kind: "used" as const }));
	const free = Math.max(stats.contextWindow - stats.contextTokens, 0);
	return [...parts.filter((p) => p.tokens > 0), ...(free > 0 ? [{ key: "free_space", label: label("free_space", "free"), tokens: free, color: FREE, kind: "free" as const }] : [])];
}

const baseName = (p: string) => p.split(/[\\/]/).filter(Boolean).pop() ?? p;
const pct = (n: number, of: number) => (of > 0 ? `${((n / of) * 100).toFixed(1)}%` : "");

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
	return (
		<section className="border-b hairline px-4 py-3.5 last:border-b-0">
			<div className="mb-2 flex items-center justify-between">
				<h3 className="text-xs font-semibold text-ink-400">{title}</h3>
				{action}
			</div>
			{children}
		</section>
	);
}

function EnvRow({ icon: Icon, children, title }: { icon: typeof Folder; children: React.ReactNode; title?: string }) {
	return (
		<div className="flex min-h-8 items-center gap-2.5 text-sm text-ink-200" title={title}>
			<Icon className="size-4 shrink-0 text-ink-500" />
			<div className="flex min-w-0 flex-1 items-center gap-1.5">{children}</div>
		</div>
	);
}

function Environment() {
	const t = useT(M);
	const target = useStore((s) => s.client?.target);
	const cwd = useStore((s) => s.session?.cwd ?? "");
	const workspace = useStore((s) => s.workspaces.find((w) => w.id === s.session?.workspaceId));
	const runtime = useStore((s) => s.session?.runtime);
	const model = useStore((s) => s.session?.model);
	const branch = useStore((s) => s.session?.worktree?.branch);
	const git = useStore((s) => pluginActive(s.plugins, "git"));
	const local = !target || target.label === "local";
	return (
		<Section title={t("env")}>
			<EnvRow icon={local ? Laptop : Server}>
				<span className="truncate">{local ? t("local") : platformName(target.httpBase, target.label)}</span>
			</EnvRow>
			<EnvRow icon={Folder} title={cwd}>
				<span className="shrink-0">{workspace?.name ?? t("personal")}</span>
				{cwd && <span className="min-w-0 truncate text-xs text-ink-500">· {cwd}</span>}
			</EnvRow>
			{branch ? (
				<EnvRow icon={GitBranch}>
					<span className="truncate font-mono text-xs">{branch}</span>
				</EnvRow>
			) : (
				workspace &&
				git && (
					<div className="flex min-h-8 items-center text-sm text-ink-200">
						<BranchPicker down />
					</div>
				)
			)}
			{model && (
				<EnvRow icon={Sparkles}>
					<span className="truncate">{model.id}</span>
					{runtime && runtime !== "pi" && <span className="shrink-0 text-xs text-ink-500">· {runtime}</span>}
				</EnvRow>
			)}
		</Section>
	);
}

function Context() {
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
	const inWindow = rows.filter((r) => r.kind !== "deferred");
	const deferred = rows.filter((r) => r.kind === "deferred");
	const window_ = stats.contextWindow;
	const used = stats.contextTokens;
	const detail = stats.detail;
	const counts = detail
		? ([
				["mcpTools", detail.mcpTools],
				["memoryFiles", detail.memoryFiles],
				["agents", detail.agents],
				["skills", detail.skills ?? 0],
			] as const).filter(([, n]) => n > 0)
		: [];
	const compact = async () => {
		if (!sessionId || starting || compacting) return;
		setStarting(true);
		const ok = await call((c) => c.rpc("chat.compact", { sessionId })).finally(() => setStarting(false));
		if (ok === undefined) return;
		toast(t("compacting"));
		void refreshStats();
	};
	return (
		<Section title={t("context")}>
			<div className="mb-1.5 flex items-baseline justify-between text-sm">
				<span className="font-medium text-ink-100">
					{t("used", { p: `${Math.round((used / window_) * 100)}%` })}
					{stats.contextEstimated && <span className="ml-1.5 text-xs font-normal text-ink-500">{t("estimated")}</span>}
				</span>
				<span className="font-mono text-xs text-ink-400">
					{fmtTokens(used)} / {fmtTokens(window_)}
				</span>
			</div>
			{/* One bar, a segment per row: the list below reads as its legend. */}
			<div className="mb-3 flex h-1.5 gap-px overflow-hidden rounded-full bg-[rgb(var(--hair)/0.08)]">
				{inWindow
					.filter((r) => r.kind !== "free")
					.map((r) => (
						<span key={r.key} style={{ width: `${(r.tokens / window_) * 100}%`, background: r.color }} />
					))}
			</div>
			<ul className="space-y-0.5 text-sm">
				{[...inWindow, ...deferred].map((r) => (
					<li key={r.key} className={clsx("grid grid-cols-[0.75rem_1fr_auto_3.5rem] items-center gap-2 py-0.5", r.kind === "deferred" && "text-ink-500")}>
						<span className="size-2.5 rounded-[3px]" style={{ background: r.kind === "deferred" ? NEUTRAL : r.color, opacity: r.kind === "deferred" ? 0.5 : 1 }} />
						<span className="truncate text-ink-300">{r.label}</span>
						<span className="font-mono text-xs text-ink-400">{fmtTokens(r.tokens)}</span>
						<span className="text-right font-mono text-xs text-ink-500">{r.kind === "deferred" ? "—" : pct(r.tokens, window_)}</span>
					</li>
				))}
			</ul>
			{counts.length > 0 && (
				<ul className="mt-2.5 space-y-0.5 border-t hairline pt-2.5 text-sm">
					{counts.map(([k, n]) => (
						<li key={k} className="flex items-center gap-2 py-0.5 text-ink-400">
							<span className="flex-1">{t(k)}</span>
							<span className="font-mono text-xs text-ink-500">{n}</span>
						</li>
					))}
				</ul>
			)}
			<div className="mt-3 flex items-center justify-between gap-2">
				<span className="text-xs text-ink-500">{detail?.autoCompactAt ? t("untilCompact", { n: fmtTokens(Math.max(detail.autoCompactAt - used, 0)) }) : ""}</span>
				<button
					type="button"
					disabled={streaming || starting || compacting}
					onClick={() => void compact()}
					className="rounded-lg bg-ink-850 px-2.5 py-1 text-xs text-ink-200 transition-colors hover:bg-ink-800 hover:text-ink-100 disabled:opacity-40"
				>
					{t("compact")}
				</button>
			</div>
		</Section>
	);
}

const STATUS: Record<McpServerState["status"], { key: Key; tone: string } | null> = {
	connected: null,
	failed: { key: "failed", tone: "text-rose-400" },
	"needs-auth": { key: "needsAuth", tone: "text-ember-400" },
	pending: { key: "pending", tone: "text-ink-500" },
	disabled: { key: "disabled", tone: "text-ink-500" },
};
const FOLD = 5;

function Connectors() {
	const t = useT(M);
	const servers = useStore((s) => s.session?.stats?.mcp);
	const [all, setAll] = useState(false);
	if (!servers || servers.length === 0) return null;
	const shown = all ? servers : servers.slice(0, FOLD);
	return (
		<Section
			title={t("connectors")}
			action={
				<button type="button" onClick={() => openSettings("mcp")} className="text-xs text-ink-500 hover:text-ink-200">
					{t("manage")}
				</button>
			}
		>
			<ul className="space-y-0.5">
				{shown.map((s) => {
					const st = STATUS[s.status];
					return (
						<li key={s.name} className="flex min-h-8 items-center gap-2.5 text-sm">
							<span className="grid size-5 shrink-0 place-items-center rounded-md border hairline text-xs text-ink-400 uppercase">{s.name.slice(0, 1)}</span>
							<span className={clsx("min-w-0 flex-1 truncate", s.status === "connected" ? "text-ink-200" : "text-ink-400")}>{s.name}</span>
							{st && <span className={clsx("shrink-0 text-xs", st.tone)}>{t(st.key)}</span>}
						</li>
					);
				})}
			</ul>
			{servers.length > FOLD && (
				<button type="button" onClick={() => setAll(!all)} className="mt-1 text-xs text-ink-500 hover:text-ink-200">
					{all ? t("less") : t("more")}
				</button>
			)}
		</Section>
	);
}

function Outputs() {
	const t = useT(M);
	const messages = useStore((s) => s.session?.messages);
	const cwd = useStore((s) => s.session?.cwd ?? "");
	const viewer = useStore((s) => pluginActive(s.plugins, "workbench"));
	const files = useMemo(() => writtenFiles(messages ?? []), [messages]);
	return (
		<Section title={t("outputs")}>
			{files.length === 0 ? (
				<p className="text-xs text-ink-500">{t("noOutputs")}</p>
			) : (
				<ul className="space-y-0.5">
					{files.map((f) => (
						<li key={f}>
							<button
								type="button"
								disabled={!viewer}
								onClick={() => openFile(f, cwd)}
								title={f}
								className="flex min-h-8 w-full items-center gap-2.5 rounded-md px-1 text-left text-sm text-ink-200 enabled:hover:bg-[rgb(var(--hair)/0.06)]"
							>
								<FileText className="size-4 shrink-0 text-ink-500" />
								<span className="truncate">{baseName(f)}</span>
							</button>
						</li>
					))}
				</ul>
			)}
		</Section>
	);
}

/**
 * The open chat at a glance, on the right: where it runs, how full the context is and what fills it, the tool servers
 * and the files written so far. Stats are re-read when it opens and after every run.
 */
export function SessionPanel() {
	const t = useT(M);
	const open = usePrefs((p) => p.sessionPanel);
	const sessionId = useStore((s) => s.session?.id);
	const streaming = useStore((s) => s.session?.isStreaming ?? false);
	const isMobile = useIsMobile();
	const pw = usePanelWidth("session", { min: 260, max: 560, edge: "left" });
	useEffect(() => {
		if (open && sessionId && !streaming) void refreshStats();
	}, [open, sessionId, streaming]);
	if (!open || !sessionId) return null;
	return (
		<aside
			className="relative flex w-[20rem] shrink-0 flex-col border-l hairline bg-pop max-md:absolute max-md:inset-y-0 max-md:right-0 max-md:z-30 max-md:w-[min(22rem,100%)] max-md:shadow-2xl"
			style={!isMobile && pw.width !== null ? { width: pw.width } : undefined}
			aria-label={t("title")}
		>
			{!isMobile && <ResizeHandle panel={pw} />}
			<div className="min-h-0 flex-1 overflow-y-auto">
				<Environment />
				<Context />
				<Connectors />
				<Outputs />
			</div>
		</aside>
	);
}
