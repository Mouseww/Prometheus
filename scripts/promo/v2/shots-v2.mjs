// README v2 screenshots. Start demo-env.mjs twice (owner on :7430, teammate on :7431 with PROMO_DEMO_NAME=website)
// and run v2/seed.mjs against the owner first, all with the same PROMO_LANG.
//   PROMO_LANG=zh|en node scripts/promo/v2/shots-v2.mjs [outDir]      ONLY=hero,groups,...  to redo some scenes
// Output: docs/images/v2/<lang>/*.png, 1600 px wide.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { S } from "./scenario.mjs";

const require = createRequire(`${process.env.APPDATA}/npm/node_modules/`);
const { chromium } = require("playwright");
const repo = resolve(fileURLToPath(new URL("../../..", import.meta.url)));
const EN = process.env.PROMO_LANG === "en";
const LANG = EN ? "en" : "zh";
const out = resolve(process.argv[2] ?? join(repo, "docs/images/v2", LANG));
const tmp = join(out, "_parts");
mkdirSync(tmp, { recursive: true });
const OWNER = `http://127.0.0.1:${process.env.PROMO_PORT ?? 7430}/`;
const MATE = `http://127.0.0.1:${process.env.PROMO_MATE_PORT ?? 7431}/`;
const TG_OUTBOX = join(process.env.PROMO_ROOT ?? join(process.env.TEMP ?? "/tmp", "bambao-promo"), "telegram", "outbox.json");
const only = process.env.ONLY?.split(",");
const want = (n) => !only || only.includes(n);
const W = 1600;
const H = 1000;

const L = EN
	? {
			locale: "en-US", me: "Alex", personal: /Personal/, settings: "Settings", groups: /^Groups$/, more: /^More$/, flows: "Flows",
			pickWs: "Choose workspace", pickModel: "Choose model", placeholder: /Give the agent a task/, task: "Write a FizzBuzz script and run it",
			allow: "Allow", done: "Want me to add", steps: /\d+ steps completed/, reviewAll: /Review all/, ask: /Ask|BTW/i,
			agentTitle: "Pick which agent does the work|Switching continues in this chat", ocHint: "Available after installing its CLI",
			im: "IM channels", gateways: "AI Gateways", connectors: "Connectors", veil: "Privacy Mask", shares: "Sharing",
			share: "Share…", shareLabel: /Sam|e\.g\./, createCred: "Create credential", sharedWithMe: "Shared with me", assistantChat: "Personal assistant",
			edit: "Edit", nodePanel: "Node settings",
		}
	: {
			locale: "zh-CN", me: "林悦", personal: /个人/, settings: "设置", groups: /^群组$/, more: /^更多$/, flows: "流程编排",
			pickWs: "选择工作区", pickModel: "选择模型", placeholder: /向 Agent 下达任务/, task: "写一个 FizzBuzz 脚本并运行验证",
			allow: "允许", done: "需要我再补", steps: /已完成 \d+ 个步骤/, reviewAll: /审查全部/, ask: /问一下/,
			agentTitle: "选择由哪个 Agent|切换后在当前会话里继续", ocHint: "本机安装对应命令行后可用",
			im: "IM 通道", gateways: "AI 网关", connectors: "连接器", veil: "隐私面罩", shares: "共享",
			share: "分享…", shareLabel: /例如/, createCred: "生成凭据", sharedWithMe: "共享给我的", assistantChat: "个人助理",
			edit: "编辑", nodePanel: "节点设置",
		};

const INTER = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "fonts/inter-latin.woff2")).toString("base64");
const browser = await chromium.launch({ channel: "chrome" });

async function desk(url, { name, color = "", theme = "light" }) {
	const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, locale: L.locale, colorScheme: theme });
	await ctx.addInitScript((p) => {
		if (!localStorage.getItem("bambao.prefs")) localStorage.setItem("bambao.prefs", JSON.stringify({ theme: p.theme, profileName: p.name, profileColor: p.color, profileAsked: true }));
	}, { name, color, theme });
	// Mac look: the app shows the Cmd key and picks its Mac font stack when the platform says so.
	await ctx.addInitScript(() => Object.defineProperty(Navigator.prototype, "platform", { get: () => "MacIntel" }));
	const page = await ctx.newPage();
	await page.goto(url);
	// SF Pro is not installable here; Inter is the closest open face. CJK falls back to the system font.
	await page.addStyleTag({ content: `@font-face{font-family:"SF Pro Text";font-weight:100 900;src:url(data:font/woff2;base64,${INTER}) format("woff2")}@font-face{font-family:"SF Pro Display";font-weight:100 900;src:url(data:font/woff2;base64,${INTER}) format("woff2")}:root{--font-sans:"SF Pro Text","PingFang SC","Microsoft YaHei",sans-serif;--font-display:"SF Pro Display","PingFang SC","Microsoft YaHei",sans-serif}` });
	await page.getByRole("button", { name: /^(先跳过|Skip.*)$/ }).click({ timeout: 2500 }).catch(() => {});
	await page.waitForTimeout(1200);
	return page;
}

const done = [];
const save = async (page, name, opts = {}) => {
	await page.mouse.move(2, H - 2);
	await page.waitForTimeout(350);
	await page.screenshot({ path: join(tmp, `${name}.png`), ...opts });
	done.push(name);
	console.log("part", name);
};

/** Crop the nearest ancestor of the first visible element matching `text` that is at least minW x minH. */
async function crop(page, name, text, minW, minH, pad = 0) {
	const rect = await page.evaluate(({ text, minW, minH }) => {
		const re = new RegExp(text);
		const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		let el = null;
		for (let n; (n = w.nextNode()); ) if (re.test(n.nodeValue) && n.parentElement.getClientRects().length) { el = n.parentElement; break; }
		while (el) {
			const r = el.getBoundingClientRect();
			if (r.width >= minW && r.height >= minH) {
				const c = document.createElement("canvas").getContext("2d");
				c.fillStyle = getComputedStyle(el).backgroundColor;
				c.fillRect(0, 0, 1, 1);
				if (c.getImageData(0, 0, 1, 1).data[3] > 0) el.style.backgroundColor = getComputedStyle(el).backgroundColor.replace(/rgba\((\d+), (\d+), (\d+), [\d.]+\)/, "rgb($1, $2, $3)");
				el.style.backdropFilter = "none";
				return { x: r.x, y: r.y, width: r.width, height: r.height };
			}
			el = el.parentElement;
		}
		return null;
	}, { text, minW, minH });
	if (!rect) throw new Error(`crop target not found: ${text}`);
	await save(page, name, { clip: { x: Math.max(0, rect.x - pad), y: Math.max(0, rect.y - pad), width: rect.width + pad * 2, height: Math.min(H, rect.height + pad * 2) } });
}

/** Rect of the nearest ancestor-or-self of `loc` that is at least minW x minH. */
const rectOf = (loc, minW, minH = 0) => loc.evaluate((el, [minW, minH]) => {
	for (let e = el; e; e = e.parentElement) {
		const r = e.getBoundingClientRect();
		if (r.width >= minW && r.height >= minH) return { x: r.x, y: r.y, width: r.width, height: r.height };
	}
	return null;
}, [minW, minH]);
const union = (a, b) => {
	const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
	return { x, y, width: Math.max(a.x + a.width, b.x + b.width) - x, height: Math.max(a.y + a.height, b.y + b.height) - y };
};
const saveRect = (page, name, r, pad = 0) => save(page, name, { clip: { x: Math.max(0, r.x - pad), y: Math.max(0, r.y - pad), width: Math.min(W, r.width + pad * 2), height: Math.min(H - Math.max(0, r.y - pad), r.height + pad * 2) } });

// The demo machine's LAN address shows in the share dialog and settings; swap it for a documentation-style one.
const maskIp = (page) => page.evaluate(() => {
	const fake = "192.168.1.20";
	const re = /\b(?:10|172|192)\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g;
	const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
	for (let n; (n = w.nextNode()); ) if (re.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(re, fake);
	for (const i of document.querySelectorAll("input,textarea")) if (re.test(i.value)) i.value = i.value.replace(re, fake);
});

const dump = async (page, label) => console.log(`--- ${label}\n${(await page.locator("body").innerText()).replace(/\n+/g, " | ").slice(0, 1500)}`);
const step = async (name, page, fn) => {
	if (!want(name)) return;
	try {
		await fn();
	} catch (e) {
		console.error(`[${name}] ${String(e).split("\n")[0]}`);
		await page.screenshot({ path: join(tmp, `_error-${name}.png`) });
		await dump(page, name);
		process.exitCode = 1;
	}
	await page.keyboard.press("Escape").catch(() => {});
	await page.waitForTimeout(300);
};

const openSettings = async (page, tab) => {
	await page.getByRole("button", { name: L.settings, exact: true }).first().click();
	await page.waitForTimeout(500);
	await page.getByText(tab, { exact: true }).first().click();
	await page.waitForTimeout(1200);
};
const personal = (page) => page.getByRole("tab", { name: L.personal }).first().click();
const work = (page) => page.getByRole("tab", { name: EN ? /^Work/ : /^工作/ }).first().click();

// ---------------- owner ----------------
const me = await desk(OWNER, { name: L.me });

await step("hero", me, async () => {
	await personal(me);
	await me.waitForTimeout(2500);
	await save(me, "hero");
	const dark = await desk(OWNER, { name: L.me, theme: "dark" });
	await personal(dark);
	await dark.waitForTimeout(2500);
	await save(dark, "hero-dark");
	await dark.context().close();
});

await step("assistant", me, async () => {
	await personal(me);
	await me.waitForTimeout(800);
	await me.getByText(L.assistantChat, { exact: true }).last().click();
	await me.waitForTimeout(2000);
	await me.getByText(EN ? /1 steps? completed/ : /已完成 1 个步骤/).nth(1).click().catch(() => {});
	await me.waitForTimeout(800);
	await save(me, "assistant-delegate");
	await me.getByText(/^Telegram · /).first().click();
	await me.waitForTimeout(1800);
	await save(me, "tg-session", { clip: { x: 560, y: 50, width: 780, height: 300 } });
});

// Work chat with the scripted FizzBuzz task: permission card, finished chat, /btw, agents, review.
await step("chat", me, async () => {
	await work(me);
	await me.waitForTimeout(800);
	await me.getByRole("button", { name: EN ? /New chat/ : /新对话/ }).first().click();
	await me.waitForTimeout(800);
	// The composer remembers the last workspace and model; pick them only when it does not.
	if (await me.getByText(L.pickWs).isVisible().catch(() => false)) {
		await me.getByText(L.pickWs).click();
		await me.getByText("demo", { exact: true }).last().click();
	}
	if (await me.getByText(L.pickModel).isVisible().catch(() => false)) {
		await me.getByText(L.pickModel).click();
		await me.waitForTimeout(300);
		await me.getByText("demo-pro").last().click();
	}
	const box = me.getByPlaceholder(L.placeholder);
	await box.fill(L.task);
	await box.press("Enter");
	await me.getByRole("button", { name: L.allow, exact: true }).first().waitFor({ timeout: 30000 });
	await me.waitForTimeout(700);
	// Expand the request so it shows what is about to be written, then crop the request bar.
	const allowBtn = me.getByRole("button", { name: L.allow, exact: true }).first();
	await me.getByRole("button", { name: EN ? "Don't allow" : "不允许", exact: true }).first().locator("xpath=preceding::button[1]").click().catch(() => {});
	await me.waitForTimeout(800);
	await saveRect(me, "permission-card", await rectOf(allowBtn, 600, 120), 12);
	await me.getByRole("button", { name: L.allow, exact: true }).first().click();
	await me.getByRole("button", { name: L.allow, exact: true }).first().waitFor({ timeout: 30000 });
	await me.getByRole("button", { name: L.allow, exact: true }).first().click();
	await me.getByText(L.done).waitFor({ timeout: 30000 });
	await me.getByText(L.steps).first().click();
	await me.waitForTimeout(600);
	await save(me, "scene-desktop");
});

await step("btw", me, async () => {
	await me.getByRole("button", { name: L.ask }).first().click();
	await me.waitForTimeout(800);
	const input = me.locator("textarea:visible, input[type=text]:visible").last();
	await input.fill(S.btwAsk);
	await input.press("Enter");
	await me.getByText(EN ? /strict typing/ : /严格类型/).first().waitFor({ timeout: 20000 });
	await me.waitForTimeout(800);
	await save(me, "btw");
	await me.getByRole("button", { name: L.ask }).first().click();
	await me.waitForTimeout(500);
});

await step("agents", me, async () => {
	await me.getByRole("button", { name: /^PI/ }).last().click();
	await me.waitForTimeout(600);
	// The footer button opens the agent list directly; older builds put a "run settings" step in between.
	const manage = me.getByText(EN ? /^Manage agents/ : /^管理 Agent/).first();
	if (!(await manage.isVisible().catch(() => false))) await me.getByText("Agent", { exact: true }).last().locator("xpath=following::button[1]").click();
	await me.waitForTimeout(600);
	await me.evaluate((hint) => {
		const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		for (let n; (n = w.nextNode()); ) if (/Command failed|ENOENT|not found/i.test(n.nodeValue)) n.nodeValue = hint;
	}, L.ocHint);
	const agents = await rectOf(me.getByText(EN ? /^Manage agents/ : /^管理 Agent/).first(), 300, 250);
	await saveRect(me, "agent-pop", agents);
});

await step("review", me, async () => {
	// A worktree chat shows a strip over the composer ("N files changed, not merged yet") with Review and Merge.
	// It loads when the chat is opened, so reopen it after the run.
	const pending = EN ? /files? changed, not merged yet/ : /待合并到项目/;
	await me.reload();
	await me.waitForTimeout(2500);
	if (!(await me.getByText(pending).first().isVisible().catch(() => false))) {
		await work(me);
		await me.getByText(L.task, { exact: true }).first().click().catch(async () => {
			await me.getByText("demo", { exact: true }).first().click();
			await me.getByText(L.task, { exact: true }).first().click();
		});
	}
	await me.getByText(pending).first().waitFor({ timeout: 20000 });
	await me.getByText(pending).first().click();
	await me.waitForTimeout(800);
	await saveRect(me, "worktree-strip", await rectOf(me.getByText(pending).first(), 600, 40), 10);
	await me.getByRole("button", { name: EN ? "Review" : "审查", exact: true }).first().click();
	await me.waitForTimeout(1500);
	const dlg = await me.locator('[role="dialog"]').last().boundingBox().catch(() => null);
	await (dlg ? saveRect(me, "worktree-review", dlg) : save(me, "worktree-review"));
});

await step("groups", me, async () => {
	await me.getByText(L.groups).first().click();
	await me.waitForTimeout(1000);
	await me.getByText(S.groupName).first().click();
	await me.waitForTimeout(2000);
	await save(me, "groups");
});

await step("flows", me, async () => {
	await me.getByText(L.more).first().click();
	await me.getByText(L.flows, { exact: true }).first().click();
	await me.waitForTimeout(1000);
	await me.getByText(L.edit, { exact: true }).first().click();
	await me.waitForTimeout(1500);
	// One zoom step out, so the whole loop fits beside the node panel.
	await me.getByText(/^\d+%$/).first().locator("xpath=preceding::button[1]").click().catch(() => {});
	await me.waitForTimeout(800);
	// The editor modal, from its toolbar down to just under the nodes (the canvas below is empty).
	const box = await me.evaluate((label) => {
		const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		for (let n; (n = w.nextNode()); ) {
			if (!new RegExp(label).test(n.nodeValue)) continue;
			let el = n.parentElement;
			while (el && el.getBoundingClientRect().width < 1000) el = el.parentElement;
			if (el) { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width }; }
		}
		return null;
	}, EN ? "^Run finished$" : "^运行完成$");
	if (!box) throw new Error("flow editor not found");
	await save(me, "flows", { clip: { x: box.x, y: box.y - 64, width: box.width, height: 330 } });
});

await step("settings", me, async () => {
	await openSettings(me, L.im);
	await crop(me, "im-settings", "^Telegram$", 560, 220, 0);
	await me.keyboard.press("Escape");
	await openSettings(me, L.gateways);
	await me.getByText(EN ? "Add gateway" : "添加网关", { exact: true }).click();
	await me.waitForTimeout(1000);
	await crop(me, "gateways", EN ? "^Choose a provider$" : "^选择服务商$", 560, 480, 8);
	await me.keyboard.press("Escape");
	await me.keyboard.press("Escape");
	await openSettings(me, L.connectors);
	await me.getByText(EN ? "Add connection" : "添加连接", { exact: true }).first().click();
	await me.waitForTimeout(1000);
	await crop(me, "connectors", EN ? "^Service$" : "^服务$", 440, 480);
	await me.keyboard.press("Escape");
	await me.keyboard.press("Escape");
	await openSettings(me, L.veil);
	const conn = ["postgres://", "admin:", "Tr0ub4dor", "@10.0.3.12:5432/orders"].join("");
	const phone = ["138", "0013", "8000"].join("");
	await me.getByPlaceholder(EN ? /Look up our database/ : /查一下我们的数据库/).fill(EN ? `Connect with ${conn} and page on-call at ${phone} if it fails` : `用 ${conn} 连数据库，失败就打值班电话 ${phone}`);
	await me.getByRole("button", { name: EN ? "Redact" : "脱敏", exact: true }).click();
	await me.waitForTimeout(800);
	await me.getByText(EN ? "Try it" : "试一下", { exact: true }).evaluate((e) => e.parentElement.scrollIntoView({ block: "center" }));
	await me.waitForTimeout(400);
	await crop(me, "veil-try", EN ? "^Try it$" : "^试一下$", 600, 300);
});

// ---------------- sharing: owner creates a credential, the teammate joins and speaks ----------------
let credential = "";
await step("share", me, async () => {
	await work(me);
	await me.waitForTimeout(600);
	// The project's own sidebar row: found from its "new chat in this workspace" button (the worktree chat's entry is listed first).
	const row = me.getByRole("button", { name: EN ? /New chat in this workspace/ : /在此工作区新建对话/ }).last().locator("xpath=ancestor::*[.//button[@aria-label='menu']][1]");
	await row.hover();
	await row.getByRole("button", { name: "menu" }).click();
	await me.getByText(L.share, { exact: true }).last().click();
	await me.waitForTimeout(800);
	await me.getByPlaceholder(L.shareLabel).fill(S.mateName);
	await me.getByRole("button", { name: L.createCred, exact: true }).click();
	await me.waitForTimeout(1500);
	credential = await me.evaluate(() => {
		for (const el of document.querySelectorAll("input,textarea")) if (/share/i.test(el.value)) return el.value;
		const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		for (let n; (n = w.nextNode()); ) if (/^\s*prometheus-share:|^\s*pshare\./.test(n.nodeValue)) return n.nodeValue.trim();
		return "";
	});
	if (!credential) throw new Error("credential not found in the dialog");
	// The real credential (and its QR code) encodes this machine's LAN address: show a fake one, hide the QR.
	const fake = `prometheus-share:${Buffer.from(JSON.stringify({ v: 1, url: "http://192.168.1.20:7432", t: `pshare.${randomBytes(8).toString("hex")}.${randomBytes(32).toString("base64url")}` })).toString("base64url")}`;
	await me.evaluate(({ real, fake }) => {
		for (const el of document.querySelectorAll("input,textarea")) if (el.value === real) el.value = fake;
		const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
		for (let n; (n = w.nextNode()); ) if (n.nodeValue.trim() === real) n.nodeValue = fake;
		for (const q of document.querySelectorAll("canvas, svg, img")) {
			const r = q.getBoundingClientRect();
			if (r.width > 100 && Math.abs(r.width - r.height) < 4) q.style.display = "none";
		}
	}, { real: credential, fake });
	await maskIp(me);
	await crop(me, "share-dialog", EN ? "^Share “demo”$" : "^分享「demo」$", 400, 200);
});

const mate = await desk(MATE, { name: S.mateName, color: "#e8622c" });
await step("mate", mate, async () => {
	if (!credential) throw new Error("no credential (run the share step)");
	const addShare = EN ? "Add a share" : "添加共享";
	await work(mate);
	await mate.getByRole("button", { name: addShare }).first().click();
	await mate.waitForTimeout(600);
	await mate.getByPlaceholder(/prometheus-share/).fill(credential);
	await mate.getByPlaceholder(EN ? /e\.g\./ : /例如/).last().fill(EN ? `${L.me}'s laptop` : `${L.me}的电脑`);
	await mate.getByRole("button", { name: addShare }).last().click();
	await mate.waitForTimeout(3000);
	const shared = mate.getByText("demo", { exact: true }).last();
	await shared.hover();
	await shared.locator("xpath=ancestor::*[.//button][1]").getByRole("button", { name: EN ? /New chat/ : /新建会话/ }).click();
	await mate.waitForTimeout(1200);
	if (await mate.getByText(L.pickWs).isVisible().catch(() => false)) {
		await mate.getByText(L.pickWs).click();
		await mate.waitForTimeout(400);
		await mate.getByText("demo", { exact: true }).last().click();
		await mate.waitForTimeout(400);
	}
	const box = mate.getByPlaceholder(L.placeholder);
	await box.click();
	await mate.keyboard.type(S.mateAsk, { delay: 8 });
	await mate.waitForTimeout(500);
	await box.press("Enter");
	await mate.waitForTimeout(1500);
	if ((await box.inputValue().catch(() => "")).length > 0) await box.locator("xpath=ancestor::*[.//button][1]").getByRole("button").last().click().catch(() => {});
	await mate.waitForTimeout(1500);
	await mate.screenshot({ path: join(tmp, "_debug-mate.png") });
	await mate.getByText("pip install").first().waitFor({ timeout: 60000 });
	await mate.waitForTimeout(1000);
	await maskIp(mate);
	await save(mate, "scene-team", { clip: { x: 0, y: 0, width: 1400, height: 680 } });
});

await step("shares", me, async () => {
	await openSettings(me, L.shares);
	await maskIp(me);
	await save(me, "share-manage");
});

// ---------------- composites and final sizes ----------------
const img = (name) => `data:image/png;base64,${readFileSync(join(tmp, `${name}.png`)).toString("base64")}`;
const has = (name) => existsSync(join(tmp, `${name}.png`));
const studio = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })).newPage();
const BG = "background: radial-gradient(1200px 700px at 20% 10%, #e9f5ee 0%, #f5f7f4 55%, #eef1ec 100%);";
const panel = "border-radius: 18px; box-shadow: 0 24px 60px rgba(20,40,30,.16), 0 2px 8px rgba(20,40,30,.08); background: #fff; overflow: hidden;";
/** height 0 = fit the content (composites get 64px of breathing room top and bottom, no dead space). */
async function render(name, body, height = H) {
	await studio.setViewportSize({ width: W, height: height || H });
	const size = height ? `height:${height}px` : "min-height:0";
	await studio.setContent(`<!doctype html><meta charset="utf-8"><body style="margin:0;width:${W}px;${size};${BG}font-family:'Segoe UI','Microsoft YaHei',sans-serif">${body}</body>`);
	await studio.waitForTimeout(300);
	if (!height) await studio.setViewportSize({ width: W, height: await studio.evaluate(() => Math.ceil(document.body.getBoundingClientRect().height)) });
	await studio.screenshot({ path: join(out, `${name}.png`) });
	console.log("shot", name);
}
/** A macOS window around a full-window shot: title bar with traffic lights, rounded corners, soft shadow. */
const macWindow = (src, width = W - 128) => `<div style="width:${width}px;border-radius:12px;overflow:hidden;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.12),0 28px 70px rgba(20,40,30,.22),0 4px 14px rgba(20,40,30,.1)">
	<div style="height:34px;background:linear-gradient(#ececec,#dedede);display:flex;align-items:center;gap:8px;padding:0 14px;border-bottom:1px solid #c9c9c9">
		<i style="width:12px;height:12px;border-radius:50%;background:#ff5f57;box-shadow:inset 0 0 0 .5px rgba(0,0,0,.2)"></i><i style="width:12px;height:12px;border-radius:50%;background:#febc2e;box-shadow:inset 0 0 0 .5px rgba(0,0,0,.2)"></i><i style="width:12px;height:12px;border-radius:50%;background:#28c840;box-shadow:inset 0 0 0 .5px rgba(0,0,0,.2)"></i></div>
	<img src="${src}" style="width:100%;display:block"></div>`;
const full = (name) => render(name, `<div style="display:flex;justify-content:center;padding:56px 0">${macWindow(img(name))}</div>`, 0);
const pair = (name, left, right, leftW = 56) => render(name, `<div style="display:flex;gap:40px;align-items:center;justify-content:center;padding:64px 56px;box-sizing:border-box">
	<div style="flex:0 0 ${leftW}%;${panel}"><img src="${img(left)}" style="width:100%;display:block"></div>
	<div style="flex:1;${panel}"><img src="${img(right)}" style="width:100%;display:block"></div></div>`, 0);

const LOGO = `data:image/svg+xml;base64,${readFileSync(join(repo, "docs/images/logo.svg")).toString("base64")}`;
function telegram() {
	let replies = [];
	try { replies = JSON.parse(readFileSync(TG_OUTBOX, "utf8")); } catch { /* no reply captured */ }
	const reply = replies.at(-1)?.text ?? "";
	const esc = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
	return `<div style="width:390px;height:780px;border-radius:44px;background:#111;padding:12px;box-shadow:0 30px 70px rgba(0,0,0,.28)">
	<div style="width:100%;height:100%;border-radius:34px;overflow:hidden;display:flex;flex-direction:column;background:linear-gradient(160deg,#cfe3b9,#a7c58f)">
		<div style="background:#fff;padding:44px 18px 12px;display:flex;align-items:center;gap:12px;border-bottom:1px solid #e5e5e5">
			<img src="${LOGO}" style="width:38px;height:38px;border-radius:50%">
			<div><div style="font-weight:600;font-size:16px">Bambao</div><div style="font-size:12px;color:#7a8a99">bot</div></div></div>
		<div style="flex:1;padding:18px 12px;display:flex;flex-direction:column;gap:10px;justify-content:flex-end;font-size:15px;line-height:1.45">
			<div style="align-self:flex-end;max-width:78%;background:#e1ffc7;border-radius:16px 16px 4px 16px;padding:8px 12px;box-shadow:0 1px 1px rgba(0,0,0,.12)">${esc(S.imAsk)}</div>
			<div style="align-self:flex-start;max-width:84%;background:#fff;border-radius:16px 16px 16px 4px;padding:8px 12px;box-shadow:0 1px 1px rgba(0,0,0,.12)">${esc(reply)}</div></div>
		<div style="background:#fff;padding:10px 14px 26px;color:#9aa5ae;font-size:15px">${EN ? "Message" : "消息"}</div></div></div>`;
}

for (const n of ["hero", "hero-dark", "assistant-delegate", "scene-desktop", "btw", "groups", "scene-team", "share-manage"]) if (has(n)) await full(n);
if (has("groups")) await render("scene-group", `<div style="display:flex;justify-content:center;padding:56px 0">${macWindow(img("groups"))}</div>`, 0);
if (has("tg-session") && has("im-settings")) {
	const body = `<div style="display:flex;gap:56px;align-items:center;justify-content:center;height:100%;padding:0 64px;box-sizing:border-box">
		<div style="flex:0 0 60%;display:flex;flex-direction:column;gap:28px">
			<div style="${panel}"><img src="${img("im-settings")}" style="width:100%;display:block"></div>
			<div style="${panel}"><img src="${img("tg-session")}" style="width:100%;display:block"></div></div>
		<div style="transform:scale(.9);transform-origin:center">${telegram()}</div></div>`;
	await render("im-bots", body);
	await render("scene-im", body);
}
if (has("share-dialog") && has("scene-team")) await pair("team-share", "share-dialog", "scene-team", 34);
if (has("permission-card") && has("veil-try")) await pair("permission-veil", "permission-card", "veil-try", 50);
if (has("gateways") && has("connectors")) await pair("integrations", "gateways", "connectors", 50);
if (has("agent-pop")) await render("agent-switch", `<div style="display:flex;justify-content:center;padding:64px 0"><div style="${panel};width:40%;border-radius:14px"><img src="${img("agent-pop")}" style="width:100%;display:block"></div></div>`, 0);
if (has("worktree-review")) await render("worktree-review", `<div style="display:flex;flex-direction:column;gap:28px;align-items:center;justify-content:center;padding:64px 80px">
	${has("worktree-strip") ? `<div style="${panel};width:70%"><img src="${img("worktree-strip")}" style="width:100%;display:block"></div>` : ""}
	<div style="${panel};width:100%;max-height:620px"><img src="${img("worktree-review")}" style="width:100%;display:block"></div></div>`, 0);
if (has("flows")) await render("flows", `<div style="display:flex;align-items:center;justify-content:center;padding:64px 48px"><div style="${panel}"><img src="${img("flows")}" style="width:100%;display:block"></div></div>`, 0);

await browser.close();
