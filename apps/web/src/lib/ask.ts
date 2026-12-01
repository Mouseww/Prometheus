// 问一下 (/btw): the side thread of the open conversation. Kept apart from the session state on purpose: nothing here
// is part of the conversation, and the panel only reads the conversation to show how far it has moved on.
import { ASK_UNDO_MS, type AskState, type ModelRef, type SessionEvent } from "@prometheus/protocol";
import { create } from "zustand";
import { call, useStore } from "./store.ts";

interface AskUi {
	/** Conversation the thread below belongs to. */
	sessionId: string | null;
	state: AskState | null;
	/** Token of the last clear, while it can still be undone. */
	undo: { token: string; count: number; until: number } | null;
}

export const useAsk = create<AskUi>(() => ({ sessionId: null, state: null, undo: null }));

const setAsk = useAsk.setState;

/** Loads the thread of `sessionId` (the panel opened, or another conversation came to the front). */
export async function loadAsk(sessionId: string): Promise<void> {
	if (useAsk.getState().sessionId !== sessionId) setAsk({ sessionId, state: null, undo: null });
	const state = await call((c) => c.rpc("ask.get", { sessionId }));
	if (state && useAsk.getState().sessionId === sessionId) setAsk({ state });
}

/** Server events for the side thread; anything for a conversation not on screen is dropped (it is reloaded on open). */
export function handleAskEvent(sessionId: string, e: Extract<SessionEvent, { type: "ask_update" | "ask_delta" }>): void {
	const cur = useAsk.getState();
	if (cur.sessionId !== sessionId) return;
	if (e.type === "ask_update") {
		setAsk({ state: e.ask });
		return;
	}
	if (!cur.state) return;
	const turns = cur.state.turns.map((t) => (t.id === e.turnId ? { ...t, answer: t.answer + e.delta } : t));
	setAsk({ state: { ...cur.state, turns } });
}

/** `sessionId` defaults to the thread on screen; the composer passes its own, as the panel may still be loading. */
export async function sendAsk(question: string, sessionId = useAsk.getState().sessionId): Promise<boolean> {
	if (!sessionId || !question.trim()) return false;
	return !!(await call((c) => c.rpc("ask.send", { sessionId, question })));
}

export function stopAsk(): void {
	const sessionId = useAsk.getState().sessionId;
	if (sessionId) void call((c) => c.rpc("ask.abort", { sessionId }));
}

export function pickAskModel(model: ModelRef | null): void {
	const sessionId = useAsk.getState().sessionId;
	if (sessionId) void call((c) => c.rpc("ask.model", { sessionId, model }));
}

export async function clearAsk(): Promise<void> {
	const { sessionId, state } = useAsk.getState();
	if (!sessionId || !state?.turns.length) return;
	const count = state.turns.length;
	const res = await call((c) => c.rpc("ask.clear", { sessionId }));
	if (!res) return;
	const until = Date.now() + ASK_UNDO_MS;
	setAsk({ undo: { token: res.undoToken, count, until } });
	setTimeout(() => {
		if (useAsk.getState().undo?.token === res.undoToken) setAsk({ undo: null });
	}, ASK_UNDO_MS);
}

export async function undoClearAsk(): Promise<void> {
	const { sessionId, undo } = useAsk.getState();
	if (!sessionId || !undo) return;
	setAsk({ undo: null });
	await call((c) => c.rpc("ask.restore", { sessionId, undoToken: undo.token }));
}

/** Puts text in the conversation's composer as a draft (after what is already typed); it is not sent. */
export function insertIntoComposer(text: string): void {
	useStore.setState({ editorText: { text, nonce: Date.now(), append: true } });
}

/** Conversation messages after the ones an answer was based on, counting only what the user sees as messages. */
export function newMessagesSince(basedOn: number): number {
	const s = useStore.getState().session;
	if (!s) return 0;
	let n = 0;
	s.messages.forEach((m, i) => {
		if (i + s.messageOffset >= basedOn && (m.role === "user" || m.role === "assistant")) n++;
	});
	return n;
}
