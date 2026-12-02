import { definePlugin } from "@bambao/plugin-sdk";
import { TEMPLATES } from "./presets.ts";
import { createRooms } from "./room.ts";
import { access, createGroupsStore, hops, InputError, memberIdsFrom, mode, validId } from "./store.ts";
import { groupSection } from "./turns.ts";
import { readHistory } from "./history.ts";
import { exportJson, exportMarkdown, forwardText, parseImport } from "./transfer.ts";
import type { Group, GroupMessage } from "./types.ts";
import { MAX_TEXT } from "./types.ts";

const NAME = "groups";
/** Messages a client gets when it opens a group; older ones stay on disk. */
const OPEN_MESSAGES = 300;

export interface GroupSummary extends Group {
	last: Pick<GroupMessage, "from" | "text" | "at"> | null;
	running: boolean;
}

export default definePlugin({
	name: NAME,
	version: "0.1.0",
	optional: true,
	async setup(ctx) {
		// Bots run through the in-process session host (runAgent); the terminal build has none.
		if (ctx.host !== "server") return;

		const store = createGroupsStore(ctx.dataDir);
		/** Bot session -> where it belongs, so the context provider can hand it its persona. */
		const registry = new Map<string, { groupId: string; botId: string }>();
		for (const g of await store.groups()) for (const [botId, sid] of Object.entries(g.sessions)) registry.set(sid, { groupId: g.id, botId });

		const rooms = createRooms({
			group: (id) => store.group(id),
			updateGroup: (id, fn) => store.updateGroup(id, fn),
			bots: () => store.bots(),
			messages: (id) => store.messages(id),
			append: (id, m) => store.append(id, m),
			run: (o) => ctx.runAgent(o),
			sessionExists: (id) => ctx.sessionExists(id),
			roomDir: (id) => store.roomDir(id),
			register: (sid, groupId, botId) => registry.set(sid, { groupId, botId }),
			changed: () => ctx.notifyChanged(),
			log: (m) => ctx.log.warn(m),
			now: () => Date.now(),
		});
		ctx.onDispose(() => rooms.stopAll());

		const requireGroup = async (params: Record<string, unknown>): Promise<Group> => {
			const g = await store.group(validId(params.id));
			if (!g) throw new InputError("no such group");
			return g;
		};
		/** Client input errors surface as the message; anything else is logged with detail and reported plainly. */
		const handle =
			<T>(fn: (p: Record<string, unknown>) => Promise<T>) =>
			async (params: Record<string, unknown>): Promise<T> => {
				try {
					return await fn(params ?? {});
				} catch (err) {
					if (err instanceof InputError) throw err;
					ctx.log.error(`groups: ${err instanceof Error ? (err.stack ?? err.message) : String(err)}`);
					throw new Error("groups: internal error");
				}
			};

		// Where the bots' working folders live: the app hides their sessions and folders from its lists by this root.
		ctx.rpc("info", () => ({ root: store.roomsDir }));

		ctx.rpc(
			"list",
			handle(async () => {
				const groups = await store.groups();
				const summaries: GroupSummary[] = await Promise.all(
					groups.map(async (g) => {
						const msgs = await store.messages(g.id);
						const last = msgs[msgs.length - 1];
						return { ...g, last: last ? { from: last.from, text: last.text.slice(0, 200), at: last.at } : null, running: rooms.running(g.id) !== null };
					}),
				);
				return { groups: summaries, bots: await store.bots(), templates: TEMPLATES };
			}),
		);

		ctx.rpc(
			"get",
			handle(async (p) => {
				const group = await requireGroup(p);
				const messages = await store.messages(group.id);
				return { group, messages: messages.slice(-OPEN_MESSAGES), running: rooms.running(group.id), dir: store.roomDir(group.id) };
			}),
		);

		ctx.rpc(
			"create",
			handle(async (p) => {
				const group = await store.createGroup({ name: p.name, topic: p.topic, members: p.members, mode: p.mode, template: p.template });
				ctx.notifyChanged();
				return { group };
			}),
		);

		ctx.rpc(
			"update",
			handle(async (p) => {
				const cur = await requireGroup(p);
				const bots = await store.bots();
				const group = await store.updateGroup(cur.id, (g) => ({
					...g,
					...(typeof p.name === "string" && p.name.trim() ? { name: p.name.trim().slice(0, 40) } : {}),
					...(typeof p.topic === "string" ? { topic: p.topic.trim().slice(0, 200) } : {}),
					...(p.members !== undefined ? { members: memberIdsFrom(p.members, bots) } : {}),
					...(p.mode !== undefined ? { mode: mode(p.mode) } : {}),
					...(p.access !== undefined ? { access: access(p.access) } : {}),
					...(p.maxHops !== undefined ? { maxHops: hops(p.maxHops) } : {}),
					...(typeof p.network === "boolean" ? { network: p.network } : {}),
					...(typeof p.mcp === "boolean" ? { mcp: p.mcp } : {}),
					...(typeof p.archived === "boolean" ? { archived: p.archived } : {}),
				}));
				if (p.archived === true) rooms.stop(cur.id);
				ctx.notifyChanged();
				return { group };
			}),
		);

		ctx.rpc(
			"remove",
			handle(async (p) => {
				const id = validId(p.id);
				rooms.stop(id);
				const ok = await store.removeGroup(id);
				ctx.notifyChanged();
				return { ok };
			}),
		);

		ctx.rpc(
			"send",
			handle(async (p) => {
				const group = await requireGroup(p);
				const text = typeof p.text === "string" ? p.text.trim() : "";
				if (!text) throw new InputError("empty message");
				if (text.length > MAX_TEXT) throw new InputError("message too long");
				if (!group.members.length) throw new InputError("group has no members");
				return { message: await rooms.send(group.id, text) };
			}),
		);

		ctx.rpc(
			"stop",
			handle(async (p) => ({ ok: rooms.stop(validId(p.id)) })),
		);

		ctx.rpc(
			"clear",
			handle(async (p) => {
				const group = await requireGroup(p);
				rooms.stop(group.id);
				await rooms.idle(group.id);
				await store.clearMessages(group.id);
				// The bots' sessions remember the old talk; starting new ones makes "clear" mean what it says.
				await store.updateGroup(group.id, (g) => ({ ...g, sessions: {}, cursor: {} }));
				ctx.notifyChanged();
				return { ok: true };
			}),
		);

		ctx.rpc(
			"export",
			handle(async (p) => {
				const group = await requireGroup(p);
				const bots = await store.bots();
				if (p.format === "markdown") return { filename: `${group.name}.md`, content: exportMarkdown(group, bots, await store.messages(group.id)) };
				return { filename: `${group.name}.group.json`, content: exportJson(group, bots) };
			}),
		);

		ctx.rpc(
			"import",
			handle(async (p) => {
				const data = parseImport(p.data);
				const existing = await store.bots();
				const ids: string[] = [];
				for (const b of data.bots) {
					// A bot with the same name is reused (merged), so importing twice does not pile up copies.
					const same = existing.find((e) => e.name.toLowerCase() === String(b.name ?? "").toLowerCase());
					const bot = same ?? (await store.saveBot({ ...b, id: undefined }));
					if (!same) existing.push(bot);
					ids.push(bot.id);
				}
				const group = await store.createGroup({ name: data.name, topic: data.topic, members: ids, mode: data.mode });
				const patched = await store.updateGroup(group.id, (g) => ({ ...g, access: access(data.access), maxHops: hops(data.maxHops), ...(typeof data.network === "boolean" ? { network: data.network } : {}), ...(typeof data.mcp === "boolean" ? { mcp: data.mcp } : {}) }));
				ctx.notifyChanged();
				return { group: patched ?? group };
			}),
		);

		ctx.rpc(
			"forward",
			handle(async (p) => {
				const from = await requireGroup({ id: p.from });
				const to = await requireGroup({ id: p.to });
				const seq = Number(p.seq);
				const msg = (await store.messages(from.id)).find((m) => m.seq === seq);
				if (!msg) throw new InputError("no such message");
				const text = forwardText(from.name, msg, await store.bots());
				if (p.respond === true && to.members.length) return { message: await rooms.send(to.id, text) };
				const message = await store.append(to.id, { from: { kind: "user" }, text });
				ctx.notifyChanged();
				return { message };
			}),
		);

		ctx.rpc(
			"bot.save",
			handle(async (p) => {
				const bot = await store.saveBot(p.bot);
				ctx.notifyChanged();
				return { bot };
			}),
		);

		ctx.rpc(
			"bot.remove",
			handle(async (p) => {
				await store.removeBot(validId(p.id));
				ctx.notifyChanged();
				return { ok: true };
			}),
		);

		ctx.tools.register({
			name: "group_history",
			label: "Group history",
			description: "Read earlier messages of the group chat you are in, in full. Filter by #seq range, speaker or keyword. Only works inside a group chat.",
			promptSnippet: "group_history: read full earlier messages of this group chat (by #seq, speaker, keyword)",
			annotations: { readOnlyHint: true },
			parameters: {
				type: "object",
				properties: {
					from: { type: "integer", description: "first #seq" },
					to: { type: "integer", description: "last #seq" },
					speaker: { type: "string", description: "member name, or 用户" },
					query: { type: "string", description: "keyword" },
					limit: { type: "integer", description: "messages to return (default 10, max 30)" },
				},
			},
			async execute(_id, p, _signal, _update, tc) {
				const at = tc.sessionId ? registry.get(tc.sessionId) : undefined;
				const reply = (text: string, isError = false) => ({ content: [{ type: "text" as const, text }], ...(isError ? { isError } : {}) });
				if (!at) return reply("这里不是群聊。", true);
				const [bots, all] = await Promise.all([store.bots(), store.messages(at.groupId)]);
				return reply(readHistory(all, bots, p ?? {}));
			},
		});

		ctx.context.provide(async (req) => {
			const at = req.sessionId ? registry.get(req.sessionId) : undefined;
			if (!at) return undefined;
			const [group, bots] = await Promise.all([store.group(at.groupId), store.bots()]);
			const bot = bots.find((b) => b.id === at.botId);
			if (!group || !bot) return undefined;
			return { static: { sections: { group_chat: groupSection({ group, bot, bots, roomDir: store.roomDir(group.id) }) } } };
		});
	},
});
