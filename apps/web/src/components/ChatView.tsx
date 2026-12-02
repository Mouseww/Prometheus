import { ArrowDown, Bug, FileCode, FolderTree, LoaderCircle, RotateCcw, ScanSearch } from "lucide-react";
import clsx from "clsx";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { haptic } from "../lib/haptics.ts";
import { defineMessages, useT } from "../lib/i18n.ts";
import { loadEarlier, useStore } from "../lib/store.ts";
import { ChatWidthControls } from "./ChatWidthControls.tsx";
import { Composer } from "./Composer.tsx";
import { PermissionBar } from "./PermissionBar.tsx";
import { QueuedPrompts } from "./QueuedPrompts.tsx";
import { MessageList } from "./MessageList.tsx";
import { TaskPanel } from "./TaskPanel.tsx";
import { HeroMark } from "./ui.tsx";

const M = defineMessages({
	zh: {
		opening: "正在打开会话…",
		toBottom: "回到最新",
		syncing: "正在同步最新内容…",
		headlineAsk: "{hi}，想做点什么？",
		tagline: "我是 Bambao，你的 AI 助手。可以帮你读写文件、执行命令、查资料、写代码，先想清楚再动手。",
		night: "夜深了",
		morning: "早上好",
		noon: "中午好",
		afternoon: "下午好",
		evening: "晚上好",
		s1t: "梳理项目",
		s1: "帮我快速梳理这个项目的结构、技术栈和关键模块",
		s2t: "排查问题",
		s2: "帮我排查一个问题：",
		s3t: "代码审查",
		s3: "审查最近的改动，指出潜在的 bug 和可以改进的地方",
		s4t: "写个脚本",
		s4: "帮我写一个脚本，用来",
	},
	en: {
		opening: "Opening conversation…",
		toBottom: "Jump to latest",
		syncing: "Syncing the latest…",
		headlineAsk: "{hi}. What shall we do?",
		tagline: "I'm Bambao, your AI assistant. I can read and write files, run commands, look things up and write code, thinking first before acting.",
		night: "Burning the midnight oil",
		morning: "Good morning",
		noon: "Good afternoon",
		afternoon: "Good afternoon",
		evening: "Good evening",
		s1t: "Map the project",
		s1: "Give me a quick tour of this project: structure, tech stack and key modules",
		s2t: "Debug an issue",
		s2: "Help me track down a problem: ",
		s3t: "Review changes",
		s3: "Review the recent changes and point out likely bugs and improvements",
		s4t: "Write a script",
		s4: "Write me a script that ",
	},
});

function Widgets({ placement }: { placement: string }) {
	const widgets = useStore((s) => s.session?.widgets);
	const list = Object.entries(widgets ?? {}).filter(([, w]) => w.placement === placement);
	if (!list.length) return null;
	return (
		<div className="chat-col mx-auto mb-2 w-full space-y-1.5 px-5">
			{list.map(([key, w]) => (
				<pre key={key} className="overflow-x-auto rounded-lg border hairline bg-ink-900/70 px-3 py-2 font-mono text-xs text-ink-300">
					{w.lines.join("\n")}
				</pre>
			))}
		</div>
	);
}

export function ChatView() {
	const [box, setBox] = useState<HTMLDivElement | null>(null);
	return (
		<div ref={setBox} className="relative flex min-h-0 flex-1 flex-col">
			<ChatBody />
			<ChatWidthControls container={box} />
		</div>
	);
}

function ChatBody() {
	const t = useT(M);
	const session = useStore((s) => s.session);
	const booted = useStore((s) => s.booted);
	const opening = useStore((s) => s.opening);
	const scroller = useRef<HTMLDivElement | null>(null);
	const pinned = useRef(true);
	const [away, setAway] = useState(false);
	// The scroll container is unmounted whenever the view swaps to the placeholder / new-chat page (e.g. a messages reset)
	// and comes back at scrollTop 0. A fresh container always starts at the end, otherwise the chat appears to jump to the top.
	// Right after a conversation opens, its content keeps growing for a moment (images, highlighting, size estimates of
	// skipped messages settling). Until the user touches the scroller, that growth keeps the view at the end instead of
	// leaving it wherever the first layout put it, which is what made the chat jump two or three times.
	const settleUntil = useRef(0);
	const touched = useRef(false);
	const dragging = useRef(false);
	const settling = () => Date.now() < settleUntil.current && !touched.current;
	const beginSettle = () => {
		settleUntil.current = Date.now() + 2000;
		touched.current = false;
	};
	const attach = useCallback((el: HTMLDivElement | null) => {
		scroller.current = el;
		if (el) {
			beginSettle();
			pinned.current = true;
			el.scrollTop = el.scrollHeight;
		}
	}, []);
	const observer = useRef<ResizeObserver | null>(null);
	const content = useCallback((node: HTMLDivElement | null) => {
		observer.current?.disconnect();
		observer.current = null;
		if (!node || typeof ResizeObserver === "undefined") return;
		observer.current = new ResizeObserver(() => {
			const el = scroller.current;
			if (el && (pinned.current || settling())) {
				pinned.current = true;
				el.scrollTop = el.scrollHeight;
			}
		});
		observer.current.observe(node);
	}, []);

	// Another conversation opens at its end, whatever was scrolled in the previous one, before it is painted.
	useLayoutEffect(() => {
		beginSettle();
		pinned.current = true;
		const el = scroller.current;
		if (el) el.scrollTop = el.scrollHeight;
	}, [session?.id, opening]);

	// Layout effect, not a passive one: content that arrives after the switch must not be painted at the top first.
	useLayoutEffect(() => {
		const el = scroller.current;
		if (el && pinned.current) el.scrollTop = el.scrollHeight;
	});

	// The user just sent something: bring the end into view, wherever the reading position was.
	const sentMarks = (session?.pending ? 1 : 0) + (session?.queue.followUp.length ?? 0) + (session?.queue.steering.length ?? 0);
	useLayoutEffect(() => {
		if (sentMarks === 0) return;
		pinned.current = true;
		const el = scroller.current;
		if (el) el.scrollTop = el.scrollHeight;
	}, [sentMarks]);

	if (!session && !booted) {
		return (
			<div className="grid flex-1 place-items-center text-ink-500">
				<LoaderCircle className="size-5 animate-spin" />
			</div>
		);
	}

	// Switched to a conversation whose contents are still on the way: show that the click landed.
	if (opening && session?.id !== opening.id) return <Opening title={opening.title} />;

	// No session yet, or one that has not received its first message: the new-chat page, which also hosts the workspace chooser.
	if (!session || (session.messages.length === 0 && !session.pending)) return <NewChat />;

	return (
		<>
			{session.banner && (
				<div className="flex items-center justify-center gap-2 border-b border-ember-500/20 bg-ember-500/8 py-1.5 text-xs text-ember-200">
					{session.banner.kind === "retry" ? <RotateCcw className="size-3" /> : <LoaderCircle className="size-3 animate-spin" />}
					<span className="truncate">{session.banner.text}</span>
				</div>
			)}
			<div
				ref={attach}
				onWheel={(e) => {
					touched.current = true;
					// Scrolling up is an explicit leave-the-bottom: drop the pin at once so no re-pin snaps the view back.
					if (e.deltaY < 0) pinned.current = false;
				}}
				onTouchStart={() => {
					touched.current = true;
					dragging.current = true;
				}}
				onTouchEnd={() => (dragging.current = false)}
				onTouchCancel={() => (dragging.current = false)}
				onPointerDown={() => (touched.current = true)}
				onKeyDown={() => (touched.current = true)}
				onScroll={(e) => {
					const el = e.currentTarget;
					// Not the user: the browser moved the view (scroll anchoring, size estimates of skipped messages). Put it back at the end.
					if (settling()) {
						if (el.scrollHeight - el.scrollTop - el.clientHeight > 1) el.scrollTop = el.scrollHeight;
						return;
					}
					const gap = el.scrollHeight - el.scrollTop - el.clientHeight;
					// Finger on the screen and the view is off the end: the user is leaving the bottom, so unpin immediately
					// instead of waiting for the 80px threshold (inside it, re-pinning fought the drag and made the view tremble).
					if (dragging.current && gap > 2) pinned.current = false;
					else pinned.current = gap < 80;
					setAway(gap > 240);
				}}
				className="relative min-h-0 flex-1 overflow-y-auto"
			>
				{session.preview && (
					<div className="sticky top-0 z-10 flex h-0 justify-center">
						<span className="mt-2 flex h-6 items-center gap-1.5 rounded-full border border-ink-700 bg-ink-900/90 px-2.5 text-xs text-ink-400 sheen">
							<LoaderCircle className="size-3 animate-spin" /> {t("syncing")}
						</span>
					</div>
				)}
				<div key={session.id} ref={content} className="animate-fade">
					<MessageList key={session.id} messages={session.messages} offset={session.messageOffset} onLoadEarlier={loadEarlier} tools={session.tools} streaming={session.isStreaming} pending={session.pending} />
				</div>
			</div>
			{/* Floats just above the composer while the view is away from the end. */}
			<div className="relative z-10 h-0">
				<button
					type="button"
					onClick={() => {
						const el = scroller.current;
						if (!el) return;
						haptic("tap");
						pinned.current = true;
						el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
					}}
					className={clsx(
						"absolute bottom-3 left-1/2 grid size-9 -translate-x-1/2 place-items-center rounded-full border border-ink-700 bg-pop text-ink-200 shadow-[0_2px_12px_rgb(0_0_0/0.18)] transition-[opacity,transform,background-color,color] duration-200 hover:bg-ink-800 hover:text-ink-50 active:scale-95",
						away ? "translate-y-0 scale-100 opacity-100" : "pointer-events-none translate-y-2 scale-90 opacity-0",
					)}
					title={t("toBottom")}
					aria-label={t("toBottom")}
					aria-hidden={!away}
					tabIndex={away ? 0 : -1}
				>
					<ArrowDown className="size-4" />
				</button>
			</div>
			<QueuedPrompts />
			<Widgets placement="aboveEditor" />
			<TaskPanel />
			<PermissionBar />
			<Composer />
			<Widgets placement="belowEditor" />
		</>
	);
}

/** Placeholder while a conversation never seen in this tab comes over the network: its title, and the shape of a chat. */
function Opening({ title }: { title?: string }) {
	const t = useT(M);
	const bar = "rounded-2xl bg-ink-800/70 animate-pulse";
	return (
		<div className="flex min-h-0 flex-1 flex-col animate-fade" aria-busy="true">
			<div className="chat-col mx-auto flex w-full flex-1 flex-col justify-end gap-5 overflow-hidden px-5 pb-6">
				<div className={clsx(bar, "ml-auto h-10 w-2/5")} />
				<div className="space-y-2.5">
					<div className={clsx(bar, "h-3.5 w-11/12")} />
					<div className={clsx(bar, "h-3.5 w-4/5")} />
					<div className={clsx(bar, "h-3.5 w-3/5")} />
				</div>
				<div className={clsx(bar, "ml-auto h-10 w-1/3")} />
				<div className="space-y-2.5">
					<div className={clsx(bar, "h-3.5 w-5/6")} />
					<div className={clsx(bar, "h-3.5 w-2/3")} />
				</div>
			</div>
			<div className="chat-col mx-auto flex w-full items-center justify-center gap-2 px-5 pb-6 text-sm text-ink-400">
				<LoaderCircle className="size-4 shrink-0 animate-spin text-ember-400" />
				<span className="truncate">{title || t("opening")}</span>
			</div>
		</div>
	);
}

function greetingKey(): "night" | "morning" | "noon" | "afternoon" | "evening" {
	const h = new Date().getHours();
	return h < 5 ? "night" : h < 11 ? "morning" : h < 13 ? "noon" : h < 18 ? "afternoon" : h < 23 ? "evening" : "night";
}

const SUGGESTIONS = [
	{ title: "s1t", text: "s1", icon: FolderTree },
	{ title: "s2t", text: "s2", icon: Bug },
	{ title: "s3t", text: "s3", icon: ScanSearch },
	{ title: "s4t", text: "s4", icon: FileCode },
] as const;

/** Landing page for a chat that has no messages yet: branding plus the shared composer with a workspace chooser. */
function NewChat() {
	const t = useT(M);
	const [greeting] = useState(greetingKey);
	return (
		<>
			<div className="ambient flex min-h-0 flex-1 flex-col justify-center overflow-y-auto">
			{/* One thing on screen: a short greeting and the composer. Suggestions are quiet capsules under it. */}
			<div className="flex flex-col items-center px-4 pt-6 pb-3 text-center md:px-6">
				<HeroMark className="mb-3 animate-pop" />
				<h2 className="animate-rise font-display text-xl font-semibold tracking-[-0.01em] [animation-delay:80ms]">{t("headlineAsk", { hi: t(greeting) })}</h2>
			</div>
			<Composer newChat />
			<div className="flex flex-wrap justify-center gap-2 px-4 pt-1 pb-6">
				{SUGGESTIONS.map((s, i) => (
					<button
						key={s.title}
						type="button"
						onClick={() => {
							haptic("tap");
							useStore.setState({ editorText: { text: t(s.text), nonce: Date.now() } });
						}}
						style={{ animationDelay: `${140 + i * 40}ms` }}
						title={t(s.text)}
						className="spotlight tap-press flex animate-rise items-center gap-1.5 rounded-full border hairline px-3 py-1.5 text-sm text-ink-400 transition-[color,background-color,border-color,transform] hover:-translate-y-0.5 hover:border-ink-600 hover:bg-[rgb(var(--hair)/0.05)] hover:text-ink-100 max-md:min-h-10"
					>
						<s.icon className="size-3.5 text-ink-500" />
						{t(s.title)}
					</button>
				))}
			</div>
			</div>
		</>
	);
}
