import { createReadStream, statSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import http from "node:http";
import { chromium } from "playwright";

const root = process.argv[2];
if (!root) throw new Error("package path required");
const mime = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".mp3": "audio/mpeg", ".webp": "image/webp", ".jpg": "image/jpeg" };
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url ?? "/", "http://localhost").pathname);
  let file = normalize(join(root, pathname === "/" ? "index.html" : pathname));
  if (!file.startsWith(normalize(root))) { res.writeHead(403).end(); return; }
  try { if (statSync(file).isDirectory()) file = join(file, "index.html"); } catch { file = join(root, "index.html"); }
  try { const size = statSync(file).size; res.writeHead(200, { "content-type": mime[extname(file)] ?? "application/octet-stream", "content-length": size }); createReadStream(file).pipe(res); }
  catch { res.writeHead(404).end(); }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const rows = [];
page.on("response", (res) => rows.push({ at: Date.now(), status: res.status(), type: res.request().resourceType(), url: res.url(), contentLength: res.headers()["content-length"] ?? null }));
page.on("console", (msg) => { if (msg.type() === "error") rows.push({ at: Date.now(), console: msg.text() }); });
page.on("pageerror", (err) => rows.push({ at: Date.now(), pageerror: String(err) }));
const cdp = await page.context().newCDPSession(page);
await cdp.send("Network.enable");
await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 400, downloadThroughput: 51200, uploadThroughput: 51200 });
await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
const started = Date.now();
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "domcontentloaded", timeout: 180000 });
let visible = false;
for (let second = 0; second <= 180; second += 10) {
  visible = await page.getByRole("button", { name: "기록 재생" }).isVisible().catch(() => false);
  if (visible) break;
  await page.waitForTimeout(10000);
}
console.log(JSON.stringify({ elapsed_ms: Date.now() - started, visible, body: (await page.locator("body").innerText()).slice(0, 1000), responses: rows }, null, 2));
await browser.close();
server.close();
