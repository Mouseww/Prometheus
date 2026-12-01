import clsx from "clsx";
import { ArrowUp, BarChart3, ChevronLeft, Blocks, Bug, Boxes, Bot, Info, Cable, Check, FolderOpen, Globe, Laptop, Layers, Mic, Moon, Network, Package, Palette, MessageCircle, MessagesSquare, Plug, Server, Share2, Shield, Sparkles, Sun, SlidersHorizontal, Terminal } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { isAndroid, isDesktopShell, isTauri, loadMode } from "../lib/backend.ts";
import { defineMessages, useT } from "../lib/i18n.ts";
import { useRailX } from "../lib/railX.ts";
import { requestNotifyPermission } from "../lib/notify.ts";
import { switchLook } from "../lib/look.ts";
import { spaceOf } from "../lib/spaces.ts";
import { initRuntimes } from "../lib/runtimes.ts";
import { type Contrast, type Lang, SKINS, type SendMode, type Skin, setPrefs, type ThemeMode, usePrefs } from "../lib/prefs.ts";
import { openSettings, pluginActive, type SettingsTab, setView, setWorkspaceWorktree, updateHostSettings, useStore } from "../lib/store.ts";
import { checkForUpdate, showUpdate, updaterSupported, useUpdater } from "../lib/updater.ts";
import { GatewaysView } from "./GatewaysView.tsx";
import { FolderPicker } from "./FolderPicker.tsx";
import { MarketView } from "./MarketView.tsx";
import { ConnectorsView } from "./ConnectorsView.tsx";
import { McpView } from "./McpView.tsx";
import { NetworkSettings } from "./NetworkSettings.tsx";
import { SharesSettings } from "./share/SharesSettings.tsx";
import { AgentsSettings } from "./AgentsSettings.tsx";
import { AboutView } from "./AboutView.tsx";
import { RuntimesSettings } from "./RuntimesSettings.tsx";
import { PlatformsView } from "./PlatformsView.tsx";
import { SshView } from "./SshView.tsx";
import { PluginsView } from "./PluginsView.tsx";
import { ModesView } from "./ModesView.tsx";
import { SubagentsView } from "./SubagentsView.tsx";
import { LogsView } from "./LogsView.tsx";
import { VeilView } from "./VeilView.tsx";
import { SkillsView } from "./SkillsView.tsx";
import { DEFAULT_COMPACT_PERCENT, MAX_COMPACT_PERCENT, MIN_COMPACT_PERCENT, PERMISSION_MODES, type PermissionMode, THINKING_LEVELS, type ThinkingLevel, type WorktreeOverride, type WorktreeStrategy } from "@prometheus/protocol";
import { Button, PageHeader, Select } from "./ui.tsx";
import { UsageView } from "./UsageView.tsx";
import { ChannelsSettings } from "./ChannelsSettings.tsx";
import { VoiceSettings } from "./VoiceSettings.tsx";

const M = defineMessages({
	zh: {
		general: "通用",
		agents: "Agent",
		gateways: "AI 网关",
		mcp: "MCP",
		connectors: "连接器",
		skills: "技能",
		market: "PI 插件市场",
		plugins: "Bambao 插件",
		modes: "模式",
		subagents: "子代理",
		veil: "隐私面罩",
		logs: "错误日志",
		voice: "语音输入",
		channels: "IM 通道",
		network: "网络访问",
		shares: "共享",
		runtimes: "运行环境",
		platforms: "多平台",
		ssh: "SSH",
		usage: "用量统计",
		title: "通用设置",
		subtitle: "工作区、窗口与更新",
		appearance: "外观",
		appearanceTitle: "外观",
		appearanceSubtitle: "语言、主题、配色与动效",
		chatTitle: "对话",
		chatSubtitle: "会话行为、发送方式与提醒",
		theme: "主题",
		previewTitle: "实时预览",
		previewTag: "仅示意",
		previewMe: "把侧栏和输入框先改掉，工具调用折叠",
		previewAi: "侧栏已改为毛玻璃，输入框改成胶囊，令牌集中在 styles.css。",
		previewInput: "继续描述任务，输入 / 查看命令…",
		dark: "深色",
		light: "浅色",
		system: "跟随系统",
		groupBase: "基础",
		groupCaps: "能力",
		groupExt: "扩展",
		groupNet: "网络与隐私",
		groupOther: "其他",
		backToChat: "返回对话",
		settings: "设置",
		skin: "皮肤",
		contrast: "对比度",
		contrastHint: "高对比会加深分隔线和次要文字，适合投影、直播或视频压缩后仍要看清的场景。",
		contrastNormal: "标准",
		contrastHigh: "高对比",
		bamboo: "竹叶绿",
		ember: "余烬",
		ocean: "深海",
		forest: "森林",
		violet: "星云",
		rose: "玫瑰",
		slate: "中性",
		language: "语言",
		workspace: "工作区",
		workspaceRoot: "默认根目录",
		workspaceRootHint: "选择工作区时从这里开始，并可以直接在它下面新建文件夹作为新工作区。留空则使用服务端主目录。",
		workspaceRootEmpty: "未设置（使用主目录）",
		goalTurns: "目标（/goal）默认轮数",
		goalTurnsHint: "用 /goal 设定目标时，没有写 --turns 的话最多自动跑多少轮（1–1000）。到上限后可点「再给 N 轮」继续。",
		defaultPermission: "默认权限模式",
		defaultPermissionHint: "新对话一开始使用的权限模式，对话里仍可随时用输入框下方的选择器或 Shift+Tab 切换。选择「完全放行」或 Auto 后，新对话不再询问就会执行所有操作，请谨慎。",
		perm_default: "默认：编辑文件、执行命令前先询问",
		perm_acceptEdits: "自动编辑：项目内的文件编辑自动通过",
		perm_plan: "计划模式：只读调研，批准计划后才修改",
		perm_bypassPermissions: "完全放行：不再询问（有风险）",
		defaultThinking: "默认思考力度",
		defaultThinkingHint: "新对话一开始使用的思考力度。档位因模型而异，选了某档但模型不支持时，会沿用模型自己的默认值。对话里仍可随时切换。",
		thinkingModelDefault: "跟随模型默认",
		thinking_off: "关闭：不思考",
		thinking_minimal: "极少",
		thinking_low: "较少",
		thinking_medium: "中等",
		thinking_high: "较高",
		thinking_xhigh: "很高",
		thinking_max: "最高",
		perm_auto: "Auto：全部放行，选择题由 AI 自己决定（有风险）",
		chooseRoot: "选择…",
		clearRoot: "清除",
		session: "会话",
		notifications: "通知",
		notifyOnDone: "任务完成时通知",
		notifyOnDoneHint: "每轮对话结束后，通过系统通知提醒你（Windows、macOS、Android 或浏览器）。首次开启会请求通知权限。",
		notifyBackgroundOnly: "仅在后台时通知",
		notifyBackgroundOnlyHint: "窗口在前台并处于焦点时不打扰你。",
		notifyDenied: "系统已拒绝通知权限。请在系统设置里允许 Bambao 发送通知，然后重新开启。",
		notifyUnsupported: "当前环境不支持系统通知。",
		window: "窗口",
		previewChannel: "接收预览版",
		previewChannelHint: "开启后，检查更新时也会识别并提示预览版（带「预览」标记）。预览版先于正式版发布，可能还有未发现的问题；关闭后只接收正式版，已装的预览版会在下一个正式版出来时更新回去。",
		idleUpdate: "闲时自动更新",
		idleUpdateHint: "没有 Agent 在运行（且持续两分钟）时，自动下载并安装新版本，然后重启 Bambao。运行中的任务不会被打断。仅桌面版。",
		closeToTray: "关闭时最小化到托盘",
		closeToTrayHint: "关闭窗口后 Bambao 继续在后台运行，会话不会中断；点击托盘图标查看运行中的会话，右键可显示、隐藏或退出。",
		autoCompact: "自动压缩上下文",
		autoCompactHint: "上下文接近模型窗口上限时自动生成摘要并压缩。与 PI TUI 共享此设置。",
		compactPercent: "压缩阈值",
		reset: "恢复默认",
		compactPercentHint: "上下文填到这个比例时开始压缩。越低越早压缩、越省上下文，但也更早丢掉细节。",
		compactPercentOff: "自动压缩已关闭，此处不生效；重新开启后按此比例压缩。",
		recycleDays: "会话回收",
		recycleDaysHint: "超过设定天数未活动的会话会自动从左侧列表移除以减轻负担（文件保留，不会删除）。0 表示不回收。",
		days: "天",
		chatWidth: "对话宽度",
		chatWidthHint: "也可以在对话页面里拖动内容两侧的边缘调整，双击边缘恢复自适应。",
		motion: "界面动效",
		motionHint: "窗口过渡、火苗光标、切换主题时的扩散动画等。关闭后界面立即切换。",
		splash: "启动动画",
		splashHint: "打开软件时播放“点火”开屏动画；关闭后启动期间只显示静态 Logo。",
		chatWidthAuto: "自适应",
		sendMode: "回复中发送时",
		sendModeHint: "Agent 还在回复时发送新消息：排队是等本轮结束后再发，插队是在当前工具调用结束后立即插入。也可以在发送按钮旁的箭头上切换。",
		sendFollowUp: "排队",
		sendSteer: "插队",
		enterToSend: "回车键发送",
		enterToSendHint: "开启后按回车直接发送，Shift+回车换行；关闭后回车只换行，点发送按钮发送。手机键盘默认关闭。",
		updates: "更新",
		checkUpdate: "检查更新",
		checking: "检查中…",
		upToDate: "已是最新版本",
		newVersion: "发现新版本 {v}",
		viewUpdate: "查看并更新",
		updateHint: "桌面版的本机服务端随应用一同更新。",
		updateHintAndroid: "安卓版从 GitHub Release 下载新安装包，由系统安装。",
		updateFailed: "检查失败：{e}",
		chat: "对话",
		about: "关于",
		appVersion: "客户端版本",
		serverVersion: "服务端版本",
		piVersion: "PI Agent 版本",
		mismatch: "与客户端版本不一致",
		copyVersion: "复制版本信息",
		copied: "已复制",
	},
	en: {
		general: "General",
		agents: "Agents",
		gateways: "AI Gateways",
		mcp: "MCP",
		connectors: "Connectors",
		skills: "Skills",
		market: "PI Marketplace",
		plugins: "Bambao Plugins",
		modes: "Modes",
		subagents: "Subagents",
		veil: "Privacy Mask",
		logs: "Error log",
		channels: "IM channels",
		voice: "Voice",
		network: "Network access",
		shares: "Sharing",
		runtimes: "Runtimes",
		platforms: "Platforms",
		ssh: "SSH",
		usage: "Usage",
		title: "General",
		subtitle: "Workspace, window and updates",
		appearance: "Appearance",
		appearanceTitle: "Appearance",
		appearanceSubtitle: "Language, theme, colours and motion",
		chatTitle: "Chat",
		chatSubtitle: "Session behaviour, sending and notifications",
		theme: "Theme",
		previewTitle: "Live preview",
		previewTag: "Illustration",
		previewMe: "Fix the sidebar and the input box first, fold tool calls",
		previewAi: "The sidebar is now frosted glass and the input a pill; tokens live in styles.css.",
		previewInput: "Describe the next task, type / for commands…",
		dark: "Dark",
		light: "Light",
		system: "System",
		groupBase: "Basics",
		groupCaps: "Capabilities",
		groupExt: "Extensions",
		groupNet: "Network & privacy",
		groupOther: "Other",
		backToChat: "Back to chat",
		settings: "Settings",
		skin: "Skin",
		contrast: "Contrast",
		contrastHint: "High contrast strengthens dividers and secondary text for projectors, streaming and compressed video.",
		contrastNormal: "Standard",
		contrastHigh: "High",
		bamboo: "Bamboo",
		ember: "Ember",
		ocean: "Ocean",
		forest: "Forest",
		violet: "Nebula",
		rose: "Rose",
		slate: "Neutral",
		language: "Language",
		workspace: "Workspace",
		workspaceRoot: "Default root folder",
		workspaceRootHint: "The workspace picker starts here and you can create new folders under it right from the dialog. Leave empty to use the server's home directory.",
		workspaceRootEmpty: "Not set (home directory)",
		goalTurns: "Default /goal turns",
		goalTurnsHint: "How many turns a /goal may run on its own when you do not pass a limit (1-1000). At the limit you can give it more turns and carry on.",
		defaultPermission: "Default permission mode",
		defaultPermissionHint: "The permission mode a new chat starts in. You can still change it any time from the picker under the input box or with Shift+Tab. With Bypass or Auto, new chats run everything without asking, so be careful.",
		perm_default: "Default: ask before editing files or running commands",
		perm_acceptEdits: "Accept edits: edits inside the project pass",
		perm_plan: "Plan mode: read-only until you approve the plan",
		perm_bypassPermissions: "Bypass permissions: never ask (risky)",
		defaultThinking: "Default thinking effort",
		defaultThinkingHint: "The thinking effort a new chat starts in. Levels differ per model: if the chosen level is unavailable, the model keeps its own default. You can still change it any time in the chat.",
		thinkingModelDefault: "Model default",
		thinking_off: "Off: no thinking",
		thinking_minimal: "Minimal",
		thinking_low: "Low",
		thinking_medium: "Medium",
		thinking_high: "High",
		thinking_xhigh: "Very high",
		thinking_max: "Max",
		perm_auto: "Auto: everything allowed, the AI decides on its own (risky)",
		chooseRoot: "Choose…",
		clearRoot: "Clear",
		session: "Session",
		notifications: "Notifications",
		notifyOnDone: "Notify when a task finishes",
		notifyOnDoneHint: "Shows a system notification after each turn ends (Windows, macOS, Android or the browser). Turning it on asks for notification permission.",
		notifyBackgroundOnly: "Only when in the background",
		notifyBackgroundOnlyHint: "Stay quiet while the window is in front and focused.",
		notifyDenied: "The system denied notification permission. Allow notifications for Bambao in system settings, then turn this on again.",
		notifyUnsupported: "System notifications are not supported here.",
		window: "Window",
		previewChannel: "Get preview builds",
		previewChannelHint: "When on, update checks also find and offer preview builds (marked as Preview). They ship before stable releases and may have undiscovered issues. Turn it off to receive stable releases only; an installed preview moves back to stable with the next stable release.",
		idleUpdate: "Update when idle",
		idleUpdateHint: "When no agent has been running for two minutes, download and install new versions automatically, then restart Bambao. Running tasks are never interrupted. Desktop only.",
		closeToTray: "Minimize to tray on close",
		closeToTrayHint: "Closing the window keeps Bambao running in the background so sessions are not interrupted. Click the tray icon to see running sessions; right-click to show, hide or quit.",
		autoCompact: "Auto-compact context",
		autoCompactHint: "Summarise and compact automatically when the context nears the model's window. Shared with the PI TUI.",
		compactPercent: "Compaction threshold",
		reset: "Reset",
		compactPercentHint: "Compact once the context is this full. Lower keeps the window roomier but drops detail sooner.",
		compactPercentOff: "Auto-compaction is off, so this has no effect until you turn it back on.",
		recycleDays: "Session recycling",
		recycleDaysHint: "Chats idle for more than this many days drop out of the sidebar list to lighten the load (files are kept, nothing is deleted). 0 turns it off.",
		days: "days",
		chatWidth: "Chat width",
		chatWidthHint: "You can also drag the edges beside the chat column; double-click an edge to go back to automatic.",
		motion: "Interface motion",
		motionHint: "Window transitions, the flame cursor, the ripple when switching themes. Off switches instantly.",
		splash: "Startup animation",
		splashHint: "Play the ignition splash when the app opens; when off, a still logo covers start-up instead.",
		chatWidthAuto: "Auto",
		sendMode: "When sending during a reply",
		sendModeHint: "What a message does when the agent is still replying: Queue waits for the turn to end, Steer cuts in after the current tool call. You can also switch from the arrow beside the send button.",
		sendFollowUp: "Queue",
		sendSteer: "Steer",
		enterToSend: "Enter sends",
		enterToSendHint: "When on, Enter sends the message and Shift+Enter breaks the line; when off, Enter only breaks the line and the send button sends. Off by default on touch keyboards.",
		updates: "Updates",
		checkUpdate: "Check for updates",
		checking: "Checking…",
		upToDate: "You are up to date",
		newVersion: "Version {v} is available",
		viewUpdate: "View and update",
		updateHint: "The desktop app's local server is updated together with the app.",
		updateHintAndroid: "The Android app downloads the new package from the GitHub release and the system installs it.",
		updateFailed: "Check failed: {e}",
		chat: "Chat",
		about: "About",
		appVersion: "Client version",
		serverVersion: "Server version",
		piVersion: "PI Agent version",
		mismatch: "Differs from the client version",
		copyVersion: "Copy version info",
		copied: "Copied",
	},
});

function Section({ title, children }: { title: string; children: ReactNode }) {
	return (
		<section className="space-y-3">
			<h2 className="text-xs font-semibold tracking-wide text-ink-500">{title}</h2>
			<div className="divide-y divide-[rgb(var(--hair)/var(--hair-a))] rounded-xl border hairline bg-ink-900/50">{children}</div>
		</section>
	);
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
	return (
		<div className="flex flex-wrap items-center gap-4 px-4 py-3.5">
			<div className="min-w-48 flex-1">
				<div className="text-sm text-ink-100">{label}</div>
				{hint && <div className="mt-0.5 text-xs text-ink-500">{hint}</div>}
			</div>
			{children}
		</div>
	);
}

const W = defineMessages({
	zh: {
		title: "独立工作树",
		mode: "新对话使用独立工作树",
		modeHint: "每个对话在自己的 git 工作树里改代码，合并前不会动项目文件夹，同一项目可以放心开多个对话。只对 git 仓库生效，其他文件夹照常直接修改。关闭后新对话与以前完全一样；已有对话不受影响。",
		off: "关闭",
		ask: "每次询问",
		on: "总是开启",
		default: "询问时默认开启",
		strategy: "默认合并方式",
		squash: "压缩为一个提交",
		merge: "保留历史（merge 提交）",
		apply: "只应用改动，不提交",
		autoPull: "新建会话前自动拉取最新代码",
		autoPullHint: "创建独立 worktree 前，先对当前分支执行 fetch + 快进拉取，使新会话基于最新提交。有本地未提交改动、无上游分支或网络失败时会跳过。",
		projects: "按项目覆盖",
		projectsHint: "为单个项目指定开或关，优先于上面的设置。",
		inherit: "跟随全局",
		projOff: "关闭",
		projOn: "开启",
	},
	en: {
		title: "Own worktree",
		mode: "Give new chats their own worktree",
		modeHint: "Each chat edits code in its own git worktree and leaves the project folder alone until you merge, so several chats can work in one project. Only applies to git repositories; other folders are edited directly as before. Turning it off makes new chats behave exactly as they used to; existing chats are not affected.",
		off: "Off",
		ask: "Ask each time",
		on: "Always",
		default: "Switch starts on when asking",
		strategy: "Default merge style",
		squash: "Squash into one commit",
		merge: "Keep history (merge commit)",
		apply: "Apply changes, do not commit",
		autoPull: "Pull latest before creating a chat",
		autoPullHint: "Before creating the worktree, fetch and fast-forward the current branch so the new chat starts from the latest commit. Skipped when there are local edits, no upstream, or the network fails.",
		projects: "Per project",
		projectsHint: "Turn it on or off for one project, overriding the setting above.",
		inherit: "Follow global",
		projOff: "Off",
		projOn: "On",
	},
});

function WorktreeSection() {
	const t = useT(W);
	const host = useStore((s) => s.hostSettings);
	const all = useStore((s) => s.workspaces);
	const home = useStore((s) => s.assistant?.home ?? null);
	const projects = all.filter((w) => spaceOf(w.path, home) === "work");
	const mode = host?.worktreeMode ?? "ask";
	return (
		<Section title={t("title")}>
			<Row label={t("mode")} hint={t("modeHint")}>
				<Segmented
					value={mode}
					options={[
						{ value: "off", label: t("off") },
						{ value: "ask", label: t("ask") },
						{ value: "on", label: t("on") },
					]}
					onChange={(worktreeMode) => void updateHostSettings({ worktreeMode })}
				/>
			</Row>
			{mode === "ask" && (
				<Row label={t("default")}>
					<Toggle checked={host?.worktreeDefault ?? true} disabled={!host} onChange={(worktreeDefault) => void updateHostSettings({ worktreeDefault })} />
				</Row>
			)}
			{mode !== "off" && (
				<Row label={t("strategy")}>
					<Select className="max-w-80" value={host?.worktreeStrategy ?? "squash"} disabled={!host} onChange={(e) => void updateHostSettings({ worktreeStrategy: e.target.value as WorktreeStrategy })}>
						<option value="squash">{t("squash")}</option>
						<option value="merge">{t("merge")}</option>
						<option value="apply">{t("apply")}</option>
					</Select>
				</Row>
			)}
			{mode !== "off" && (
				<Row label={t("autoPull")} hint={t("autoPullHint")}>
					<Toggle checked={host?.worktreeAutoPull ?? false} disabled={!host} onChange={(worktreeAutoPull) => void updateHostSettings({ worktreeAutoPull })} />
				</Row>
			)}
			{projects.length > 0 && (
				<Row label={t("projects")} hint={t("projectsHint")}>
					<div className="flex w-full max-w-md flex-col gap-1.5">
						{projects.map((w) => (
							<div key={w.id} className="flex items-center gap-2">
								<span className="min-w-0 flex-1 basis-0 truncate text-sm text-ink-200" title={w.path}>
									{w.name}
								</span>
								<Select className="!w-36 shrink-0" value={w.worktree ?? "inherit"} onChange={(e) => void setWorkspaceWorktree(w.id, e.target.value as WorktreeOverride)}>
									<option value="inherit">{t("inherit")}</option>
									<option value="off">{t("projOff")}</option>
									<option value="on">{t("projOn")}</option>
								</Select>
							</div>
						))}
					</div>
				</Row>
			)}
		</Section>
	);
}

function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string; icon?: ReactNode }[]; onChange: (v: T) => void }) {
	return (
		<div className="flex rounded-lg border border-ink-700 bg-ink-950/60 p-0.5">
			{options.map((o) => (
				<button
					key={o.value}
					type="button"
					onClick={() => onChange(o.value)}
					className={clsx(
						"flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs transition-colors",
						value === o.value ? "bg-ink-800 text-ink-100 shadow-sm" : "text-ink-400 hover:text-ink-200",
					)}
				>
					{o.icon}
					{o.label}
				</button>
			))}
		</div>
	);
}

function Toggle({ checked, onChange, disabled }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
	return (
		<button
			type="button"
			role="switch"
			aria-checked={checked}
			disabled={disabled}
			onClick={() => onChange(!checked)}
			className={clsx("relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-40", checked ? "bg-ember-500" : "bg-ink-700")}
		>
			<span className={clsx("absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform", checked && "translate-x-5")} />
		</button>
	);
}

function UpdateRow() {
	const t = useT(M);
	const { phase, version, error } = useUpdater();
	const busy = phase === "checking" || phase === "installing";
	const status =
		phase === "checking" ? t("checking") : phase === "uptodate" ? t("upToDate") : version && phase !== "error" ? t("newVersion", { v: version }) : phase === "error" ? t("updateFailed", { e: error ?? "" }) : t(isAndroid() ? "updateHintAndroid" : "updateHint");
	return (
		<Row label={t("checkUpdate")} hint={status}>
			{phase === "available" ? (
				<Button variant="primary" onClick={showUpdate}>
					{t("viewUpdate")}
				</Button>
			) : (
				<Button variant="outline" disabled={busy} onClick={() => void checkForUpdate()}>
					{t("checkUpdate")}
				</Button>
			)}
		</Row>
	);
}

function WorkspaceRootRow() {
	const t = useT(M);
	const host = useStore((s) => s.hostSettings);
	const [picking, setPicking] = useState(false);
	const root = host?.workspaceRoot ?? "";
	return (
		<>
			<Row label={t("workspaceRoot")} hint={t("workspaceRootHint")}>
				<div className="flex min-w-0 flex-wrap items-center gap-2">
					<span className="max-w-72 min-w-0 truncate rounded-md bg-ink-950/60 px-2 py-1 font-mono text-xs text-ink-300" title={root}>
						{root || <span className="text-ink-500">{t("workspaceRootEmpty")}</span>}
					</span>
					<Button variant="outline" disabled={!host} onClick={() => setPicking(true)}>
						<FolderOpen className="size-4" /> {t("chooseRoot")}
					</Button>
					{root && (
						<Button variant="ghost" onClick={() => void updateHostSettings({ workspaceRoot: "" })}>
							{t("clearRoot")}
						</Button>
					)}
				</div>
			</Row>
			{picking && (
				<FolderPicker
					onClose={() => setPicking(false)}
					onPick={(path) => {
						setPicking(false);
						void updateHostSettings({ workspaceRoot: path });
					}}
				/>
			)}
		</>
	);
}

function GoalTurnsRow() {
	const t = useT(M);
	const host = useStore((s) => s.hostSettings);
	const [text, setText] = useState<string | null>(null);
	const commit = () => {
		const n = Math.round(Number(text));
		setText(null);
		if (Number.isFinite(n) && n >= 1 && n !== host?.goalTurns) void updateHostSettings({ goalTurns: Math.min(1000, n) });
	};
	return (
		<Row label={t("goalTurns")} hint={t("goalTurnsHint")}>
			<input
				type="number"
				min={1}
				max={1000}
				disabled={!host}
				value={text ?? String(host?.goalTurns ?? 30)}
				onChange={(e) => setText(e.target.value)}
				onBlur={commit}
				onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
				aria-label={t("goalTurns")}
				className="w-24 rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1.5 font-mono text-sm text-ink-100 outline-none focus:border-ember-500"
			/>
		</Row>
	);
}

function DefaultPermissionRow() {
	const t = useT(M);
	const host = useStore((s) => s.hostSettings);
	return (
		<Row label={t("defaultPermission")} hint={t("defaultPermissionHint")}>
			<Select
				className="max-w-80"
				value={host?.defaultPermission ?? "default"}
				disabled={!host}
				onChange={(e) => void updateHostSettings({ defaultPermission: e.target.value as PermissionMode })}
			>
				{PERMISSION_MODES.map((m) => (
					<option key={m} value={m}>
						{t(`perm_${m}`)}
					</option>
				))}
			</Select>
		</Row>
	);
}

function RecycleDaysRow() {
	const t = useT(M);
	const host = useStore((s) => s.hostSettings);
	const saved = host?.recycleDays ?? 0;
	const [text, setText] = useState<string | null>(null);
	const commit = () => {
		if (text === null) return;
		const n = Math.max(0, Math.min(3650, Math.floor(Number(text) || 0)));
		setText(null);
		if (n !== saved) void updateHostSettings({ recycleDays: n });
	};
	return (
		<Row label={t("recycleDays")} hint={t("recycleDaysHint")}>
			<div className="flex items-center gap-2">
				<input
					type="number"
					min={0}
					max={3650}
					value={text ?? String(saved)}
					disabled={!host}
					onChange={(e) => setText(e.target.value)}
					onBlur={commit}
					onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
					className="w-20 rounded-md border border-ink-700 bg-transparent px-2 py-1 text-sm text-ink-200"
					aria-label={t("recycleDays")}
				/>
				<span className="text-xs text-ink-400">{t("days")}</span>
			</div>
		</Row>
	);
}

/**
 * When auto-compaction fires, as a share of the context window. The server turns the percentage into the headroom PI
 * compares against, because that number depends on the model's window; the slider is a percentage so the setting
 * means the same thing across models with wildly different windows.
 */
function CompactPercentRow() {
	const t = useT(M);
	const host = useStore((s) => s.hostSettings);
	const saved = host?.compactPercent ?? DEFAULT_COMPACT_PERCENT;
	// The slider follows the pointer locally and writes once it settles: dragging fires dozens of changes.
	const [shown, setShown] = useState<number | null>(null);
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const value = shown ?? saved;
	const on = host?.autoCompaction ?? false;
	const commit = (n: number) => {
		if (timer.current) clearTimeout(timer.current);
		timer.current = setTimeout(() => void updateHostSettings({ compactPercent: n }), 350);
	};
	// A threshold changed while auto-compaction is off still saves; it takes effect when the toggle comes back on.
	useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
	return (
		<Row label={t("compactPercent")} hint={on ? t("compactPercentHint") : t("compactPercentOff")}>
			<div className={clsx("flex items-center gap-3", !on && "opacity-50")}>
				<input
					type="range"
					min={MIN_COMPACT_PERCENT}
					max={MAX_COMPACT_PERCENT}
					step={5}
					value={value}
					disabled={!host}
					onChange={(e) => {
						const n = Number(e.target.value);
						setShown(n);
						commit(n);
					}}
					className="w-40 accent-ember-500"
					aria-label={t("compactPercent")}
				/>
				<span className="w-10 font-mono text-xs text-ink-300">{value}%</span>
				<button
					type="button"
					disabled={saved === DEFAULT_COMPACT_PERCENT && shown === null}
					onClick={() => {
						setShown(null);
						void updateHostSettings({ compactPercent: DEFAULT_COMPACT_PERCENT });
					}}
					className="text-xs text-ember-300 hover:underline disabled:opacity-40"
				>
					{t("reset")}
				</button>
			</div>
		</Row>
	);
}

/**
 * The thinking level new chats start at. Levels are per model, so the list is the union of what the available models
 * offer; a chat whose model lacks the configured level keeps that model's own default (decided on the server).
 */
function DefaultThinkingRow() {
	const t = useT(M);
	const host = useStore((s) => s.hostSettings);
	const models = useStore((s) => s.models);
	const levels = useMemo(() => THINKING_LEVELS.filter((l) => models.some((m) => m.thinkingLevels?.includes(l))), [models]);
	// Nothing to choose from until the model list arrives; the row would otherwise offer a level no model has.
	if (!levels.length && !host?.defaultThinking) return null;
	const options = levels.length ? levels : THINKING_LEVELS;
	return (
		<Row label={t("defaultThinking")} hint={t("defaultThinkingHint")}>
			<Select className="max-w-80" value={host?.defaultThinking ?? ""} disabled={!host} onChange={(e) => void updateHostSettings({ defaultThinking: e.target.value as ThinkingLevel })}>
				<option value="">{t("thinkingModelDefault")}</option>
				{options.map((l) => (
					<option key={l} value={l}>
						{t(`thinking_${l}`)}
					</option>
				))}
			</Select>
		</Row>
	);
}

function GeneralSettings() {
	const t = useT(M);
	const prefs = usePrefs();
	const [canUpdate, setCanUpdate] = useState(false);
	useEffect(() => {
		void updaterSupported().then(setCanUpdate);
	}, []);

	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<PageHeader title={t("title")} subtitle={t("subtitle")} />
			<div className="min-h-0 flex-1 overflow-y-auto">
				<div className="max-w-3xl space-y-8 p-4 md:p-8">
					<Section title={t("workspace")}>
						<WorkspaceRootRow />
						<GoalTurnsRow />
					</Section>

					{isDesktopShell() && (
						<Section title={t("window")}>
							<Row label={t("idleUpdate")} hint={t("idleUpdateHint")}>
								<Toggle checked={prefs.idleUpdate} onChange={(idleUpdate) => setPrefs({ idleUpdate })} />
							</Row>
							<Row label={t("closeToTray")} hint={t("closeToTrayHint")}>
								<Toggle checked={prefs.closeToTray} onChange={(closeToTray) => setPrefs({ closeToTray })} />
							</Row>
						</Section>
					)}

					{canUpdate && (
						<Section title={t("updates")}>
							<UpdateRow />
							<Row label={t("previewChannel")} hint={t("previewChannelHint")}>
								<Toggle checked={prefs.previewChannel} onChange={(previewChannel) => setPrefs({ previewChannel })} />
							</Row>
						</Section>
					)}


				</div>
			</div>
		</div>
	);
}



/** The five accent ramps of styles.css (600 → 200), shown as a stripe on each skin card. */
const SKIN_RAMP: Record<Skin, string[]> = {
	bamboo: ["#0d8a55", "#12a566", "#3fd68a", "#78e3ae", "#b8f5d4"],
	ember: ["#e0420f", "#ff5a1f", "#ff7a2f", "#ffa055", "#ffc061"],
	ocean: ["#1f6fe0", "#2f8cff", "#4fa0ff", "#7cb8ff", "#a9d0ff"],
	forest: ["#1f9457", "#2fb36b", "#45c47e", "#72d69c", "#a3e6be"],
	violet: ["#7444e0", "#8b5cf6", "#9d74f8", "#b89afa", "#d4c2fc"],
	rose: ["#d92a58", "#f43f6e", "#f65c86", "#f88aa7", "#fbb6c8"],
	slate: ["#52525b", "#71717a", "#8e8e96", "#a8a8b0", "#c4c4cb"],
};

/** A miniature window in the chosen theme (system: the two halves side by side). */
function ThemeThumb({ mode }: { mode: ThemeMode }) {
	const pane = (dark: boolean, className?: string) => (
		<span className={clsx("flex h-14 flex-1 flex-col justify-center gap-1 px-2", dark ? "bg-[#1b1b1d]" : "bg-white", className)}>
			<i className={clsx("h-1 w-3/5 rounded-full", dark ? "bg-[#55555c]" : "bg-[#c2c2c8]")} />
			<i className={clsx("h-1 w-2/5 rounded-full", dark ? "bg-[#3c3c41]" : "bg-[#dcdce0]")} />
			<i className="h-1 w-1/4 rounded-full bg-ember-500" />
		</span>
	);
	return <span className="flex overflow-hidden rounded-lg">{mode === "system" ? <>{pane(true)}{pane(false)}</> : pane(mode === "dark")}</span>;
}

/** Settings → Appearance: how the app looks. Nothing here changes what the agent does. */
function AppearanceSettings() {
	const t = useT(M);
	const prefs = usePrefs();
	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<PageHeader title={t("appearanceTitle")} subtitle={t("appearanceSubtitle")} />
			<div className="min-h-0 flex-1 overflow-y-auto">
				<div className="max-w-3xl space-y-8 p-4 md:p-8">
					<Section title={t("appearance")}>
						<Row label={t("language")}>
							<Segmented<Lang>
								value={prefs.lang}
								onChange={(lang) => setPrefs({ lang })}
								options={[
									{ value: "zh", label: "简体中文" },
									{ value: "en", label: "English" },
								]}
							/>
						</Row>
						<Row label={t("theme")}>
							<div className="grid w-full max-w-sm grid-cols-3 gap-2.5 sm:w-auto">
								{(["dark", "light", "system"] as const).map((m) => (
									<button
										key={m}
										type="button"
										onClick={(e) => switchLook({ theme: m }, e)}
										aria-pressed={prefs.theme === m}
										className={clsx("group rounded-xl p-1 text-xs transition-colors", prefs.theme === m ? "bg-ember-500/10 ring-2 ring-ember-500" : "ring-1 ring-ink-700 hover:ring-ink-500")}
									>
										<ThemeThumb mode={m} />
										<span className={clsx("flex items-center justify-center gap-1 py-1.5", prefs.theme === m ? "font-medium text-ink-100" : "text-ink-400")}>
											{m === "dark" ? <Moon className="size-3" /> : m === "light" ? <Sun className="size-3" /> : <Laptop className="size-3" />}
											{t(m)}
										</span>
									</button>
								))}
							</div>
						</Row>
						<Row label={t("skin")}>
							<div className="grid w-full max-w-2xl grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-7">
								{SKINS.map((k) => (
									<button
										key={k.id}
										type="button"
										onClick={(e) => switchLook({ skin: k.id as Skin }, e)}
										aria-pressed={prefs.skin === k.id}
										className={clsx("rounded-xl p-2 text-left text-xs transition-colors", prefs.skin === k.id ? "bg-ink-850 ring-2 ring-ember-500" : "ring-1 ring-ink-700 hover:ring-ink-500")}
									>
										<span className="flex items-center gap-1.5 font-medium text-ink-100">
											<span className="grid size-4 place-items-center rounded-full" style={{ background: k.swatch }}>
												{prefs.skin === k.id && <Check className="size-3 text-white" strokeWidth={3} />}
											</span>
											{t(k.id)}
										</span>
										<span className="mt-2 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
											{SKIN_RAMP[k.id].map((c) => (
												<i key={c} className="flex-1" style={{ background: c }} />
											))}
										</span>
									</button>
								))}
							</div>
						</Row>
						<Row label={t("contrast")} hint={t("contrastHint")}>
							<Segmented<Contrast>
								value={prefs.contrast}
								onChange={(contrast) => setPrefs({ contrast })}
								options={[
									{ value: "normal", label: t("contrastNormal") },
									{ value: "high", label: t("contrastHigh") },
								]}
							/>
						</Row>
						<Row label={t("motion")} hint={t("motionHint")}>
							<Toggle checked={prefs.motion} onChange={(motion) => setPrefs({ motion })} />
						</Row>
						<Row label={t("splash")} hint={t("splashHint")}>
							<Toggle checked={prefs.splash} onChange={(splash) => setPrefs({ splash })} />
						</Row>
						<Row label={t("chatWidth")} hint={t("chatWidthHint")}>
							<div className="flex items-center gap-3">
								<input
									type="range"
									min={640}
									max={1600}
									step={20}
									value={prefs.chatWidth ?? 880}
									onChange={(e) => setPrefs({ chatWidth: Number(e.target.value) })}
									className="w-40 accent-ember-500"
									aria-label={t("chatWidth")}
								/>
								<span className="w-14 font-mono text-xs text-ink-400">{prefs.chatWidth ? `${prefs.chatWidth}px` : t("chatWidthAuto")}</span>
								<button type="button" disabled={prefs.chatWidth === null} onClick={() => setPrefs({ chatWidth: null })} className="text-xs text-ember-300 hover:underline disabled:opacity-40">
									{t("chatWidthAuto")}
								</button>
							</div>
						</Row>
					</Section>
					<Section title={`${t("previewTitle")} · ${t("previewTag")}`}>
						<div className="space-y-3 p-4">
							<div className="ml-auto w-fit max-w-[80%] rounded-[18px] rounded-br-md bg-ink-800 px-3.5 py-2 text-sm text-ink-100">{t("previewMe")}</div>
							<div className="flex items-start gap-2.5 text-sm text-ink-200">
								<span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-ember-500">
									<span className="size-2 rounded-full bg-white/90" />
								</span>
								<span>{t("previewAi")}</span>
							</div>
							<div className="flex items-center gap-2 rounded-full border border-ink-700 bg-pop py-1.5 pr-1.5 pl-4 text-sm text-ink-500">
								<span className="min-w-0 flex-1 truncate">{t("previewInput")}</span>
								<span className="grid size-7 place-items-center rounded-full bg-ember-500 text-white">
									<ArrowUp className="size-4" strokeWidth={2.5} />
								</span>
							</div>
						</div>
					</Section>

				</div>
			</div>
		</div>
	);
}

/** Settings → Chat: how a conversation behaves — compaction, what Enter does, when to notify. */
function ChatSettings() {
	const t = useT(M);
	const prefs = usePrefs();
	const host = useStore((s) => s.hostSettings);
	const [notifyMsg, setNotifyMsg] = useState<string | null>(null);
	const toggleNotify = async (on: boolean) => {
		setNotifyMsg(null);
		if (!on) return setPrefs({ notifyOnDone: false });
		const perm = await requestNotifyPermission();
		if (perm === "granted") return setPrefs({ notifyOnDone: true });
		setPrefs({ notifyOnDone: false });
		setNotifyMsg(perm === "unsupported" ? t("notifyUnsupported") : t("notifyDenied"));
	};
	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<PageHeader title={t("chatTitle")} subtitle={t("chatSubtitle")} />
			<div className="min-h-0 flex-1 overflow-y-auto">
				<div className="max-w-3xl space-y-8 p-4 md:p-8">
					<Section title={t("session")}>
						<Row label={t("autoCompact")} hint={t("autoCompactHint")}>
							<Toggle checked={host?.autoCompaction ?? false} disabled={!host} onChange={(v) => void updateHostSettings({ autoCompaction: v })} />
						</Row>
						<CompactPercentRow />
						<RecycleDaysRow />
						<Row label={t("sendMode")} hint={t("sendModeHint")}>
							<Segmented<SendMode>
								value={prefs.sendMode}
								onChange={(sendMode) => setPrefs({ sendMode })}
								options={[
									{ value: "followUp", label: t("sendFollowUp") },
									{ value: "steer", label: t("sendSteer") },
								]}
							/>
						</Row>
						<Row label={t("enterToSend")} hint={t("enterToSendHint")}>
							<Toggle checked={prefs.enterToSend} onChange={(enterToSend) => setPrefs({ enterToSend })} />
						</Row>
						<DefaultPermissionRow />
						<DefaultThinkingRow />
					</Section>

					<WorktreeSection />

					<Section title={t("notifications")}>
						<Row label={t("notifyOnDone")} hint={notifyMsg ?? t("notifyOnDoneHint")}>
							<Toggle checked={prefs.notifyOnDone} onChange={(v) => void toggleNotify(v)} />
						</Row>
						{prefs.notifyOnDone && (
							<Row label={t("notifyBackgroundOnly")} hint={t("notifyBackgroundOnlyHint")}>
								<Toggle checked={prefs.notifyBackgroundOnly} onChange={(notifyBackgroundOnly) => setPrefs({ notifyBackgroundOnly })} />
							</Row>
						)}
					</Section>

				</div>
			</div>
		</div>
	);
}
/**
 * Tabs in groups, each separated by a rule: the basics, then everything that shapes the agent
 * (what it says, who it delegates to, what it can reach), then extensions, then network and privacy,
 * then statistics. Voice sits beside the gateways because it needs one to transcribe.
 * A tab owned by a switchable plugin only shows while that plugin runs.
 */
const TAB_GROUPS: { id: SettingsTab; icon: typeof Network; plugin?: string; local?: boolean }[][] = [
	[
		{ id: "general", icon: SlidersHorizontal },
		{ id: "appearance", icon: Palette },
		{ id: "chat", icon: MessagesSquare },
		{ id: "agents", icon: Bot },
		{ id: "gateways", icon: Network },
		{ id: "voice", icon: Mic, plugin: "voice" },
		{ id: "channels", icon: MessageCircle, plugin: "assistant" },
	],
	[
		{ id: "modes", icon: Layers, plugin: "modes" },
		{ id: "subagents", icon: Bot, plugin: "subagents" },
		{ id: "skills", icon: Sparkles },
		{ id: "mcp", icon: Cable },
		{ id: "connectors", icon: Plug },
		{ id: "ssh", icon: Terminal, plugin: "ssh" },
	],
	[
		{ id: "market", icon: Package },
		{ id: "plugins", icon: Blocks },
		{ id: "runtimes", icon: Boxes, local: true },
	],
	[
		{ id: "network", icon: Globe },
		{ id: "shares", icon: Share2 },
		{ id: "veil", icon: Shield, plugin: "veil" },
		{ id: "platforms", icon: Server },
	],
	[
		{ id: "usage", icon: BarChart3 },
		{ id: "logs", icon: Bug, plugin: "logs" },
		{ id: "about", icon: Info },
	],
];

export function SettingsView() {
	const t = useT(M);
	const tab = useStore((s) => s.settingsTab);
	const plugins = useStore((s) => s.plugins);
	// Runtimes install into this machine, so the tab exists only where the shell can do that (local mode).
	const localShell = isTauri() && loadMode() !== "remote";
	useEffect(() => {
		void initRuntimes();
	}, []);
	const GROUP_TITLES = ["groupBase", "groupCaps", "groupExt", "groupNet", "groupOther"] as const;
	const groups = TAB_GROUPS.map((g, gi) => ({ gi, items: g.filter((x) => (!x.plugin || pluginActive(plugins, x.plugin)) && (!x.local || localShell)) })).filter((g) => g.items.length > 0);
	const rail = useRef<HTMLElement>(null);
	useRailX(rail, tab);
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => e.key === "Escape" && !useStore.getState().uiQueue.length && setView("chat");
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, []);
	return (
		<div className="@container flex min-h-0 flex-1 flex-col overflow-hidden bg-ink-950">
			<div className="flex shrink-0 items-center gap-2 border-b hairline px-3 py-2 text-sm">
				<button type="button" onClick={() => setView("chat")} className="grid size-8 place-items-center rounded-lg text-ink-400 hover:bg-[rgb(var(--hair)/0.08)] hover:text-ink-100 max-md:size-10" aria-label={t("backToChat")} title={t("backToChat")}>
					<ChevronLeft className="size-4" />
				</button>
				<span className="text-ink-400">{t("settings")}</span>
				<span className="text-ink-600">/</span>
				<b className="font-semibold text-ink-100">{t(tab)}</b>
			</div>
			<div className="flex min-h-0 flex-1 flex-col @2xl:flex-row">
			<nav ref={rail} className="flex shrink-0 gap-1 overflow-x-auto border-b hairline p-2 rail-x-narrow @2xl:block @2xl:min-h-0 @2xl:w-60 @2xl:space-y-0 @2xl:overflow-x-hidden @2xl:overflow-y-auto @2xl:border-r @2xl:border-b-0 @2xl:p-3">
				{groups.map((group, i) => (
					<div key={group.items[0]?.id} className={clsx("flex shrink-0 gap-1 @2xl:block @2xl:space-y-0.5", i > 0 && "border-l hairline pl-1 @2xl:mt-3 @2xl:border-l-0 @2xl:pl-0")}>
						<div className="hidden px-2.5 pt-1 pb-1.5 text-xs font-semibold text-ink-500 @2xl:block">{t(GROUP_TITLES[group.gi] ?? "groupOther")}</div>
						{group.items.map(({ id, icon: Icon }) => (
							<button
								key={id}
								type="button"
								data-active={tab === id}
								onClick={() => openSettings(id)}
								className={clsx(
									"flex min-h-9 shrink-0 items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-sm whitespace-nowrap transition-colors max-md:min-h-11 @2xl:w-full",
									tab === id ? "bg-[rgb(var(--hair)/0.08)] text-ink-100" : "text-ink-300 hover:bg-[rgb(var(--hair)/0.05)] hover:text-ink-100",
								)}
							>
								<Icon className={clsx("size-4 shrink-0", tab === id ? "text-ink-100" : "text-ink-400")} />
								<span className="min-w-0 truncate">{t(id)}</span>
							</button>
						))}
					</div>
				))}
			</nav>
			<div className="@container flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
				{tab === "general" && <GeneralSettings />}
				{tab === "appearance" && <AppearanceSettings />}
				{tab === "chat" && <ChatSettings />}
				{tab === "agents" && <AgentsSettings />}
				{tab === "gateways" && <GatewaysView />}
				{tab === "mcp" && <McpView />}
				{tab === "connectors" && <ConnectorsView />}
				{tab === "skills" && <SkillsView />}
				{tab === "market" && <MarketView />}
				{tab === "voice" && <VoiceSettings />}
				{tab === "channels" && <ChannelsSettings />}
				{tab === "network" && <NetworkSettings />}
				{tab === "shares" && <SharesSettings />}
				{tab === "runtimes" && <RuntimesSettings />}
				{tab === "modes" && <ModesView />}
				{tab === "subagents" && <SubagentsView />}
				{tab === "veil" && <VeilView />}
				{tab === "platforms" && <PlatformsView />}
				{tab === "ssh" && <SshView />}
				{tab === "plugins" && <PluginsView />}
				{tab === "usage" && <UsageView />}
				{tab === "logs" && <LogsView />}
				{tab === "about" && <AboutView />}
			</div>
			</div>
		</div>
	);
}
