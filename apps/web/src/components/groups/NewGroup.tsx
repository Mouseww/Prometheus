import clsx from "clsx";
import { Check } from "lucide-react";
import { useState } from "react";
import { useT } from "../../lib/i18n.ts";
import { toast } from "../../lib/store.ts";
import { Button, Dialog, Field, Input } from "../ui.tsx";
import { type Bot, type Group, groupsApi, type GroupTemplate } from "./api.ts";
import { M } from "./messages.ts";

interface NewGroupProps {
	bots: Bot[];
	templates: GroupTemplate[];
	onClose: () => void;
	onCreated: (group: Group) => void;
}

/** A group from a template (one click), or a name and a hand-picked set of members. */
export function NewGroup({ bots, templates, onClose, onCreated }: NewGroupProps) {
	const t = useT(M);
	const [name, setName] = useState("");
	const [picked, setPicked] = useState<string[]>([]);
	const [busy, setBusy] = useState(false);
	const avatarsOf = (tpl: GroupTemplate) => tpl.presets.map((p) => bots.find((b) => b.preset === p)?.avatar).filter(Boolean).join(" ");

	const create = async (input: Parameters<typeof groupsApi.create>[0]) => {
		if (busy) return;
		setBusy(true);
		const r = await groupsApi.create(input);
		setBusy(false);
		if (!r) return toast(t("failedAction"), "error");
		onCreated(r.group);
	};
	const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

	return (
		<Dialog title={t("newGroup")} onClose={onClose}>
			<div className="space-y-1.5">
				<span className="text-xs font-semibold text-ink-300">{t("templates")}</span>
				<div className="grid grid-cols-2 gap-2">
					{templates.map((tpl) => (
						<button key={tpl.id} type="button" disabled={busy} onClick={() => void create({ template: tpl.id })} className="rounded-xl border border-ink-700 px-3 py-2.5 text-left transition-colors hover:border-ink-500 hover:bg-ink-850 disabled:opacity-50">
							<span className="block text-sm text-ink-100">{tpl.name}</span>
							<span className="mt-0.5 block truncate text-xs text-ink-500">{tpl.topic}</span>
							<span className="mt-1.5 block text-base leading-none">{avatarsOf(tpl)}</span>
						</button>
					))}
				</div>
			</div>

			<div className="space-y-3 border-t hairline pt-4">
				<span className="text-xs font-semibold text-ink-300">{t("custom")}</span>
				<Field label={t("groupName")}>
					<Input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
				</Field>
				<div className="flex flex-wrap gap-1.5">
					{bots.map((b) => {
						const on = picked.includes(b.id);
						return (
							<button
								key={b.id}
								type="button"
								onClick={() => toggle(b.id)}
								title={b.intro}
								className={clsx("inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition-colors", on ? "border-ink-400 bg-ink-800 text-ink-100" : "border-ink-700 text-ink-300 hover:border-ink-500")}
							>
								{on && <Check className="size-3" />}
								{b.avatar} {b.name}
							</button>
						);
					})}
				</div>
				<div className="flex justify-end gap-2">
					<Button onClick={onClose}>{t("cancel")}</Button>
					<Button variant="primary" disabled={busy || !name.trim() || !picked.length} onClick={() => void create({ name, members: picked })}>
						{t("create")}
					</Button>
				</div>
			</div>
		</Dialog>
	);
}
