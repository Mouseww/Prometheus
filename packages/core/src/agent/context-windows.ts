import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

/**
 * Context windows that runtimes reported after a turn, remembered per model.
 *
 * Claude Code, Codex and ACP agents only say how large their window is once a turn has run. A chat opened from history
 * has not run one yet, so without this it would show a guess (200k) until the first message. The last size the same
 * model reported is a far better preload.
 */
export class WindowMemory {
	private known: Readonly<Record<string, number>> | undefined;

	private readonly file: string;

	constructor(file: string) {
		this.file = file;
	}

	get(provider: string, model: string): number | undefined {
		const n = this.load()[key(provider, model)];
		return typeof n === "number" && n > 0 ? n : undefined;
	}

	/** Remembers a reported window; writes the file only when the value changed. */
	set(provider: string, model: string, window: number): void {
		if (!(window > 0)) return;
		const k = key(provider, model);
		const size = Math.floor(window);
		const current = this.load();
		if (current[k] === size) return;
		this.known = { ...current, [k]: size };
		try {
			mkdirSync(dirname(this.file), { recursive: true });
			writeFileSync(this.file, JSON.stringify(this.known));
		} catch {
			/* losing the memory only costs the preload on the next open */
		}
	}

	private load(): Readonly<Record<string, number>> {
		if (this.known) return this.known;
		try {
			const parsed: unknown = JSON.parse(readFileSync(this.file, "utf8"));
			this.known = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, number>) : {};
		} catch {
			this.known = {};
		}
		return this.known;
	}
}

const key = (provider: string, model: string): string => `${provider}/${model}`;

const memories = new Map<string, WindowMemory>();

/** One shared memory per data directory, so every chat reads and updates the same sizes. */
export function windowMemory(dataDir: string): WindowMemory {
	const file = join(dataDir, "context-windows.json");
	let memory = memories.get(file);
	if (!memory) {
		memory = new WindowMemory(file);
		memories.set(file, memory);
	}
	return memory;
}
