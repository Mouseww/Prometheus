// Ad-hoc probe for building v2 scenes: runs a steps module against the demo server, saves a screenshot and the page text.
//   node scripts/promo/v2/probe.mjs <steps.mjs> <out.png> [port]
// The steps module default-exports async (page) => {}.
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const require = createRequire(`${process.env.APPDATA}/npm/node_modules/`);
const { chromium } = require("playwright");
const [stepsPath, outPath = "probe.png", port = "7430"] = process.argv.slice(2);
const steps = (await import(pathToFileURL(resolve(stepsPath)).href)).default;
const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1, locale: process.env.PROMO_LANG === "en" ? "en-US" : "zh-CN", colorScheme: "light" });
await ctx.addInitScript((PROFILE) => { if (!localStorage.getItem("bambao.prefs")) localStorage.setItem("bambao.prefs", JSON.stringify({ theme: "light", profileName: PROFILE, profileAsked: true })); }, process.env.PROMO_PROFILE ?? (process.env.PROMO_LANG === "en" ? "Alex" : "林悦"));
const page = await ctx.newPage();
try {
	await page.goto(`http://127.0.0.1:${port}/`);
	await page.getByRole("button", { name: /^(先跳过|Skip.*)$/ }).click({ timeout: 3000 }).catch(() => {});
	await page.waitForTimeout(1200);
	await steps(page);
} catch (e) {
	console.error(String(e));
} finally {
	await page.screenshot({ path: outPath });
	console.log((await page.locator("body").innerText()).slice(0, 2500));
	await browser.close();
}
