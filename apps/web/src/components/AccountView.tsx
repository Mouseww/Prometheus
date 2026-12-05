import { CalendarCheck, Coins, ExternalLink, Gift, LoaderCircle, LogIn, LogOut, Network, UserRound, X } from "lucide-react";
import { useEffect, useState } from "react";
import { cancelLogin, closeLoginDialog, checkinCenter, dismissCenterGuide, loadCenter, logoutCenter, redeemCenter, setGatewayHidden, startLogin, useCenter, useCenterGuide } from "../lib/center.ts";
import { defineMessages, useT } from "../lib/i18n.ts";
import { openExternal } from "../lib/links.ts";
import { openSettings } from "../lib/store.ts";
import { Badge, Button, Field, Input, Modal, PageHeader } from "./ui.tsx";

const M = defineMessages({
	zh: {
		title: "Bambao 账号",
		subtitle: "登录是可选的：不登录也能使用 Bambao 的全部本地功能。登录后可以使用默认网关、签到领积分。",
		signedOutTitle: "登录后可以直接用默认网关",
		signedOutBody: "不用自己找 API Key：登录即得一个开箱即用的 Bambao 网关，注册赠送积分，每天签到还能领。",
		login: "登录 / 注册",
		waiting: "等待授权…",
		waitingBody: "已在浏览器打开授权页。在页面里确认授权码 {code} 后，这里会自动完成登录。",
		reopen: "重新打开授权页",
		cancel: "取消",
		offline: "暂时连不上 Bambao 服务，显示的是上次的状态。本地功能不受影响。",
		points: "积分",
		topUp: "充值 / 订单",
		checkin: "签到领积分",
		checkedToday: "今天已签到",
		streak: "连续 {n} 天，下次 +{r}",
		redeem: "兑换码",
		redeemPlaceholder: "输入兑换码",
		redeemBtn: "兑换",
		logout: "退出登录",
		gateway: "默认网关",
		gatewayReady: "已添加，在对话的模型选择器里使用",
		gatewayMissing: "还没有可用的模型，稍后会自动重试",
		viewGateways: "查看网关",
		hide: "在模型列表里隐藏 Bambao 模型",
		hideHint: "默认会一直显示，方便你直接使用官方渠道；隐藏后可随时在这里恢复。",
		guestHint: "已显示 Bambao 模型；登录后即可使用。",
		announcements: "公告",
		update: "有新版本 {v}",
		mustUpdate: "当前版本过旧，请更新后再使用 Bambao 账号功能",
		download: "下载",
		server: "服务地址",
		guideTitle: "登录 Bambao，免配置使用 AI",
		guideBody: "登录后自动获得默认网关和注册积分，不用自己找 API Key。不登录也不影响任何本地功能。",
		guideYes: "去登录",
		guideLater: "不用了",
		dialogTitle: "登录后才能使用 Bambao 模型",
		dialogBody: "你选择了 Bambao 官方渠道的模型。登录（或注册）后即可使用，注册赠送积分，每天签到还能领。",
	},
	en: {
		title: "Bambao account",
		subtitle: "Signing in is optional: every local feature works without it. Signed in, you get the default gateway and daily points.",
		signedOutTitle: "Sign in to use the default gateway",
		signedOutBody: "No API key to hunt for: signing in gives you a ready-to-use Bambao gateway, sign-up points, and daily check-in points.",
		login: "Sign in / Sign up",
		waiting: "Waiting for approval…",
		waitingBody: "The approval page opened in your browser. Confirm code {code} there and this completes on its own.",
		reopen: "Reopen approval page",
		cancel: "Cancel",
		offline: "Cannot reach the Bambao service right now; showing the last known state. Local features are unaffected.",
		points: "Points",
		topUp: "Top up / orders",
		checkin: "Check in for points",
		checkedToday: "Checked in today",
		streak: "{n}-day streak, next +{r}",
		redeem: "Redeem code",
		redeemPlaceholder: "Enter a code",
		redeemBtn: "Redeem",
		logout: "Sign out",
		gateway: "Default gateway",
		gatewayReady: "Added. Pick its models in the chat's model picker",
		gatewayMissing: "No models available yet; this retries automatically",
		viewGateways: "View gateways",
		hide: "Hide Bambao models from the model list",
		hideHint: "Shown by default so the official channel is always at hand; you can bring it back here any time.",
		guestHint: "Bambao models are listed; sign in to use them.",
		announcements: "Announcements",
		update: "New version {v} available",
		mustUpdate: "This version is too old to use the Bambao account. Please update",
		download: "Download",
		server: "Server",
		guideTitle: "Sign in to Bambao for zero-setup AI",
		guideBody: "Signing in gives you the default gateway and sign-up points, so you need no API key. Skipping it changes nothing locally.",
		guideYes: "Sign in",
		guideLater: "No thanks",
		dialogTitle: "Sign in to use Bambao models",
		dialogBody: "You picked a model from the official Bambao channel. Sign in (or sign up) to use it; sign-up points and daily check-in included.",
	},
});

/** A small, dismissible nudge to sign in. "No thanks" is remembered for good. */
export function CenterGuideCard({ className }: { className?: string }) {
	const t = useT(M);
	const show = useCenterGuide();
	if (!show) return null;
	return (
		<section className={`relative rounded-xl border border-ember-500/25 bg-ember-500/[0.05] p-4 ${className ?? ""}`}>
			<button type="button" onClick={dismissCenterGuide} title={t("guideLater")} aria-label={t("guideLater")} className="absolute top-2.5 right-2.5 grid size-6 place-items-center rounded-md text-ink-500 transition-colors hover:bg-ink-800 hover:text-ink-200">
				<X className="size-3.5" />
			</button>
			<div className="flex items-start gap-3 pr-6">
				<span className="grid size-9 shrink-0 place-items-center rounded-lg bg-ember-500/12 text-ember-300">
					<UserRound className="size-4" />
				</span>
				<div className="min-w-0 flex-1">
					<h2 className="text-sm font-medium text-ink-100">{t("guideTitle")}</h2>
					<p className="mt-1 text-sm leading-relaxed text-ink-400">{t("guideBody")}</p>
					<div className="mt-3 flex flex-wrap items-center gap-2">
						<Button variant="primary" onClick={() => openSettings("account")}>
							<LogIn className="size-4" /> {t("guideYes")}
						</Button>
						<Button variant="ghost" onClick={dismissCenterGuide}>
							{t("guideLater")}
						</Button>
					</div>
				</div>
			</div>
		</section>
	);
}

/** Pops up when a Bambao model is picked without being signed in. */
export function CenterLoginDialog() {
	const t = useT(M);
	const open = useCenter((s) => s.dialog);
	const phase = useCenter((s) => s.phase);
	const login = useCenter((s) => s.login);
	if (!open) return null;
	return (
		<Modal onClose={closeLoginDialog}>
			<div className="w-[min(92vw,26rem)] space-y-4 p-6">
				<h2 className="font-display text-lg font-semibold">{t("dialogTitle")}</h2>
				<p className="text-sm text-ink-400">{t("dialogBody")}</p>
				{phase === "waiting" && login ? (
					<p className="flex items-start gap-2 text-sm text-ink-300">
						<LoaderCircle className="mt-0.5 size-4 shrink-0 animate-spin" />
						<span>{t("waitingBody", { code: login.userCode })}</span>
					</p>
				) : null}
				<div className="flex justify-end gap-2">
					<Button variant="ghost" onClick={phase === "waiting" ? cancelLogin : closeLoginDialog}>
						{phase === "waiting" ? t("cancel") : t("guideLater")}
					</Button>
					{phase !== "waiting" && (
						<Button variant="primary" disabled={phase === "starting"} onClick={() => void startLogin()}>
							<LogIn className="size-4" /> {t("login")}
						</Button>
					)}
				</div>
			</div>
		</Modal>
	);
}

export function AccountView() {
	const t = useT(M);
	const status = useCenter((s) => s.status);
	const loading = useCenter((s) => s.loading);
	const phase = useCenter((s) => s.phase);
	const login = useCenter((s) => s.login);
	const [code, setCode] = useState("");
	const [busy, setBusy] = useState(false);
	useEffect(() => {
		void loadCenter({ refresh: true });
		// Leaving the page does not abandon a sign-in the user already started in the browser.
	}, []);

	const run = async (fn: () => Promise<unknown>) => {
		setBusy(true);
		try {
			await fn();
		} finally {
			setBusy(false);
		}
	};
	const checkin = status?.checkin;

	return (
		<div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
			<PageHeader title={t("title")} subtitle={t("subtitle")} />
			<div className="max-w-2xl space-y-4 px-4 pb-8 @3xl:px-8">
				{status?.version?.mustUpdate && (
					<div className="rounded-lg border border-rose-400/30 bg-rose-400/8 px-3.5 py-2.5 text-sm text-rose-400">
						{t("mustUpdate")}
						{status.version.downloadUrl && (
							<button type="button" className="ml-2 underline" onClick={() => void openExternal(status.version?.downloadUrl ?? "")}>
								{t("download")}
							</button>
						)}
					</div>
				)}
				{!status?.version?.mustUpdate && status?.version?.updateAvailable && status.version.latest && (
					<div className="flex items-center gap-2 rounded-lg border border-sky-400/30 bg-sky-400/8 px-3.5 py-2.5 text-sm text-sky-400">
						{t("update", { v: status.version.latest })}
						{status.version.downloadUrl && (
							<button type="button" className="underline" onClick={() => void openExternal(status.version?.downloadUrl ?? "")}>
								{t("download")}
							</button>
						)}
					</div>
				)}
				{status?.offline && <div className="rounded-lg border border-ink-700 bg-ink-900/60 px-3.5 py-2.5 text-sm text-ink-300">{t("offline")}</div>}

				{!status && loading && <LoaderCircle className="size-5 animate-spin text-ink-500" />}

				{status && !status.loggedIn && (
					<section className="space-y-3 rounded-xl border hairline bg-ink-900/60 p-5">
						<h2 className="font-display text-base font-semibold">{t("signedOutTitle")}</h2>
						<p className="text-sm text-ink-400">{t("signedOutBody")}</p>
						{status.gatewayReady && <p className="text-xs text-ink-500">{t("guestHint")}</p>}
						{phase === "waiting" && login ? (
							<div className="space-y-3">
								<p className="flex items-start gap-2 text-sm text-ink-300">
									<LoaderCircle className="mt-0.5 size-4 shrink-0 animate-spin" />
									<span>{t("waitingBody", { code: login.userCode })}</span>
								</p>
								<div className="flex gap-2">
									<Button variant="outline" onClick={() => void openExternal(login.verifyUrl)}>
										<ExternalLink className="size-4" /> {t("reopen")}
									</Button>
									<Button variant="ghost" onClick={cancelLogin}>
										{t("cancel")}
									</Button>
								</div>
							</div>
						) : (
							<Button variant="primary" disabled={phase === "starting"} onClick={() => void startLogin()}>
								{phase === "starting" ? <LoaderCircle className="size-4 animate-spin" /> : <LogIn className="size-4" />} {t("login")}
							</Button>
						)}
					</section>
				)}

				{status?.loggedIn && (
					<>
						<section className="space-y-4 rounded-xl border hairline bg-ink-900/60 p-5">
							<div className="flex items-center gap-3">
								<span className="grid size-10 place-items-center rounded-full bg-ink-800 text-ink-300">
									<UserRound className="size-5" />
								</span>
								<div className="min-w-0 flex-1">
									<div className="truncate font-display font-semibold">{status.user?.nickname || status.user?.id || "Bambao"}</div>
									<div className="flex items-center gap-1.5 text-sm text-ink-400">
										<Coins className="size-3.5" /> {t("points")}: <b className="text-ink-100">{status.points ?? "—"}</b>
									</div>
								</div>
								<Button variant="outline" onClick={() => void openExternal(status.portalUrl)}>
									<ExternalLink className="size-4" /> {t("topUp")}
								</Button>
							</div>
							{checkin && (
								<div className="flex flex-wrap items-center gap-3 border-t hairline pt-4">
									<Button variant="primary" disabled={busy || checkin.today} onClick={() => void run(checkinCenter)}>
										<CalendarCheck className="size-4" /> {checkin.today ? t("checkedToday") : t("checkin")}
									</Button>
									<span className="text-xs text-ink-500">{t("streak", { n: checkin.streak, r: checkin.nextReward })}</span>
								</div>
							)}
							<form
								className="flex items-end gap-2 border-t hairline pt-4"
								onSubmit={(e) => {
									e.preventDefault();
									if (!code.trim()) return;
									void run(async () => {
										if (await redeemCenter(code)) setCode("");
									});
								}}
							>
								<div className="min-w-0 flex-1">
									<Field label={t("redeem")}>
										<Input value={code} onChange={(e) => setCode(e.target.value)} placeholder={t("redeemPlaceholder")} />
									</Field>
								</div>
								<Button type="submit" variant="outline" disabled={busy || !code.trim()}>
									<Gift className="size-4" /> {t("redeemBtn")}
								</Button>
							</form>
						</section>

						<section className="flex items-center gap-3 rounded-xl border hairline bg-ink-900/60 p-4">
							<Network className="size-4 shrink-0 text-ink-400" />
							<div className="min-w-0 flex-1">
								<div className="flex items-center gap-2 text-sm font-medium">
									{t("gateway")} <Badge tone={status.gatewayReady ? "moss" : "muted"}>bambao</Badge>
								</div>
								<div className="text-xs text-ink-500">{status.gatewayReady ? t("gatewayReady") : t("gatewayMissing")}</div>
							</div>
							<Button variant="ghost" onClick={() => openSettings("gateways")}>
								{t("viewGateways")}
							</Button>
						</section>

						<div>
							<Button variant="ghost" disabled={busy} onClick={() => void run(logoutCenter)}>
								<LogOut className="size-4" /> {t("logout")}
							</Button>
						</div>
					</>
				)}

				{status && (
					<label className="flex items-start gap-3 rounded-xl border hairline bg-ink-900/60 p-4 text-sm">
						<input
							type="checkbox"
							className="mt-1 accent-ember-500"
							checked={status.gatewayHidden}
							disabled={busy}
							onChange={(e) => void run(async () => (await setGatewayHidden(e.target.checked)))}
						/>
						<span>
							<span className="font-medium">{t("hide")}</span>
							<span className="block text-xs text-ink-500">{t("hideHint")}</span>
						</span>
					</label>
				)}

				{status && status.announcements.length > 0 && (
					<section className="space-y-2">
						<h2 className="text-xs font-semibold text-ink-300">{t("announcements")}</h2>
						{status.announcements.map((a) => (
							<div key={a.id} className="rounded-lg border hairline bg-ink-900/60 px-3.5 py-2.5">
								<div className="text-sm font-medium">{a.title}</div>
								{a.body && <p className="mt-1 whitespace-pre-wrap text-sm text-ink-400">{a.body}</p>}
							</div>
						))}
					</section>
				)}
				{status && <p className="font-mono text-xs text-ink-600">{t("server")}: {status.baseUrl}</p>}
			</div>
		</div>
	);
}
