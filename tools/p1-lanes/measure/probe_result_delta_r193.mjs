// r193 defect 1: chapter-result tiles at 375/360. For three stat patterns (all unchanged = 「이 장 그대로」, big gains = 「이 장 +NN」, losses = 「이 장 -NN」) reports per .result-stat-delta its text,
// scrollWidth/clientWidth (ellipsis), line count, every tile's height and the document height. DEV hooks needed.
//   node probe_result_delta_r193.mjs <baseUrl> <saveDir with save_CH0N.json> <out.json> <w1,w2,...> [chapters e.g. CH05,CH03]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";

const [url = "http://127.0.0.1:5181/", saveDir, outFile = "result_delta.json", widthsArg = "375,360", chArg = "CH05,CH03"] = process.argv.slice(2);
const widths = widthsArg.split(",").map(Number);
const chapters = chArg.split(",");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = "donggri-part1-survival-save-v1";
const patterns = { same: [0, 0, 0, 0], gain: [45, 45, 45, 45], loss: [-45, -45, -45, -45] };
const out = [];
const browser = await chromium.launch({ headless: true });
for (const w of widths) {
  for (const chapter of chapters) {
    for (const [pname, off] of Object.entries(patterns)) {
      const save = fs.readFileSync(`${saveDir}/save_${chapter}.json`, "utf8");
      const ctx = await browser.newContext({ viewport: { width: w, height: 812 } });
      await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: KEY, v: save });
      const page = await ctx.newPage();
      await page.goto(url, { waitUntil: "networkidle" });
      const resume = page.getByRole("button", { name: /작전 계속/ }).first();
      if (await resume.count()) { await resume.click(); await sleep(2500); }
      await page.evaluate(({ off }) => {
        const st = window.__part1Store; const s = st.getState();
        const start = s.chapterCheckpoint?.state?.stats ?? {};
        const base = (k, fb) => Number(start[k] ?? (fb ? start[fb] : 0) ?? 0);
        const clamp = (n) => Math.max(0, Math.min(100, n));
        st.setState({ stats: { ...s.stats, injury: clamp(base("injury") + off[0] + (off[0] < 0 ? 90 : 0)), infection: clamp(base("infection", "contamination") + off[1] + (off[1] < 0 ? 90 : 0)), mental: clamp(base("mental") + off[2] + (off[2] < 0 ? 90 : 0)), stamina: clamp(base("stamina") + off[3] + (off[3] < 0 ? 90 : 0)) }, chapterPeakStats: { injury: 52, infection: 20 }, failedQuestIds: ["q_probe_fake"] });
        s.setScreen("RESULT");
      }, { off });
      await sleep(7000);
      const m = await page.evaluate(() => {
        const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
        const deltas = [...document.querySelectorAll(".result-stat-delta")].filter(vis).map((el) => { const cs = getComputedStyle(el); const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2; return { t: el.innerText.trim(), sw: el.scrollWidth, cw: el.clientWidth, ellipsis: el.scrollWidth > el.clientWidth + 1, lines: Math.round(el.getBoundingClientRect().height / lh), fs: cs.fontSize }; });
        const tiles = [...document.querySelectorAll(".result-stats > div")].filter(vis).map((t) => Math.round(t.getBoundingClientRect().height));
        return { screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), docH: document.documentElement.scrollHeight, docSW: document.documentElement.scrollWidth, tiles, deltas };
      });
      out.push({ w, chapter, pattern: pname, ...m });
      await ctx.close();
    }
  }
}
await browser.close();
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
for (const r of out) console.log(`${r.w} ${r.chapter} ${r.pattern} screen=${r.screen} docH=${r.docH} tiles=${r.tiles.join(",")} ellipsis=${r.deltas.filter((d) => d.ellipsis).length}/${r.deltas.length} multiLine=${r.deltas.filter((d) => d.lines > 1).length} ${r.deltas.map((d) => `${d.t}:${d.sw}/${d.cw}`).join(" | ")}`);
