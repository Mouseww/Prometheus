// "Share..." on a workspace or a chat: pick who, how far they may go and for how long, then hand over the credential.
// The token comes back once; after that only its hash is kept, so the dialog says so plainly.
import clsx from "clsx";
import { Check, Copy, FolderOpen, Globe, LoaderCircle, Share2, ShieldAlert, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { NetworkStatus, ShareLevel, ShareMaxMode, ShareScope, SnapshotExported } from "@bambao/protocol";
import { copyToClipboard } from "../../lib/clipboard.ts";
import { defineMessages, useT } from "../../lib/i18n.ts";
import { EXPIRY_CHOICES, type ExpiryChoice, encodeCredential, expiryFrom, shareAddresses, shareBlocker } from "../../lib/share.ts";
import { call, openSettings, toast } from "../../lib/store.ts";
import { QrCode } from "../QrCode.tsx";
import { Button, Field, Input, Select } from "../ui.tsx";
import { Callout, SharePanel } from "./SharePanel.tsx";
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
		maxModeHint: "对方能让 Agent 达到的最高模式。选「完全放行」或「自动」后，对方的操作不再逐项询问你，请只给信任的人。",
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
		how: "分享方式",
		howLive: "远程协作",
		howLiveDesc: "对方连到你的电脑，Agent 仍在你这里运行，你可以随时改权限或撤销。需要你的电脑在线。",
		howSnapshot: "快照",
		howSnapshotDesc: "打包一份副本发给对方，对方在自己的电脑上继续，之后和你无关。你不需要在线，但发出后无法撤回。",
		howWorkspaceNote: "快照只能用于单个会话。想快照，请在会话上点分享。",
		snapFiles: "同时带上工作区文件（不含 .env、密钥等凭据）",
		snapFilesHint: "不勾选时只带对话，对方用自己的文件夹继续。",
		snapWarn: "对话和命令输出里可能有路径、地址或密钥，发出前请先确认。对方用自己的模型和密钥继续，不消耗你的额度。",
		snapCreate: "导出快照",
		snapDone: "快照已保存：{path}",
		snapSummary: "{messages} 条消息，{files} 个文件{skipped}。",
		snapSkipped: "，另有 {n} 个文件因为是凭据或太大没有带上",
		snapHowTo: "把这个文件发给对方，对方在侧边栏「共享给我的」里选择「导入快照」即可。",
		reveal: "在文件夹中显示",
	},
	en: {
		title: "Share “{name}”",
		workspaceHint: "They see every chat and file in this workspace and can act as allowed below.",
		sessionHint: "They see this one chat only.",
		label: "Share with",
		labelPlaceholder: "e.g. Alex",
		level: "Access",
		maxMode: "Highest permission mode",
		maxModeHint: "The highest mode they can put the agent in. Bypass and Auto stop asking you before each action, so give them only to people you trust.",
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
		how: "How to share",
		howLive: "Remote collaboration",
		howLiveDesc: "They connect to your computer and the agent keeps running here. You can change access or revoke any time. Your computer must be online.",
		howSnapshot: "Snapshot",
		howSnapshotDesc: "Pack a copy for them to continue on their own computer. After that it is theirs and you are out of the loop. You need not be online, but it cannot be taken back.",
		howWorkspaceNote: "A snapshot covers one chat. To take one, use Share on the chat.",
		snapFiles: "Include the workspace files (credentials such as .env and keys are left out)",
		snapFilesHint: "Unchecked, only the conversation goes; they continue in their own folder.",
		snapWarn: "The conversation and command output may hold paths, addresses or keys. Check before you send. They continue on their own models and keys, at no cost to you.",
		snapCreate: "Export snapshot",
		snapDone: "Snapshot saved: {path}",
		snapSummary: "{messages} messages, {files} files{skipped}.",
		snapSkipped: ", and {n} files were left out as credentials or too large",
		snapHowTo: "Send them this file. They pick Import snapshot under Shared with me in the sidebar.",
		reveal: "Show in folder",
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
	const [how, setHow] = useState<"live" | "snapshot">("live");
	const [withFiles, setWithFiles] = useState(true);
	const [snap, setSnap] = useState<SnapshotExported | null>(null);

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

	const addresses = shareAddresses(status);
	const snapshot = how === "snapshot" && scope.kind === "session";
	const blocker = snapshot || status === undefined ? undefined : shareBlocker(status);
	const ready = !!label.trim() && (level !== "operate" || understood) && !busy;

	const exportSnapshot = async () => {
		if (scope.kind !== "session" || busy) return;
		setBusy(true);
		const result = await call((c) => c.rpc("snapshot.export", { sessionId: scope.sessionId, includeFiles: withFiles }));
		setBusy(false);
		if (result) setSnap(result);
	};
	const reveal = () => snap && void call((c) => c.rpc("system.openIn", { app: "files", path: snap.path.replace(/[\\/][^\\/]*$/, "") }));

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

	return (
		<SharePanel label={t("title", { name })} onClose={onClose}>
				<div className="flex items-start justify-between gap-3 px-5 pt-4 pb-2">
					<div className="min-w-0">
						<h2 className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight">
							<Share2 className="size-4 text-ink-400" />
							<span className="truncate">{t("title", { name })}</span>
						</h2>
						<p className="mt-0.5 text-xs text-ink-500">{scope.kind === "workspace" ? t("workspaceHint") : t("sessionHint")}</p>
					</div>
					<button type="button" onClick={onClose} className="-mr-1.5 shrink-0 rounded-full p-1.5 text-ink-400 transition-colors hover:bg-ink-800 hover:text-ink-100" aria-label={t("cancel")}>
						<X className="size-4" />
					</button>
				</div>

				<div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-3">
					{!token && !snap && (
						<div className="space-y-2">
							<div className="flex rounded-lg border border-ink-700 bg-ink-950/60 p-0.5" role="radiogroup" aria-label={t("how")}>
								{(["live", "snapshot"] as const).map((h) => (
									<button
										key={h}
										type="button"
										role="radio"
										aria-checked={how === h}
										disabled={h === "snapshot" && scope.kind !== "session"}
										onClick={() => setHow(h)}
										className={clsx(
											"flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 max-md:min-h-10",
											how === h ? "bg-ink-800 text-ink-100 shadow-sm" : "text-ink-400 hover:text-ink-200",
										)}
									>
										{h === "live" ? t("howLive") : t("howSnapshot")}
									</button>
								))}
							</div>
							<p className="text-xs leading-relaxed text-ink-500">{snapshot ? t("howSnapshotDesc") : t("howLiveDesc")}</p>
							{scope.kind !== "session" && <p className="text-xs text-ink-600">{t("howWorkspaceNote")}</p>}
						</div>
					)}

					{snapshot && !snap && (
						<div className="space-y-3">
							<label className="flex items-start gap-2 text-sm text-ink-200">
								<input type="checkbox" checked={withFiles} onChange={(e) => setWithFiles(e.target.checked)} className="mt-1" />
								<span>
									{t("snapFiles")}
									<span className="block text-xs text-ink-500">{t("snapFilesHint")}</span>
								</span>
							</label>
							<Callout icon={<ShieldAlert className="size-3.5" />}>{t("snapWarn")}</Callout>
						</div>
					)}

					{snap && (
						<div className="space-y-3">
							<p className="text-sm break-all text-ink-100">{t("snapDone", { path: snap.path })}</p>
							<p className="text-xs text-ink-400">{t("snapSummary", { messages: snap.messages, files: snap.files, skipped: snap.skipped > 0 ? t("snapSkipped", { n: snap.skipped }) : "" })}</p>
							<p className="text-xs text-ink-500">{t("snapHowTo")}</p>
							<Button variant="outline" onClick={reveal}>
								<FolderOpen className="size-4" /> {t("reveal")}
							</Button>
						</div>
					)}

					{!snapshot && status === undefined && (
						<p className="flex items-center gap-2 text-sm text-ink-400">
							<LoaderCircle className="size-4 animate-spin" /> {t("loading")}
						</p>
					)}

					{blocker && (
						<Callout icon={<Globe className="size-3.5" />}>
							<span className="block">{blocker === "noPassword" ? t("blockedNoPassword") : blocker === "managed" ? t("blockedManaged") : t("blockedNoAddress")}</span>
							{blocker !== "managed" && (
								<Button
									variant="outline"
									className="mt-3"
									onClick={() => {
										onClose();
										openSettings("network");
									}}
								>
									{t("openNetwork")}
								</Button>
							)}
						</Callout>
					)}

					{!snapshot && status !== undefined && !blocker && !token && (
						<>
							<Field label={t("label")}>
								<Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={t("labelPlaceholder")} maxLength={80} autoFocus />
							</Field>

							<div className="space-y-1.5">
								<span className="text-xs font-semibold text-ink-300">{t("level")}</span>
								<div className="divide-y divide-ink-700 overflow-hidden rounded-xl border border-ink-700" role="radiogroup" aria-label={t("level")}>
									{LEVELS.map((l) => (
										<button
											key={l}
											type="button"
											role="radio"
											aria-checked={level === l}
											onClick={() => setLevel(l)}
											className={clsx("flex w-full items-start gap-3 px-3 py-2.5 text-left transition-colors", level === l ? "bg-[rgb(var(--hair)/0.06)]" : "hover:bg-[rgb(var(--hair)/0.04)]")}
										>
											<span className="min-w-0 flex-1">
												<span className="block text-sm font-medium text-ink-100">{tx(`level_${l}`)}</span>
												<span className="block text-xs text-ink-500">{tx(`level_${l}_desc`)}</span>
											</span>
											<Check className={clsx("mt-0.5 size-4 shrink-0 text-ember-500", level === l ? "opacity-100" : "opacity-0")} aria-hidden />
										</button>
									))}
								</div>
							</div>

							{level !== "view" && (
								<Field label={t("maxMode")} hint={t("maxModeHint")}>
									<Select value={maxMode} onChange={(e) => setMaxMode(e.target.value as ShareMaxMode)}>
										<option value="default">{tx("mode_default")}</option>
										<option value="acceptEdits">{tx("mode_acceptEdits")}</option>
										<option value="bypassPermissions">{tx("mode_bypassPermissions")}</option>
										<option value="auto">{tx("mode_auto")}</option>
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
								<label className="flex items-start gap-2.5 rounded-xl border border-rose-400/30 bg-rose-400/5 p-3 text-xs leading-relaxed text-ink-200">
									<input type="checkbox" checked={understood} onChange={(e) => setUnderstood(e.target.checked)} className="mt-0.5 accent-rose-500" />
									<span className="flex gap-1.5">
										<ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-rose-400" />
										{t("operateConfirm")}
									</span>
								</label>
							)}
						</>
					)}

					{!snapshot && token && (
						<div className="space-y-3">
							<Callout icon={<ShieldAlert className="size-3.5" />}>{t("onceWarn")}</Callout>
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
									<code className="min-w-0 flex-1 rounded-lg border border-ink-700 bg-ink-950 p-2 font-mono text-xs break-all text-ink-200 select-all">{credential}</code>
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
					{token || snap ? (
						<Button variant="primary" onClick={onClose}>
							{t("done")}
						</Button>
					) : (
						<>
							<Button variant="ghost" onClick={onClose}>
								{t("cancel")}
							</Button>
							{snapshot && (
								<Button variant="primary" disabled={busy} onClick={() => void exportSnapshot()}>
									{busy && <LoaderCircle className="size-4 animate-spin" />} {t("snapCreate")}
								</Button>
							)}
							{!snapshot && !blocker && status !== undefined && (
								<Button variant="primary" disabled={!ready} onClick={() => void create()}>
									{busy && <LoaderCircle className="size-4 animate-spin" />} {t("create")}
								</Button>
							)}
						</>
					)}
				</div>
		</SharePanel>
	);
}
