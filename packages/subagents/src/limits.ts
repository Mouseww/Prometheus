import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

/**
 * How many subagents may run at once. Kept in `settings.json` → `subagents.limits` so the value
 * lives next to the agent definitions it governs.
 *
 * The cap is real: a child agent is a full coding session (its own prompt, context, model call and
 * tool loop). Past a handful at the same time the provider starts answering 429s and dropping
 * streams, and one child's failure then takes the whole batch down with it.
 */
export interface SubagentLimits {
	/** Runs executing at once; the rest wait as `queued`. */
	maxParallel: number;
	/** Jobs one `subagent` call may ask for at once. */
	maxBatch: number;
	/** Live runs (running + queued) one chat may hold. */
	maxActive: number;
}

export const LIMIT_FIELDS = ["maxParallel", "maxBatch", "maxActive"] as const;

export const DEFAULT_LIMITS: SubagentLimits = { maxParallel: 2, maxBatch: 4, maxActive: 6 };

/** Clamp on write and on read, so a hand-edited settings.json cannot wedge the runtime. */
const RANGE: Record<(typeof LIMIT_FIELDS)[number], [number, number]> = {
	maxParallel: [1, 8],
	maxBatch: [1, 16],
	maxActive: [1, 24],
};

export function normalizeLimits(raw: unknown): SubagentLimits {
	const o = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
	const out = { ...DEFAULT_LIMITS };
	for (const key of LIMIT_FIELDS) {
		const v = Number(o[key]);
		const [min, max] = RANGE[key];
		if (Number.isFinite(v)) out[key] = Math.min(max, Math.max(min, Math.round(v)));
	}
	// A queue that can never grow past the parallel cap would reject work for no reason.
	if (out.maxActive < out.maxParallel) out.maxActive = out.maxParallel;
	if (out.maxBatch < out.maxParallel) out.maxBatch = out.maxParallel;
	if (out.maxBatch > out.maxActive) out.maxBatch = out.maxActive;
	return out;
}

export const limitRange = (key: (typeof LIMIT_FIELDS)[number]): [number, number] => RANGE[key];

export class LimitsStore {
	private readonly settingsFile: string;

	/** `agentDir` is the scope the limits are read from; the file is the same `settings.json` AgentStore writes. */
	constructor(userSettingsFile: string) {
		this.settingsFile = userSettingsFile;
	}

	/** `~/.pi/agent/settings.json` of a given agent dir. */
	static at(agentDir: string): LimitsStore {
		return new LimitsStore(join(agentDir, "settings.json"));
	}

	async read(): Promise<SubagentLimits> {
		try {
			const settings = JSON.parse(await readFile(this.settingsFile, "utf8")) as Record<string, unknown>;
			const sub = settings.subagents && typeof settings.subagents === "object" ? (settings.subagents as Record<string, unknown>) : {};
			return normalizeLimits(sub.limits);
		} catch {
			return { ...DEFAULT_LIMITS };
		}
	}

	async write(patch: unknown): Promise<SubagentLimits> {
		const next = normalizeLimits({ ...(await this.read()), ...(patch && typeof patch === "object" ? patch : {}) });
		let settings: Record<string, unknown> = {};
		try {
			settings = JSON.parse(await readFile(this.settingsFile, "utf8")) as Record<string, unknown>;
		} catch {
			settings = {};
		}
		const sub = settings.subagents && typeof settings.subagents === "object" ? { ...(settings.subagents as Record<string, unknown>) } : {};
		sub.limits = next;
		await writeFile(this.settingsFile, `${JSON.stringify({ ...settings, subagents: sub }, null, 2)}\n`, "utf8");
		return next;
	}
}
