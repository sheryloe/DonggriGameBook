// r295: records of earlier releases, broken records, refused storage and two tabs, on a build or a dev server.
// old: for every release and chapter one record in an event or on the map and one inside a fight, plus each chapter's settlement and the ending. The record must open where it stopped with the same numbers, play must go on, and a settlement must lead into the next chapter.
// Usage: node saves_r295.mjs <url> <outDir> [old,broken,refused,tabs] [release filter]
import fs from "node:fs";
import { chromium } from "playwright";
import { HAND_KEY, MUTE, newGame, readSave, resume, SAVE_KEY, screenOf, seed, SETTINGS, stateOf, stepOnce, wait } from "./walk_r295.mjs";
const [url, out, parts = "old,broken,refused,tabs", filter] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ["--mute-audio"] }), report = {};
const EXTRA = { ...SETTINGS, ...MUTE };
const open = async (entries, init) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); if (init) await ctx.addInitScript(init); await seed(ctx, { ...EXTRA, ...entries });
  const page = await ctx.newPage(), errors = []; page.on("pageerror", (e) => errors.push(`page ${e.message.slice(0, 160)}`)); page.on("console", (m) => { if (m.type() === "error") errors.push(`console ${m.text().slice(0, 160)}`); });
  await page.goto(url, { waitUntil: "domcontentloaded" }); return { ctx, page, errors };
};
const says = (page) => page.evaluate(() => [...document.querySelectorAll("[role=status],[role=alert],[data-part1-save-recovery],[data-part1-resource-kind]")].filter((e) => e.checkVisibility()).map((e) => e.innerText.replace(/\s+/g, " ").trim()).filter((t) => /저장|기록|창/.test(t)).slice(0, 4)).catch(() => []);
const pick = (s) => ({ chapter: s?.currentChapterId, event: s?.currentEventId, node: s?.currentNodeId, done: s?.completedEvents?.length, hours: s?.elapsedHours, items: (s?.inventory ?? []).reduce((a, i) => a + Number(i.quantity ?? 1), 0), injury: s?.stats?.injury, infection: s?.stats?.infection, noise: s?.stats?.noise });

if (parts.includes("old")) {
  report.old = [];
  const trails = { r253: null, r255: "F:/temp/p1-r255/fix/campaign-375/trail/", r270: "F:/temp/eval-pair-r290/r270tmp/plain/trail/", r280: "F:/temp/p1-r280/impl/play/final390/trail/", r285: "F:/temp/eval-pair-r285/r285tmp/plain/trail/", r290: "F:/temp/eval-pair-r290/r290tmp/plain/trail/" };
  const jobs = [];
  for (const [rel, dir] of Object.entries(trails)) {
    if (!dir) { for (let n = 1; n <= 5; n += 1) jobs.push({ rel, name: `save_CH0${n}`, file: `F:/temp/eval-r253-sonnet/a/out/run1/save_CH0${n}.json` }); continue; }
    if (!fs.existsSync(dir)) { console.log("no folder", dir); continue; }
    const names = fs.readdirSync(dir).filter((n) => n.endsWith(".save.json")).sort();
    for (let n = 1; n <= 5; n += 1) { const of = (kind) => names.filter((x) => x.includes(`_${kind}_CH0${n}`)); for (const [kind, at] of [["EVENT", .5], ["CHAPTER_MAP", .5], ["BATTLE", .8], ["RESULT", 0]]) { const l = of(kind); if (l.length) jobs.push({ rel, name: l[Math.floor((l.length - 1) * at)].replace(".save.json", ""), file: dir + l[Math.floor((l.length - 1) * at)] }); } }
  }
  for (const file of fs.readdirSync(new URL("./fixtures_r234/", import.meta.url)).filter((n) => /save_(v[0-8](_early)?|noversion|v1_\w+)\.json/.test(n))) jobs.push({ rel: "r234", name: file.replace(".json", ""), file: new URL(`./fixtures_r234/${file}`, import.meta.url).pathname.slice(1) });
  for (const job of jobs.filter((j) => !filter || new RegExp(filter).test(j.rel))) {
    const { ctx, page, errors } = await open(readSave(job.file)); const was = pick(JSON.parse(fs.readFileSync(job.file, "utf8")).state), row = { rel: job.rel, name: job.name };
    try {
      row.opened = await resume(page, 20000); await wait(1200); row.said = await says(page); const now = pick(await stateOf(page));
      row.changed = Object.keys(was).filter((k) => JSON.stringify(was[k] ?? null) !== JSON.stringify(now[k] ?? null)).map((k) => `${k} ${was[k]}→${now[k]}`); row.trail = [];
      const result = /RESULT/.test(job.name), limit = result ? 24 : 6;
      for (let k = 0; k < limit * 2 && row.trail.length < limit; k += 1) { const s = await stepOnce(page); if (s.did) row.trail.push(`${s.screen}`); await wait(s.did ? 700 : 900); if (result && k > 4) { const c = (await stateOf(page))?.currentChapterId; if (c !== was.chapter || job.name.endsWith("CH05")) break; } }
      const end = pick(await stateOf(page)); row.end = `${end.chapter} ${await screenOf(page)}`; row.moved = end.done > was.done || end.hours > was.hours || end.chapter !== was.chapter || end.event !== was.event || row.trail.length >= 4 || /CH05/.test(job.name);
      row.ok = Boolean(row.opened) && row.moved && !errors.length && !row.changed.some((c) => /^(chapter|done|items)/.test(c)) && (!result || job.name.endsWith("CH05") || end.chapter !== was.chapter || row.opened !== "RESULT");
    } catch (e) { row.ok = false; row.why = e.message.slice(0, 160); }
    row.errors = errors; if (!row.ok) await page.screenshot({ path: `${out}/old_${job.rel}_${job.name}.png` }); report.old.push(row);
    console.log(row.ok ? "ok  " : "FAIL", row.rel, row.name, row.opened, "|", (row.changed ?? []).join(", ") || "same", "|", (row.trail ?? []).join(">"), "→", row.end, (row.said ?? []).join(" / "), errors.slice(0, 2).join(" "), row.why ?? ""); await ctx.close();
  }
  console.log(`old records ${report.old.filter((r) => r.ok).length}/${report.old.length}`);
}
const GOOD = fs.readFileSync("F:/temp/eval-pair-r290/r290tmp/plain/trail/0086_CHAPTER_MAP_CH02.save.json", "utf8");
if (parts.includes("broken")) {
  report.broken = []; const edit = (fn) => { const o = JSON.parse(GOOD); fn(o); return JSON.stringify(o); };
  const cases = {
    cut_text: GOOD.slice(0, 5000), empty_text: "", empty_state: '{"state":{},"version":8}', null_state: '{"state":null,"version":8}', unknown_chapter: edit((o) => { o.state.currentChapterId = "CH99"; }), unknown_event: edit((o) => { o.state.currentEventId = "EV_NONE"; o.state.currentScreenId = "EVENT"; }), unknown_node: edit((o) => { o.state.currentNodeId = "ZZ-99"; }),
    stat_text: edit((o) => { o.state.stats.injury = "abc"; }), stat_null: edit((o) => { o.state.stats.stamina = null; o.state.stats.noise = null; }), stat_huge: edit((o) => { o.state.stats.injury = 1e9; }), day_text: edit((o) => { o.state.day = "x"; }), future: edit((o) => { o.version = 99; }), items_broken: edit((o) => { o.state.inventory = [null, { item_id: 5 }, "x"]; }),
  };
  for (const [name, raw] of Object.entries(cases)) for (const backup of [false, true]) {
    const { ctx, page, errors } = await open({ [SAVE_KEY]: raw, ...(backup ? { [`${SAVE_KEY}:last-valid`]: GOOD } : {}) }); await wait(3000); const row = { name, backup, said: await says(page), title: await page.evaluate(() => (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 120)) };
    await page.screenshot({ path: `${out}/broken_${name}${backup ? "_b" : ""}.png` });
    const button = page.getByRole("button", { name: /작전 계속/ }).first(); row.gate = await button.isVisible().catch(() => false);
    try { if (row.gate) { row.opened = await resume(page, 8000); await wait(1500); row.said2 = await says(page); } else { row.opened = (await newGame(page, 8000)) ? "BRIEFING(new)" : await screenOf(page); } } catch (e) { row.why = e.message.slice(0, 100); }
    row.trail = []; for (let k = 0; k < 6 && row.trail.length < 3; k += 1) { const s = await stepOnce(page); if (s.did) row.trail.push(s.screen); await wait(900); }
    row.nan = await page.evaluate(() => /NaN|undefined|null%/.test(document.body.innerText)); row.chars = await page.evaluate(() => document.body.innerText.replace(/\s/g, "").length);
    // The old text must still be somewhere: in place, or in a slot of its own. An empty text has nothing to keep.
    row.kept = raw === "" || await page.evaluate((raw) => Object.keys(localStorage).some((k) => localStorage.getItem(k) === raw), raw); row.slots = await page.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(k)).map((x) => x.slice(k.length) || "(main)"), SAVE_KEY);
    row.errors = errors; row.ok = !row.why && row.chars > 40 && !row.nan && !errors.length; report.broken.push(row); console.log(row.ok ? "ok  " : "FAIL", name, backup ? "+backup" : "", JSON.stringify({ said: row.said, gate: row.gate, opened: row.opened, said2: row.said2, trail: row.trail, kept: row.kept, slots: row.slots, nan: row.nan, errors, why: row.why })); await ctx.close();
  }
}
if (parts.includes("refused")) {
  report.refused = [];
  const quota = () => { const real = Storage.prototype.setItem; window.__quota = false; Storage.prototype.setItem = function (k, v) { if (window.__quota && this === window.localStorage) throw new DOMException("full", "QuotaExceededError"); return real.call(this, k, v); }; };
  const denied = () => { Object.defineProperty(window, "localStorage", { configurable: true, get() { throw new DOMException("denied", "SecurityError"); } }); };
  const zero = () => { Storage.prototype.setItem = function () { throw new DOMException("private", "QuotaExceededError"); }; };
  for (const [name, init] of [["quota", quota], ["denied", denied], ["zero_quota", zero]]) {
    const { ctx, page, errors } = await open(name === "quota" ? { [SAVE_KEY]: GOOD } : {}, init); const row = { name };
    try {
      if (name === "quota") { row.opened = await resume(page); await wait(1500); row.before = await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY); await page.evaluate(() => { window.__quota = true; }); } else { await wait(2500); row.atTitle = await says(page); row.opened = (await newGame(page)) ? "BRIEFING" : await screenOf(page); }
      row.trail = []; row.said = new Set(await says(page)); for (let k = 0; k < 14 && row.trail.length < 7; k += 1) { const s = await stepOnce(page); if (s.did) row.trail.push(s.screen); await wait(900); (await says(page)).forEach((t) => row.said.add(t)); } row.said = [...row.said];
      await page.screenshot({ path: `${out}/refused_${name}.png` });
      if (name === "quota") { row.kept = (await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY)) === row.before; await page.evaluate(() => { window.__quota = false; }); const again = page.getByRole("button", { name: /다시 시도|다시 저장/ }).first(); row.retry = await again.isVisible().catch(() => false); if (row.retry) await again.click(); else await stepOnce(page); await wait(1500); row.savedAfter = (await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY)) !== row.before; }
    } catch (e) { row.why = e.message.slice(0, 160); }
    delete row.before; row.errors = errors; report.refused.push(row); console.log("refused", JSON.stringify(row)); await ctx.close();
  }
}
if (parts.includes("tabs")) {
  report.tabs = [];
  for (const file of ["0086_CHAPTER_MAP_CH02", "0092_BATTLE_CH02", "0099_RESULT_CH02"]) {
    const { ctx, page: A, errors } = await open(readSave(`F:/temp/eval-pair-r290/r290tmp/plain/trail/${file}.save.json`)); await resume(A); await wait(1000); const B = await ctx.newPage(); B.on("pageerror", (e) => errors.push(`B ${e.message.slice(0, 120)}`)); await B.goto(url); await resume(B); await wait(1500);
    const row = { file, log: [] }; const raw = (p) => p.evaluate((k) => localStorage.getItem(k), SAVE_KEY);
    for (let turn = 0; turn < 3; turn += 1) for (const [who, p] of [["A", A], ["B", B]]) {
      const before = await raw(p); await p.bringToFront(); for (let k = 0; k < 4; k += 1) { const s = await stepOnce(p); if (s.did) break; await wait(700); } await wait(1300); const after = await raw(p);
      row.log.push({ who, wrote: before !== after, screen: await screenOf(p), saidHere: (await says(p)).slice(0, 2), saidOther: (await says(who === "A" ? B : A)).slice(0, 2), done: pick(JSON.parse(after).state).done, hours: pick(JSON.parse(after).state).hours });
    }
    await B.screenshot({ path: `${out}/tabs_${file}_B.png` }); await A.screenshot({ path: `${out}/tabs_${file}_A.png` });
    // Progress in the shared record must never go back.
    row.back = row.log.some((x, i) => i && (x.done < row.log[i - 1].done || x.hours < row.log[i - 1].hours)); const writers = [...new Set(row.log.filter((x) => x.wrote).map((x) => x.who))]; row.writers = writers; row.errors = errors; report.tabs.push(row); console.log("tabs", JSON.stringify(row)); await ctx.close();
  }
}
fs.writeFileSync(`${out}/saves_${parts.replaceAll(",", "_")}.json`, JSON.stringify(report, null, 1)); await browser.close();
