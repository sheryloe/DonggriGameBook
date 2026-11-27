// r221: ending screens for records that fill no ending's conditions (closest ending / default ending) and for the endings reached by their own conditions, from a patched ending save.
//   node probe_ending_basis_r221.mjs <url> <endingSave.json> <w> <h> <outPrefix>
// Prints, per variant: the ending title, the summary, the one-line basis note (data-part1-ending-basis), the first closing line, the compass fold meta, and writes top / full photos.
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, w, h, outPrefix] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1"; const SEEN = "donggri-part1-endings-seen-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NOEV = { part1_hidden_evidence_ch05: false, part1_evidence_ch01: false, part1_evidence_ch02: false, part1_evidence_ch03: false, part1_evidence_ch04: false };
const EV = { part1_evidence_ch01: true, part1_evidence_ch02: true, part1_evidence_ch03: true, part1_evidence_ch04: true };
const V = [
  { tag: "A_default_ashen_dead_bypass_clean", expect: "P1_END_ASHEN_ESCAPE/default", stats: { "route.truth": "silence", "route.compassion": "pragmatic", "route.control": "bypass", "route.underworld": "clean", "route.strain": 3 }, flags: { ch05_kim_ara_alive: false, ...NOEV } },
  { tag: "B_ashen_by_conditions_dead_evidence", expect: "P1_END_ASHEN_ESCAPE/conditions", stats: { "route.truth": "silence", "route.compassion": "pragmatic", "route.control": "bypass", "route.underworld": "clean", "route.strain": 9 }, flags: { ch05_kim_ara_alive: false, ...EV } },
  { tag: "C_ashen_by_conditions_dead_noevidence", expect: "P1_END_ASHEN_ESCAPE/conditions", stats: { "route.truth": "silence", "route.compassion": "pragmatic", "route.control": "bypass", "route.underworld": "clean", "route.strain": 9 }, flags: { ch05_kim_ara_alive: false, ...NOEV } },
  { tag: "D_mirror_closest_no_evidence", expect: "P1_END_MIRROR_WITNESS/closest", stats: { "route.truth": "truth", "route.compassion": "rescue", "route.control": "bypass", "route.underworld": "clean", "route.strain": 3 }, flags: { ch05_kim_ara_alive: true, ...NOEV } },
  { tag: "E_mirror_closest_silence", expect: "P1_END_MIRROR_WITNESS/closest", stats: { "route.truth": "silence", "route.compassion": "rescue", "route.control": "bypass", "route.underworld": "clean", "route.strain": 3 }, flags: { ch05_kim_ara_alive: true, ...EV } },
  { tag: "F_controlled_by_conditions", expect: "P1_END_CONTROLLED_PASSAGE/conditions", stats: { "route.truth": "silence", "route.compassion": "pragmatic", "route.control": "lock", "route.underworld": "clean", "route.strain": 3 }, flags: { ch05_kim_ara_alive: false, ...EV } },
  { tag: "G_controlled_closest_truth", expect: "P1_END_CONTROLLED_PASSAGE/closest", stats: { "route.truth": "truth", "route.compassion": "pragmatic", "route.control": "lock", "route.underworld": "clean", "route.strain": 3 }, flags: { ch05_kim_ara_alive: false, ...EV } },
  { tag: "H_smuggler_closest_truth", expect: "P1_END_SMUGGLER_TIDE/closest", stats: { "route.truth": "truth", "route.compassion": "pragmatic", "route.control": "bypass", "route.underworld": "forge", "route.strain": 3 }, flags: { ch05_kim_ara_alive: false, ...EV } },
];
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const out = [];
for (const v of V) {
  const obj = JSON.parse(fs.readFileSync(saveFile, "utf8")); const st = obj.state ?? obj;
  for (const [k, val] of Object.entries(v.stats)) st.stats[k] = val;
  for (const [k, val] of Object.entries(v.flags)) { if (val === false) delete st.flags[k]; else st.flags[k] = val; }
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  await ctx.addInitScript(({ k, val, seenKey }) => { if (!sessionStorage.getItem("__s")) { sessionStorage.setItem("__s", "1"); localStorage.setItem(seenKey, JSON.stringify([])); localStorage.setItem(k, val); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: KEY, val: JSON.stringify(obj), seenKey: SEEN });
  const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(String(e.message).slice(0, 160)));
  await page.goto(url, { waitUntil: "load", timeout: 45000 }); await sleep(2500);
  for (let i = 0; i < 16; i++) { const c = page.getByRole("button", { name: /작전 계속/ }).first(); if (await c.count()) { await c.click().catch(() => {}); break; } await sleep(400); }
  for (let i = 0; i < 40 && !(await page.locator('[data-testid="part1-new-game-from-ending"]').count()); i++) await sleep(500);
  await sleep(2500);
  const read = () => page.evaluate(() => {
    const t = (e) => (e?.textContent ?? "").replace(/\s+/g, " ").trim();
    return { heading: t(document.querySelector("main h1")), summary: t(document.querySelector("main h2")), basis: t(document.querySelector("[data-part1-ending-basis]")), basisKind: document.querySelector("[data-part1-ending-basis]")?.getAttribute("data-part1-ending-basis") ?? null, compass: t(document.querySelector("[data-part1-ending-compass]")).slice(0, 700), compassFold: t(document.querySelector(".ending-compass-fold summary")), reasonLines: [...document.querySelectorAll('[data-audit-part="ending-reasons"] li')].map((li) => t(li)), docH: document.documentElement.scrollHeight };
  });
  let info = await read();
  await page.screenshot({ path: `${outPrefix}_${v.tag}_${w}_top.png` });
  // open every fold on the screen to read the compass rows and the reasons
  const folds = page.locator("details"); const n = await folds.count();
  for (let i = 0; i < n; i += 1) { await folds.nth(i).evaluate((d) => { d.open = true; }).catch(() => {}); }
  await sleep(700);
  const opened = await page.evaluate(() => { const t = (e) => (e?.textContent ?? "").replace(/\s+/g, " ").trim(); return { compassRows: [...document.querySelectorAll(".ending-compass-list li")].map((li) => t(li)), reasons: [...document.querySelectorAll('[data-audit-part="ending-reasons"] li')].map((li) => t(li)), closing: [...document.querySelectorAll('[data-testid="part1-ending-coda"]')].map((e) => t(e).slice(0, 400)) }; });
  await page.screenshot({ path: `${outPrefix}_${v.tag}_${w}_full.png`, fullPage: true });
  const rec = { tag: v.tag, expect: v.expect, w, h, ...info, opened, errs };
  out.push(rec); console.log(JSON.stringify({ tag: v.tag, expect: v.expect, heading: info.heading, basisKind: info.basisKind, basis: info.basis, summary: info.summary }));
  await ctx.close();
}
fs.writeFileSync(`${outPrefix}_${w}.json`, JSON.stringify(out, null, 1)); await browser.close();
