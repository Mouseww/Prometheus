import clsx from "clsx";
import { Archive, ArrowLeft, Bot as BotIcon, Plus, Upload, Users } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { relativeTime, useT } from "../../lib/i18n.ts";
import { usePrefs } from "../../lib/prefs.ts";
import { useIsMobile } from "../../lib/viewport.ts";
import { setView, toast } from "../../lib/store.ts";
import { Button, Dialog, Empty } from "../ui.tsx";
import { BotEditor } from "./BotEditor.tsx";
import { type Bot, botById, groupsApi, type GroupSummary, useGroupsData } from "./api.ts";
import { GroupChat } from "./GroupChat.tsx";
import { M } from "./messages.ts";
import { NewGroup } from "./NewGroup.tsx";

const LAST_KEY = "bambao.group";

/** The groups page: the list of groups on the left, the open group's conversation on the right. */
export function GroupsView() {
	const t = useT(M);
	const isMobile = useIsMobile();
	const { data: list } = useGroupsData(() => groupsApi.list(), []);
	const [openId, setOpenId] = useState<string | null>(() => localStorage.getItem(LAST_KEY));
	const [creating, setCreating] = useState(false);
	const [botsOpen, setBotsOpen] = useState(false);

	const [showArchived, setShowArchived] = useState(false);
	const fileInput = useRef<HTMLInputElement>(null);
	const importFile = async (file: File | undefined) => {
		if (!file) return;
		const r = await groupsApi.importGroup(await file.text());
		if (!r) return toast(t("importBad"), "error");
		open(r.group.id);
	};

	const all = list?.groups ?? [];
	const groups = all.filter((g) => !g.archived);
	const archived = all.filter((g) => g.archived);
	const bots = list?.bots ?? [];
	// A remembered group that was deleted elsewhere falls back to the newest one (on wide screens).
	const current = all.find((g) => g.id === openId) ?? (isMobile ? undefined : groups[0]);

	const open = useCallback((id: string | null) => {
		setOpenId(id);
		if (id) localStorage.setItem(LAST_KEY, id);
		else localStorage.removeItem(LAST_KEY);
	}, []);

	const listPane = (
		<aside className={clsx("flex min-h-0 flex-col border-r hairline", isMobile ? "w-full" : "w-72 shrink-0")}>
			<div className="flex h-12 shrink-0 items-center justify-between px-4">
				<span className="flex min-w-0 items-center gap-1">
					<button type="button" onClick={() => setView("chat")} title={t("backToChat")} aria-label={t("backToChat")} className="-ml-1.5 rounded-md p-1.5 text-ink-400 hover:bg-ink-800 hover:text-ink-100">
						<ArrowLeft className="size-4" />
					</button>
					<span className="text-sm font-semibold text-ink-100">{t("title")}</span>
				</span>
				<span className="flex items-center gap-0.5">
					<input
						ref={fileInput}
						type="file"
						accept=".json,application/json"
						hidden
						onChange={(e) => {
							void importFile(e.target.files?.[0]);
							e.target.value = "";
						}}
					/>
					<button type="button" onClick={() => fileInput.current?.click()} title={t("importGroup")} aria-label={t("importGroup")} className="rounded-md p-1.5 text-ink-400 hover:bg-ink-800 hover:text-ink-100">
						<Upload className="size-4" />
					</button>
					<button type="button" onClick={() => setCreating(true)} title={t("newGroup")} aria-label={t("newGroup")} className="rounded-md p-1.5 text-ink-400 hover:bg-ink-800 hover:text-ink-100">
						<Plus className="size-4" />
					</button>
				</span>
			</div>
			<div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-2">
				{list && all.length === 0 && (
					<div className="px-2 py-8 text-center">
						<p className="text-sm text-ink-300">{t("noGroups")}</p>
						<p className="mt-1 text-xs text-ink-500">{t("noGroupsHint")}</p>
						<Button variant="outline" className="mt-3" onClick={() => setCreating(true)}>
							<Plus className="size-3.5" />
							{t("newGroup")}
						</Button>
					</div>
				)}
				{groups.map((g) => (
					<GroupRow key={g.id} g={g} bots={bots} active={g.id === current?.id} onOpen={() => open(g.id)} />
				))}
				{archived.length > 0 && (
					<>
						<button type="button" onClick={() => setShowArchived((v) => !v)} className="mt-2 flex w-full items-center gap-2 px-2.5 py-1.5 text-xs text-ink-500 hover:text-ink-300">
							<Archive className="size-3.5" />
							{t("archivedN", { n: archived.length })}
						</button>
						{showArchived && archived.map((g) => <GroupRow key={g.id} g={g} bots={bots} active={g.id === current?.id} onOpen={() => open(g.id)} />)}
					</>
				)}
			</div>
			<div className="shrink-0 border-t hairline p-2">
				<button type="button" onClick={() => setBotsOpen(true)} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm text-ink-300 hover:bg-[rgb(var(--hair)/0.05)] max-md:min-h-11">
					<BotIcon className="size-4 text-ink-400" />
					<span className="flex-1 text-left">{t("bots")}</span>
					<span className="font-mono text-xs text-ink-500">{bots.length}</span>
				</button>
			</div>
		</aside>
	);

	const chatPane = current ? (
		<GroupPane key={current.id} id={current.id} bots={bots} groups={all} onBack={isMobile ? () => open(null) : undefined} onRemoved={() => open(null)} />
	) : (
		<div className="grid flex-1 place-items-center">
			<Empty icon={<Users className="size-5" />} title={t("pickGroup")}>
				<Button variant="outline" className="mt-1" onClick={() => setCreating(true)}>
					<Plus className="size-3.5" />
					{t("newGroup")}
				</Button>
			</Empty>
		</div>
	);

	return (
		<div className="relative flex h-full min-h-0">
			{isMobile ? (current ? chatPane : listPane) : (
				<>
					{listPane}
					<section className="flex min-w-0 flex-1 flex-col">{chatPane}</section>
				</>
			)}
			{creating && list && (
				<NewGroup
					bots={bots}
					templates={list.templates}
					onClose={() => setCreating(false)}
					onCreated={(g) => {
						setCreating(false);
						open(g.id);
					}}
				/>
			)}
			{botsOpen && <BotsDialog bots={bots} onClose={() => setBotsOpen(false)} />}
		</div>
	);
}

function GroupRow({ g, bots, active, onOpen }: { g: GroupSummary; bots: Bot[]; active: boolean; onOpen: () => void }) {
	const t = useT(M);
	const lang = usePrefs((s) => s.lang);
	const who = g.last ? (g.last.from.kind === "user" ? t("you") : g.last.from.kind === "system" ? t("system") : (botById(bots, g.last.from.botId)?.name ?? t("removedBot"))) : "";
	const avatars = g.members.slice(0, 3).map((id) => botById(bots, id)?.avatar ?? "").join("");
	return (
		<button
			type="button"
			onClick={onOpen}
			className={clsx("flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors max-md:min-h-14", active ? "bg-[rgb(var(--hair)/0.08)]" : "hover:bg-[rgb(var(--hair)/0.05)]")}
		>
			<span className="grid size-9 shrink-0 place-items-center rounded-xl bg-ink-850 text-sm tracking-[-0.2em]">{avatars || "👥"}</span>
			<span className="min-w-0 flex-1">
				<span className="flex items-center gap-1.5">
					<span className="truncate text-sm text-ink-100">{g.name}</span>
					{g.running && <span className="size-1.5 shrink-0 animate-breathe rounded-full bg-ember-400" />}
					{g.last && <span className="ml-auto shrink-0 text-xs text-ink-500">{relativeTime(new Date(g.last.at).toISOString(), lang)}</span>}
				</span>
				<span className="block truncate text-xs text-ink-500">{g.last ? `${who}: ${g.last.text}` : g.topic || t("membersN", { n: g.members.length })}</span>
			</span>
		</button>
	);
}

/** Loads one group and keeps it fresh while it is open. */
function GroupPane({ id, bots, groups, onBack, onRemoved }: { id: string; bots: Bot[]; groups: GroupSummary[]; onBack?: () => void; onRemoved: () => void }) {
	const { data } = useGroupsData(() => groupsApi.get(id), [id]);
	if (!data) return <div className="flex-1" />;
	return <GroupChat detail={data} bots={bots} groups={groups} onBack={onBack} onRemoved={onRemoved} />;
}

/** Every bot, shared by all groups: open one to edit it, or make a new one. */
function BotsDialog({ bots, onClose }: { bots: Bot[]; onClose: () => void }) {
	const t = useT(M);
	const [editing, setEditing] = useState<Bot | "new" | null>(null);
	useEffect(() => {
		if (editing && editing !== "new" && !bots.some((b) => b.id === editing.id)) setEditing(null);
	}, [bots, editing]);
	if (editing) return <BotEditor bot={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />;
	return (
		<Dialog title={t("bots")} onClose={onClose}>
			<p className="-mt-2 text-xs text-ink-500">{t("botsHint")}</p>
			<ul className="space-y-0.5">
				{bots.map((b) => (
					<li key={b.id}>
						<button type="button" onClick={() => setEditing(b)} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-ink-850">
							<span className="text-lg leading-none">{b.avatar}</span>
							<span className="min-w-0 flex-1">
								<span className="block text-sm text-ink-100">{b.name}</span>
								<span className="block truncate text-xs text-ink-500">{b.intro}</span>
							</span>
							{b.model && <span className="shrink-0 font-mono text-xs text-ink-500">{b.model.id}</span>}
						</button>
					</li>
				))}
			</ul>
			<div className="flex justify-end">
				<Button variant="outline" onClick={() => setEditing("new")}>
					<Plus className="size-3.5" />
					{t("newBot")}
				</Button>
			</div>
		</Dialog>
	);
}
