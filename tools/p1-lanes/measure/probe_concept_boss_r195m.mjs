// r195m 행 31(교전·보스 한 줄 컨셉) + 행 38(보스 전용 카드): DEV 훅으로 CH01~05 의 모든 전투 이벤트를 하나씩 마운트해 화면 텍스트를 덤프.
// Usage: node probe_concept_boss_r195m.mjs <dev url> <outJson> [width=375] [height=812]
// 소스는 읽기만 한다. 경로: setChapter -> setNode -> setEvent -> startBattle(table,{sourceEventId}) -> setScreen("BATTLE") (eventRunner.triggerEvent 와 같은 순서).
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";

const [url, outFile, wArg = "375", hArg = "812"] = process.argv.slice(2);
const W = Number(wArg), H = Number(hArg);
const ROOT = "G:/Donggri_DevDrive/repos/DonggrolGameBook";
const battles = [];
for (let c = 1; c <= 5; c += 1) {
  const ch = JSON.parse(fs.readFileSync(`${ROOT}/private/content/data/chapters/ch0${c}.json`, "utf8"));
  for (const ev of ch.events) if (ev.combat?.encounter_table_id) battles.push({ chapterId: `CH0${c}`, eventId: ev.event_id, nodeId: ev.node_id, table: ev.combat.encounter_table_id, choices: (ev.choices ?? []).length });
}

const DUMP = () => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const tx = (el) => (el?.innerText || "").replace(/\s+/g, " ").trim();
  const q = (sel) => [...document.querySelectorAll(sel)].filter(vis);
  const bossCard = q('[data-part1-boss-card="true"]')[0];
  return {
    screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? null,
    kind: document.querySelector(".encounter-screen")?.getAttribute("data-encounter-kind") ?? null,
    eyebrow: tx(q(".encounter-header .eyebrow")[0]),
    h1: tx(q(".encounter-header h1")[0]),
    ambush: tx(q("[data-part1-ambush-intro]")[0]) || null,
    hint: tx(q(".encounter-hint")[0]) || null,
    bossRule: tx(q("[data-part1-boss-rule]")[0]) || null,
    chip: tx(q(".encounter-alert")[0]) || null,
    bossCard: bossCard ? tx(bossCard) : null,
    bossCardAria: bossCard ? bossCard.getAttribute("aria-label") : null,
    tags: q(".encounter-tags .status-chip").map(tx),
    cards: q(".encounter-action-card").map((b) => ({ text: tx(b).slice(0, 160), weak: /보스 약점/.test(tx(b)), recovery: b.classList.contains("bp-recovery-card") })),
    log: q(".encounter-log p, .battle-log p").map(tx).slice(-3),
  };
};

const browser = await chromium.launch({ headless: true });
const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => window.__part1Store, null, { timeout: 45000 });

const out = [];
for (const b of battles) {
  await page.evaluate(({ b }) => {
    const s = window.__part1Store.getState();
    s.endBattle?.();
    s.setScreen("CHAPTER_MAP");
    s.setChapter(b.chapterId); s.setNode(b.nodeId); s.setEvent(b.eventId);
    window.__part1Store.getState().startBattle(b.table, { sourceEventId: b.eventId });
    window.__part1Store.getState().setScreen("BATTLE");
  }, { b });
  await page.waitForSelector(".encounter-screen", { timeout: 15000 });
  await page.waitForTimeout(500);
  const row = { ...b, w: W };
  row.first = await page.evaluate(DUMP); // 보스는 소개 카드가 떠 있는 상태
  if (row.first.bossCard) {
    await page.click('[data-part1-boss-card="true"]');
    await page.waitForTimeout(300);
    row.afterCard = await page.evaluate(DUMP);
    // 보스 전용 카드는 「먼저 살핀」 뒤에만 열린다. 관찰 카드(◎, tags observe)를 최대 8번 눌러 「동선 확인」 칩이 뜰 때까지 진행.
    row.observeClicks = 0;
    for (let i = 0; i < 8; i += 1) {
      const d = await page.evaluate(DUMP);
      if (d.tags.includes("동선 확인") || d.screen !== "BATTLE") break;
      const idx = await page.evaluate(() => {
        const cards = [...document.querySelectorAll(".encounter-action-card:not(.bp-recovery-card)")].filter((e) => !e.disabled);
        const i = cards.findIndex((e) => /움직임의 주기를 읽는다|소리 방향을 다시 듣는다|숨을 멈추고 벽에 붙는다|잡음이 커질 때까지 멈춘다/.test(e.innerText));
        if (i < 0) return -1;
        cards[i].click();
        return i;
      });
      if (idx < 0) break;
      row.observeClicks += 1;
      await page.waitForTimeout(1700);
    }
    row.observed = await page.evaluate(DUMP);
    row.observedCardsBoard = [];
    // 관찰 후 카드 판이 다시 뽑힐 때마다(아무 비전투 카드도 누르지 않고) 현재 판을 한 번 더 기록
    row.observedCardsBoard.push(row.observed.cards.map((c) => c.text));
  } else {
    row.noBossCard = true;
  }
  out.push(row);
}
await page.screenshot({ path: outFile.replace(/\.json$/, `_${W}.png`) });
await browser.close();
fs.writeFileSync(outFile, JSON.stringify({ url, w: W, h: H, errors, battles: out }, null, 1));
for (const r of out) {
  const f = r.first;
  console.log(`${r.eventId.padEnd(28)} ${r.table.padEnd(26)} kind=${f.kind} h1=${f.h1} | chip=${f.chip} | hint=${(f.hint ?? "").slice(0, 40)} | rule=${f.bossRule ?? r.afterCard?.bossRule ?? ""} | weakCards=${r.observed ? r.observed.cards.filter((c) => c.weak).length : "-"} observeClicks=${r.observeClicks ?? "-"}`);
}
console.log("errors", errors.length);
