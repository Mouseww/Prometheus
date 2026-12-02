import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import type { AgentRunOptions, AgentRunResult } from "@bambao/plugin-sdk";
import { createRooms, type RoomDeps } from "../src/room.ts";
import { cleanBot, createGroupsStore, hops, InputError, validId } from "../src/store.ts";
import { cleanReply, extendQueue, groupSection, handoffs, isPass, parseMentions, planRound, transcript, turnPrompt } from "../src/turns.ts";
import type { Bot, GroupMessage } from "../src/types.ts";

const dirs: string[] = [];
const tmp = () => {
	const d = mkdtempSync(join(tmpdir(), "groups-"));
	dirs.push(d);
	return d;
};
afterEach(() => {
	for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

const bot = (id: string, name: string): Bot => ({ id, name, avatar: "🤖", intro: `${name} intro`, persona: `${name} persona`, createdAt: 0 });
const host = bot("h", "主持人");
const writer = bot("w", "写手");
const writerPro = bot("wp", "写手Pro");
const critic = bot("c", "评审");
const bots = [host, writer, writerPro, critic];
const msg = (seq: number, from: GroupMessage["from"], text: string): GroupMessage => ({ id: `m${seq}`, seq, at: seq, from, text });

describe("parseMentions", () => {
	it("finds bots in the order they are mentioned, once each", () => {
		expect(parseMentions("@评审 看看，然后 @写手 改一下，@评审 再看", bots)).toEqual(["c", "w"]);
	});
	it("prefers the longer name when one name starts with another", () => {
		expect(parseMentions("@写手Pro 来写", bots)).toEqual(["wp"]);
		expect(parseMentions("@写手pro 和 @写手", bots)).toEqual(["wp", "w"]);
	});
	it("treats @所有人 / @all as everyone", () => {
		expect(parseMentions("@所有人 说说看", bots)).toBe("all");
		expect(parseMentions("hi @ALL", bots)).toBe("all");
		expect(parseMentions("@allison", [bot("a", "allison")])).toEqual(["a"]);
	});
	it("ignores text without @", () => {
		expect(parseMentions("写手你好", bots)).toEqual([]);
	});
});

describe("planRound", () => {
	const group = { members: ["h", "w", "c"], mode: "host" as const };
	it("lets the host answer when nobody is mentioned", () => {
		expect(planRound(group, "写个标题", bots)).toEqual(["h"]);
	});
	it("asks every member in order in round-table mode", () => {
		expect(planRound({ ...group, mode: "all" }, "怎么看", bots)).toEqual(["h", "w", "c"]);
	});
	it("follows mentions, but only of members", () => {
		expect(planRound(group, "@评审 @写手Pro", bots)).toEqual(["c"]);
		expect(planRound(group, "@所有人", bots)).toEqual(["h", "w", "c"]);
	});
	it("returns nobody for an empty group", () => {
		expect(planRound({ members: [], mode: "host" }, "hi", bots)).toEqual([]);
	});
});

describe("hand-offs and replies", () => {
	const group = { members: ["h", "w", "c"] };
	it("hands on to mentioned members, never to the speaker", () => {
		expect(handoffs("@写手 请起草，@主持人 我先不说", "h", group, bots)).toEqual(["w"]);
		expect(handoffs("@所有人", "w", group, bots)).toEqual(["h", "c"]);
	});
	it("extends the queue without duplicates", () => {
		expect(extendQueue(["c"], ["w", "c", "w"])).toEqual(["c", "w"]);
	});
	it("recognises a pass", () => {
		for (const t of ["[PASS]", " pass ", "[pass]。", ""]) expect(isPass(t)).toBe(true);
		expect(isPass("I pass on this one, but...")).toBe(false);
	});
	it("strips the bot's own name from the start of a reply", () => {
		expect(cleanReply("写手：正文", "写手")).toBe("正文");
		expect(cleanReply("**写手**: 正文", "写手")).toBe("正文");
		expect(cleanReply("评审说得对", "写手")).toBe("评审说得对");
	});
});

describe("prompts", () => {
	const messages = [msg(1, { kind: "user" }, "写首诗"), msg(2, { kind: "bot", botId: "w" }, "春眠不觉晓"), msg(3, { kind: "bot", botId: "c" }, "抄的")];
	it("labels speakers and calls the reader 你", () => {
		const t = transcript(messages, bots, "w");
		expect(t).toContain("用户: 写首诗");
		expect(t).toContain("你: 春眠不觉晓");
		expect(t).toContain("评审: 抄的");
	});
	it("leaves the bot's own lines out of its turn prompt and says who called", () => {
		const p = turnPrompt({ group: { name: "诗社", mode: "host", members: ["h", "w"] }, bot: writer, fresh: messages, bots, calledBy: "评审" });
		expect(p).not.toContain("春眠不觉晓");
		expect(p).toContain("评审 点名让你回答");
		expect(p).toContain("[PASS]");
	});
	it("describes the room: persona, other members, shared folder", () => {
		const s = groupSection({ group: { name: "诗社", topic: "写诗", members: ["h", "w"] }, bot: writer, bots, roomDir: "/rooms/x" });
		expect(s).toContain("写手 persona");
		expect(s).toContain("主持人：主持人 intro");
		expect(s).not.toContain("评审：");
		expect(s).toContain("/rooms/x");
	});
});

describe("store", () => {
	it("seeds the presets once and keeps the user's deletions", async () => {
		const s = createGroupsStore(tmp());
		const first = await s.bots();
		expect(first.length).toBeGreaterThanOrEqual(4);
		await s.removeBot(first[0]?.id as string);
		expect((await s.bots()).length).toBe(first.length - 1);
	});
	it("creates a group from a template with its preset members", async () => {
		const s = createGroupsStore(tmp());
		const g = await s.createGroup({ template: "writing" });
		const all = await s.bots();
		expect(g.name).toBe("写作工作室");
		expect(g.members.map((id) => all.find((b) => b.id === id)?.preset)).toEqual(["host", "writer", "critic"]);
		expect(g.access).toBe("readonly");
	});
	it("numbers messages and keeps counting after a clear", async () => {
		const s = createGroupsStore(tmp());
		const g = await s.createGroup({ name: "x" });
		await s.append(g.id, { from: { kind: "user" }, text: "a" });
		const b = await s.append(g.id, { from: { kind: "user" }, text: "b" });
		expect(b.seq).toBe(2);
		await s.clearMessages(g.id);
		expect(await s.messages(g.id)).toEqual([]);
		expect((await s.append(g.id, { from: { kind: "user" }, text: "c" })).seq).toBe(3);
	});
	it("removing a bot takes it out of every group", async () => {
		const s = createGroupsStore(tmp());
		const g = await s.createGroup({ template: "writing" });
		await s.removeBot(g.members[1] as string);
		expect((await s.group(g.id))?.members.length).toBe(2);
	});
	it("refuses duplicate names, unnamed bots and unsafe ids", async () => {
		const s = createGroupsStore(tmp());
		await expect(s.saveBot({ name: "主持人" })).rejects.toBeInstanceOf(InputError);
		expect(() => cleanBot({ name: " @ " }, undefined, 0)).toThrow(InputError);
		expect(cleanBot({ name: "小 明@", avatar: "" }, undefined, 0)).toMatchObject({ name: "小明", avatar: "🤖" });
		expect(() => validId("../x")).toThrow(InputError);
		expect(hops(99)).toBe(20);
		expect(hops("x")).toBe(12);
	});
});

/** A room over a real store, with scripted bot replies instead of the agent. */
function harness(replies: Record<string, (o: AgentRunOptions, n: number) => Partial<AgentRunResult> | Promise<Partial<AgentRunResult>>>) {
	const store = createGroupsStore(tmp());
	const runs: AgentRunOptions[] = [];
	const registered: string[] = [];
	let sessions = 0;
	const deps: RoomDeps = {
		group: (id) => store.group(id),
		updateGroup: (id, fn) => store.updateGroup(id, fn),
		bots: () => store.bots(),
		messages: (id) => store.messages(id),
		append: (id, m) => store.append(id, m),
		roomDir: (id) => store.roomDir(id),
		sessionExists: async () => true,
		register: (sid) => registered.push(sid),
		changed: () => {},
		log: () => {},
		now: () => 0,
		async run(o) {
			runs.push(o);
			const sid = o.sessionId ?? `s${++sessions}`;
			o.onStart?.(sid);
			const name = o.name?.split(" · ")[1] ?? "";
			const r = await (replies[name]?.(o, runs.length) ?? { text: "[PASS]" });
			return { sessionId: sid, status: "success", access: o.access, text: "", ...r };
		},
	};
	return { store, runs, registered, rooms: createRooms(deps) };
}

describe("rooms", () => {
	it("runs the host, then whoever it hands on to, and records sessions", async () => {
		let hostTurns = 0;
		const h = harness({ 主持人: () => (++hostTurns === 1 ? { text: "@写手 写个标题" } : { text: "[PASS]" }), 写手: () => ({ text: "写手：春天来了" }) });
		const g = await h.store.createGroup({ template: "writing" });
		await h.rooms.send(g.id, "帮我写个标题");
		await h.rooms.idle(g.id);
		const msgs = await h.store.messages(g.id);
		expect(msgs.map((m) => m.text)).toEqual(["帮我写个标题", "@写手 写个标题", "春天来了"]);
		expect(h.runs[1]?.prompt).toContain("主持人 点名让你回答");
		const after = await h.store.group(g.id);
		expect(Object.keys(after?.sessions ?? {}).length).toBe(2);
		expect(h.registered.length).toBe(3);
		expect(h.rooms.running(g.id)).toBeNull();
	});

	it("continues a bot's own session and shows it only what is new", async () => {
		const h = harness({ 主持人: () => ({ text: "好的" }) });
		const g = await h.store.createGroup({ template: "writing" });
		await h.rooms.send(g.id, "第一句");
		await h.rooms.idle(g.id);
		await h.rooms.send(g.id, "第二句");
		await h.rooms.idle(g.id);
		expect(h.runs[1]?.sessionId).toBe(h.runs[0] && "s1");
		expect(h.runs[1]?.prompt).toContain("第二句");
		expect(h.runs[1]?.prompt).not.toContain("第一句");
	});

	it("host mode: the host gets the floor back after a member answers, and a PASS ends it", async () => {
		const hostCalls: number[] = [];
		const h = harness({
			主持人: (_o, n) => {
				hostCalls.push(n);
				return hostCalls.length === 1 ? { text: "@写手 写一段" } : { text: "[PASS]" };
			},
			写手: () => ({ text: "写好了" }),
		});
		const g = await h.store.createGroup({ template: "writing" });
		await h.rooms.send(g.id, "来个故事");
		await h.rooms.idle(g.id);
		expect(h.runs.map((r) => r.name?.split(" · ")[1])).toEqual(["主持人", "写手", "主持人"]);
	});
	it("round table goes round again until fewer than two have something to say", async () => {
		let n = 0;
		const h = harness({ 主持人: () => (++n <= 2 ? { text: `观点${n}` } : { text: "[PASS]" }), 写手: () => (n <= 2 ? { text: "回应" } : { text: "[PASS]" }), 评审: () => ({ text: "[PASS]" }) });
		const g = await h.store.createGroup({ template: "writing", mode: "all" });
		await h.rooms.send(g.id, "讨论一下");
		await h.rooms.idle(g.id);
		expect(h.runs.length).toBeGreaterThan((await h.store.groups())[0]!.members.length);
	});
	it("opens network tools for a read-only group and MCP only when asked", async () => {
		const h = harness({ 主持人: () => ({ text: "好" }) });
		const g = await h.store.createGroup({ template: "writing" });
		await h.rooms.send(g.id, "查一下");
		await h.rooms.idle(g.id);
		expect(h.runs[0]?.allowTools).toContain("web_search");
		expect(h.runs[0]?.allowTools).not.toContain("mcp__*");
	});
	it("stops bots that keep handing work to each other", async () => {
		const h = harness({ 主持人: () => ({ text: "@写手 你来" }), 写手: () => ({ text: "@主持人 你来" }) });
		const g = await h.store.createGroup({ template: "writing" });
		await h.store.updateGroup(g.id, (x) => ({ ...x, maxHops: 3 }));
		await h.rooms.send(g.id, "开始");
		await h.rooms.idle(g.id);
		expect(h.runs.length).toBe(3);
		const last = (await h.store.messages(g.id)).at(-1);
		expect(last?.from.kind).toBe("system");
	});

	it("hides passes, reports errors and refused calls", async () => {
		const h = harness({
			主持人: () => ({ text: "[PASS]" }),
			写手: () => ({ status: "error", error: "no key" }),
			评审: () => ({ text: "看过了", blocked: [{ tool: "write", reason: "readonly" }] }),
		});
		const g = await h.store.createGroup({ template: "roundtable" });
		await h.rooms.send(g.id, "大家说说");
		await h.rooms.idle(g.id);
		const msgs = await h.store.messages(g.id);
		expect(msgs.some((m) => m.text === "[PASS]")).toBe(false);
		expect(msgs.find((m) => m.status === "error")?.text).toContain("no key");
		expect(msgs.some((m) => m.from.kind === "system" && m.text.includes("write"))).toBe(true);
		expect(msgs.at(-1)?.text).toBe("看过了");
	});

	it("stop aborts the current turn and drops queued rounds", async () => {
		let release: () => void = () => {};
		const h = harness({
			主持人: (o) =>
				new Promise((resolve) => {
					release = () => resolve({ status: "aborted", text: "" });
					o.signal?.addEventListener("abort", () => release());
				}),
		});
		const g = await h.store.createGroup({ template: "writing" });
		await h.rooms.send(g.id, "一");
		await h.rooms.send(g.id, "二");
		await new Promise((r) => setTimeout(r, 20));
		expect(h.rooms.running(g.id)?.botId).toBe(g.members[0]);
		expect(h.rooms.stop(g.id)).toBe(true);
		await h.rooms.idle(g.id);
		expect(h.runs.length).toBe(1);
		expect((await h.store.messages(g.id)).map((m) => m.text)).toEqual(["一", "二"]);
	});

	it("records who the user addressed and lets a thrown run become a system note", async () => {
		const h = harness({
			评审: () => {
				throw new Error("busy");
			},
		});
		const g = await h.store.createGroup({ template: "writing" });
		const m = await h.rooms.send(g.id, "@评审 看一下");
		await h.rooms.idle(g.id);
		expect(m.mentions?.length).toBe(1);
		const last = (await h.store.messages(g.id)).at(-1);
		expect(last?.from.kind).toBe("system");
		expect(last?.text).toContain("busy");
	});

	it("drops the reply of a bot whose group was deleted mid-turn", async () => {
		let removeNow: () => Promise<unknown> = async () => {};
		const h = harness({
			主持人: async () => {
				await removeNow();
				return { text: "太晚了" };
			},
		});
		const g = await h.store.createGroup({ template: "writing" });
		removeNow = () => h.store.removeGroup(g.id);
		await h.rooms.send(g.id, "你好");
		await h.rooms.idle(g.id);
		expect(await h.store.messages(g.id)).toEqual([]);
	});
});
