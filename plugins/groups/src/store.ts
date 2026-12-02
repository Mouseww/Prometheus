import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { createJsonStore, type JsonStore } from "@bambao/plugin-sdk";
import type { ModelRef } from "@bambao/protocol";
import { PRESETS, presetBot, TEMPLATES } from "./presets.ts";
import {
	type Bot,
	DEFAULT_MAX_HOPS,
	type Group,
	type GroupAccess,
	type GroupMessage,
	type GroupMode,
	MAX_HOPS_LIMIT,
	MAX_MESSAGES,
	MAX_TEXT,
} from "./types.ts";

interface MessageFile {
	list: GroupMessage[];
	/** Highest seq ever given out, kept across a clear. */
	last?: number;
}

export class InputError extends Error {}

const newId = () => randomUUID().slice(0, 8);
const ID_RE = /^[a-zA-Z0-9_-]{1,64}$/;

/** Ids arrive from clients and become file names: only plain tokens are accepted. */
export function validId(value: unknown): string {
	const id = String(value ?? "");
	if (!ID_RE.test(id)) throw new InputError("bad id");
	return id;
}

const text = (value: unknown, max: number): string => (typeof value === "string" ? value.trim().slice(0, max) : "");

function model(value: unknown): ModelRef | undefined {
	if (!value || typeof value !== "object") return undefined;
	const m = value as Record<string, unknown>;
	const provider = text(m.provider, 200);
	const id = text(m.id, 200);
	return provider && id ? { provider, id } : undefined;
}

export const mode = (value: unknown): GroupMode => (value === "all" ? "all" : "host");
export const access = (value: unknown): GroupAccess => (value === "edits" || value === "full" ? value : "readonly");
export const hops = (value: unknown): number => {
	const n = Math.round(Number(value));
	return Number.isFinite(n) ? Math.min(MAX_HOPS_LIMIT, Math.max(1, n)) : DEFAULT_MAX_HOPS;
};

/** A bot as the client sent it, cleaned. Throws when it has no name. */
export function cleanBot(input: unknown, existing: Bot | undefined, now: number): Bot {
	const b = (input ?? {}) as Record<string, unknown>;
	const name = text(b.name, 24).replace(/[@\s]+/g, "");
	if (!name) throw new InputError("bot needs a name");
	const m = model(b.model);
	return {
		id: existing?.id ?? newId(),
		name,
		avatar: text(b.avatar, 8) || "🤖",
		intro: text(b.intro, 120),
		persona: text(b.persona, MAX_TEXT),
		...(m ? { model: m } : {}),
		...(b.runtime === "claude-code" || b.runtime === "codex" ? { runtime: b.runtime } : {}),
		...(existing?.preset ? { preset: existing.preset } : {}),
		createdAt: existing?.createdAt ?? now,
	};
}

export interface GroupsStore {
	readonly roomsDir: string;
	roomDir(id: string): string;
	bots(): Promise<Bot[]>;
	saveBot(input: unknown): Promise<Bot>;
	removeBot(id: string): Promise<void>;
	groups(): Promise<Group[]>;
	group(id: string): Promise<Group | undefined>;
	createGroup(input: { name?: unknown; topic?: unknown; members?: unknown; mode?: unknown; template?: unknown }): Promise<Group>;
	updateGroup(id: string, fn: (g: Group) => Group): Promise<Group | undefined>;
	removeGroup(id: string): Promise<boolean>;
	messages(id: string): Promise<GroupMessage[]>;
	append(id: string, msg: Omit<GroupMessage, "id" | "seq" | "at">): Promise<GroupMessage>;
	clearMessages(id: string): Promise<void>;
}

export function createGroupsStore(dataDir: string, now: () => number = Date.now): GroupsStore {
	const roomsDir = join(dataDir, "rooms");
	mkdirSync(roomsDir, { recursive: true });
	const roomDir = (id: string) => join(roomsDir, validId(id));

	// Presets are seeded once; a user who deletes them all keeps an empty list.
	const botStore = createJsonStore<{ seeded?: boolean; list: Bot[] }>(join(dataDir, "bots.json"), () => ({ list: [] }));
	const groupStore = createJsonStore<{ list: Group[] }>(join(dataDir, "groups.json"), () => ({ list: [] }));
	const messageStores = new Map<string, JsonStore<MessageFile>>();
	const messageStore = (id: string) => {
		const key = validId(id);
		let s = messageStores.get(key);
		if (!s) {
			s = createJsonStore(join(dataDir, "messages", `${key}.json`), () => ({ list: [], last: 0 }));
			messageStores.set(key, s);
		}
		return s;
	};

	const bots = async (): Promise<Bot[]> => {
		const cur = await botStore.read();
		if (cur.seeded) return cur.list;
		const seeded = await botStore.update((c) => (c.seeded ? c : { seeded: true, list: [...c.list, ...PRESETS.map((p) => presetBot(p, newId(), now()))] }));
		return seeded.list;
	};

	return {
		roomsDir,
		roomDir,
		bots,
		async saveBot(input) {
			const all = await bots();
			const rawId = (input as { id?: unknown } | undefined)?.id;
			const existing = rawId ? all.find((b) => b.id === String(rawId)) : undefined;
			if (rawId && !existing) throw new InputError("no such bot");
			const bot = cleanBot(input, existing, now());
			if (all.some((b) => b.id !== bot.id && b.name.toLowerCase() === bot.name.toLowerCase())) throw new InputError("name taken");
			await botStore.update((c) => ({ ...c, list: existing ? c.list.map((b) => (b.id === bot.id ? bot : b)) : [...c.list, bot] }));
			return bot;
		},
		async removeBot(id) {
			await bots();
			await botStore.update((c) => ({ ...c, list: c.list.filter((b) => b.id !== id) }));
			await groupStore.update((c) => ({ list: c.list.map((g) => (g.members.includes(id) ? { ...g, members: g.members.filter((m) => m !== id), updatedAt: now() } : g)) }));
		},
		async groups() {
			return (await groupStore.read()).list;
		},
		async group(id) {
			return (await groupStore.read()).list.find((g) => g.id === id);
		},
		async createGroup(input) {
			const all = await bots();
			const template = TEMPLATES.find((t) => t.id === input.template);
			const fromTemplate = template
				? template.presets.map((p) => all.find((b) => b.preset === p)?.id).filter((id): id is string => Boolean(id))
				: [];
			const members = memberIdsFrom(input.members, all);
			const g: Group = {
				id: newId(),
				name: text(input.name, 40) || template?.name || "新群组",
				topic: text(input.topic, 200) || template?.topic || "",
				members: members.length ? members : fromTemplate,
				mode: input.mode === undefined && template ? template.mode : mode(input.mode),
				access: "readonly",
				maxHops: DEFAULT_MAX_HOPS,
				sessions: {},
				cursor: {},
				createdAt: now(),
				updatedAt: now(),
			};
			mkdirSync(roomDir(g.id), { recursive: true });
			await groupStore.update((c) => ({ list: [g, ...c.list] }));
			return g;
		},
		async updateGroup(id, fn) {
			let out: Group | undefined;
			await groupStore.update((c) => ({
				list: c.list.map((g) => {
					if (g.id !== id) return g;
					out = { ...fn(g), id: g.id, updatedAt: now() };
					return out;
				}),
			}));
			return out;
		},
		async removeGroup(id) {
			const before = (await groupStore.read()).list.length;
			const after = await groupStore.update((c) => ({ list: c.list.filter((g) => g.id !== id) }));
			await rm(join(dataDir, "messages", `${validId(id)}.json`), { force: true });
			messageStores.delete(id);
			return after.list.length < before;
		},
		async messages(id) {
			return (await messageStore(id).read()).list;
		},
		async append(id, msg) {
			let added: GroupMessage | undefined;
			await messageStore(id).update((c) => {
				const seq = Math.max(c.last ?? 0, c.list[c.list.length - 1]?.seq ?? 0) + 1;
				added = { ...msg, text: msg.text.slice(0, MAX_TEXT * 4), id: newId(), seq, at: now() };
				return { list: [...c.list, added].slice(-MAX_MESSAGES), last: seq };
			});
			await groupStore.update((c) => ({ list: c.list.map((g) => (g.id === id ? { ...g, updatedAt: now() } : g)) }));
			return added as GroupMessage;
		},
		async clearMessages(id) {
			// The sequence keeps counting so cursors stay meaningful; the bots also start new sessions (see clear in index.ts).
			await messageStore(id).update((c) => ({ list: [], last: Math.max(c.last ?? 0, c.list[c.list.length - 1]?.seq ?? 0) }));
		},
	};
}

/** Members kept in order, unknown and duplicate ids dropped. */
export function memberIdsFrom(value: unknown, known: readonly Bot[]): string[] {
	if (!Array.isArray(value)) return [];
	const ids = value.map(String).filter((id) => known.some((b) => b.id === id));
	return ids.filter((id, i) => ids.indexOf(id) === i);
}
