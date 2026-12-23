// r282: opens records on fixed screens and checks (1) every visible button is found by getByRole("button") with a name, (2) no sentence of 12 letters or more stands twice in the accessibility tree,
// (3) no overflow, no control under 44px, (4) no word drawn by CSS content alone. Usage: node names_r285.mjs <url> <outDir> [sizes=390] [fonts=normal] [only=<regex>] [fold=open]
import fs from "node:fs";
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
const [url, out, ...rest] = process.argv.slice(2);
const opt = Object.fromEntries(rest.map((entry) => entry.split("=")));
fs.mkdirSync(out, { recursive: true });
const TRAIL = "F:/temp/p1-r275/impl/run_last390/trail";
const files = fs.readdirSync(TRAIL).filter((name) => name.endsWith(".save.json"));
const load = (index) => JSON.parse(fs.readFileSync(`${TRAIL}/${files.find((name) => Number(name.slice(0, 4)) === index)}`, "utf8"));
const NOWHERE = { pendingTravel: null, currentEventId: null, lastChoiceReceipt: null, interruptedFightEventId: null, interruptedFightProgress: null };
const at = (index, patch = {}) => { const save = load(index); Object.assign(save.state, patch, patch.stats ? { stats: { ...load(index).state.stats, ...patch.stats } } : {}); return save; };
const resultOf = (n, next, own, patch = {}) => at(next, { ...NOWHERE, currentChapterId: `CH0${n}`, currentScreenId: "RESULT", currentNodeId: null, chapterCheckpoint: load(own).state.chapterCheckpoint, ...patch });
const STATES = {
  EVENT_CH01: () => at(5), MAP_CH01: () => at(13), MAP_CH03: () => at(92), MAP_CH05: () => at(172), MAPLATE_CH05: () => at(180), EVENT_CH03: () => at(90), LOBBY_CH05: () => at(173), BATTLE_CH01: () => at(10),
  SAFE_CH03: () => at(92, { ...NOWHERE, currentNodeId: "JS-02", currentScreenId: "SAFEHOUSE", stats: { injury: 60, stamina: 30 } }),
  RESULT_CH01: () => resultOf(1, 50, 5),
  RESULT_MISSED: () => { const save = resultOf(3, 127, 90); save.state.flags = Object.fromEntries(Object.entries(save.state.flags).filter(([key]) => !/^ch03_/u.test(key))); save.state.inventory = []; return save; },
  ENDING_CLOSEST: () => at(211, { stats: { "route.truth": "silence", "route.control": "bypass", "route.underworld": "service" } }), ENDING_MET: () => at(211),
};
const browser = await chromium.launch();
let bad = 0, buttons = 0;
for (const size of (opt.sizes ?? "390").split(",").map(Number)) for (const font of (opt.fonts ?? "normal").split(",")) for (const [name, make] of Object.entries(STATES)) {
  if (opt.only && !new RegExp(opt.only, "u").test(name)) continue;
  const ctx = await browser.newContext({ viewport: { width: size, height: size >= 1000 ? 900 : 844 }, reducedMotion: "reduce" });
  const page = await ctx.newPage(); const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 160)); }); page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  await page.addInitScript(({ raw, font }) => {
    localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 0, sfx: 0, voice: 0 })); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "fast", fontScale: font, browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false }));
    if (!sessionStorage.getItem("__n")) { sessionStorage.setItem("__n", "1"); localStorage.setItem("donggri-part1-survival-save-v1", raw); }
  }, { raw: JSON.stringify(make()), font });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "작전 계속" }).click({ timeout: /^(RESULT|ENDING)/u.test(name) ? 4000 : 60000 }).catch(() => undefined);
  await page.waitForTimeout(3500);
  if (/EVENT|LOBBY/u.test(name)) { await page.locator(".event-reveal-skip").first().click({ timeout: 1500 }).catch(() => undefined); await page.waitForTimeout(900); }
  if (name.startsWith("ENDING") || name.startsWith("RESULT")) { await page.waitForTimeout(2500); if (opt.fold === "open") await page.evaluate(() => document.querySelectorAll("details").forEach((e) => { e.open = true; })); }
  const early = opt.typing ? null : null;
  await page.getByRole("button").evaluateAll((all) => all.forEach((e) => e.setAttribute("data-role-found", "1")));
  await page.getByRole("button", { name: /\S/u }).evaluateAll((all) => all.forEach((e) => e.setAttribute("data-role-named", "1")));
  const row = await page.evaluate(() => {
    const visible = (e) => { if (!e.checkVisibility()) return false; const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; for (let p = e; p; p = p.parentElement) { const s = getComputedStyle(p); if (s.display === "none" || s.visibility === "hidden") return false; } return !e.closest('[aria-hidden="true"]'); };
    const all = [...document.querySelectorAll("button, summary, [role=button]")].filter(visible);
    const small = [...document.querySelectorAll("button, summary, [role=button], a[href], select")].filter(visible).filter((e) => { const r = e.getBoundingClientRect(); return r.width < 43.5 || r.height < 43.5; }).map((e) => `${(e.innerText || e.className).slice(0, 24)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`);
    const drawn = [];
    for (const e of document.querySelectorAll("body *")) { if (!e.getClientRects().length) continue; for (const side of ["::before", "::after"]) { const c = getComputedStyle(e, side).content; if (/[가-힣]{2,}/u.test(c) && !/ \/ ""$/u.test(c)) drawn.push(`${String(e.className).slice(0, 50)}${side} ${c.slice(0, 40)}`); } }
    return { screen: document.querySelector(".part1-app")?.dataset.screenId, total: all.length, lost: all.filter((e) => !e.hasAttribute("data-role-named")).map((e) => `${e.tagName}.${String(e.className).slice(0, 40)} "${(e.innerText || "").slice(0, 30)}"`), small, drawn: [...new Set(drawn)], over: document.scrollingElement.scrollWidth - innerWidth };
  });
  const cdp = await ctx.newCDPSession(page);
  const { nodes } = await cdp.send("Accessibility.getFullAXTree");
  const byId = new Map(nodes.map((n) => [n.nodeId, n])); const count = new Map();
  for (const n of nodes) { if (n.ignored || n.role?.value !== "StaticText") continue; const text = String(n.name?.value ?? "").trim(); if (text.length < 12) continue; const parent = byId.get(n.parentId); count.set(text, [...(count.get(text) ?? []), parent?.role?.value ?? "?"]); }
  const twice = [...count].filter(([, places]) => places.length > 1).map(([text, places]) => `${text.slice(0, 50)} (${places.join(",")})`);
  await page.screenshot({ path: `${out}/${name}_${size}_${font}.png`, fullPage: name.startsWith("RESULT") || name.startsWith("ENDING") || name.startsWith("SAFE") });
  buttons += row.total; bad += row.lost.length + row.drawn.length + errors.length + (row.over > 0 ? 1 : 0);
  console.log(`${name} ${size} ${font} ${row.screen} 단추 ${row.total} · 이름 없음 ${row.lost.length} · 두 번 읽힘 ${twice.length} · 44px 미만 ${row.small.length} · CSS 글자 ${row.drawn.length} · 넘침 ${row.over} · 오류 ${errors.length}`);
  for (const line of [...row.lost.map((x) => `  이름없음 ${x}`), ...twice.map((x) => `  두번 ${x}`), ...row.small.map((x) => `  작음 ${x}`), ...row.drawn.map((x) => `  CSS ${x}`), ...errors.map((x) => `  오류 ${x}`)]) console.log(line);
  await ctx.close();
}
console.log(`합계 단추 ${buttons} · 문제 ${bad}`);
await browser.close();
