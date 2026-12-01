import { useState } from "react";
import { confirmDialog } from "../../lib/dialogs.ts";
import { useT } from "../../lib/i18n.ts";
import { toast, useStore } from "../../lib/store.ts";
import { Button, Dialog, Field, Input, Select, Textarea } from "../ui.tsx";
import { type Bot, type BotRuntime, groupsApi } from "./api.ts";
import { M } from "./messages.ts";

const AVATARS = ["🤖", "🔥", "✍️", "🧐", "🔎", "🎨", "🎬", "🎵", "📋", "💻", "📊", "🧠", "🦉", "🐱", "🌱", "⚡"];

interface BotEditorProps {
	/** Undefined: a new bot. */
	bot?: Bot;
	onClose: () => void;
	onSaved?: (bot: Bot) => void;
}

/** Create or edit one bot: face, name, intro, persona and model. */
export function BotEditor({ bot, onClose, onSaved }: BotEditorProps) {
	const t = useT(M);
	const models = useStore((s) => s.models);
	const [draft, setDraft] = useState<Partial<Bot>>(bot ?? { avatar: "🤖", name: "", intro: "", persona: "" });
	const [busy, setBusy] = useState(false);
	const patch = (p: Partial<Bot>) => setDraft((d) => ({ ...d, ...p }));
	const modelKey = draft.model ? `${draft.model.provider}\u0000${draft.model.id}` : "";

	const save = async () => {
		if (busy || !draft.name?.trim()) return;
		setBusy(true);
		const r = await groupsApi.saveBot({ ...draft, id: bot?.id });
		setBusy(false);
		if (!r) return toast(t("failedAction"), "error");
		onSaved?.(r.bot);
		onClose();
	};

	const remove = async () => {
		if (!bot || !(await confirmDialog(t("deleteBotConfirm", { name: bot.name }), { danger: true }))) return;
		if (await groupsApi.removeBot(bot.id)) onClose();
	};

	return (
		<Dialog title={bot ? t("editBot") : t("newBot")} onClose={onClose}>
			<Field label={t("avatar")}>
				<div className="flex flex-wrap gap-1.5">
					{AVATARS.map((a) => (
						<button
							key={a}
							type="button"
							onClick={() => patch({ avatar: a })}
							className={`grid size-9 place-items-center rounded-lg text-lg transition-colors ${draft.avatar === a ? "bg-ink-700" : "hover:bg-ink-800"}`}
						>
							{a}
						</button>
					))}
				</div>
			</Field>
			<Field label={t("name")} hint={t("nameHint")}>
				<Input value={draft.name ?? ""} maxLength={24} onChange={(e) => patch({ name: e.target.value.replace(/[@\s]/g, "") })} autoFocus={!bot} />
			</Field>
			<Field label={t("intro")} hint={t("introHint")}>
				<Input value={draft.intro ?? ""} maxLength={120} onChange={(e) => patch({ intro: e.target.value })} />
			</Field>
			<Field label={t("persona")} hint={t("personaHint")}>
				<Textarea rows={6} value={draft.persona ?? ""} onChange={(e) => patch({ persona: e.target.value })} />
			</Field>
			<Field label={t("runtime")} hint={t("runtimeHint")}>
				<Select value={draft.runtime ?? "pi"} onChange={(e) => patch({ runtime: e.target.value === "pi" ? undefined : (e.target.value as BotRuntime) })}>
					<option value="pi">PI</option>
					<option value="claude-code">Claude Code</option>
					<option value="codex">Codex</option>
				</Select>
			</Field>
			<Field label={t("model")}>
				<Select
					value={modelKey}
					onChange={(e) => {
						const [provider = "", id = ""] = e.target.value.split("\u0000");
						patch({ model: provider && id ? { provider, id } : undefined });
					}}
				>
					<option value="">{t("defaultModel")}</option>
					{models.map((m) => (
						<option key={`${m.provider}/${m.id}`} value={`${m.provider}\u0000${m.id}`}>
							{m.name} · {m.provider}
						</option>
					))}
				</Select>
			</Field>
			<div className="flex items-center gap-2 pt-1">
				{bot && (
					<Button variant="danger" onClick={() => void remove()}>
						{t("deleteBot")}
					</Button>
				)}
				<span className="flex-1" />
				<Button onClick={onClose}>{t("cancel")}</Button>
				<Button variant="primary" disabled={busy || !draft.name?.trim()} onClick={() => void save()}>
					{t("save")}
				</Button>
			</div>
		</Dialog>
	);
}
