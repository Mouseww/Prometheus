import { mkdir, open, readFile, rename, stat, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import type { UsageStats, UsageTotals } from "@bambao/protocol";

const empty = (): UsageTotals => ({ input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0, requests: 0 });

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);

/** One provider-reported usage entry, reduced to what the statistics need: [time ms, provider, model, input, output, reasoning, cacheRead, cacheWrite, cost]. */
type Record9 = [number, string, string, number, number, number, number, number, number];

const R_AT = 0, R_PROVIDER = 1, R_MODEL = 2, R_INPUT = 3, R_OUTPUT = 4, R_REASONING = 5, R_CACHE_READ = 6, R_CACHE_WRITE = 7, R_COST = 8;

function add(into: UsageTotals, r: Record9): void {
	into.input += r[R_INPUT];
	into.output += r[R_OUTPUT];
	into.reasoning = (into.reasoning ?? 0) + r[R_REASONING];
	into.cacheRead += r[R_CACHE_READ];
	into.cacheWrite += r[R_CACHE_WRITE];
	into.cost += r[R_COST];
	into.requests += 1;
}

const localDay = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

interface FileEntry {
	mtimeMs: number;
	size: number;
	/** Bytes of the file already read: the session files only grow, so the next read starts here. */
	end: number;
	/** Hex of the (up to) 64 bytes just before `end`: when they changed, the file was rewritten and is read again from the start. */
	tail: string;
	records: Record9[];
}

interface CacheFile {
	version: 1;
	files: Record<string, FileEntry>;
}

const NL = 0x0a;
const USAGE = Buffer.from('"usage"');
const TAIL = 64;
/** Bytes read and searched between two turns of the event loop. */
const SLICE = 1024 * 1024;

function toRecord(line: string): Record9 | undefined {
	let entry: { timestamp?: string; message?: Record<string, unknown>; usage?: Record<string, unknown>; provider?: string; model?: string };
	try {
		entry = JSON.parse(line);
	} catch {
		return undefined;
	}
	const msg = entry.message;
	const isAssistant = msg?.role === "assistant";
	const usage = (isAssistant ? msg.usage : entry.usage) as Record<string, unknown> | undefined;
	if (!usage || typeof usage !== "object") return undefined;
	const at = new Date(entry.timestamp ?? 0).getTime();
	if (Number.isNaN(at)) return undefined;
	return [
		at,
		String((isAssistant ? msg.provider : entry.provider) ?? "unknown"),
		String((isAssistant ? msg.model : entry.model) ?? "unknown"),
		num(usage.input),
		num(usage.output),
		num(usage.reasoning),
		num(usage.cacheRead),
		num(usage.cacheWrite),
		num((usage.cost as { total?: unknown } | undefined)?.total),
	];
}

/**
 * Finds the usage entries in a chunk of a session file without decoding it: a transcript is mostly message bodies
 * (screenshots as base64 can be megabytes per line), so only the few lines that mention usage are turned into text.
 * Returns the entries and how many bytes of the chunk are done (a last line without its newline may still be growing).
 */
function scan(buf: Buffer): { records: Record9[]; used: number } {
	const records: Record9[] = [];
	let from = 0;
	let trailingDone = false;
	while (true) {
		const hit = buf.indexOf(USAGE, from);
		if (hit < 0) break;
		const start = buf.lastIndexOf(NL, hit) + 1;
		const nl = buf.indexOf(NL, hit);
		const stop = nl < 0 ? buf.length : nl;
		const record = toRecord(buf.toString("utf8", start, stop));
		// A last line that does not parse yet is half-written: leave it for the next read.
		if (nl < 0 && !record) return { records, used: start };
		if (record) records.push(record);
		if (nl < 0) trailingDone = true;
		from = stop + 1;
	}
	// Past the last newline only a line that was complete enough to count is done; anything else is read again later.
	return { records, used: trailingDone ? buf.length : buf.lastIndexOf(NL) + 1 };
}


/**
 * Provider-reported usage over session files. Each file is read once and then only for what was appended since: the
 * result per file is kept in memory and (with `cacheFile`) on disk, so a statistics request costs a few `stat` calls
 * and a sum instead of reading hundreds of megabytes again.
 */
export class UsageIndex {
	private files = new Map<string, FileEntry>();
	private loaded = false;
	private saving: Promise<void> = Promise.resolve();
	private readonly cacheFile: string | undefined;

	constructor(cacheFile?: string) {
		this.cacheFile = cacheFile;
	}

	private async load(): Promise<void> {
		if (this.loaded) return;
		this.loaded = true;
		if (!this.cacheFile) return;
		try {
			const data = JSON.parse(await readFile(this.cacheFile, "utf8")) as CacheFile;
			if (data?.version === 1 && data.files) this.files = new Map(Object.entries(data.files));
		} catch {
			// No cache yet or a damaged one: every file is read once.
		}
	}

	private save(): Promise<void> {
		const file = this.cacheFile;
		if (!file) return Promise.resolve();
		this.saving = this.saving.then(async () => {
			try {
				await mkdir(dirname(file), { recursive: true });
				// Serialised in pieces with the event loop handed back between them: one JSON.stringify of every file's entries stalls it.
				const parts: string[] = [];
				let n = 0;
				for (const [path, entry] of [...this.files]) {
					parts.push(`${JSON.stringify(path)}:${JSON.stringify(entry)}`);
					if (++n % 25 === 0) await new Promise<void>((resolve) => setImmediate(resolve));
				}
				const tmp = `${file}.tmp`;
				await writeFile(tmp, `{"version":1,"files":{${parts.join(",")}}}`);
				await rename(tmp, file);
			} catch {
				// The cache is an optimisation only.
			}
		});
		return this.saving;
	}

	/** Brings one file up to date; resolves to whether anything changed. */
	private async refresh(path: string): Promise<boolean> {
		let st;
		try {
			st = await stat(path);
		} catch {
			return this.files.delete(path);
		}
		let entry = this.files.get(path);
		if (entry && entry.mtimeMs === st.mtimeMs && entry.size === st.size) return false;
		let fh;
		try {
			fh = await open(path, "r");
		} catch {
			return false;
		}
		try {
			let base = 0;
			if (entry && st.size >= entry.end && entry.end > 0) {
				// Appended to: check that what was read before is still what is there.
				const n = Math.min(TAIL, entry.end);
				const probe = Buffer.alloc(n);
				await fh.read(probe, 0, n, entry.end - n);
				if (probe.toString("hex") === entry.tail) base = entry.end;
			}
			if (base === 0) entry = undefined;
			// Read in slices and hand the event loop back after each: a 30 MB transcript read and searched in one go blocks
			// every other request (opening a chat, listing files) for as long as that takes.
			const records: Record9[] = [];
			let pos = base;
			let carry: Buffer = Buffer.alloc(0);
			let end = base;
			while (pos < st.size) {
				const want = Math.min(SLICE, st.size - pos);
				const buf = Buffer.allocUnsafe(want);
				let got = 0;
				while (got < want) {
					const { bytesRead } = await fh.read(buf, got, want - got, pos + got);
					if (bytesRead === 0) break;
					got += bytesRead;
				}
				if (got === 0) break;
				pos += got;
				const chunk = carry.length ? Buffer.concat([carry, buf.subarray(0, got)]) : buf.subarray(0, got);
				const last = pos >= st.size;
				const r = scan(chunk);
				records.push(...r.records);
				// Complete lines are done; the rest is carried into the next slice (at the end of the file it stays for the next read).
				end = pos - (chunk.length - r.used);
				carry = last ? Buffer.alloc(0) : chunk.subarray(r.used);
				if (!last) await new Promise<void>((resolve) => setImmediate(resolve));
			}
			// The tail check needs the bytes just before `end`.
			const n = Math.min(TAIL, end);
			const probe = Buffer.alloc(n);
			if (n > 0) await fh.read(probe, 0, n, end - n);
			const tail = probe.toString("hex");
			this.files.set(path, { mtimeMs: st.mtimeMs, size: st.size, end, tail, records: entry ? [...entry.records, ...records] : records });
			return true;
		} catch {
			return false;
		} finally {
			await fh.close();
		}
	}

	/** Sums usage over `files`; entries older than `days` (0 = all) are skipped. */
	async collect(files: string[], days: number, now = new Date()): Promise<UsageStats> {
		await this.load();
		const since = days > 0 ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - days + 1).getTime() : 0;
		let changed = false;
		const queue = [...files];
		await Promise.all(
			Array.from({ length: Math.min(4, queue.length) }, async () => {
				while (queue.length) if (await this.refresh(queue.pop()!)) changed = true;
			}),
		);
		const wanted = new Set(files);
		for (const path of [...this.files.keys()]) {
			if (!wanted.has(path) && this.cacheFile) {
				this.files.delete(path);
				changed = true;
			}
		}

		const totals = empty();
		const models = new Map<string, UsageTotals & { provider: string; model: string }>();
		const daily = new Map<string, UsageTotals & { date: string }>();
		const dayOf = new Map<number, string>();
		let sessions = 0;
		let visited = 0;
		for (const path of files) {
			// Summing a few hundred thousand entries is quick, but not free: give other requests a turn now and then.
			if (++visited % 40 === 0) await new Promise<void>((resolve) => setImmediate(resolve));
			let touched = false;
			for (const r of this.files.get(path)?.records ?? []) {
				if (r[R_AT] < since) continue;
				const key = `${r[R_PROVIDER]}/${r[R_MODEL]}`;
				// Entries of a session cluster in time: the date string is built once per distinct quarter hour (every UTC offset is a multiple of one).
				const bucket = r[R_AT] - (r[R_AT] % 900000);
				let day = dayOf.get(bucket);
				if (day === undefined) {
					day = localDay(new Date(r[R_AT]));
					dayOf.set(bucket, day);
				}
				const m = models.get(key) ?? { ...empty(), provider: r[R_PROVIDER], model: r[R_MODEL] };
				const d = daily.get(day) ?? { ...empty(), date: day };
				add(totals, r);
				add(m, r);
				add(d, r);
				models.set(key, m);
				daily.set(day, d);
				touched = true;
			}
			if (touched) sessions += 1;
		}
		if (changed) void this.save();

		return {
			days,
			sessions,
			totals,
			byModel: [...models.values()].sort((a, b) => b.cost - a.cost || b.input + b.output - (a.input + a.output)),
			byDay: [...daily.values()].sort((a, b) => a.date.localeCompare(b.date)),
		};
	}
}

/** One-off sum over session JSONL files, without a cache. */
export function collectUsage(files: string[], days: number, now = new Date()): Promise<UsageStats> {
	return new UsageIndex().collect(files, days, now);
}
