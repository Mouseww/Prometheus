// The TUI is PI's own interactive mode, and PI names itself from the `piConfig.name` of its package.json ("pi" when absent):
// the help text, the window title, the welcome line and every "run `pi ...`" hint. That file is not ours, so the TUI starts
// PI from a shell directory instead: a copy of PI's package.json carrying the Bambao name, with every other entry linked to
// the real package. PI finds its assets (themes, docs, node_modules) through that directory, so nothing else changes.
import { copyFile, mkdir, readFile, readdir, rm, stat, symlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const PI_PACKAGE = "@earendil-works/pi-coding-agent";
const APP_NAME = "bambao";
/** Bumped when the shell layout changes, so an older one is rebuilt. */
const SHELL_VERSION = 1;

/** Walks up from PI's entry file to the folder holding its package.json. */
async function findPiPackageDir(): Promise<string> {
	let dir = dirname(fileURLToPath(import.meta.resolve(PI_PACKAGE)));
	for (;;) {
		try {
			const pkg = JSON.parse(await readFile(join(dir, "package.json"), "utf8")) as { name?: string };
			if (pkg.name === PI_PACKAGE) return dir;
		} catch {
			// no package.json here; keep climbing
		}
		const parent = dirname(dir);
		if (parent === dir) throw new Error(`cannot find the ${PI_PACKAGE} package`);
		dir = parent;
	}
}

async function link(target: string, path: string): Promise<void> {
	if ((await stat(target)).isDirectory()) await symlink(target, path, "junction");
	else await copyFile(target, path);
}

/** Builds (or reuses) the shell directory and returns it. */
export async function ensureBambaoShell(): Promise<string> {
	const piDir = await findPiPackageDir();
	const pkg = JSON.parse(await readFile(join(piDir, "package.json"), "utf8")) as { version?: string; piConfig?: Record<string, unknown> };
	// Not through core: PI reads its package.json when it is first imported, and core imports PI.
	const shell = join(process.env.BAMBAO_HOME || process.env.PROMETHEUS_HOME || join(homedir(), ".bambao"), "pi-shell");
	const stamp = join(shell, ".stamp");
	const want = JSON.stringify({ shell: SHELL_VERSION, pi: pkg.version, from: piDir });
	if ((await readFile(stamp, "utf8").catch(() => "")) === want) return shell;

	await mkdir(shell, { recursive: true });
	for (const name of await readdir(piDir)) {
		if (name === "package.json") continue;
		// A stale link from an older PI version points at a folder that may be gone: replace it.
		await rm(join(shell, name), { recursive: true, force: true });
		await link(join(piDir, name), join(shell, name));
	}
	// The config folder stays `.pi`: the data a plain PI wrote there keeps working.
	const next = { ...pkg, piConfig: { ...pkg.piConfig, name: APP_NAME, configDir: (pkg.piConfig?.configDir as string | undefined) ?? ".pi" } };
	await writeFile(join(shell, "package.json"), JSON.stringify(next, null, 2));
	await writeFile(stamp, want);
	return shell;
}

/**
 * PI names its override variables after the app: with the name `bambao` it reads `BAMBAO_CODING_AGENT_DIR` instead of
 * `PI_CODING_AGENT_DIR`. Whoever set the old ones keeps their effect.
 */
export function carryOverPiEnv(env: NodeJS.ProcessEnv = process.env): void {
	for (const suffix of ["CODING_AGENT_DIR", "CODING_AGENT_SESSION_DIR"]) {
		const old = env[`PI_${suffix}`];
		if (old && !env[`BAMBAO_${suffix}`]) env[`BAMBAO_${suffix}`] = old;
	}
}
