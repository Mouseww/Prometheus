// The PI agent's update line in Settings → Agents. The desktop app installs PI into its own folder as a `^` range, so
// reinstalling that runtime brings in the newest release this Bambao can run; the server loads PI when it starts, so it is
// restarted afterwards. PI that came another way (a server deployment, a dev checkout) is updated the way it was installed.
import { ArrowUpCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { PiUpdateInfo } from "@prometheus/protocol";
import { isDesktopShell, restartLocalBackend } from "../lib/backend.ts";
import { defineMessages, useT } from "../lib/i18n.ts";
import { installRuntime, useRuntimes } from "../lib/runtimes.ts";
import { toast, useStore } from "../lib/store.ts";
import { Badge, Button } from "./ui.tsx";
import { JobView } from "./RuntimesSettings.tsx";

const M = defineMessages({
	zh: {
		badge: "可更新 {from} → {to}",
		updateTo: "更新到 {v}",
		updating: "正在更新 PI…",
		restarting: "PI 已更新，正在重新启动后端…",
		done: "PI 已更新到 {v}",
		failed: "PI 更新失败：{error}",
		notManaged: "这份 PI 不是 Bambao 安装的（服务器部署或开发环境），请按原来的方式更新 @earendil-works/pi-coding-agent。",
		remote: "请在运行 Bambao 后端的那台电脑上更新 PI。",
		checkFailed: "无法检查 PI 新版本：{error}",
	},
	en: {
		badge: "Update {from} → {to}",
		updateTo: "Update to {v}",
		updating: "Updating PI…",
		restarting: "PI updated, restarting the backend…",
		done: "PI updated to {v}",
		failed: "PI update failed: {error}",
		notManaged: "This PI was not installed by Bambao (a server deployment or dev checkout); update @earendil-works/pi-coding-agent the way it was installed.",
		remote: "Update PI on the computer that runs the Bambao backend.",
		checkFailed: "Could not check for a newer PI: {error}",
	},
});

/** "Update 1.7.0 → 1.8.2" badge for the PI card header. */
export function PiUpdateBadge({ info }: { info: PiUpdateInfo | undefined }) {
	const t = useT(M);
	if (!info?.updateAvailable || !info.current || !info.latest) return null;
	return (
		<Badge tone="sky">
			<ArrowUpCircle className="mr-1 inline size-3" />
			{t("badge", { from: info.current, to: info.latest })}
		</Badge>
	);
}

interface PiUpdateActionProps {
	info: PiUpdateInfo | undefined;
	/** Called once the backend runs the new PI (or the update failed), to look again. */
	onSettled: () => void;
}

/** The update button, its progress, or a note on why Bambao cannot update this PI. */
export function PiUpdateAction({ info, onSettled }: PiUpdateActionProps) {
	const t = useT(M);
	const local = useStore((s) => s.client?.target.label === "local") && isDesktopShell();
	const job = useRuntimes((s) => s.jobs["pi-agent"]);
	const [phase, setPhase] = useState<"idle" | "installing" | "restarting">("idle");
	const settled = useRef(onSettled);
	settled.current = onSettled;

	useEffect(() => {
		if (phase !== "installing" || !job?.finished) return;
		if (!job.ok) {
			setPhase("idle");
			toast(t("failed", { error: job.error ?? "" }), "error");
			settled.current();
			return;
		}
		setPhase("restarting");
		void restartLocalBackend().then(
			() => toast(t("done", { v: info?.latest ?? "" }), "info"),
			(err: unknown) => {
				setPhase("idle");
				toast(t("failed", { error: err instanceof Error ? err.message : String(err) }), "error");
				settled.current();
			},
		);
	}, [phase, job?.finished, job?.ok, job?.error, info?.latest, t]);

	if (!info) return null;
	if (info.error) return <p className="mt-1.5 text-xs text-ink-500">{t("checkFailed", { error: info.error })}</p>;
	if (!info.updateAvailable || !info.latest) return null;
	// PI missing in the desktop app means its installed copy is older than this build needs (the shell no longer hands
	// the server a PI it cannot run), so installing is the way out even though the server sees no managed PI.
	if (!info.managed && !(!info.current && local)) return <p className="mt-1.5 text-xs text-ink-500">{t("notManaged")}</p>;
	if (!local) return <p className="mt-1.5 text-xs text-ink-500">{t("remote")}</p>;

	return (
		<div className="mt-3 space-y-2">
			<Button
				variant="primary"
				className="px-2.5 py-1 text-xs"
				disabled={phase !== "idle"}
				onClick={() => {
					setPhase("installing");
					void installRuntime("pi-agent");
				}}
			>
				<ArrowUpCircle className="size-3.5" /> {phase === "installing" ? t("updating") : phase === "restarting" ? t("restarting") : t("updateTo", { v: info.latest })}
			</Button>
			{phase === "installing" && job && <JobView job={job} compact />}
		</div>
	);
}
