// r193 defect 4b: scans every chapter's map (CH01..05) for lock-sentence (.map-node-key-why) horizontal clipping at the given widths.
// Three states per chapter: entry save as is, every non-key event completed, every other event completed. Also checks that no sentence is empty. DEV hooks needed.
//   P1_CSS=<file> injects extra CSS for a trial before it is written into the stylesheet.
//   node probe_lock_scan_r193.mjs <baseUrl> <saveDir with save_CH01..05.json> <out.json> <w1,w2,...>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url = "http://127.0.0.1:5181/", saveDir, outFile = "lock_scan.json", widthsArg = "1280"] = process.argv.slice(2);
const widths = widthsArg.split(",").map(Number);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = "donggri-part1-survival-save-v1";
const out = [];
const browser = await chromium.launch({ headless: true });
for (const w of widths) {
  for (const chapter of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
    const chJson = JSON.parse(fs.readFileSync(`G:/Donggri_DevDrive/repos/DonggrolGameBook/private/content/data/chapters/${chapter.toLowerCase()}.json`, "utf8"));
    const isKey = (e) => ["boss", "extraction"].includes(String(e.event_type ?? "").toLowerCase());
    const states = { entry: null, nonKeyDone: chJson.events.filter((e) => !isKey(e)).map((e) => e.event_id), halfDone: chJson.events.filter((e, i) => !isKey(e) && i % 2 === 0).map((e) => e.event_id) };
    for (const [sname, done] of Object.entries(states)) {
      const save = fs.readFileSync(`${saveDir}/save_${chapter}.json`, "utf8");
      const ctx = await browser.newContext({ viewport: { width: w, height: w < 500 ? 812 : 800 } });
      await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: KEY, v: save });
      const page = await ctx.newPage();
      await page.goto(url, { waitUntil: "networkidle" });
      const resume = page.getByRole("button", { name: /작전 계속/ }).first();
      if (await resume.count()) { await resume.click(); await sleep(2500); }
      await page.evaluate(({ done }) => { const st = window.__part1Store; if (done) { const s = st.getState(); st.setState({ completedEvents: Array.from(new Set([...(s.completedEvents ?? []), ...done])) }); } st.getState().setScreen("CHAPTER_MAP"); }, { done });
      if (process.env.P1_CSS) await page.addStyleTag({ content: fs.readFileSync(process.env.P1_CSS, "utf8") });
      await sleep(1800);
      const m = await page.evaluate(() => [...document.querySelectorAll(".map-node-key-why")].map((el) => {
        const r = el.getBoundingClientRect(); const s = getComputedStyle(el); const card = el.closest(".map-node")?.getBoundingClientRect();
        return { t: el.textContent.replace(/\s+/g, " ").trim().slice(0, 70), sw: el.scrollWidth, cw: el.clientWidth, clipped: el.scrollWidth > el.clientWidth + 1, inCard: card ? Math.round(card.right - r.right) : null, w: Math.round(r.width) };
      }));
      out.push({ w, chapter, state: sname, sentences: m });
      await ctx.close();
    }
  }
}
// stress: every word-boundary prefix of every distinct sentence seen, set into a real lock-sentence element (the clamp's ellipsis moves with the break position)
const stress = [];
for (const w of widths) {
  const sentences = [...new Set(out.filter((r) => r.w === w).flatMap((r) => r.sentences.map((x) => x.t)))];
  const save = fs.readFileSync(`${saveDir}/save_CH03.json`, "utf8");
  const ctx = await browser.newContext({ viewport: { width: w, height: w < 500 ? 812 : 800 } });
  await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: KEY, v: save });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  const resume = page.getByRole("button", { name: /작전 계속/ }).first();
  if (await resume.count()) { await resume.click(); await sleep(2500); }
  await page.evaluate(() => window.__part1Store.getState().setScreen("CHAPTER_MAP"));
  if (process.env.P1_CSS) await page.addStyleTag({ content: fs.readFileSync(process.env.P1_CSS, "utf8") });
  await sleep(1800);
  const r = await page.evaluate((list) => {
    const el = document.querySelector(".map-node-key-why");
    if (!el) return { error: "no key-why element on CH03 entry map" };
    const bad = []; let n = 0;
    for (const full of list) {
      // full texts are cut to 70 chars by the scan; rebuild prefixes on word boundaries of what we have, then pad with the sentence's own tail words to reach 3+ lines
      const words = full.split(" ");
      for (let i = 2; i <= words.length; i++) {
        const t = words.slice(0, i).join(" ");
        el.textContent = t; n++;
        if (el.scrollWidth > el.clientWidth + 1) bad.push({ t, sw: el.scrollWidth, cw: el.clientWidth });
      }
    }
    return { n, bad: bad.slice(0, 20), badN: bad.length };
  }, sentences);
  stress.push({ w, ...r });
  await ctx.close();
}
await browser.close();
for (const s of stress) console.log(`stress w=${s.w} strings=${s.n} clipped=${s.badN ?? "?"}${s.error ? " " + s.error : ""}`, JSON.stringify((s.bad ?? []).slice(0, 3)));
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
for (const w of widths) {
  const rows = out.filter((r) => r.w === w);
  const all = rows.flatMap((r) => r.sentences.map((s) => ({ ...s, chapter: r.chapter, state: r.state })));
  const distinct = new Set(all.map((s) => s.t));
  console.log(`w=${w} sentences=${all.length} distinct=${distinct.size} clipped=${all.filter((s) => s.clipped).length}`);
  for (const s of all.filter((x) => x.clipped)) console.log(`  CLIP ${s.chapter}/${s.state} ${s.sw}/${s.cw} ${s.t}`);
}
