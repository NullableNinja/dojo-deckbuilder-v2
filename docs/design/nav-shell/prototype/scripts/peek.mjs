// Quick look: node peek.mjs <query#hash> <out.png> [phone|tablet|desktop] [theme]
import { chromium } from "/opt/node-tools/node_modules/playwright/index.mjs";
const [q, out, dev = "phone", theme = "light"] = process.argv.slice(2);
const size = { phone: [390, 844], tablet: [820, 1180], desktop: [1440, 900] }[dev];
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: 1, colorScheme: theme, reducedMotion: "reduce", hasTouch: dev !== "desktop" });
const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && errs.push(m.text()));
const [qs, hash] = q.split("#");
await p.goto(`http://127.0.0.1:4697/index.html?shots=1&theme=${theme}&prompt=off&${qs}#${hash || "home"}`);
await p.waitForTimeout(500);
await p.screenshot({ path: out });
console.log("errors:", errs);
await b.close();
