// Lists PI's session files without parsing all of them every time. PI's own `SessionManager.listAll()` reads every
// line of every transcript (hundreds of MB for a heavy user), and the host asks for the list on startup and on every
// run start/settle. Here a file is parsed once and again only when its size or mtime changes; the summaries are also
// kept on disk, so a restart does not start from zero either.
import { createReadStream } from "node:fs";
import { mkdir, open, readdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import type { NativeSessionInfo } from "../types.ts";

interface CacheEntry {
	mtimeMs: number;
	size: number;
	/** Working folder from the header line, known before (or without) parsing the whole file. */
	cwd?: string;
	/** undefined: only the header was read so far; null: not a session file, remembered so it is not read again. */
	info?: (Omit<NativeSessionInfo, "ref"> & { id: string }) | null;
}

interface CacheFile {
	version: 1;
	files: Record<string, CacheEntry>;
}

const CONCURRENCY = 16;

/** Same fields and rules as PI's own listing (`modified` is the last user/assistant message, else the header time, else the mtime). */
async function parseSession(path: string, mtime: Date): Promise<NonNullable<CacheEntry["info"]> | null> {
	let header: { id?: unknown; cwd?: unknown; timestamp?: unknown } | null = null;
	let messageCount = 0;
	let firstMessage = "";
	let name: string | undefined;
	let lastActivity: number | undefined;
	const stream = createReadStream(path, { encoding: "utf8" });
	try {
		const rl = createInterface({ input: stream, crlfDelay: Infinity });
		for await (const line of rl) {
			if (!line.trim()) continue;
			let entry: any;
			try {
				entry = JSON.parse(line);
			} catch {
				continue;
			}
			if (!entry) continue;
			if (!header) {
				if (entry.type !== "session") return null;
				header = entry;
				continue;
			}
			if (entry.type === "session_info") name = typeof entry.name === "string" ? entry.name.trim() || undefined : undefined;
			if (entry.type !== "message") continue;
			messageCount++;
			const message = entry.message;
			if (!message || typeof message.role !== "string" || !("content" in message)) continue;
			if (message.role !== "user" && message.role !== "assistant") continue;
			const at = typeof message.timestamp === "number" ? message.timestamp : new Date(entry.timestamp).getTime();
			if (!Number.isNaN(at)) lastActivity = Math.max(lastActivity ?? 0, at);
			if (!firstMessage && message.role === "user") {
				const c = message.content;
				const text = typeof c === "string" ? c : Array.isArray(c) ? c.filter((b: any) => b?.type === "text").map((b: any) => b.text).join(" ") : "";
				if (text) firstMessage = text;
			}
		}
	} finally {
		stream.destroy();
	}
	if (!header || typeof header.id !== "string") return null;
	const headerTime = typeof header.timestamp === "string" ? new Date(header.timestamp).getTime() : Number.NaN;
	const modified = lastActivity && lastActivity > 0 ? new Date(lastActivity) : !Number.isNaN(headerTime) ? new Date(headerTime) : mtime;
	const created = Number.isNaN(headerTime) ? mtime : new Date(headerTime);
	return {
		id: header.id,
		...(name ? { name } : {}),
		cwd: typeof header.cwd === "string" ? header.cwd : "",
		created: created.toISOString(),
		modified: modified.toISOString(),
		messageCount,
		firstMessage: firstMessage || "(no messages)",
	};
}

/** The first line of a session file: its working folder, or undefined when it cannot be read as a header (then the caller parses the file). */
async function readHeader(path: string): Promise<{ cwd: string; session: boolean } | undefined> {
	try {
		const fh = await open(path, "r");
		try {
			const buf = Buffer.alloc(16384);
			const { bytesRead } = await fh.read(buf, 0, buf.length, 0);
			const text = buf.toString("utf8", 0, bytesRead);
			const nl = text.indexOf(String.fromCharCode(10));
			if (nl < 0 && bytesRead === buf.length) return undefined;
			const first = (nl < 0 ? text : text.slice(0, nl)).trim();
			if (!first) return { cwd: "", session: false };
			const h = JSON.parse(first);
			if (h?.type !== "session" || typeof h.id !== "string") return { cwd: "", session: false };
			return { cwd: typeof h.cwd === "string" ? h.cwd : "", session: true };
		} finally {
			await fh.close();
		}
	} catch {
		return undefined;
	}
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
	const out = new Array<R>(items.length);
	let next = 0;
	await Promise.all(
		Array.from({ length: Math.min(limit, items.length) }, async () => {
			while (next < items.length) {
				const i = next++;
				out[i] = await fn(items[i]!);
			}
		}),
	);
	return out;
}

export class SessionScanner {
	private files = new Map<string, CacheEntry>();
	private loaded = false;

	private readonly sessionsDir: string;
	private readonly cacheFile: string;

	constructor(sessionsDir: string, cacheFile: string) {
		this.sessionsDir = sessionsDir;
		this.cacheFile = cacheFile;
	}

	private async loadCache(): Promise<void> {
		if (this.loaded) return;
		this.loaded = true;
		try {
			const data = JSON.parse(await readFile(this.cacheFile, "utf8")) as CacheFile;
			if (data?.version === 1 && data.files) this.files = new Map(Object.entries(data.files));
		} catch {
			// No cache yet or a damaged one: everything is parsed once.
		}
	}

	private saving: Promise<void> = Promise.resolve();

	private saveCache(): Promise<void> {
		// Scans for different workspaces can overlap: one write at a time, or they fight over the temp file.
		this.saving = this.saving.then(() => this.writeCache());
		return this.saving;
	}

	private async writeCache(): Promise<void> {
		try {
			await mkdir(dirname(this.cacheFile), { recursive: true });
			const tmp = `${this.cacheFile}.tmp`;
			await writeFile(tmp, JSON.stringify({ version: 1, files: Object.fromEntries(this.files) } satisfies CacheFile));
			await rename(tmp, this.cacheFile);
		} catch {
			// The cache is an optimisation only.
		}
	}

	/** A session's file path from its id alone (PI names files `<time>_<id>.jsonl`): lets a chat open without listing anything. */
	async findPath(id: string): Promise<string | undefined> {
		if (!/^[\w-]+$/.test(id)) return undefined;
		try {
			for (const e of await readdir(this.sessionsDir, { withFileTypes: true })) {
				if (!e.isDirectory() && !e.isSymbolicLink()) continue;
				const dir = join(this.sessionsDir, e.name);
				const hit = (await readdir(dir).catch(() => [] as string[])).find((f) => f.endsWith(`_${id}.jsonl`));
				if (hit) return join(dir, hit);
			}
		} catch {
			// No sessions folder yet.
		}
		return undefined;
	}

	/** Every session file, by folder listing alone (nothing is read). */
	async listPaths(): Promise<string[]> {
		let dirs: string[];
		try {
			dirs = (await readdir(this.sessionsDir, { withFileTypes: true })).filter((e) => e.isDirectory() || e.isSymbolicLink()).map((e) => join(this.sessionsDir, e.name));
		} catch {
			return [];
		}
		const listed = await mapLimit(dirs, 64, async (dir) => (await readdir(dir).catch(() => [] as string[])).filter((f) => f.endsWith(".jsonl")).map((f) => join(dir, f)));
		return listed.flat();
	}

	/**
	 * Lists sessions, parsing only what the caller wants.
	 * - `since` (ms): files not written since then are skipped (a file's mtime is never earlier than its last message).
	 * - `match`: only sessions whose working folder it accepts are parsed; the others cost one read of the header line, once.
	 * - `keep` (paths): always listed, whatever the other two say.
	 */
	async scan(opts: { since?: number; match?: (cwd: string) => boolean; keep?: ReadonlySet<string> } = {}): Promise<NativeSessionInfo[]> {
		const { since, match, keep } = opts;
		await this.loadCache();
		let dirs: string[];
		try {
			dirs = (await readdir(this.sessionsDir, { withFileTypes: true })).filter((e) => e.isDirectory() || e.isSymbolicLink()).map((e) => join(this.sessionsDir, e.name));
		} catch {
			return [];
		}
		const listed = await mapLimit(dirs, 64, async (dir) => {
			try {
				return (await readdir(dir)).filter((f) => f.endsWith(".jsonl")).map((f) => join(dir, f));
			} catch {
				return [] as string[];
			}
		});
		const paths = listed.flat();
		const stats = await mapLimit(paths, 64, (p) => stat(p).then((s) => ({ path: p, mtimeMs: s.mtimeMs, size: s.size, mtime: s.mtime }), () => null));
		let changed = false;
		const seen = new Set<string>();
		const wanted: string[] = [];
		await mapLimit(
			stats.filter((x): x is NonNullable<typeof x> => !!x),
			CONCURRENCY,
			async (f) => {
				seen.add(f.path);
				const kept = keep?.has(f.path) ?? false;
				if (since !== undefined && f.mtimeMs < since && !kept) return;
				let entry = this.files.get(f.path);
				if (entry && (entry.mtimeMs !== f.mtimeMs || entry.size !== f.size)) entry = undefined;
				if (!kept && match) {
					if (!entry) {
						const head = await readHeader(f.path);
						if (head !== undefined) {
							entry = { mtimeMs: f.mtimeMs, size: f.size, cwd: head.cwd, info: head.session ? undefined : null };
							this.files.set(f.path, entry);
							changed = true;
						}
					}
					if (entry?.info === null) return;
					if (entry?.cwd !== undefined && !match(entry.cwd)) return;
				}
				if (!entry || entry.info === undefined) {
					let info: CacheEntry["info"];
					try {
						info = await parseSession(f.path, f.mtime);
					} catch {
						// Unreadable right now (being written, locked): not cached, so the next scan tries again.
						return;
					}
					entry = { mtimeMs: f.mtimeMs, size: f.size, ...(info ? { cwd: info.cwd } : {}), info };
					this.files.set(f.path, entry);
					changed = true;
				}
				if (entry.info && (kept || !match || match(entry.info.cwd))) wanted.push(f.path);
			},
		);
		for (const path of [...this.files.keys()]) {
			if (!seen.has(path)) {
				this.files.delete(path);
				changed = true;
			}
		}
		const result: NativeSessionInfo[] = [];
		for (const path of wanted) {
			const info = this.files.get(path)?.info;
			if (!info) continue;
			const { id, ...rest } = info;
			result.push({ ref: { runtime: "pi", id, nativeId: id, path }, ...rest });
		}
		if (changed) await this.saveCache();
		return result.sort((a, b) => b.modified.localeCompare(a.modified));
	}
}
