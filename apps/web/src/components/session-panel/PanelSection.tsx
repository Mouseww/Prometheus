import clsx from "clsx";
import { ChevronDown, GripVertical } from "lucide-react";
import { createContext, useContext, useState, type DragEvent, type ReactNode } from "react";
import { FOLDED_BY_DEFAULT, isDefaultOrder, moveSection, type SectionId } from "../../lib/panelOrder.ts";
import { setPrefs, usePrefs } from "../../lib/prefs.ts";

export { isDefaultOrder, resolveOrder, type SectionId } from "../../lib/panelOrder.ts";

interface DragState {
	dragging: SectionId | null;
	over: { id: SectionId; after: boolean } | null;
	start: (id: SectionId) => void;
	hover: (id: SectionId, after: boolean) => void;
	drop: (id: SectionId, after: boolean) => void;
	end: () => void;
}

const DragContext = createContext<DragState | null>(null);

/** Drag-to-reorder for the panel's sections; the order is saved in prefs and so applies to every chat. */
export function SectionDragProvider({ order, children }: { order: readonly SectionId[]; children: ReactNode }) {
	const [dragging, setDragging] = useState<SectionId | null>(null);
	const [over, setOver] = useState<{ id: SectionId; after: boolean } | null>(null);
	const end = () => {
		setDragging(null);
		setOver(null);
	};
	const value: DragState = {
		dragging,
		over,
		start: setDragging,
		hover: (id, after) => setOver((o) => (o?.id === id && o.after === after ? o : { id, after })),
		drop: (id, after) => {
			if (dragging && dragging !== id) {
				const next = moveSection(order, dragging, id, after);
				setPrefs({ sessionPanelOrder: isDefaultOrder(next) ? [] : next });
			}
			end();
		},
		end,
	};
	return <DragContext.Provider value={value}>{children}</DragContext.Provider>;
}

/** Whether a section is open: the user's last choice, else its default. */
function useOpen(id: SectionId): [boolean, () => void] {
	const folded = usePrefs((p) => p.sessionPanelFolded[id]);
	const open = folded === undefined ? !FOLDED_BY_DEFAULT.has(id) : !folded;
	const toggle = () => setPrefs({ sessionPanelFolded: { ...usePrefs.getState().sessionPanelFolded, [id]: open } });
	return [open, toggle];
}

const below = (e: DragEvent<HTMLElement>) => {
	const r = e.currentTarget.getBoundingClientRect();
	return e.clientY > r.top + r.height / 2;
};

interface PanelSectionProps {
	id: SectionId;
	title: string;
	/** One line shown at the right of the header while the section is folded. */
	summary?: ReactNode;
	/** Shown at the right of the header while the section is open (a live mark, a "manage" link). */
	action?: ReactNode;
	dragLabel: string;
	children: ReactNode;
}

/** A foldable, draggable block of the session panel: a 12px grey title, a one-line summary when folded, a grip on hover. */
export function PanelSection({ id, title, summary, action, dragLabel, children }: PanelSectionProps) {
	const [open, toggle] = useOpen(id);
	const drag = useContext(DragContext);
	const isDragging = drag?.dragging === id;
	const mark = drag?.dragging && drag.dragging !== id && drag.over?.id === id ? (drag.over.after ? "after" : "before") : null;
	return (
		<section
			data-section={id}
			className={clsx(
				"group/sec border-b hairline px-4 transition-opacity",
				open ? "pb-3" : "pb-0.5",
				isDragging && "opacity-40",
				mark === "before" && "shadow-[inset_0_2px_0_var(--color-ember-500)]",
				mark === "after" && "shadow-[inset_0_-2px_0_var(--color-ember-500)]",
			)}
			onDragOver={(e) => {
				if (!drag?.dragging) return;
				e.preventDefault();
				e.dataTransfer.dropEffect = "move";
				drag.hover(id, below(e));
			}}
			onDrop={(e) => {
				if (!drag?.dragging) return;
				e.preventDefault();
				drag.drop(id, below(e));
			}}
		>
			<div className="flex h-9 items-center">
				<button type="button" onClick={toggle} aria-expanded={open} className="flex h-9 min-w-0 flex-1 items-center gap-1 text-left">
					<h3 className="shrink-0 text-xs font-semibold text-ink-400">{title}</h3>
					<ChevronDown className={clsx("size-3.5 shrink-0 text-ink-500 transition-transform", !open && "-rotate-90")} />
					<span className="ml-auto min-w-0 truncate pl-2 text-xs text-ink-500">{open ? null : summary}</span>
				</button>
				{open && action && <div className="ml-2 flex shrink-0 items-center">{action}</div>}
				<span
					draggable
					role="button"
					aria-label={dragLabel}
					title={dragLabel}
					onDragStart={(e) => {
						e.dataTransfer.effectAllowed = "move";
						e.dataTransfer.setData("text/plain", id);
						const sec = e.currentTarget.closest("section");
						if (sec) e.dataTransfer.setDragImage(sec, 20, 18);
						drag?.start(id);
					}}
					onDragEnd={() => drag?.end()}
					className={clsx(
						"-mr-1.5 ml-1 grid h-6 w-5 shrink-0 cursor-grab place-items-center rounded-md text-ink-500 transition-opacity hover:bg-ink-850 hover:text-ink-300 active:cursor-grabbing",
						isDragging ? "opacity-100" : "opacity-0 group-hover/sec:opacity-100 focus-visible:opacity-100",
					)}
				>
					<GripVertical className="size-3.5" />
				</span>
			</div>
			{open && children}
		</section>
	);
}
