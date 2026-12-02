import clsx from "clsx";
import { useState } from "react";
import type { GoalState } from "@bambao/protocol";
import { defineMessages, useT } from "../lib/i18n.ts";
import { setGoalTurns } from "../lib/store.ts";

const M = defineMessages({
	zh: { turns: "第 {n} / {max} 轮", edit: "修改最多自动运行的轮数", label: "最多轮数" },
	en: { turns: "Turn {n} / {max}", edit: "Change how many turns it may run", label: "Max turns" },
});

/** The goal's turn counter; click it to change the budget (1-1000, never below the turns already used). */
export function GoalTurns({ goal, className }: { goal: GoalState; className?: string }) {
	const t = useT(M);
	const [text, setText] = useState<string | null>(null);
	const commit = () => {
		const n = Math.round(Number(text));
		setText(null);
		if (text !== null && Number.isFinite(n) && n >= 1 && n !== goal.maxTurns) void setGoalTurns(n);
	};
	if (text !== null) {
		return (
			<span className={clsx("inline-flex items-center gap-1 font-mono text-xs text-ink-400", className)}>
				{goal.turns} /
				<input
					autoFocus
					type="number"
					min={Math.max(1, goal.turns)}
					max={1000}
					value={text}
					aria-label={t("label")}
					onChange={(e) => setText(e.target.value)}
					onBlur={commit}
					onKeyDown={(e) => {
						if (e.key === "Enter") e.currentTarget.blur();
						if (e.key === "Escape") setText(null);
					}}
					className="w-14 rounded border border-ink-700 bg-ink-900 px-1.5 py-0.5 text-xs text-ink-100 outline-none focus:border-ember-500"
				/>
			</span>
		);
	}
	return (
		<button type="button" onClick={() => setText(String(goal.maxTurns))} title={t("edit")} className={clsx("font-mono text-xs text-ink-500 hover:text-ink-200", className)}>
			{t("turns", { n: goal.turns, max: goal.maxTurns })}
		</button>
	);
}
