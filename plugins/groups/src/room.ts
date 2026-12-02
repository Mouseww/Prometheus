import type { AgentRunOptions, AgentRunResult } from "@bambao/plugin-sdk";
import type { Bot, Group, GroupMessage, RunningState } from "./types.ts";
import { cleanReply, extendQueue, extractSummary, groupSection, handoffs, isPass, memberMentions, planRound, turnPrompt } from "./turns.ts";

/** Draft updates reach clients at most this often. */
const DRAFT_THROTTLE_MS = 150;

/** Tool names the "network" switch opens up under a read-only group (canonical names, as the permission gate sees them). */
export const NETWORK_TOOLS = ["web_search", "web_fetch", "browser_navigate", "browser_snapshot", "browser_screenshot", "browser_wait", "browser_tabs"];

/** Tools a group lets its bots use beyond its access level. */
export function allowedTools(group: Pick<Group, "network" | "mcp">): string[] {
	return [...(group.network === false ? [] : NETWORK_TOOLS), ...(group.mcp ? ["mcp__*"] : [])];
}

/** One bot turn may take this long before it is stopped. */
export const TURN_TIMEOUT_MS = 10 * 60_000;

export interface RoomDeps {
	group(id: string): Promise<Group | undefined>;
	updateGroup(id: string, fn: (g: Group) => Group): Promise<Group | undefined>;
	bots(): Promise<Bot[]>;
	messages(id: string): Promise<GroupMessage[]>;
	append(id: string, msg: Omit<GroupMessage, "id" | "seq" | "at">): Promise<GroupMessage>;
	run(options: AgentRunOptions): Promise<AgentRunResult>;
	sessionExists(sessionId: string): Promise<boolean>;
	roomDir(id: string): string;
	/** A bot session now belongs to a group (before its run asks for context). */
	register(sessionId: string, groupId: string, botId: string): void;
	changed(): void;
	log(message: string): void;
	now(): number;
}

export interface Rooms {
	/** Post the user's message; the bots answer in the background. */
	send(groupId: string, text: string): Promise<GroupMessage>;
	/** Stop the current turn and drop every round still waiting. */
	stop(groupId: string): boolean;
	running(groupId: string): RunningState | null;
	/** Resolves when the group has nothing left to do (tests, shutdown). */
	idle(groupId: string): Promise<void>;
	stopAll(): void;
}

interface Live {
	ctrl: AbortController;
	state: RunningState | null;
}

export function createRooms(deps: RoomDeps): Rooms {
	const chains = new Map<string, Promise<void>>();
	const live = new Map<string, Live>();
	/** Bumped by stop(): rounds queued before it are dropped. */
	const generation = new Map<string, number>();

	const setState = (groupId: string, state: RunningState | null) => {
		const l = live.get(groupId);
		if (l) l.state = state;
		deps.changed();
	};

	/** One bot's turn. Returns its reply text when it said something, else null. */
	const turn = async (groupId: string, bot: Bot, calledBy: string | undefined, signal: AbortSignal): Promise<string | null> => {
		const group = await deps.group(groupId);
		if (!group) return null;
		const all = await deps.messages(groupId);
		const saved = group.sessions[bot.id];
		const alive = saved ? await deps.sessionExists(saved) : false;
		// A session that is gone (deleted by hand) starts over with the recent history instead of only the new part.
		const fresh = alive ? all.filter((m) => m.seq > (group.cursor[bot.id] ?? 0)) : all;
		const lastSeq = all[all.length - 1]?.seq ?? 0;
		const bots = await deps.bots();
		const base0 = turnPrompt({ group, bot, fresh, bots, calledBy, rebuilt: !alive, total: all.length });
		const runtime = bot.runtime ?? "pi";
		// PI sessions get the persona through the context provider; other agents get it in the first prompt.
		const prompt = runtime !== "pi" && !alive ? `${groupSection({ group, bot, bots, roomDir: deps.roomDir(groupId) })}

---

${base0}` : base0;

		let draft = "";
		let tool: string | undefined;
		let lastPush = 0;
		const push = (force = false) => {
			const t = deps.now();
			if (!force && t - lastPush < DRAFT_THROTTLE_MS) return;
			lastPush = t;
			const l = live.get(groupId);
			if (l?.state) l.state = { ...l.state, draft: { text: draft, ...(tool ? { tool } : {}) } };
			deps.changed();
		};

		let result: AgentRunResult;
		try {
			result = await deps.run({
				cwd: deps.roomDir(groupId),
				prompt,
				name: `${group.name} · ${bot.name}`,
				access: group.access,
				allowTools: allowedTools(group),
				...(alive && saved ? { sessionId: saved } : {}),
				...(bot.model && runtime === "pi" ? { model: bot.model } : {}),
				...(!alive && runtime !== "pi" ? { runtime } : {}),
				onEvent: (e) => {
					if (e.type === "text_delta") draft += e.text;
					else tool = e.type === "tool_start" ? e.name : undefined;
					push();
				},
				timeoutMs: TURN_TIMEOUT_MS,
				signal,
				onStart: (sid) => deps.register(sid, groupId, bot.id),
			});
		} catch (err) {
			// Typically the bot's session is busy because the user opened it and is talking to it directly.
			const reason = err instanceof Error ? err.message : String(err);
			deps.log(`group ${groupId}: ${bot.name} could not run: ${reason}`);
			await deps.append(groupId, { from: { kind: "system" }, text: `${bot.name} 没能发言：${reason}`, status: "error" });
			return null;
		}

		// The group may have been deleted while the bot was talking: drop the reply instead of recreating its files.
		if (!(await deps.group(groupId))) return null;
		await deps.updateGroup(groupId, (g) => ({
			...g,
			sessions: { ...g.sessions, [bot.id]: result.sessionId },
			cursor: { ...g.cursor, [bot.id]: lastSeq },
		}));

		const text = cleanReply(result.text || draft, bot.name);
		const base = { from: { kind: "bot" as const, botId: bot.id }, sessionId: result.sessionId };
		if (result.status === "aborted") {
			if (text && !isPass(text)) await deps.append(groupId, { ...base, text, status: "aborted" });
			return null;
		}
		if (result.status === "error") {
			await deps.append(groupId, { ...base, text: text || `出错了：${result.error ?? "未知错误"}`, status: "error" });
			return null;
		}
		if (result.blocked?.length) {
			const tools = [...new Set(result.blocked.map((b) => b.tool))].join("、");
			await deps.append(groupId, { from: { kind: "system" }, text: `${bot.name} 有 ${result.blocked.length} 个操作因为群权限不够被拒绝（${tools}）。需要的话在群设置里把权限改成「可改文件」。` });
		}
		if (isPass(text)) return null;
		const mentions = handoffs(text, bot.id, group, bots);
		const split = extractSummary(text);
		await deps.append(groupId, { ...base, text: split.text, ...(split.summary ? { summary: split.summary } : {}), ...(mentions.length ? { mentions } : {}) });
		return split.text;
	};

	const round = async (groupId: string, message: GroupMessage, gen: number): Promise<void> => {
		if ((generation.get(groupId) ?? 0) !== gen) return;
		const ctrl = new AbortController();
		live.set(groupId, { ctrl, state: null });
		try {
			const group = await deps.group(groupId);
			if (!group) return;
			const bots = await deps.bots();
			let queue = planRound(group, message.text, bots);
			const calledBy = new Map<string, string>((message.mentions ?? []).map((id) => [id, "用户"]));
			const userPicked = (message.mentions ?? []).length > 0;
			let hops = 0;
			/** Members who spoke since the queue last ran dry; they are who a round-table goes back to. */
			let spoke: string[] = [];
			while (!ctrl.signal.aborted) {
				if (!queue.length) {
					// Several rounds: the round table goes round again with those who still had something to say, and the host
					// gets the floor back after a member's answer. A pass (nobody speaks) ends it.
					const cur = (await deps.group(groupId)) ?? group;
					const next = cur.mode === "all" && spoke.length > 1 ? spoke : [];
					spoke = [];
					if (!next.length) break;
					queue = next;
				}
				const current = (await deps.group(groupId)) ?? group;
				if (hops >= current.maxHops) {
					await deps.append(groupId, { from: { kind: "system" }, text: `这一轮已经发言 ${hops} 次，先停在这里。想继续就再发一条消息。` });
					break;
				}
				const [botId, ...rest] = queue;
				queue = rest;
				const bot = (await deps.bots()).find((b) => b.id === botId);
				if (!bot || !current.members.includes(bot.id)) continue;
				setState(groupId, { botId: bot.id, startedAt: deps.now(), queue });
				const reply = await turn(groupId, bot, calledBy.get(bot.id), ctrl.signal);
				hops++;
				if (reply && !ctrl.signal.aborted) {
					spoke.push(bot.id);
					const next = handoffs(reply, bot.id, current, await deps.bots());
					for (const id of next) if (!queue.includes(id)) calledBy.set(id, bot.name);
					queue = extendQueue(queue, next);
					// Host mode: a member who answered without calling on anyone hands the floor back to the host (who may pass).
					const host = current.members[0];
					if (current.mode === "host" && !userPicked && host && host !== bot.id && !next.length && !queue.includes(host)) {
						calledBy.set(host, bot.name);
						queue = extendQueue(queue, [host]);
					}
				}
			}
		} catch (err) {
			deps.log(`group ${groupId}: round failed: ${err instanceof Error ? err.message : String(err)}`);
		} finally {
			live.delete(groupId);
			deps.changed();
		}
	};

	const stop = (groupId: string): boolean => {
		generation.set(groupId, (generation.get(groupId) ?? 0) + 1);
		const l = live.get(groupId);
		if (!l) return false;
		l.ctrl.abort();
		return true;
	};

	return {
		async send(groupId, text) {
			const group = await deps.group(groupId);
			if (!group) throw new Error("no such group");
			const bots = await deps.bots();
			const members = group.members.filter((id) => bots.some((b) => b.id === id));
			const found = memberMentions(text, members, bots);
			const mentions = found === "all" ? members : found;
			const message = await deps.append(groupId, { from: { kind: "user" }, text, ...(mentions.length ? { mentions } : {}) });
			const gen = generation.get(groupId) ?? 0;
			const next = (chains.get(groupId) ?? Promise.resolve()).then(() => round(groupId, message, gen));
			chains.set(groupId, next);
			void next.finally(() => {
				if (chains.get(groupId) === next) chains.delete(groupId);
			});
			deps.changed();
			return message;
		},
		stop,
		running(groupId) {
			return live.get(groupId)?.state ?? null;
		},
		async idle(groupId) {
			while (chains.get(groupId)) await chains.get(groupId);
		},
		stopAll() {
			for (const id of [...live.keys()]) stop(id);
		},
	};
}
