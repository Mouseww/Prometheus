import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { PermissionPrompt, UIRequest } from "@prometheus/protocol";
import { localizeError } from "../lib/errors.ts";
import { defineMessages, useT } from "../lib/i18n.ts";
import { respondUI, useStore } from "../lib/store.ts";
import { Button, Input, Textarea } from "./ui.tsx";

const M = defineMessages({
	zh: {
		request: "扩展请求",
		cancel: "取消",
		confirm: "确认",
		submit: "提交",
		permission: "需要权限",
		fromSession: "来自会话「{name}」",
		allow: "允许",
		deny: "拒绝",
		always: "始终允许 {rule}",
		runTool: "工具「{tool}」请求执行",
		runCommand: "请求执行命令",
		editFile: "请求修改文件",
		writeFile: "请求写入文件",
		planTitle: "审阅计划",
		planHint: "Agent 已完成调研，批准后才会开始修改。",
		planAcceptEdits: "批准并自动编辑",
		planDefault: "批准，逐项确认",
		planKeep: "继续规划",
	},
	en: {
		request: "Extension request",
		cancel: "Cancel",
		confirm: "Confirm",
		submit: "Submit",
		permission: "Permission needed",
		fromSession: "From chat \"{name}\"",
		allow: "Allow",
		deny: "Deny",
		always: "Always allow {rule}",
		runTool: "Tool \"{tool}\" wants to run",
		runCommand: "Wants to run a command",
		editFile: "Wants to edit a file",
		writeFile: "Wants to write a file",
		planTitle: "Review the plan",
		planHint: "The agent finished researching; nothing changes until you approve.",
		planAcceptEdits: "Approve, auto-accept edits",
		planDefault: "Approve, ask for each action",
		planKeep: "Keep planning",
	},
});

/** Renders blocking extension UI requests (select / confirm / input / editor / permission) as modal dialogs. */
export function DialogHost() {
	const openId = useStore((s) => s.session?.id);
	// Permission questions (not plans) are asked inside the conversation they belong to, in PermissionBar; they never pop up over the app.
	const head = useStore((s) => s.uiQueue.find((q) => !(q.request.method === "permission" && (q.request as PermissionPrompt).kind !== "plan")));
	void openId;
	if (!head) return null;
	if (head.request.method === "permission") return <PermissionDialog key={head.request.id} sessionId={head.sessionId} id={head.request.id} prompt={head.request} />;
	return <Dialog key={head.request.id} sessionId={head.sessionId} request={head.request} />;
}

function PermissionDialog({ sessionId, id, prompt }: { sessionId: string; id: string; prompt: PermissionPrompt }) {
	const t = useT(M);
	const owner = useStore((s) => s.sessions.find((x) => x.id === sessionId));
	const answer = (value: string) => void respondUI(sessionId, id, { value });
	const deny = () => answer(prompt.kind === "plan" ? "keep" : "deny");
	const name = owner?.name || localizeError(owner?.firstMessage ?? "") || sessionId.slice(0, 8);

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => e.key === "Escape" && deny();
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	});

	let heading: string;
	if (prompt.kind === "plan") heading = t("planTitle");
	else if (prompt.toolName === "bash" || prompt.toolName === "powershell") heading = t("runCommand");
	else if (prompt.toolName === "edit") heading = t("editFile");
	else if (prompt.toolName === "write") heading = t("writeFile");
	else heading = t("runTool", { tool: prompt.toolName });

	return (
		<div className="fixed inset-0 z-40 flex items-end justify-center bg-black/35 backdrop-blur-sm md:items-center md:p-4" role="dialog" aria-modal>
			<div className="flex max-h-[88dvh] w-full max-w-2xl animate-rise flex-col rounded-2xl border border-ink-700 bg-pop p-5 sheen max-md:rounded-b-none max-md:border-x-0 max-md:border-b-0 max-md:pb-[max(1.25rem,env(safe-area-inset-bottom))]">
				<div className="mb-1 flex items-center justify-between gap-3 text-xs font-semibold tracking-wide text-ember-400">
					<span>{t("permission")}</span>
					<span className="min-w-0 truncate text-ink-500 normal-case">{t("fromSession", { name })}</span>
				</div>
				<h2 className="font-display text-lg font-semibold">{heading}</h2>

				{prompt.kind === "plan" ? (
					<>
						<p className="mt-1 text-xs text-ink-500">{t("planHint")}</p>
						<div className="prose-forge mt-3 min-h-0 flex-1 overflow-y-auto rounded-lg border hairline bg-ink-950/50 p-4">
							<ReactMarkdown remarkPlugins={[remarkGfm]}>{prompt.plan}</ReactMarkdown>
						</div>
						<div className="mt-4 flex flex-wrap justify-end gap-2 max-md:flex-col-reverse max-md:[&>button]:w-full max-md:[&>button]:py-2.5">
							<Button variant="outline" onClick={() => answer("keep")}>
								{t("planKeep")}
							</Button>
							<Button variant="outline" onClick={() => answer("default")}>
								{t("planDefault")}
							</Button>
							<Button variant="primary" autoFocus onClick={() => answer("acceptEdits")}>
								{t("planAcceptEdits")}
							</Button>
						</div>
					</>
				) : (
					<>
						<pre className="mt-3 max-h-[30dvh] shrink-0 overflow-auto rounded-lg border hairline bg-ink-950/60 px-3.5 py-2.5 font-mono text-sm break-all whitespace-pre-wrap text-ink-100">{prompt.summary}</pre>
						{prompt.detail && (
							<pre className="mt-2 max-h-[min(16rem,28dvh)] min-h-0 overflow-auto rounded-lg border hairline bg-ink-950/40 px-3.5 py-2.5 font-mono text-xs break-all whitespace-pre-wrap text-ink-400">{prompt.detail}</pre>
						)}
						<div className="mt-4 flex shrink-0 flex-wrap items-center justify-end gap-2 max-md:flex-col-reverse max-md:items-stretch max-md:[&>button]:w-full max-md:[&>button]:py-2.5">
							<Button variant="outline" onClick={deny}>
								{t("deny")}
							</Button>
							{prompt.alwaysLabel && (
								<Button variant="outline" onClick={() => answer("always")}>
									{t("always", { rule: prompt.alwaysLabel })}
								</Button>
							)}
							<Button variant="primary" autoFocus onClick={() => answer("allow")}>
								{t("allow")}
							</Button>
						</div>
					</>
				)}
			</div>
		</div>
	);
}

function Dialog({ sessionId, request }: { sessionId: string; request: UIRequest }) {
	const t = useT(M);
	const [value, setValue] = useState(request.method === "editor" ? (request.prefill ?? "") : "");
	const cancel = () => void respondUI(sessionId, request.id, { cancelled: true });

	useEffect(() => {
		const onKey = (e: KeyboardEvent) => e.key === "Escape" && cancel();
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	});

	const title = "title" in request ? request.title : "";
	// Text entry stays centred: a bottom sheet would sit behind the on-screen keyboard.
	const sheet = request.method === "confirm" || request.method === "select";

	return (
		<div className={`fixed inset-0 z-40 flex justify-center bg-black/35 p-3 backdrop-blur-sm md:items-center md:p-4 ${sheet ? "items-end" : "items-center"}`} role="dialog" aria-modal>
			<div className="max-h-full w-full max-w-lg animate-rise overflow-y-auto rounded-2xl border border-ink-700 bg-pop p-5 sheen">
				<div className="mb-1 text-xs font-semibold tracking-wide text-ember-400">{t("request")}</div>
				<h2 className="font-display text-lg font-semibold">{title}</h2>

				{request.method === "confirm" && (
					<>
						<p className="mt-2 text-sm whitespace-pre-wrap text-ink-300">{request.message}</p>
						<div className="mt-5 flex justify-end gap-2 max-md:[&>button]:flex-1 max-md:[&>button]:py-2.5">
							<Button variant="outline" onClick={() => void respondUI(sessionId, request.id, { confirmed: false })}>
								{t("cancel")}
							</Button>
							<Button variant="primary" autoFocus onClick={() => void respondUI(sessionId, request.id, { confirmed: true })}>
								{t("confirm")}
							</Button>
						</div>
					</>
				)}

				{request.method === "select" && (
					<div className="mt-4 max-h-[50dvh] space-y-1 overflow-y-auto">
						{request.options.map((o, i) => (
							<button
								key={o}
								type="button"
								autoFocus={i === 0}
								onClick={() => void respondUI(sessionId, request.id, { value: o })}
								className="w-full rounded-lg border hairline px-3.5 py-3 text-left text-sm break-words text-ink-200 md:py-2.5 hover:border-ink-500 hover:bg-ink-850 focus:border-ember-500/60 focus:outline-none"
							>
								{o}
							</button>
						))}
					</div>
				)}

				{(request.method === "input" || request.method === "editor") && (
					<form
						className="mt-4 space-y-4"
						onSubmit={(e) => {
							e.preventDefault();
							void respondUI(sessionId, request.id, { value });
						}}
					>
						{request.method === "input" ? (
							<Input autoFocus value={value} placeholder={request.placeholder} onChange={(e) => setValue(e.target.value)} />
						) : (
							<Textarea autoFocus rows={12} value={value} onChange={(e) => setValue(e.target.value)} className="max-h-[45dvh] font-mono text-xs" />
						)}
						<div className="flex justify-end gap-2">
							<Button variant="outline" onClick={cancel}>
								{t("cancel")}
							</Button>
							<Button type="submit" variant="primary">
								{t("submit")}
							</Button>
						</div>
					</form>
				)}

				{request.method === "select" && (
					<div className="mt-4 flex justify-end">
						<Button variant="ghost" onClick={cancel}>
							{t("cancel")}
						</Button>
					</div>
				)}
			</div>
		</div>
	);
}
