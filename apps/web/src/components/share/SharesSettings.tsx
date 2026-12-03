// Settings → Sharing: every grant this machine has handed out, with the controls that take effect on the guest at once
// (the server re-checks each call and drops or notifies connected guests when a grant changes).
import clsx from "clsx";
import { Copy, Globe, LoaderCircle, Pause, Play, Share2, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import type { NetworkStatus, ShareGrantView, ShareLevel, ShareMaxMode, ShareUpdateInput } from "@bambao/protocol";
import { copyToClipboard } from "../../lib/clipboard.ts";
import { confirmDialog } from "../../lib/dialogs.ts";
import { defineMessages, relativeTime, useT } from "../../lib/i18n.ts";
import { usePrefs } from "../../lib/prefs.ts";
import { grantState, shareAddresses, shareBlocker, sortGrants } from "../../lib/share.ts";
import { call, openSettings, toast, useStore } from "../../lib/store.ts";
import { Badge, Button, Empty, PageHeader, Select } from "../ui.tsx";
import { LEVELS, ShareTexts } from "./texts.ts";

const M = defineMessages({
	zh: {
		title: "共享",
		subtitle: "不经过团队 Hub，把工作区或会话直接分享给别人。在侧边栏工作区或会话的「…」菜单里点「分享」创建。",
		remote: "共享只能在运行 Bambao 的这台电脑上管理。",
		empty: "还没有分享过任何东西",
		emptyHint: "在侧边栏工作区或会话的「…」菜单里点「分享」。",
		workspace: "工作区",
		session: "会话",
		unknown: "（已不存在）",
		created: "创建于 {t}",
		seen: "最近使用 {t}",
		never: "尚未连接",
		expires: "到期 {t}",
		pause: "暂停",
		resume: "恢复",
		revoke: "撤销",
		revokeConfirm: "撤销后「{name}」的凭据永久失效，已连接的会立刻断开。确定撤销？",
		revoked: "已撤销",
		updated: "已更新，立即生效",
		address: "当前连接地址",
		addressHint: "地址变化（例如公网地址重启）后，把新地址发给对方，对方在自己那边更新地址即可，凭据不用重发。",
		copy: "复制",
		copied: "已复制",
		noAddress: "网络访问未开启，对方现在连不上。",
		openNetwork: "打开网络访问设置",
	},
	en: {
		title: "Sharing",
		subtitle: "Share a workspace or a chat directly, without a team Hub. Create one from the “…” menu of a workspace or chat in the sidebar.",
		remote: "Sharing can only be managed on the computer running Bambao.",
		empty: "Nothing shared yet",
		emptyHint: "Use “Share” in the “…” menu of a workspace or chat in the sidebar.",
		workspace: "Workspace",
		session: "Chat",
		unknown: "(gone)",
		created: "Created {t}",
		seen: "Last used {t}",
		never: "Not connected yet",
		expires: "Expires {t}",
		pause: "Pause",
		resume: "Resume",
		revoke: "Revoke",
		revokeConfirm: "Revoking stops the credential for “{name}” for good and disconnects them now. Revoke?",
		revoked: "Revoked",
		updated: "Updated; applies immediately",
		address: "Current address",
		addressHint: "When the address changes (for example after the public address restarts), send them the new one; they update it on their side and keep the same credential.",
		copy: "Copy",
		copied: "Copied",
		noAddress: "Network access is off, so nobody can connect right now.",
		openNetwork: "Open network settings",
	},
});

const STATE_TONE = { active: "moss", paused: "ember", revoked: "muted", expired: "rose" } as const;

export function SharesSettings() {
	const t = useT(M);
	const local = useStore((s) => s.client?.local ?? false);
	const [grants, setGrants] = useState<ShareGrantView[] | null>(null);
	const [status, setStatus] = useState<NetworkStatus | null>(null);

	const load = useCallback(async () => {
		const [list, net] = await Promise.all([call((c) => c.rpc("share.list", {})), call((c) => c.rpc("network.get", {}))]);
		setGrants(list ?? []);
		setStatus(net ?? null);
	}, []);

	useEffect(() => {
		if (local) void load();
	}, [local, load]);

	const replace = (next: ShareGrantView) => setGrants((list) => (list ?? []).map((g) => (g.id === next.id ? next : g)));

	const update = async (patch: ShareUpdateInput) => {
		const next = await call((c) => c.rpc("share.update", patch));
		if (next) {
			replace(next);
			toast(t("updated"));
		}
	};

	const revoke = async (grant: ShareGrantView) => {
		if (!(await confirmDialog(t("revokeConfirm", { name: grant.label }), { danger: true, confirmLabel: t("revoke") }))) return;
		const next = await call((c) => c.rpc("share.revoke", { id: grant.id }));
		if (next) {
			replace(next);
			toast(t("revoked"));
		}
	};

	if (!local) {
		return (
			<div className="flex min-h-0 flex-1 flex-col">
				<PageHeader title={t("title")} subtitle={t("subtitle")} />
				<p className="p-4 text-sm text-ink-400 @3xl:p-8">{t("remote")}</p>
			</div>
		);
	}

	const address = shareAddresses(status)[0]?.url;
	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<PageHeader title={t("title")} subtitle={t("subtitle")} />
			<div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 @3xl:p-8">
				<AddressBar address={address} blocked={!!shareBlocker(status)} />
				{grants === null ? (
					<LoaderCircle className="size-5 animate-spin text-ink-500" />
				) : grants.length === 0 ? (
					<Empty icon={<Share2 className="size-6" />} title={t("empty")}>
						{t("emptyHint")}
					</Empty>
				) : (
					<ul className="space-y-2">
						{sortGrants(grants).map((g) => (
							<GrantRow key={g.id} grant={g} onUpdate={(patch) => void update(patch)} onRevoke={() => void revoke(g)} />
						))}
					</ul>
				)}
			</div>
		</div>
	);
}

function AddressBar({ address, blocked }: { address: string | undefined; blocked: boolean }) {
	const t = useT(M);
	if (blocked || !address) {
		return (
			<div className="flex flex-wrap items-center gap-3 rounded-xl border hairline bg-[rgb(var(--hair)/0.04)] p-3 text-sm text-ink-300">
				<Globe className="size-4 shrink-0 text-ember-500" />
				<span className="flex-1">{t("noAddress")}</span>
				<Button variant="outline" onClick={() => openSettings("network")}>
					{t("openNetwork")}
				</Button>
			</div>
		);
	}
	return (
		<div className="space-y-1 rounded-xl border hairline bg-[rgb(var(--hair)/0.03)] p-3">
			<div className="flex items-center gap-2 text-sm">
				<span className="text-ink-400">{t("address")}</span>
				<code className="min-w-0 flex-1 truncate font-mono text-xs text-ink-200">{address}</code>
				<button type="button" onClick={() => void copyToClipboard(address).then(() => toast(t("copied")), () => undefined)} className="text-ink-500 hover:text-ink-100" title={t("copy")} aria-label={t("copy")}>
					<Copy className="size-4" />
				</button>
			</div>
			<p className="text-xs text-ink-500">{t("addressHint")}</p>
		</div>
	);
}

function GrantRow({ grant, onUpdate, onRevoke }: { grant: ShareGrantView; onUpdate: (patch: ShareUpdateInput) => void; onRevoke: () => void }) {
	const t = useT(M);
	const tx = useT(ShareTexts);
	const lang = usePrefs((p) => p.lang);
	const workspaces = useStore((s) => s.workspaces);
	const sessions = useStore((s) => s.sessions);
	const state = grantState(grant);
	const revoked = grant.status === "revoked";
	const target =
		grant.scope.kind === "workspace"
			? workspaces.find((w) => w.id === (grant.scope as { workspaceId: string }).workspaceId)?.name
			: sessions.find((s) => s.id === (grant.scope as { sessionId: string }).sessionId)?.name;
	const iso = (ms: number) => new Date(ms).toISOString();

	return (
		<li className={clsx("space-y-2 rounded-xl border hairline bg-[rgb(var(--hair)/0.03)] p-4", revoked && "opacity-60")}>
			<div className="flex flex-wrap items-center gap-2">
				<span className="text-sm font-medium text-ink-100">{grant.label}</span>
				<Badge tone={STATE_TONE[state]}>{tx(`state_${state}`)}</Badge>
				<span className="min-w-0 flex-1 truncate text-xs text-ink-400">
					{grant.scope.kind === "workspace" ? t("workspace") : t("session")} · {target || t("unknown")}
				</span>
			</div>
			<div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-500">
				<span>{t("created", { t: relativeTime(iso(grant.createdAt), lang) })}</span>
				<span>{grant.lastSeenAt ? t("seen", { t: relativeTime(iso(grant.lastSeenAt), lang) }) : t("never")}</span>
				{grant.expiresAt !== undefined && <span>{t("expires", { t: new Date(grant.expiresAt).toLocaleString(lang === "zh" ? "zh-CN" : "en-US") })}</span>}
			</div>
			{!revoked && (
				<div className="flex flex-wrap items-center gap-2">
					<div className="w-32">
						<Select value={grant.level} onChange={(e) => onUpdate({ id: grant.id, level: e.target.value as ShareLevel })} className="py-1.5 text-xs" aria-label="level">
							{LEVELS.map((l) => (
								<option key={l} value={l}>
									{tx(`level_${l}`)}
								</option>
							))}
						</Select>
					</div>
					{grant.level !== "view" && (
						<div className="w-40">
							<Select value={grant.maxMode} onChange={(e) => onUpdate({ id: grant.id, maxMode: e.target.value as ShareMaxMode })} className="py-1.5 text-xs" aria-label="max mode">
								<option value="default">{tx("mode_default")}</option>
								<option value="acceptEdits">{tx("mode_acceptEdits")}</option>
								<option value="bypassPermissions">{tx("mode_bypassPermissions")}</option>
								<option value="auto">{tx("mode_auto")}</option>
							</Select>
						</div>
					)}
					<div className="ml-auto flex gap-1">
						{grant.status === "active" ? (
							<Button variant="ghost" onClick={() => onUpdate({ id: grant.id, status: "paused" })}>
								<Pause className="size-3.5" /> {t("pause")}
							</Button>
						) : (
							<Button variant="ghost" onClick={() => onUpdate({ id: grant.id, status: "active" })}>
								<Play className="size-3.5" /> {t("resume")}
							</Button>
						)}
						<Button variant="danger" onClick={onRevoke}>
							<Trash2 className="size-3.5" /> {t("revoke")}
						</Button>
					</div>
				</div>
			)}
		</li>
	);
}
