// Sign in to AI vendors with their own OAuth page (Claude Pro/Max, ChatGPT, Codex, Copilot, SuperGrok, Kimi Code...).
// The sign-in runs on the server through PI; this panel polls it and shows whatever it waits on: a page to open,
// a device code to type, or a code / address to paste back.
import { Copy, ExternalLink, KeyRound, LoaderCircle, LogOut, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { SubscriptionInfo, SubscriptionLoginState } from "@prometheus/protocol";
import { copyToClipboard } from "../lib/clipboard.ts";
import { confirmDialog } from "../lib/dialogs.ts";
import { defineMessages, useT } from "../lib/i18n.ts";
import { openExternal } from "../lib/links.ts";
import { call, refreshModels, toast } from "../lib/store.ts";
import { Badge, Button, Input } from "./ui.tsx";

const POLL_MS = 1000;

const M = defineMessages({
	zh: {
		title: "订阅登录",
		hint: "用厂商自己的登录页登录你的订阅（Claude Pro/Max、ChatGPT、Copilot、SuperGrok、Kimi Code 等），登录后它的模型会直接出现在模型选择器中。凭据保存在 PI 的 auth.json，与 PI 终端的 /login 共用。",
		close: "关闭",
		empty: "没有可用 OAuth 登录的厂商（需要已安装 PI）。",
		subscription: "订阅",
		models: "{n} 模型",
		signedIn: "已登录",
		otherAuth: "已配置 API Key",
		signIn: "登录",
		signInAgain: "重新登录",
		signOut: "退出登录",
		confirmSignOut: "退出「{name}」的登录？它的模型将不再可用。",
		signedOut: "已退出 {name}",
		done: "已登录 {name}",
		failed: "登录失败：{error}",
		canceled: "已取消登录",
		cancel: "取消",
		starting: "正在打开登录页…",
		openPage: "打开登录页",
		openVerify: "打开验证页",
		copyLink: "复制链接",
		copied: "已复制",
		deviceHint: "在验证页输入下面的代码：",
		pasteHint: "如果浏览器没有自动跳回，把登录页最后显示的代码或地址粘贴到这里：",
		submit: "提交",
		claudeNote: "Anthropic 可能将第三方客户端使用 Claude 订阅视为违规，请自行评估账号风险。",
		antigravityRisk: "Google 发现 Antigravity 账号在其他 Agent 中使用时，可能会封停该账号。请使用一个丢了也不心疼的 Google 账号。继续登录？",
	},
	en: {
		title: "Subscription sign-in",
		hint: "Sign in to your plan (Claude Pro/Max, ChatGPT, Copilot, SuperGrok, Kimi Code...) on the vendor's own page; its models then show up in the model picker. Credentials are kept in PI's auth.json, shared with /login in the PI terminal.",
		close: "Close",
		empty: "No vendor offers an OAuth sign-in here (PI must be installed).",
		subscription: "Subscription",
		models: "{n} models",
		signedIn: "Signed in",
		otherAuth: "API key set",
		signIn: "Sign in",
		signInAgain: "Sign in again",
		signOut: "Sign out",
		confirmSignOut: "Sign out of \"{name}\"? Its models will no longer be available.",
		signedOut: "Signed out of {name}",
		done: "Signed in to {name}",
		failed: "Sign-in failed: {error}",
		canceled: "Sign-in canceled",
		cancel: "Cancel",
		starting: "Opening the sign-in page…",
		openPage: "Open sign-in page",
		openVerify: "Open verification page",
		copyLink: "Copy link",
		copied: "Copied",
		deviceHint: "Enter this code on the verification page:",
		pasteHint: "If the browser does not come back by itself, paste the code or address the sign-in page ends on:",
		submit: "Submit",
		claudeNote: "Anthropic may treat a Claude subscription used from another client as a terms violation; weigh the risk to your account.",
		antigravityRisk: "Google may suspend an Antigravity account it sees used from another agent. Use a Google account you can afford to lose. Continue?",
	},
});

interface SubscriptionLoginsProps {
	onClose: () => void;
}

export function SubscriptionLogins({ onClose }: SubscriptionLoginsProps) {
	const t = useT(M);
	const [list, setList] = useState<SubscriptionInfo[] | null>(null);
	const [flow, setFlow] = useState<SubscriptionLoginState | null>(null);

	const load = useCallback(async () => {
		const r = await call((c) => c.rpc("subscription.list", {}));
		setList(r ?? []);
	}, []);
	useEffect(() => {
		void load();
	}, [load]);

	const nameOf = (id: string) => list?.find((s) => s.id === id)?.name ?? id;

	const finished = async (s: SubscriptionLoginState) => {
		setFlow(null);
		if (s.status === "done") {
			toast(t("done", { name: nameOf(s.provider) }));
			await Promise.all([load(), refreshModels()]);
		} else if (s.status === "failed") toast(t("failed", { error: s.error ?? "" }));
		else toast(t("canceled"));
	};

	const start = async (provider: string) => {
		// Google may suspend an Antigravity account used from another agent (magpie asks the same before adding one).
		if (provider === "google-antigravity" && !(await confirmDialog(t("antigravityRisk")))) return;
		if (flow) await call((c) => c.rpc("subscription.cancel", { id: flow.id }));
		const s = await call((c) => c.rpc("subscription.login", { provider }));
		if (s) setFlow(s);
	};

	const signOut = async (s: SubscriptionInfo) => {
		if (!(await confirmDialog(t("confirmSignOut", { name: s.name })))) return;
		const ok = await call((c) => c.rpc("subscription.logout", { provider: s.id }));
		if (ok === undefined) return;
		toast(t("signedOut", { name: s.name }));
		await Promise.all([load(), refreshModels()]);
	};

	return (
		<div className="min-h-0 flex-1 overflow-y-auto">
			<div className="mx-auto max-w-2xl space-y-5 p-4 @3xl:p-6">
				<div className="flex items-start justify-between gap-4">
					<div>
						<h2 className="font-display text-lg font-semibold">{t("title")}</h2>
						<p className="mt-1 text-sm text-ink-500">{t("hint")}</p>
					</div>
					<Button onClick={onClose}>{t("close")}</Button>
				</div>
				{list === null && <LoaderCircle className="mx-auto size-5 animate-spin text-ink-500" />}
				{list?.length === 0 && <p className="py-8 text-center text-sm text-ink-500">{t("empty")}</p>}
				<div className="space-y-2">
					{list?.map((s) => (
						<div key={s.id} className="rounded-xl border hairline bg-ink-900/60 p-3">
							<div className="flex items-center gap-3">
								<div className="min-w-0 flex-1">
									<div className="flex items-center gap-2">
										<span className={s.signedIn ? "size-2 rounded-full bg-moss-400" : "size-2 rounded-full bg-ink-600"} />
										<span className="font-display font-semibold">{s.name}</span>
										<span className="font-mono text-xs text-ink-500">{s.id}</span>
									</div>
									<div className="mt-1.5 flex flex-wrap gap-1.5">
										{s.subscription && <Badge>{t("subscription")}</Badge>}
										<Badge tone="sky">{t("models", { n: s.models })}</Badge>
										{s.signedIn && <Badge tone="moss">{t("signedIn")}</Badge>}
										{s.otherAuth && <Badge>{t("otherAuth")}</Badge>}
									</div>
								</div>
								{s.signedIn && (
									<Button variant="outline" onClick={() => void signOut(s)}>
										<LogOut className="size-4" /> {t("signOut")}
									</Button>
								)}
								<Button variant="outline" disabled={flow?.provider === s.id} onClick={() => void start(s.id)}>
									{flow?.provider === s.id ? <LoaderCircle className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
									{s.signedIn ? t("signInAgain") : (s.loginLabel ?? t("signIn"))}
								</Button>
							</div>
							{s.id === "anthropic" && flow?.provider === s.id && <p className="mt-2 text-xs text-ink-500">{t("claudeNote")}</p>}
							{flow?.provider === s.id && <LoginFlow key={flow.id} initial={flow} onFinished={(end) => void finished(end)} />}
						</div>
					))}
				</div>
			</div>
		</div>
	);
}

interface LoginFlowProps {
	initial: SubscriptionLoginState;
	onFinished: (state: SubscriptionLoginState) => void;
}

/** One running sign-in: polls the server and shows what the vendor's flow waits on. */
function LoginFlow({ initial, onFinished }: LoginFlowProps) {
	const t = useT(M);
	const [state, setState] = useState(initial);
	const [value, setValue] = useState("");
	const opened = useRef<string | undefined>(undefined);
	const done = useRef(false);
	const finish = useRef(onFinished);
	finish.current = onFinished;

	useEffect(() => {
		let stop = false;
		const tick = async () => {
			const next = await call((c) => c.rpc("subscription.status", { id: initial.id }));
			if (stop || !next) return;
			setState(next);
			if (next.status !== "waiting" && !done.current) {
				done.current = true;
				finish.current(next);
			}
		};
		const timer = setInterval(() => void tick(), POLL_MS);
		void tick();
		return () => {
			stop = true;
			clearInterval(timer);
		};
	}, [initial.id]);

	// A browser sign-in page opens by itself once; a device code waits for the user to read the code first.
	useEffect(() => {
		if (state.url && !state.deviceCode && opened.current !== state.url) {
			opened.current = state.url;
			void openExternal(state.url);
		}
	}, [state.url, state.deviceCode]);

	const answer = async (v: string) => {
		if (!state.prompt) return;
		setValue("");
		const next = await call((c) => c.rpc("subscription.answer", { id: state.id, promptId: state.prompt!.id, value: v }));
		if (next) setState(next);
	};

	const cancel = async () => {
		const next = await call((c) => c.rpc("subscription.cancel", { id: state.id }));
		if (next && !done.current) {
			done.current = true;
			finish.current(next);
		}
	};

	const copy = async (text: string) => {
		await copyToClipboard(text);
		toast(t("copied"));
	};

	const prompt = state.prompt;
	return (
		<div className="mt-3 space-y-3 rounded-lg border hairline bg-ink-950/40 p-3 text-sm">
			{!state.url && !prompt && !state.message && (
				<div className="flex items-center gap-2 text-ink-400">
					<LoaderCircle className="size-4 animate-spin" /> {t("starting")}
				</div>
			)}
			{state.deviceCode && (
				<div className="space-y-2">
					<p className="text-ink-400">{t("deviceHint")}</p>
					<div className="flex items-center gap-2">
						<span className="rounded-md bg-ink-800 px-3 py-1.5 font-mono text-lg tracking-widest">{state.deviceCode.userCode}</span>
						<Button onClick={() => void copy(state.deviceCode!.userCode)} aria-label={t("copied")}>
							<Copy className="size-4" />
						</Button>
					</div>
				</div>
			)}
			{state.url && (
				<div className="flex flex-wrap gap-2">
					<Button variant="outline" onClick={() => void openExternal(state.url!)}>
						<ExternalLink className="size-4" /> {state.deviceCode ? t("openVerify") : t("openPage")}
					</Button>
					<Button onClick={() => void copy(state.url!)}>
						<Copy className="size-4" /> {t("copyLink")}
					</Button>
				</div>
			)}
			{state.instructions && <p className="text-ink-400">{state.instructions}</p>}
			{state.message && <p className="text-ink-400">{state.message}</p>}
			{state.links?.map((l) => (
				<button key={l.url} type="button" className="block text-left text-sky-400 hover:underline" onClick={() => void openExternal(l.url)}>
					{l.label ?? l.url}
				</button>
			))}
			{prompt && prompt.kind === "select" && (
				<div className="space-y-2">
					<p>{prompt.message}</p>
					<div className="flex flex-wrap gap-2">
						{prompt.options.map((o) => (
							<Button key={o.id} variant="outline" title={o.description} onClick={() => void answer(o.id)}>
								{o.label}
							</Button>
						))}
					</div>
				</div>
			)}
			{prompt && prompt.kind !== "select" && (
				<form
					className="space-y-2"
					onSubmit={(e) => {
						e.preventDefault();
						// A plain text question may be left blank on purpose (Copilot: blank for github.com).
						if (value.trim() || prompt.kind === "text") void answer(value.trim());
					}}
				>
					<p className="text-ink-400">{prompt.kind === "code" ? t("pasteHint") : prompt.message}</p>
					<div className="flex gap-2">
						<Input
							className="flex-1 font-mono"
							type={prompt.kind === "secret" ? "password" : "text"}
							value={value}
							placeholder={prompt.placeholder ?? (prompt.kind === "code" ? prompt.message : undefined)}
							onChange={(e) => setValue(e.target.value)}
							autoFocus
						/>
						<Button type="submit" variant="primary" disabled={!value.trim() && prompt.kind !== "text"}>
							{t("submit")}
						</Button>
					</div>
				</form>
			)}
			<div className="flex justify-end">
				<Button onClick={() => void cancel()}>
					<X className="size-4" /> {t("cancel")}
				</Button>
			</div>
		</div>
	);
}
