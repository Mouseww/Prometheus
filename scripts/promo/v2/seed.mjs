// Seed the README v2 scenes into a running demo server (start demo-env.mjs first, same PROMO_LANG / PROMO_PORT).
//   PROMO_LANG=zh|en node scripts/promo/v2/seed.mjs
// Everything goes through the real plugins and the scripted model: a group chat, three delegations from the personal
// assistant (done / waiting for you / running), a Telegram message, an automation, a flow run and a briefing note.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { connect, sleep } from "./rpc.mjs";
import { S } from "./scenario.mjs";

const EN = process.env.PROMO_LANG === "en";
const root = process.env.PROMO_ROOT ?? join(process.env.TEMP ?? "/tmp", "bambao-promo");
const { rpc, plug, close } = await connect();
const log = (...a) => console.log("[seed]", ...a);

async function until(what, check, timeoutMs = 60_000) {
	const end = Date.now() + timeoutMs;
	while (Date.now() < end) {
		if (await check()) return;
		await sleep(700);
	}
	throw new Error(`timed out waiting for ${what}`);
}

const workspaces = await rpc("workspace.list");
const demo = (workspaces.workspaces ?? workspaces).find((w) => w.name === "demo");
if (!demo) throw new Error("demo workspace missing");

// ---- Group chat ----
{
	const { bots } = await plug("groups", "list");
	if (EN) {
		for (const [preset, name] of [["host", S.bots.host], ["writer", S.bots.writer], ["critic", S.bots.critic]]) {
			const bot = bots.find((b) => b.preset === preset);
			if (bot) await plug("groups", "bot.save", { bot: { ...bot, name } });
		}
	}
	const { group } = await plug("groups", "create", { template: "writing", name: S.groupName });
	await plug("groups", "send", { id: group.id, text: S.groupAsk });
	await until("group round", async () => {
		const g = await plug("groups", "get", { id: group.id });
		return !g.running && g.messages.filter((m) => m.from.kind === "bot").length >= 4;
	}, 90_000);
	log("group done");
	// Two more (empty) groups so the list does not look like a one-off.
	for (const [template, name] of EN ? [["drama", "Short drama studio"], ["research", "Research desk"]] : [["drama", "短剧创作组"], ["research", "调研小组"]]) {
		await plug("groups", "create", { template, name });
	}
}

// ---- Personal assistant: done, waiting for you, running ----
const { sessionId: main, home } = await plug("assistant", "main");
// The plugin names this chat "个人助理" in every language; give the English shots an English title.
if (EN) await rpc("session.rename", { sessionId: main, name: "Personal assistant" });
const msgCount = async (id) => (await rpc("session.messages", { sessionId: id })).messages?.length ?? 0;
const say = async (text, settle) => {
	const before = await msgCount(main);
	await rpc("chat.prompt", { sessionId: main, text });
	if (settle) await until(`reply to "${text}"`, async () => (await msgCount(main)) >= before + 2, 60_000).catch((e) => log(String(e)));
	await sleep(settle ? 6000 : 1500);
};
await say(S.readmeAsk, true);
await say(S.testsAsk, true);
await until("question pending", async () => (await plug("assistant", "info")).pending.length > 0, 60_000);
log("question pending");
await say(S.depsAsk, false);
log("delegations sent");

// ---- Briefing note + settings ----
{
	const date = new Date().toISOString().slice(0, 10);
	// The home card shows the note as plain text, so no markdown marks.
	const body = EN
		? `Open items
· demo: unit tests are waiting for your pick (pytest or unittest)
· demo: README lacks install and test instructions

Today
1. Answer the test question so the run can finish
2. Let Bambao fill in the README
3. Review the dependency check when it lands
`
		: `还没做完的事
· demo：补单元测试在等你选 pytest 还是 unittest
· demo：README 缺安装和测试说明

今天先做
1. 回答测试框架的问题，让任务跑完
2. 让 Bambao 把 README 补上
3. 依赖检查出结果后过一眼
`;
	writeFileSync(join(home, "notes", `简报-${date}.md`), body);
	writeFileSync(join(dirname(home), "briefing.json"), JSON.stringify({ enabled: true, time: "08:30", lastDate: date }));
	log("briefing written");
}

// ---- Automation ----
await plug("automations", "create", {
	name: EN ? "Weekly dependency check" : "每周依赖检查",
	prompt: S.depsTask,
	workspaceId: demo.id,
	schedule: { type: "daily", time: "09:00", days: [1] },
	access: "readonly",
}).catch((e) => log(String(e)));

// ---- Telegram ----
await plug("assistant", "channels.set", { channel: "telegram", config: { enabled: true, token: ["1234567", "demo"].join(":"), allow: ["10001"] } });
const tgDir = join(root, "telegram");
writeFileSync(join(tgDir, "inbox.json"), JSON.stringify([{ update_id: 1, message: { text: S.imAsk, chat: { id: 10001 }, from: { id: 10001 } } }]));
await until("telegram reply", async () => existsSync(join(tgDir, "outbox.json")) && JSON.parse(readFileSync(join(tgDir, "outbox.json"), "utf8")).length > 0, 60_000);
log("telegram replied");

// ---- Flow with a loop, run once (the test step fails once, then passes) ----
{
	const flow = await plug("flows", "create", {
		name: S.flowName,
		description: EN ? "Edit, test, and go back until the tests pass" : "改代码、跑测试，不通过就回去改",
		workspaceId: demo.id,
		nodes: [
			{ id: "start", kind: "start", title: EN ? "Start" : "开始" },
			{ id: "code", kind: "agent", title: EN ? "Write code" : "写代码", prompt: S.flowCode, access: "edits", retries: 1 },
			{ id: "test", kind: "agent", title: EN ? "Run tests" : "跑测试", prompt: S.flowTest, access: "full", timeoutMin: 10 },
			{ id: "check", kind: "condition", title: EN ? "All passed?" : "全部通过？", mode: "contains", match: EN ? "all green" : "全部通过" },
			{ id: "end", kind: "end", title: EN ? "Done" : "结束" },
		],
		edges: [
			{ from: "start", to: "code" }, { from: "code", to: "test" }, { from: "test", to: "check" },
			{ from: "check", to: "end", branch: "true" }, { from: "check", to: "code", branch: "false" },
		],
	});
	const { runId } = await plug("flows", "run", { id: flow.id, input: EN ? "Return \"FizzBuzz\" for 0 as well" : "0 也要返回 \"FizzBuzz\"" });
	await until("flow run", async () => ((await plug("flows", "get", { runId }))?.status ?? "running") !== "running", 120_000).catch((e) => log(String(e)));
	log("flow", (await plug("flows", "get", { runId }))?.status);
}

// ---- LAN access, so the share dialog can hand out a credential (password-protected, separate port) ----
await rpc("network.set", { password: ["demo", "share", "2026"].join("-"), lan: true, port: Number(process.env.PROMO_LAN_PORT ?? 7432) });
log("lan on");

log("ready");
close();
