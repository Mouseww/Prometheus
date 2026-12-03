// README v2 GIF clips with the Mac look, recorded against the seeded demo servers (run.sh leaves them up).
//   PROMO_LANG=zh|en FFMPEG=<ffmpeg.exe> [ONLY=veil,switch,group,share,chat] node scripts/promo/v2/record-v2.mjs
// Each clip is recorded at 1500x900, laid into a macOS window frame (traffic lights, shadow) and cut to a GIF in
// docs/images/v2/<lang>/demo-<name>.gif.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync, readdirSync, renameSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { S } from "./scenario.mjs";

const require = createRequire(`${process.env.APPDATA}/npm/node_modules/`);
const { chromium } = require("playwright");
const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "../../..");
const EN = process.env.PROMO_LANG === "en";
const LANG = EN ? "en" : "zh";
const FFMPEG = process.env.FFMPEG ?? "ffmpeg";
const out = join(repo, "docs/images/v2", LANG);
const raw = join(process.env.TEMP ?? "/tmp", `bambao-clips-${LANG}`);
rmSync(raw, { recursive: true, force: true });
mkdirSync(raw, { recursive: true });
const only = process.env.ONLY?.split(",");
const want = (n) => !only || only.includes(n);
const OWNER = "http://127.0.0.1:7430/";
const MATE = "http://127.0.0.1:7431/";
const VW = 1500, VH = 900, CW = 1640, CH = 1014, WX = 70, WY = 40;

const L = EN
	? { locale: "en-US", me: "Alex", skip: /^Skip/, settings: "Settings", veil: "Privacy Mask", groups: /^Groups$/, redact: "Redact", redactPh: /Look up our database/,
		placeholder: /Give the agent a task|Message the group/, share: "Share…", shareLabel: /Sam|e\.g\./, create: "Create credential", addShare: "Add a share", allow: "Allow",
		sample: ["Connect with postgres://", "admin:", "Tr0ub4dor", "@10.0.3.12:5432/orders and page on-call at ", "138", "0013", "8000"], newChat: /New chat/, task: "Write a FizzBuzz script and run it" }
	: { locale: "zh-CN", me: "林悦", skip: /^先跳过$/, settings: "设置", veil: "隐私面罩", groups: /^群组$/, redact: "脱敏", redactPh: /查一下我们的数据库/,
		placeholder: /向 Agent 下达任务|向群里发消息/, share: "分享…", shareLabel: /例如/, create: "生成凭据", addShare: "添加共享", allow: "允许",
		sample: ["用 postgres://", "admin:", "Tr0ub4dor", "@10.0.3.12:5432/orders 连数据库，失败就打值班电话 ", "138", "0013", "8000"], newChat: /新对话/, task: "写一个 FizzBuzz 脚本并运行验证" };
const sample = L.sample.join("");
const follow = EN ? "Make it shorter, around 50 words." : "再短一点，控制在 60 字以内。";

const browser = await chromium.launch({ channel: "chrome" });
const INTER = readFileSync(join(here, "fonts/inter-latin.woff2")).toString("base64");
const starts = {}; // seconds of page load before each clip's first action
const pause = (p, ms) => p.waitForTimeout(ms);

/** A recorded Mac-looking desktop context. */
async function clip(name, url, who, fn) {
	if (!want(name)) return;
	const ctx = await browser.newContext({ viewport: { width: VW, height: VH }, deviceScaleFactor: name === "join" ? 2 : 1, locale: L.locale, colorScheme: "light", recordVideo: { dir: raw, size: { width: VW, height: VH } } });
	await ctx.addInitScript((p) => {
		Object.defineProperty(Navigator.prototype, "platform", { get: () => "MacIntel" });
		if (!localStorage.getItem("bambao.prefs")) localStorage.setItem("bambao.prefs", JSON.stringify({ theme: "light", profileName: p.name, profileColor: p.color, profileAsked: true }));
	}, who);
	const tCtx = Date.now();
	const page = await ctx.newPage();
	try {
		await page.goto(url);
		await page.addStyleTag({ content: `@font-face{font-family:"SF Pro Text";font-weight:100 900;src:url(data:font/woff2;base64,${INTER}) format("woff2")}@font-face{font-family:"SF Pro Display";font-weight:100 900;src:url(data:font/woff2;base64,${INTER}) format("woff2")}:root{--font-sans:"SF Pro Text","PingFang SC","Microsoft YaHei",sans-serif;--font-display:"SF Pro Display","PingFang SC","Microsoft YaHei",sans-serif}` });
		await page.getByRole("button", { name: L.skip }).click({ timeout: 2500 }).catch(() => {});
		await pause(page, 1500);
		const t0 = Date.now();
		starts[name] = (t0 - tCtx) / 1000;
		await fn(page, ctx);
		console.log(`clip ${name} ${((Date.now() - t0) / 1000).toFixed(1)}s`);
	} catch (e) {
		console.error(`[${name}] ${String(e).split("\n")[0]}`);
		await page.screenshot({ path: join(raw, `_error-${name}.png`) });
		process.exitCode = 1;
	}
	const video = page.video();
	await ctx.close();
	renameSync(await video.path(), join(raw, `${name}.webm`));
}

const work = (p) => p.getByRole("tab", { name: EN ? /^Work/ : /^工作/ }).first().click();
const type = async (p, loc, text, delay = 45) => { await loc.click(); await p.keyboard.type(text, { delay }); };

await clip("veil", OWNER, { name: L.me, color: "" }, async (p) => {
	await p.getByRole("button", { name: L.settings, exact: true }).first().click();
	await pause(p, 600);
	await p.getByText(L.veil, { exact: true }).first().click();
	await pause(p, 1200);
	await type(p, p.getByPlaceholder(L.redactPh), sample, 28);
	await pause(p, 600);
	await p.getByRole("button", { name: L.redact, exact: true }).click();
	await pause(p, 3200);
});

await clip("switch", OWNER, { name: L.me, color: "" }, async (p) => {
	await work(p);
	await pause(p, 500);
	await p.getByText("demo", { exact: true }).first().click();
	await pause(p, 700);
	await p.getByText(L.task, { exact: false }).first().click();
	await pause(p, 1500);
	await p.getByRole("button", { name: /^PI/ }).last().click();
	await p.getByText(EN ? /^Manage agents/ : /^管理 Agent/).first().waitFor({ timeout: 5000 });
	await p.evaluate((hint) => {
		const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		for (let n; (n = w.nextNode()); ) if (/Command failed|ENOENT|not found/i.test(n.nodeValue)) n.nodeValue = hint;
	}, EN ? "Available after installing its CLI" : "本机安装对应命令行后可用");
	await pause(p, 1200);
	for (const name of ["Claude Code", "Codex", "OpenCode"]) {
		await p.getByText(name, { exact: true }).last().hover({ timeout: 3000 }).catch(() => {});
		await pause(p, 900);
	}
	await pause(p, 1200);
});

await clip("group", OWNER, { name: L.me, color: "" }, async (p) => {
	await p.getByText(L.groups).first().click();
	await pause(p, 900);
	await p.getByText(S.groupName).first().click();
	await pause(p, 1500);
	const box = p.locator("textarea:visible").last();
	await type(p, box, follow, 55);
	await pause(p, 500);
	await box.press("Enter");
	await p.waitForFunction((n) => document.body.innerText.split(n).length > 1, S.bots.critic, { timeout: 30000 }).catch(() => {});
	await pause(p, 9000);
});

await clip("chat", OWNER, { name: L.me, color: "" }, async (p) => {
	await work(p);
	await pause(p, 500);
	await p.getByRole("button", { name: L.newChat }).first().click();
	await pause(p, 900);
	const ws = p.getByText(EN ? "Choose workspace" : "选择工作区");
	if (await ws.isVisible().catch(() => false)) { await ws.click(); await pause(p, 400); await p.getByText("demo", { exact: true }).last().click(); await pause(p, 400); }
	const box = p.getByPlaceholder(L.placeholder);
	await type(p, box, L.task, 60);
	await pause(p, 500);
	await box.press("Enter");
	const allow = p.getByRole("button", { name: L.allow, exact: true }).first();
	await allow.waitFor({ timeout: 30000 });
	await pause(p, 1800);
	await allow.click();
	await allow.waitFor({ timeout: 30000 });
	await pause(p, 1800);
	await allow.click();
	await p.getByText(EN ? "Want me to add" : "需要我再补").waitFor({ timeout: 30000 }).catch(() => {});
	await pause(p, 2500);
});

// ---- Sharing: the owner makes a credential, the teammate pastes it and chats in the owner's workspace ----
let credential = "";
const fake = `prometheus-share:${Buffer.from(JSON.stringify({ v: 1, url: "http://192.168.1.20:7432", t: `pshare.${randomBytes(8).toString("hex")}.${randomBytes(32).toString("base64url")}` })).toString("base64url")}`;
await clip("share", OWNER, { name: L.me, color: "" }, async (p) => {
	await work(p);
	await pause(p, 600);
	const row = p.getByRole("button", { name: EN ? /New chat in this workspace/ : /在此工作区新建对话/ }).last().locator("xpath=ancestor::*[.//button[@aria-label='menu']][1]");
	await row.hover();
	await pause(p, 500);
	await row.getByRole("button", { name: "menu" }).click();
	await pause(p, 700);
	await p.getByText(L.share, { exact: true }).last().click();
	await pause(p, 900);
	await type(p, p.getByPlaceholder(L.shareLabel), S.mateName, 90);
	await pause(p, 500);
	await p.getByRole("button", { name: L.create, exact: true }).click();
	await pause(p, 700);
	credential = await p.evaluate(() => {
		for (const el of document.querySelectorAll("input,textarea")) if (/share/i.test(el.value)) return el.value;
		const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		for (let n; (n = w.nextNode()); ) if (/^\s*prometheus-share:/.test(n.nodeValue)) return n.nodeValue.trim();
		return "";
	});
	await p.evaluate(({ real, fake }) => {
		const swap = () => {
			for (const el of document.querySelectorAll("input,textarea")) if (el.value === real) el.value = fake;
			const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
			for (let n; (n = w.nextNode()); ) if (n.nodeValue.trim() === real) n.nodeValue = fake;
			for (const q of document.querySelectorAll("canvas, svg, img")) {
				const r = q.getBoundingClientRect();
				if (r.width > 100 && Math.abs(r.width - r.height) < 4) q.style.display = "none";
			}
		};
		swap();
		new MutationObserver(swap).observe(document.body, { childList: true, subtree: true, characterData: true });
	}, { real: credential, fake });
	await pause(p, 3500);
});

await clip("join", MATE, { name: S.mateName, color: "#e8622c" }, async (p) => {
	if (!credential) throw new Error("no credential (the share clip did not run)");
	await work(p);
	await pause(p, 500);
	await p.getByRole("button", { name: L.addShare }).first().click();
	await pause(p, 700);
	const field = p.getByPlaceholder(/prometheus-share/);
	await field.fill(fake);
	await pause(p, 1200);
	await p.getByPlaceholder(EN ? /e\.g\./ : /例如/).last().fill(EN ? `${L.me}'s laptop` : `${L.me}的电脑`);
	await pause(p, 800);
	await field.evaluate((el, real) => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(el, real); el.dispatchEvent(new Event("input", { bubbles: true })); }, credential);
	await p.getByRole("button", { name: L.addShare }).last().click();
	await pause(p, 2500);
	const shared = p.getByText("demo", { exact: true }).last();
	await shared.hover();
	await shared.locator("xpath=ancestor::*[.//button][1]").getByRole("button", { name: EN ? /New chat/ : /新建会话/ }).click();
	await pause(p, 1000);
	const box = p.getByPlaceholder(L.placeholder);
	await type(p, box, S.mateAsk, 45);
	await pause(p, 400);
	await box.press("Enter");
	await p.getByText("pip install").first().waitFor({ timeout: 30000 });
	await pause(p, 1500);
	// The same moment as a sharp still: the "teammate chats in the owner's workspace" shot of the README.
	await p.screenshot({ path: join(out, "_parts", "scene-team.png"), clip: { x: 0, y: 0, width: 1400, height: 680 } });
	await pause(p, 1500);
});

await browser.close();

// Keep the raw clips (and where each one starts) for video-v2.mjs.
{
	const keep = join(repo, "docs/promo/video", LANG, "clips");
	mkdirSync(keep, { recursive: true });
	for (const f of readdirSync(raw).filter((f) => /^[a-z]+\.webm$/.test(f))) copyFileSync(join(raw, f), join(keep, f));
	writeFileSync(join(keep, "starts.json"), JSON.stringify(starts));
}

// ---- Mac frame + GIF ----
const frame = join(raw, "frame.png");
{
	const b = await chromium.launch({ channel: "chrome" });
	const pg = await b.newPage({ viewport: { width: CW, height: CH } });
	const dot = (c) => `<i style="width:12px;height:12px;border-radius:50%;background:${c};box-shadow:inset 0 0 0 .5px rgba(0,0,0,.2)"></i>`;
	await pg.setContent(`<body style="margin:0;width:${CW}px;height:${CH}px;background:radial-gradient(1200px 700px at 20% 10%,#e9f5ee 0%,#f5f7f4 55%,#eef1ec 100%);position:relative">
		<div style="position:absolute;left:${WX}px;top:${WY}px;width:${VW}px;height:${VH + 34}px;border-radius:12px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.12),0 28px 70px rgba(20,40,30,.22),0 4px 14px rgba(20,40,30,.1);overflow:hidden">
			<div style="height:34px;background:linear-gradient(#ececec,#dedede);display:flex;align-items:center;gap:8px;padding:0 14px;border-bottom:1px solid #c9c9c9">${dot("#ff5f57")}${dot("#febc2e")}${dot("#28c840")}</div></div></body>`);
	await pg.screenshot({ path: frame });
	await b.close();
}
for (const f of readdirSync(raw).filter((f) => /^[a-z]+\.webm$/.test(f))) {
	const name = f.replace(".webm", "");
	const gif = join(out, `demo-${name}.gif`);
	const trim = Math.max(0, (starts[name] ?? 1.6) - 0.3); // the page load before the first action
	const vf = `[1:v]fps=10,format=rgba[v];[0:v][v]overlay=${WX}:${WY + 34}:shortest=1,scale=860:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4`;
	const r = spawnSync(FFMPEG, ["-v", "error", "-y", "-loop", "1", "-i", frame, "-ss", String(trim), "-i", join(raw, f), "-filter_complex", vf, gif], { encoding: "utf8" });
	if (r.status) { console.error(r.stderr); continue; }
	console.log(`demo-${name}.gif ${Math.round(readFileSync(gif).length / 1024)} KB`);
}
