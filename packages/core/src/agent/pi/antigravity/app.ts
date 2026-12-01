// Who Bambao says it is when it signs in and talks to Google as Antigravity (Google's agentic IDE). The same values
// magpie (github.com/yetone/magpie) uses: Antigravity's own OAuth client, the daily Code Assist endpoint it sends
// generation to, and the version of the newest Antigravity release, read from its updater.
import type { GoogleApp } from "../gemini-cli/google-oauth.ts";

export const ANTIGRAVITY_PROVIDER = "google-antigravity";

/** Antigravity's installed-app OAuth client (its secret ships in the app; Google does not treat it as one). */
export const ANTIGRAVITY_APP: GoogleApp = {
	clientId: "1071006060591-tmhssin2h21lcre235vtolojh4g403ep.apps.googleusercontent.com",
	clientSecret: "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",
	scopes: [
		"https://www.googleapis.com/auth/cloud-platform",
		"https://www.googleapis.com/auth/userinfo.email",
		"https://www.googleapis.com/auth/userinfo.profile",
		"https://www.googleapis.com/auth/cclog",
		"https://www.googleapis.com/auth/experimentsandconfigs",
	],
	callbackPath: "/oauth-callback",
	loopbackHost: "localhost",
};

/** Where Antigravity sends generation and asks for its models. */
export const ANTIGRAVITY_ENDPOINT = "https://daily-cloudcode-pa.googleapis.com";
/** Where Antigravity finds the account's project. */
export const ANTIGRAVITY_LOAD_ENDPOINT = "https://cloudcode-pa.googleapis.com";

const VERSION_URL = "https://antigravity-hub-auto-updater-974169037036.us-central1.run.app/manifest/latest-arm64-mac.yml";
/** Used until (or when) the updater cannot be read. */
export const FALLBACK_VERSION = "2.9.1";
const VERSION_TTL_MS = 6 * 60 * 60_000;
const VERSION_TIMEOUT_MS = 5_000;

let cached: { version: string; at: number } | undefined;
let inFlight: Promise<string> | undefined;

/** The `version:` of an updater manifest, if it is a plain dotted number. */
export function versionFromManifest(yml: string): string | undefined {
	const line = yml.split(/\r?\n/).find((l) => l.startsWith("version:"));
	const v = line?.slice("version:".length).trim().replace(/^['"]|['"]$/g, "");
	return v && /^\d+(\.\d+)*$/.test(v) ? v : undefined;
}

/** The newest Antigravity release's version, which its requests carry; read at most every few hours. */
export function antigravityVersion(fetchFn: typeof fetch = fetch): Promise<string> {
	if (cached && Date.now() - cached.at < VERSION_TTL_MS) return Promise.resolve(cached.version);
	inFlight ??= (async () => {
		let version = cached?.version ?? FALLBACK_VERSION;
		try {
			const res = await fetchFn(VERSION_URL, { signal: AbortSignal.timeout(VERSION_TIMEOUT_MS) });
			if (res.ok) version = versionFromManifest(await res.text()) ?? version;
		} catch {
			// offline: the last known version stands
		}
		cached = { version, at: Date.now() };
		return version;
	})().finally(() => {
		inFlight = undefined;
	});
	return inFlight;
}

/** `antigravity/hub/<version> <os>/<arch>`, with Go's names for them as Antigravity's own client uses. */
export function antigravityUserAgent(version: string): string {
	const os = process.platform === "win32" ? "windows" : process.platform;
	const arch = process.arch === "x64" ? "amd64" : process.arch;
	return `antigravity/hub/${version} ${os}/${arch}`;
}
