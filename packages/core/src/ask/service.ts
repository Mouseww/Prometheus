// 问一下: answers a question about a conversation from a snapshot of its messages, with one model call that has
// no tools. The conversation itself is only read; nothing here prompts it, queues on it or writes its files.
import { randomUUID } from "node:crypto";
import { AppError, type AskState, type AskThread, type AskTurn, type ChatMessage, type ModelRef, type SessionEvent } from "@prometheus/protocol";
import { renderTranscript } from "../agent/handoff.ts";
import type { AskStore } from "./store.ts";

/** The parts of a pi-ai model call this service uses; kept narrow so tests can fake it. */
export interface AskStreamEvent {
	type: string;
	delta?: string;
}
export interface AskReply {
	stopReason: string;
	errorMessage?: string;
	content: { type: string; text?: string }[];
}
export interface AskStream extends AsyncIterable<AskStreamEvent> {
	result(): Promise<AskReply>;
}
export interface AskContext {
	systemPrompt: string;
	messages: { role: "user"; content: string; timestamp: number }[];
}
export interface AskModel {
	ref: ModelRef;
	contextWindow?: number;
	/** Starts the call; must not pass any tools. */
	stream(context: AskContext, signal: AbortSignal): AskStream;
}

export interface AskDeps {
	store: AskStore;
	/** The conversation's messages right now (including a reply still being written); throws when it is not open. */
	messages(sessionId: string): readonly ChatMessage[];
	/** The model to answer with: `preferred` when it can be called, else the conversation's own, else a gateway's. */
	model(sessionId: string, preferred?: ModelRef): AskModel | undefined;
	emit(sessionId: string, event: SessionEvent): void;
}

const ANSWER_TIMEOUT_MS = 120_000;
const DEFAULT_WINDOW = 128_000;
/** Share of the model's context window the conversation may take, in characters (about 4 per token, so 50%). */
const WINDOW_CHARS_PER_TOKEN = 2;
const MAX_TRANSCRIPT_CHARS = 600_000;
const TOOL_RESULT_CHARS = 2_000;
/** Earlier questions and answers of the side thread carried into a new question. */
const THREAD_TURNS = 10;
const THREAD_ANSWER_CHARS = 4_000;

export const ASK_SYSTEM_PROMPT = [
	"You answer questions about a conversation between a user and an AI agent. The conversation is given inside <conversation>.",
	"You are a bystander: you have no tools, cannot read or change files, and cannot run commands. Do not offer to.",
	"Answer only from the conversation and general knowledge. When the conversation does not contain what is asked, say so plainly.",
	"Be brief and concrete. Reply in the language of the question.",
].join("\n");

function counted(m: ChatMessage): boolean {
	return m.role === "user" || m.role === "assistant";
}

function textOf(reply: AskReply): string {
	return reply.content.map((c) => (c.type === "text" ? (c.text ?? "") : "")).join("");
}

function clip(text: string, max: number): string {
	return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** The single user message of a question: the conversation, the side thread so far, then the question. */
export function askPrompt(messages: readonly ChatMessage[], earlier: readonly AskTurn[], question: string, contextWindow?: number): string {
	const totalChars = Math.min((contextWindow || DEFAULT_WINDOW) * WINDOW_CHARS_PER_TOKEN, MAX_TRANSCRIPT_CHARS);
	const lines = renderTranscript(messages, { totalChars, toolResultChars: TOOL_RESULT_CHARS });
	const parts = [`<conversation>\n${lines.length ? lines.join("\n") : "(the conversation has no messages yet)"}\n</conversation>`];
	const done = earlier.filter((t) => !t.pending && !t.error && t.answer).slice(-THREAD_TURNS);
	if (done.length) {
		const thread = done.map((t) => `Q: ${t.question}\nA: ${clip(t.answer, THREAD_ANSWER_CHARS)}`).join("\n\n");
		parts.push(`<earlier_questions>\n${thread}\n</earlier_questions>`);
	}
	parts.push(question);
	return parts.join("\n\n");
}

export class AskService {
	private readonly running = new Map<string, { turnId: string; controller: AbortController }>();

	private readonly deps: AskDeps;

	constructor(deps: AskDeps) {
		this.deps = deps;
	}

	state(sessionId: string): AskState {
		const thread = this.deps.store.get(sessionId);
		const model = this.deps.model(sessionId, thread.model);
		return {
			...thread,
			...(model ? { effectiveModel: model.ref } : {}),
			...(this.deps.store.unsaved(sessionId) ? { unsaved: true } : {}),
		};
	}

	private announce(sessionId: string): void {
		this.deps.emit(sessionId, { type: "ask_update", ask: this.state(sessionId) });
	}

	/** Starts answering; resolves once the question is in the thread, not when the answer is done. */
	send(sessionId: string, question: string): { turnId: string } {
		const q = question.trim();
		if (!q) throw new AppError("messageEmpty");
		if (this.running.has(sessionId)) throw new AppError("askBusy");
		const messages = this.deps.messages(sessionId);
		const thread = this.deps.store.get(sessionId);
		const model = this.deps.model(sessionId, thread.model);
		if (!model) throw new AppError("askNoModel");

		const turn: AskTurn = {
			id: randomUUID(),
			question: q,
			answer: "",
			basedOn: messages.length,
			basedOnTurns: messages.filter(counted).length,
			model: `${model.ref.provider}/${model.ref.id}`,
			at: Date.now(),
			pending: true,
		};
		const prompt = askPrompt(messages, thread.turns, q, model.contextWindow);
		this.deps.store.hold(sessionId, { ...thread, turns: [...thread.turns, turn] });
		const controller = new AbortController();
		this.running.set(sessionId, { turnId: turn.id, controller });
		this.announce(sessionId);
		void this.answer(sessionId, turn.id, model, prompt, controller);
		return { turnId: turn.id };
	}

	private async answer(sessionId: string, turnId: string, model: AskModel, prompt: string, controller: AbortController): Promise<void> {
		let text = "";
		let error: string | undefined;
		const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(ANSWER_TIMEOUT_MS)]);
		try {
			const stream = model.stream({ systemPrompt: ASK_SYSTEM_PROMPT, messages: [{ role: "user", content: prompt, timestamp: Date.now() }] }, signal);
			for await (const ev of stream) {
				if (ev.type !== "text_delta" || !ev.delta) continue;
				text += ev.delta;
				this.deps.emit(sessionId, { type: "ask_delta", turnId, delta: ev.delta });
			}
			const reply = await stream.result();
			if (reply.stopReason === "aborted") error = controller.signal.aborted ? "stopped" : "timeout";
			else if (reply.stopReason === "error") error = reply.errorMessage || "error";
			else text = textOf(reply) || text;
		} catch (err) {
			error = controller.signal.aborted ? "stopped" : signal.aborted ? "timeout" : err instanceof Error ? err.message : String(err);
		} finally {
			this.running.delete(sessionId);
		}
		this.finish(sessionId, turnId, text, error);
	}

	private finish(sessionId: string, turnId: string, answer: string, error: string | undefined): void {
		const thread = this.deps.store.get(sessionId);
		// The thread may have been cleared or the conversation deleted while the answer was written.
		if (!thread.turns.some((t) => t.id === turnId)) return;
		const turns = thread.turns.map((t) => (t.id === turnId ? { ...t, answer, pending: false, ...(error ? { error } : {}) } : t));
		this.deps.store.save(sessionId, { ...thread, turns });
		this.announce(sessionId);
	}

	abort(sessionId: string): void {
		this.running.get(sessionId)?.controller.abort();
	}

	setModel(sessionId: string, model: ModelRef | null): AskState {
		const { model: _old, ...rest } = this.deps.store.get(sessionId);
		const thread: AskThread = model ? { ...rest, model } : rest;
		this.deps.store.save(sessionId, thread);
		this.announce(sessionId);
		return this.state(sessionId);
	}

	clear(sessionId: string): { undoToken: string } {
		this.abort(sessionId);
		const undoToken = this.deps.store.clear(sessionId);
		this.announce(sessionId);
		return { undoToken };
	}

	restore(sessionId: string, undoToken: string): AskState {
		if (!this.deps.store.restore(sessionId, undoToken)) throw new AppError("askUndoExpired");
		this.announce(sessionId);
		return this.state(sessionId);
	}

	/** The conversation was deleted: stop any answer and delete the thread. */
	erase(sessionId: string): void {
		this.abort(sessionId);
		this.deps.store.erase(sessionId);
	}
}
