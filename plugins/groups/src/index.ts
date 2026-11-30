import { definePlugin } from "@prometheus/plugin-sdk";
import { TEMPLATES } from "./presets.ts";
import { createRooms } from "./room.ts";
import { access, createGroupsStore, hops, InputError, memberIdsFrom, mode, validId } from "./store.ts";
import { groupSection } from "./turns.ts";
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
				}));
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
