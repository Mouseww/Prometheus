import { copyToClipboard } from "../lib/clipboard.ts";
import clsx from "clsx";
import { Collapse } from "./ui.tsx";
import { confirmDialog } from "../lib/dialogs.ts";
import { Brain, Check, Eye, ChevronDown, ChevronRight, CircleAlert, Copy, GitBranch, LoaderCircle, Pencil, RotateCcw, Target, Trash2 } from "lucide-react";
import { type ReactNode, cloneElement, isValidElement, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { type AssistantMessage, type ChatMessage, type ImageContent, parseGoalDirective, type SavedAttachment, splitAttachmentNote, stripGoalStatus, type ToolCallContent, type ToolResultMessage, type UserMessage, withAttachmentNote } from "@bambao/protocol";
import { FileText } from "lucide-react";
import { DownloadButton } from "./FileDownloadButton.tsx";
import { formatSize } from "../lib/attachments.ts";
import { haptic } from "../lib/haptics.ts";
import { cacheRate, fmtClock, fmtPercent, fmtTokens } from "../lib/format.ts";
import { speedTracker } from "../lib/speed.ts";
import { defineMessages, useT } from "../lib/i18n.ts";
import { imagesOf } from "../lib/images.ts";
import { usePrefs } from "../lib/prefs.ts";
import { deleteMessage, editMessage, fetchToolResult, forkMessage, openFile, pluginActive, retryMessage, type ToolRun, toast, useStore } from "../lib/store.ts";
import { advanceFreshTracker, createFreshTracker } from "../lib/freshMessages.ts";
import { assistantTurnLive, ponderingGate, showsPondering, showsThinkingStatus, turnPresentation } from "../lib/turnLive.ts";
import { ImageStrip } from "./ImageStrip.tsx";
import { Markdown } from "./Markdown.tsx";
import { DelegationCard, delegationOf } from "./DelegationCard.tsx";
import { SubagentCard } from "./SubagentCard.tsx";

/** Turns rendered when a conversation opens, and how many more each step adds. Earlier ones load as the user scrolls up. */
const INITIAL_TURNS = 8;
/** Browsers without scroll anchoring (Safari) skip `content-visibility`, whose size estimates they cannot absorb. */
const ANCHORING = typeof CSS !== "undefined" && typeof CSS.supports === "function" && CSS.supports("overflow-anchor", "auto");
const MORE_TURNS = 10;

/** The element that actually scrolls the conversation (not just the parent: a wrapper sits in between). */
function scrollParent(el: HTMLElement | null): HTMLElement | null {
	for (let e = el?.parentElement ?? null; e; e = e.parentElement) {
		const y = getComputedStyle(e).overflowY;
		if (y === "auto" || y === "scroll") return e;
	}
	return null;
}

const M = defineMessages({
	zh: {
		thinkingLive: "思考中…",
		statIn: "输入 {n}",
		statPrompt: "上下文 {n}",
		statOut: "输出 {n}",
		statCache: "缓存命中 {r}",
		statTtft: "首字 {v}",
		statDone: "完成于 {v}",
		statTitle: "这一轮回答的用量（含工具调用产生的多次模型请求）；速度从第一个字出来开始计，只统计流式输出",
		thinking: "思考过程",
		stepsDone: "已完成 {n} 个步骤",
		toolsRan: "已运行 {n} 个命令",
		toolsRunning: "正在运行 {n} 个命令",
		toolsFailed: "，{n} 个失败",
		toolRead: "读取 {x}",
		toolWrite: "写入 {x}",
		toolEdit: "修改 {x}",
		toolSearch: "搜索 {x}",
		toolFind: "查找 {x}",
		toolFetch: "访问 {x}",
		toolRun: "运行 {x}",
		toolRunBare: "运行命令",
		cmdView: "查看 {x}",
		cmdSearch: "搜索 {x}",
		cmdList: "查看目录 {x}",
		cmdGit: "Git：{x}",
		cmdTypecheck: "检查类型",
		cmdTest: "运行测试",
		cmdBuild: "构建项目",
		cmdLint: "检查代码规范",
		cmdInstall: "安装依赖",
		cmdScriptEdit: "修改 {x}",
		cmdScript: "运行脚本处理文件",
		cmdDelete: "删除 {x}",
		cmdMove: "移动 {x}",
		cmdCopy: "复制 {x}",
		cmdMkdir: "创建目录 {x}",
		cmdFetch: "请求 {x}",
		toolTodo: "更新任务清单",
		toolOther: "使用 {x}",
		chars: "{n} 字",
		aborted: "— 已中断",
		compacted: "上下文已压缩",
		copy: "复制",
		copied: "已复制",
		retry: "重试",
		fork: "从此处 Fork 新会话",
		delete: "删除",
		edit: "编辑后重新发送",
		notSupported: "当前 Agent 不支持",
		cancel: "取消",
		resend: "重新发送",
		confirmDelete: "从上下文中删除这条消息？",
		cut: "输出已截断，共 {n} 字",
		loadFull: "加载完整输出",
		loadingFull: "加载中…",
		earlier: "加载更早的 {n} 轮对话",
		earlierMore: "加载更早的对话",
		goalTurn: "目标自动推进 · 第 {n}/{max} 轮",
	},
	en: {
		thinkingLive: "Thinking…",
		statIn: "in {n}",
		statPrompt: "context {n}",
		statOut: "out {n}",
		statCache: "cache hit {r}",
		statTtft: "first token {v}",
		statDone: "Done {v}",
		statTitle: "Usage of this answer (all model calls it made, tool rounds included). Speed is timed from the first token and only for streamed replies",
		thinking: "Thoughts",
		stepsDone: "{n} steps completed",
		toolsRan: "Ran {n} commands",
		toolsRunning: "Running {n} commands",
		toolsFailed: ", {n} failed",
		toolRead: "Read {x}",
		toolWrite: "Wrote {x}",
		toolEdit: "Edited {x}",
		toolSearch: "Searched {x}",
		toolFind: "Found {x}",
		toolFetch: "Fetched {x}",
		toolRun: "Ran {x}",
		toolRunBare: "Ran a command",
		cmdView: "Looked at {x}",
		cmdSearch: "Searched for {x}",
		cmdList: "Listed {x}",
		cmdGit: "Git: {x}",
		cmdTypecheck: "Checked types",
		cmdTest: "Ran the tests",
		cmdBuild: "Built the project",
		cmdLint: "Linted the code",
		cmdInstall: "Installed dependencies",
		cmdScriptEdit: "Edited {x}",
		cmdScript: "Ran a script on the files",
		cmdDelete: "Deleted {x}",
		cmdMove: "Moved {x}",
		cmdCopy: "Copied {x}",
		cmdMkdir: "Created folder {x}",
		cmdFetch: "Requested {x}",
		toolTodo: "Updated the task list",
		toolOther: "Used {x}",
		chars: "{n} chars",
		aborted: "— Stopped",
		compacted: "Context compacted",
		copy: "Copy",
		copied: "Copied",
		retry: "Retry",
		fork: "Fork a new chat from here",
		delete: "Delete",
		edit: "Edit and resend",
		notSupported: "Not supported by this agent",
		cancel: "Cancel",
		resend: "Resend",
		confirmDelete: "Remove this message from the context?",
		cut: "Output cut, {n} chars in all",
		loadFull: "Load full output",
		loadingFull: "Loading…",
		earlier: "Load {n} earlier turns",
		earlierMore: "Load earlier turns",
		goalTurn: "Working toward the goal · turn {n}/{max}",
	},
});

function rawUserText(m: UserMessage): string {
	return typeof m.content === "string" ? m.content : m.content.map((c) => (c.type === "text" ? c.text : "")).join("");
}

/** What the user typed and the files they attached; the note that tells the model where the files are is not shown as text. */
function userParts(m: UserMessage): { text: string; files: SavedAttachment[]; skill?: { name: string; raw: string } } {
	const { text, files } = splitAttachmentNote(rawUserText(m));
	// /skill:name expands to a <skill> block ahead of the user's words; show it as a chip instead of the whole SKILL.md.
	const hit = /^<skill name="([^"]*)"[^>]*>[\s\S]*?<\/skill>(?:\r?\n){0,2}/.exec(text);
	if (!hit) return { text, files };
	return { text: text.slice(hit[0].length), files, skill: { name: hit[1] ?? "", raw: hit[0] } };
}

/** A turn the host sent for /goal: the objective once, then a thin divider per continuation, never the instructions. */
function GoalMarker({ turn, maxTurns, objective, fresh }: { turn: number; maxTurns: number; objective: string; fresh: boolean }) {
	const t = useT(M);
	if (turn <= 1) {
		return (
			<div className={clsx("flex justify-end", fresh && "animate-rise")}>
				<div className="flex max-w-[85%] flex-col items-end gap-1.5">
					<div className="flex items-center gap-1.5 font-mono text-xs text-ember-300">
						<Target className="size-3.5" /> /goal
					</div>
					<div className="rounded-[18px] rounded-br-md bg-ink-800 px-4 py-2.5 text-base whitespace-pre-wrap text-ink-100">{objective}</div>
				</div>
			</div>
		);
	}
	return (
		<div className="flex items-center gap-3 text-xs text-ink-500" title={objective}>
			<span className="h-px flex-1 bg-ink-800" />
			<span className="flex items-center gap-1.5">
				<Target className="size-3 text-ember-400/70" /> {t("goalTurn", { n: turn, max: maxTurns })}
			</span>
			<span className="h-px flex-1 bg-ink-800" />
		</div>
	);
}

/** Attached documents as small cards. */
function FileChips({ files }: { files: { name: string; size: number; path?: string }[] }) {
	const viewer = useStore((s) => pluginActive(s.plugins, "workbench"));
	const cwd = useStore((s) => s.session?.cwd ?? "");
	if (!files.length) return null;
	return (
		<div className="flex flex-wrap justify-end gap-1.5">
			{files.map((f, i) => (
				<div key={i} className={`flex max-w-60 items-center gap-2 rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1.5 ${viewer && f.path ? "cursor-pointer hover:border-ink-600" : ""}`} title={f.name} onClick={viewer && f.path ? () => openFile(f.path!, cwd) : undefined}>
					<FileText className="size-4 shrink-0 text-ember-300" />
					<span className="min-w-0 truncate text-xs text-ink-200">{f.name}</span>
					<span className="shrink-0 font-mono text-xs text-ink-500">{formatSize(f.size)}</span>
					{f.path && <DownloadButton path={f.path} name={f.name} />}
				</div>
			))}
		</div>
	);
}

function userImages(m: UserMessage): ImageContent[] {
	return typeof m.content === "string" ? [] : m.content.filter((c): c is ImageContent => c.type === "image");
}

/** The bubble of a sent message: pictures above the words, either part optional. */
function UserBubble({ text, images, files = [], skill }: { text: string; images: ImageContent[]; files?: { name: string; size: number; path?: string }[]; skill?: string }) {
	return (
		<div className="flex max-w-[85%] flex-col items-end gap-2">
			{skill && <div className="rounded-lg border border-ink-700 bg-ink-900 px-2.5 py-1 font-mono text-xs text-ember-300">/skill:{skill}</div>}
			<ImageStrip images={images} align="end" />
			<FileChips files={files} />
			{text && <div className="rounded-[18px] rounded-br-md bg-ink-800 px-4 py-2.5 text-base whitespace-pre-wrap text-ink-100">{text}</div>}
		</div>
	);
}

/** Inline editor for a sent message; resending branches the chat from before it. */
function UserEditor({ index, initial, files, skillRaw = "", onClose }: { index: number; initial: string; files: SavedAttachment[]; skillRaw?: string; onClose: () => void }) {
	const t = useT(M);
	const [value, setValue] = useState(initial);
	const [busy, setBusy] = useState(false);
	const send = async () => {
		if (busy || (!value.trim() && !files.length)) return;
		setBusy(true);
		// The files stay attached: the note that points the model at them goes back after the edited words.
		const ok = await editMessage(index, withAttachmentNote(skillRaw + value, files));
		setBusy(false);
		if (ok) onClose();
	};
	return (
		<div className="flex w-full max-w-[85%] flex-col items-end gap-2">
			<textarea
				autoFocus
				value={value}
				rows={Math.min(10, Math.max(2, value.split("\n").length))}
				onChange={(e) => setValue(e.target.value)}
				onKeyDown={(e) => {
					if (e.key === "Escape") onClose();
					else if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
						e.preventDefault();
						void send();
					}
				}}
				className="w-full resize-none rounded-[18px] border border-ink-700 bg-ink-950 px-4 py-2.5 text-base text-ink-100 outline-none focus:border-ember-500 focus:ring-4 focus:ring-ember-500/15"
			/>
			<div className="flex gap-2 text-xs">
				<button type="button" onClick={onClose} className="rounded-md px-3 py-1.5 text-ink-400 hover:bg-ink-800 hover:text-ink-100">
					{t("cancel")}
				</button>
				<button type="button" disabled={busy || (!value.trim() && !files.length)} onClick={() => void send()} className="rounded-lg bg-ink-100 px-3 py-1.5 font-medium text-ink-950 hover:opacity-85 disabled:opacity-40">
					{t("resend")}
				</button>
			</div>
		</div>
	);
}

function resultText(value: unknown): string {
	if (value == null) return "";
	if (typeof value === "string") return value;
	const v = value as { content?: { type: string; text?: string }[]; preview?: string };
	if (Array.isArray(v.content)) return v.content.map((c) => c.text ?? `[${c.type}]`).join("\n");
	if (typeof v.preview === "string") return `${v.preview}\n…（已截断）`;
	return JSON.stringify(value, null, 2);
}

function argSummary(name: string, args: Record<string, unknown> | undefined): string {
	if (!args) return "";
	const key = ["command", "path", "file_path", "pattern", "query", "url"].find((k) => typeof args[k] === "string");
	const raw = key ? String(args[key]) : JSON.stringify(args);
	return raw.length > 90 ? `${raw.slice(0, 90)}…` : raw;
}

const trim = (v: string, n = 80) => {
	const one = v.replace(/\s+/g, " ").trim();
	return one.length > n ? `${one.slice(0, n)}…` : one;
};
/** Messages that draw nothing of their own (tool results, hook notes, shell echoes): they must not split one turn into several. */
const quiet = (role: string | undefined) => role === "toolResult" || role === "custom" || role === "bashExecution" || role === "branchSummary";
const baseName = (p: string) => p.split(/[\\/]/).filter(Boolean).pop() ?? p;

type Say = (k: "toolRun" | "cmdView" | "cmdSearch" | "cmdList" | "cmdGit" | "cmdTypecheck" | "cmdTest" | "cmdBuild" | "cmdLint" | "cmdInstall" | "cmdScriptEdit" | "cmdScript" | "cmdDelete" | "cmdMove" | "cmdCopy" | "cmdMkdir" | "cmdFetch", v: Record<string, string | number>) => string;

/** A shell command in words: what it does to which file, instead of the command line itself. Falls back to "Ran …". */
function describeCommand(t: Say, command: string): string {
	// Setup steps (`cd dir &&`, `export X=1;`) say nothing about the purpose; look at the real work.
	const steps = command.split(/\s*(?:&&|;|\n)\s*/).map((x) => x.trim()).filter(Boolean);
	const real = steps.filter((x) => !/^(cd|export|set|source|pushd|popd)\b/.test(x));
	const main = (real[0] ?? steps[0] ?? command).split(/\s*\|\s*/)[0] ?? command;
	const words = main.match(/"[^"]*"|'[^']*'|\S+/g)?.map((w) => w.replace(/^['"]|['"]$/g, "")) ?? [];
	const prog = (words[0] ?? "").replace(/^.*[\/]/, "").replace(/\.exe$/i, "");
	const rest = words.slice(1);
	const operands = rest.filter((w) => !w.startsWith("-"));
	const lastFile = [...operands].reverse().find((w) => /[\/.]/.test(w) && !/^\d+(,\d+)?p?$/.test(w));
	const file = lastFile ? baseName(lastFile) : "";
	if (["cat", "head", "tail", "less", "type", "bat"].includes(prog) && file) return t("cmdView", { x: file });
	if (prog === "sed" && file && rest.includes("-n")) return t("cmdView", { x: file });
	if (["grep", "rg", "ag", "findstr"].includes(prog)) {
		const pattern = operands[0];
		if (pattern) return t("cmdSearch", { x: trim(pattern, 40) });
	}
	if (["ls", "dir", "tree", "find", "fd"].includes(prog)) return t("cmdList", { x: file || trim(operands[0] ?? ".", 40) });
	if (prog === "git") {
		const sub = rest.find((w) => !w.startsWith("-")) ?? "";
		const named: Record<string, string> = { status: "status", diff: "diff", log: "log", show: "show", add: "add", commit: "commit", push: "push", pull: "pull", checkout: "checkout", switch: "switch", branch: "branch", stash: "stash", merge: "merge", rebase: "rebase", tag: "tag" };
		if (named[sub]) return t("cmdGit", { x: named[sub] });
	}
	const script = rest.join(" ");
	if (["pnpm", "npm", "yarn", "bun", "npx", "pnpx"].includes(prog)) {
		if (/\b(typecheck|tsc|type-check)\b/.test(script)) return t("cmdTypecheck", {});
		if (/\b(vitest|jest|test)\b/.test(script)) return t("cmdTest", {});
		if (/\b(build|bundle)\b/.test(script)) return t("cmdBuild", {});
		if (/\b(lint|eslint|biome|prettier)\b/.test(script)) return t("cmdLint", {});
		if (/\b(install|add|i)\b/.test(rest[0] ?? "")) return t("cmdInstall", {});
	}
	if (["tsc"].includes(prog)) return t("cmdTypecheck", {});
	if (["vitest", "jest", "pytest"].includes(prog)) return t("cmdTest", {});
	if (["rm", "del", "rmdir"].includes(prog) && file) return t("cmdDelete", { x: file });
	if (["mv", "move", "ren"].includes(prog) && file) return t("cmdMove", { x: file });
	if (["cp", "copy"].includes(prog) && file) return t("cmdCopy", { x: file });
	if (prog === "mkdir" && operands[0]) return t("cmdMkdir", { x: baseName(operands[0]) });
	if (["curl", "wget"].includes(prog)) {
		const url = operands.find((w) => /^https?:/.test(w));
		if (url) return t("cmdFetch", { x: trim(url, 50) });
	}
	if (["python", "python3", "py", "node", "perl", "ruby"].includes(prog)) {
		// An inline script (heredoc or -c) that names a file is an edit of that file.
		const named = /['"]([^'"\s]+\.[a-z]{1,5})['"]/i.exec(command);
		if (named?.[1]) return t("cmdScriptEdit", { x: baseName(named[1]) });
		if (/<<|\s-c\s|\s-e\s/.test(command)) return t("cmdScript", {});
	}
	return t("toolRun", { x: trim(main, 70) });
}

/** One readable line for a tool call: the model's own description when it gave one, else built from the tool and its arguments. */
function describeTool(t: (k: "toolRead" | "toolWrite" | "toolEdit" | "toolSearch" | "toolFind" | "toolFetch" | "toolRun" | "toolRunBare" | "toolTodo" | "toolOther" | "cmdView" | "cmdSearch" | "cmdList" | "cmdGit" | "cmdTypecheck" | "cmdTest" | "cmdBuild" | "cmdLint" | "cmdInstall" | "cmdScriptEdit" | "cmdScript" | "cmdDelete" | "cmdMove" | "cmdCopy" | "cmdMkdir" | "cmdFetch", v: Record<string, string | number>) => string, name: string, args: Record<string, unknown> | undefined): string {
	const str = (k: string) => (typeof args?.[k] === "string" ? (args[k] as string) : "");
	const own = str("description");
	if (own) return trim(own, 100);
	const path = str("path") || str("file_path");
	const n = name.toLowerCase();
	if (n === "read" && path) return t("toolRead", { x: baseName(path) });
	if (n === "write" && path) return t("toolWrite", { x: baseName(path) });
	if ((n === "edit" || n === "multiedit") && path) return t("toolEdit", { x: baseName(path) });
	if ((n === "grep" || n === "search") && (str("pattern") || str("query"))) return t("toolSearch", { x: trim(str("pattern") || str("query"), 50) });
	if ((n === "find" || n === "glob" || n === "ls") && (str("pattern") || path)) return t("toolFind", { x: trim(str("pattern") || path, 50) });
	if (n === "web_search" && str("query")) return t("toolSearch", { x: trim(str("query"), 50) });
	if ((n === "webfetch" || n === "web_fetch" || n === "fetch") && str("url")) return t("toolFetch", { x: trim(str("url"), 60) });
	if ((n === "bash" || n === "shell") && str("command")) return describeCommand(t, str("command"));
	if (n === "bash" || n === "shell") return t("toolRunBare", {});
	if (n === "todo_write" || n === "todowrite" || n === "update_plan") return t("toolTodo", {});
	// Never show raw arguments here; they open underneath the row.
	const mcp = /^mcp__(.+?)__(.+)$/.exec(name);
	return t("toolOther", { x: (mcp ? `${mcp[1]} · ${mcp[2]}` : name).replace(/[_-]+/g, " ") });
}

/** Between the thoughts a merged block holds: a blank line, so each reads as its own paragraph. */
const THOUGHT_BREAK = "\n\n";

function ThinkingBlock({ text, live }: { text: string; live: boolean }) {
	const t = useT(M);
	const detailed = usePrefs((p) => p.showThinking);
	const [open, setOpen] = useState(detailed);
	// Flipping the view mode applies to blocks already on screen too.
	useEffect(() => setOpen(detailed), [detailed]);
	return (
		<div className="rounded-xl bg-ink-850">
			<button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 px-3 py-2 text-xs text-ink-400 hover:text-ink-200">
				<Brain className={clsx("size-3.5", live && "animate-pulse text-ember-300")} />
				<span>{live ? t("thinkingLive") : t("thinking")}</span>
				<span className="font-mono text-ink-600">{t("chars", { n: text.length })}</span>
				<ChevronRight className={clsx("ml-auto size-3.5 transition-transform duration-200", open && "rotate-90")} />
			</button>
			<Collapse open={open}>
				<div className="border-t hairline px-3.5 py-3 text-sm leading-relaxed whitespace-pre-wrap text-ink-400 italic">{text}</div>
			</Collapse>
		</div>
	);
}

/**
 * The "thinking" line between tool rounds. It shows only once it has been wanted for a moment and stays a moment after it
 * is not (the state flips within milliseconds there, and the line popping in and out made the page jump), but never
 * next to another "thinking": while the reply shows its own (`covered`) or the turn is over, it is gone at once.
 */
function PonderingGate({ show, live, covered }: { show: boolean; live: boolean; covered: boolean }) {
	const [shown, setShown] = useState(false);
	const next = ponderingGate(show, live, covered);
	useEffect(() => {
		const id = setTimeout(() => setShown(next.show), next.delay);
		return () => clearTimeout(id);
	}, [next.show, next.delay]);
	// Decided in this render, not after the timer: waiting even one frame put two lines on screen.
	const now = next.delay === 0;
	const visible = shown && !now;
	// Always mounted and out of the flow: hiding only fades the text, and whatever arrives next is laid out over this row
	// instead of the row being added and removed (which moved the page up and down).
	return (
		<div className="relative h-0" aria-hidden={!visible}>
			<div className={clsx("absolute top-0 left-0", !now && "transition-opacity duration-200", visible ? "opacity-100" : "pointer-events-none opacity-0")}>
				<Pondering />
			</div>
		</div>
	);
}

/** Shown from the moment a prompt is sent until the first token arrives, so the UI never looks idle. */
function Pondering() {
	const t = useT(M);
	return (
		<div role="status" className="flex items-center gap-2 text-sm">
			<LoaderCircle className="size-3.5 animate-spin text-ember-400" />
			<span className="thinking-shimmer">{t("thinkingLive")}</span>
		</div>
	);
}

function ToolCard({ call, run, result }: { call: ToolCallContent; run?: ToolRun; result?: ToolResultMessage }) {
	const [open, setOpen] = useState(false);
	const status = run?.status ?? (result ? (result.isError ? "error" : "done") : "running");
	const t = useT(M);
	const [full, setFull] = useState<string | null>(null);
	const [loadingFull, setLoadingFull] = useState(false);
	const cut = result?.truncatedChars && full === null ? result.truncatedChars : 0;
	const output = full ?? (result ? resultText(result) : resultText(run?.result ?? run?.partial));
	const [loadedPictures, setLoadedPictures] = useState<ImageContent[] | null>(null);
	const shown = result ? imagesOf(result) : imagesOf(run?.result ?? run?.partial);
	const pictures = loadedPictures ?? shown;
	const pendingPictures = !loadedPictures && shown.some((p) => p.omittedChars);
	// Large pictures stay out of the conversation until the card is opened: then they are fetched once.
	useEffect(() => {
		if (!open || !pendingPictures) return;
		let alive = true;
		void fetchToolResult(call.id).then((content) => {
			if (alive && content) setLoadedPictures(imagesOf(content));
		});
		return () => {
			alive = false;
		};
	}, [open, pendingPictures, call.id]);
	const viewer = useStore((s) => pluginActive(s.plugins, "workbench"));
	const cwd = useStore((s) => s.session?.cwd ?? "");
	const filePath = ["read", "write", "edit"].includes(call.name) && typeof call.arguments?.path === "string" ? call.arguments.path : undefined;
	return (
		// A row of the tool list: status and a readable description; the raw call opens underneath on demand.
		<div className={clsx("min-w-0", status === "running" && "tool-running overflow-hidden")}>
			<button type="button" onClick={() => setOpen(!open)} title={`${call.name || run?.toolName}  ${argSummary(call.name, call.arguments)}`} className="group/step flex w-full min-w-0 items-center gap-2.5 px-3.5 py-2 text-left transition-colors hover:bg-ink-900/60">
				<span className={clsx("grid size-4 shrink-0 place-items-center", status === "running" ? "text-ember-400" : status === "error" ? "text-rose-400" : "text-ink-500")}>
					{status === "running" ? <LoaderCircle className="size-3.5 animate-spin" /> : status === "error" ? <CircleAlert className="icon-pop size-3.5" /> : <Check className="icon-pop size-3.5" />}
				</span>
				<span className={clsx("min-w-0 flex-1 truncate text-sm", status === "error" ? "text-rose-400" : status === "running" ? "thinking-shimmer" : "text-ink-400")}>{describeTool(t, call.name || run?.toolName || "", call.arguments)}</span>
				{filePath && status === "done" && <DownloadButton path={filePath} />}
				{viewer && filePath && (
					<span
						role="button"
						tabIndex={0}
						onClick={(e) => {
							e.stopPropagation();
							openFile(filePath, cwd);
						}}
						onKeyDown={(e) => e.key === "Enter" && (e.stopPropagation(), openFile(filePath, cwd))}
						className="grid size-5 shrink-0 place-items-center rounded text-ink-500 hover:bg-ink-800 hover:text-ink-100"
						title="View"
					>
						<Eye className="size-3.5" />
					</span>
				)}
				{run?.durationMs !== undefined && <span className="shrink-0 font-mono text-xs text-ink-600">{(run.durationMs / 1000).toFixed(1)}s</span>}
				<ChevronRight className={clsx("size-3.5 shrink-0 text-ink-500 transition-transform", open && "rotate-90")} />
			</button>
			<Collapse open={open}>
				<div className="space-y-2 px-3.5 pt-1 pb-3">
					<pre className="max-h-[35dvh] overflow-auto rounded-lg bg-ink-950 p-2.5 font-mono text-xs text-ink-300 md:max-h-48">{JSON.stringify(call.arguments, null, 2)}</pre>
					{output && <pre className="max-h-[45dvh] overflow-auto rounded-lg bg-ink-950 p-2.5 font-mono text-xs break-words whitespace-pre-wrap text-ink-300 md:max-h-80">{output}</pre>}
					{cut > 0 && (
						<div className="flex items-center gap-2 text-xs text-ink-500">
							<span>{t("cut", { n: cut })}</span>
							<button
								type="button"
								disabled={loadingFull}
								onClick={async () => {
									setLoadingFull(true);
									const content = await fetchToolResult(call.id);
									setLoadingFull(false);
									if (content) setFull(content.flatMap((c) => (c.type === "text" ? [c.text] : [])).join(String.fromCharCode(10)));
								}}
								className="rounded px-2 py-0.5 text-ember-300 hover:bg-ink-800 disabled:opacity-50"
							>
								{t(loadingFull ? "loadingFull" : "loadFull")}
							</button>
						</div>
					)}
					<ImageStrip images={pictures} />
				</div>
			</Collapse>
		</div>
	);
}

/** A run of tool calls as one bordered list under a one-line summary, like a checklist of what the agent did. */
function ToolGroup({ rows, calls, tools, results, live = false, followed = false, history = false, headless = false }: { rows: React.ReactNode[]; calls: ToolCallContent[]; tools: Record<string, ToolRun>; results: Map<string, ToolResultMessage>; live?: boolean; followed?: boolean; history?: boolean; headless?: boolean }) {
	const t = useT(M);
	const detailed = usePrefs((p) => p.showThinking);
	// The detailed view keeps the list open while the agent is still working and folds it once it moves on; the calm view keeps it folded throughout.
	// A finished turn's steps (`history`) follow the view alone: open in the detailed one, folded in the calm one.
	const [open, setOpen] = useState(detailed && (history || !followed));
	useEffect(() => {
		if (history) setOpen(detailed);
		else if (followed || !detailed) setOpen(false);
	}, [followed, detailed, history]);
	const states = calls.map((c) => tools[c.id]?.status ?? (results.get(c.id) ? (results.get(c.id)?.isError ? "error" : "done") : "running"));
	const running = states.includes("running");
	const failed = states.filter((x) => x === "error").length;
	// What the agent is doing right now: the latest call still running, shown even while the list is folded.
	const runningAt = states.lastIndexOf("running");
	const current = runningAt >= 0 ? calls[runningAt] : undefined;
	// The group is the live tail of the turn until something follows it or the turn ends. While no command runs in that stretch the model is working out its next move.
	const active = live && !followed;
	const waiting = active && !running;
	// Seconds from the step starting to it finishing, waits between commands included. Watched live: from first sight to the moment something follows. History: from the first command's start to the last result.
	const mountedAt = useRef(Date.now());
	const endedAt = useRef<number | null>(null);
	const wasActive = useRef(false);
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		if (active) {
			wasActive.current = true;
			endedAt.current = null;
			const timer = setInterval(() => setNow(Date.now()), 200);
			return () => clearInterval(timer);
		}
		if (wasActive.current && endedAt.current === null) {
			endedAt.current = Date.now();
			setNow(endedAt.current);
		}
	}, [active]);
	const stamps = calls.flatMap((c) => {
		const r = results.get(c.id);
		return r ? [r.timestamp - (tools[c.id]?.durationMs ?? 0), r.timestamp] : [];
	});
	const histStart = stamps.length > 0 ? Math.min(...stamps) : null;
	const histEnd = stamps.length > 0 ? Math.max(...stamps) : null;
	const watched = wasActive.current || active;
	const from = watched ? (histStart !== null ? Math.min(histStart, mountedAt.current) : mountedAt.current) : histStart;
	const to = watched ? (active ? now : (endedAt.current ?? histEnd)) : histEnd;
	const seconds = from !== null && to !== null && to >= from ? to - from : null;
	const list = <div className="divide-y divide-ink-800/80 overflow-hidden rounded-xl border hairline">{rows}</div>;
	// A folded step that is only one list of commands: the "steps completed" row above already says it, so the list stands alone.
	if (headless) return list;
	return (
		<div className="min-w-0">
			<button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="mb-1.5 flex max-w-full items-center gap-1.5 py-0.5 text-left text-sm text-ink-400 transition-colors hover:text-ink-100">
				{(running || waiting) && <LoaderCircle className="size-3.5 shrink-0 animate-spin text-ember-400" />}
				<span className={clsx("min-w-0 truncate", (running || waiting) && "thinking-shimmer")}>{waiting ? t("thinkingLive") : running ? (current && !open ? describeTool(t, current.name || tools[current.id]?.toolName || "", current.arguments) : t("toolsRunning", { n: calls.length })) : t("toolsRan", { n: calls.length })}{failed > 0 && t("toolsFailed", { n: failed })}{seconds !== null && <span className="ml-1.5 font-mono text-xs text-ink-600">{(seconds / 1000).toFixed(1)}s</span>}</span>
				<ChevronDown className={clsx("size-3.5 shrink-0 transition-transform", !open && "-rotate-90")} />
			</button>
			<Collapse open={open}>{list}</Collapse>
		</div>
	);
}

/** The trailing tool calls are all finished and nothing has been written below them: the model is working out its next move. */
function waitingForModel(content: AssistantMessage["content"], live: boolean, tools: Record<string, ToolRun>, results: Map<string, ToolResultMessage>): boolean {
	if (!live) return false;
	const last = [...content].reverse().find(Boolean);
	if (last?.type !== "toolCall") return false;
	for (let i = content.length - 1; i >= 0; i--) {
		const b = content[i];
		if (!b) continue;
		if (b.type !== "toolCall") break;
		const status = tools[b.id]?.status ?? (results.get(b.id) ? "done" : "running");
		if (status === "running") return false;
	}
	return true;
}

type BlockMode = "all" | "steps" | "final";

function AssistantBlock({
	message,
	live,
	tools,
	results,
	mode = "all",
	finalAt = -1,
}: {
	message: AssistantMessage;
	live: boolean;
	tools: Record<string, ToolRun>;
	results: Map<string, ToolResultMessage>;
	mode?: BlockMode;
	finalAt?: number;
}) {
	const t = useT(M);
	const detailed = usePrefs((p) => p.showThinking);
	const last = message.content.length - 1;
	// Consecutive plain tool calls form one list; thinking, text, subagents and delegations break it.
	const renderBlocks = () => {
		const out: React.ReactNode[] = [];
		let run: { call: ToolCallContent; key: string | number }[] = [];
		// Thinking of the current stretch (up to the next text the agent writes): merged into one block, ahead of that stretch's tool list.
		let held: { key: number; text: string; live: boolean }[] = [];
		const flush = () => {
			if (held.length > 0) {
				const first = held[0];
				out.push(<ThinkingBlock key={first?.key} text={held.map((h) => h.text.trim()).join(THOUGHT_BREAK)} live={held.some((h) => h.live)} />);
				held = [];
			}
			if (run.length === 0) return;
			const rows = run;
			run = [];
			out.push(<ToolGroup key={`g${rows[0]?.key}`} rows={rows.map((r) => <ToolCard key={r.key} call={r.call} run={tools[r.call.id]} result={results.get(r.call.id)} />)} calls={rows.map((r) => r.call)} tools={tools} results={results} live={live} history={mode === "steps"} />);
		};
		message.content.forEach((block, i) => {
			if (!block) return;
			if (mode === "steps" && i === finalAt) return;
			if (mode === "final" && i !== finalAt) return;
			if (block.type === "toolCall") {
				const card = <ToolCard key={block.id || i} call={block} run={tools[block.id]} result={results.get(block.id)} />;
				if (block.name === "subagent") {
					flush();
					out.push(<SubagentCard key={block.id || i} callId={block.id} fallback={card} />);
					return;
				}
				const delegation = block.name === "assistant_delegate" ? delegationOf(results.get(block.id)) : undefined;
				if (delegation) {
					flush();
					out.push(<DelegationCard key={block.id || i} card={delegation} fallback={card} />);
					return;
				}
				run.push({ call: block, key: block.id || i });
				return;
			}
			// Empty thinking or text renders nothing, so it must not split a run of tool calls either.
			if (block.type === "thinking" ? !block.thinking.trim() : !stripGoalStatus(block.text).trim()) return;
			if (block.type === "thinking") {
				// The calm view leaves thinking out. The detailed one gathers it: thinking 1, command, thinking 2, command reads as
				// one thinking block holding both, then one list of both commands; text written in between still starts a new stretch.
				if (detailed) held.push({ key: i, text: block.thinking, live: live && i === last });
				return;
			}
			flush();
			out.push(
				<div key={i} className={clsx(live && i === last && "caret")}>
					<Markdown text={stripGoalStatus(block.text)} live={live && i === last} />
				</div>,
			);
		});
		flush();
		if (mode === "steps" && out.length === 1 && isValidElement(out[0]) && out[0].type === ToolGroup) return [cloneElement(out[0] as React.ReactElement<{ headless?: boolean }>, { headless: true })];
		// A list of tool calls folds as soon as anything follows it (the agent has moved on to say or do something else).
		return out.map((node, i) => (isValidElement(node) && node.type === ToolGroup && i < out.length - 1 ? cloneElement(node as React.ReactElement<{ followed?: boolean }>, { followed: true }) : node));
	};
	const nodes = renderBlocks();
	// A live list of commands at the tail already says "thinking" on its own summary row; a second line under it would repeat it.
	const tail = nodes[nodes.length - 1];
	const groupSaysThinking = live && isValidElement(tail) && tail.type === ToolGroup;
	return (
		<div className="space-y-3">
			{nodes}
			{/* Also while the model thinks out of sight (the calm view hides thinking), so the reply never sits there unchanged. */}
			{showsPondering(message.content, live, detailed) && !groupSaysThinking && <Pondering />}
			{mode !== "steps" && message.stopReason === "error" && message.errorMessage && (
				<div className="rounded-lg border border-rose-400/25 bg-rose-400/8 px-3 py-2 min-w-0 text-sm break-words whitespace-pre-wrap text-rose-400 [overflow-wrap:anywhere]">{message.errorMessage}</div>
			)}
			{mode !== "steps" && message.stopReason === "aborted" && <div className="text-xs text-ink-500">{t("aborted")}</div>}
		</div>
	);
}

function assistantText(m: AssistantMessage): string {
	return m.content
		.map((c) => (c?.type === "text" ? stripGoalStatus(c.text) : ""))
		.filter(Boolean)
		.join("\n\n");
}

async function copyText(text: string, done: string): Promise<void> {
	try {
		await copyToClipboard(text);
		toast(done);
	} catch (err) {
		toast(err instanceof Error ? err.message : String(err), "error");
	}
}

async function removeAll(indices: number[]): Promise<void> {
	// Last to first so earlier indices stay valid after each reset.
	for (const i of [...indices].reverse()) await deleteMessage(i);
}

/** Tokens, cache hit rate and speed of one answer (all its model calls), small and quiet under it. */
function TurnStats({ group, sessionId }: { group: { message: AssistantMessage; index: number }[]; sessionId: string }) {
	const t = useT(M);
	let input = 0;
	let output = 0;
	let reasoning = 0;
	let cacheRead = 0;
	let cacheWrite = 0;
	let tokens = 0;
	let ms = 0;
	let ttft: number | null = null;
	for (const { message } of group) {
		const u = message.usage;
		if (!u) continue;
		input += u.input ?? 0;
		output += u.output ?? 0;
		reasoning += u.reasoning ?? 0;
		cacheRead += u.cacheRead ?? 0;
		cacheWrite += u.cacheWrite ?? 0;
		const sp = speedTracker.of(sessionId, message.timestamp);
		if (sp) {
			// `outputTokens` already includes reasoning, so it is the same base the rate was measured on.
			tokens += sp.outputTokens;
			ms += (sp.outputTokens / sp.tps) * 1000;
			ttft ??= sp.ttftMs;
		}
	}
	if (input + output + reasoning + cacheRead + cacheWrite === 0) return null;
	const hit = cacheRate({ input, cacheRead, cacheWrite });
	const finishedAt = group[group.length - 1]?.message.timestamp;
	const parts = [
		...(finishedAt ? [t("statDone", { v: fmtClock(finishedAt) })] : []),
		// `input` alone is newly billed prompt tokens; the cached prefix is billed separately and shows up as the hit
		// rate. Merging the two under one "input" label made a long conversation look like it burned that many fresh
		// tokens, which is why the numbers read as far too high.
		t("statIn", { n: fmtTokens(input) }),
		...(cacheRead + cacheWrite > 0 ? [t("statPrompt", { n: fmtTokens(input + cacheRead + cacheWrite) })] : []),
		t("statOut", { n: fmtTokens(output + reasoning) }),
		...(hit != null && cacheRead + cacheWrite > 0 ? [t("statCache", { r: fmtPercent(hit) })] : []),
		...(ms > 0 ? [`${(tokens / (ms / 1000)).toFixed(tokens / (ms / 1000) >= 100 ? 0 : 1)} t/s`] : []),
		...(ttft != null ? [t("statTtft", { v: ttft < 1000 ? `${Math.round(ttft)} ms` : `${(ttft / 1000).toFixed(1)} s` })] : []),
	];
	return (
		<div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-xs text-ink-500" title={t("statTitle")}>
			{/* Only the finish time stays visible; the numbers appear while the pointer is over this reply (always on touch screens). */}
			{parts.map((p, i) => (
				<span key={p} className={clsx(finishedAt && i > 0 && "hidden group-hover/msg:inline nohover:inline")}>
					{p}
				</span>
			))}
		</div>
	);
}

function Actions({ index, indices, text, canRetry, align, onEdit }: { index: number; indices?: number[]; text: string; canRetry: boolean; align: "start" | "end"; onEdit?: () => void }) {
	const t = useT(M);
	const [copied, setCopied] = useState(false);
	// What the chat's agent can do; a field an older server does not send counts as supported.
	const caps = useStore((s) => s.session?.capabilities);
	const canRewind = canRetry && caps?.rewind !== false;
	const canFork = canRetry && caps?.fork !== false;
	const canDelete = canRetry && caps?.deleteMessage !== false;
	// A disabled button gets no pointer events, so the reason goes on a wrapper that does.
	const reason = (supported: boolean | undefined, node: ReactNode) => (supported === false ? <span title={t("notSupported")}>{node}</span> : node);
	const btn = "rounded-md p-1.5 text-ink-500 transition-[background-color,color,transform] duration-150 hover:bg-ink-800 hover:text-ink-100 active:scale-90 disabled:pointer-events-none disabled:opacity-30";
	return (
		<div className={clsx("mt-1 flex gap-0.5 opacity-0 transition-opacity group-hover/msg:opacity-100 focus-within:opacity-100 nohover:opacity-100", align === "end" && "justify-end")}>
			<button
				type="button"
				className={btn}
				title={t("copy")}
				disabled={!text}
				onClick={() => {
					haptic("confirm");
					void copyText(text, t("copied"));
					setCopied(true);
					setTimeout(() => setCopied(false), 1500);
				}}
			>
				{copied ? <Check className="icon-pop size-3.5 text-moss-400" /> : <Copy className="size-3.5" />}
			</button>
			{onEdit &&
				reason(
					caps?.rewind,
					<button type="button" className={btn} title={t("edit")} disabled={!canRewind} onClick={onEdit}>
						<Pencil className="size-3.5" />
					</button>,
				)}
			{reason(
				caps?.rewind,
				<button type="button" className={btn} title={t("retry")} disabled={!canRewind} onClick={() => void retryMessage(index)}>
					<RotateCcw className="size-3.5" />
				</button>,
			)}
			{reason(
				caps?.fork,
				<button type="button" className={btn} title={t("fork")} disabled={!canFork} onClick={() => void forkMessage(index)}>
					<GitBranch className="size-3.5" />
				</button>,
			)}
			{reason(
				caps?.deleteMessage,
				<button
					type="button"
					className={clsx(btn, "hover:text-rose-400")}
					title={t("delete")}
					disabled={!canDelete}
					onClick={() => void confirmDialog(t("confirmDelete")).then((ok) => { if (ok) void removeAll(indices ?? [index]); })}
				>
					<Trash2 className="size-3.5" />
				</button>,
			)}
		</div>
	);
}

/** A finished turn: intermediate steps fold away, only the closing answer stays visible. */
function TurnBody({
	group,
	live,
	awaitingNext,
	lastIndex,
	tools,
	results,
}: {
	group: { message: AssistantMessage; index: number }[];
	live: boolean;
	awaitingNext: boolean;
	lastIndex: number;
	tools: Record<string, ToolRun>;
	results: Map<string, ToolResultMessage>;
}) {
	const t = useT(M);
	const detailed = usePrefs((p) => p.showThinking);
	const [open, setOpen] = useState(detailed);
	useEffect(() => setOpen(detailed), [detailed]);
	const view = turnPresentation(group.map((g) => g.message), live, detailed);
	const { fold, finalMessage, finalAt, steps } = view;
	const render = (mode: BlockMode) =>
		// In "final" mode only the message that holds the answer is shown; the others would be empty boxes that each add a flex gap.
		(mode === "final" ? group.slice(finalMessage, finalMessage + 1) : group).map((g, gi) => {
			const groupIndex = mode === "final" ? finalMessage : gi;
			return (
				<AssistantBlock
					key={`${mode}${g.index}`}
					message={g.message}
					live={live && g.index === lastIndex}
					tools={tools}
					results={results}
					mode={mode}
					finalAt={groupIndex === finalMessage ? finalAt : -1}
				/>
			);
		});
	if (!fold) {
		// One message per model round would split the tool calls into separate lists; show the turn as one flow.
		const flow = { ...group[group.length - 1]!.message, content: group.flatMap((g) => g.message.content) };
		return (
			<div className="flex flex-col gap-3">
				<AssistantBlock message={flow} live={live} tools={tools} results={results} />
				<PonderingGate show={live && awaitingNext} live={live} covered={showsThinkingStatus(flow.content, live) || waitingForModel(flow.content, live, tools, results)} />
			</div>
		);
	}
	return (
		<div className="flex flex-col gap-3">
			<div>
				<button
					type="button"
					onClick={() => setOpen(!open)}
					aria-expanded={open}
					className="flex items-center gap-1.5 py-0.5 text-left text-sm text-ink-500 transition-colors hover:text-ink-100"
				>
					<ChevronRight className={clsx("size-3.5 transition-transform", open && "rotate-90")} />
					<span>{t("stepsDone", { n: steps })}</span>
				</button>
				<Collapse open={open}>
					<div className="pt-3">
						{/* One message per model round would give every tool call its own box; show them as one list. */}
						<AssistantBlock
							message={{ ...group[0]!.message, content: group.flatMap((g, gi) => g.message.content.filter((_, i) => !(gi === finalMessage && i === finalAt))) }}
							live={false}
							tools={tools}
							results={results}
							mode="steps"
						/>
					</div>
				</Collapse>
			</div>
			{finalAt >= 0 && render("final")}
		</div>
	);
}

type TurnGroup = { message: AssistantMessage; index: number }[];

interface UserTurnProps {
	message: UserMessage;
	index: number;
	editing: boolean;
	streaming: boolean;
	fresh: boolean;
	far: boolean;
	onEditAt: (index: number | null) => void;
}

/** One user prompt with its actions. Memoized: a streamed frame leaves every earlier prompt untouched. */
const UserTurn = memo(function UserTurn({ message, index, editing, streaming, fresh, far, onEditAt }: UserTurnProps) {
	const { text, files: attachedFiles, skill } = userParts(message);
	return (
		<div className={clsx("group/msg", fresh && "bubble-in", far && "msg-far")}>
			<div className="flex justify-end">
				{editing ? <UserEditor index={index} initial={text} files={attachedFiles} skillRaw={skill?.raw} onClose={() => onEditAt(null)} /> : <UserBubble text={text} images={userImages(message)} files={attachedFiles} skill={skill?.name} />}
			</div>
			{!editing && <Actions index={index} text={text} canRetry={!streaming} align="end" onEdit={() => onEditAt(index)} />}
		</div>
	);
});

interface AssistantTurnProps {
	group: TurnGroup;
	live: boolean;
	awaitingNext: boolean;
	lastIndex: number;
	tools: Record<string, ToolRun>;
	results: Map<string, ToolResultMessage>;
	streaming: boolean;
	fresh: boolean;
	far: boolean;
	sessionId: string;
}

/**
 * Whether a turn would render the same. The list rebuilds `group`, `tools` and `results` on every streamed frame, so
 * they are compared by what this turn actually reads: its own message objects (replaced, never mutated, when they
 * change) and the runs and results of its own tool calls. `lastIndex` only matters to the turn that is still live.
 */
function sameTurn(a: AssistantTurnProps, b: AssistantTurnProps): boolean {
	if (a.live !== b.live || a.awaitingNext !== b.awaitingNext || a.streaming !== b.streaming || a.fresh !== b.fresh || a.far !== b.far || a.sessionId !== b.sessionId) return false;
	if (b.live && a.lastIndex !== b.lastIndex) return false;
	if (a.group.length !== b.group.length) return false;
	for (let i = 0; i < b.group.length; i++) {
		if (a.group[i]?.message !== b.group[i]?.message || a.group[i]?.index !== b.group[i]?.index) return false;
	}
	for (const { message } of b.group) {
		for (const block of message.content) {
			if (block?.type !== "toolCall") continue;
			if (a.tools[block.id] !== b.tools[block.id] || a.results.get(block.id) !== b.results.get(block.id)) return false;
		}
	}
	return true;
}

/** A whole assistant turn (all its model rounds) with stats and actions once it is done. */
const AssistantTurn = memo(function AssistantTurn({ group, live, awaitingNext, lastIndex, tools, results, streaming, fresh, far, sessionId }: AssistantTurnProps) {
	const lastInGroup = group[group.length - 1]?.index ?? 0;
	return (
		<div className={clsx("group/msg flex gap-3", fresh && "animate-rise", far && "msg-far")}>
			{/* On a phone the column padding is tight; the reply has no bubble, so it gets a little extra air on the left. */}
			<div className="min-w-0 flex-1 max-md:pl-1.5">
				<TurnBody group={group} live={live} awaitingNext={awaitingNext} lastIndex={lastIndex} tools={tools} results={results} />
				{!live && <TurnStats group={group} sessionId={sessionId} />}
				{!live && (
					<Actions
						index={lastInGroup}
						indices={group.map((g) => g.index)}
						text={group.map((g) => assistantText(g.message)).filter(Boolean).join("\n\n")}
						canRetry={!streaming}
						align="start"
					/>
				)}
			</div>
		</div>
	);
}, sameTurn);

export function MessageList({
	messages,
	offset,
	onLoadEarlier,
	tools,
	streaming,
	pending,
}: {
	messages: ChatMessage[];
	/** Messages of the conversation before `messages[0]` that the server still holds. */
	offset: number;
	onLoadEarlier: () => Promise<void>;
	tools: Record<string, ToolRun>;
	streaming: boolean;
	pending: { text: string; images?: ImageContent[]; files?: { name: string; size: number }[] } | null;
}) {
	const t = useT(M);
	// "Adjusting state while rendering": the new message is already marked fresh on its first painted frame.
	const total = offset + messages.length;
	const [trackerState, setTracker] = useState(() => createFreshTracker(total));
	const tracker = advanceFreshTracker(trackerState, total);
	if (tracker !== trackerState) setTracker(tracker);
	const [editingAt, setEditingAt] = useState<number | null>(null);
	const sessionId = useStore((s) => s.session?.id ?? "");
	// Absolute index (in the whole conversation) of the first message shown; null until the first render picks the latest turns.
	const [shownFrom, setShownFrom] = useState<number | null>(null);
	const root = useRef<HTMLDivElement>(null);
	const userAt = useMemo(() => messages.flatMap((m, i) => (m.role === "user" ? [i] : [])), [messages]);
	const start = shownFrom === null ? (userAt.length > INITIAL_TURNS ? (userAt[userAt.length - INITIAL_TURNS] ?? 0) : 0) : Math.max(0, shownFrom - offset);
	const hiddenLocal = userAt.filter((i) => i < start).length;
	const results = new Map<string, ToolResultMessage>();
	for (let i = start; i < messages.length; i++) {
		const m = messages[i];
		if (m?.role === "toolResult") results.set(m.toolCallId, m);
	}
	const lastIndex = messages.length - 1;
	// One pass instead of re-slicing the history per message: the role before each message, ignoring tool results.
	let lastNonResult = -1;
	const roleBefore: (string | undefined)[] = [];
	let seen: string | undefined;
	for (let i = 0; i < messages.length; i++) {
		roleBefore[i] = seen;
		const role = messages[i]?.role;
		if (!quiet(role)) {
			seen = role;
			lastNonResult = i;
		}
	}
	const waitingOnReply = Boolean(pending) || (streaming && messages[lastIndex]?.role === "user");
	const more = start > 0 || offset > 0;
	// Far from the end the browser may skip rendering a message until it scrolls near (the last ones stay live for streaming).
	// Only where the browser keeps the reading position when skipped messages take their real height (scroll anchoring); elsewhere the estimate would make the page jump.
	const far = (i: number) => ANCHORING && i < lastIndex - 12;

	// Earlier turns appear above what the user is reading: keep that in place. Adding "the height they brought" is not enough,
	// because messages the browser skipped only have estimated heights that settle later. Instead the first message in view is
	// remembered and put back after every layout change, until the content settles.
	//
	// It is remembered by its position in the *content* (top of the element inside the scroller's scrollable area), not by its
	// place on screen. Only a change above it moves that number; scrolling does not. This matters on a phone: the touch that
	// asks for earlier turns is often still dragging when they arrive, and a screen-relative anchor would read that movement
	// as drift and give up, letting the prepended turns shove the whole conversation back by their height.
	const first = start + offset;
	const contentTop = (el: Element, scroller: HTMLElement) => el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop;
	const releaseTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const pin = useRef<{ el: Element; at: number; until: number } | null>(null);
	const holdAnchoring = useCallback(() => {
		const scroller = scrollParent(root.current);
		if (!scroller) return;
		scroller.style.overflowAnchor = "none";
		clearTimeout(releaseTimer.current);
		// Give native anchoring back once the content has settled (or if nothing ends up being inserted). The window is longer
		// than a fetch takes on a slow phone, and the media estimates of skipped messages settle a few frames after that.
		releaseTimer.current = setTimeout(() => {
			scroller.style.overflowAnchor = "";
			pin.current = null;
		}, 3000);
		const top = scroller.getBoundingClientRect().top;
		for (const child of Array.from(root.current?.children ?? [])) {
			if (child === sentinel.current) continue;
			const r = child.getBoundingClientRect();
			if (r.bottom > top + 1) {
				pin.current = { el: child, at: contentTop(child, scroller), until: Date.now() + 3000 };
				break;
			}
		}
	}, []);
	const restorePin = useCallback(() => {
		const p = pin.current;
		const scroller = scrollParent(root.current);
		if (!p || !scroller) return;
		// Time is up, or the message is gone: leave it alone from here on (native anchoring takes over again).
		if (Date.now() > p.until || !p.el.isConnected) {
			pin.current = null;
			return;
		}
		const at = contentTop(p.el, scroller);
		const delta = at - p.at;
		if (Math.abs(delta) > 1) {
			scroller.scrollTop += delta;
			p.at = at;
		}
	}, []);
	// biome-ignore lint/correctness/useExhaustiveDependencies: runs after every commit that changes what is shown above the view
	useLayoutEffect(() => {
		restorePin();
	}, [first, restorePin, messages.length]);
	useEffect(() => {
		const el = root.current;
		if (!el || typeof ResizeObserver === "undefined") return;
		const ro = new ResizeObserver(restorePin);
		ro.observe(el);
		return () => ro.disconnect();
	}, [restorePin]);
	useEffect(() => () => clearTimeout(releaseTimer.current), []);

	// Set while earlier turns are fetched: the absolute index of the first message that was shown. Once they arrive,
	// only a few turns are revealed (in the same commit, before paint) instead of the whole fetched chunk at once.
	const reveal = useRef<number | null>(null);
	useLayoutEffect(() => {
		const from = reveal.current;
		if (from === null || offset >= from) return;
		reveal.current = null;
		let seenUsers = 0;
		let i = Math.max(0, from - offset) - 1;
		for (; i > 0; i--) if (messages[i]?.role === "user" && ++seenUsers === MORE_TURNS) break;
		setShownFrom(offset + Math.max(0, i));
	}, [offset, messages]);

	const loading = useRef(false);
	const showMore = useCallback(async () => {
		if (loading.current) return;
		holdAnchoring();
		if (start > 0) {
			// Step back over MORE_TURNS user messages already in memory.
			let seenUsers = 0;
			let i = start - 1;
			for (; i > 0; i--) if (messages[i]?.role === "user" && ++seenUsers === MORE_TURNS) break;
			setShownFrom(offset + Math.max(0, i));
			return;
		}
		loading.current = true;
		// Pin the current view so the arriving messages do not change what is shown until they are revealed in steps.
		const from = offset + start;
		reveal.current = from;
		setShownFrom(from);
		try {
			await onLoadEarlier();
		} finally {
			loading.current = false;
		}
	}, [start, messages, offset, onLoadEarlier, holdAnchoring]);
	const sentinel = useRef<HTMLDivElement>(null);
	// Earlier turns load only because of something the user does: scrolling up, paging up, dragging the scrollbar or touching.
	// Layout drift (skipped messages taking their real height, content arriving, a message being sent) must never count, or the
	// sentinel keeps coming into range on its own and the whole history is pulled in while the view crawls upwards.
	const showMoreRef = useRef(showMore);
	showMoreRef.current = showMore;
	useEffect(() => {
		const el = sentinel.current;
		const scroller = scrollParent(root.current);
		if (!el || !scroller) return;
		const COOLDOWN = 600;
		let lastGesture = 0;
		let held = false;
		let lastTop = scroller.scrollTop;
		let lastLoad = 0;
		const near = () => el.getBoundingClientRect().bottom > scroller.getBoundingClientRect().top - 300;
		const load = () => {
			const now = Date.now();
			if (now - lastLoad < COOLDOWN || !near()) return;
			lastLoad = now;
			void showMoreRef.current();
		};
		const gesture = () => {
			lastGesture = Date.now();
			load();
		};
		let touchY: number | null = null;
		const onWheel = (e: WheelEvent) => e.deltaY < 0 && gesture();
		const onTouchStart = (e: TouchEvent) => {
			touchY = e.touches.length === 1 ? (e.touches[0]?.clientY ?? null) : null;
		};
		// A finger moving down drags the content up. Sideways jitter, a pinch, or a swipe toward the latest turns must not
		// pull history in: on a phone a slight touch while reading loaded a whole chunk and the view jumped back a page.
		const onTouch = (e: TouchEvent) => {
			const y = e.touches.length === 1 ? e.touches[0]?.clientY : undefined;
			if (y !== undefined && touchY !== null && y > touchY + 4) gesture();
			if (y !== undefined) touchY = y;
		};
		const onTouchEnd = () => {
			touchY = null;
		};
		const onKey = (e: KeyboardEvent) => ["PageUp", "Home", "ArrowUp"].includes(e.key) && gesture();
		const onDown = () => {
			held = true;
		};
		const onUp = () => {
			held = false;
		};
		// Dragging the scrollbar or a finger fires scroll events without wheel events: those count while the gesture lasts, going up only.
		const onScroll = () => {
			const top = scroller.scrollTop;
			const up = top <= lastTop;
			lastTop = top;
			if (up && (held || Date.now() - lastGesture < 400)) load();
		};
		scroller.addEventListener("wheel", onWheel, { passive: true });
		scroller.addEventListener("touchstart", onTouchStart, { passive: true });
		scroller.addEventListener("touchmove", onTouch, { passive: true });
		scroller.addEventListener("touchend", onTouchEnd, { passive: true });
		scroller.addEventListener("touchcancel", onTouchEnd, { passive: true });
		scroller.addEventListener("keydown", onKey, { passive: true });
		scroller.addEventListener("pointerdown", onDown, { passive: true });
		scroller.addEventListener("scroll", onScroll, { passive: true });
		window.addEventListener("pointerup", onUp);
		window.addEventListener("pointercancel", onUp);
		return () => {
			scroller.removeEventListener("wheel", onWheel);
			scroller.removeEventListener("touchstart", onTouchStart);
			scroller.removeEventListener("touchmove", onTouch);
			scroller.removeEventListener("touchend", onTouchEnd);
			scroller.removeEventListener("touchcancel", onTouchEnd);
			scroller.removeEventListener("keydown", onKey);
			scroller.removeEventListener("pointerdown", onDown);
			scroller.removeEventListener("scroll", onScroll);
			window.removeEventListener("pointerup", onUp);
			window.removeEventListener("pointercancel", onUp);
		};
	}, [more]);

	return (
		<div ref={root} className="chat-col mx-auto w-full space-y-5 px-3 py-5 md:px-5 md:py-8">
			{more && (
				<div ref={sentinel} className="flex justify-center">
					<button type="button" onClick={() => void showMore()} className="rounded-md px-3 py-1 text-xs text-ink-500 hover:bg-ink-800 hover:text-ink-200">
						{offset > 0 ? t("earlierMore") : t("earlier", { n: hiddenLocal })}
					</button>
				</div>
			)}
			{messages.map((m, i) => {
				if (i < start) return null;
				if (m.role === "user") {
					const goal = parseGoalDirective(rawUserText(m));
					if (goal) return <GoalMarker key={i + offset} turn={goal.turn} maxTurns={goal.maxTurns} objective={goal.objective} fresh={tracker.fresh.has(i + offset)} />;
					return <UserTurn key={i + offset} message={m} index={i} editing={editingAt === i && !streaming} streaming={streaming} fresh={tracker.fresh.has(i + offset)} far={far(i)} onEditAt={setEditingAt} />;
				}
				if (m.role === "assistant") {
					// Each tool round is its own assistant message; render a whole turn as one block.
					if (roleBefore[i] === "assistant") return null;
					const group: TurnGroup = [];
					for (let j = i; j < messages.length; j++) {
						const g = messages[j];
						if (g?.role === "assistant") group.push({ message: g, index: j });
						else if (!quiet(g?.role)) break;
					}
					const lastInGroup = group[group.length - 1]?.index ?? i;
					// Tool results after the last assistant message mean the next model call is still pending.
					const awaitingNext = lastInGroup < lastIndex && lastNonResult === lastInGroup;
					const live = assistantTurnLive({
						streaming,
						pending: Boolean(pending),
						lastInGroup,
						lastIndex,
						lastNonResult,
						stopReason: group[group.length - 1]?.message.stopReason,
					});
					return (
						<AssistantTurn
							key={i + offset}
							group={group}
							live={live}
							awaitingNext={awaitingNext}
							lastIndex={lastIndex}
							tools={tools}
							results={results}
							streaming={streaming}
							fresh={tracker.fresh.has(i + offset)}
							far={far(i)}
							sessionId={sessionId}
						/>
					);
				}
				if (m.role === "compactionSummary") {
					return (
						<div key={i + offset} className="flex items-center gap-3 text-xs text-ink-500">
							<span className="h-px flex-1 bg-ink-800" /> {t("compacted")} <span className="h-px flex-1 bg-ink-800" />
						</div>
					);
				}
				return null;
			})}
			{pending && (
				// Same key as the real message will get, so the bubble is reused instead of replayed when the server echoes it.
				<div key={messages.length + offset} className="group/msg animate-rise">
					<div className="flex justify-end">
						<UserBubble text={pending.text} images={pending.images ?? []} files={pending.files ?? []} />
					</div>
				</div>
			)}
			{waitingOnReply && (
				<div className="flex gap-3">
					<div className="min-w-0 flex-1 pt-0.5">
						<Pondering />
					</div>
				</div>
			)}
		</div>
	);
}
