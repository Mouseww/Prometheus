// The 75 s promo video: Mac-framed clips from record-v2.mjs and the README stills, with captions.
//   FFMPEG=<ffmpeg.exe> PROMO_LANG=zh|en node scripts/promo/v2/video-v2.mjs
// Needs docs/promo/video/<lang>/clips (run record-v2.mjs first) and docs/images/v2/<lang> (run shots-v2.mjs).
// Writes docs/promo/video/<lang>/bambao-promo-<lang>.mp4 (1920x1080, 30 fps, H.264, no audio track).
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(`${process.env.APPDATA}/npm/node_modules/`);
const { chromium } = require("playwright");
const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "../../..");
const EN = process.env.PROMO_LANG === "en";
const LANG = EN ? "en" : "zh";
const FFMPEG = process.env.FFMPEG ?? "ffmpeg";
const base = join(repo, "docs/promo/video", LANG);
const clips = join(base, "clips");
const work = join(base, "_work");
const stills = join(repo, "docs/images/v2", LANG);
const starts = JSON.parse(readFileSync(join(clips, "starts.json"), "utf8"));
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });

const T = EN
	? { splash: "Your personal AI agent", chat: "Hand it a task, it sees it through", im: "Find it from your chat apps too", group: "A group of bots, each with a role", team: "Bring teammates in, you set the access", code: "Claude Code, Codex, OpenCode: switch any time", safe: "It asks before it writes. Secrets are masked first.", endTitle: "Your personal AI agent", endSub: "Computer, phone, browser, terminal and chat apps. One session.", endNote: "Open source. Self-hostable." }
	: { splash: "你的个人 AI Agent", chat: "一句话派活，它自己去项目里干", im: "在聊天软件里也能找它", group: "一群各有专长的 bot，分工干活", team: "拉同事进来，权限你说了算", code: "Claude Code、Codex、OpenCode，随时换", safe: "写文件先问你，发出去先脱敏", endTitle: "你的个人 AI Agent", endSub: "电脑、手机、浏览器、终端、IM，同一个会话。", endNote: "开源，可自托管。" };

// ---- cards: background, Mac frame, captions, end card, splash clip ----
const logoUri = `data:image/svg+xml;base64,${readFileSync(join(repo, "docs/brand/bambao.svg")).toString("base64")}`;
const FONT = `font-family:"HarmonyOS Sans SC","MiSans","PingFang SC","Microsoft YaHei UI","Segoe UI",sans-serif;color:#17181a`;
const BG = "background:radial-gradient(60% 60% at 78% 22%,rgba(63,214,138,.22),transparent 70%),radial-gradient(50% 50% at 10% 90%,rgba(63,214,138,.12),transparent 70%),#f6f5f1";
const VW = 1500, VH = 900, WX = (1920 - VW) / 2, WY = (1080 - VH - 34) / 2;
const dot = (c) => `<i style="width:12px;height:12px;border-radius:50%;background:${c};box-shadow:inset 0 0 0 .5px rgba(0,0,0,.2)"></i>`;
const page = (body, extra = "") => `<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box;margin:0}html,body{width:1920px;height:1080px;overflow:hidden}body{${FONT};${extra}}</style>${body}`;
const cards = {
	bg: page("", BG),
	frame: page(`<div style="position:absolute;left:${WX}px;top:${WY}px;width:${VW}px;height:${VH + 34}px;border-radius:12px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.12),0 28px 70px rgba(20,40,30,.22),0 4px 14px rgba(20,40,30,.1);overflow:hidden"><div style="height:34px;background:linear-gradient(#ececec,#dedede);display:flex;align-items:center;gap:8px;padding:0 14px;border-bottom:1px solid #c9c9c9">${dot("#ff5f57")}${dot("#febc2e")}${dot("#28c840")}</div></div>`, BG),
	end: page(`<div style="text-align:center"><img src="${logoUri}" style="width:200px;height:200px;filter:drop-shadow(0 24px 40px rgba(20,30,25,.28))"><h1 style="font-size:110px;margin-top:36px;font-weight:800;letter-spacing:2px">Bambao</h1><h2 style="font-size:44px;margin-top:20px;font-weight:600;color:#12a566">${T.endTitle}</h2><p style="font-size:34px;margin-top:22px;color:#4a5750">${T.endSub}</p><p style="font-size:34px;margin-top:10px;color:#4a5750">${T.endNote}</p><div style="font-family:Consolas,monospace;font-size:30px;margin-top:48px;color:#5d6b63">github.com/Mouseww/Bambao</div></div>`, `${BG};display:grid;place-items:center`),
};
for (const k of ["splash", "chat", "im", "group", "team", "code", "safe"]) {
	cards[`cap-${k}`] = page(`<div style="position:absolute;left:50%;bottom:44px;transform:translateX(-50%);white-space:nowrap;padding:16px 38px;border-radius:999px;font-size:38px;font-weight:700;background:rgba(255,255,255,.94);border:1px solid rgba(0,0,0,.1);box-shadow:0 12px 40px rgba(20,30,25,.2)"><i style="display:inline-block;width:12px;height:12px;border-radius:50%;background:#12a566;margin-right:16px;vertical-align:middle"></i>${T[k]}</div>`, "background:transparent");
}
const browser = await chromium.launch({ channel: "chrome" });
for (const [name, html] of Object.entries(cards)) {
	const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
	await p.setContent(html);
	await p.evaluate(() => document.fonts.ready);
	await p.screenshot({ path: join(work, `${name}.png`), omitBackground: name.startsWith("cap-") });
	await p.close();
}
{
	const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, recordVideo: { dir: work, size: { width: 1920, height: 1080 } } });
	const sp = await ctx.newPage();
	await sp.goto(pathToFileURL(join(repo, "docs/brand/final/splash.html")).href);
	await sp.addStyleTag({ content: "html,body{background:#f6f5f1!important} #splash{--sp-bg:#f6f5f1!important;--sp-fg:#17181a!important} .ctl{display:none!important}" });
	await sp.waitForTimeout(3600);
	const v = sp.video();
	await ctx.close();
	renameSync(await v.path(), join(work, "splash.webm"));
}
await browser.close();

// ---- segments ----
const ff = (args) => {
	const r = spawnSync(FFMPEG, ["-v", "error", "-y", ...args], { encoding: "utf8" });
	if (r.status) throw new Error(`ffmpeg failed: ${r.stderr}`);
};
const duration = (file) => {
	const r = spawnSync(FFMPEG, ["-i", file], { encoding: "utf8" });
	const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(r.stderr);
	return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : 0;
};
const OUT = ["-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-r", "30"];
const segs = [];
const seg = (name) => { const f = join(work, `seg-${segs.length}-${name}.mp4`); segs.push(f); return f; };
const cap = (key) => join(work, `cap-${key}.png`);

/** A recorded clip inside the Mac frame, trimmed to its first action and stretched or squeezed to `target` seconds. */
function clipSeg(name, target, key) {
	const src = join(clips, `${name}.webm`);
	const skip = Math.max(0, (starts[name] ?? 1.6) - 0.3);
	const real = duration(src) - skip;
	const factor = Math.min(3, Math.max(0.8, real / target)); // >1 speeds up
	ff(["-loop", "1", "-i", join(work, "frame.png"), "-ss", String(skip), "-i", src, "-loop", "1", "-i", cap(key),
		"-filter_complex", `[1:v]setpts=(PTS-STARTPTS)/${factor},fps=30,format=yuv420p[v];[0:v][v]overlay=${WX}:${WY + 34}:shortest=1[o];[o][2:v]overlay=0:0:shortest=1`,
		"-t", String(target), ...OUT, seg(name)]);
	console.log(`seg ${name} ${target}s (x${factor.toFixed(2)})`);
}
/** A README still on the background with a slow push-in. */
function stillSeg(name, target, key) {
	const src = join(stills, `${name}.png`);
	if (!existsSync(src)) throw new Error(`missing still ${src}`);
	ff(["-loop", "1", "-i", join(work, "bg.png"), "-loop", "1", "-i", src, "-loop", "1", "-i", cap(key),
		"-filter_complex", `[1:v]scale=1720:900:force_original_aspect_ratio=decrease[s];[0:v][s]overlay=(W-w)/2:(H-h)/2-20,zoompan=z='1+0.0004*on':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1920x1080:fps=30[z];[z][2:v]overlay=0:0:shortest=1`,
		"-t", String(target), ...OUT, seg(`still-${name}`)]);
	console.log(`seg still ${name} ${target}s`);
}

// splash: the 3.6 s animation, last frame held to 4 s, with the first caption
ff(["-i", join(work, "splash.webm"), "-loop", "1", "-i", cap("splash"), "-filter_complex", "[0:v]fps=30,tpad=stop_mode=clone:stop_duration=1,format=yuv420p[v];[v][1:v]overlay=0:0:shortest=1", "-t", "4", ...OUT, seg("splash")]);
clipSeg("chat", 10, "chat");
stillSeg("im-bots", 10, "im");
clipSeg("group", 10, "group");
clipSeg("share", 4, "team");
clipSeg("join", 6, "team");
clipSeg("switch", 8, "code");
stillSeg("worktree-review", 4, "code");
stillSeg("permission-veil", 5, "safe");
clipSeg("veil", 6, "safe");
// end card, 8 s
ff(["-loop", "1", "-i", join(work, "end.png"), "-t", "8", ...OUT, seg("end")]);

// ---- join ----
const list = join(work, "list.txt");
writeFileSync(list, segs.map((f) => `file '${f.replace(/\\/g, "/")}'`).join("\n"));
const final = join(base, `bambao-promo-${LANG}.mp4`);
ff(["-f", "concat", "-safe", "0", "-i", list, "-c", "copy", "-movflags", "+faststart", final]);
const total = duration(final);
console.log(`${final}  ${total.toFixed(1)} s  ${Math.round(readFileSync(final).length / 1024 / 1024 * 10) / 10} MB`);
