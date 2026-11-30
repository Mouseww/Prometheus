import clsx from "clsx";
import { type ReactNode, useEffect, useState } from "react";
import { defineMessages, useT } from "../lib/i18n.ts";
import { PROFILE_COLORS, setPrefs, usePrefs } from "../lib/prefs.ts";
import { Button, Input } from "./ui.tsx";

const M = defineMessages({
	zh: {
		welcomeTitle: "怎么称呼你？",
		welcomeBody: "名字会显示在左下角。之后可以在账号菜单的「个人资料」里修改。",
		placeholder: "你的名字",
		skip: "先跳过",
		start: "开始使用",
		title: "个人资料",
		name: "名字",
		color: "头像颜色，字母取名字的第一个字",
		local: "只保存在这台设备上，不会上传。",
		cancel: "取消",
		save: "保存",
	},
	en: {
		welcomeTitle: "What should we call you?",
		welcomeBody: "Your name shows at the bottom left. You can change it later under Profile in the account menu.",
		placeholder: "Your name",
		skip: "Skip for now",
		start: "Get started",
		title: "Profile",
		name: "Name",
		color: "Avatar colour; the letter is the first one of your name",
		local: "Stored on this device only and never uploaded.",
		cancel: "Cancel",
		save: "Save",
	},
});

const OPEN_PROFILE = "prometheus:profile";

/** Opens the profile editor from anywhere (the account menu). */
export function openProfile(): void {
	window.dispatchEvent(new Event(OPEN_PROFILE));
}

/** The first letter of a name, in capitals; `fallback` when the name is empty. */
export function initialOf(name: string, fallback: string): string {
	return Array.from(name.trim())[0]?.toUpperCase() ?? fallback;
}

export function Avatar({ name, fallback, className, children }: { name: string; fallback: string; className?: string; children?: ReactNode }) {
	const color = usePrefs((p) => p.profileColor);
	return (
		<span className={clsx("relative grid shrink-0 place-items-center rounded-full font-semibold text-white", className)} style={{ background: color || PROFILE_COLORS[0] }} aria-hidden>
			{initialOf(name, fallback)}
			{children}
		</span>
	);
}

function Overlay({ onClose, children }: { onClose: () => void; children: ReactNode }) {
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [onClose]);
	return (
		<div className="fixed inset-0 z-50 grid animate-backdrop place-items-center bg-black/35 p-4 backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
			<div role="dialog" aria-modal className="w-full max-w-md animate-pop sheen rounded-2xl border border-ink-700 bg-pop p-6">
				{children}
			</div>
		</div>
	);
}

function Swatches({ value, onPick }: { value: string; onPick: (c: string) => void }) {
	return (
		<div className="flex gap-2">
			{PROFILE_COLORS.map((c) => (
				<button key={c} type="button" aria-label={c} aria-pressed={value === c} onClick={() => onPick(c)} style={{ background: c }} className={clsx("size-6 rounded-full outline-offset-2", value === c && "outline-2 outline-ink-100")} />
			))}
		</div>
	);
}

/** First run: asks for a name once. Existing users never see it; they find Profile in the account menu. */
function Welcome({ onDone }: { onDone: () => void }) {
	const t = useT(M);
	const [name, setName] = useState("");
	const finish = (save: boolean) => {
		setPrefs({ profileAsked: true, ...(save && name.trim() ? { profileName: name.trim() } : {}) });
		onDone();
	};
	return (
		<Overlay onClose={() => finish(false)}>
			<form
				className="text-center"
				onSubmit={(e) => {
					e.preventDefault();
					finish(true);
				}}
			>
				<span className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-ember-500 text-2xl font-semibold text-white">{initialOf(name, "?")}</span>
				<h2 className="font-display text-xl font-semibold">{t("welcomeTitle")}</h2>
				<p className="mt-1 mb-5 text-sm text-ink-400">{t("welcomeBody")}</p>
				<Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={t("placeholder")} maxLength={40} />
				<div className="mt-4 flex items-center justify-between">
					<button type="button" onClick={() => finish(false)} className="text-sm text-ink-500 hover:text-ink-200">
						{t("skip")}
					</button>
					<Button type="submit" variant="primary">
						{t("start")}
					</Button>
				</div>
			</form>
		</Overlay>
	);
}

function Editor({ onClose }: { onClose: () => void }) {
	const t = useT(M);
	const saved = usePrefs.getState();
	const [name, setName] = useState(saved.profileName);
	const [color, setColor] = useState(saved.profileColor || PROFILE_COLORS[0]!);
	return (
		<Overlay onClose={onClose}>
			<form
				onSubmit={(e) => {
					e.preventDefault();
					setPrefs({ profileName: name.trim(), profileColor: color, profileAsked: true });
					onClose();
				}}
			>
				<h2 className="mb-4 font-display text-lg font-semibold">{t("title")}</h2>
				<div className="mb-5 flex items-center gap-4">
					<span className="grid size-14 shrink-0 place-items-center rounded-full text-xl font-semibold text-white" style={{ background: color }}>
						{initialOf(name, "P")}
					</span>
					<div className="space-y-1.5">
						<Swatches value={color} onPick={setColor} />
						<div className="text-xs text-ink-500">{t("color")}</div>
					</div>
				</div>
				<label className="mb-1.5 block text-xs text-ink-400" htmlFor="profile-name">
					{t("name")}
				</label>
				<Input id="profile-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={t("placeholder")} maxLength={40} />
				<p className="mt-1.5 mb-4 text-xs text-ink-500">{t("local")}</p>
				<div className="flex justify-end gap-2">
					<Button type="button" onClick={onClose}>
						{t("cancel")}
					</Button>
					<Button type="submit" variant="primary">
						{t("save")}
					</Button>
				</div>
			</form>
		</Overlay>
	);
}

/** Mounted once in the app: the first-run card and the editor opened from the account menu. */
export function ProfileHost() {
	const asked = usePrefs((p) => p.profileAsked);
	const [editing, setEditing] = useState(false);
	useEffect(() => {
		const open = () => setEditing(true);
		window.addEventListener(OPEN_PROFILE, open);
		return () => window.removeEventListener(OPEN_PROFILE, open);
	}, []);
	if (editing) return <Editor onClose={() => setEditing(false)} />;
	return asked ? null : <Welcome onDone={() => undefined} />;
}
