// Sidebar section "Shared with me": workspaces and chats other machines shared with us, listed under each share, plus the
// way in (paste a credential). Opening a chat goes through the normal openSession: the main client routes it to the owner.
import clsx from "clsx";
import { ChevronDown, ChevronRight, FolderOpen, Link2, LoaderCircle, MoreHorizontal, Pencil, Plus, RefreshCw, Trash2, X } from "lucide-react";
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { SessionSummary, WorkspaceInfo } from "@prometheus/protocol";
import { confirmDialog, promptDialog } from "../../lib/dialogs.ts";
import { localizeError } from "../../lib/errors.ts";
import { defineMessages, relativeTime, useT } from "../../lib/i18n.ts";
import { usePrefs } from "../../lib/prefs.ts";
import { addShare, moveShare, reconnectShare, type RemoteShare, removeShare, renameShare, startSharedChat, useRemotes } from "../../lib/remotes.ts";
import { openSession, toast } from "../../lib/store.ts";
import { Button, Field, Input, Textarea } from "../ui.tsx";
import { SnapshotImport } from "./SnapshotImport.tsx";
import { ShareTexts } from "./texts.ts";

const M = defineMessages({
	zh: {
		title: "共享给我的",
		add: "添加共享",
		addTitle: "添加别人分享的工作区",
		addHint: "粘贴对方发给你的凭据（以 prometheus-share: 开头）。它会保存在这台设备上。",
		credential: "凭据",
		name: "显示名称（可选）",
		namePlaceholder: "例如：老李的电脑",
		invalid: "这不是有效的共享凭据",
		added: "已添加，正在连接",
		cancel: "取消",
		connecting: "连接中",
		refused: "已停用",
		refusedHint: "对方暂停、撤销了共享，或共享已过期",
		offline: "连不上",
		rename: "重命名",
		renameTitle: "共享的显示名称",
		move: "更新地址",
		moveTitle: "对方的新地址（例如新的公网地址）",
		moveInvalid: "这不是有效的地址",
		reconnect: "重新连接",
		remove: "移除",
		removeConfirm: "从这台设备移除「{name}」？需要再次使用时要对方重新给你凭据。",
		empty: "还没有会话",
		newChat: "新建会话",
		newChatFailed: "新建会话失败：{e}",
		untitled: "新会话",
	},
	en: {
		title: "Shared with me",
		add: "Add a share",
		addTitle: "Add a workspace someone shared",
		addHint: "Paste the credential they sent you (it starts with prometheus-share:). It is saved on this device.",
		credential: "Credential",
		name: "Display name (optional)",
		namePlaceholder: "e.g. Lee's laptop",
		invalid: "That is not a valid share credential",
		added: "Added; connecting",
		cancel: "Cancel",
		connecting: "Connecting",
		refused: "Stopped",
		refusedHint: "The owner paused or revoked the share, or it expired",
		offline: "Unreachable",
		rename: "Rename",
		renameTitle: "Display name of the share",
		move: "Update address",
		moveTitle: "The owner's new address (for example a new public address)",
		moveInvalid: "That is not a valid address",
		reconnect: "Reconnect",
		remove: "Remove",
		removeConfirm: "Remove “{name}” from this device? To use it again they need to send you the credential again.",
		empty: "No chats yet",
		newChat: "New chat",
		newChatFailed: "Could not start the chat: {e}",
		untitled: "New chat",
	},
});

export function SharedWithMe({ activeId }: { activeId?: string }) {
	const t = useT(M);
	const remotes = useRemotes((s) => s.remotes);
	const [adding, setAdding] = useState(false);
	return (
		<div className="mt-3">
			<div className="flex items-center justify-between px-1 pb-1">
				<span className="px-1 font-mono text-[10.5px] tracking-[0.18em] text-ink-500 uppercase">{t("title")}</span>
				<button type="button" onClick={() => setAdding(true)} className="rounded-md p-1 text-ink-400 hover:bg-ink-800 hover:text-ember-300" title={t("add")} aria-label={t("add")}>
					<Link2 className="size-4" />
				</button>
			</div>
			{remotes.map((r) => (
				<RemoteGroup key={r.id} remote={r} activeId={activeId} />
			))}
			{adding && <AddShareDialog onClose={() => setAdding(false)} />}
		</div>
	);
}

function StatusDot({ remote }: { remote: RemoteShare }) {
	const t = useT(M);
	if (remote.conn === "open") return null;
	if (remote.conn === "connecting" || remote.conn === "idle") return <LoaderCircle className="size-3 shrink-0 animate-spin text-ink-500" aria-label={t("connecting")} />;
	const refused = remote.conn === "refused";
	return (
		<span className={clsx("shrink-0 rounded px-1 text-[10px] leading-4", refused ? "bg-rose-400/15 text-rose-300" : "bg-ink-800 text-ink-400")} title={refused ? t("refusedHint") : undefined}>
			{refused ? t("refused") : t("offline")}
		</span>
	);
}

function RemoteGroup({ remote, activeId }: { remote: RemoteShare; activeId?: string }) {
	const t = useT(M);
	const tx = useT(ShareTexts);
	const [open, setOpen] = useState(true);
	const [menu, setMenu] = useState(false);
	const anchor = useRef<HTMLButtonElement>(null);
	const grant = remote.grant;
	const inWorkspace = new Set(remote.workspaces.map((w) => w.id));
	const loose = remote.sessions.filter((s) => !inWorkspace.has(s.workspaceId));

	const act = (fn: () => void) => () => {
		setMenu(false);
		fn();
	};

	return (
		<div className="mb-1">
			<div className="group flex items-center gap-1 rounded-lg px-1.5 py-1 hover:bg-ink-850">
				<button type="button" onClick={() => setOpen(!open)} className="flex min-w-0 flex-1 items-center gap-1.5 text-left" title={remote.url}>
					{open ? <ChevronDown className="size-3.5 shrink-0 text-ink-500" /> : <ChevronRight className="size-3.5 shrink-0 text-ink-500" />}
					<Link2 className="size-4 shrink-0 text-sky-400" />
					<span className="truncate text-[13px] font-medium text-ink-200">{remote.name}</span>
					{grant && remote.conn === "open" && <span className="shrink-0 rounded bg-sky-400/10 px-1 text-[10px] leading-4 text-sky-300">{tx(`level_${grant.level}`)}</span>}
					<StatusDot remote={remote} />
				</button>
				<button ref={anchor} type="button" onClick={() => setMenu(!menu)} className="rounded p-0.5 text-ink-500 opacity-0 group-hover:opacity-100 hover:bg-ink-700 hover:text-ink-100 nohover:opacity-100" aria-label="menu">
					<MoreHorizontal className="size-4" />
				</button>
			</div>
			{menu && (
				<RemoteMenu
					anchor={anchor}
					onClose={() => setMenu(false)}
					items={[
						{ icon: Pencil, label: t("rename"), run: act(() => void promptDialog(t("renameTitle"), remote.name).then((name) => name && renameShare(remote.id, name))) },
						{
							icon: Link2,
							label: t("move"),
							run: act(() => void promptDialog(t("moveTitle"), remote.url).then((url) => url && !moveShare(remote.id, url) && toast(t("moveInvalid"), "error"))),
						},
						...(remote.conn !== "open" ? [{ icon: RefreshCw, label: t("reconnect"), run: act(() => reconnectShare(remote.id)) }] : []),
						{ icon: Trash2, label: t("remove"), danger: true, run: act(() => void confirmDialog(t("removeConfirm", { name: remote.name }), { danger: true }).then((ok) => ok && removeShare(remote.id))) },
					]}
				/>
			)}
			{open && remote.conn === "open" && (
				<div className="mt-0.5 ml-3 space-y-0.5 border-l border-ink-800 pl-1.5">
					{remote.workspaces.map((w) => (
						<SharedWorkspace key={w.id} remote={remote} w={w} sessions={remote.sessions.filter((s) => s.workspaceId === w.id)} activeId={activeId} />
					))}
					{loose.map((s) => (
						<SharedSession key={s.id} s={s} active={s.id === activeId} />
					))}
					{remote.workspaces.length === 0 && loose.length === 0 && <div className="px-3 py-1.5 text-xs text-ink-600">{t("empty")}</div>}
				</div>
			)}
		</div>
	);
}

function SharedWorkspace({ remote, w, sessions, activeId }: { remote: RemoteShare; w: WorkspaceInfo; sessions: SessionSummary[]; activeId?: string }) {
	const t = useT(M);
	const [busy, setBusy] = useState(false);
	const canStart = remote.grant?.level !== "view" && remote.grant?.scope.kind === "workspace";
	const start = async () => {
		setBusy(true);
		try {
			const snap = await startSharedChat(remote.id, w.path);
			await openSession(snap.id);
		} catch (err) {
			toast(t("newChatFailed", { e: localizeError(err instanceof Error ? err.message : String(err)) }), "error");
		} finally {
			setBusy(false);
		}
	};
	return (
		<div>
			<div className="group flex items-center gap-1.5 rounded-lg px-1.5 py-1 hover:bg-ink-850" title={w.path}>
				<FolderOpen className="size-3.5 shrink-0 text-ink-400" />
				<span className="min-w-0 flex-1 truncate text-[12.5px] text-ink-300">{w.name}</span>
				{canStart && (
					<button type="button" disabled={busy} onClick={() => void start()} className="rounded p-0.5 text-ink-500 hover:bg-ink-700 hover:text-ember-300 disabled:opacity-40" title={t("newChat")} aria-label={t("newChat")}>
						{busy ? <LoaderCircle className="size-3.5 animate-spin" /> : <Plus className="size-3.5" />}
					</button>
				)}
			</div>
			<div className="ml-2 space-y-0.5">
				{sessions.map((s) => (
					<SharedSession key={s.id} s={s} active={s.id === activeId} />
				))}
			</div>
		</div>
	);
}

function SharedSession({ s, active }: { s: SessionSummary; active: boolean }) {
	const t = useT(M);
	const lang = usePrefs((p) => p.lang);
	const title = s.name || localizeError(s.firstMessage ?? "") || t("untitled");
	return (
		<button
			type="button"
			onClick={() => !active && void openSession(s.id)}
			className={clsx("relative flex w-full items-center gap-2 rounded-lg py-1.5 pr-1.5 pl-3 text-left transition-colors", active ? "bg-ink-800" : "hover:bg-ink-850")}
		>
			{active && <span className="absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-full bg-sky-400" />}
			<span className="min-w-0 flex-1">
				<span className="block truncate text-[13px] text-ink-200">{title}</span>
				<span className="flex items-center gap-1.5 text-[10.5px] text-ink-500">
					{s.running && <span className="size-1.5 animate-breathe rounded-full bg-amber-400" />}
					{relativeTime(s.modified, lang)}
				</span>
			</span>
		</button>
	);
}

interface MenuItem {
	icon: typeof Pencil;
	label: string;
	danger?: boolean;
	run: () => void;
}

function RemoteMenu({ anchor, items, onClose }: { anchor: React.RefObject<HTMLButtonElement | null>; items: MenuItem[]; onClose: () => void }) {
	const rect = anchor.current?.getBoundingClientRect();
	if (!rect) return null;
	return createPortal(
		<div className="fixed inset-0 z-50" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
			<div className="absolute w-48 rounded-lg border border-ink-700 bg-ink-900 p-1 shadow-xl shadow-black/40" style={{ top: rect.bottom + 4, left: Math.max(8, rect.right - 192) }}>
				{items.map((item) => (
					<button
						key={item.label}
						type="button"
						onClick={item.run}
						className={clsx("flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px]", item.danger ? "text-rose-400 hover:bg-rose-400/10" : "text-ink-200 hover:bg-ink-800")}
					>
						<item.icon className="size-3.5" /> {item.label}
					</button>
				))}
			</div>
		</div>,
		document.body,
	);
}

function AddShareDialog({ onClose }: { onClose: () => void }) {
	const t = useT(M);
	const [text, setText] = useState("");
	const [name, setName] = useState("");
	const [error, setError] = useState<string | null>(null);
	const submit = () => {
		const result = addShare(text, name);
		if (!result.ok) return setError(t("invalid"));
		toast(t("added"));
		onClose();
	};
	return createPortal(
		<div className="fixed inset-0 z-50 grid place-items-center bg-ink-950/70 p-4 backdrop-blur-sm" role="dialog" aria-modal aria-label={t("addTitle")} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
			<div className="w-[min(500px,94vw)] animate-rise space-y-4 rounded-2xl border border-ink-700 bg-ink-900 p-5 shadow-2xl shadow-black/50">
				<div className="flex items-start justify-between gap-3">
					<div>
						<h2 className="font-display text-lg font-semibold">{t("addTitle")}</h2>
						<p className="mt-0.5 text-xs text-ink-500">{t("addHint")}</p>
					</div>
					<button type="button" onClick={onClose} className="rounded p-1 text-ink-400 hover:bg-ink-800 hover:text-ink-100" aria-label={t("cancel")}>
						<X className="size-4" />
					</button>
				</div>
				<Field label={t("credential")}>
					<Textarea
						value={text}
						onChange={(e) => {
							setText(e.target.value);
							setError(null);
						}}
						rows={4}
						className="font-mono text-[11px]"
						placeholder="prometheus-share:…"
						autoFocus
					/>
				</Field>
				<Field label={t("name")}>
					<Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t("namePlaceholder")} maxLength={60} />
				</Field>
				{error && <p className="text-sm text-rose-400">{error}</p>}
				<div className="flex items-center justify-between gap-2">
<SnapshotImport onDone={onClose} />
<div className="flex gap-2">
					<Button variant="ghost" onClick={onClose}>
						{t("cancel")}
					</Button>
					<Button variant="primary" disabled={!text.trim()} onClick={submit}>
						{t("add")}
					</Button>
</div>
</div>
			</div>
		</div>,
		document.body,
	);
}
