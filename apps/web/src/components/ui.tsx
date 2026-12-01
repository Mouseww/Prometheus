import clsx from "clsx";
import { X } from "lucide-react";
import { type ComponentProps, createContext, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes, useContext, useEffect, useId, useRef, useState } from "react";
import { haptic } from "../lib/haptics.ts";
import { useStore } from "../lib/store.ts";

const ModalClose = createContext<(() => void) | null>(null);

/** Floating window over the chat; Esc, the backdrop and the header close button all dismiss it. */
export function Modal({ onClose, children, floatingClose }: { onClose: () => void; children: ReactNode; floatingClose?: boolean }) {
	const dialogOpen = useStore((s) => s.uiQueue.length > 0);
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => e.key === "Escape" && !dialogOpen && onClose();
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [onClose, dialogOpen]);

	return (
		<div className="absolute inset-0 z-20 grid animate-backdrop place-items-center bg-black/35 backdrop-blur-sm md:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
			<div role="dialog" aria-modal className="@container relative flex h-full w-full max-w-6xl animate-pop flex-col sheen overflow-hidden border-ink-700 bg-pop md:max-h-[52rem] md:rounded-2xl md:border">
				{floatingClose && <CloseButton onClose={onClose} className="absolute top-2.5 right-2.5 z-10" />}
				<ModalClose.Provider value={onClose}>{children}</ModalClose.Provider>
			</div>
		</div>
	);
}

/** Small centred dialog inside the nearest positioned ancestor (e.g. a Modal); Esc closes only this layer. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.key !== "Escape") return;
			e.stopImmediatePropagation();
			onClose();
		};
		window.addEventListener("keydown", onKey, true);
		return () => window.removeEventListener("keydown", onKey, true);
	}, [onClose]);

	return (
		<div className="absolute inset-0 z-30 m-0 flex animate-backdrop items-end justify-center bg-black/35 backdrop-blur-[2px] md:items-center md:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
			<div role="dialog" aria-modal aria-label={title} className="max-h-full w-full max-w-lg max-md:animate-sheet-up md:animate-pop sheen space-y-4 overflow-y-auto rounded-2xl border border-ink-700 bg-pop p-5 max-md:rounded-b-none max-md:rounded-t-[22px] max-md:border-x-0 max-md:border-b-0 max-md:pb-[max(1.25rem,env(safe-area-inset-bottom))]">
				<i className="mx-auto -mt-2 mb-1 hidden h-1 w-9 rounded-full bg-ink-600 max-md:block" aria-hidden />
				<div className="flex items-center justify-between gap-3">
					<h2 className="font-display text-lg font-semibold tracking-tight">{title}</h2>
					<CloseButton onClose={onClose} className="-mr-1.5" />
				</div>
				{children}
			</div>
		</div>
	);
}

function CloseButton({ onClose, className }: { onClose: () => void; className?: string }) {
	return (
		<button type="button" onClick={onClose} aria-label="Close" className={clsx("shrink-0 rounded-full p-1.5 text-ink-400 transition-[background-color,color,transform] duration-150 hover:bg-ink-800 hover:text-ink-100 active:scale-90 max-md:p-3", className)}>
			<X className="size-4" />
		</button>
	);
}

export function Button({ variant = "ghost", className, ...props }: ComponentProps<"button"> & { variant?: "primary" | "accent" | "ghost" | "danger" | "outline" | "destructive" }) {
	return (
		<button
			type="button"
			{...props}
			className={clsx(
				"inline-flex items-center justify-center gap-1.5 rounded-[10px] px-3.5 py-1.5 text-sm font-medium transition-[background-color,border-color,color,opacity,transform] duration-150 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 max-md:min-h-11",
				"focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ember-400",
				variant === "primary" && "btn-glow bg-ink-100 text-ink-950 hover:opacity-85",
				variant === "accent" && "btn-glow bg-ember-500 text-white hover:bg-ember-400",
				variant === "ghost" && "text-ink-300 hover:bg-ink-800 hover:text-ink-100",
				variant === "outline" && "border border-ink-700 text-ink-200 hover:bg-ink-850",
				variant === "danger" && "text-rose-400 hover:bg-rose-400/10",
				variant === "destructive" && "bg-rose-400 text-white hover:bg-rose-400/85",
				className,
			)}
		/>
	);
}

const fieldClass =
	"w-full rounded-[10px] border border-ink-700 bg-ink-950 px-3 py-2 text-sm text-ink-100 placeholder:text-ink-500 transition-colors focus:border-ember-500 focus:outline-none focus:ring-4 focus:ring-ember-500/15 max-md:min-h-11";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
	return <input {...props} className={clsx(fieldClass, className)} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
	return <textarea {...props} className={clsx(fieldClass, "resize-y", className)} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
	return <select {...props} className={clsx(fieldClass, "select-chev appearance-none pr-8", className)} />;
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
	return (
		<label className="block space-y-1.5">
			<span className="text-xs font-semibold text-ink-300">{label}</span>
			{children}
			{hint && <span className="block text-xs text-ink-500">{hint}</span>}
		</label>
	);
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
	const onClose = useContext(ModalClose);
	return (
		<header className="flex flex-wrap items-end gap-x-4 gap-y-2 px-4 pt-5 pb-3 @3xl:px-8 @3xl:pt-8 @3xl:pb-4">
			<div className="order-1 min-w-[min(100%,15rem)] flex-1">
				<h1 className="font-display text-xl font-semibold tracking-[-0.012em] @3xl:text-2xl">{title}</h1>
				{subtitle && <p className="mt-1 text-sm text-ink-400">{subtitle}</p>}
			</div>
			{actions && <div className="order-2 flex items-center gap-2 @max-3xl:order-3 @max-3xl:w-full @max-3xl:justify-end">{actions}</div>}
			{onClose && <CloseButton onClose={onClose} className="order-3 self-start @max-3xl:order-2 @3xl:-mr-3" />}
		</header>
	);
}

export function Badge({ children, tone = "muted" }: { children: ReactNode; tone?: "muted" | "ember" | "moss" | "rose" | "sky" }) {
	return (
		<span
			className={clsx(
				"inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
				tone === "muted" && "bg-ink-800 text-ink-300",
				tone === "ember" && "bg-ember-500/12 text-ember-400",
				tone === "moss" && "bg-moss-400/12 text-moss-400",
				tone === "rose" && "bg-rose-400/12 text-rose-400",
				tone === "sky" && "bg-sky-400/12 text-sky-400",
			)}
		>
			{children}
		</span>
	);
}

export function Empty({ icon, title, children }: { icon: ReactNode; title: string; children?: ReactNode }) {
	return (
		<div className="flex flex-col items-center justify-center gap-3 px-4 py-20 text-center">
			<div className="grid size-11 place-items-center rounded-[14px] bg-ink-850 text-ink-400">{icon}</div>
			<h3 className="font-display text-lg font-semibold">{title}</h3>
			{children && <div className="max-w-sm text-sm text-ink-400">{children}</div>}
		</div>
	);
}

/** Teardrop eye patch of the Bambao panda, drawn for the left eye (docs/brand/bambao-small.svg). */
const PANDA_PATCH = "M6 -98C58 -96 78 -30 70 24C62 82 20 112 -22 104C-66 95 -78 40 -64 -14C-50 -66 -36 -100 6 -98Z";

function PandaEye({ x, mirror, animated }: { x: number; mirror?: boolean; animated?: boolean }) {
	const eye = (
		<g transform={`translate(${x} 674) scale(${mirror ? -1.85 : 1.85} 1.85) rotate(-26)`}>
			<path d={PANDA_PATCH} fill="#000" />
			<circle cx="10" cy="-20" r="32" fill="#fff" />
			<circle cx="13" cy="-31" r="19" fill="#141416" />
			{animated && <circle cx="17" cy="-36" r="6" fill="#fff" />}
		</g>
	);
	// The blink is a CSS transform, so it lives on a wrapper: on the <g> above it would replace the placement transform.
	return animated ? <g className="hero-panda-eye">{eye}</g> : eye;
}

/** One lit ear: a glossy black ball with a soft highlight; the rim light only shows on the black tile. */
function PandaEar({ id, x, right, animated }: { id: string; x: number; right?: boolean; animated?: boolean }) {
	const r = 182;
	const hx = x - r * 0.3;
	const hy = 430 - r * 0.42;
	return (
		<g className={animated ? clsx("hero-panda-ear", right && "hero-panda-ear-r") : undefined}>
			<circle cx={x} cy="430" r={r} fill={`url(#${id}-ear)`} />
			<circle className="bm-black" cx={x} cy="430" r={r - 5} fill="none" stroke={`url(#${id}-rim)`} strokeWidth="46" filter={`url(#${id}-blur3)`} />
			<ellipse cx={hx} cy={hy} rx={r * 0.3} ry={r * 0.16} fill="#fff" opacity=".3" transform={`rotate(-28 ${hx} ${hy})`} filter={`url(#${id}-blur10)`} />
		</g>
	);
}

/**
 * The Bambao mark at small sizes (docs/brand/bambao-small.svg and bambao-black-small.svg): a lit panda peeking up
 * into its tile. The tile follows the theme through CSS (.bm-black / .bm-white): black on the light theme, light grey
 * on the dark theme, so the tile never melts into the page.
 */
export function BrandMark({ className, animated = false }: { className?: string; animated?: boolean }) {
	const id = useId().replace(/:/g, "");
	return (
		<svg viewBox="0 0 1024 1024" className={className} aria-hidden>
			<defs>
				<clipPath id={`${id}-tile`}>
					<rect width="1024" height="1024" rx="232" />
				</clipPath>
				<linearGradient id={`${id}-black`} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#151517" />
					<stop offset="1" stopColor="#030304" />
				</linearGradient>
				<linearGradient id={`${id}-white`} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#eef0f3" />
					<stop offset="1" stopColor="#cfd4dc" />
				</linearGradient>
				<radialGradient id={`${id}-halo`}>
					<stop offset="0" stopColor="#3fd68a" stopOpacity=".55" />
					<stop offset="1" stopColor="#3fd68a" stopOpacity="0" />
				</radialGradient>
				<radialGradient id={`${id}-back`}>
					<stop offset="0" stopColor="#e8ecf2" stopOpacity=".34" />
					<stop offset=".6" stopColor="#e8ecf2" stopOpacity=".1" />
					<stop offset="1" stopColor="#e8ecf2" stopOpacity="0" />
				</radialGradient>
				<radialGradient id={`${id}-ear`} cx=".36" cy=".3" r=".78">
					<stop offset="0" stopColor="#5a5c64" />
					<stop offset=".38" stopColor="#1c1d21" />
					<stop offset="1" stopColor="#000" />
				</radialGradient>
				<linearGradient id={`${id}-rim`} x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stopColor="#fff" stopOpacity=".85" />
					<stop offset=".42" stopColor="#fff" stopOpacity="0" />
				</linearGradient>
				{/* Neutral grey-white face lit from the top left (docs/brand/v25 #01). */}
				<radialGradient id={`${id}-face`} cx=".36" cy=".1" r=".92">
					<stop offset="0" stopColor="#fff" />
					<stop offset=".3" stopColor="#f8f9fa" />
					<stop offset=".6" stopColor="#e6e8eb" />
					<stop offset=".86" stopColor="#ccd0d6" />
					<stop offset="1" stopColor="#b6bbc3" />
				</radialGradient>
				<filter id={`${id}-shadow`} x="-40%" y="-40%" width="180%" height="180%">
					<feDropShadow dx="0" dy="44" stdDeviation="56" floodColor="#1a1f2b" floodOpacity=".26" />
					<feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#1a1f2b" floodOpacity=".26" />
				</filter>
				<filter id={`${id}-blur3`}>
					<feGaussianBlur stdDeviation="3" />
				</filter>
				<filter id={`${id}-blur10`} x="-50%" y="-50%" width="200%" height="200%">
					<feGaussianBlur stdDeviation="10" />
				</filter>
			</defs>
			<g clipPath={`url(#${id}-tile)`}>
				<g className="bm-black">
					<rect width="1024" height="1024" fill={`url(#${id}-black)`} />
					<circle cx="512" cy="810" r="580" fill={`url(#${id}-halo)`} />
					<circle cx="512" cy="470" r="560" fill={`url(#${id}-back)`} />
				</g>
				<rect className="bm-white" width="1024" height="1024" fill={`url(#${id}-white)`} />
				<g filter={`url(#${id}-shadow)`}>
					<PandaEar id={id} x={196} animated={animated} />
					<PandaEar id={id} x={828} right animated={animated} />
					<ellipse cx="512" cy="960" rx="556" ry="499" fill={`url(#${id}-face)`} />
				</g>
				<PandaEye x={338} animated={animated} />
				<PandaEye x={686} mirror animated={animated} />
				<path d="M484.8 806.6c16-9.6 38.4-9.6 54.4 0c-3.2 17.6-14.4 27.2-27.2 28.8c-12.8-1.6-24-11.2-27.2-28.8Z" fill="#141416" />
				{/* Tile edge: a light rim lifts the black tile off a light page; a faint dark line holds the grey tile. */}
				<rect className="bm-black" width="1024" height="1024" rx="232" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="44" />
				<rect className="bm-white" width="1024" height="1024" rx="232" fill="none" stroke="#000" strokeOpacity=".1" strokeWidth="20" />
			</g>
		</svg>
	);
}

/** The animated mark for the new-chat hero: blinks and twitches on its own, and a tap gives the ears a playful nudge. */
export function HeroMark({ className }: { className?: string }) {
	const [nudge, setNudge] = useState(false);
	const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
	useEffect(() => () => clearTimeout(timer.current), []);
	const onNudge = () => {
		haptic("nudge");
		clearTimeout(timer.current);
		setNudge(false);
		// Next frame, so a repeated tap restarts the animation instead of being swallowed.
		requestAnimationFrame(() => {
			setNudge(true);
			timer.current = setTimeout(() => setNudge(false), 520);
		});
	};
	return (
		<button type="button" aria-label="Bambao" tabIndex={-1} onClick={onNudge} className={clsx("hero-mark cursor-pointer", nudge && "is-nudge", className)}>
			<BrandMark animated className="hero-mark-svg size-14 rounded-[14px] shadow-[0_10px_28px_-8px_rgb(0_0_0/0.45)] md:size-12" />
		</button>
	);
}

/**
 * Height + fade transition for content that appears and disappears. The children stay mounted until the
 * closing animation has finished, so the content never pops out.
 */
export function Collapse({ open, children, className }: { open: boolean; children: ReactNode; className?: string }) {
	const [mounted, setMounted] = useState(open);
	const [shown, setShown] = useState(open);
	useEffect(() => {
		if (open) {
			setMounted(true);
			// Two frames: the collapsed state must be painted once or the browser skips the transition.
			let b = 0;
			const a = requestAnimationFrame(() => (b = requestAnimationFrame(() => setShown(true))));
			return () => {
				cancelAnimationFrame(a);
				cancelAnimationFrame(b);
			};
		}
		setShown(false);
		const timer = setTimeout(() => setMounted(false), 240);
		return () => clearTimeout(timer);
	}, [open]);
	if (!mounted) return null;
	return (
		<div className={clsx("collapse-grid grid", shown ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0", className)}>
			<div className="min-h-0 overflow-hidden">{children}</div>
		</div>
	);
}
