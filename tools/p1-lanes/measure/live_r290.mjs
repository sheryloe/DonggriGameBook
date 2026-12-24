// r290: plays the changed behaviours on the live page: the settlement waits for a press (hand played and automatic), the reward strip stands on the one screen after a fight, the settings dialog with the keyboard, the map's next action is read once, the goods chips and result words of chapter 1.
// Usage: node live_r290.mjs <url> <trail folder> <outdir>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, trail, dir] = process.argv.slice(2); fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ["--mute-audio"] });
const files = fs.readdirSync(trail).filter((f) => f.endsWith(".save.json")).sort();
const read = (file) => JSON.parse(fs.readFileSync(path.join(trail, file), "utf8"));
let failed = 0; const say = (name, ok, more) => { if (!ok) failed += 1; console.log(`${ok ? "맞음" : "틀림"} ${name}: ${more}`); };
async function open(save, hand, w = 390, h = 844, extra = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" }); const page = await ctx.newPage(); page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message.slice(0, 160)));
  await page.addInitScript(({ raw, hand, extra }) => {
    if (sessionStorage.getItem("__c")) return; sessionStorage.setItem("__c", "1"); localStorage.setItem("donggri-part1-survival-save-v1", raw); if (hand) localStorage.setItem("donggri-part1-battle-hand-v1", hand);
    localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 0, sfx: 0, voice: 0 }));
    localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "instant", fontScale: "normal", browserTts: false, screenShake: false, highContrast: false, autoAdvance: false, narrationVoice: true, ...extra }));
  }, { raw: JSON.stringify(save), hand, extra });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /작전 계속/ }).first().click({ timeout: 60000 }); await page.waitForTimeout(2500);
  return { ctx, page };
}
const screen = (page) => page.evaluate(() => `${document.querySelector(".part1-app")?.getAttribute("data-screen-id")}/${document.querySelector("main.event-screen")?.dataset.eventId ?? ""}`);
const strip = (page) => page.locator("[data-testid=part1-combat-reward-receipt]").count();
async function pressOn(page) { return page.evaluate(() => { const b = document.querySelector(".outcome-continue, [data-outcome-continue], .novel-choice-card:not(:disabled), .choice-card:not(:disabled), .single-path-continue, .outcome-progression button, [data-map-do-next]:not([aria-hidden]):not(:disabled)"); if (!b) return "none"; b.click(); return b.className.slice(0, 60); }); }

const only = process.argv[5];
for (const auto of only === "cards" ? [] : [false, true]) {
  for (const file of auto ? ["0083_BATTLE_CH02.save.json", "0145_BATTLE_CH04.save.json"] : ["0011_BATTLE_CH01.save.json", "0174_BATTLE_CH05.save.json", "0059_BATTLE_CH01.save.json"]) {
    const handFile = path.join(trail, file.replace(".save.json", ".hand.json"));
    const { ctx, page } = await open(read(file), fs.existsSync(handFile) ? fs.readFileSync(handFile, "utf8") : null, 390, 844, { autoAdvance: true });
    if (await page.locator("[data-part1-boss-card]").count()) await page.locator("[data-part1-boss-card]").first().click();
    if (auto) await page.locator("[data-part1-auto-run]:not(:disabled)").click();
    for (let i = 0; i < 60 && !(await page.locator("[data-part1-encounter-settlement]").count()); i += 1) {
      if (!auto || (await page.locator("[data-part1-auto-panel=stopped]").count())) await page.locator(".bp-card[data-affordable=true]").first().click({ timeout: 3000 }).catch(() => undefined);
      await page.waitForTimeout(900);
    }
    const kind = await page.locator("[data-part1-encounter-settlement]").first().getAttribute("data-part1-encounter-settlement").catch(() => null);
    const at = await screen(page); await page.waitForTimeout(11000); const still = await page.locator("[data-part1-encounter-settlement]").count();
    say(`정산이 누를 때까지 남는다 ${file.slice(0, 16)} ${auto ? "자동" : "손"}`, still === 1 && (await screen(page)) === at, `${kind} 11초 뒤 ${still} · ${(await page.locator("[data-part1-settlement-gain]").first().textContent().catch(() => ""))}`);
    const box = page.locator("[data-part1-encounter-settlement]").first(); const next = page.locator("[data-part1-settlement-next]"); if (await next.count()) await next.click(); else await box.click();
    await page.waitForTimeout(2500); const strips = [];
    for (let i = 0; i < 5; i += 1) { strips.push([await screen(page), await strip(page)]); if (i === 0) await page.screenshot({ path: `${dir}/after_fight_${file.slice(0, 4)}_${auto ? "auto" : "hand"}.png` }); await pressOn(page); await page.waitForTimeout(2200); if ((await screen(page)).startsWith("BATTLE")) break; }
    // a card pressed on the map only asks first, so the same place may show twice; the strip may stand only while the place is the first one
    const first = strips[0][0]; const later = strips.filter(([s]) => s !== first);
    say(`전투 보상 띠 ${file.slice(0, 16)} ${auto ? "자동" : "손"}`, later.length > 0 && later.every(([, n]) => n === 0) && (kind !== "escaped" || strips[0][1] <= 1), strips.map(([s, n]) => `${s.replace("EV_", "")}=${n}`).join(" → "));
    say("오류 없음", !page.errors.length, page.errors.join(" ")); await ctx.close();
  }
}

for (const [w, h] of [[390, 844], [1280, 800]]) {
  const { ctx, page } = await open(read(files.find((f) => /^0023_EVENT/.test(f)) ?? files.find((f) => /_EVENT_CH01/.test(f))), null, w, h);
  const toggle = page.locator("[data-part1-settings-toggle]").first(); const isOpen = () => page.locator("#part1-player-settings").isVisible();
  await toggle.focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(400); const opened = await isOpen();
  const seen = []; for (let i = 0; i < 24; i += 1) { await page.keyboard.press("Tab"); seen.push(await page.evaluate(() => { const e = document.activeElement; return !e || e === document.body ? "body" : e.closest("#part1-player-settings") ? "in" : e.closest("[data-part1-settings-toggle]") ? "toggle" : `out:${e.className}`; })); }
  await page.locator("#part1-player-settings input[type=checkbox]").first().focus(); const before = await page.locator("#part1-player-settings input[type=checkbox]").first().isChecked(); await page.keyboard.press("Space"); const after = await page.locator("#part1-player-settings input[type=checkbox]").first().isChecked();
  await page.keyboard.press("Escape"); await page.waitForTimeout(400); const escaped = !(await isOpen()); const back = await page.evaluate(() => Boolean(document.activeElement?.closest("[data-part1-settings-toggle]")));
  await toggle.click(); await page.waitForTimeout(400); const again = await isOpen(); await page.mouse.click(w / 2, h - 6); await page.waitForTimeout(400); const full = await page.evaluate(() => (document.querySelector("#part1-player-settings")?.getBoundingClientRect().height ?? 0) >= innerHeight); if (full && (await isOpen())) await page.keyboard.press("Escape"); await page.waitForTimeout(200); const outside = !(await isOpen());
  const inertLeft = await page.evaluate(() => document.querySelectorAll("[inert]").length);
  say(`설정 ${w}`, opened && !seen.some((s) => s.startsWith("out")) && before !== after && escaped && back && again && outside && inertLeft === 0, JSON.stringify({ full, opened, out: seen.filter((s) => s.startsWith("out")), toggled: before !== after, escaped, back, outside, inertLeft }));
  await ctx.close();
}

for (const [w, h] of [[390, 844], [1280, 800]]) {
  const { ctx, page } = await open(read(files.filter((f) => /CHAPTER_MAP_CH02/.test(f))[1]), null, w, h);
  const read1 = async () => (await page.locator("body").ariaSnapshot()).split("\n");
  const label = await page.evaluate(() => [...document.querySelectorAll("[data-map-do-next]")].map((e) => ({ text: e.innerText.replace(/\s+/g, " ").trim(), hidden: Boolean(e.closest("[aria-hidden=true]")), tab: e.tabIndex, shown: e.getClientRects().length > 0 })));
  const lines = await read1(); const live = label.filter((l) => l.shown && !l.hidden); const word = live[0]?.text.replace(/^.*?(→|·)/, "").trim().slice(0, 14) ?? "";
  say(`지도 할 일 단추 ${w}`, live.length === 1 && label.filter((l) => l.hidden).every((l) => l.tab === -1), JSON.stringify(label)); console.log("  낭독 트리에 나온 줄:", lines.filter((l) => word && l.includes(word)).length, `「${word}」`);
  await page.screenshot({ path: `${dir}/map_${w}.png` }); await ctx.close();
}

const chapter = JSON.parse(fs.readFileSync("private/content/data/chapters/ch01.json", "utf8")); const base = files.map(read).filter((s) => s.state.currentChapterId === "CH01" && s.state.currentScreenId === "EVENT").pop();
for (const [eventId, choiceId, want, never] of [
  ["EV_CH01_ARCHIVE_DECISION", "ch01_archive_open", /이상/, null],
  ["EV_CH01_CONCOURSE_SCAVENGE", "ch01_scavenge_open", null, null],
  ["EV_CH01_SIGNAL_CALIBRATION", "ch01_signal_precise", null, /단서 하나를 잃었다|좌표가 사라졌다/],
  ["EV_CH01_SECURITY_LOCKER", "ch01_locker_writer_open", null, /탄약과 필터/],
]) {
  const event = chapter.events.find((e) => e.event_id === eventId); if (!event) { console.log("없음", eventId); continue; }
  const s = structuredClone(base); Object.assign(s.state, { currentEventId: eventId, currentNodeId: event.node_id, currentScreenId: "EVENT", pendingDeadlineEvent: null, battleState: null, failureState: null, interruptedFightEventId: null, interruptedFightProgress: null }); for (const key of ["completedEvents", "eventHistory", "seenEvents"]) if (Array.isArray(s.state[key])) s.state[key] = s.state[key].filter((id) => id !== eventId && !/OUTCOME|DIRECTOR98/.test(id)); if (s.state.eventStates) delete s.state.eventStates; s.state.flags.ch01_route_writer = true; s.state.stats.mental = 80; s.state.flags.ch01_route_archive = choiceId === "ch01_locker_writer_open" ? false : s.state.flags.ch01_route_archive;
  const { ctx, page } = await open(s, null); if (!choiceId) { await ctx.close(); continue; }
  const launcher = page.locator(".ch01-decision-launcher"); if (await launcher.count()) { await launcher.first().click(); await page.waitForTimeout(800); }
  const card = page.locator(`[data-choice-id="${choiceId}"]`).first(); if (!(await card.count())) { say(eventId, false, `카드 없음 ${await screen(page)} ${await page.evaluate(() => [...document.querySelectorAll("main button")].map((b) => b.className.slice(0, 40) + ":" + b.innerText.slice(0, 20)).join(" | "))}`); await ctx.close(); continue; }
  const face = (await card.innerText()).replace(/\s+/g, " "); await card.click({ timeout: 5000 }).catch(() => undefined); await page.waitForTimeout(3500);
  if ((await screen(page)).endsWith(eventId)) { await card.click({ timeout: 5000 }).catch(() => undefined); await page.waitForTimeout(3500); }
  const result = await page.evaluate(() => document.querySelector("main")?.innerText.replace(/\s+/g, " ") ?? "");
  say(`${eventId} ${choiceId}`, (!want || want.test(face)) && (!never || !never.test(result)), `\n   카드: ${face.slice(0, 260)}\n   결과: ${result.slice(0, 520)}`);
  await page.screenshot({ path: `${dir}/${choiceId}.png`, fullPage: true }); await ctx.close();
}
await browser.close(); console.log(`틀린 것 ${failed}`); process.exit(failed ? 1 : 0);
