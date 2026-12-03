// README v2 "connect your phone" assets: a still (phone-connect.png) and a GIF (demo-phone.gif).
//   PROMO_LANG=zh|en FFMPEG=<ffmpeg.exe> node scripts/promo/v2/phone-v2.mjs
// Needs the seeded owner demo server on :7430 (run.sh, or demo-env.mjs + seed.mjs). The seed turns on LAN access with a
// password; this script switches LAN off, records the computer turning it on (the QR code appears), then records a phone
// that scans that QR code (Chrome's fake camera plays the real code), signs in, hands off a task and approves it.
// The machine's LAN address is shown as 192.168.1.20 on screen; the QR code itself carries the real one.
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { connect } from "./rpc.mjs";

const require = createRequire(`${process.env.APPDATA}/npm/node_modules/`);
const { chromium } = require("playwright");
const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, "../../..");
const EN = process.env.PROMO_LANG === "en";
const LANG = EN ? "en" : "zh";
const FFMPEG = process.env.FFMPEG ?? "ffmpeg";
const out = join(repo, "docs/images/v2", LANG);
const raw = join(process.env.TEMP ?? "/tmp", `bambao-phone-${LANG}`);
rmSync(raw, { recursive: true, force: true });
mkdirSync(raw, { recursive: true });
const OWNER = "http://127.0.0.1:7430/";
const FAKE_IP = "192.168.1.20";
const PASSWORD = ["demo", "share", "2026"].join("-"); // what seed.mjs set
const DW = 1500, DH = 900; // desktop viewport
const PW = 390, PH = 844; // phone viewport

const L = EN
	? { locale: "en-US", me: "Alex", settings: "Settings", network: "Network access", lanTitle: "Allow LAN access", scan: "Scan", connect: /^Connect$/, pickWs: "Choose workspace",
		placeholder: /Give the agent a task|A task, or \/ for commands/, task: "Write a FizzBuzz script and run it", allow: "Allow", done: "Want me to add",
		step1: "On the computer: Settings → Network access, turn on LAN access", step2: "On the phone: scan, enter the password, carry on" }
	: { locale: "zh-CN", me: "林悦", settings: "设置", network: "网络访问", lanTitle: "允许局域网访问", scan: "扫码", connect: /^连接$/, pickWs: "选择工作区",
		placeholder: /向 Agent 下达任务|下达任务/, task: "写一个 FizzBuzz 脚本并运行验证", allow: "允许", done: "需要我再补",
		step1: "电脑上：设置 → 网络访问，打开局域网访问", step2: "手机上：扫码，输入密码，接着用" };

const INTER = readFileSync(join(here, "fonts/inter-latin.woff2")).toString("base64");
const FONT_CSS = `@font-face{font-family:"SF Pro Text";font-weight:100 900;src:url(data:font/woff2;base64,${INTER}) format("woff2")}@font-face{font-family:"SF Pro Display";font-weight:100 900;src:url(data:font/woff2;base64,${INTER}) format("woff2")}:root{--font-sans:"SF Pro Text","PingFang SC","Microsoft YaHei",sans-serif;--font-display:"SF Pro Display","PingFang SC","Microsoft YaHei",sans-serif}`;
const pause = (p, ms) => p.waitForTimeout(ms);
const ff = (args) => {
	const r = spawnSync(FFMPEG, ["-v", "error", "-y", ...args], { encoding: "utf8" });
	if (r.status) throw new Error(`ffmpeg: ${r.stderr}`);
};

/** Shows every private IPv4 address on the page (text and inputs) as FAKE_IP, now and after each render. */
const maskIps = (page) => page.evaluate((fake) => {
	const re = /\b(?:10|172|192)\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g;
	const swap = () => {
		const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		for (let n; (n = w.nextNode()); ) if (re.test(n.nodeValue) && !n.nodeValue.includes(fake)) n.nodeValue = n.nodeValue.replace(re, fake);
	};
	swap();
	new MutationObserver(swap).observe(document.body, { childList: true, subtree: true, characterData: true });
}, FAKE_IP);

/** Sets a React-controlled input's value the way typing would. */
const setInput = (loc, value) => loc.evaluate((el, v) => {
	Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v);
	el.dispatchEvent(new Event("input", { bubbles: true }));
}, value);

/**
 * Records a page through CDP screencast. Each frame is stamped with Date.now() on arrival, the same clock as the
 * step marks, so the computer and the phone line up exactly (Playwright's recorder starts at an unknown offset).
 */
async function screencast(ctx, page, name) {
	const dir = join(raw, name);
	mkdirSync(dir, { recursive: true });
	const frames = [];
	const cdp = await ctx.newCDPSession(page);
	cdp.on("Page.screencastFrame", (f) => {
		const file = join(dir, `${String(frames.length).padStart(5, "0")}.jpg`);
		writeFileSync(file, Buffer.from(f.data, "base64"));
		frames.push({ file, t: Date.now() });
		cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
	});
	const start = () => cdp.send("Page.startScreencast", { format: "jpeg", quality: 92 }).catch(() => {});
	// Signing in reloads the page, which ends a screencast; start it again on every load.
	let on = true;
	page.on("domcontentloaded", () => on && void cdp.send("Page.stopScreencast").catch(() => {}).then(start));
	await start();
	return { frames, stop: () => ((on = false), cdp.send("Page.stopScreencast").catch(() => {})) };
}

/**
 * Writes an ffconcat list at a fixed 10 fps between two marks: each tick shows the latest frame that had arrived.
 * (Frames come at up to 60 fps; listing them as-is lets ffmpeg stretch the very short ones and slow the clip down.)
 */
function concatList(frames, from, to, path) {
	const posix = (f) => f.file.replace(/\\/g, "/");
	const lines = ["ffconcat version 1.0"];
	let last = frames[0];
	for (let tick = from, i = 0; tick < to; tick += 100) {
		while (i < frames.length && frames[i].t <= tick) last = frames[i++];
		lines.push(`file '${posix(last)}'`, "duration 0.1");
	}
	lines.push(`file '${posix(last)}'`);
	writeFileSync(path, lines.join("\n"));
	return path;
}

// ---- Network state: LAN off, so the clip can switch it on ----
const { rpc, close } = await connect();
let net = await rpc("network.get");
if (!net.passwordSet) throw new Error("no login password: run seed.mjs first");
net = await rpc("network.set", { lan: false });
close();

// Wall-clock marks for the start and end of each part.
const mark = {};
const browser = await chromium.launch({ channel: "chrome" });

// ---- 1. Computer: Settings → Network access, turn LAN on ----
const desk = await browser.newContext({ viewport: { width: DW, height: DH }, deviceScaleFactor: 2, locale: L.locale, colorScheme: "light" });
await desk.addInitScript((p) => {
	Object.defineProperty(Navigator.prototype, "platform", { get: () => "MacIntel" });
	if (!localStorage.getItem("bambao.prefs")) localStorage.setItem("bambao.prefs", JSON.stringify({ theme: "light", profileName: p.name, profileColor: "", profileAsked: true }));
}, { name: L.me });
const d = await desk.newPage();
await d.goto(OWNER);
await d.addStyleTag({ content: FONT_CSS });
await d.getByRole("button", { name: /^(先跳过|Skip.*)$/ }).click({ timeout: 2500 }).catch(() => {});
await d.getByRole("button", { name: L.settings, exact: true }).first().click();
await pause(d, 500);
await d.getByText(L.network, { exact: true }).first().click();
await d.getByText(L.lanTitle, { exact: true }).waitFor();
await maskIps(d);
await d.mouse.move(DW - 5, DH - 5);
const deskCast = await screencast(desk, d, "desk");
await pause(d, 1000);
mark.deskStart = Date.now();
const toggle = d.getByRole("switch").first();
await toggle.hover();
await pause(d, 700);
await toggle.click();
await d.getByText(/http:\/\/192\.168\.1\.20/).first().waitFor({ timeout: 10000 });
await pause(d, 600);
await d.mouse.move(DW - 5, DH - 5);
await pause(d, 2600);
mark.deskEnd = Date.now();
await deskCast.stop();
// The LAN card, for the crop; and the QR code, for the phone's fake camera.
const card = await d.getByText(L.lanTitle, { exact: true }).evaluate((el) => {
	for (let e = el; e; e = e.parentElement) {
		const r = e.getBoundingClientRect();
		if (r.width >= 500 && r.height >= 300) return { x: r.x, y: r.y, width: r.width, height: r.height };
	}
	return null;
});
if (!card) throw new Error("LAN card not found");
const qrBox = await d.evaluate(() => {
	for (const q of document.querySelectorAll("svg, canvas, img")) {
		const r = q.getBoundingClientRect();
		if (r.width >= 100 && Math.abs(r.width - r.height) < 4) return { x: r.x, y: r.y, width: r.width, height: r.height };
	}
	return null;
});
if (!qrBox) throw new Error("QR code not found");
await d.screenshot({ path: join(raw, "qr.png"), clip: { x: qrBox.x - 12, y: qrBox.y - 12, width: qrBox.width + 24, height: qrBox.height + 24 } });
const pad = 16;
const crop = { x: Math.round(card.x - pad), y: Math.round(card.y - pad), width: Math.round(card.width + pad * 2), height: Math.round(card.height + pad * 2) };
await d.screenshot({ path: join(raw, "desk-still.png"), clip: crop });
await desk.close();
await browser.close();

net = await (async () => { const c = await connect(); const s = await c.rpc("network.get"); c.close(); return s; })();
if (!net.listening) throw new Error("LAN access did not come on");
const lanUrl = `http://${net.addresses[0]}:${net.port}`;
const fakeUrl = `http://${FAKE_IP}:${net.port}`;

// ---- 2. Phone: scan, sign in, hand off a task, approve ----
// Chrome's fake camera plays the QR code, so the app's real scanner (jsQR) reads it. The code slides in after a moment
// of empty desk, otherwise it is read on the first frame and the camera view never shows.
const y4m = join(raw, "qr.y4m");
ff([
	"-f", "lavfi", "-i", "color=c=0xd9d6cf:s=640x480:r=15:d=20", "-loop", "1", "-r", "15", "-t", "20", "-i", join(raw, "qr.png"),
	"-filter_complex", "[1:v]scale=300:-1[q];[0:v][q]overlay=x='(W-w)/2+max(0,(1.6-t)/0.6)*W':y=(H-h)/2,format=yuv420p", "-t", "20", y4m,
]);
const phoneBrowser = await chromium.launch({
	channel: "chrome",
	args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-video-capture=${y4m}`, `--unsafely-treat-insecure-origin-as-secure=${lanUrl}`],
});
const phone = await phoneBrowser.newContext({
	viewport: { width: PW, height: PH }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: L.locale, colorScheme: "light",
	userAgent: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
	permissions: ["camera"],
});
await phone.addInitScript((p) => {
	if (!localStorage.getItem("bambao.prefs")) localStorage.setItem("bambao.prefs", JSON.stringify({ theme: "light", profileName: p.name, profileColor: "", profileAsked: true }));
}, { name: L.me });
const p = await phone.newPage();
await p.goto(`${lanUrl}/`);
await p.addStyleTag({ content: FONT_CSS });
const urlField = p.getByRole("textbox").first();
await urlField.waitFor();
await pause(p, 1500); // the splash fades out
await setInput(urlField, "https://");
await maskIps(p);
const phoneCast = await screencast(phone, p, "phone");
await pause(p, 600);
mark.phoneStart = Date.now();
await p.getByRole("button", { name: L.scan }).tap();
await p.waitForFunction((u) => document.querySelector("input")?.value === u, lanUrl, { timeout: 15000 });
await setInput(urlField, fakeUrl);
await pause(p, 900);
await p.locator("input[type=password]").first().tap();
await p.keyboard.type(PASSWORD, { delay: 70 });
await pause(p, 500);
await setInput(urlField, lanUrl);
await p.getByRole("button", { name: L.connect }).tap();
await p.getByText(L.pickWs).first().waitFor({ timeout: 20000 });
await maskIps(p);
await pause(p, 1400);
await p.getByText(L.pickWs).first().tap();
await pause(p, 600);
await p.getByText("demo", { exact: true }).last().tap();
await pause(p, 600);
const box = p.getByPlaceholder(L.placeholder);
await box.tap();
await p.keyboard.type(L.task, { delay: 60 });
await pause(p, 500);
await p.getByRole("button", { name: EN ? "Send" : "发送", exact: true }).last().tap(); // Enter is a newline on phones
for (let i = 0; i < 2; i++) {
	const allow = p.getByRole("button", { name: L.allow, exact: true }).first();
	await allow.waitFor({ timeout: 30000 }).catch(async (e) => {
		await p.screenshot({ path: join(raw, "_error-allow.png") });
		throw e;
	});
	await pause(p, 1600);
	await allow.tap();
}
await p.getByText(L.done).waitFor({ timeout: 30000 }).catch(() => {});
await pause(p, 2500);
mark.phoneEnd = Date.now();
await phoneCast.stop();
await p.screenshot({ path: join(raw, "phone-still.png") });
await phone.close();
await phoneBrowser.close();

// ---- 3. Layout: a small Mac window with the LAN card on the left, a phone on the right ----
const TB = 30; // title bar
const WX = 56; // window position (WY is set below, centred on the phone)
const PX = WX + crop.width + 90, PY = 70, BZ = 12; // phone position, bezel
const WY = Math.max(110, Math.round(PY + (PH + BZ * 2 - TB - crop.height) / 2));
const CW = PX + PW + BZ * 2 + 56, CH = Math.max(PY + PH + BZ * 2 + 50, WY + TB + crop.height + 60);
const dot = (c) => `<i style="width:11px;height:11px;border-radius:50%;background:${c};box-shadow:inset 0 0 0 .5px rgba(0,0,0,.2)"></i>`;
const cap = (n, text, x, y, w) => `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;display:flex;gap:10px;align-items:center;font:600 17px 'PingFang SC','Microsoft YaHei',sans-serif;color:#24352c"><b style="flex:none;width:26px;height:26px;border-radius:50%;background:#1f9d63;color:#fff;display:grid;place-items:center;font-size:14px">${n}</b><span>${text}</span></div>`;
/** The scene; `desk` / `phone` are image URLs for the still, or empty to leave holes for the video. */
const scene = (deskImg = "", phoneImg = "") => `<body style="margin:0;width:${CW}px;height:${CH}px;background:radial-gradient(1100px 700px at 20% 10%,#e9f5ee 0%,#f5f7f4 55%,#eef1ec 100%);position:relative;overflow:hidden">
	${cap(1, L.step1, WX, WY - 52, crop.width)}
	<div style="position:absolute;left:${WX}px;top:${WY}px;width:${crop.width}px;height:${crop.height + TB}px;border-radius:12px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.12),0 28px 70px rgba(20,40,30,.22),0 4px 14px rgba(20,40,30,.1);overflow:hidden">
		<div style="height:${TB}px;background:linear-gradient(#ececec,#dedede);display:flex;align-items:center;gap:8px;padding:0 13px;border-bottom:1px solid #c9c9c9">${dot("#ff5f57")}${dot("#febc2e")}${dot("#28c840")}</div>
		${deskImg ? `<img src="${deskImg}" style="display:block;width:${crop.width}px;height:${crop.height}px">` : ""}
	</div>
	${cap(2, L.step2, PX - 20, PY - 52 < 8 ? 8 : PY - 52, PW + 80)}
	<div style="position:absolute;left:${PX}px;top:${PY}px;width:${PW + BZ * 2}px;height:${PH + BZ * 2}px;border-radius:52px;background:#16181a;box-shadow:0 0 0 2px #3a3d40,0 30px 70px rgba(20,40,30,.28)">
		<div style="position:absolute;left:${BZ}px;top:${BZ}px;width:${PW}px;height:${PH}px;border-radius:40px;overflow:hidden;background:#fff">
			${phoneImg ? `<img src="${phoneImg}" style="display:block;width:${PW}px;height:${PH}px">` : ""}
		</div>
	</div>
</body>`;
const frame = join(raw, "frame.png");
{
	const b = await chromium.launch({ channel: "chrome" });
	const pg = await b.newPage({ viewport: { width: CW, height: CH } });
	await pg.setContent(scene());
	await pg.screenshot({ path: frame });
	// The still: the same scene at 2x with the final desktop and phone screenshots.
	const pg2 = await b.newPage({ viewport: { width: CW, height: CH }, deviceScaleFactor: 2 });
	const b64 = (f) => `data:image/png;base64,${readFileSync(join(raw, f)).toString("base64")}`;
	await pg2.setContent(scene(b64("desk-still.png"), b64("phone-still.png")));
	await pg2.waitForTimeout(300);
	await pg2.screenshot({ path: join(raw, "still-2x.png") });
	await b.close();
}
ff(["-i", join(raw, "still-2x.png"), "-vf", "scale=1600:-1:flags=lanczos", join(out, "phone-connect.png")]);
console.log("phone-connect.png");

// ---- 4. GIF: the computer plays first while the phone waits, then the phone plays while the computer holds ----
const dDur = (mark.deskEnd - mark.deskStart) / 1000, pDur = (mark.phoneEnd - mark.phoneStart) / 1000;
const deskList = concatList(deskCast.frames, mark.deskStart, mark.deskEnd, join(raw, "desk.txt"));
const phoneList = concatList(phoneCast.frames, mark.phoneStart, mark.phoneEnd, join(raw, "phone.txt"));
const SC = 1; // screencast frames come at CSS pixel size, whatever the device scale
const vf = [
	`[1:v]fps=10,crop=${crop.width * SC}:${crop.height * SC}:${crop.x * SC}:${crop.y * SC},scale=${crop.width}:${crop.height}:flags=lanczos,tpad=stop_mode=clone:stop_duration=${(pDur + 0.5).toFixed(2)}[dv]`,
	`[2:v]fps=10,scale=${PW}:${PH}:flags=lanczos,tpad=start_mode=clone:start_duration=${dDur.toFixed(2)}[pv]`,
	`[0:v][dv]overlay=${WX}:${WY + TB}:shortest=0[a]`,
	`[a][pv]overlay=${PX + BZ}:${PY + BZ}:shortest=1,scale=1100:-1:flags=lanczos,split[x][y]`,
	`[x]palettegen=max_colors=128:stats_mode=diff[pal]`,
	`[y][pal]paletteuse=dither=bayer:bayer_scale=4`,
].join(";");
const gif = join(out, "demo-phone.gif");
ff(["-loop", "1", "-i", frame, "-f", "concat", "-safe", "0", "-i", deskList, "-f", "concat", "-safe", "0", "-i", phoneList, "-filter_complex", vf, gif]);
console.log(`demo-phone.gif ${Math.round(readFileSync(gif).length / 1024)} KB, ${(dDur + pDur).toFixed(1)}s, frames ${deskCast.frames.length}+${phoneCast.frames.length}`);
