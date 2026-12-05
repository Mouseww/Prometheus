// The Bambao account (BamBao.Center). Optional: nothing in the app waits for it, and when the server cannot be reached
// the rest of Bambao works exactly as before.
//
// Guiding people to sign in follows the same restraint as star.ts: a small dismissible card, and one "not now" is
// remembered on this machine for good. Signing in later is always one click away in Settings → Bambao account.
import { BAMBAO_GATEWAY_ID, decodeError, type CenterLoginStart, type CenterStatus } from "@bambao/protocol";
import { create } from "zustand";
import { localizeError } from "./errors.ts";
import { defineMessages, tr } from "./i18n.ts";
import { openExternal } from "./links.ts";
import { toast, useStore } from "./store.ts";


const M = defineMessages({
	zh: { loginDone: "已登录 Bambao，默认网关已添加", loginDenied: "授权被拒绝，可以重新登录", loginExpired: "授权已过期，请重新登录", checkedIn: "签到成功，+{n} 积分", redeemed: "兑换成功，+{n} 积分" },
	en: { loginDone: "Signed in. The default Bambao gateway is ready", loginDenied: "Authorisation was denied. You can sign in again", loginExpired: "The sign-in expired. Please try again", checkedIn: "Checked in, +{n} points", redeemed: "Redeemed, +{n} points" },
});
const tt = (key: keyof (typeof M)["zh"], vars?: Record<string, string | number>): string => tr(M, key, vars);

const GUIDE_KEY = "bambao.centerGuide";

export type LoginPhase = "idle" | "starting" | "waiting";

interface CenterStore {
	status: CenterStatus | null;
	loading: boolean;
	phase: LoginPhase;
	login: CenterLoginStart | null;
	guideDismissed: boolean;
	/** The sign-in dialog, opened when a Bambao model is picked while signed out. */
	dialog: boolean;
}

function readDismissed(): boolean {
	try {
		return localStorage.getItem(GUIDE_KEY) === "1";
	} catch {
		return false;
	}
}

export const useCenter = create<CenterStore>(() => ({ status: null, loading: false, phase: "idle", login: null, guideDismissed: readDismissed(), dialog: false }));

/** True when the error says the Bambao account is needed; the sign-in dialog is opened for it. */
export function handleLoginRequired(message: string): boolean {
	const e = decodeError(message);
	if (e?.code !== "centerNotLoggedIn") return false;
	useCenter.setState({ dialog: true });
	return true;
}

export const closeLoginDialog = (): void => useCenter.setState({ dialog: false });

/** Called when the user picks a model: a Bambao model without a login opens the sign-in dialog. */
export async function promptLoginForModel(provider: string): Promise<void> {
	if (provider !== BAMBAO_GATEWAY_ID) return;
	if (!useCenter.getState().status) await loadCenter();
	const s = useCenter.getState().status;
	if (s && !s.loggedIn) useCenter.setState({ dialog: true });
}

/** "Not now" on the sign-in card: remembered, never asked again by a card (Settings keeps working). */
export function dismissCenterGuide(): void {
	try {
		localStorage.setItem(GUIDE_KEY, "1");
	} catch {
		// Storage unavailable: the card may come back, which is harmless.
	}
	useCenter.setState({ guideDismissed: true });
}

/** Whether the sign-in card should be on screen: only once we know the user is signed out. */
export function useCenterGuide(): boolean {
	return useCenter((s) => s.status !== null && !s.status.loggedIn && !s.guideDismissed);
}

let loadedOnce = false;
/** Fetch the account state. Quiet by default: an unreachable server is not worth a toast on a page load. */
export async function loadCenter(opts: { refresh?: boolean; once?: boolean } = {}): Promise<void> {
	if (opts.once && loadedOnce) return;
	const client = useStore.getState().client;
	if (!client) return;
	loadedOnce = true;
	useCenter.setState({ loading: true });
	try {
		const status = await client.rpc("center.status", { refresh: opts.refresh === true });
		useCenter.setState({ status });
	} catch (err) {
		if (opts.refresh) toast(errText(err), "error");
	} finally {
		useCenter.setState({ loading: false });
	}
}

const errText = (err: unknown): string => localizeError(err instanceof Error ? err.message : String(err));

let pollTimer: ReturnType<typeof setTimeout> | undefined;
let loginRun = 0;

function stopPolling(): void {
	loginRun++;
	if (pollTimer) clearTimeout(pollTimer);
	pollTimer = undefined;
}

export function cancelLogin(): void {
	stopPolling();
	useCenter.setState({ dialog: false });
	useCenter.setState({ phase: "idle", login: null });
}

/** Device-code sign-in: open the authorisation page, then poll until the user confirms there. */
export async function startLogin(): Promise<void> {
	const client = useStore.getState().client;
	if (!client || useCenter.getState().phase !== "idle") return;
	stopPolling();
	const run = loginRun;
	useCenter.setState({ phase: "starting" });
	let login: CenterLoginStart;
	try {
		login = await client.rpc("center.loginStart", {});
	} catch (err) {
		useCenter.setState({ phase: "idle" });
		toast(errText(err), "error");
		return;
	}
	if (run !== loginRun) return;
	useCenter.setState({ phase: "waiting", login });
	void openExternal(login.verifyUrl);
	const poll = async () => {
		if (run !== loginRun) return;
		try {
			const { state } = await client.rpc("center.loginPoll", {});
			if (run !== loginRun) return;
			if (state === "pending") {
				pollTimer = setTimeout(() => void poll(), login.interval * 1000);
				return;
			}
			useCenter.setState({ phase: "idle", login: null });
			if (state === "done") {
				await loadCenter();
				closeLoginDialog();
				toast(tt("loginDone"), "info");
			} else toast(tt(state === "denied" ? "loginDenied" : "loginExpired"), "error");
		} catch (err) {
			if (run !== loginRun) return;
			useCenter.setState({ phase: "idle", login: null });
			toast(errText(err), "error");
		}
	};
	pollTimer = setTimeout(() => void poll(), login.interval * 1000);
}

export async function logoutCenter(): Promise<void> {
	cancelLogin();
	const client = useStore.getState().client;
	if (!client) return;
	try {
		await client.rpc("center.logout", {});
	} catch (err) {
		toast(errText(err), "error");
	}
	await loadCenter();
}

export async function setGatewayHidden(hidden: boolean): Promise<void> {
	const client = useStore.getState().client;
	if (!client) return;
	try {
		await client.rpc("center.setGatewayHidden", { hidden });
	} catch (err) {
		toast(errText(err), "error");
	}
	await loadCenter();
}

export async function checkinCenter(): Promise<void> {
	const client = useStore.getState().client;
	if (!client) return;
	try {
		const r = await client.rpc("center.checkin", {});
		toast(tt("checkedIn", { n: r.reward }), "info");
	} catch (err) {
		toast(errText(err), "error");
	}
	await loadCenter();
}

/** True when the code was accepted. */
export async function redeemCenter(code: string): Promise<boolean> {
	const client = useStore.getState().client;
	if (!client) return false;
	try {
		const r = await client.rpc("center.redeem", { code });
		toast(tt("redeemed", { n: r.points }), "info");
		await loadCenter();
		return true;
	} catch (err) {
		toast(errText(err), "error");
		return false;
	}
}
