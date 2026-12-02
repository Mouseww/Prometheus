import clsx from "clsx";
import { ArrowLeft, ArrowUp, ChevronRight, FolderOpen, Forward, LoaderCircle, Settings2, Square } from "lucide-react";
import { type CSSProperties, type KeyboardEvent, useEffect, useMemo, useRef, useState } from "react";
import { useT } from "../../lib/i18n.ts";
import { call, openSession, toast } from "../../lib/store.ts";
import { FolderView } from "../FolderView.tsx";
import { Markdown } from "../Markdown.tsx";
import { Badge, Button, Dialog } from "../ui.tsx";
import { type Bot, botById, type GroupDetail, type GroupMessage, groupsApi, type GroupSummary } from "./api.ts";
import { GroupSettings } from "./GroupSettings.tsx";
import { M } from "./messages.ts";

interface GroupChatProps {
	detail: GroupDetail;
	bots: Bot[];
	groups: GroupSummary[];
	onBack?: () => void;
	onRemoved: () => void;
}

const time = (at: number) => new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** One group conversation: who is in it, what was said, who is talking now, and the box to say something. */
export function GroupChat({ detail, bots, groups, onBack, onRemoved }: GroupChatProps) {
	const t = useT(M);
	const { group, messages, running } = detail;
	const members = useMemo(() => group.members.map((id) => botById(bots, id)).filter((b): b is Bot => Boolean(b)), [group.members, bots]);
	const [settings, setSettings] = useState(false);
	const [files, setFiles] = useState(false);
	const [forwarding, setForwarding] = useState<GroupMessage | null>(null);
	const scroller = useRef<HTMLDivElement>(null);

	// Follow the conversation while the reader is near the bottom; leave them alone when they scrolled up to read.
	const nearBottom = useRef(true);
	useEffect(() => {
		const el = scroller.current;
		if (el && nearBottom.current) el.scrollTop = el.scrollHeight;
	}, [messages.length, running?.botId, running?.draft?.text]);

	return (
		<div className="flex h-full min-h-0 flex-col">
			<header className="flex h-12 shrink-0 items-center gap-2 border-b hairline px-3">
				{onBack && (
					<button type="button" onClick={onBack} aria-label={t("back")} className="rounded-md p-1.5 text-ink-400 hover:bg-ink-800 hover:text-ink-100">
						<ArrowLeft className="size-4" />
					</button>
				)}
				<div className="min-w-0 flex-1">
					<div className="truncate text-sm font-semibold text-ink-100">{group.name}</div>
					<div className="truncate text-xs text-ink-500">{group.topic || t("membersN", { n: members.length })}</div>
				</div>
				<div className="flex -space-x-1.5" title={members.map((b) => b.name).join("、")}>
					{members.slice(0, 6).map((b) => (
						<span key={b.id} className="grid size-7 place-items-center rounded-full border-2 border-[var(--color-ink-950)] bg-ink-800 text-sm">
							{b.avatar}
						</span>
					))}
				</div>
				<button type="button" onClick={() => setFiles(true)} aria-label={t("files")} title={t("files")} className="rounded-md p-1.5 text-ink-400 hover:bg-ink-800 hover:text-ink-100">
					<FolderOpen className="size-4" />
				</button>
				<button type="button" onClick={() => setSettings(true)} aria-label={t("settings")} title={t("settings")} className="rounded-md p-1.5 text-ink-400 hover:bg-ink-800 hover:text-ink-100">
					<Settings2 className="size-4" />
				</button>
			</header>

			<div
				ref={scroller}
				onScroll={(e) => {
					const el = e.currentTarget;
					nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
				}}
				className="min-h-0 flex-1 overflow-y-auto px-4 py-5"
			>
				<div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
					{messages.length === 0 && !running && (
						<div className="py-16 text-center">
							<p className="text-base text-ink-200">{t("emptyChat")}</p>
							<p className="mt-1 text-xs text-ink-500">{t("emptyChatHint", { who: group.mode === "all" ? t("emptyChatAll") : (members[0]?.name ?? t("emptyChatHost")) })}</p>
						</div>
					)}
					{messages.map((m) => (
						<MessageRow key={m.id} m={m} bots={bots} onForward={m.from.kind === "system" ? undefined : () => setForwarding(m)} />
					))}
					{running && <Typing bots={bots} botId={running.botId} queue={running.queue} draft={running.draft} />}
				</div>
			</div>

			<GroupComposer groupId={group.id} members={members} running={Boolean(running)} />

			{forwarding && <ForwardDialog from={group.id} message={forwarding} groups={groups.filter((g) => g.id !== group.id && !g.archived)} onClose={() => setForwarding(null)} />}
			{files && <FilesDialog dir={detail.dir} onClose={() => setFiles(false)} />}
			{settings && <GroupSettings group={group} bots={bots} dir={detail.dir} onClose={() => setSettings(false)} onRemoved={onRemoved} />}
		</div>
	);
}

function MessageRow({ m, bots, onForward }: { m: GroupMessage; bots: Bot[]; onForward?: () => void }) {
	const t = useT(M);
	if (m.from.kind === "system") {
		return <div className={clsx("mx-auto max-w-[85%] text-center text-xs", m.status === "error" ? "text-rose-400" : "text-ink-500")}>{m.text}</div>;
	}
	if (m.from.kind === "user") {
		return (
			<div className="group/msg flex items-center justify-end gap-1">
				{onForward && <ForwardButton onClick={onForward} />}
				<div className="max-w-[85%] rounded-[18px] rounded-br-md bg-ink-800 px-4 py-2.5 text-base whitespace-pre-wrap text-ink-100">
					<Mentioned text={m.text} bots={bots} />
				</div>
			</div>
		);
	}
	const bot = botById(bots, m.from.botId);
	return (
		<div className="group/msg flex gap-3">
			<span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink-850 text-base">{bot?.avatar ?? "🤖"}</span>
			<div className="min-w-0 flex-1">
				<div className="flex items-center gap-2 text-xs">
					<span className="font-semibold text-ink-200">{bot?.name ?? t("removedBot")}</span>
					<span className="text-ink-500">{time(m.at)}</span>
					{m.status === "aborted" && <Badge>{t("aborted")}</Badge>}
					{m.status === "error" && <Badge tone="rose">{t("failed")}</Badge>}
					{onForward && <ForwardButton onClick={onForward} className="ml-auto" />}
					{m.sessionId && (
						<button type="button" onClick={() => void openSession(m.sessionId as string)} className="inline-flex items-center gap-0.5 text-ink-500 hover:text-ink-200">
							{t("process")}
							<ChevronRight className="size-3" />
						</button>
					)}
				</div>
				<div className="mt-1 text-base text-ink-100">
					<Markdown text={m.text} />
				</div>
			</div>
		</div>
	);
}

/** The user's words with @mentions of members set off. */
function Mentioned({ text, bots }: { text: string; bots: Bot[] }) {
	const names = bots.map((b) => b.name).sort((a, b) => b.length - a.length);
	if (!names.length || !text.includes("@")) return <>{text}</>;
	const escaped = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
	const parts = text.split(new RegExp(`(@(?:${[...escaped, "所有人", "all"].join("|")}))`, "i"));
	return (
		<>
			{parts.map((p, i) =>
				i % 2 === 1 ? (
					<span key={i} className="font-medium text-ember-300">
						{p}
					</span>
				) : (
					p
				),
			)}
		</>
	);
}

/** The group's shared folder: browse it here, click a file to open it beside the chat. */
function FilesDialog({ dir, onClose }: { dir: string; onClose: () => void }) {
	const t = useT(M);
	return (
		<Dialog title={t("files")} onClose={onClose}>
			<code className="block truncate rounded-lg bg-ink-950 px-3 py-2 font-mono text-xs text-ink-400" title={dir}>
				{dir}
			</code>
			<div className="max-h-[50vh] overflow-y-auto">
				<FolderView cwd={dir} onOpenFile={onClose} />
			</div>
			<div className="flex justify-end gap-2">
				<Button variant="ghost" onClick={() => void call((c) => c.rpc("system.openIn", { app: "files", path: dir }))}>
					{t("openFolder")}
				</Button>
				<Button onClick={onClose}>{t("cancel")}</Button>
			</div>
		</Dialog>
	);
}

function ForwardButton({ onClick, className }: { onClick: () => void; className?: string }) {
	const t = useT(M);
	return (
		<button type="button" onClick={onClick} title={t("forward")} aria-label={t("forward")} className={clsx("rounded-md p-1 text-ink-500 opacity-0 hover:bg-ink-800 hover:text-ink-200 focus:opacity-100 group-hover/msg:opacity-100 max-md:opacity-100", className)}>
			<Forward className="size-3.5" />
		</button>
	);
}

/** Pick another group to send a copy of one message to; it arrives as a quote, and only wakes the bots when asked to. */
function ForwardDialog({ from, message, groups, onClose }: { from: string; message: GroupMessage; groups: GroupSummary[]; onClose: () => void }) {
	const t = useT(M);
	const [respond, setRespond] = useState(false);
	const go = async (to: string) => {
		const r = await groupsApi.forward(from, message.seq, to, respond);
		if (!r) return toast(t("failedAction"), "error");
		toast(t("forwarded"));
		onClose();
	};
	return (
		<Dialog title={t("forwardTo")} onClose={onClose}>
			{groups.length === 0 && <p className="text-sm text-ink-500">{t("noOtherGroups")}</p>}
			<ul className="space-y-0.5">
				{groups.map((g) => (
					<li key={g.id}>
						<button type="button" onClick={() => void go(g.id)} className="w-full rounded-lg px-2 py-2 text-left text-sm text-ink-100 hover:bg-ink-850">
							{g.name}
						</button>
					</li>
				))}
			</ul>
			<label className="flex items-center gap-2 text-sm text-ink-300">
				<input type="checkbox" checked={respond} onChange={(e) => setRespond(e.target.checked)} />
				{t("forwardRespond")}
			</label>
			<div className="flex justify-end">
				<Button onClick={onClose}>{t("cancel")}</Button>
			</div>
		</Dialog>
	);
}

function Typing({ bots, botId, queue, draft }: { bots: Bot[]; botId: string; queue: string[]; draft?: { text: string; tool?: string } }) {
	const t = useT(M);
	const bot = botById(bots, botId);
	const next = queue.map((id) => botById(bots, id)?.name).filter(Boolean);
	return (
		<div className="flex items-start gap-3">
			<span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink-850 text-base">{bot?.avatar ?? "🤖"}</span>
			<div className="min-w-0 flex-1">
				{draft?.text.trim() && (
					<div className="mb-1 text-base text-ink-100">
						<Markdown text={draft.text} />
					</div>
				)}
				<span className="flex items-center gap-1.5 text-sm text-ink-400">
					<LoaderCircle className="size-3.5 animate-spin text-ember-400" />
					{draft?.tool ? t("usingTool", { tool: draft.tool }) : t("typing", { name: bot?.name ?? "…" })}
				</span>
			</div>
			{next.length > 0 && <span className="text-xs text-ink-500">{t("waiting", { names: next.join("、") })}</span>}
		</div>
	);
}

interface GroupComposerProps {
	groupId: string;
	members: Bot[];
	running: boolean;
}

/** The message box: Enter sends, @ suggests members, and while someone is talking the button stops them. */
function GroupComposer({ groupId, members, running }: GroupComposerProps) {
	const t = useT(M);
	const [draft, setDraft] = useState("");
	const [caret, setCaret] = useState(0);
	const [pick, setPick] = useState(0);
	const [sending, setSending] = useState(false);
	const input = useRef<HTMLTextAreaElement>(null);
	const disabled = members.length === 0;

	const mention = /(^|\s)@([^\s@]*)$/.exec(draft.slice(0, caret));
	const query = mention?.[2]?.toLowerCase();
	const suggestions = useMemo(() => (query === undefined ? [] : members.filter((b) => b.name.toLowerCase().includes(query)).slice(0, 6)), [members, query]);
	useEffect(() => setPick(0), [query]);

	const insert = (name: string) => {
		const before = draft.slice(0, caret).replace(/@([^\s@]*)$/, `@${name} `);
		const next = before + draft.slice(caret);
		setDraft(next);
		setCaret(before.length);
		requestAnimationFrame(() => {
			input.current?.focus();
			input.current?.setSelectionRange(before.length, before.length);
		});
	};

	const send = async () => {
		const text = draft.trim();
		if (!text || sending || disabled) return;
		setSending(true);
		const r = await groupsApi.send(groupId, text);
		setSending(false);
		if (!r) return toast(t("failedAction"), "error");
		setDraft("");
		setCaret(0);
	};

	const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
		if (e.nativeEvent.isComposing) return;
		if (suggestions.length) {
			if (e.key === "ArrowDown" || e.key === "ArrowUp") {
				e.preventDefault();
				setPick((p) => (p + (e.key === "ArrowDown" ? 1 : suggestions.length - 1)) % suggestions.length);
				return;
			}
			if (e.key === "Enter" || e.key === "Tab") {
				e.preventDefault();
				const b = suggestions[pick];
				if (b) insert(b.name);
				return;
			}
		}
		if (e.key === "Enter" && !e.shiftKey) {
			e.preventDefault();
			void send();
		}
	};

	return (
		<div className="shrink-0 px-4 pb-4">
			<div className="relative mx-auto w-full max-w-3xl">
				{suggestions.length > 0 && (
					<div className="sheen absolute bottom-full left-0 z-10 mb-1.5 w-64 overflow-hidden rounded-xl border border-ink-700 bg-pop p-1">
						{suggestions.map((b, i) => (
							<button
								key={b.id}
								type="button"
								onMouseDown={(e) => {
									e.preventDefault();
									insert(b.name);
								}}
								className={clsx("flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm", i === pick ? "bg-ink-800 text-ink-100" : "text-ink-300 hover:bg-ink-850")}
							>
								<span>{b.avatar}</span>
								<span className="shrink-0">{b.name}</span>
								<span className="truncate text-xs text-ink-500">{b.intro}</span>
							</button>
						))}
					</div>
				)}
				<div className="flex items-end gap-2 rounded-2xl border hairline bg-ink-900/85 p-2.5 transition-colors focus-within:border-ember-500/50">
					<textarea
						ref={input}
						rows={1}
						value={draft}
						disabled={disabled}
						placeholder={disabled ? t("composerEmpty") : t("composer")}
						onChange={(e) => {
							setDraft(e.target.value);
							setCaret(e.target.selectionStart);
						}}
						onSelect={(e) => setCaret(e.currentTarget.selectionStart)}
						onKeyDown={onKey}
						className="max-h-48 min-h-9 flex-1 resize-none bg-transparent px-1.5 py-1.5 text-lg text-ink-100 placeholder:text-ink-500 focus:outline-none disabled:cursor-not-allowed"
						style={{ fieldSizing: "content" } as CSSProperties}
					/>
					{running && (
						<button type="button" onClick={() => void groupsApi.stop(groupId)} aria-label={t("stop")} title={t("stop")} className="grid size-9 shrink-0 place-items-center rounded-full bg-ink-800 text-ink-200 hover:bg-ink-700">
							<Square className="size-3.5 fill-current" />
						</button>
					)}
					<button
						type="button"
						onClick={() => void send()}
						disabled={!draft.trim() || sending || disabled}
						aria-label={t("send")}
						className="grid size-9 shrink-0 place-items-center rounded-full bg-ember-500 text-white transition-opacity hover:bg-ember-400 disabled:opacity-30"
					>
						<ArrowUp className="size-4" />
					</button>
				</div>
			</div>
		</div>
	);
}
