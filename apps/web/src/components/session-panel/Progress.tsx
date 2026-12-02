import clsx from "clsx";
import { Check, ChevronRight, Target } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { SubagentRun } from "@bambao/protocol";
import { defineMessages, useT } from "../../lib/i18n.ts";
import { NO_SUBAGENTS, pluginActive, selectSubagent, useStore } from "../../lib/store.ts";
import { currentTodos, type Todo } from "../../lib/todos.ts";
import { formatElapsed, isLive, StateIcon, useNow } from "../SubagentPanel.tsx";
import { GoalTurns } from "../GoalTurns.tsx";
import { PanelSection } from "./PanelSection.tsx";

const M = defineMessages({
	zh: {
		title: "进度",
		drag: "拖动调整顺序",
		running: "运行中",
		idle: "空闲",
		nothing: "没有进行中的目标、任务或子代理",
		goal: "目标",
		turns: "第 {n} / {max} 轮",
		goalTurns: "目标 {n}/{max} 轮",
		tasks: "任务",
		taskCount: "任务 {done}/{total}",
		allDone: "全部完成",
		more: "还有 {n} 项",
		all: "全部",
		less: "收起",
		subagents: "子代理",
		subagentCount: "{n} 个子代理",
	},
	en: {
		title: "Progress",
		drag: "Drag to reorder",
		running: "Running",
		idle: "Idle",
		nothing: "No goal, tasks or subagents in progress",
		goal: "Goal",
		turns: "Turn {n} / {max}",
		goalTurns: "Goal {n}/{max} turns",
		tasks: "Tasks",
		taskCount: "Tasks {done}/{total}",
		allDone: "All done",
		more: "{n} more",
		all: "All",
		less: "Less",
		subagents: "Subagents",
		subagentCount: "{n} subagents",
	},
});

/** Items shown before "n more": the one being worked and the next ones up. */
const TASK_PEEK = 3;

function Label({ children, right }: { children: ReactNode; right?: ReactNode }) {
	return (
		<div className="mt-2.5 mb-1 flex items-center text-xs text-ink-500 first:mt-0">
			<span>{children}</span>
			{right && <span className="ml-auto font-mono">{right}</span>}
		</div>
	);
}

function Meter({ value }: { value: number }) {
	return (
		<div className="my-1 h-1 overflow-hidden rounded-full bg-[rgb(var(--hair)/0.06)]">
			<span className="block h-full rounded-full bg-ink-200 transition-[width] duration-500" style={{ width: `${Math.min(Math.max(value, 0), 1) * 100}%` }} />
		</div>
	);
}

/** The panel's live dot: the only place the skin's accent colour shows, and only while something runs. */
export function LiveMark({ children }: { children: ReactNode }) {
	return (
		<span className="inline-flex items-center gap-1.5">
			<span className="size-1.5 animate-breathe rounded-full bg-ember-500" />
			{children}
		</span>
	);
}

function TaskMark({ status, live }: { status: Todo["status"]; live: boolean }) {
	if (status === "completed")
		return (
			<span className="grid size-4 shrink-0 place-items-center rounded-full bg-ink-200 text-ink-950">
				<Check className="size-2.5" strokeWidth={3} />
			</span>
		);
	if (status === "in_progress") return <span className={clsx("size-4 shrink-0 rounded-full border-[1.5px] border-transparent border-t-ember-500 border-r-ember-500", live ? "animate-spin" : "opacity-60")} />;
	return <span className="size-4 shrink-0 rounded-full border-[1.5px] border-[rgb(var(--hair)/0.18)]" />;
}

function Tasks({ todos, live }: { todos: Todo[]; live: boolean }) {
	const t = useT(M);
	const [all, setAll] = useState(false);
	const done = todos.filter((x) => x.status === "completed").length;
	// Start at the item being worked (or the first open one) so the list shows what is next, not what is behind.
	const at = Math.max(
		todos.findIndex((x) => x.status === "in_progress"),
		todos.findIndex((x) => x.status !== "completed"),
		0,
	);
	const shown = all ? todos : todos.slice(at, at + TASK_PEEK);
	const hidden = todos.length - shown.length;
	return (
		<>
			<Label right={done === todos.length ? t("allDone") : `${done} / ${todos.length}`}>{t("tasks")}</Label>
			<Meter value={done / todos.length} />
			<ul>
				{shown.map((item, i) => (
					<li key={`${i}-${item.content}`} className={clsx("flex min-h-7.5 items-center gap-2.5 text-sm", item.status === "in_progress" ? "text-ink-100" : "text-ink-400")}>
						<TaskMark status={item.status} live={live} />
						<span className={clsx("min-w-0 flex-1 truncate", item.status === "completed" && "line-through")}>{item.status === "in_progress" ? item.activeForm || item.content : item.content}</span>
					</li>
				))}
			</ul>
			{(hidden > 0 || all) && todos.length > TASK_PEEK && (
				<button type="button" onClick={() => setAll(!all)} className="flex min-h-7 w-full items-center gap-2.5 text-sm text-ink-500 hover:text-ink-300">
					<span className="size-4 shrink-0" />
					<span className="flex-1 text-left">{all ? "" : t("more", { n: hidden })}</span>
					<span className="inline-flex items-center gap-0.5 text-xs">
						{all ? t("less") : t("all")}
						<ChevronRight className={clsx("size-3 transition-transform", all && "-rotate-90")} />
					</span>
				</button>
			)}
		</>
	);
}

function Subagents({ runs }: { runs: SubagentRun[] }) {
	const t = useT(M);
	const now = useNow(runs.some(isLive));
	return (
		<>
			<Label>{t("subagents")}</Label>
			<ul>
				{runs.map((run) => (
					<li key={run.id}>
						<button
							type="button"
							onClick={() => selectSubagent(run.id)}
							title={run.task}
							className={clsx("-mx-1.5 flex min-h-7.5 w-[calc(100%+0.75rem)] items-center gap-2.5 rounded-md px-1.5 text-left text-sm hover:bg-[rgb(var(--hair)/0.06)]", isLive(run) ? "text-ink-100" : "text-ink-400")}
						>
							<StateIcon state={run.state} className="size-4 rounded" />
							<span className="min-w-0 flex-1 truncate">{run.task || run.agent}</span>
							<span className="shrink-0 font-mono text-xs text-ink-500 tabular-nums">{formatElapsed((run.endedAt ?? now) - run.startedAt)}</span>
						</button>
					</li>
				))}
			</ul>
		</>
	);
}

/** What the agent is doing now: the goal, the checklist and the subagents, newest first. */
export function Progress() {
	const t = useT(M);
	const streaming = useStore((s) => s.session?.isStreaming ?? false);
	const goal = useStore((s) => s.session?.goal ?? null);
	const messages = useStore((s) => s.session?.messages);
	const todosOn = useStore((s) => pluginActive(s.plugins, "todos"));
	const runs = useStore((s) => s.session?.subagents ?? NO_SUBAGENTS);
	const todos = todosOn && messages ? currentTodos(messages, streaming) : [];
	const ordered = [...runs].sort((a, b) => Number(isLive(b)) - Number(isLive(a)) || b.startedAt - a.startedAt);
	const done = todos.filter((x) => x.status === "completed").length;
	const live = runs.filter(isLive).length;

	const facts = [
		todos.length > 0 ? t("taskCount", { done, total: todos.length }) : null,
		goal && !todos.length ? t("goalTurns", { n: goal.turns, max: goal.maxTurns }) : null,
		live > 0 ? t("subagentCount", { n: live }) : null,
	].filter(Boolean);
	const summary = streaming ? <LiveMark>{[t("running"), ...facts].join(" · ")}</LiveMark> : facts.join(" · ") || t("idle");

	return (
		<PanelSection id="progress" title={t("title")} summary={summary} action={streaming ? <span className="text-xs text-ink-500"><LiveMark>{t("running")}</LiveMark></span> : undefined} dragLabel={t("drag")}>
			{!goal && todos.length === 0 && runs.length === 0 && <p className="text-xs text-ink-500">{t("nothing")}</p>}
			{goal && (
				<>
					<Label right={<GoalTurns goal={goal} />}>{t("goal")}</Label>
					<div className="flex min-h-7.5 items-center gap-2.5 text-sm text-ink-100" title={goal.objective}>
						<Target className="size-4 shrink-0 text-ink-500" />
						<span className="min-w-0 flex-1 truncate">{goal.objective}</span>
					</div>
					<Meter value={goal.maxTurns > 0 ? goal.turns / goal.maxTurns : 0} />
				</>
			)}
			{todos.length > 0 && <Tasks todos={todos} live={streaming} />}
			{ordered.length > 0 && <Subagents runs={ordered} />}
		</PanelSection>
	);
}
