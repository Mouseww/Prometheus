// Moves a Prometheus-era data directory to its Bambao place and rewrites the names stored inside it.
//
// The product used to be called Prometheus: data lived in `~/.prometheus` and a few stored values carried the old name
// (`"mode": "prometheus"` on a session's gateway choice). The new default is `~/.bambao`. On the first start after the
// update the old directory is copied across (never moved: an update that goes wrong, or a rollback to the old version,
// still finds everything where it was), the stored names are rewritten, and a marker file says it is done. The step is
// idempotent, so a start that was cut short simply runs it again.
import { cp, mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

export const DATA_DIR_NAME = ".bambao";
export const LEGACY_DATA_DIR_NAME = ".prometheus";
export const MIGRATION_MARKER = "migrated-from-prometheus.json";
export const MIGRATION_VERSION = 1;

/** Files inside the data directory that hold stored names to rewrite (relative to it). */
const REWRITTEN_FILES = ["config.json", join("sessions", "index.json")];

export interface MigrationReport {
	/** Where the process should read and write from. */
	dataDir: string;
	/** The old directory was copied to `dataDir` by this run. */
	copied: boolean;
	/** Files whose stored names this run rewrote. */
	rewritten: string[];
	/** Already migrated by an earlier run (or nothing to migrate). */
	skipped: boolean;
	/** Copying failed; `dataDir` is then the old directory, and the next start tries again. */
	error?: string;
}

export interface MigrationOptions {
	/** The directory the process wants (the new default, or one chosen through `BAMBAO_HOME`). */
	dataDir: string;
	/** The old default directory, to copy from when `dataDir` does not exist yet. Leave out when the user chose the directory. */
	legacyDir?: string;
	log?: (message: string) => void;
}

/** Where the data lives: `BAMBAO_HOME`, else the old `PROMETHEUS_HOME` (a path the user chose), else `~/.bambao`. */
export function resolveDataDir(env: NodeJS.ProcessEnv = process.env, home: string = homedir()): { dataDir: string; legacyDir?: string } {
	const chosen = env.BAMBAO_HOME || env.PROMETHEUS_HOME;
	if (chosen) return { dataDir: chosen };
	return { dataDir: join(home, DATA_DIR_NAME), legacyDir: join(home, LEGACY_DATA_DIR_NAME) };
}

const exists = (path: string): Promise<boolean> => stat(path).then(() => true, () => false);

/** Walks parsed JSON and renames the old gateway mode; returns whether anything changed. */
export function renameStoredNames(value: unknown): boolean {
	let changed = false;
	const walk = (node: unknown): void => {
		if (Array.isArray(node)) return node.forEach(walk);
		if (!node || typeof node !== "object") return;
		const record = node as Record<string, unknown>;
		if (record.mode === "prometheus") {
			record.mode = "bambao";
			changed = true;
		}
		Object.values(record).forEach(walk);
	};
	walk(value);
	return changed;
}

async function rewriteFile(path: string): Promise<boolean> {
	let text: string;
	try {
		text = await readFile(path, "utf8");
	} catch {
		return false;
	}
	let parsed: unknown;
	try {
		parsed = JSON.parse(text);
	} catch {
		// Not valid JSON (hand edited, half written): leave it for the code that owns it to report.
		return false;
	}
	if (!renameStoredNames(parsed)) return false;
	const tmp = `${path}.migrating`;
	// config.json holds API keys, so the rewritten copy stays owner-only like the original.
	await writeFile(tmp, JSON.stringify(parsed, null, 2), { mode: 0o600 });
	await rename(tmp, path);
	return true;
}

/** Brings the data directory up to date. Never throws: a failed copy falls back to the old directory. */
export async function migrateLegacyData(options: MigrationOptions): Promise<MigrationReport> {
	const { dataDir, legacyDir, log = () => undefined } = options;
	const marker = join(dataDir, MIGRATION_MARKER);
	if (await exists(marker)) return { dataDir, copied: false, rewritten: [], skipped: true };

	let copied = false;
	if (legacyDir && (await exists(legacyDir)) && !(await exists(dataDir))) {
		const staging = `${dataDir}.migrating`;
		try {
			await rm(staging, { recursive: true, force: true });
			await mkdir(dirname(dataDir), { recursive: true });
			await cp(legacyDir, staging, { recursive: true, errorOnExist: false, force: true, preserveTimestamps: true });
			await rename(staging, dataDir);
			copied = true;
			log(`Copied ${legacyDir} to ${dataDir}; the old directory is left in place.`);
		} catch (err) {
			await rm(staging, { recursive: true, force: true }).catch(() => undefined);
			const error = err instanceof Error ? err.message : String(err);
			log(`Could not copy ${legacyDir} to ${dataDir}: ${error}. Using the old directory for now.`);
			return { dataDir: legacyDir, copied: false, rewritten: [], skipped: false, error };
		}
	}

	// Nothing to migrate and nothing there yet: a first run. The next start must not treat the new directory as old data.
	if (!(await exists(dataDir))) return { dataDir, copied, rewritten: [], skipped: true };

	const rewritten: string[] = [];
	for (const file of REWRITTEN_FILES) {
		if (await rewriteFile(join(dataDir, file))) rewritten.push(file);
	}
	await writeFile(marker, JSON.stringify({ version: MIGRATION_VERSION, at: new Date().toISOString(), from: copied ? legacyDir : undefined, rewritten }, null, 2));
	return { dataDir, copied, rewritten, skipped: false };
}
