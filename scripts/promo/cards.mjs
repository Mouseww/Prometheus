// Renders the video's overlay and card images (captions, phone-scene background, end card) and records the
// launch animation. Output goes to docs/promo/video/<lang>/assets/. cut.sh assembles the final mp4 from these.
//   PROMO_LANG=zh|en node scripts/promo/cards.mjs
import { mkdirSync, readdirSync, renameSync, rmSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(`${process.env.APPDATA}/npm/node_modules/`);
const { chromium } = require("playwright");
const repo = resolve(fileURLToPath(new URL("../..", import.meta.url)));
const LANG = process.env.PROMO_LANG === "en" ? "en" : "zh";
const out = join(repo, "docs/promo/video", LANG, "assets");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const T = {
	zh: { cap: ["交代一个任务", "写文件、跑命令之前，先问你", "做完，给你结果", "会话中途，换个 Agent 接着干", "密钥出网之前，先换成化名"],
		phoneTitle: "出门了，<br>接着干。", phoneSub: "手机连上电脑里的会话，<br>审批、追问、看结果。",
		endTitle: "你的个人 AI Agent", endSub: "电脑、手机、浏览器、终端、IM，同一个会话。" },
	en: { cap: ["Hand it a task", "It asks before it writes or runs", "Then it shows you the result", "Switch agents mid-chat", "Secrets are masked before they leave"],
		phoneTitle: "Away from<br>your desk?", phoneSub: "Pick the same session up on your phone:<br>approve, follow up, check results.",
		endTitle: "Your personal AI agent", endSub: "Computer, phone, browser, terminal and chat apps. One session." },
}[LANG];
const logo = readFileSync(join(repo, "docs/brand/bambao.svg"), "utf8");
const logoUri = `data:image/svg+xml;base64,${Buffer.from(logo).toString("base64")}`;
const base = `*{box-sizing:border-box;margin:0}html,body{width:1920px;height:1080px;overflow:hidden}
body{font-family:"HarmonyOS Sans SC","MiSans","PingFang SC","Microsoft YaHei UI","Segoe UI",sans-serif;color:#17181a}`;
const bg = `background:radial-gradient(60% 60% at 78% 22%,rgba(63,214,138,.22),transparent 70%),radial-gradient(50% 50% at 10% 90%,rgba(63,214,138,.12),transparent 70%),#f6f5f1`;

const pages = {
	...Object.fromEntries(T.cap.map((c, i) => [`cap${i}`, `<style>${base} body{background:transparent}
	.c{position:absolute;left:50%;bottom:56px;transform:translateX(-50%);padding:18px 40px;border-radius:999px;font-size:40px;font-weight:700;
	background:rgba(255,255,255,.92);border:1px solid rgba(0,0,0,.1);backdrop-filter:blur(8px);box-shadow:0 12px 40px rgba(20,30,25,.2)}
	.c i{display:inline-block;width:12px;height:12px;border-radius:50%;background:#12a566;margin-right:16px;vertical-align:middle}</style><div class="c"><i></i>${c}</div>`])),
	phonebg: `<style>${base} body{${bg}}
	.t{position:absolute;left:170px;top:340px;font-size:104px;font-weight:800;line-height:1.15}.t b{color:#12a566;font-weight:800}
	.s{position:absolute;left:174px;top:640px;font-size:36px;line-height:1.6;color:#4a5750}
	.f{position:absolute;left:1180px;top:80px;width:430px;height:920px;border-radius:56px;background:#050506;box-shadow:0 30px 80px rgba(20,30,25,.28),0 0 0 2px #26302a,0 0 80px rgba(63,214,138,.18)}</style>
	<div class="t">${T.phoneTitle.replace(/(.+)$/, "<b>$1</b>")}</div><div class="s">${T.phoneSub}</div><div class="f"></div>`,
	end: `<style>${base} body{${bg};display:grid;place-items:center;text-align:center}
	img{width:200px;height:200px;filter:drop-shadow(0 24px 40px rgba(20,30,25,.28))}
	h1{font-size:110px;margin-top:36px;font-weight:800;letter-spacing:2px}h2{font-size:44px;margin-top:20px;font-weight:600;color:#12a566}
	p{font-size:34px;margin-top:22px;color:#4a5750}.u{font-family:Consolas,monospace;font-size:30px;margin-top:56px;color:#5d6b63}</style>
	<div><img src="${logoUri}"><h1>Bambao</h1><h2>${T.endTitle}</h2><p>${T.endSub}</p><div class="u">github.com/Mouseww/Bambao</div></div>`,
};

const browser = await chromium.launch({ channel: "chrome" });
for (const [name, html] of Object.entries(pages)) {
	const p = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
	await p.setContent(`<!doctype html><meta charset="utf-8">${html}`);
	await p.evaluate(() => document.fonts.ready);
	await p.screenshot({ path: join(out, `${name}.png`), omitBackground: true });
	await p.close();
	console.log("card", name);
}
// Launch animation as a clip (3.4 s: tile, rise, ear twitch, blink, wordmark).
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, recordVideo: { dir: out, size: { width: 1920, height: 1080 } } });
const sp = await ctx.newPage();
await sp.goto(pathToFileURL(join(repo, "docs/brand/final/splash.html")).href);
await sp.addStyleTag({ content: "html,body{background:#f6f5f1!important} #splash{--sp-bg:#f6f5f1!important;--sp-fg:#17181a!important} .ctl{display:none!important} #splash .sp-mark{width:260px!important;height:260px!important} #splash .sp-word{font-size:44px!important}" });
await sp.waitForTimeout(3400);
const v = sp.video();
await ctx.close();
renameSync(await v.path(), join(out, "splash.webm"));
await browser.close();
for (const f of readdirSync(out)) if (f.endsWith(".webm") && f !== "splash.webm") rmSync(join(out, f));
console.log("splash clip");
