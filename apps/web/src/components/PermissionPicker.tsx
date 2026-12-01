import clsx from "clsx";
import { Bot, Check, ChevronDown, ClipboardList, FilePen, Hand, ShieldAlert } from "lucide-react";
import { PERMISSION_MODES, type PermissionMode } from "@prometheus/protocol";
import { defineMessages, useT } from "../lib/i18n.ts";
import { useSharedGrant } from "../lib/remotes.ts";
import { modesFor } from "../lib/share.ts";
import { setPermissionMode, useStore } from "../lib/store.ts";
import { usePopover } from "./TitleBar.tsx";

const M = defineMessages({
	zh: {
		title: "权限模式",
		hint: "Shift+Tab 切换",
		default: "默认",
		defaultDesc: "编辑文件、执行命令前先询问",
		acceptEdits: "自动编辑",
		acceptEditsDesc: "项目内的文件编辑自动通过，命令仍需确认",
		plan: "计划模式",
		planDesc: "只读调研，不做任何修改；给出计划并获批后才开始",
		bypassPermissions: "完全放行",
		bypassPermissionsDesc: "不再询问，直接执行所有操作（有风险）",
		auto: "Auto",
		autoDesc: "权限全放开，遇到选择题由 AI 自己决定，不再打断你（有风险）",
		sharedLocked: "共享会话：对方没有给你修改权限模式的权限",
		sharedCeiling: "共享会话：只能在对方允许的范围内切换",
	},
	en: {
		title: "Permission mode",
		hint: "Shift+Tab to switch",
		default: "Default",
		defaultDesc: "Ask before editing files or running commands",
		acceptEdits: "Accept edits",
		acceptEditsDesc: "Edits inside the project pass; commands still ask",
		plan: "Plan mode",
		planDesc: "Read-only research; nothing changes until you approve the plan",
		bypassPermissions: "Bypass permissions",
		bypassPermissionsDesc: "Never ask; everything runs (risky)",
		auto: "Auto",
		autoDesc: "Everything allowed and the AI makes its own choices instead of asking you (risky)",
		sharedLocked: "Shared chat: the owner did not let you change the permission mode",
		sharedCeiling: "Shared chat: only the modes the owner allows",
	},
});

const ICONS = { default: Hand, acceptEdits: FilePen, plan: ClipboardList, bypassPermissions: ShieldAlert, auto: Bot } as const;
const TONE: Record<PermissionMode, string> = {
	default: "text-ink-400 hover:text-ink-200",
	acceptEdits: "text-ink-400 hover:text-ink-200",
	plan: "text-ink-400 hover:text-ink-200",
	// The one mode that can do damage unasked keeps its warning color.
	bypassPermissions: "text-rose-400",
	auto: "text-ink-400 hover:text-ink-200",
};

/** The mode after `mode` among those allowed (a shared chat may allow fewer); stays put when none are. */
export function nextPermissionMode(mode: PermissionMode, allowed: readonly PermissionMode[] = PERMISSION_MODES): PermissionMode {
	if (!allowed.length) return mode;
	return allowed[(allowed.indexOf(mode) + 1) % allowed.length] ?? mode;
}

export function usePermissionMode(): PermissionMode {
	return useStore((s) => s.session?.permissionMode ?? s.draftPermission);
}

/** Composer-footer chooser for how tool calls are gated; the same cycle is on Shift+Tab. */
export function PermissionPicker({ end = false }: { end?: boolean }) {
	const t = useT(M);
	const mode = usePermissionMode();
	const grant = useSharedGrant(useStore((s) => s.session?.id));
	const allowed = modesFor(grant);
	const locked = allowed.length === 0;
	const { open, setOpen, ref } = usePopover();
	const Icon = ICONS[mode];

	return (
		<div ref={ref} className="shrink-0 md:relative">
			<button
				type="button"
				disabled={locked}
				onClick={() => setOpen(!open)}
				className={clsx("flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs transition-colors enabled:hover:bg-ink-800 disabled:cursor-default", TONE[mode])}
				title={locked ? t("sharedLocked") : `${t("title")} · ${t("hint")}`}
			>
				<Icon className="size-3.5 shrink-0" />
				<span className="whitespace-nowrap max-sm:hidden">{t(mode)}</span>
				{!locked && !end && <ChevronDown className="size-3 shrink-0 opacity-60" />}
			</button>
			{open && (
				<div className={`absolute bottom-full left-3 right-3 z-40 mb-2 ${end ? "md:right-0 md:left-auto" : "md:left-0 md:right-auto"} md:w-80 animate-rise overflow-hidden rounded-xl border border-ink-700 bg-pop sheen`}>
					<div className="flex items-baseline justify-between px-3.5 pt-3 pb-1.5">
						<span className="text-sm font-medium text-ink-100">{t("title")}</span>
						<span className="font-mono text-xs text-ink-500">{t("hint")}</span>
					</div>
					{grant && <p className="px-3.5 pb-1 text-xs text-sky-300">{t("sharedCeiling")}</p>}
					<div className="pb-1.5">
						{allowed.map((m) => {
							const ModeIcon = ICONS[m];
							return (
								<button
									key={m}
									type="button"
									onClick={() => {
										setOpen(false);
										void setPermissionMode(m);
									}}
									className={clsx("flex w-full items-start gap-2.5 px-3.5 py-2 text-left", m === mode ? "bg-ember-500/10" : "hover:bg-ink-800")}
								>
									<ModeIcon className={clsx("mt-0.5 size-4 shrink-0", m === "default" ? "text-ink-400" : TONE[m])} />
									<span className="min-w-0 flex-1">
										<span className={clsx("block text-sm", m === mode ? "text-ember-200" : "text-ink-100")}>{t(m)}</span>
										<span className="block text-xs text-ink-500">{t(`${m}Desc`)}</span>
									</span>
									{m === mode && <Check className="mt-0.5 size-3.5 shrink-0 text-ember-300" />}
								</button>
							);
						})}
					</div>
				</div>
			)}
		</div>
	);
}
