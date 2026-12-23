// r275: plays badly on purpose, by real presses only, until the record ends or a fight is lost: the battle card whose failure costs most, the choice with the most injury or contamination,
//   the dirtiest road, no rest and no medicine. Nothing in the record is patched; it starts from a record a real run saved at a chapter start.
// Usage: node deaths_r275.mjs <url> <outDir> <save.json> want=<injury|infection|bossloss|loss> [w=390] [h=844] [font=normal] [seeds=1,2,3] [steps=260]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const [url, outDir, file, ...rest] = process.argv.slice(2);
const opt = Object.fromEntries(rest.map((entry) => entry.split("=")));
const want = opt.want ?? "injury";
const w = Number(opt.w ?? 390), h = Number(opt.h ?? 844), font = opt.font ?? "normal", steps = Number(opt.steps ?? 260);
fs.mkdirSync(outDir, { recursive: true });
const raw = fs.readFileSync(file, "utf8");
const browser = await chromium.launch({ headless: true });
const found = [];
for (const seed of (opt.seeds ?? "1,2,3").split(",").map(Number)) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
  page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
  await page.addInitScript(({ raw, seed, font }) => {
    let a = seed * 7919;
    Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    if (localStorage.getItem("part1-audio-mix-v1")) return;
    localStorage.setItem("donggri-part1-survival-save-v1", raw);
    localStorage.setItem("donggri-part1-run-started-v1", "1790000000000");
    localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 0, sfx: 0, voice: 0 }));
    localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "instant", fontScale: font, browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false }));
  }, { raw, seed, font });
  const log = [], acts = [];
  let end = null, moved = false, keptMap = null;
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2500);
  for (let step = 0; step < steps && !end; step += 1) {
    const s = await page.evaluate(() => ({ id: document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? null, lost: document.querySelector('[data-part1-encounter-settlement="lost"]')?.innerText ?? null, settled: !!document.querySelector("[data-part1-encounter-settlement]"), boss: document.querySelector("[data-encounter-kind]")?.getAttribute("data-encounter-kind") === "boss" }));
    if (s.id === "FAILURE") {
      await page.waitForTimeout(900);
      const axis = await page.evaluate(() => document.querySelector("[data-failure-advice]")?.getAttribute("data-failure-advice") ?? (document.querySelector('.failure-readouts [data-fatal="true"]')?.innerText ?? "none"));
      const text = await page.evaluate(() => document.querySelector(".failure-screen")?.innerText ?? "");
      const name = `failure_${axis}_${path.basename(file, ".json")}_s${seed}_${w}_${font}`;
      await page.screenshot({ path: path.join(outDir, `${name}.png`) });
      await page.screenshot({ path: path.join(outDir, `${name}_full.png`), fullPage: true });
      const save = await page.evaluate(() => localStorage.getItem("donggri-part1-survival-save-v1"));
      fs.writeFileSync(path.join(outDir, `${name}.save.json`), save ?? "");
      const ack = page.getByRole("button", { name: "손실 내용을 확인했습니다" });
      if (await ack.count()) { await ack.click(); await page.waitForTimeout(500); await page.screenshot({ path: path.join(outDir, `${name}_ack_full.png`), fullPage: true }); }
      const buttons = await page.evaluate(() => [...document.querySelectorAll(".failure-screen button")].map((b) => b.innerText.replace(/\s+/g, " ")));
      end = { kind: "failure", axis, step, name, text, buttons };
      break;
    }
    if (s.lost && !log.some((l) => l.lostAt === step - 1)) {
      const name = `lost_${s.boss ? "boss" : "fight"}_${path.basename(file, ".json")}_s${seed}_${step}_${w}_${font}`;
      await page.screenshot({ path: path.join(outDir, `${name}.png`) });
      log.push({ lostAt: step, boss: s.boss, name, text: s.lost.replace(/\s+/g, " ") });
      if (want === "loss" || (want === "bossloss" && s.boss)) {
        await page.locator("[data-part1-encounter-settlement]").click().catch(() => undefined);
        await page.waitForTimeout(1600);
        await page.screenshot({ path: path.join(outDir, `${name}_next.png`) });
        await page.screenshot({ path: path.join(outDir, `${name}_next_full.png`), fullPage: true });
        const id = await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
        if (id !== "FAILURE") { end = { kind: "lost", boss: s.boss, step, name, next: id, text: log.at(-1).text, nextText: await page.evaluate(() => document.querySelector(".part1-app main")?.innerText ?? "") }; break; }
        continue;
      }
    }
    if (opt.keep) { const map = await page.evaluate(() => (document.querySelector(".part1-app")?.getAttribute("data-screen-id") === "CHAPTER_MAP" ? localStorage.getItem("donggri-part1-survival-save-v1") : null)); if (map) keptMap = map; const at = await page.evaluate(() => (document.querySelector('[data-part1-boss-card="true"]') ? localStorage.getItem("donggri-part1-survival-save-v1") : null)); if (at && !log.some((l) => l.kept)) { fs.writeFileSync(path.join(outDir, `atboss_${path.basename(file, ".json")}_s${seed}.json`), at); if (keptMap) fs.writeFileSync(path.join(outDir, `beforeboss_${path.basename(file, ".json")}_s${seed}.json`), keptMap); log.push({ kept: true }); if (opt.keep === "only") { end = { kind: "kept", step }; break; } } }
    const act = await page.evaluate(({ moved, want }) => {
      const id = document.querySelector(".part1-app")?.getAttribute("data-screen-id");
      const vis = (e) => e && e.getClientRects().length > 0 && !e.disabled;
      const go = [...document.querySelectorAll("button")].filter(vis).find((b) => /작전 계속/.test(b.innerText));
      if (go) { go.click(); return "resume"; }
      const dialog = [...document.querySelectorAll('[role="dialog"] button')].filter(vis);
      if (dialog.length) { dialog.at(-1).click(); return "dialog"; }
      const num = (t, k) => [...t.matchAll(new RegExp(`${k} \\+(\\d+)`, "g"))].reduce((m, x) => Math.max(m, Number(x[1])), 0);
      if (id === "BATTLE") {
        const settle = document.querySelector("[data-part1-encounter-settlement]"); if (settle) { settle.click(); return "settle"; }
        const bossCard = document.querySelector('[data-part1-boss-card="true"]'); if (bossCard) { bossCard.click(); return "bosscard"; }
        const cards = [...document.querySelectorAll(".bp-card")].filter(vis).map((c) => { const t = document.getElementById(c.getAttribute("aria-describedby").split(" ")[0])?.textContent ?? ""; const lose = Number(/치명 (\d+)%/.exec(t)?.[1] ?? 0), odds = Number(/성공 (\d+)%/.exec(c.innerText)?.[1] ?? 50); if (want === "bossloss") return { c, hurt: lose * (100 - odds) - num(t, "부상") * 20 }; if (want === "infection") return { c, hurt: num(t, "감염 위험") * 4 - num(t, "부상") * 2 - lose * 3 }; return { c, hurt: (num(t, "부상") * (want === "infection" ? 1 : 3) + num(t, "감염 위험") * (want === "infection" ? 4 : 1) + (want === "infection" ? 0 : Number(/치명 (\d+)%/.exec(t)?.[1] ?? 0))) * (110 - Number(/성공 (\d+)%/.exec(c.innerText)?.[1] ?? 50)) }; }).sort((a, b) => b.hurt - a.hurt);
        if (cards[0]) { cards[0].c.click(); return "card"; }
        const rec = document.querySelector(".bp-recovery-card"); if (vis(rec)) { rec.click(); return "breath"; }
        return "wait";
      }
      if (id === "EVENT") {
        const cards = [...document.querySelectorAll(".choice-card")].filter((e) => vis(e) && !e.classList.contains("is-unavailable")).map((c) => ({ c, hurt: num(c.textContent.replace(/(부상|오염|감염 위험)\s*\+/g, "$1 +"), "부상") * 2 + num(c.textContent.replace(/(오염)\s*\+/g, "$1 +"), "오염") + (c.querySelector(".choice-fight-tag") ? (want === "infection" ? 0 : 30) : 0) + (want === "infection" ? num(c.textContent, "감염 위험") * 4 - 4 * num(c.textContent, "부상") : want === "bossloss" ? -4 * num(c.textContent, "부상") : 0) })).sort((a, b) => b.hurt - a.hurt);
        const pick = cards[0]?.c ?? [...document.querySelectorAll(".event-side button")].filter(vis)[0]; pick?.click(); return "choice";
      }
      if (id === "CHAPTER_MAP") {
        const open = document.querySelector("[data-map-open-current]");
        if (!moved && want !== "infection" && vis(open) && !/은신처|탈출/.test(open.innerText)) { open.click(); return "open"; }
        const again = document.querySelector("[data-map-confirm-move]")?.closest("button"); if (again) { again.click(); return "move"; }
        const target = document.querySelector('button[data-map-node-id][data-travel-target="true"]:not(.current)');
        const nodes = [...document.querySelectorAll("button[data-map-node-id].reachable:not(.current)")].filter(vis).map((c) => ({ c, dirt: Number(/오염 \+(\d+)/.exec(c.innerText)?.[1] ?? 0) + (c === target ? (want === "infection" ? 0 : 6) : 0) - (want === "infection" ? 0.1 : 5) * ((window.__visits ??= {})[c.dataset.mapNodeId] ?? 0) })).sort((a, b) => b.dirt - a.dirt);
        if (nodes[0]) { const id = nodes[0].c.dataset.mapNodeId; window.__visits[id] = (window.__visits[id] ?? 0) + 1; nodes[0].c.click(); return `move`; }
        if (vis(open)) { open.click(); return "open"; }
        return "stuck";
      }
      const main = [...document.querySelectorAll(".part1-app main button")].filter(vis); const b = main.find((e) => /primary-action/.test(e.className)) ?? main.at(-1); b?.click(); return `other:${id}`;
    }, { moved, want });
    if (acts.at(-1)?.[0] === act) acts.at(-1)[1] += 1; else acts.push([act, 1]);
    moved = act === "move" ? false : act === "open" ? true : moved;
    if (act === "choice" || act === "card") moved = false;
    await page.waitForTimeout(act === "card" ? 520 : act === "move" ? 900 : act === "choice" ? 260 : 650);
  }
  const line = { seed, end: end ? { kind: end.kind, axis: end.axis, boss: end.boss, step: end.step, name: end.name, next: end.next, buttons: end.buttons } : null, losses: log.length, errors: errors.length, acts: acts.map(([a, n]) => (n > 1 ? `${a}x${n}` : a)).join(" ") };
  if (!end) await page.screenshot({ path: path.join(outDir, `noend_${want}_s${seed}.png`) });
  console.log(JSON.stringify(line), errors[0] ?? "");
  found.push({ ...line, end, log, errors });
  await ctx.close();
  if (end && ((end.kind === "failure" && (end.axis === want)) || end.kind === "lost")) break;
}
await browser.close();
fs.writeFileSync(path.join(outDir, `deaths_${want}_${path.basename(file, ".json")}.json`), JSON.stringify(found, null, 1));
