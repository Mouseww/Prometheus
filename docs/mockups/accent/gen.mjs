// Accent mockup: the real app with the ember (orange) and bamboo (green) ramps, dark and light, three screens.
// Run the demo env first (scripts/promo/demo-env.mjs, PROMO_LANG=zh), then: node docs/mockups/accent/gen.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(`${process.env.APPDATA}/npm/node_modules/`);
const { chromium } = require("playwright");
const here = resolve(fileURLToPath(new URL(".", import.meta.url)));
const shots = join(here, "shots");
mkdirSync(shots, { recursive: true });
const URL_ = "http://127.0.0.1:7430/";

const BAMBOO = `:root[data-skin="bamboo"]{--glow:18 165 102;--color-ember-600:#0d8a55;--color-ember-500:#12a566;--color-ember-400:#3fd68a;--color-ember-300:#78e3ae;--color-ember-200:#b8f5d4}`;
const combos = [["ember", "dark"], ["bamboo", "dark"], ["ember", "light"], ["bamboo", "light"]];

const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "zh-CN" });
await ctx.addInitScript(() => { if (!localStorage.getItem("prometheus.prefs")) localStorage.setItem("prometheus.prefs", JSON.stringify({ theme: "dark" })); });
const page = await ctx.newPage();
await page.addInitScript((css) => document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s); }), BAMBOO);

const take = async (screen) => {
	for (const [skin, theme] of combos) {
		await page.evaluate(([s, t]) => { document.documentElement.dataset.skin = s; document.documentElement.dataset.theme = t; }, [skin, theme]);
		await page.waitForTimeout(350);
		await page.mouse.move(5, 5);
		await page.screenshot({ path: join(shots, `${screen}-${skin}-${theme}.png`) });
		console.log("shot", screen, skin, theme);
	}
};

await page.goto(URL_);
await page.getByRole("button", { name: /^先跳过$/ }).click({ timeout: 4000 }).catch(() => {});
await page.getByText("想做点什么").waitFor();
await page.getByText("选择工作区").click();
await page.getByText("demo", { exact: true }).last().click();
await page.getByText("选择模型").click();
await page.waitForTimeout(300);
await page.getByText("demo-pro").last().click();
const box = page.getByPlaceholder(/向 Agent 下达任务/);
await box.fill("写一个 FizzBuzz 脚本并运行验证");
await take("home");
await box.press("Enter");
const allow = page.getByRole("button", { name: "允许", exact: true }).first();
await allow.waitFor({ timeout: 30000 });
await page.waitForTimeout(700);
await take("approval");
await allow.click();
await allow.waitFor({ timeout: 30000 });
await allow.click();
await page.getByText("需要我再补").waitFor({ timeout: 30000 });
await page.waitForTimeout(700);
await take("result");
await browser.close();

// Contact sheet: one row per screen, ember on the left, bamboo on the right, dark above light.
const cell = (screen, skin, theme) => `<figure><img src="shots/${screen}-${skin}-${theme}.png"></figure>`;
const row = (screen, title) => `<section><h2>${title}</h2><div class="g">${["dark", "light"].map((t) => ["ember", "bamboo"].map((s) => cell(screen, s, t)).join("")).join("")}</div></section>`;
const html = `<!doctype html><meta charset="utf-8"><style>
body{margin:0;padding:40px 48px;background:#e9e8e4;font-family:"Microsoft YaHei UI",sans-serif;color:#17181a;width:2000px}
h1{font-size:34px;margin:0 0 6px}p.s{margin:0 0 30px;color:#5d6b63;font-size:18px}
h2{font-size:24px;margin:34px 0 12px}.g{display:grid;grid-template-columns:1fr 1fr;gap:18px}
figure{margin:0;position:relative}img{width:100%;display:block;border-radius:10px;box-shadow:0 8px 30px rgba(20,30,25,.22)}
.h{display:grid;grid-template-columns:1fr 1fr;gap:18px;font-size:20px;font-weight:700;margin-bottom:8px}.h i{font-style:normal;color:#5d6b63;font-weight:500;font-size:16px}
</style><h1>默认强调色：橙色 对比 竹绿</h1><p class="s">同一个真实界面，只替换强调色变量。每个场景上两张为暗色，下两张为亮色；左列是现在的橙色，右列是竹绿 #12a566 / #3fd68a。</p>
<div class="h"><div>橙色（现在）<i> #ff5a1f</i></div><div>竹绿（建议）<i> #12a566 亮 / #3fd68a 暗</i></div></div>
${row("home", "1. 首页：发送按钮、焦点环")}${row("approval", "2. 权限确认：状态点、允许按钮、输入框描边")}${row("result", "3. 结果：侧边栏选中、链接、改动统计")}`;
writeFileSync(join(here, "sheet.html"), html);
const b2 = await chromium.launch({ channel: "chrome" });
const p2 = await b2.newPage({ viewport: { width: 2096, height: 800 }, deviceScaleFactor: 1 });
await p2.goto(pathToFileURL(join(here, "sheet.html")).href);
await p2.waitForTimeout(800);
await p2.screenshot({ path: join(here, "accent-compare.png"), fullPage: true });
await b2.close();
console.log("sheet ok");
