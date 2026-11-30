import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/**
 * Context-window variables for a Claude Code run against a Prometheus gateway.
 *
 * Claude Code does not know third-party model names and assumes 200k for them, and a gateway run skips the user's
 * ~/.claude/settings.json (its `env` would override the relay), which loses their auto-compact window too. So both are
 * passed explicitly: the window the gateway lists for the model, and the user's own auto-compact window.
 */
export function gatewayWindowEnv(contextWindow: number | undefined, env: Record<string, string | undefined>, settings: unknown = readUserSettings()): Record<string, string> {
	const out: Record<string, string> = {};
	if (contextWindow && contextWindow > 0 && !env.CLAUDE_CODE_MAX_CONTEXT_TOKENS) out.CLAUDE_CODE_MAX_CONTEXT_TOKENS = String(Math.floor(contextWindow));
	const compact = env.CLAUDE_CODE_AUTO_COMPACT_WINDOW ?? autoCompactWindowOf(settings);
	if (compact && !env.CLAUDE_CODE_AUTO_COMPACT_WINDOW) out.CLAUDE_CODE_AUTO_COMPACT_WINDOW = compact;
	return out;
}

/** The auto-compact window the user set for Claude Code: `env.CLAUDE_CODE_AUTO_COMPACT_WINDOW`, else `autoCompactWindow`. */
export function autoCompactWindowOf(settings: unknown): string | undefined {
	if (!settings || typeof settings !== "object") return undefined;
	const s = settings as { env?: Record<string, unknown>; autoCompactWindow?: unknown };
	const fromEnv = s.env?.CLAUDE_CODE_AUTO_COMPACT_WINDOW;
	const value = fromEnv ?? s.autoCompactWindow;
	const n = Number(value);
	return Number.isFinite(n) && n > 0 ? String(Math.floor(n)) : undefined;
}

function readUserSettings(): unknown {
	try {
		const dir = process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude");
		return JSON.parse(readFileSync(join(dir, "settings.json"), "utf8"));
	} catch {
		return undefined;
	}
}
