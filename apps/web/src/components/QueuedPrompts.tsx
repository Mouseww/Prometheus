import { CornerDownRight, ListEnd, Pencil, X } from "lucide-react";
import { defineMessages, useT } from "../lib/i18n.ts";
import { unqueue, useStore } from "../lib/store.ts";

const M = defineMessages({
	zh: { queued: "排队中 · {q}", steered: "插队中 · {q}", editQueued: "编辑（取回输入框）", withdraw: "撤回" },
	en: { queued: "Queued · {q}", steered: "Steering · {q}", editQueued: "Edit (move back to the composer)", withdraw: "Withdraw" },
});

/**
 * Messages waiting for the running turn (queued behind it, or steering it). They sit above everything else that stacks over
 * the composer (widgets, the task list, changes), so what is about to be sent is always the first thing above the input.
 */
export function QueuedPrompts() {
	const t = useT(M);
	const queue = useStore((s) => s.session?.queue);
	const queued = [
		...(queue?.steering ?? []).map((q, index) => ({ q, steer: true, index })),
		...(queue?.followUp ?? []).map((q, index) => ({ q, steer: false, index })),
	];
	if (queued.length === 0) return null;
	return (
		<div className="chat-col mx-auto mb-2 flex w-full flex-col gap-1 px-4 md:px-6">
			{queued.map(({ q, steer, index }) => (
				<div key={`${steer ? "s" : "f"}${index}`} className="group/q flex min-w-0 items-center gap-1.5 text-xs text-ink-400" title={q}>
					{steer ? <CornerDownRight className="size-3 shrink-0 text-ember-300" /> : <ListEnd className="size-3 shrink-0 text-ink-500" />}
					<span className="min-w-0 flex-1 truncate">{t(steer ? "steered" : "queued", { q })}</span>
					<button type="button" title={t("editQueued")} onClick={() => void unqueue(steer ? "steer" : "followUp", index, q, true)} className="shrink-0 rounded p-1 text-ink-500 hover:bg-ink-800 hover:text-ink-100">
						<Pencil className="size-3" />
					</button>
					<button type="button" title={t("withdraw")} onClick={() => void unqueue(steer ? "steer" : "followUp", index, q, false)} className="shrink-0 rounded p-1 text-ink-500 hover:bg-ink-800 hover:text-rose-400">
						<X className="size-3" />
					</button>
				</div>
			))}
		</div>
	);
}
