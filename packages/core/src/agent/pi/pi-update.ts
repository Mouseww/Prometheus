// Whether a newer PI agent is published that this Bambao can run. Bambao depends on PI as a `^` range, so any newer
// release of the same major line works with this build; a new major needs a new Bambao. The desktop shell installs PI
// into its own folder (runtimes.json `pi-agent`), and reinstalling it there picks up the newest release of the line.
import type { PiUpdateInfo } from "@prometheus/protocol";
import { compareVersions, runNpmWithFallback } from "../install.ts";

/** The package whose version is PI's version (the others are released in lockstep). */
export const PI_PACKAGE = "@earendil-works/pi-coding-agent";
/** The PI major line this build is written against; kept equal to the `^` range in packages/core/package.json by a test. */
export const PI_MAJOR = 1;

const TTL_MS = 60 * 60_000;
let cache: { at: number; value: Promise<string[]> } | undefined;

/** Newest release (no pre-release) of `major` among `versions`. */
export function newestInMajor(versions: readonly string[], major: number): string | undefined {
	return versions
		.filter((v) => /^\d+\.\d+\.\d+$/.test(v) && Number(v.split(".")[0]) === major)
		.reduce<string | undefined>((best, v) => (!best || compareVersions(v, best) > 0 ? v : best), undefined);
}

/** Every published version of PI, from the user's registry or the mirror; cached for an hour. */
function publishedVersions(refresh: boolean): Promise<string[]> {
	if (cache && !refresh && Date.now() - cache.at < TTL_MS) return cache.value;
	// The whole list, filtered here: a `^` range passed to npm would be eaten by cmd.exe on Windows.
	const value = runNpmWithFallback(["view", PI_PACKAGE, "versions", "--json"], 30_000).then((out) => {
		const parsed: unknown = JSON.parse(out);
		const list = Array.isArray(parsed) ? parsed : [parsed];
		return list.filter((v): v is string => typeof v === "string");
	});
	const entry = { at: Date.now(), value };
	cache = entry;
	value.catch(() => {
		if (cache === entry) cache = undefined;
	});
	return value;
}

export interface PiUpdateOptions {
	/** The PI version loaded now; undefined when PI is not installed. */
	current: string | undefined;
	/** PI was installed by the desktop shell into Bambao's folder, so the app can reinstall (update) it. */
	managed: boolean;
	refresh?: boolean;
	/** Test seam: the published versions. */
	versions?: (refresh: boolean) => Promise<string[]>;
}

export async function piUpdateInfo(options: PiUpdateOptions): Promise<PiUpdateInfo> {
	const { current, managed } = options;
	const base: PiUpdateInfo = { major: PI_MAJOR, managed, updateAvailable: false, ...(current ? { current } : {}) };
	try {
		const latest = newestInMajor(await (options.versions ?? publishedVersions)(options.refresh === true), PI_MAJOR);
		if (!latest) return base;
		return { ...base, latest, updateAvailable: !current || compareVersions(latest, current) > 0 };
	} catch (err) {
		return { ...base, error: err instanceof Error ? err.message : String(err) };
	}
}
