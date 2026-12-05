import { CenterLoginDialog } from "./components/AccountView.tsx";
import clsx from "clsx";
import { LoaderCircle } from "lucide-react";
import { type ReactNode, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { lazyView, preloadViewsWhenIdle } from "./lib/lazyView.ts";
import { usePanelWidth } from "./lib/panelWidth.ts";
import { ResizeHandle } from "./components/ResizeHandle.tsx";
import { ChatView } from "./components/ChatView.tsx";
import { ProfileHost } from "./components/Profile.tsx";
import { ConnectScreen } from "./components/ConnectScreen.tsx";
import { AgentSetup } from "./components/AgentSetup.tsx";
import { SetupScreen } from "./components/SetupScreen.tsx";
import { AppDialogHost } from "./components/AppDialog.tsx";
import { ConnectionBanner, type Recovery } from "./components/ConnectionBanner.tsx";
import { ContextMenuHost } from "./components/ContextMenuHost.tsx";
import { DialogHost } from "./components/DialogHost.tsx";
import { PersonalHome } from "./components/PersonalHome.tsx";
import { Sidebar } from "./components/Sidebar.tsx";
import { SubagentPanel } from "./components/SubagentPanel.tsx";
import { SessionPanel } from "./components/SessionPanel.tsx";
import { SidebarHeader, TitleBar } from "./components/TitleBar.tsx";
import { WorkbenchPanel } from "./components/WorkbenchPanel.tsx";
import { RuntimeProgressCard } from "./components/RuntimesSettings.tsx";
import { CommandPalette } from "./components/CommandPalette.tsx";
import { Toasts } from "./components/Toasts.tsx";
import { Modal } from "./components/ui.tsx";
import { UpdateDialog } from "./components/UpdateDialog.tsx";
import type { BackendTarget } from "./lib/client.ts";
import { BambaoClient } from "./lib/client.ts";
import { BACK_LAYER, useBackLayer } from "./lib/back.ts";
import { BACKEND_RESTARTED_EVENT, clearSession, discoverBackend, establishCookie, isDesktopShell, parseSetupNeeded, restartLocalBackend, type SetupComponent, saveMode, saveSession, startLocal } from "./lib/backend.ts";
import { bindClient, openSession, pluginActive, setSpace, setView, toggleWorkbenchKind, useStore } from "./lib/store.ts";
import { CONNECT_EVENT } from "./lib/platforms.ts";
import { usePrefs } from "./lib/prefs.ts";
import { useAutoSync } from "./components/PlatformSync.tsx";
import { checkForUpdate, startIdleUpdater } from "./lib/updater.ts";
import { dismissSplash } from "./lib/splash.ts";
import { useIsMobile } from "./lib/viewport.ts";
import { decideAxis, EDGE_START_MAX, EDGE_START_MIN, hasHorizontalScroller, shouldCloseAfterDrag, shouldOpenAfterDrag } from "./lib/drawerGesture.ts";
import { haptic } from "./lib/haptics.ts";

// Pages away from the chat stay out of the first bundle (start-up parses less) and are fetched once the app is idle.
const { Component: SettingsView } = lazyView(() => import("./components/SettingsView.tsx").then((m) => m.SettingsView));
const { Component: GroupsView } = lazyView(() => import("./components/groups/GroupsView.tsx").then((m) => m.GroupsView));
const { Component: KnowledgeView } = lazyView(() => import("./components/KnowledgeView.tsx").then((m) => m.KnowledgeView));
const { Component: MemoryView } = lazyView(() => import("./components/MemoryView.tsx").then((m) => m.MemoryView));
const { Component: AutomationsView } = lazyView(() => import("./components/AutomationsView.tsx").then((m) => m.AutomationsView));
const { Component: FlowsView } = lazyView(() => import("./components/FlowsView.tsx").then((m) => m.FlowsView));
const { Component: GitView } = lazyView(() => import("./components/GitView.tsx").then((m) => m.GitView));

/** Shown only if a page is opened before its code has arrived (normally it was preloaded while the app sat idle). */
function ViewLoading() {
	return (
		<div className="grid flex-1 place-items-center p-8">
			<LoaderCircle className="size-5 animate-spin text-ink-500" />
		</div>
	);
}

const closeView = () => setView("chat");

const SLIDE_MS = 260;
const CLOSED_TRANSFORM = "translate3d(-100%, 0, 0)";
const OPEN_TRANSFORM = "translate3d(0, 0, 0)";
/** Only the last stretch of finger movement counts towards the release velocity. */
const VELOCITY_WINDOW_MS = 100;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

interface Sample {
	x: number;
	t: number;
}

/** One finger's journey: `pending` until the axis is decided, then `drag` (we own the finger) or dropped to `idle`. */
interface Gesture {
	phase: "idle" | "pending" | "drag";
	kind: "open" | "close";
	id: number;
	x0: number;
	y0: number;
	dx: number;
	width: number;
	samples: Sample[];
}

const IDLE: Gesture = { phase: "idle", kind: "open", id: -1, x0: 0, y0: 0, dx: 0, width: 0, samples: [] };

/** Drawer width as the CSS lays it out (`min(20rem, 88%)`), for when the panel is not mounted yet. */
function drawerWidth(): number {
	const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
	return Math.min(20 * rem, document.documentElement.clientWidth * 0.88);
}

/** Release velocity in px/ms (positive = rightwards) over the last {@link VELOCITY_WINDOW_MS}; 0 if the finger rested before lifting. */
function releaseVelocity(samples: Sample[], now: number): number {
	const last = samples[samples.length - 1];
	if (!last || now - last.t > VELOCITY_WINDOW_MS) return 0;
	const first = samples.find((s) => last.t - s.t <= VELOCITY_WINDOW_MS) ?? last;
	const dt = last.t - first.t;
	return dt > 0 ? (last.x - first.x) / dt : 0;
}

/**
 * The phone sidebar drawer: slides in over a fading backdrop, and stays mounted until the slide-out has finished.
 * With `enabled` it also follows the finger: swipe right from the left edge to pull it open, swipe left anywhere to push it shut.
 * The drag drives the panel's transform and the backdrop's opacity directly (no React render per frame); on release the
 * regular CSS transition finishes the slide.
 */
function MobileDrawer({ enabled, open, onOpen, onClose, children }: { enabled: boolean; open: boolean; onOpen: () => void; onClose: () => void; children: ReactNode }) {
	const [mounted, setMounted] = useState(open);
	const [shown, setShown] = useState(open);
	/** Mounted only because a finger is pulling the drawer out (or it is sliding back after an aborted pull). */
	const [peek, setPeek] = useState(false);
	/** A finger is driving the drawer: CSS transitions are off so it tracks 1:1. */
	const [dragging, setDragging] = useState(false);
	const panelRef = useRef<HTMLDivElement>(null);
	const backdropRef = useRef<HTMLDivElement>(null);
	const peekTimer = useRef<number | undefined>(undefined);
	/** Latest drag paint values so the very first render after `setPeek(true)` lands under the finger immediately. */
	const dragPaint = useRef<{ transform: string; opacity: number } | null>(null);
	// Latest props for the window listeners, which are bound once per `enabled`.
	const live = useRef({ open, onOpen, onClose });
	live.current = { open, onOpen, onClose };

	useEffect(() => {
		if (!enabled) return;
		let g: Gesture = IDLE;

		const paint = (transform: string, opacity: number) => {
			dragPaint.current = { transform, opacity };
			if (panelRef.current) panelRef.current.style.transform = transform;
			if (backdropRef.current) backdropRef.current.style.opacity = String(opacity);
		};
		const track = (dx: number) => {
			if (g.kind === "open") {
				const offset = clamp(dx, 0, g.width);
				paint(`translate3d(${offset - g.width}px, 0, 0)`, offset / g.width);
			} else {
				const delta = clamp(dx, -g.width, 0);
				paint(`translate3d(${delta}px, 0, 0)`, 1 + delta / g.width);
			}
		};
		/** Hands the drawer back to CSS: re-enable the transition, then aim at the final position (the transition does the slide). */
		const settle = (kind: Gesture["kind"], commit: boolean) => {
			const toOpen = kind === "open" ? commit : !commit;
			dragPaint.current = null;
			if (panelRef.current) panelRef.current.style.transition = "";
			if (backdropRef.current) backdropRef.current.style.transition = "";
			if (panelRef.current) panelRef.current.style.transform = toOpen ? OPEN_TRANSFORM : CLOSED_TRANSFORM;
			if (backdropRef.current) backdropRef.current.style.opacity = String(toOpen ? 1 : 0);
			setDragging(false);
			if (kind === "open") {
				if (commit) {
					// Mount and show now: waiting for the `open` effect would leave one unmounted frame in between.
					setMounted(true);
					setShown(true);
					setPeek(false);
					live.current.onOpen();
				} else {
					window.clearTimeout(peekTimer.current);
					peekTimer.current = window.setTimeout(() => setPeek(false), SLIDE_MS);
				}
			} else if (commit) {
				live.current.onClose();
			}
			if (commit) haptic("tap");
		};
		const end = (e: TouchEvent, cancelled: boolean) => {
			if (g.phase === "idle") return;
			if (!Array.from(e.changedTouches).some((t) => t.identifier === g.id)) return;
			const done = g;
			g = IDLE;
			if (done.phase !== "drag") return;
			const v = releaseVelocity(done.samples, e.timeStamp);
			const commit = cancelled
				? false
				: done.kind === "open"
					? shouldOpenAfterDrag(clamp(done.dx, 0, done.width), done.width, v)
					: shouldCloseAfterDrag(clamp(done.dx, -done.width, 0), done.width, v);
			settle(done.kind, commit);
		};

		const onStart = (e: TouchEvent) => {
			if (e.touches.length !== 1) {
				// A second finger turns it into a pinch or a two-handed gesture: let go of an active drag, ignore the rest.
				if (g.phase === "drag") {
					const kind = g.kind;
					g = IDLE;
					settle(kind, false);
				}
				g = IDLE;
				return;
			}
			const t = e.touches[0];
			if (!t) return;
			const kind = live.current.open ? "close" : "open";
			// Opening starts in a strip along the left edge, but not in its outermost pixels: Android's system back gesture
			// claims roughly 0..16 px there, and a drag that begins in it would fight the OS (or never reach the page).
			if (kind === "open" && (t.clientX < EDGE_START_MIN || t.clientX > EDGE_START_MAX || document.querySelector('[aria-modal="true"]'))) return;
			if (hasHorizontalScroller(e.target)) return;
			g = { phase: "pending", kind, id: t.identifier, x0: t.clientX, y0: t.clientY, dx: 0, width: 0, samples: [{ x: t.clientX, t: e.timeStamp }] };
		};
		const onMove = (e: TouchEvent) => {
			if (g.phase === "idle") return;
			const t = Array.from(e.touches).find((x) => x.identifier === g.id);
			if (!t) return;
			const dx = t.clientX - g.x0;
			if (g.phase === "pending") {
				const axis = decideAxis(dx, t.clientY - g.y0);
				if (!axis) return;
				if (axis === "vertical" || (g.kind === "open" ? dx <= 0 : dx >= 0)) {
					g = IDLE;
					return;
				}
				g.phase = "drag";
				g.width = panelRef.current?.offsetWidth || drawerWidth();
				window.clearTimeout(peekTimer.current);
				if (g.kind === "open") setPeek(true);
				setDragging(true);
			}
			g.dx = dx;
			g.samples.push({ x: t.clientX, t: e.timeStamp });
			if (g.samples.length > 16) g.samples.shift();
			if (e.cancelable) e.preventDefault();
			track(dx);
		};

		const onEnd = (e: TouchEvent) => end(e, false);
		const onCancel = (e: TouchEvent) => end(e, true);
		window.addEventListener("touchstart", onStart, { passive: true });
		window.addEventListener("touchmove", onMove, { passive: false });
		window.addEventListener("touchend", onEnd, { passive: true });
		window.addEventListener("touchcancel", onCancel, { passive: true });
		return () => {
			window.removeEventListener("touchstart", onStart);
			window.removeEventListener("touchmove", onMove);
			window.removeEventListener("touchend", onEnd);
			window.removeEventListener("touchcancel", onCancel);
			if (g.phase === "drag") {
				const kind = g.kind;
				g = IDLE;
				settle(kind, false);
			}
		};
	}, [enabled]);
	useEffect(() => () => window.clearTimeout(peekTimer.current), []);

	useEffect(() => {
		if (open) {
			setMounted(true);
			// Two frames: the off-screen state must be painted once or the browser skips the transition.
			let b = 0;
			const a = requestAnimationFrame(() => (b = requestAnimationFrame(() => setShown(true))));
			return () => {
				cancelAnimationFrame(a);
				cancelAnimationFrame(b);
			};
		}
		setShown(false);
		const timer = setTimeout(() => setMounted(false), SLIDE_MS);
		return () => clearTimeout(timer);
	}, [open]);
	if (!mounted && !peek) return null;
	// Position and fade are inline styles so the drag can overwrite them without fighting utility classes.
	const liveStyle = dragging ? dragPaint.current : null;
	return (
		<>
			<div ref={backdropRef} className={clsx("fixed inset-0 z-50 bg-black/35 backdrop-blur-[2px] transition-opacity duration-200", !shown && "pointer-events-none")} style={{ opacity: liveStyle ? liveStyle.opacity : shown ? 1 : 0, transition: dragging ? "none" : undefined }} onClick={onClose} aria-hidden />
			<div ref={panelRef} className={clsx("fixed inset-y-0 left-0 z-50 flex w-[min(20rem,88%)] flex-col sheen transition-transform duration-250 ease-[cubic-bezier(0.2,0.85,0.25,1)]", !shown && "pointer-events-none")} style={{ transform: liveStyle ? liveStyle.transform : shown ? OPEN_TRANSFORM : CLOSED_TRANSFORM, transition: dragging ? "none" : undefined }}>{children}</div>
		</>
	);
}

/** Wide enough for the brand name beside the macOS traffic lights, the space switcher and the fold button. */
const DEFAULT_SIDEBAR_WIDTH = 320;

export function App() {
	useAutoSync();
	const [target, setTarget] = useState<BackendTarget | null | undefined>(undefined);
	const [bootError, setBootError] = useState<string | null>(null);
	/** The local backend is waiting for components the installer leaves out (Node.js, the PI agent). */
	const [setup, setSetup] = useState<SetupComponent[] | null>(null);
	const [wantsPassword, setWantsPassword] = useState(false);
	const isMobile = useIsMobile();
	const [sidebar, setSidebar] = useState(() => window.innerWidth >= 768);
	const sb = usePanelWidth("sidebar", { min: 220, max: 560, edge: "right" });
	const conn = useStore((s) => s.conn);
	const view = useStore((s) => s.view);
	const title = useStore((s) => s.title);
	const plugins = useStore((s) => s.plugins);
	const sessionId = useStore((s) => s.session?.id);
	const booted = useStore((s) => s.booted);

	// The splash covers the whole start-up (the local server can take a while to boot) and leaves only when there is a
	// real screen behind it: the chat, the connect chooser, a login, or the reconnecting state of an unreachable server.
	useEffect(() => {
		if (target === null || conn === "unauthorized" || conn === "closed" || booted) dismissSplash();
	}, [target, conn, booted]);
	// The chat is on screen: fetch the other pages' code in the quiet moments after, so opening one never waits on it.
	useEffect(() => {
		if (booted) preloadViewsWhenIdle();
	}, [booted]);
	// Last resort only: start_local_backend itself gives up after 90 s and then lands on the connect chooser.
	useEffect(() => {
		const timer = window.setTimeout(dismissSplash, 120_000);
		return () => window.clearTimeout(timer);
	}, []);

	// On a phone the sidebar is a drawer: picking a chat or a page should reveal it, not leave the menu on top.
	useEffect(() => {
		if (isMobile) setSidebar(false);
	}, [sessionId, view]);
	useEffect(() => {
		setSidebar(!isMobile);
	}, [isMobile]);
	// Opening something in the side panel from the drawer (a workspace's folder) must reveal it too.
	const workbench = useStore((s) => s.workbench);
	useEffect(() => {
		if (isMobile) setSidebar(false);
	}, [workbench]);

	// The back gesture closes the drawer and the open view before it hands the app to the background (lib/back.ts).
	useBackLayer(BACK_LAYER.view, view !== "chat", closeView);
	useBackLayer(BACK_LAYER.drawer, isMobile && sidebar, () => setSidebar(false));

	// A view whose plugin was just switched off would render against RPCs that no longer exist.
	useEffect(() => {
		if (!plugins.length) return;
		if (
			(view === "automations" && !pluginActive(plugins, "automations")) ||
			(view === "flows" && !pluginActive(plugins, "flows")) ||
			(view === "git" && !pluginActive(plugins, "git")) ||
			(view === "groups" && !pluginActive(plugins, "groups"))
		)
			setView("chat");
	}, [view, plugins]);

	// Ctrl/Cmd+J opens or folds 问一下 beside the open conversation.
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== "j") return;
			const s = useStore.getState();
			if (!s.session || s.view !== "chat") return;
			e.preventDefault();
			toggleWorkbenchKind("ask", s.session.cwd);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, []);

	// Ctrl/Cmd+1 personal space, Ctrl/Cmd+2 work space.
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
			if (e.key !== "1" && e.key !== "2") return;
			if (!useStore.getState().assistant) return;
			e.preventDefault();
			void setSpace(e.key === "1" ? "personal" : "work");
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, []);

	const boot = useCallback((afterInstall = false) => {
		discoverBackend().then(
			(next) => {
				setBootError(null);
				setSetup(null);
				setTarget(next);
			},
			(err: unknown) => {
				// Nothing broke: the installer just does not carry Node.js / the PI agent. Keep local mode and offer the install.
				// Still missing right after an install means it did not take; say so rather than offering the same button forever.
				const needed = parseSetupNeeded(err);
				if (needed && !afterInstall) {
					setSetup(needed.missing);
					setTarget(null);
					return;
				}
				setSetup(null);
				// Saved local mode failed to start: drop back to the chooser with the reason.
				saveMode(null);
				setBootError(err instanceof Error ? err.message : String(err));
				setTarget(null);
			},
		);
	}, []);
	useEffect(() => boot(), [boot]);

	useEffect(() => {
		if (!target) return;
		const client = new BambaoClient(target);
		client.onSession = (token) => saveSession(target, token);
		client.onState((s) => {
			if (s === "unauthorized") setWantsPassword(client.loginKind === "password");
			// A saved session the server no longer accepts (password changed, access revoked) must not be retried forever.
			if (s === "unauthorized" && client.loginKind === "password") clearSession(target);
		});
		const unbind = bindClient(client);
		void establishCookie(target);
		client.connect();
		return () => {
			unbind();
			client.close();
			useStore.setState({ client: null, session: null, conn: "idle", booted: false });
		};
	}, [target]);

	// A local backend that died (crash, killed, out of memory) never comes back by reconnecting: the port is gone and the token was
	// one-time. After a few seconds without an answer, check it and start a fresh one instead of retrying forever.
	const [recovery, setRecovery] = useState<Recovery>({ state: "idle" });
	useEffect(() => {
		if (!target || target.label !== "local" || conn !== "closed") {
			if (conn === "open") setRecovery({ state: "idle" });
			return;
		}
		let dead = false;
		const timer = window.setTimeout(async () => {
			const alive = await fetch(`${target.httpBase}/api/health`, { signal: AbortSignal.timeout(3000) }).then((r) => r.ok, () => false);
			if (dead || alive) return;
			setRecovery({ state: "restarting" });
			try {
				const { invoke } = await import("@tauri-apps/api/core");
				await invoke("stop_local_backend");
				const next = await startLocal();
				if (!dead) setTarget(next);
			} catch (err) {
				if (!dead) setRecovery({ state: "failed", error: err instanceof Error ? err.message : String(err) });
			}
		}, 5000);
		return () => {
			dead = true;
			window.clearTimeout(timer);
		};
	}, [target, conn, recovery.state === "failed"]);

	// No agent runtime works yet (the installer carries none): offer to install one, PI preselected. Any usable one ends it.
	const [agentSkipped, setAgentSkipped] = useState(false);
	const runtimes = useStore((s) => s.runtimes);
	const needAgent = conn === "open" && booted && !agentSkipped && runtimes.length > 0 && !runtimes.some((r) => r.health.available);
	const restartBackend = useCallback(() => restartLocalBackend(), []);
	// Whoever restarted the local server (agent setup, a PI update in settings), the app follows it to the new port.
	useEffect(() => {
		const onRestarted = (e: Event) => setTarget((e as CustomEvent<BackendTarget>).detail);
		window.addEventListener(BACKEND_RESTARTED_EVENT, onRestarted);
		return () => window.removeEventListener(BACKEND_RESTARTED_EVENT, onRestarted);
	}, []);

	// The platform switcher announces a new server; replacing the target tears down the old connection.
	useEffect(() => {
		const onConnect = (e: Event) => {
			setBootError(null);
			setWantsPassword(false);
			setTarget((e as CustomEvent<BackendTarget>).detail);
			setView("chat");
		};
		window.addEventListener(CONNECT_EVENT, onConnect);
		return () => window.removeEventListener(CONNECT_EVENT, onConnect);
	}, []);

	useEffect(() => {
		void checkForUpdate(true);
		return startIdleUpdater();
	}, []);

	const closeToTray = usePrefs((p) => p.closeToTray);
	useEffect(() => {
		if (!isDesktopShell()) return;
		void import("@tauri-apps/api/core").then(({ invoke }) => invoke("set_close_to_tray", { enabled: closeToTray })).catch(() => undefined);
	}, [closeToTray]);

	// The tray panel asks the main window to jump to a running session.
	useEffect(() => {
		if (!isDesktopShell()) return;
		let off: (() => void) | undefined;
		let dead = false;
		void import("@tauri-apps/api/event").then(async ({ listen }) => {
			const un = await listen<string>("open-session", (e) => void openSession(e.payload));
			if (dead) un();
			else off = un;
		});
		return () => {
			dead = true;
			off?.();
		};
	}, []);

	useEffect(() => {
		document.title = title ? `${title} · Bambao` : "Bambao";
	}, [title]);

	if (target === undefined) return <div className="forge-bg h-full" />;
	if (target === null && setup) {
		return (
			<Shell>
				<SetupScreen
					missing={setup}
					onReady={() => boot(true)}
					onRemote={() => {
						saveMode(null);
						setSetup(null);
					}}
				/>
				<UpdateDialog />
			</Shell>
		);
	}
	if (target === null || conn === "unauthorized") {
		return (
			<Shell>
				<ConnectScreen unauthorized={conn === "unauthorized"} onSetup={setSetup} wantsPassword={wantsPassword} error={bootError} onConnect={setTarget} />
				<UpdateDialog />
			</Shell>
		);
	}

	if (needAgent) {
		return (
			<Shell>
				<AgentSetup local={target.label === "local" && isDesktopShell()} onRestartBackend={restartBackend} onSkip={() => setAgentSkipped(true)} />
			</Shell>
		);
	}

	// Wide screens: the sidebar runs the full height with its own header, and the title bar belongs to the page beside it.
	// Phones keep one bar across the top and the sidebar slides over what is below it.
	const split = !isMobile && sidebar;
	const toggle = () => setSidebar((v) => !v);
	const page = (
		<>
			<main className="relative flex min-w-0 flex-1 flex-col">
				<Suspense fallback={<ViewLoading />}>
					{view === "settings" ? <SettingsView /> : view === "home" ? <PersonalHome /> : view === "groups" ? <GroupsView /> : <ChatView />}
				</Suspense>
				{view !== "chat" && view !== "home" && view !== "groups" && view !== "settings" && (
					<Modal key={typeof view === "object" ? view.panel : view} onClose={closeView} floatingClose={typeof view === "object"}>
						<Suspense fallback={<ViewLoading />}>
							{view === "knowledge" && <KnowledgeView />}
							{view === "memory" && <MemoryView />}
							{view === "automations" && <AutomationsView />}
							{view === "flows" && <FlowsView />}
							{view === "git" && <GitView />}
						</Suspense>
						{typeof view === "object" && <PanelFrame target={target} url={view.panel} />}
					</Modal>
				)}
			</main>
			<WorkbenchPanel />
			<SubagentPanel />
			<SessionPanel />
		</>
	);
	return (
		<div className={split ? "forge-bg flex h-full" : "forge-bg flex h-full flex-col"}>
			{split ? (
				<>
					<div className="relative flex shrink-0 animate-slide-in flex-col" style={{ width: sb.width ?? DEFAULT_SIDEBAR_WIDTH }}>
						<SidebarHeader onToggleSidebar={toggle} />
						<div className="flex min-h-0 flex-1">
							<Sidebar target={target} onDisconnect={() => setTarget(null)} />
						</div>
						<ResizeHandle panel={sb} />
					</div>
					<div className="flex min-w-0 flex-1 flex-col">
						<TitleBar onToggleSidebar={toggle} sidebarShown />
						<ConnectionBanner recovery={recovery} />
						<div className="relative flex min-h-0 flex-1">{page}</div>
					</div>
				</>
			) : (
				<>
					<TitleBar onToggleSidebar={toggle} />
					<ConnectionBanner recovery={recovery} />
					<div className="relative flex min-h-0 flex-1">
						{/* The phone drawer covers the whole screen height, title bar included, and brings its own header (as on the desktop). */}
						<MobileDrawer enabled={isMobile} open={sidebar && isMobile} onOpen={() => setSidebar(true)} onClose={() => setSidebar(false)}>
							<SidebarHeader onToggleSidebar={toggle} />
							<div className="flex min-h-0 flex-1">
								<Sidebar target={target} onDisconnect={() => setTarget(null)} />
							</div>
						</MobileDrawer>
						{page}
					</div>
				</>
			)}
			<DialogHost />
			<CenterLoginDialog />
			<ProfileHost />
			<AppDialogHost />
			<ContextMenuHost />
			<UpdateDialog remote={target.label !== "local"} />
			<CommandPalette />
			<Toasts />
			<RuntimeProgressCard />
		</div>
	);
}

/** Frameless desktop windows still need a drag strip and window buttons before connecting. */
function Shell({ children }: { children: React.ReactNode }) {
	if (!isDesktopShell()) return <>{children}</>;
	return (
		<div className="forge-bg flex h-full flex-col">
			<TitleBar bare />
			<div className="min-h-0 flex-1">{children}</div>
		</div>
	);
}

/**
 * Tracks the resolved theme of the app shell. `apply()` in lib/prefs.ts already resolves "system"
 * onto `<html data-theme>`, so watching that attribute keeps the panel in step with the shell
 * without duplicating the media-query logic.
 */
function useResolvedTheme(): { theme: string; skin: string } {
	const theme = usePrefs((p) => p.theme);
	const skin = usePrefs((p) => p.skin);
	const [resolved, setResolved] = useState<{ theme: string; skin: string }>({ theme: "dark", skin });
	useEffect(() => {
		const read = () => {
			const root = document.documentElement;
			setResolved({ theme: root.dataset.theme === "light" ? "light" : "dark", skin: root.dataset.skin ?? "bamboo" });
		};
		read();
		const observer = new MutationObserver(read);
		observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-skin"] });
		return () => observer.disconnect();
	}, [theme, skin]);
	return resolved;
}

/**
 * A plugin panel is an iframe sandboxed without `allow-same-origin`, so it cannot read the app's
 * stylesheet or storage. The active theme and skin therefore travel in the URL; a change of either
 * changes the `src`, which reloads the frame so the panel re-skins immediately.
 */
function PanelFrame({ target, url }: { target: BackendTarget; url: string }) {
	const { theme, skin } = useResolvedTheme();
	const client = useStore((s) => s.client);
	// The desktop shell's origin differs from the server's, so the login cookie never reaches this
	// iframe. A short-lived pass fetched over the authenticated connection stands in for it; a server
	// that does not know `panel.link` yields null and the cookie path is used as before.
	const [pass, setPass] = useState<string | null | undefined>(undefined);
	useEffect(() => {
		let live = true;
		setPass(undefined);
		if (!client) {
			setPass(null);
			return;
		}
		client
			.rpc("panel.link", {})
			.then((r) => live && setPass(r.id))
			.catch(() => live && setPass(null));
		return () => {
			live = false;
		};
	}, [client, url, theme, skin]);
	if (pass === undefined) return <div className="h-full w-full bg-ink-900" />;
	const sep = url.includes("?") ? "&" : "?";
	return (
		<iframe
			title="plugin panel"
			src={`${target.httpBase}${url}${sep}theme=${theme}&skin=${skin}${pass ? `&pt=${encodeURIComponent(pass)}` : ""}`}
			sandbox="allow-scripts allow-forms"
			className="h-full w-full border-0 bg-ink-900"
		/>
	);
}
