import clsx from "clsx";
import { Briefcase, Check, ChevronDown, User } from "lucide-react";
import { useMemo } from "react";
import { haptic } from "../lib/haptics.ts";
import { defineMessages, useT } from "../lib/i18n.ts";
import { type Space, sessionSpace } from "../lib/spaces.ts";
import { setSpace, useSpace, useStore } from "../lib/store.ts";
import { usePopover } from "./TitleBar.tsx";

const M = defineMessages({
	zh: { personal: "个人", work: "工作", hint: "Ctrl+1 个人 · Ctrl+2 工作", waiting: "另一边有 {n} 件事等你" },
	en: { personal: "Personal", work: "Work", hint: "Ctrl+1 personal · Ctrl+2 work", waiting: "{n} thing(s) on the other side need you" },
});

/** Unseen finished runs per space (plus questions waiting on the user in the personal one). */
function useUnseen(): Record<Space, number> {
	const home = useStore((s) => s.assistant?.home ?? null);
	const sessions = useStore((s) => s.sessions);
	const marks = useStore((s) => s.marks);
	const waiting = useStore((s) => s.assistant?.pending.length ?? 0);
	return useMemo(() => {
		const n: Record<Space, number> = { personal: 0, work: 0 };
		for (const sess of sessions) if (marks[sess.id]) n[sessionSpace(sess, home)]++;
		n.personal += waiting;
		return n;
	}, [sessions, marks, home, waiting]);
}

/**
 * The same choice as a small heading of the chat list ("Work ⌄"): switching spaces is occasional, so it does not take the
 * most visible row of the sidebar. A dot on it says something is waiting on the other side.
 */
export function SpaceMenu() {
	const t = useT(M);
	const space = useSpace();
	const unseen = useUnseen();
	const { open, setOpen, ref } = usePopover();
	const other: Space = space === "work" ? "personal" : "work";
	const items: { id: Space; label: string; icon: typeof User }[] = [
		{ id: "personal", label: t("personal"), icon: User },
		{ id: "work", label: t("work"), icon: Briefcase },
	];
	return (
		<div ref={ref} className="relative">
			<button type="button" onClick={() => setOpen(!open)} aria-expanded={open} title={t("hint")} className="flex items-center gap-1 rounded-md px-1 py-0.5 text-xs font-semibold tracking-wide text-ink-500 hover:bg-ink-800 hover:text-ink-200">
				{t(space)}
				<ChevronDown className={clsx("size-3 transition-transform duration-150", open && "rotate-180")} />
				{unseen[other] > 0 && <span className="size-1.5 rounded-full bg-ember-500" title={t("waiting", { n: unseen[other] })} />}
			</button>
			{open && (
				<div role="menu" className="absolute top-full left-0 z-40 mt-1 w-48 animate-rise rounded-xl border border-ink-700 bg-pop p-1 shadow-[0_12px_32px_rgb(0_0_0/0.14)]">
					{items.map(({ id, label, icon: Icon }) => (
						<button
							key={id}
							type="button"
							role="menuitemradio"
							aria-checked={space === id}
							onClick={() => {
								setOpen(false);
								if (id !== space) haptic("tap");
								void setSpace(id);
							}}
							className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-sm text-ink-200 hover:bg-[rgb(var(--hair)/0.06)]"
						>
							<Icon className="size-4 text-ink-400" />
							<span className="flex-1">{label}</span>
							{space === id ? <Check className="size-3.5 text-ink-300" /> : unseen[id] > 0 && <span className="min-w-4 rounded-full bg-ember-500 px-1 text-center font-mono text-xs leading-4 font-semibold text-white">{unseen[id]}</span>}
						</button>
					))}
					<div className="px-2.5 pt-1 pb-0.5 text-xs text-ink-500">{t("hint")}</div>
				</div>
			)}
		</div>
	);
}

/** Two-way switch at the top of the sidebar. The badge counts finished or failed runs the user has not looked at in the other space. */
export function SpaceSwitcher() {
	const t = useT(M);
	const space = useSpace();
	const home = useStore((s) => s.assistant?.home ?? null);
	const sessions = useStore((s) => s.sessions);
	const marks = useStore((s) => s.marks);
	const waiting = useStore((s) => s.assistant?.pending.length ?? 0);
	// Computed here, not in the selector: a selector that returns a new object every time makes the store re-render forever.
	const unseen = useMemo(() => {
		const n: Record<Space, number> = { personal: 0, work: 0 };
		for (const sess of sessions) if (marks[sess.id]) n[sessionSpace(sess, home)]++;
		n.personal += waiting;
		return n;
	}, [sessions, marks, home, waiting]);
	const items: { id: Space; label: string; icon: typeof User }[] = [
		{ id: "personal", label: t("personal"), icon: User },
		{ id: "work", label: t("work"), icon: Briefcase },
	];
	return (
		<div role="tablist" title={t("hint")} className="relative grid grid-cols-2 rounded-[10px] bg-ink-800 p-0.5">
			<span
				aria-hidden
				className={clsx(
					"pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-lg bg-ink-950 shadow-[0_1px_2px_rgb(0_0_0/0.18)] transition-transform duration-300 ease-[cubic-bezier(0.22,1.18,0.36,1)]",
					space === "work" && "translate-x-full",
				)}
			/>
			{items.map(({ id, label, icon: Icon }) => {
				const on = space === id;
				const n = on ? 0 : unseen[id];
				return (
					<button
						key={id}
						type="button"
						role="tab"
						aria-selected={on}
						title={n ? t("waiting", { n }) : undefined}
						onClick={() => {
							if (!on) haptic("tap");
							void setSpace(id);
						}}
						className={clsx(
							"relative z-10 flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-sm font-medium transition-colors max-md:min-h-10",
							on ? "text-ink-100" : "text-ink-400 hover:text-ink-200",
						)}
					>
						<Icon className="size-3.5" />
						{label}
						{n > 0 && <span className="icon-pop absolute top-0.5 right-1.5 min-w-4 rounded-full bg-ember-500 px-1 text-center font-mono text-xs leading-4 font-semibold text-white">{n}</span>}
					</button>
				);
			})}
		</div>
	);
}
