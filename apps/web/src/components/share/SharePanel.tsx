// The frame the sharing dialogs open in. It follows ui.tsx's Dialog (pop surface, sheen, pop-in, a bottom sheet on
// phones) but is fixed to the viewport, because these open from the sidebar rather than inside a Modal.
import { type ReactNode, useEffect } from "react";
import { createPortal } from "react-dom";

export function SharePanel({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [onClose]);

	return createPortal(
		<div className="fixed inset-0 z-50 flex animate-backdrop items-end justify-center bg-black/35 backdrop-blur-sm md:items-center md:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
			<div
				role="dialog"
				aria-modal
				aria-label={label}
				className="flex max-h-[90dvh] w-full animate-pop flex-col overflow-hidden border-ink-700 bg-pop sheen max-md:rounded-t-[22px] max-md:border-t max-md:pb-[env(safe-area-inset-bottom)] md:w-[min(520px,94vw)] md:rounded-2xl md:border"
			>
				<i className="mx-auto mt-2 hidden h-1 w-9 shrink-0 rounded-full bg-ink-600 max-md:block" aria-hidden />
				{children}
			</div>
		</div>,
		document.body,
	);
}

/** A quiet note: the icon carries the tone, the text stays readable in both themes. */
export function Callout({ icon, children }: { icon: ReactNode; children: ReactNode }) {
	return (
		<div className="flex gap-2.5 rounded-xl border hairline bg-[rgb(var(--hair)/0.04)] p-3 text-xs leading-relaxed text-ink-300">
			<span className="mt-0.5 shrink-0 text-ember-500">{icon}</span>
			<div className="min-w-0 flex-1">{children}</div>
		</div>
	);
}
