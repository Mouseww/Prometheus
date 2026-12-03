import { Folder, GitBranch, Laptop, Server, Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import { defineMessages, useT } from "../lib/i18n.ts";
import { usePanelWidth } from "../lib/panelWidth.ts";
import { platformName } from "../lib/platforms.ts";
import { setPrefs, usePrefs } from "../lib/prefs.ts";
import { openSettings, pluginActive, pluginCall, refreshStats, useStore } from "../lib/store.ts";
import { useIsMobile } from "../lib/viewport.ts";
import { BranchPicker } from "./BranchPicker.tsx";
import { ResizeHandle } from "./ResizeHandle.tsx";
import { Context } from "./session-panel/Context.tsx";
import { Outputs } from "./session-panel/Outputs.tsx";
import { isDefaultOrder, PanelSection, resolveOrder, SectionDragProvider, type SectionId } from "./session-panel/PanelSection.tsx";
import { Progress } from "./session-panel/Progress.tsx";

const M = defineMessages({
	zh: {
		title: "会话侧栏",
		close: "关闭",
		drag: "拖动调整顺序",
		env: "环境",
		local: "本电脑",
		personal: "个人对话",
		connectors: "连接器",
		connected: "{n} 个已连接",
		manage: "管理",
		more: "显示更多",
		less: "收起",
		reordered: "已自定义排列",
		resetOrder: "恢复默认顺序",
	},
	en: {
		title: "Session panel",
		close: "Close",
		drag: "Drag to reorder",
		env: "Environment",
		local: "This computer",
		personal: "Personal chat",
		connectors: "Connectors",
		connected: "{n} connected",
		manage: "Manage",
		more: "Show more",
		less: "Show less",
		reordered: "Custom order",
		resetOrder: "Restore default order",
	},
});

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
	const where = local ? t("local") : platformName(target.httpBase, target.label);
	return (
		<PanelSection id="environment" title={t("env")} summary={[where, branch ?? workspace?.name].filter(Boolean).join(" · ")} dragLabel={t("drag")}>
			<EnvRow icon={local ? Laptop : Server}>
				<span className="truncate">{where}</span>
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
		</PanelSection>
	);
}

interface ConnectorItem {
	id: string;
	provider: string;
	label: string;
	account?: string;
	policy: "read-only" | "confirm" | "allow";
}
interface ProviderName {
	id: string;
	name: string;
}

const FOLD = 5;

/** The accounts connected under Settings > Connectors (GitHub, Jira, databases...), not the agent's MCP servers. */
function Connectors() {
	const t = useT(M);
	const enabled = useStore((s) => pluginActive(s.plugins, "connectors"));
	const [items, setItems] = useState<ConnectorItem[]>([]);
	const [names, setNames] = useState<ProviderName[]>([]);
	const [all, setAll] = useState(false);
	useEffect(() => {
		if (!enabled) return;
		let live = true;
		void Promise.all([pluginCall<ConnectorItem[]>("connectors", "list"), pluginCall<ProviderName[]>("connectors", "providers")]).then(([list, providers]) => {
			if (!live) return;
			setItems(list ?? []);
			setNames(providers ?? []);
		});
		return () => {
			live = false;
		};
	}, [enabled]);
	if (!enabled || items.length === 0) return null;
	const shown = all ? items : items.slice(0, FOLD);
	const providerName = (id: string) => names.find((n) => n.id === id)?.name ?? id;
	return (
		<PanelSection
			id="connectors"
			title={t("connectors")}
			summary={t("connected", { n: items.length })}
			dragLabel={t("drag")}
			action={
				<button type="button" onClick={() => openSettings("connectors")} className="text-xs text-ink-500 hover:text-ink-200">
					{t("manage")}
				</button>
			}
		>
			<ul className="space-y-0.5">
				{shown.map((c) => (
					<li key={c.id} className="flex min-h-8 items-center gap-2.5 text-sm" title={c.account ? `${c.label} · ${c.account}` : c.label}>
						<span className="grid size-5 shrink-0 place-items-center rounded-md border hairline text-xs text-ink-400 uppercase">{providerName(c.provider).slice(0, 1)}</span>
						<span className="min-w-0 flex-1 truncate text-ink-200">{c.label}</span>
						<span className="max-w-[45%] shrink-0 truncate text-xs text-ink-500">{c.account ?? providerName(c.provider)}</span>
					</li>
				))}
			</ul>
			{items.length > FOLD && (
				<button type="button" onClick={() => setAll(!all)} className="mt-1 text-xs text-ink-500 hover:text-ink-200">
					{all ? t("less") : t("more")}
				</button>
			)}
		</PanelSection>
	);
}

const LIVE_STATS_MS = 5000;

const SECTIONS: Record<SectionId, () => React.ReactNode> = {
	progress: Progress,
	outputs: Outputs,
	context: Context,
	environment: Environment,
	connectors: Connectors,
};

/**
 * The open chat at a glance, on the right. Sections run from what moves now to what stays in the background (progress,
 * output, context, environment, connectors); each folds, and the user can drag them into another order, kept for every
 * chat. Stats are re-read when it opens and after every run.
 */
export function SessionPanel() {
	const t = useT(M);
	const open = usePrefs((p) => p.sessionPanel);
	const sessionId = useStore((s) => s.session?.id);
	const streaming = useStore((s) => s.session?.isStreaming ?? false);
	const isMobile = useIsMobile();
	const saved = usePrefs((p) => p.sessionPanelOrder);
	const order = resolveOrder(saved);
	const pw = usePanelWidth("session", { min: 260, max: 560, edge: "left" });
	useEffect(() => {
		if (open && sessionId && !streaming) void refreshStats();
	}, [open, sessionId, streaming]);
	// While a run goes on the context fills up: re-read it every few seconds so the panel can be watched rising.
	useEffect(() => {
		if (!open || !sessionId || !streaming) return;
		const timer = setInterval(() => void refreshStats(), LIVE_STATS_MS);
		return () => clearInterval(timer);
	}, [open, sessionId, streaming]);
	if (!open || !sessionId) return null;
	return (
		<aside
			className="relative flex w-[20rem] shrink-0 flex-col border-l hairline bg-pop max-md:absolute max-md:inset-y-0 max-md:right-0 max-md:z-30 max-md:w-[min(22rem,100%)] max-md:shadow-2xl"
			style={!isMobile && pw.width !== null ? { width: pw.width } : undefined}
			aria-label={t("title")}
		>
			{!isMobile && <ResizeHandle panel={pw} />}
			{/* On a phone the panel covers the chat and its toggle is tucked in the "more" menu, so it carries its own way out. */}
			{isMobile && (
				<div className="flex shrink-0 items-center justify-between border-b hairline px-4 py-1.5">
					<span className="text-sm font-medium text-ink-200">{t("title")}</span>
					<button type="button" onClick={() => setPrefs({ sessionPanel: false })} className="rounded-lg p-2.5 text-ink-400 hover:bg-ink-800 hover:text-ink-100" title={t("close")} aria-label={t("close")}>
						<X className="size-4" />
					</button>
				</div>
			)}
			<div className="min-h-0 flex-1 overflow-y-auto">
				<SectionDragProvider order={order}>
					{order.map((id) => {
						const Body = SECTIONS[id];
						return <Body key={id} />;
					})}
				</SectionDragProvider>
				{!isDefaultOrder(order) && (
					<div className="flex items-center gap-1.5 px-4 py-2.5 text-xs text-ink-500">
						{t("reordered")}
						<button type="button" onClick={() => setPrefs({ sessionPanelOrder: [] })} className="text-ink-400 underline underline-offset-2 hover:text-ink-200">
							{t("resetOrder")}
						</button>
					</div>
				)}
			</div>
		</aside>
	);
}
