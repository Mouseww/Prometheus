// One overview image of every final screenshot, for review.
//   node scripts/promo/v2/contact-sheet.mjs <dir> <out.png>
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(`${process.env.APPDATA}/npm/node_modules/`);
const { chromium } = require("playwright");
const [dir, outPath] = process.argv.slice(2);
const files = readdirSync(dir).filter((f) => f.endsWith(".png")).sort();
const cells = files.map((f) => `<figure style="margin:0"><img src="data:image/png;base64,${readFileSync(join(dir, f)).toString("base64")}" style="width:100%;border:1px solid #ccc"><figcaption style="font:14px sans-serif">${f}</figcaption></figure>`).join("");
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1800, height: 900 } });
await page.setContent(`<body style="margin:12px;display:grid;grid-template-columns:repeat(4,1fr);gap:12px">${cells}</body>`);
await page.waitForTimeout(500);
await page.screenshot({ path: outPath, fullPage: true });
await browser.close();
console.log(files.length, "images");
