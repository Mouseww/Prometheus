// "Share..." on a workspace or a chat: pick who, how far they may go and for how long, then hand over the credential.
// The token comes back once; after that only its hash is kept, so the dialog says so plainly.
import clsx from "clsx";
import { Copy, Globe, LoaderCircle, Share2, ShieldAlert, X } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { NetworkStatus, ShareLevel, ShareMaxMode, ShareScope } from "@prometheus/protocol";
import { copyToClipboard } from "../../lib/clipboard.ts";
import { defineMessages, useT } from "../../lib/i18n.ts";
import { EXPIRY_CHOICES, type ExpiryChoice, encodeCredential, expiryFrom, shareAddresses, shareBlocker } from "../../lib/share.ts";
import { call, openSettings, toast } from "../../lib/store.ts";
import { QrCode } from "../QrCode.tsx";
import { Button, Field, Input, Select } from "../ui.tsx";
import { LEVELS, ShareTexts } from "./texts.ts";

const M = defineMessages({
	zh: {
		title: "分享「{name}」",
		workspaceHint: "对方能看到这个工作区的全部会话和文件，并按下面的权限操作。",
		sessionHint: "对方只能看到这一个会话。",
		label: "分享给谁",
		labelPlaceholder: "例如：小王",
		level: "权限",
		maxMode: "最高权限模式",
		maxModeHint: "对方能让 Agent 达到的最高模式。自动模式永远不对共享开放。",
		expiry: "有效期",
		cost: "对方使用的是你的模型和密钥，消耗计入你的额度。",
		operateConfirm: "我明白：对方可以批准 Agent 在我电脑上执行命令和写文件",
		create: "生成凭据",
		credential: "凭据",
		onceWarn: "凭据只显示这一次，请现在复制发给对方，并像密码一样保管。之后可以在「设置 → 共享」里修改权限或撤销。",
		address: "对方连接的地址",
		copy: "复制凭据",
		copied: "已复制",
		done: "完成",
		cancel: "取消",
		loading: "正在读取网络状态…",
		blockedNoPassword: "还不能分享：要先在「网络访问」里设置登录密码，并开启局域网访问或公网地址，对方才能连上这台电脑。",
		blockedNoAddress: "还不能分享：请先在「网络访问」里开启局域网访问或一键公网地址。",
		blockedManaged: "监听地址由环境变量管理，无法从这里分享。",
		openNetwork: "打开网络访问设置",
		kindTunnel: "公网",
		kindDomain: "域名",
		kindLan: "局域网",
	},
	en: {
		title: "Share “{name}”",
		workspaceHint: "They see every chat and file in this workspace and can act as allowed below.",
		sessionHint: "They see this one chat only.",
		label: "Share with",
		labelPlaceholder: "e.g. Alex",
		level: "Access",
		maxMode: "Highest permission mode",
		maxModeHint: "The highest mode they can put the agent in. Auto mode is never shared.",
		expiry: "Valid for",
		cost: "They use your models and keys; usage counts against your quota.",
		operateConfirm: "I understand they can approve the agent running commands and writing files on my computer",
		create: "Create credential",
		credential: "Credential",
		onceWarn: "The credential is shown only now. Copy it to them and keep it like a password. You can change access or revoke it later in Settings → Sharing.",
		address: "Address they connect to",
		copy: "Copy credential",
		copied: "Copied",
		done: "Done",
		cancel: "Cancel",
		loading: "Reading network status…",
		blockedNoPassword: "Not shareable yet: set a login password in Network access and turn on LAN access or the public address, so they can reach this computer.",
		blockedNoAddress: "Not shareable yet: turn on LAN access or the public address in Network access first.",
		blockedManaged: "Listening is managed by an environment variable, so sharing is not available here.",
		openNetwork: "Open network settings",
		kindTunnel: "Public",
		kindDomain: "Domain",
		kindLan: "LAN",
	},
});

const KIND_KEY = { tunnel: "kindTunnel", domain: "kindDomain", lan: "kindLan" } as const;

export function ShareDialog({ scope, name, onClose }: { scope: ShareScope; name: string; onClose: () => void }) {
	const t = useT(M);
	const tx = useT(ShareTexts);
	const [status, setStatus] = useState<NetworkStatus | null | undefined>(undefined);
	const [label, setLabel] = useState("");
	const [level, setLevel] = useState<ShareLevel>("chat");
	const [maxMode, setMaxMode] = useState<ShareMaxMode>("default");
	const [expiry, setExpiry] = useState<ExpiryChoice>("7d");
	const [understood, setUnderstood] = useState(false);
	const [busy, setBusy] = useState(false);
	const [token, setToken] = useState<string | null>(null);
	const [address, setAddress] = useState("");

	useEffect(() => {
		let live = true;
		void call((c) => c.rpc("network.get", {})).then((s) => {
			if (!live) return;
			setStatus(s ?? null);
			setAddress(shareAddresses(s)[0]?.url ?? "");
		});
		return () => {
			live = false;
		};
	}, []);

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [onClose]);

	const addresses = shareAddresses(status);
	const blocker = status === undefined ? undefined : shareBlocker(status);
	const ready = !!label.trim() && (level !== "operate" || understood) && !busy;

	const create = async () => {
		if (!ready) return;
		setBusy(true);
		const expiresAt = expiryFrom(expiry);
		const result = await call((c) => c.rpc("share.create", { label: label.trim(), scope, level, maxMode, ...(expiresAt !== undefined ? { expiresAt } : {}) }));
		setBusy(false);
		if (result) setToken(result.token);
	};

	const credential = token && address ? encodeCredential(address, token) : "";
	const copy = () => void copyToClipboard(credential).then(() => toast(t("copied")), () => undefined);

	return createPortal(
		<div className="fixed inset-0 z-50 grid place-items-center bg-ink-950/70 p-4 backdrop-blur-sm" role="dialog" aria-modal aria-label={t("title", { name })} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
			<div className="flex max-h-[90vh] w-[min(540px,94vw)] animate-rise flex-col overflow-hidden rounded-2xl border border-ink-700 bg-ink-900 shadow-2xl shadow-black/50">
				<div className="flex items-start justify-between gap-3 px-5 pt-4 pb-2">
					<div className="min-w-0">
						<h2 className="flex items-center gap-2 font-display text-lg font-semibold">
							<Share2 className="size-4 text-ember-400" />
							<span className="truncate">{t("title", { name })}</span>
						</h2>
						<p className="mt-0.5 text-xs text-ink-500">{scope.kind === "workspace" ? t("workspaceHint") : t("sessionHint")}</p>
					</div>
					<button type="button" onClick={onClose} className="rounded p-1 text-ink-400 hover:bg-ink-800 hover:text-ink-100" aria-label={t("cancel")}>
						<X className="size-4" />
					</button>
				</div>

				<div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-3">
					{status === undefined && (
						<p className="flex items-center gap-2 text-sm text-ink-400">
							<LoaderCircle className="size-4 animate-spin" /> {t("loading")}
						</p>
					)}

					{blocker && (
						<div className="space-y-3 rounded-xl border border-ember-500/30 bg-ember-500/5 p-4">
							<p className="flex gap-2 text-sm text-ember-200">
								<Globe className="mt-0.5 size-4 shrink-0" />
								{blocker === "noPassword" ? t("blockedNoPassword") : blocker === "managed" ? t("blockedManaged") : t("blockedNoAddress")}
							</p>
							{blocker !== "managed" && (
								<Button
									variant="outline"
									onClick={() => {
										onClose();
										openSettings("network");
									}}
								>
									{t("openNetwork")}
								</Button>
							)}
						</div>
					)}

					{status !== undefined && !blocker && !token && (
						<>
							<Field label={t("label")}>
								<Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={t("labelPlaceholder")} maxLength={80} autoFocus />
							</Field>

							<div className="space-y-1.5">
								<span className="text-xs font-medium tracking-wide text-ink-300">{t("level")}</span>
								<div className="space-y-1.5" role="radiogroup" aria-label={t("level")}>
									{LEVELS.map((l) => (
										<button
											key={l}
											type="button"
											role="radio"
											aria-checked={level === l}
											onClick={() => setLevel(l)}
											className={clsx("w-full rounded-xl border px-3 py-2 text-left transition-colors", level === l ? "border-ember-500/60 bg-ember-500/8" : "border-ink-700 hover:border-ink-500")}
										>
											<span className="block text-sm text-ink-100">{tx(`level_${l}`)}</span>
											<span className="block text-xs text-ink-500">{tx(`level_${l}_desc`)}</span>
										</button>
									))}
								</div>
							</div>

							{level !== "view" && (
								<Field label={t("maxMode")} hint={t("maxModeHint")}>
									<Select value={maxMode} onChange={(e) => setMaxMode(e.target.value as ShareMaxMode)}>
										<option value="default">{tx("mode_default")}</option>
										<option value="acceptEdits">{tx("mode_acceptEdits")}</option>
									</Select>
								</Field>
							)}

							<Field label={t("expiry")}>
								<Select value={expiry} onChange={(e) => setExpiry(e.target.value as ExpiryChoice)}>
									{EXPIRY_CHOICES.map((c) => (
										<option key={c} value={c}>
											{tx(`expiry_${c}`)}
										</option>
									))}
								</Select>
							</Field>

							<p className="text-xs text-ink-500">{t("cost")}</p>

							{level === "operate" && (
								<label className="flex items-start gap-2 rounded-xl border border-rose-400/30 bg-rose-400/5 p-3 text-xs text-rose-200">
									<input type="checkbox" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} className="mt-0.5" />
									<span className="flex gap-1.5">
										<ShieldAlert className="size-3.5 shrink-0" />
										{t("operateConfirm")}
									</span>
								</label>
							)}
						</>
					)}

					{token && (
						<div className="space-y-3">
							<p className="rounded-xl border border-ember-500/30 bg-ember-500/5 p-3 text-xs leading-relaxed text-ember-200">{t("onceWarn")}</p>
							{addresses.length > 1 && (
								<Field label={t("address")}>
									<Select value={address} onChange={(e) => setAddress(e.target.value)}>
										{addresses.map((a) => (
											<option key={a.url} value={a.url}>
												{t(KIND_KEY[a.kind])} · {a.url}
											</option>
										))}
									</Select>
								</Field>
							)}
							<Field label={t("credential")}>
								<div className="flex items-start gap-2">
									<code className="min-w-0 flex-1 rounded-lg border border-ink-700 bg-ink-950 p-2 font-mono text-[11px] break-all text-ink-200 select-all">{credential}</code>
									<Button variant="outline" onClick={copy} aria-label={t("copy")} title={t("copy")}>
										<Copy className="size-4" />
									</Button>
								</div>
							</Field>
							<div className="flex justify-center">
								<QrCode value={credential} />
							</div>
						</div>
					)}
				</div>

				<div className="flex justify-end gap-2 border-t hairline px-5 py-3">
					{token ? (
						<Button variant="primary" onClick={onClose}>
							{t("done")}
						</Button>
					) : (
						<>
							<Button variant="ghost" onClick={onClose}>
								{t("cancel")}
							</Button>
							{!blocker && status !== undefined && (
								<Button variant="primary" disabled={!ready} onClick={() => void create()}>
									{busy && <LoaderCircle className="size-4 animate-spin" />} {t("create")}
								</Button>
							)}
						</>
					)}
				</div>
			</div>
		</div>,
		document.body,
	);
}
