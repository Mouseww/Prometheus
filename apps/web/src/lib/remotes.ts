// Workspaces and chats other people shared with us. Each share is its own connection to the owner's machine; the main
// client routes anything about those chats there (SessionRouter), and their events come back through the main client,
// so the chat screens work unchanged. The list of shares (address + token) is kept in localStorage on this device.
import type { ServerFrame, SessionSnapshot, SessionSummary, ShareGrantView, WorkspaceInfo } from "@prometheus/protocol";
import { create } from "zustand";
import { type ConnState, PrometheusClient } from "./client.ts";
import { decodeCredential, normalizeAddress } from "./share.ts";
import { targetFromUrl } from "./backend.ts";

const STORAGE_KEY = "prometheus.sharedWithMe";
/** sessions.changed can come in bursts (every reply updates the list); refresh at most this often. */
const REFRESH_DEBOUNCE_MS = 400;

export interface SavedShare {
	/** The grant id from the token: one entry per grant. */
	id: string;
	name: string;
	url: string;
	token: string;
}

/** paused, revoked and expired all look the same from here: the owner's machine refused the token. */
export type RemoteConn = ConnState | "refused";

export interface RemoteShare {
	id: string;
	name: string;
	url: string;
	conn: RemoteConn;
	grant?: ShareGrantView;
	workspaces: WorkspaceInfo[];
	sessions: SessionSummary[];
}

export const useRemotes = create<{ remotes: RemoteShare[] }>(() => ({ remotes: [] }));

const clients = new Map<string, PrometheusClient>();
/** Which share serves a session; filled from the lists and from chats we start there. */
const owners = new Map<string, string>();
/** Chats we started on a share: listed only once they have a message, so a refresh must not forget where they live. */
const started = new Set<string>();
const refreshTimers = new Map<string, ReturnType<typeof setTimeout>>();
let home: PrometheusClient | undefined;

// ---------- saved list ----------

export function parseSaved(raw: string | null): SavedShare[] {
	try {
		const list = JSON.parse(raw ?? "[]") as unknown;
		if (!Array.isArray(list)) return [];
		return list.filter((x): x is SavedShare => !!x && typeof x.id === "string" && typeof x.name === "string" && typeof x.url === "string" && typeof x.token === "string");
	} catch {
		return [];
	}
}

function loadSaved(): SavedShare[] {
	return parseSaved(localStorage.getItem(STORAGE_KEY));
}

function writeSaved(list: readonly SavedShare[]): void {
	localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

/** Adds or replaces the entry for a grant; the newest credential for a grant wins. */
export function withShare(list: readonly SavedShare[], entry: SavedShare): SavedShare[] {
	return [...list.filter((s) => s.id !== entry.id), entry];
}

// ---------- state helpers ----------

function patch(id: string, change: Partial<RemoteShare>): void {
	useRemotes.setState((s) => ({ remotes: s.remotes.map((r) => (r.id === id ? { ...r, ...change } : r)) }));
}

function remoteOf(id: string): RemoteShare | undefined {
	return useRemotes.getState().remotes.find((r) => r.id === id);
}

/** The share a session belongs to, if it is a shared one. */
export function shareOfSession(sessionId: string | undefined): RemoteShare | undefined {
	const id = sessionId === undefined ? undefined : owners.get(sessionId);
	return id === undefined ? undefined : remoteOf(id);
}

/** React hook: the grant behind the open chat when it is a shared one (undefined for our own chats). */
export function useSharedGrant(sessionId: string | undefined): ShareGrantView | undefined {
	return useRemotes((s) => {
		const id = sessionId === undefined ? undefined : owners.get(sessionId);
		return id === undefined ? undefined : s.remotes.find((r) => r.id === id)?.grant;
	});
}

// ---------- connections ----------

async function refresh(id: string): Promise<void> {
	const client = clients.get(id);
	if (!client || client.state !== "open") return;
	try {
		const [grant, workspaces, sessions] = await Promise.all([client.rpc("share.whoami", {}), client.rpc("workspace.list", {}), client.rpc("session.list", {})]);
		const listed = new Set(sessions.map((s) => s.id));
		for (const [sid, owner] of owners) if (owner === id && !listed.has(sid) && !started.has(sid)) owners.delete(sid);
		for (const sid of listed) owners.set(sid, id);
		patch(id, { grant, workspaces, sessions });
	} catch (err) {
		console.warn("[prometheus] shared workspace refresh failed", err);
	}
}

function refreshSoon(id: string): void {
	clearTimeout(refreshTimers.get(id));
	refreshTimers.set(
		id,
		setTimeout(() => void refresh(id), REFRESH_DEBOUNCE_MS),
	);
}

function onFrame(id: string, frame: ServerFrame): void {
	switch (frame.type) {
		case "event":
		case "ui.request":
		case "ui.resolved":
			// The chat screens listen on the main client only.
			home?.relay(frame);
			return;
		case "sessions.changed":
			refreshSoon(id);
			return;
		case "share.changed":
			patch(id, { grant: frame.grant });
			return;
		default:
			return;
	}
}

function connect(entry: SavedShare): void {
	clients.get(entry.id)?.close();
	const client = new PrometheusClient(targetFromUrl(entry.url, entry.token));
	clients.set(entry.id, client);
	client.onFrame((frame) => onFrame(entry.id, frame));
	client.onState((conn) => {
		if (clients.get(entry.id) !== client) return;
		patch(entry.id, { conn: conn === "unauthorized" ? "refused" : conn });
		if (conn === "open") void refresh(entry.id);
	});
	client.connect();
}

function blank(entry: SavedShare): RemoteShare {
	return { id: entry.id, name: entry.name, url: entry.url, conn: "connecting", workspaces: [], sessions: [] };
}

/** Called once with the main client: routes shared chats through it and connects every saved share. */
export function initRemotes(main: PrometheusClient): void {
	home = main;
	main.router = { clientFor: (sessionId) => clients.get(owners.get(sessionId) ?? "") };
	if (useRemotes.getState().remotes.length) return;
	const saved = loadSaved();
	useRemotes.setState({ remotes: saved.map(blank) });
	for (const entry of saved) connect(entry);
}

export type AddResult = { ok: true; id: string } | { ok: false; reason: "invalid" };

/** Adds a pasted credential (or replaces the one for the same grant) and connects to it. */
export function addShare(text: string, name?: string): AddResult {
	const credential = decodeCredential(text);
	if (!credential) return { ok: false, reason: "invalid" };
	const entry: SavedShare = { id: credential.grantId, name: name?.trim() || new URL(credential.url).host, url: credential.url, token: credential.token };
	writeSaved(withShare(loadSaved(), entry));
	useRemotes.setState((s) => ({ remotes: [...s.remotes.filter((r) => r.id !== entry.id), blank(entry)] }));
	connect(entry);
	return { ok: true, id: entry.id };
}

export function removeShare(id: string): void {
	clients.get(id)?.close();
	clients.delete(id);
	clearTimeout(refreshTimers.get(id));
	for (const [sid, owner] of owners) {
		if (owner !== id) continue;
		owners.delete(sid);
		started.delete(sid);
	}
	writeSaved(loadSaved().filter((s) => s.id !== id));
	useRemotes.setState((s) => ({ remotes: s.remotes.filter((r) => r.id !== id) }));
}

export function renameShare(id: string, name: string): void {
	const trimmed = name.trim();
	if (!trimmed) return;
	writeSaved(loadSaved().map((s) => (s.id === id ? { ...s, name: trimmed } : s)));
	patch(id, { name: trimmed });
}

/** The owner's address changed (a new tunnel URL): keep the token, connect to the new address. False if it is not an address. */
export function moveShare(id: string, address: string): boolean {
	const url = normalizeAddress(address);
	const entry = loadSaved().find((s) => s.id === id);
	if (!url || !entry) return false;
	const next = { ...entry, url };
	writeSaved(withShare(loadSaved(), next));
	patch(id, { url, conn: "connecting" });
	connect(next);
	return true;
}

/** Try again after the owner resumed a paused share (a refused client does not retry by itself). */
export function reconnectShare(id: string): void {
	const entry = loadSaved().find((s) => s.id === id);
	if (!entry) return;
	patch(id, { conn: "connecting" });
	connect(entry);
}

/** Starts a chat in a shared workspace (needs the chat level); the caller opens it like any chat. */
export async function startSharedChat(id: string, cwd: string): Promise<SessionSnapshot> {
	const client = clients.get(id);
	if (!client) throw new Error("share not connected");
	const snap = await client.rpc("session.create", { cwd });
	owners.set(snap.id, id);
	started.add(snap.id);
	refreshSoon(id);
	return snap;
}
