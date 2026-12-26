// r290: opens every fight saved in a trail folder and reads the folded cards: what the face says, how many numbers it carries, whether it runs out of the window, whether the marks stay on one or two cards.
// Usage: node battle_face_r290.mjs <url> <trail folder> <out.json> [w=390] [h=844] [large=1] [shots=<folder>] [injury=NN]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, trail, out, ...rest] = process.argv.slice(2);
const opt = Object.fromEntries(rest.map((entry) => entry.split("="))); const W = Number(opt.w ?? 390), H = Number(opt.h ?? 844);
if (opt.shots) fs.mkdirSync(opt.shots, { recursive: true });
const files = fs.readdirSync(trail).filter((f) => /_BATTLE_.*\.save\.json$/.test(f)).sort();
const browser = await chromium.launch({ args: ["--mute-audio"] }); const rows = [];
async function one(file) {
  const save = JSON.parse(fs.readFileSync(path.join(trail, file), "utf8")); if (opt.injury) save.state.stats.injury = Number(opt.injury);
  const handFile = path.join(trail, file.replace(".save.json", ".hand.json")); const hand = fs.existsSync(handFile) ? fs.readFileSync(handFile, "utf8") : null;
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, reducedMotion: "reduce" }); const page = await ctx.newPage(); const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  await page.addInitScript(({ raw, hand, large }) => { if (sessionStorage.getItem("__c")) return; sessionStorage.setItem("__c", "1"); localStorage.setItem("donggri-part1-survival-save-v1", raw); if (hand) localStorage.setItem("donggri-part1-battle-hand-v1", hand);
    localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 0, sfx: 0, voice: 0 })); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "instant", fontScale: large ? "large" : "normal", browserTts: false, screenShake: false, highContrast: false, autoAdvance: false, narrationVoice: true })); }, { raw: JSON.stringify(save), hand, large: opt.large === "1" });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  const go = page.getByRole("button", { name: /작전 계속/ }); await go.first().click({ timeout: 60000 });
  let ok = true; try { await page.waitForSelector(".bp-card", { timeout: 15000 }); } catch { ok = false; }
  if (ok) {
    const intro = page.locator("[data-part1-boss-card]"); if (await intro.count()) await intro.first().click().catch(() => undefined);
    await page.waitForTimeout(900);
    const data = await page.evaluate(() => ({ overX: document.documentElement.scrollWidth - innerWidth, line: document.querySelector(".encounter-threat-line")?.innerText.replace(/\s+/g, " "), cards: [...document.querySelectorAll(".bp-card")].map((card) => {
      const copy = card.cloneNode(true); copy.querySelectorAll(".sr-only, .bp-card-num, .bp-card-flavor, .encounter-action-chip-row, [hidden]").forEach((e) => e.remove()); const text = (copy.querySelector(".bp-card-title")?.textContent ?? "") + " | " + [...copy.querySelectorAll(".bp-line, .encounter-locked-need")].map((e) => e.textContent).join(" | ");
      const r = card.getBoundingClientRect(); return { text, numbers: (text.match(/\d+/g) ?? []).length, h: Math.round(r.height), over: Math.max(0, Math.round(r.right - innerWidth), ...[...card.querySelectorAll(".bp-card-title > *, .bp-line, .bp-line *")].filter((e) => e.getClientRects().length && !e.classList.contains("sr-only")).map((e) => Math.round(e.getBoundingClientRect().right - r.right))),
        tagOver: (() => { const tag = card.querySelector(".bp-card-move")?.getBoundingClientRect(); if (!tag) return 0; return [...card.querySelectorAll(".bp-line *, .bp-card-name")].filter((e) => [...e.getClientRects()].some((b) => b.width > 0 && Math.min(b.right, tag.right) - Math.max(b.left, tag.left) > 2 && Math.min(b.bottom, tag.bottom) - Math.max(b.top, tag.top) > 2)).length; })(), marked: Boolean(card.querySelector(".bp-card-move")), exposed: Boolean(card.querySelector("[data-bp-exposed]")) }; }) }));
    rows.push({ file, ...data, errors });
    if (opt.shots) await page.screenshot({ path: path.join(opt.shots, `${file.slice(0, 16)}_${W}${opt.large === "1" ? "L" : ""}.png`), fullPage: true });
  } else rows.push({ file, cards: [], errors, none: true });
  await ctx.close();
}
const queue = [...files]; await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await one(queue.shift()); })); await browser.close();
rows.sort((a, b) => a.file.localeCompare(b.file)); fs.writeFileSync(out, JSON.stringify(rows, null, 1));
const cards = rows.flatMap((r) => r.cards), plain = cards.filter((c) => !c.exposed);
console.log(`${W}x${H}${opt.large === "1" ? " 큰 글자" : ""} 교전 ${rows.filter((r) => !r.none).length}/${rows.length} 카드 ${cards.length} · 숫자 최대 ${Math.max(0, ...plain.map((c) => c.numbers))} (노출 80%↑ 카드 ${Math.max(0, ...cards.filter((c) => c.exposed).map((c) => c.numbers))}) · 창 밖 ${rows.filter((r) => r.overX > 0).length} · 카드 넘침 ${cards.filter((c) => c.over > 0).length} · 표시가 글을 덮은 카드 ${cards.filter((c) => c.tagOver).length} · 가장 높은 카드 ${Math.max(0, ...cards.map((c) => c.h))}px · 표시 3장↑ ${rows.filter((r) => r.cards.filter((c) => c.marked).length > 2).length} · 오류 ${rows.reduce((n, r) => n + r.errors.length, 0)}`);
