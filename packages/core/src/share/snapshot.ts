// Snapshot sharing: a chat (and optionally its working folder) packed into one file the other person imports and
// continues on their own machine. Nothing stays connected: no grant, no credential, no way to take it back.
import { execFile } from "node:child_process";
import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { promisify } from "node:util";
import { gunzipSync, gzipSync } from "node:zlib";
import { AppError, type ChatMessage, type SnapshotBundle, type SnapshotFile } from "@prometheus/protocol";

const exec = promisify(execFile);

export const SNAPSHOT_VERSION = 1;
/** Total bytes of files in one snapshot (before compression) and the largest single file. */
export const SNAPSHOT_MAX_FILES_BYTES = 15 * 1024 * 1024;
export const SNAPSHOT_MAX_FILE_BYTES = 2 * 1024 * 1024;
export const SNAPSHOT_MAX_FILE_COUNT = 5000;
/** What an incoming file may unpack to; guards against a small file that expands without bound. */
const MAX_UNPACKED_BYTES = 64 * 1024 * 1024;

/** Folders that are rebuilt or fetched, never worth carrying. Used when the folder is not a git checkout. */
const SKIP_DIRS = new Set([".git", "node_modules", "dist", "build", ".next", ".venv", "venv", "__pycache__", "target", ".cache", ".turbo"]);

const SECRET_NAMES = [/^\.env(\..*)?$/i, /^\.npmrc$/i, /^\.pypirc$/i, /^\.netrc$/i, /^id_(rsa|dsa|ecdsa|ed25519)(\.pub)?$/i, /^credentials(\..*)?$/i, /^secrets?(\..*)?$/i, /\.(pem|key|pfx|p12|keystore|jks)$/i];
const SECRET_DIRS = new Set([".ssh", ".aws", ".gnupg", ".kube"]);

/** Whether a path (relative, any separator) looks like it holds a credential and must stay on this machine. */
export function isSecretPath(path: string): boolean {
	const parts = path.split(/[\\/]/).filter(Boolean);
	if (parts.some((p) => SECRET_DIRS.has(p))) return true;
	const name = parts[parts.length - 1] ?? "";
	return SECRET_NAMES.some((re) => re.test(name));
}

async function gitFiles(dir: string): Promise<string[] | undefined> {
	try {
		const { stdout } = await exec("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: dir, maxBuffer: 64 * 1024 * 1024, windowsHide: true });
		return stdout.split("\0").filter(Boolean);
	} catch {
		return undefined;
	}
}

async function walk(dir: string, base = dir, out: string[] = []): Promise<string[]> {
	for (const entry of await readdir(dir, { withFileTypes: true })) {
		if (out.length > SNAPSHOT_MAX_FILE_COUNT * 4) break;
		if (entry.isDirectory()) {
			if (!SKIP_DIRS.has(entry.name)) await walk(join(dir, entry.name), base, out);
		} else if (entry.isFile()) out.push(relative(base, join(dir, entry.name)).split(sep).join("/"));
	}
	return out;
}

export interface CollectedFiles {
	files: SnapshotFile[];
	/** Files left out: credentials, over the size limits, or unreadable. */
	skipped: { path: string; reason: "secret" | "tooLarge" | "limit" | "unreadable" }[];
}

/**
 * The working folder's files: tracked and untracked-but-not-ignored when it is a git checkout, otherwise a walk that
 * skips build output. Credentials never go in. Stops at the size and count limits and reports what it left out.
 */
export async function collectFiles(dir: string): Promise<CollectedFiles> {
	const names = ((await gitFiles(dir)) ?? (await walk(dir))).map((p) => p.split(sep).join("/")).sort();
	const files: SnapshotFile[] = [];
	const skipped: CollectedFiles["skipped"] = [];
	let total = 0;
	for (const path of names) {
		if (isSecretPath(path)) {
			skipped.push({ path, reason: "secret" });
			continue;
		}
		if (files.length >= SNAPSHOT_MAX_FILE_COUNT || total >= SNAPSHOT_MAX_FILES_BYTES) {
			skipped.push({ path, reason: "limit" });
			continue;
		}
		try {
			const full = join(dir, path);
			const info = await stat(full);
			if (!info.isFile()) continue;
			if (info.size > SNAPSHOT_MAX_FILE_BYTES || total + info.size > SNAPSHOT_MAX_FILES_BYTES) {
				skipped.push({ path, reason: "tooLarge" });
				continue;
			}
			files.push({ path, data: (await readFile(full)).toString("base64") });
			total += info.size;
		} catch {
			skipped.push({ path, reason: "unreadable" });
		}
	}
	return { files, skipped };
}

/** Gzipped JSON, base64, so the bundle travels as one string over the RPC channel and saves as one file. */
export function packBundle(bundle: SnapshotBundle): string {
	return gzipSync(Buffer.from(JSON.stringify(bundle), "utf8")).toString("base64");
}

const invalid = () => new AppError("snapshotInvalid");

/** Reads and validates a packed bundle. Anything malformed, from a newer format, or too big throws `snapshotInvalid`. */
export function unpackBundle(data: string): SnapshotBundle {
	let raw: unknown;
	try {
		raw = JSON.parse(gunzipSync(Buffer.from(data, "base64"), { maxOutputLength: MAX_UNPACKED_BYTES }).toString("utf8"));
	} catch {
		throw invalid();
	}
	if (!raw || typeof raw !== "object") throw invalid();
	const b = raw as Partial<SnapshotBundle>;
	if (b.v !== SNAPSHOT_VERSION || !Array.isArray(b.messages)) throw invalid();
	const files: SnapshotFile[] = [];
	for (const f of Array.isArray(b.files) ? b.files : []) {
		if (!f || typeof f.path !== "string" || typeof f.data !== "string") throw invalid();
		files.push({ path: f.path, data: f.data });
	}
	return {
		v: SNAPSHOT_VERSION,
		...(typeof b.name === "string" ? { name: b.name } : {}),
		createdAt: typeof b.createdAt === "number" ? b.createdAt : 0,
		...(typeof b.from === "string" ? { from: b.from } : {}),
		messages: b.messages as ChatMessage[],
		files,
	};
}

/** A path from a bundle, resolved inside `root`; absolute paths, `..` and drive tricks are refused. */
export function safeJoin(root: string, path: string): string {
	if (!path || isAbsolute(path) || /^[A-Za-z]:/.test(path) || path.includes("\0")) throw invalid();
	const base = resolve(root);
	const full = resolve(base, path);
	if (full !== base && !full.startsWith(base + sep)) throw invalid();
	return full;
}

/** Writes the bundle's files under `root`, never overwriting a file that is already there. Returns how many were written. */
export async function writeFiles(root: string, files: readonly SnapshotFile[]): Promise<number> {
	// Resolve every path first: one bad path must not leave a half-written folder.
	const targets = files.map((f) => ({ full: safeJoin(root, f.path), data: f.data }));
	let written = 0;
	for (const { full, data } of targets) {
		try {
			await stat(full);
			continue;
		} catch {}
		await mkdir(dirname(full), { recursive: true });
		await writeFile(full, Buffer.from(data, "base64"));
		written++;
	}
	return written;
}

/** A folder-safe name for the imported snapshot. */
export function snapshotSlug(name: string | undefined): string {
	const slug = (name ?? "").replace(/[^\p{L}\p{N}._-]+/gu, "-").replace(/^-+|-+$/g, "").slice(0, 40);
	return slug || "snapshot";
}

/** Saves the packed bundle as `<slug>.psnap` in `dir`, picking `<slug>-2.psnap` and so on rather than replacing a file. Returns the path. */
export async function saveSnapshotFile(dir: string, slug: string, data: string): Promise<string> {
	await mkdir(dir, { recursive: true });
	for (let n = 1; n < 1000; n++) {
		const path = join(dir, `${slug}${n === 1 ? "" : `-${n}`}.psnap`);
		try {
			await writeFile(path, data, { flag: "wx" });
			return path;
		} catch (err) {
			if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
		}
	}
	throw new AppError("generic");
}
