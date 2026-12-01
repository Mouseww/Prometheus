// 问一下: one file per conversation under {dataDir}/sessions/ask/. Never the conversation's own session file.
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ASK_UNDO_MS, type AskThread, type AskTurn } from "@prometheus/protocol";

const FILE_VERSION = 1;

interface AskFile extends AskThread {
	version: number;
}

interface Cleared {
	sessionId: string;
	thread: AskThread;
	timer: ReturnType<typeof setTimeout>;
}

const EMPTY: AskThread = { turns: [] };

/** Session ids are uuids; anything else is made safe for a file name rather than trusted. */
function fileName(sessionId: string): string {
	return `${sessionId.replace(/[^A-Za-z0-9_-]/g, "_")}.json`;
}

function isTurn(v: unknown): v is AskTurn {
	const t = v as AskTurn;
	return !!t && typeof t.id === "string" && typeof t.question === "string" && typeof t.answer === "string" && typeof t.at === "number";
}

function parse(text: string): AskThread | undefined {
	const data = JSON.parse(text) as Partial<AskFile>;
	if (data?.version !== FILE_VERSION || !Array.isArray(data.turns)) return undefined;
	// A turn still pending on disk belongs to a run that ended mid-answer; it never finished, so it is dropped.
	const turns = data.turns.filter(isTurn).filter((t) => !t.pending);
	return data.model ? { turns, model: data.model } : { turns };
}

export class AskStore {
	private readonly cache = new Map<string, AskThread>();
	private readonly cleared = new Map<string, Cleared>();
	private readonly failed = new Set<string>();

	private readonly dir: () => string;
	private readonly undoMs: number;

	constructor(dir: () => string, undoMs = ASK_UNDO_MS) {
		this.dir = dir;
		this.undoMs = undoMs;
	}

	private path(sessionId: string): string {
		return join(this.dir(), fileName(sessionId));
	}

	/** The thread of a conversation; read from disk once. A file that cannot be read is kept aside as `.bad`. */
	get(sessionId: string): AskThread {
		const hit = this.cache.get(sessionId);
		if (hit) return hit;
		const file = this.path(sessionId);
		let thread = EMPTY;
		if (existsSync(file)) {
			try {
				thread = parse(readFileSync(file, "utf8")) ?? this.quarantine(file);
			} catch {
				thread = this.quarantine(file);
			}
		}
		this.cache.set(sessionId, thread);
		return thread;
	}

	private quarantine(file: string): AskThread {
		try {
			renameSync(file, `${file}.bad`);
		} catch {
			// Leaving the file in place only means it is tried again next start.
		}
		return EMPTY;
	}

	/** Replaces the thread in memory only (an answer being written). */
	hold(sessionId: string, thread: AskThread): void {
		this.cache.set(sessionId, thread);
	}

	/** Replaces the thread and writes it. Returns false when it could not be written; it is still kept in memory. */
	save(sessionId: string, thread: AskThread): boolean {
		this.cache.set(sessionId, thread);
		const file = this.path(sessionId);
		const body: AskFile = { version: FILE_VERSION, ...thread, turns: thread.turns.filter((t) => !t.pending) };
		try {
			mkdirSync(this.dir(), { recursive: true });
			const tmp = `${file}.tmp`;
			writeFileSync(tmp, JSON.stringify(body));
			renameSync(tmp, file);
			this.failed.delete(sessionId);
			return true;
		} catch (err) {
			console.warn(`[prometheus] ask thread not saved: ${err instanceof Error ? err.message : String(err)}`);
			this.failed.add(sessionId);
			return false;
		}
	}

	/** True when the last write of this thread failed. */
	unsaved(sessionId: string): boolean {
		return this.failed.has(sessionId);
	}

	/** Empties the thread (keeping the chosen model) and returns a token that restores it within the undo window. */
	clear(sessionId: string): string {
		const before = this.get(sessionId);
		const token = randomUUID();
		const timer = setTimeout(() => this.cleared.delete(token), this.undoMs);
		timer.unref?.();
		this.cleared.set(token, { sessionId, thread: before, timer });
		this.save(sessionId, before.model ? { turns: [], model: before.model } : { turns: [] });
		return token;
	}

	/** Puts a cleared thread back, ahead of anything asked since. Undefined when the token is unknown or expired. */
	restore(sessionId: string, token: string): AskThread | undefined {
		const entry = this.cleared.get(token);
		if (!entry || entry.sessionId !== sessionId) return undefined;
		clearTimeout(entry.timer);
		this.cleared.delete(token);
		const now = this.get(sessionId);
		const thread: AskThread = { ...now, turns: [...entry.thread.turns, ...now.turns] };
		this.save(sessionId, thread);
		return thread;
	}

	/** Forgets the thread and deletes its file (the conversation was deleted). */
	erase(sessionId: string): void {
		this.cache.delete(sessionId);
		this.failed.delete(sessionId);
		for (const [token, entry] of this.cleared) {
			if (entry.sessionId !== sessionId) continue;
			clearTimeout(entry.timer);
			this.cleared.delete(token);
		}
		rmSync(this.path(sessionId), { force: true });
	}
}
