import clsx from "clsx";
import { Crown, Pencil, Plus, X } from "lucide-react";
import { useState } from "react";
import { confirmDialog } from "../../lib/dialogs.ts";
import { useT } from "../../lib/i18n.ts";
import { toast } from "../../lib/store.ts";
import { Button, Dialog, Field, Input } from "../ui.tsx";
import { BotEditor } from "./BotEditor.tsx";
import { type Bot, botById, downloadText, type Group, type GroupAccess, type GroupMode, groupsApi } from "./api.ts";
import { M } from "./messages.ts";

interface GroupSettingsProps {
	group: Group;
	bots: Bot[];
	dir: string;
	onClose: () => void;
	onRemoved: () => void;
}

/** Name, topic, members (host first), how they take turns and what they may do. */
export function GroupSettings({ group, bots, dir, onClose, onRemoved }: GroupSettingsProps) {
	const t = useT(M);
	const [name, setName] = useState(group.name);
	const [topic, setTopic] = useState(group.topic);
	const [members, setMembers] = useState(group.members);
	const [mode, setMode] = useState<GroupMode>(group.mode);
	const [access, setAccess] = useState<GroupAccess>(group.access);
	const [maxHops, setMaxHops] = useState(group.maxHops);
	const [network, setNetwork] = useState(group.network !== false);
	const [mcp, setMcp] = useState(group.mcp === true);
	const [editing, setEditing] = useState<Bot | "new" | null>(null);
	const [busy, setBusy] = useState(false);

	const outside = bots.filter((b) => !members.includes(b.id));
	const makeHost = (id: string) => setMembers((m) => [id, ...m.filter((x) => x !== id)]);

	const save = async () => {
		setBusy(true);
		const r = await groupsApi.update(group.id, { name, topic, members, mode, access, network, mcp, maxHops });
		setBusy(false);
		if (!r) return toast(t("failedAction"), "error");
		onClose();
	};
	const clear = async () => {
		if (!(await confirmDialog(t("clearConfirm", { name: group.name }), { danger: true }))) return;
		if (await groupsApi.clear(group.id)) onClose();
	};
	const exportAs = async (format: "json" | "markdown") => {
		const r = await groupsApi.exportGroup(group.id, format);
		if (!r) return toast(t("failedAction"), "error");
		downloadText(r.filename, r.content, format === "json" ? "application/json" : "text/markdown");
	};
	const archive = async () => {
		if (await groupsApi.update(group.id, { archived: !group.archived })) onClose();
	};
	const remove = async () => {
		if (!(await confirmDialog(t("removeConfirm", { name: group.name }), { danger: true }))) return;
		if (await groupsApi.remove(group.id)) onRemoved();
	};

	if (editing) return <BotEditor bot={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} onSaved={(b) => editing === "new" && setMembers((m) => [...m, b.id])} />;

	return (
		<Dialog title={t("settings")} onClose={onClose}>
			<Field label={t("groupName")}>
				<Input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
			</Field>
			<Field label={t("topic")} hint={t("topicHint")}>
				<Input value={topic} maxLength={200} onChange={(e) => setTopic(e.target.value)} />
			</Field>

			<div className="space-y-1.5">
				<span className="text-xs font-semibold text-ink-300">{t("members")}</span>
				{members.length === 0 && <p className="text-sm text-ink-500">{t("noMembers")}</p>}
				<ul className="space-y-1">
					{members.map((id, i) => {
						const b = botById(bots, id);
						if (!b) return null;
						return (
							<li key={id} className="group/row flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-ink-850">
								<span className="text-lg leading-none">{b.avatar}</span>
								<span className="min-w-0 flex-1">
									<span className="flex items-center gap-1.5 text-sm text-ink-100">
										{b.name}
										{i === 0 && mode === "host" && <span className="rounded bg-ink-800 px-1.5 text-xs text-ink-300">{t("host")}</span>}
									</span>
									<span className="block truncate text-xs text-ink-500">{b.intro}</span>
								</span>
								{i > 0 && mode === "host" && (
									<button type="button" title={t("makeHost")} onClick={() => makeHost(id)} className="rounded-md p-1 text-ink-500 opacity-0 group-hover/row:opacity-100 hover:bg-ink-800 hover:text-ink-200 max-md:opacity-100">
										<Crown className="size-3.5" />
									</button>
								)}
								<button type="button" title={t("editBot")} onClick={() => setEditing(b)} className="rounded-md p-1 text-ink-500 opacity-0 group-hover/row:opacity-100 hover:bg-ink-800 hover:text-ink-200 max-md:opacity-100">
									<Pencil className="size-3.5" />
								</button>
								<button type="button" title={t("removeMember")} onClick={() => setMembers((m) => m.filter((x) => x !== id))} className="rounded-md p-1 text-ink-500 hover:bg-ink-800 hover:text-ink-200">
									<X className="size-3.5" />
								</button>
							</li>
						);
					})}
				</ul>
				<div className="flex flex-wrap gap-1.5 pt-1">
					{outside.map((b) => (
						<button key={b.id} type="button" onClick={() => setMembers((m) => [...m, b.id])} className="inline-flex items-center gap-1 rounded-full border border-ink-700 px-2.5 py-1 text-xs text-ink-300 hover:border-ink-500 hover:text-ink-100" title={b.intro}>
							<Plus className="size-3" />
							{b.avatar} {b.name}
						</button>
					))}
					<button type="button" onClick={() => setEditing("new")} className="inline-flex items-center gap-1 rounded-full border border-dashed border-ink-700 px-2.5 py-1 text-xs text-ink-400 hover:border-ink-500 hover:text-ink-100">
						<Plus className="size-3" />
						{t("newBot")}
					</button>
				</div>
			</div>

			<Choice label={t("mode")} value={mode} onChange={setMode} options={[{ value: "host", title: t("modeHost"), hint: t("modeHostHint") }, { value: "all", title: t("modeAll"), hint: t("modeAllHint") }]} />
			<Choice
				label={t("access")}
				value={access}
				onChange={setAccess}
				options={[
					{ value: "readonly", title: t("accessReadonly"), hint: t("accessReadonlyHint") },
					{ value: "edits", title: t("accessEdits"), hint: t("accessEditsHint") },
					{ value: "full", title: t("accessFull"), hint: t("accessFullHint") },
				]}
			/>
			<div className="space-y-1.5">
				<Toggle label={t("network")} hint={t("networkHint")} value={network} onChange={setNetwork} />
				<Toggle label={t("mcp")} hint={t("mcpHint")} value={mcp} onChange={setMcp} />
			</div>
			<Field label={t("maxHops")} hint={t("maxHopsHint")}>
				<Input type="number" min={1} max={20} value={maxHops} onChange={(e) => setMaxHops(Number(e.target.value) || 1)} className="w-24" />
			</Field>
			<Field label={t("folder")}>
				<code className="block truncate rounded-lg bg-ink-950 px-3 py-2 font-mono text-xs text-ink-400" title={dir}>
					{dir}
				</code>
			</Field>

			<div className="flex flex-wrap items-center gap-2 pt-1">
				<Button variant="danger" onClick={() => void remove()}>
					{t("remove")}
				</Button>
				<Button variant="ghost" onClick={() => void clear()}>
					{t("clear")}
				</Button>
				<Button variant="ghost" onClick={() => void archive()}>
					{group.archived ? t("unarchive") : t("archive")}
				</Button>
				<Button variant="ghost" onClick={() => void exportAs("json")}>
					{t("exportJson")}
				</Button>
				<Button variant="ghost" onClick={() => void exportAs("markdown")}>
					{t("exportMd")}
				</Button>
				<span className="flex-1" />
				<Button onClick={onClose}>{t("cancel")}</Button>
				<Button variant="primary" disabled={busy || !name.trim()} onClick={() => void save()}>
					{t("save")}
				</Button>
			</div>
		</Dialog>
	);
}

interface ChoiceProps<T extends string> {
	label: string;
	value: T;
	onChange: (v: T) => void;
	options: { value: T; title: string; hint: string }[];
}

/** Two or three side-by-side options with a line of explanation each. */
function Choice<T extends string>({ label, value, onChange, options }: ChoiceProps<T>) {
	return (
		<div className="space-y-1.5">
			<span className="text-xs font-semibold text-ink-300">{label}</span>
			<div className="grid grid-cols-3 gap-2">
				{options.map((o) => (
					<button
						key={o.value}
						type="button"
						onClick={() => onChange(o.value)}
						className={clsx("rounded-xl border px-3 py-2 text-left transition-colors", value === o.value ? "border-ink-400 bg-ink-850" : "border-ink-700 hover:border-ink-500")}
					>
						<span className="block text-sm text-ink-100">{o.title}</span>
						<span className="block text-xs text-ink-500">{o.hint}</span>
					</button>
				))}
			</div>
		</div>
	);
}

function Toggle({ label, hint, value, onChange }: { label: string; hint: string; value: boolean; onChange: (v: boolean) => void }) {
	return (
		<label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-ink-700 px-3 py-2 hover:border-ink-500">
			<input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} className="mt-1" />
			<span>
				<span className="block text-sm text-ink-100">{label}</span>
				<span className="block text-xs text-ink-500">{hint}</span>
			</span>
		</label>
	);
}
