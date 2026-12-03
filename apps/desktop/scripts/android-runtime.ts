// Packs Node and the Android server bundle into the generated Gradle project so the APK can run a local server.
// Run on Linux (needs ar, tar with xz) after `tauri android init` and `bundle-server.ts --android`.
//
// Android only lets an app execute files from its native-library directory, so Node ships as libnode.so and the
// server as libserver_bundle.so (a tarball that the app unpacks on first launch, see src-tauri/src/android.rs).
// Node comes from Termux: Google and nodejs.org publish no Android build, and Termux's is the maintained one.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, closeSync, copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, openSync, readdirSync, readFileSync, readSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const REPO = "https://packages.termux.dev/apt/termux-main";
const ABI = "arm64-v8a";
// Nothing in these is needed to run the tools; ca-certificates is fetched on its own (only its cert bundle is used).
const SKIP = new Set(["ca-certificates", "resolv-conf"]);
// Termux packages to ship. Executables become lib*.so files in jniLibs, the only place Android lets an app execute from.
// proot runs the on-demand runtimes (Python, Go, Rust) from an Ubuntu rootfs the app downloads later; see src-tauri/src/runtimes.rs.
const PACKAGES = ["nodejs-lts", "npm", "git", "bash", "ripgrep", "proot"];
// Binaries from those packages exposed on PATH (see EXEC_PREFIX in src-tauri/src/android.rs).
const BINARIES = ["git", "bash", "rg", "proot"];
// Tools that run inside the PRoot rootfs: runtime id -> command names. Each becomes a shim that is only put on PATH once that runtime is installed.
const GUEST_SHIMS: Record<string, Record<string, string>> = {
	python: { python: "python3", python3: "python3", pip: "pip3", pip3: "pip3" },
	go: { go: "go", gofmt: "gofmt" },
	rust: { cargo: "cargo", rustc: "rustc", rustup: "rustup", rustdoc: "rustdoc" },
};
const GIT_HELPERS = ["git-remote-http", "git-remote-https", "git-http-fetch"];

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const bundle = join(root, "dist/server-bundle-android");
const androidApp = join(root, "apps/desktop/src-tauri/gen/android/app");
const jniDir = join(androidApp, "src/main/jniLibs", ABI);
// Pinned package versions: Termux keeps only the newest build of each package, so a floating build breaks without warning.
const lockPath = join(dirname(fileURLToPath(import.meta.url)), "android-termux.lock.json");
const updateLock = process.argv.includes("--update-lock");
// Extra place to fetch pinned .deb files from once Termux has dropped them (a release asset mirror, optional).
const mirror = process.env.TERMUX_MIRROR?.replace(/\/$/, "");
const debCache = process.env.TERMUX_CACHE;

if (!updateLock) {
	if (!existsSync(join(bundle, "main.js"))) throw new Error("run bundle-server.ts --android first");
	if (!existsSync(androidApp)) throw new Error("run `tauri android init` first");
}

interface Pkg {
	name: string;
	depends: string[];
	filename: string;
	sha256: string;
	/** The build in the current Termux index, used when the pinned one has been dropped. */
	current?: Pkg;
}

type Lock = Record<string, { filename: string; sha256: string }>;

async function get(url: string): Promise<Buffer> {
	const res = await fetch(url);
	if (!res.ok) throw new Error(`${url} -> ${res.status}`);
	return Buffer.from(await res.arrayBuffer());
}

function parseIndex(text: string): Map<string, Pkg> {
	const pkgs = new Map<string, Pkg>();
	for (const block of text.split("\n\n")) {
		const field = (k: string) => new RegExp(`^${k}: (.+)$`, "m").exec(block)?.[1];
		const name = field("Package");
		const filename = field("Filename");
		if (!name || !filename) continue;
		// "a | b" keeps the first alternative; version constraints are dropped.
		const depends = (field("Depends") ?? "")
			.split(",")
			.map((d) => d.split("|")[0]?.replace(/\(.*\)/, "").trim() ?? "")
			.filter(Boolean);
		pkgs.set(name, { name, depends, filename, sha256: field("SHA256") ?? "" });
	}
	return pkgs;
}

function closure(index: Map<string, Pkg>, starts: string[]): Pkg[] {
	const seen = new Map<string, Pkg>();
	const visit = (name: string) => {
		if (seen.has(name) || SKIP.has(name)) return;
		const pkg = index.get(name);
		if (!pkg) throw new Error(`Termux package not found: ${name}`);
		seen.set(name, pkg);
		pkg.depends.forEach(visit);
	};
	starts.forEach(visit);
	return [...seen.values()];
}

function isElf(file: string): boolean {
	const fd = openSync(file, "r");
	try {
		const buf = Buffer.alloc(4);
		readSync(fd, buf, 0, 4, 0);
		return buf[0] === 0x7f && buf.toString("latin1", 1, 4) === "ELF";
	} finally {
		closeSync(fd);
	}
}

const sha256 = (data: Buffer) => createHash("sha256").update(data).digest("hex");

/** Downloads one pinned package, verifying its checksum; tries the cache, Termux, then the mirror. */
async function fetchDeb(pkg: Pkg): Promise<Buffer> {
	const cached = debCache ? join(debCache, `${pkg.name}-${pkg.sha256.slice(0, 12)}.deb`) : undefined;
	if (cached && existsSync(cached)) {
		const data = readFileSync(cached);
		if (!pkg.sha256 || sha256(data) === pkg.sha256) return data;
	}
	const urls = [`${REPO}/${pkg.filename}`, ...(mirror ? [`${mirror}/${pkg.filename.split("/").pop()}`] : [])];
	let lastError = "";
	for (const url of urls) {
		try {
			const data = await get(url);
			if (pkg.sha256 && sha256(data) !== pkg.sha256) throw new Error(`checksum mismatch for ${pkg.name}`);
			if (cached) {
				mkdirSync(dirname(cached), { recursive: true });
				writeFileSync(cached, data);
			}
			return data;
		} catch (e) {
			lastError = (e as Error).message;
		}
	}
	// The pinned build is gone (Termux drops old ones): take the current build from the index, still checked against the index checksum.
	if (pkg.current && pkg.current.filename !== pkg.filename) {
		console.warn(`warning: ${pkg.name}: pinned build unavailable (${lastError}); using ${pkg.current.filename}. Run \`android-runtime.ts --update-lock\` and commit.`);
		return fetchDeb(pkg.current);
	}
	throw new Error(`${pkg.name}: ${lastError}. Refresh with \`android-runtime.ts --update-lock\` (or set TERMUX_MIRROR).`);
}

function extractDeb(deb: string, into: string, work: string, name: string): void {
	const dir = join(work, `x-${name}`);
	mkdirSync(dir);
	execFileSync("ar", ["x", deb], { cwd: dir });
	const data = readdirSync(dir).find((f) => f.startsWith("data.tar"));
	if (!data) throw new Error(`${name}: no data archive`);
	execFileSync("tar", ["-xf", join(dir, data), "-C", into]);
}

/** Copies a file as a native library: dereferenced, executable. */
function ship(src: string, name: string): void {
	const dest = join(jniDir, name);
	copyFileSync(realpathSync(src), dest);
	chmodSync(dest, 0o755);
}

const work = mkdtempSync(join(tmpdir(), "termux-"));
try {
	const index = parseIndex((await get(`${REPO}/dists/stable/main/binary-aarch64/Packages`)).toString("utf8"));
	const lock: Lock = existsSync(lockPath) ? (JSON.parse(readFileSync(lockPath, "utf8")) as Lock) : {};
	const fresh = closure(index, PACKAGES);
	const certPackage = index.get("ca-certificates");
	if (!certPackage) throw new Error("ca-certificates not in the Termux index");
	if (updateLock) {
		const next: Lock = {};
		for (const p of [...fresh, certPackage].sort((a, b) => a.name.localeCompare(b.name))) next[p.name] = { filename: p.filename, sha256: p.sha256 };
		writeFileSync(lockPath, `${JSON.stringify(next, null, "\t")}\n`);
		console.log(`pinned ${Object.keys(next).length} packages -> ${lockPath}`);
		process.exit(0);
	}
	// Use the pinned build of each package when there is one; new packages fall back to the current index (and are reported).
	const pin = (p: Pkg): Pkg => {
		const l = lock[p.name];
		if (!l) {
			console.warn(`warning: ${p.name} is not in android-termux.lock.json; using the current Termux build`);
			return p;
		}
		return { ...p, filename: l.filename, sha256: l.sha256, current: p };
	};
	const packages = [...fresh.map(pin), pin(certPackage)];
	console.log(`termux packages: ${packages.map((p) => p.name).join(", ")}`);

	const staged = join(work, "root");
	mkdirSync(staged, { recursive: true });
	for (const pkg of packages) {
		const deb = join(work, `${pkg.name}.deb`);
		writeFileSync(deb, await fetchDeb(pkg));
		extractDeb(deb, staged, work, pkg.name);
	}

	// Termux installs under its own prefix: data/data/com.termux/files/usr.
	const prefix = join(staged, "data/data/com.termux/files/usr");
	const node = join(prefix, "bin/node");
	if (!existsSync(node)) throw new Error("node binary missing from the Termux package");

	rmSync(jniDir, { recursive: true, force: true });
	mkdirSync(jniDir, { recursive: true });
	copyFileSync(node, join(jniDir, "libnode.so"));

	// Executables on PATH: libexec_<name>.so is linked to bin/<name> at runtime.
	for (const bin of BINARIES) {
		const src = join(prefix, "bin", bin);
		if (!existsSync(src)) throw new Error(`${bin}: missing from the Termux packages`);
		ship(src, `libexec_${bin}.so`);
	}
	// git's helpers: only the HTTP transports are programs worth shipping (each is ~2 MB). Everything else in git-core is either
	// git again (builtins, which `git <cmd>` runs itself) or a shell script with a Termux-prefix shebang that cannot run here.
	const gitCore = join(prefix, "libexec/git-core");
	for (const f of GIT_HELPERS) {
		const full = join(gitCore, f);
		if (!existsSync(full) || !isElf(realpathSync(full))) throw new Error(`git helper missing or not a program: ${f}`);
		ship(full, `libgitcore_${f}.so`);
	}
	// PRoot's loader is exec'd by proot itself, so it must also live in the library directory (found through PROOT_LOADER).
	const loader = join(prefix, "libexec/proot/loader");
	if (!existsSync(loader)) throw new Error("proot loader missing from the Termux proot package");
	ship(loader, "libproot_loader.so");
	console.log(`shipped ${BINARIES.join(", ")} and ${GIT_HELPERS.join(", ")}`);

	// npm is plain JavaScript: ship its tree beside the server, and tiny shell shims as the `npm`/`npx` commands.
	// (Scripts in app storage cannot be executed, but a script in the library directory can.)
	const npmTree = join(prefix, "lib/node_modules/npm");
	if (!existsSync(join(npmTree, "bin/npm-cli.js"))) throw new Error("npm missing from the Termux packages");
	const toolsOut = join(bundle, "tools/npm");
	rmSync(join(bundle, "tools"), { recursive: true, force: true });
	mkdirSync(dirname(toolsOut), { recursive: true });
	cpSync(npmTree, toolsOut, { recursive: true, dereference: true });
	const shim = (body: string) => `#!/system/bin/sh\n${body}\n`;
	writeFileSync(join(jniDir, "libexec_npm.so"), shim('exec "$BAMBAO_NODE" "$BAMBAO_NPM_CLI" "$@"'), { mode: 0o755 });
	// npm's own npx cannot start packages here (their bins say `#!/usr/bin/env node`, and there is no /usr/bin/env), so use ours.
	copyFileSync(join(dirname(fileURLToPath(import.meta.url)), "android/npx.mjs"), join(bundle, "tools/npx.mjs"));
	writeFileSync(join(jniDir, "libexec_npx.so"), shim('exec "$BAMBAO_NODE" "$BAMBAO_NPX_JS" "$@"'), { mode: 0o755 });

	// Shims for the on-demand runtimes. `guestrun` starts a command inside the PRoot rootfs; keep its environment in sync with
	// GUEST_PATH in src-tauri/src/android.rs. Like npm above, these are scripts in the library directory, the only place they can run from.
	const guestrun = [
		"#!/system/bin/sh",
		'if [ ! -x "$BAMBAO_ROOTFS/usr/bin/env" ]; then echo "runtime not installed: open Settings > Runtimes" >&2; exit 127; fi',
		'CA=""',
		'[ -n "$BAMBAO_CACERT" ] && CA="-b $BAMBAO_CACERT:/etc/ssl/certs/ca-certificates.crt"',
		// DNS: the rootfs only knew public resolvers, so names on the phone's own LAN (router DNS, *.lan, NAS hostnames) never resolved.
		// Put the Wi-Fi gateway first (routers forward and know local names); /proc/net/route gives it in little-endian hex.
		'GW=""; while read -r _if dst gwh _rest; do if [ "$dst" = 00000000 ] && [ "${#gwh}" = 8 ] && [ "$gwh" != 00000000 ]; then a=${gwh#??????}; r=${gwh%??}; b=${r#????}; r=${r%??}; c=${r#??}; d=${r%??}; GW="$((16#$a)).$((16#$b)).$((16#$c)).$((16#$d))"; break; fi; done < /proc/net/route 2>/dev/null',
		'if [ -n "$GW" ]; then printf "nameserver %s\\nnameserver 223.5.5.5\\nnameserver 8.8.8.8\\noptions timeout:2 attempts:2\\n" "$GW" > "$BAMBAO_ROOTFS/etc/resolv.conf" 2>/dev/null; fi',
		'BIND=""',
		'[ "$PWD" != "/" ] && BIND="-b $PWD"',
		// ssh with a saved password: the askpass helper lives in host storage and its variables must survive `env -i`.
		'if [ -n "$SSH_ASKPASS" ]; then BIND="$BIND -b $(dirname "$SSH_ASKPASS")"; fi',
		'for v in SSH_ASKPASS SSH_ASKPASS_REQUIRE DISPLAY BAMBAO_SSH_SECRET; do eval "val=\\"\\${$v}\\""; [ -n "$val" ] && set -- "$v=$val" "$@"; done',
		"exec \"$BAMBAO_PROOT\" --link2symlink -0 -r \"$BAMBAO_ROOTFS\" -b /dev -b /proc -b /sys $BIND $CA -w \"$PWD\" /usr/bin/env -i HOME=/root LANG=C.UTF-8 TERM=\"${TERM:-xterm}\" SSL_CERT_FILE=/etc/ssl/certs/ca-certificates.crt PATH=/opt/python/bin:/opt/go/bin:/opt/rust/cargo/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin RUSTUP_HOME=/opt/rust/rustup CARGO_HOME=/opt/rust/cargo GOROOT=/opt/go GOPATH=/root/go GOTOOLCHAIN=local \"$@\"",
		"",
	].join("\n");
	writeFileSync(join(jniDir, "libexec_guestrun.so"), guestrun, { mode: 0o755 });
	// Generic fallback: every executable found in the rootfs is linked (by name) into a PATH directory placed after the system ones;
	// this dispatcher runs the command named by $0 inside the rootfs. apt/dpkg re-scan afterwards so new packages appear at once.
	writeFileSync(
		join(jniDir, "libexec_guestany.so"),
		shim('name=$(basename "$0")\n"$BAMBAO_TOOLS_BIN/guestrun" "$name" "$@"\nrc=$?\ncase "$name" in apt|apt-get|dpkg|aptitude) "$BAMBAO_TOOLS_BIN/guestsync" ;; esac\nexit $rc'),
		{ mode: 0o755 },
	);
	writeFileSync(
		join(jniDir, "libexec_guestsync.so"),
		shim(
			'D="$BAMBAO_GUEST_BIN"; mkdir -p "$D"\nfor dir in usr/bin usr/sbin usr/local/bin usr/local/sbin opt/python/bin opt/go/bin opt/rust/cargo/bin; do\n  for f in "$BAMBAO_ROOTFS/$dir"/*; do\n    { [ -e "$f" ] || [ -L "$f" ]; } || continue\n    [ -d "$f" ] && continue\n    n=${f##*/}\n    [ -e "$D/$n" ] || [ -L "$D/$n" ] || ln -s "$BAMBAO_TOOLS_BIN/guestany" "$D/$n"\n  done\ndone'
		),
		{ mode: 0o755 },
	);
	for (const [runtime, tools] of Object.entries(GUEST_SHIMS)) {
		for (const [name, target] of Object.entries(tools)) {
			writeFileSync(join(jniDir, `libguest_${runtime}__${name}.so`), shim(`exec "$BAMBAO_TOOLS_BIN/guestrun" ${target} "$@"`), { mode: 0o755 });
		}
	}

	// CA bundle for git (Termux's own path does not exist on the phone).
	const cert = join(prefix, "etc/tls/cert.pem");
	if (!existsSync(cert)) throw new Error("CA bundle missing from the ca-certificates package");
	mkdirSync(join(bundle, "etc"), { recursive: true });
	copyFileSync(realpathSync(cert), join(bundle, "etc/cacert.pem"));

	// Shared libraries go inside the server archive; the app points LD_LIBRARY_PATH at server/lib.
	const libOut = join(bundle, "lib");
	rmSync(libOut, { recursive: true, force: true });
	mkdirSync(libOut, { recursive: true });
	const libSrc = join(prefix, "lib");
	// Termux names one library several times (`libicudata.so`, `.so.78`, `.so.78.3`) with the long name as the real file and
	// the others as links. Copying every name after resolving it stored the same 33 MB of ICU data three times (~40 MB in the
	// APK). Store each real file once and recreate the links as relative ones, so every soname still resolves on the phone
	// while the archive only carries the bytes once.
	const stored = new Map<string, string>();
	for (const f of readdirSync(libSrc)) {
		if (!/\.so(\.|$)/.test(f)) continue;
		const real = realpathSync(join(libSrc, f));
		const target = basename(real);
		if (!stored.has(real)) {
			copyFileSync(real, join(libOut, target));
			stored.set(real, target);
		}
		if (f === target) continue;
		try {
			symlinkSync(target, join(libOut, f));
		} catch {
			// No symlink privilege (a local Windows build): copy the bytes instead; the phone only sees the tarball.
			copyFileSync(real, join(libOut, f));
		}
	}
	// Every name has to resolve on the phone: a link whose file was never stored would make Node fail to start there.
	for (const f of readdirSync(libOut)) {
		try {
			realpathSync(join(libOut, f));
		} catch {
			throw new Error(`server/lib/${f} points at a library that is missing from the archive`);
		}
	}

	const tarball = join(jniDir, "libserver_bundle.so");
	execFileSync("tar", ["-czf", tarball, "-C", bundle, "."], { stdio: "inherit" });
	console.log(`node, tools and server packed into ${jniDir}`);

	// Gradle must extract native libraries to disk (executables cannot run from inside the APK), and the
	// loopback server speaks plain http, which Android blocks unless cleartext is allowed.
	const gradle = join(androidApp, "build.gradle.kts");
	let kts = readFileSync(gradle, "utf8");
	if (!kts.includes("useLegacyPackaging")) {
		kts = kts.replace("    buildFeatures {", "    packaging {\n        jniLibs {\n            useLegacyPackaging = true\n        }\n    }\n    buildFeatures {");
	}
	kts = kts.replace('manifestPlaceholders["usesCleartextTraffic"] = "false"', 'manifestPlaceholders["usesCleartextTraffic"] = "true"');
	// The APK keeps its old package name so it upgrades the installed app. Only applicationId changes: the namespace (Java
	// package) stays the identifier the Rust library's JNI symbols are built from, or onCreate fails with UnsatisfiedLinkError.
	kts = kts.replace(/applicationId = "[^"]+"/, 'applicationId = "dev.prometheus.desktop"');
	if (!kts.includes('applicationId = "dev.prometheus.desktop"')) throw new Error("could not set applicationId in build.gradle.kts");
	if (!kts.includes("useLegacyPackaging = true")) throw new Error("could not patch build.gradle.kts (template changed?)");
	writeFileSync(gradle, kts);
	console.log("patched build.gradle.kts");

	// Permissions: voice input (the WebView only prompts when the app declares it), a foreground service so Android keeps the
	// local server alive in the background, and all-files access so the workspace can live in shared storage.
	const manifestPath = join(androidApp, "src", "main", "AndroidManifest.xml");
	let manifest = readFileSync(manifestPath, "utf8");
	const perms = [
		"android.permission.RECORD_AUDIO",
		"android.permission.CAMERA",
		"android.permission.MODIFY_AUDIO_SETTINGS",
		"android.permission.FOREGROUND_SERVICE",
		"android.permission.FOREGROUND_SERVICE_SPECIAL_USE",
		"android.permission.POST_NOTIFICATIONS",
		"android.permission.WAKE_LOCK",
		"android.permission.ACCESS_WIFI_STATE",
		"android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS",
		"android.permission.MANAGE_EXTERNAL_STORAGE",
		// Newer Android gates traffic to other devices on the home network behind a runtime permission (NEARBY_WIFI_DEVICES
		// on 16, ACCESS_LOCAL_NETWORK after). Without it the local server (node, ssh, git) cannot reach 192.168.x.x hosts,
		// while loopback and the internet keep working.
		"android.permission.NEARBY_WIFI_DEVICES",
		"android.permission.ACCESS_LOCAL_NETWORK",
	];
	for (const perm of perms) {
		if (!manifest.includes(perm)) manifest = manifest.replace(/<manifest[^>]*>/, (m) => `${m}
    <uses-permission android:name="${perm}" />`);
	}
	if (!manifest.includes("KeepAliveService")) {
		const service = `    <service android:name=".KeepAliveService" android:exported="false" android:foregroundServiceType="specialUse">
            <property android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE" android:value="local_server" />
        </service>
    `;
		manifest = manifest.replace("</application>", `${service}</application>`);
	}
	// Lets the system Files app browse the app's own storage (workspaces that are not in shared storage); MANAGE_DOCUMENTS keeps every other app out.
	if (!manifest.includes("BambaoDocumentsProvider")) {
		const provider = `    <provider android:name=".BambaoDocumentsProvider" android:authorities="\${applicationId}.documents" android:exported="true" android:grantUriPermissions="true" android:permission="android.permission.MANAGE_DOCUMENTS">
            <intent-filter>
                <action android:name="android.content.action.DOCUMENTS_PROVIDER" />
            </intent-filter>
        </provider>
    `;
		manifest = manifest.replace("</application>", () => `${provider}</application>`);
	}
	if (!manifest.includes("RECORD_AUDIO") || !manifest.includes("KeepAliveService") || !manifest.includes("BambaoDocumentsProvider")) throw new Error("could not patch AndroidManifest.xml (template changed?)");
	writeFileSync(manifestPath, manifest);
	console.log("patched AndroidManifest.xml");

	// The foreground service itself, and MainActivity starting it (plus asking for notification and all-files access once).
	const pkg = /package="([^"]+)"/.exec(manifest)?.[1] ?? /namespace\s*=\s*"([^"]+)"/.exec(readFileSync(gradle, "utf8"))?.[1];
	if (!pkg) throw new Error("cannot determine the Android package name");
	const srcDir = join(androidApp, "src/main/java", ...pkg.split("."));
	mkdirSync(srcDir, { recursive: true });
	writeFileSync(join(srcDir, "KeepAliveService.kt"), keepAliveService(pkg));
	writeFileSync(join(srcDir, "BambaoDocumentsProvider.kt"), documentsProvider(pkg));
	const activityPath = join(srcDir, "MainActivity.kt");
	if (!existsSync(activityPath)) throw new Error(`MainActivity.kt not found at ${activityPath}`);
	let activity = readFileSync(activityPath, "utf8");
	// tauri-cli writes platform line endings (CRLF on Windows); the call-site insertions below match on "\n".
	activity = activity.replace(/\r\n/g, "\n");
	if (!activity.includes("startBambaoService")) {
		const helpers = activityHelpersSource();
		if (/super\.onCreate\(savedInstanceState\)/.test(activity)) {
			activity = activity.replace(/super\.onCreate\(savedInstanceState\)/, "super.onCreate(savedInstanceState)\n    startBambaoService()");
			activity = activity.replace(/\n\}\s*$/, () => `\n${helpers}}\n`);
		} else {
			activity = activity.replace(
				/class MainActivity\s*:\s*TauriActivity\(\)(\s*\{\s*\})?/,
				() => `class MainActivity : TauriActivity() {\n  override fun onCreate(savedInstanceState: android.os.Bundle?) {\n    super.onCreate(savedInstanceState)\n    startBambaoService()\n  }\n${helpers}}`,
			);
		}
		if (!activity.includes("startBambaoService()") || !activity.includes("private fun startBambaoService")) throw new Error("could not patch MainActivity.kt (template changed?)");
	}
	// The system bars are a second, independent patch: projects generated before it existed get it too.
	if (!activity.includes("SystemBarBridge")) {
		activity = activity.replace(/\n\}\s*$/, () => `\n${systemBarSource()}}\n`);
		// Start dark, matching the default theme; the page corrects this as soon as the splash script runs.
		if (/startBambaoService\(\)\n/.test(activity)) activity = activity.replace(/startBambaoService\(\)\n/, "startBambaoService()\n    applySystemBarTheme(true)\n");
		if (!activity.includes("applySystemBarTheme")) throw new Error("could not patch MainActivity.kt (template changed?)");
	}
	// The back gesture is a third one: the page decides what it closes, so it has to be patched in even on projects
	// that already carry the other two.
	if (!activity.includes("BambaoBack")) {
		activity = activity.replace(/\n\}\s*$/, () => `\n${backSource()}}\n`);
		if (/applySystemBarTheme\(true\)\n/.test(activity)) activity = activity.replace(/applySystemBarTheme\(true\)\n/, "applySystemBarTheme(true)\n    installBackBridge()\n");
		else if (/startBambaoService\(\)\n/.test(activity)) activity = activity.replace(/startBambaoService\(\)\n/, "startBambaoService()\n    installBackBridge()\n");
		if (!/\n\s+installBackBridge\(\)\n/.test(activity)) throw new Error("could not patch MainActivity.kt (template changed?)");
	}
	// Download, status-bar height and keyboard insets live in the same bridge; older generated projects get them added.
	if (!activity.includes("fun safeTop")) {
		activity = activity.replace(/inner class SystemBarBridge \{\n/, () => `inner class SystemBarBridge {\n${bridgeExtraSource()}`);
		activity = activity.replace(/\n\}\s*$/, () => `\n${insetsSource()}}\n`);
		activity = activity.replace(/(super\.onWebViewCreate\(webView\)\n)/, () => `$1    installInsets(webView)\n`);
		if (!activity.includes("fun safeTop") || !activity.includes("installInsets(webView)")) throw new Error("could not patch MainActivity.kt (template changed?)");
	}
	// "Open in Files" is a later addition to the bridge: projects that already carry it skip this.
	if (!activity.includes("fun openFolder")) {
		activity = activity.replace(/inner class SystemBarBridge \{\n/, () => `inner class SystemBarBridge {\n${openFolderSource()}`);
		if (!activity.includes("fun openFolder")) throw new Error("could not patch MainActivity.kt (template changed?)");
	}
	writeFileSync(activityPath, activity);
	console.log("patched MainActivity.kt");
} finally {
	rmSync(work, { recursive: true, force: true });
}

/** Read-only view of the app's data directory for the system Files app. Document ids are "root" plus the path below it. */
function documentsProvider(pkg: string): string {
	return `package ${pkg}

import android.database.Cursor
import android.database.MatrixCursor
import android.os.CancellationSignal
import android.os.ParcelFileDescriptor
import android.provider.DocumentsContract.Document
import android.provider.DocumentsContract.Root
import android.provider.DocumentsProvider
import java.io.File
import java.io.FileNotFoundException

class BambaoDocumentsProvider : DocumentsProvider() {
  private val rootProjection = arrayOf(Root.COLUMN_ROOT_ID, Root.COLUMN_FLAGS, Root.COLUMN_ICON, Root.COLUMN_TITLE, Root.COLUMN_DOCUMENT_ID)
  private val docProjection = arrayOf(Document.COLUMN_DOCUMENT_ID, Document.COLUMN_MIME_TYPE, Document.COLUMN_DISPLAY_NAME, Document.COLUMN_LAST_MODIFIED, Document.COLUMN_FLAGS, Document.COLUMN_SIZE)

  private fun base(): File = context!!.dataDir.canonicalFile

  private fun fileFor(id: String): File {
    if (id != "root" && !id.startsWith("root/")) throw FileNotFoundException(id)
    val f = File(base(), id.removePrefix("root").trimStart('/')).canonicalFile
    if (f != base() && !f.path.startsWith(base().path + "/")) throw FileNotFoundException(id)
    if (!f.exists()) throw FileNotFoundException(id)
    return f
  }

  private fun idFor(f: File): String = if (f == base()) "root" else "root/" + f.path.substring(base().path.length + 1)

  private fun mimeOf(f: File): String {
    if (f.isDirectory) return Document.MIME_TYPE_DIR
    val ext = f.extension.lowercase()
    return android.webkit.MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext) ?: "application/octet-stream"
  }

  private fun addRow(c: MatrixCursor, f: File) {
    c.newRow()
      .add(Document.COLUMN_DOCUMENT_ID, idFor(f))
      .add(Document.COLUMN_MIME_TYPE, mimeOf(f))
      .add(Document.COLUMN_DISPLAY_NAME, if (f == base()) "Bambao" else f.name)
      .add(Document.COLUMN_LAST_MODIFIED, f.lastModified())
      .add(Document.COLUMN_FLAGS, 0)
      .add(Document.COLUMN_SIZE, if (f.isFile) f.length() else null)
  }

  override fun onCreate(): Boolean = true

  override fun queryRoots(projection: Array<out String>?): Cursor {
    val c = MatrixCursor(projection ?: rootProjection)
    c.newRow()
      .add(Root.COLUMN_ROOT_ID, "bambao")
      .add(Root.COLUMN_FLAGS, Root.FLAG_LOCAL_ONLY or Root.FLAG_SUPPORTS_IS_CHILD)
      .add(Root.COLUMN_ICON, context!!.applicationInfo.icon)
      .add(Root.COLUMN_TITLE, "Bambao")
      .add(Root.COLUMN_DOCUMENT_ID, "root")
    return c
  }

  override fun queryDocument(documentId: String, projection: Array<out String>?): Cursor {
    val c = MatrixCursor(projection ?: docProjection)
    addRow(c, fileFor(documentId))
    return c
  }

  override fun queryChildDocuments(parentDocumentId: String, projection: Array<out String>?, sortOrder: String?): Cursor {
    val c = MatrixCursor(projection ?: docProjection)
    val kids = fileFor(parentDocumentId).listFiles() ?: emptyArray()
    for (k in kids.sortedBy { it.name.lowercase() }) addRow(c, k.canonicalFile)
    return c
  }

  override fun isChildDocument(parentDocumentId: String, documentId: String): Boolean =
    try {
      fileFor(documentId).path.startsWith(fileFor(parentDocumentId).path + "/")
    } catch (_: FileNotFoundException) {
      false
    }

  override fun openDocument(documentId: String, mode: String, signal: CancellationSignal?): ParcelFileDescriptor {
    val f = fileFor(documentId)
    if (f.isDirectory) throw FileNotFoundException(documentId)
    // Read-only on purpose: the files belong to the running server.
    return ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY)
  }
}
`;
}

function keepAliveService(pkg: string): string {
	return `package ${pkg}

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.net.wifi.WifiManager
import android.os.Build
import android.os.IBinder
import android.os.PowerManager

// Keeps the process (and the local Node server it spawned) alive while the app is in the background.
// The notification has Termux-style buttons: toggle the wakelock (CPU + Wi-Fi) and exit.
class KeepAliveService : Service() {
  private var lock: PowerManager.WakeLock? = null
  private var wifi: WifiManager.WifiLock? = null
  private val channel = "prometheus_local"

  override fun onBind(intent: Intent?): IBinder? = null

  private fun held(): Boolean = lock?.isHeld == true

  private fun acquire() {
    if (lock == null) lock = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "bambao:server")
    if (lock?.isHeld != true) lock?.acquire()
    if (wifi == null) {
      @Suppress("DEPRECATION")
      wifi = (applicationContext.getSystemService(WIFI_SERVICE) as WifiManager)
        .createWifiLock(if (Build.VERSION.SDK_INT >= 29) WifiManager.WIFI_MODE_FULL_LOW_LATENCY else WifiManager.WIFI_MODE_FULL_HIGH_PERF, "bambao:wifi")
    }
    if (wifi?.isHeld != true) wifi?.acquire()
  }

  private fun release() {
    if (lock?.isHeld == true) lock?.release()
    if (wifi?.isHeld == true) wifi?.release()
  }

  private fun action(name: String, code: Int): PendingIntent =
    PendingIntent.getService(this, code, Intent(this, KeepAliveService::class.java).setAction(name), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

  private fun notification(): Notification {
    val open = packageManager.getLaunchIntentForPackage(packageName)?.let { PendingIntent.getActivity(this, 0, it, PendingIntent.FLAG_IMMUTABLE) }
    val on = held()
    return Notification.Builder(this, channel)
      .setContentTitle("Bambao")
      .setContentText(if (on) "Wakelock held, keeping connections alive" else "Wakelock released")
      .setSmallIcon(applicationInfo.icon)
      .setOngoing(true)
      .setContentIntent(open)
      .addAction(Notification.Action.Builder(null, if (on) "Release wakelock" else "Acquire wakelock", action(if (on) "RELEASE" else "ACQUIRE", 1)).build())
      .addAction(Notification.Action.Builder(null, "Exit", action("EXIT", 2)).build())
      .build()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    getSystemService(NotificationManager::class.java)
      .createNotificationChannel(NotificationChannel(channel, "Local server", NotificationManager.IMPORTANCE_LOW))
    when (intent?.action) {
      "ACQUIRE" -> acquire()
      "RELEASE" -> release()
      "EXIT" -> {
        release()
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
        android.os.Process.killProcess(android.os.Process.myPid())
        return START_NOT_STICKY
      }
      else -> if (lock == null) acquire()
    }
    val n = notification()
    if (Build.VERSION.SDK_INT >= 34) {
      startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
    } else {
      startForeground(1, n)
    }
    return START_STICKY
  }

  override fun onDestroy() {
    release()
    super.onDestroy()
  }
}
`;
}

function activityHelpersSource(): string {
	return `
  private fun startBambaoService() {
    try {
      startForegroundService(android.content.Intent(this, KeepAliveService::class.java))
    } catch (_: Exception) {
    }
    if (android.os.Build.VERSION.SDK_INT >= 33 &&
      checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED
    ) {
      requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), 1)
    }
    // Local-network access: the system blocks LAN addresses for the whole app (including the node server) until this is granted.
    // Unknown permission names are simply denied on older Android, so asking is safe everywhere.
    val lan = arrayOf("android.permission.NEARBY_WIFI_DEVICES", "android.permission.ACCESS_LOCAL_NETWORK")
      .filter { checkSelfPermission(it) != android.content.pm.PackageManager.PERMISSION_GRANTED }
    val lprefs = getSharedPreferences("prometheus", MODE_PRIVATE)
    if (android.os.Build.VERSION.SDK_INT >= 33 && lan.isNotEmpty() && lprefs.getInt("asked_lan", 0) < 2) {
      lprefs.edit().putInt("asked_lan", lprefs.getInt("asked_lan", 0) + 1).apply()
      try {
        requestPermissions(lan.toTypedArray(), 2)
      } catch (_: Exception) {
      }
    }
    // Ask once to be exempt from battery optimisation, otherwise Doze cuts background network access.
    val pm = getSystemService(android.os.PowerManager::class.java)
    val bprefs = getSharedPreferences("prometheus", MODE_PRIVATE)
    if (!pm.isIgnoringBatteryOptimizations(packageName) && !bprefs.getBoolean("asked_battery", false)) {
      bprefs.edit().putBoolean("asked_battery", true).apply()
      try {
        startActivity(
          android.content.Intent(
            android.provider.Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS,
            android.net.Uri.parse("package:" + packageName),
          ),
        )
      } catch (_: Exception) {
      }
    }
    // All-files access cannot be requested in a dialog; send the user to the settings page once.
    val prefs = getSharedPreferences("prometheus", MODE_PRIVATE)
    if (android.os.Build.VERSION.SDK_INT >= 30 && !android.os.Environment.isExternalStorageManager() && !prefs.getBoolean("asked_storage", false)) {
      prefs.edit().putBoolean("asked_storage", true).apply()
      try {
        startActivity(
          android.content.Intent(
            android.provider.Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,
            android.net.Uri.parse("package:" + packageName),
          ),
        )
      } catch (_: Exception) {
      }
    }
  }
`;
}

/**
 * The system back gesture, handed to the page instead of finishing the activity from wherever the user was.
 *
 * The page exposes `window.BambaoBack` (apps/web/src/lib/back.ts): it closes the topmost thing that can be closed
 * — the full-screen composer, a view, the drawer — and answers false when nothing wanted the gesture, which is when
 * the app goes to the background. The local server keeps running as a foreground service either way.
 */
function backSource(): string {
	return `
  // Both paths, because predictive back (API 33+) routes around onBackPressed when the app opts in. Only one of them
  // is live per system configuration; the timestamp keeps a doubled event from closing two layers.
  private var bambaoBackAt = 0L

  private fun installBackBridge() {
    if (android.os.Build.VERSION.SDK_INT < 33) return
    try {
      onBackInvokedDispatcher.registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT) { bambaoHandleBack() }
    } catch (_: Throwable) {
    }
  }

  @Suppress("DEPRECATION", "OVERRIDE_DEPRECATION")
  override fun onBackPressed() {
    if (!bambaoHandleBack()) super.onBackPressed()
  }

  /** True when the page took the gesture; false lets the caller fall back to the shell's own behaviour. */
  private fun bambaoHandleBack(): Boolean {
    val page = findBambaoWebView(window.decorView) ?: return false
    val now = android.os.SystemClock.elapsedRealtime()
    if (now - bambaoBackAt < 300) return true
    bambaoBackAt = now
    page.evaluateJavascript("window.BambaoBack ? (window.BambaoBack() === true) : false") { answer ->
      if (answer?.trim('"') != "true") moveTaskToBack(true)
    }
    return true
  }

  private fun findBambaoWebView(view: android.view.View): android.webkit.WebView? {
    if (view is android.webkit.WebView) return view
    if (view is android.view.ViewGroup) {
      for (i in 0 until view.childCount) {
        findBambaoWebView(view.getChildAt(i))?.let { return it }
      }
    }
    return null
  }
`;
}

/**
 * System bar appearance, driven by the page through the `BambaoHost` bridge. Android picks the bar icon colour
 * from the phone's theme, but the app theme is a user preference and the two often disagree (a dark app on a light
 * phone got invisible icons). Calling `theme(true)` means a dark app theme, so the icons go light.
 */
function systemBarSource(): string {
	return `
  // The page reports its own theme (Settings > Appearance), which may differ from the phone's dark mode.
  override fun onWebViewCreate(webView: android.webkit.WebView) {
    super.onWebViewCreate(webView)
    installInsets(webView)
    try {
      webView.addJavascriptInterface(SystemBarBridge(), "BambaoHost")
    } catch (_: Throwable) {
    }
  }

  inner class SystemBarBridge {
${bridgeExtraSource()}
    @android.webkit.JavascriptInterface
    fun theme(dark: Boolean) {
      runOnUiThread { applySystemBarTheme(dark) }
    }
  }

  @Suppress("DEPRECATION")
  private fun applySystemBarTheme(dark: Boolean) {
    val w = window
    if (android.os.Build.VERSION.SDK_INT < 35) {
      w.statusBarColor = android.graphics.Color.TRANSPARENT
      w.navigationBarColor = android.graphics.Color.TRANSPARENT
    }
    if (android.os.Build.VERSION.SDK_INT >= 29) {
      w.isStatusBarContrastEnforced = false
      w.isNavigationBarContrastEnforced = false
    }
    if (android.os.Build.VERSION.SDK_INT >= 30) {
      val controller = w.insetsController ?: return
      val lightBars = android.view.WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS or android.view.WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS
      // A dark app theme keeps light icons: clear the LIGHT_* appearance bits.
      controller.setSystemBarsAppearance(if (dark) 0 else lightBars, lightBars)
    } else {
      var flags = w.decorView.systemUiVisibility
      flags = if (dark) flags and android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR.inv() else flags or android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
      w.decorView.systemUiVisibility = flags
    }
    // Behind the transparent bars: the app's own background, so no white strip appears in dark mode.
    w.setBackgroundDrawableResource(if (dark) android.R.color.black else android.R.color.white)
  }
${insetsSource()}`;
}

/** Opens a folder in the system Files app, through the stock provider for shared storage and ours for the app's own files. */
function openFolderSource(): string {
	return `
    /** True when a Files app was started on the folder; false when nothing could show it, so the page can fall back. */
    @android.webkit.JavascriptInterface
    fun openFolder(path: String): Boolean {
      try {
        val uri = folderUri(java.io.File(path).canonicalFile) ?: return false
        val view = android.content.Intent(android.content.Intent.ACTION_VIEW)
          .setDataAndType(uri, android.provider.DocumentsContract.Document.MIME_TYPE_DIR)
          .addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK)
        try {
          startActivity(view)
          return true
        } catch (_: Throwable) {
        }
        // Some phones register no handler for the folder type; the stock Documents UI still takes it by name.
        for (pkg in listOf("com.google.android.documentsui", "com.android.documentsui")) {
          try {
            startActivity(android.content.Intent(view).setPackage(pkg))
            return true
          } catch (_: Throwable) {
          }
        }
      } catch (_: Throwable) {
      }
      return false
    }

    private fun folderUri(dir: java.io.File): android.net.Uri? {
      val own = dataDir.canonicalFile.path
      val shared = "/storage/emulated/0"
      val p = dir.path
      return when {
        p == own || p.startsWith(own + "/") ->
          android.provider.DocumentsContract.buildDocumentUri(packageName + ".documents", "root" + p.substring(own.length))
        p == shared || p.startsWith(shared + "/") ->
          android.provider.DocumentsContract.buildDocumentUri("com.android.externalstorage.documents", "primary:" + p.substring(shared.length).trimStart('/'))
        else -> null
      }
    }
`;
}

/** Methods of the BambaoHost bridge beyond theme(): file download, status bar height, haptics and open-in-Files. */
function bridgeExtraSource(): string {
	return openFolderSource() + `
    /** Saves a one-time download link into the public Downloads folder with the system DownloadManager (the opener plugin refuses loopback URLs). */
    @android.webkit.JavascriptInterface
    fun download(url: String, name: String) {
      try {
        val clean = name.map { if (it < ' ' || "/\\\\:*?\\"<>|".indexOf(it) >= 0) '_' else it }.joinToString("").trim().ifEmpty { "file" }
        val dir = android.os.Environment.getExternalStoragePublicDirectory(android.os.Environment.DIRECTORY_DOWNLOADS)
        var target = clean
        var n = 1
        val dot = clean.lastIndexOf('.')
        while (java.io.File(dir, target).exists()) {
          target = if (dot > 0) clean.substring(0, dot) + " (" + n + ")" + clean.substring(dot) else clean + " (" + n + ")"
          n++
        }
        val req = android.app.DownloadManager.Request(android.net.Uri.parse(url))
          .setTitle(target)
          .setNotificationVisibility(android.app.DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
          .setDestinationInExternalPublicDir(android.os.Environment.DIRECTORY_DOWNLOADS, target)
        getSystemService(android.app.DownloadManager::class.java).enqueue(req)
      } catch (_: Throwable) {
      }
    }

    /** Status bar height in CSS px; the page asks because it may load before the insets callback ran. */
    @android.webkit.JavascriptInterface
    fun safeTop(): Int = cssPx(if (statusTopPx > 0) statusTopPx else resourceStatusTopPx())

    /** A short system haptic click; performHapticFeedback needs no VIBRATE permission. Kinds: tap, confirm, nudge. */
    @android.webkit.JavascriptInterface
    fun haptic(kind: String) {
      runOnUiThread {
        try {
          val sdk = android.os.Build.VERSION.SDK_INT
          val code = when (kind) {
            "confirm" -> if (sdk >= 30) android.view.HapticFeedbackConstants.CONFIRM else if (sdk >= 23) android.view.HapticFeedbackConstants.CONTEXT_CLICK else android.view.HapticFeedbackConstants.VIRTUAL_KEY
            "nudge" -> android.view.HapticFeedbackConstants.VIRTUAL_KEY
            else -> if (sdk >= 23) android.view.HapticFeedbackConstants.CLOCK_TICK else android.view.HapticFeedbackConstants.VIRTUAL_KEY
          }
          window.decorView.performHapticFeedback(code)
        } catch (_: Throwable) {
        }
      }
    }
`;
}

/** Keyboard (IME) and status bar insets: the shell is edge-to-edge, so neither is applied for us. */
function insetsSource(): string {
	return `
  private var statusTopPx = 0

  /** Insets and dimension resources are physical pixels; the page lays out in CSS px (= dp). */
  private fun cssPx(devicePx: Int): Int {
    val density = resources.displayMetrics.density
    return if (density > 0f) Math.round(devicePx / density) else devicePx
  }

  private fun resourceStatusTopPx(): Int {
    val id = resources.getIdentifier("status_bar_height", "dimen", "android")
    return if (id > 0) resources.getDimensionPixelSize(id) else 0
  }

  private fun installInsets(webView: android.webkit.WebView) {
    androidx.core.view.ViewCompat.setOnApplyWindowInsetsListener(webView) { v, insets ->
      val top = insets.getInsets(androidx.core.view.WindowInsetsCompat.Type.statusBars() or androidx.core.view.WindowInsetsCompat.Type.displayCutout()).top
      statusTopPx = top
      v.post {
        webView.evaluateJavascript("document.documentElement.style.setProperty('--safe-top','" + cssPx(top) + "px')", null)
      }
      // edge-to-edge windows stop resizing for the keyboard from API 30, so shrink the WebView by hand.
      if (android.os.Build.VERSION.SDK_INT >= 30) {
        val ime = insets.getInsets(androidx.core.view.WindowInsetsCompat.Type.ime()).bottom
        val lp = v.layoutParams
        if (lp is android.view.ViewGroup.MarginLayoutParams) {
          if (lp.bottomMargin != ime) {
            lp.bottomMargin = ime
            v.layoutParams = lp
          }
        } else {
          v.setPadding(v.paddingLeft, v.paddingTop, v.paddingRight, ime)
        }
      }
      insets
    }
    webView.post { androidx.core.view.ViewCompat.requestApplyInsets(webView) }
  }
`;
}
