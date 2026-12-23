// r277: every ending screen a record can produce, read as the player reads it, with all folds open. Five endings x route.control x the CH05 relay (locked / bypassed / missed) x which conditions are met.
// Each sentence that states a fact is sorted into a claim; two claims that can not both be true on one screen, or a claim the record denies, are a contradiction.
// The rows that describe the OTHER endings (gallery, 「다른 결말까지」) are left out: they say what a different run would need.
// Usage: node ending_contradictions_r277.mjs <url> <out.json> [shots=<dir>]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, out, ...rest] = process.argv.slice(2);
const shots = Object.fromEntries(rest.map((entry) => entry.split("="))).shots ?? null;
if (shots) fs.mkdirSync(shots, { recursive: true });
const TRAIL = "F:/temp/p1-r275/impl/run_last390/trail";
const base = JSON.parse(fs.readFileSync(`${TRAIL}/${fs.readdirSync(TRAIL).find((name) => /^0211.*\.save\.json$/u.test(name))}`, "utf8"));

const O = { lock: "EV_CH05_ARC_RELAY_OUTCOME_CH05_RELAY_LOCK", bypass: "EV_CH05_ARC_RELAY_OUTCOME_CH05_RELAY_BYPASS", broadcast: "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_BROADCAST", record: "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_RECORD", limited: "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_LIMITED", araFirst: "EV_CH05_KIM_ARA_OUTCOME_CH05_ARA_FIRST", araWait: "EV_CH05_KIM_ARA_OUTCOME_CH05_ARA_WAIT", forge: "EV_CH04_SECURITY_BADGES_OUTCOME_CH04_BADGE_FORGE", original: "EV_CH04_SECURITY_BADGES_OUTCOME_CH04_BADGE_ORIGINAL", preserve: "EV_CH05_BOSS_LINES_OUTCOME_CH05_CORE_PRESERVE", breakCore: "EV_CH05_BOSS_LINES_OUTCOME_CH05_CORE_BREAK", archive: "EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_OPEN", archiveSkip: "EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_SKIP", trade: "EV_CH02_AGENCY_OUTCOME_CH02_MARKET_TRADE", rob: "EV_CH02_AGENCY_OUTCOME_CH02_MARKET_ROB" };
const GROUPED = new Set(Object.values(O));
const records = [];
for (const control of [null, "lock", "bypass"]) for (const relay of ["lock", "bypass", "missed"]) for (const data of ["broadcast", "record", "limited"]) for (const compassion of ["rescue", "pragmatic"])
  for (const underworld of ["forge", "clean", "service"]) for (const ara of [true, false]) for (const evidence of ["bundle", "hidden", "none"]) for (const strain of [3, 8]) records.push({ control, relay, data, compassion, underworld, ara, evidence, strain });

const patchOf = (r) => {
  const s = base.state;
  const events = s.completedEvents.filter((id) => !GROUPED.has(id) && id !== "EV_CH05_ARC_RELAY");
  events.push(O.archive, O.trade, r.underworld === "forge" ? O.forge : O.original, r.ara ? O.araFirst : O.araWait);
  if (r.relay !== "missed") events.push("EV_CH05_ARC_RELAY", O[r.relay]);
  events.push(O[r.data], r.evidence === "hidden" ? O.breakCore : O.preserve);
  const flags = { ...s.flags };
  for (const key of ["ch05_kim_ara_alive", "ch05_ara_rescued_first", "part1_hidden_evidence_ch05", "ch05_core_preserved", "ch05_data_record_only", "deadline_ch05_relay_missed", "ch05_relay_locked", "ch05_relay_bypass"]) delete flags[key];
  for (const n of [1, 2, 3, 4]) { delete flags[`part1_evidence_ch0${n}`]; if (r.evidence === "bundle") flags[`part1_evidence_ch0${n}`] = true; }
  if (r.ara) Object.assign(flags, { ch05_kim_ara_alive: true, ch05_ara_rescued_first: true });
  if (r.evidence === "hidden") flags.part1_hidden_evidence_ch05 = true; else flags.ch05_core_preserved = true;
  if (r.relay === "missed") flags.deadline_ch05_relay_missed = true; else flags[r.relay === "lock" ? "ch05_relay_locked" : "ch05_relay_bypass"] = true;
  const stats = { ...s.stats, "route.truth": r.data === "broadcast" ? "truth" : "silence", "route.compassion": r.compassion, "route.underworld": r.underworld, "route.strain": r.strain, "trust.npc_kim_ara": 2, "trust.npc_jung_noah": 1 };
  if (r.control) stats["route.control"] = r.control; else delete stats["route.control"];
  const terminal = { ...s.questTerminalStates };
  if (r.relay !== "missed") delete terminal.qt_ch05_relay;
  return { completedEvents: events, flags, stats, failedQuestIds: s.failedQuestIds.filter((id) => id !== "qt_ch05_relay").concat(r.relay === "missed" ? ["qt_ch05_relay"] : []), questTerminalStates: terminal, deadlineFlags: { ...s.deadlineFlags, qt_ch05_relay: r.relay === "missed" ? "expired" : "resolved" } };
};

// [claim, says it, does not count when]
const CLAIMS = [
  ["relayLocked", /회선을 잠갔|회선은 잠갔|회선을 잠가|회선을 잠그고|잠긴 회선|잠근 회선|회선을 잠근|회선은 잠긴|회선 열쇠|회선 잠금|잠긴 채|신호를 잠근|잠금을 풀 날짜|열쇠를 한 번 넘겨|열쇠가 어디 있는지|열쇠 옆에|잠금 밖의/u, /잠그거나|잠금이나|잠그지|잠근 기록이 없/u],
  ["relayBypassed", /우회 회선|회선 우회|회선을 우회했|회선은 우회했|우회로를 열/u, /우회한 기록|우회하지|우회를 선택했다는 기록/u],
  ["relayMissed", /중계 임무(?:를|는|도)[^.]*(?:끝내지|완수하지) 못|중계 임무 실패|회선을 잠그거나 우회한 기록(?:도|이) (?:남지 않|없)|기한이 지나 닫혔|중계 기록이? (?:비어|닫혀)|중계 기록의 빈칸|중계 기록은 (?:비어|끝내 채우지)|끝내지 못한 중계|완수하지 못한 중계|잠그지도, 우회하지도 못했/u, null],
  // The word of the route axis read as the act at the server hall.
  ["routeBypassWord", /우회 쪽|「우회」|‘우회’/u, null],
  ["truthOut", /진실은 이미 (?:바깥으로 나갔|공개됐|알려졌)|진실을 공개했|증언을 바깥으로 내보낸|증언은 (?:이미 )?바깥으로 나갔|전면 송출(?:해|했)|공개한 증언|공개한 신호|진실 경로 「공개」|이미 내보낸 기록/u, /않/u],
  ["truthKept", /진실은 (?:바깥에 알리지|끝내 밖으로 내보내지) 못|바깥에 알리지 못한|밖에 알리지 못한|송출 없이|송출하지 않|바깥으로는 침묵|아직 공개하지 않은 증언|비공개로 둔 기록|비공개 기록|진실 경로 「침묵」|제한 공개/u, /카드를 골라도|조건을 채우는/u],
  ["araAlive", /김아라(?:와 함께|도 데리고|는 구했|를 구했|는 생존|는 자신을 구한| 생존|는 지켜 낸)|이번에는 김아라가 살았/u, /김아라 생존을|못/u],
  ["araLost", /김아라(?:는|를|도)? ?(?:구하지 못했|끝내 돌아오지|잃)|김아라도 잃/u, null],
  ["evidenceHeld", /증거는 챙겼|증거는 가방에|기록을 끝까지 들고 나왔|기록을 들고 김아라|증거 묶음은 지켰|증거도 지켰|증거 확보|숨긴 증거를 꺼냈|꺼낸 숨은 증거/u, /카드를 골라도/u],
  ["evidenceLost", /증거(?:는|도) (?:다|끝까지) 챙기지 못|증거는 재 속에|증거도 재 속|구조도 증거도 재/u, null],
];
const OPPOSED = [["relayLocked", "relayBypassed"], ["relayLocked", "relayMissed"], ["relayBypassed", "relayMissed"], ["routeBypassWord", "relayLocked"], ["routeBypassWord", "relayMissed"], ["truthOut", "truthKept"], ["araAlive", "araLost"], ["evidenceHeld", "evidenceLost"]];
const DENIED = { relayLocked: (r) => r.relay !== "lock", relayBypassed: (r) => r.relay !== "bypass", relayMissed: (r) => r.relay !== "missed", truthOut: (r) => r.data !== "broadcast", truthKept: (r) => r.data === "broadcast", araAlive: (r) => !r.ara, araLost: (r) => r.ara, evidenceHeld: (r) => r.evidence === "none", evidenceLost: (r) => r.evidence !== "none" };

const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
const page = await ctx.newPage();
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
await page.addInitScript((raw) => {
  localStorage.setItem("donggri-part1-survival-save-v1", raw);
  localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 0, sfx: 0, voice: 0 }));
}, JSON.stringify(base));
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.waitForSelector('[data-screen-id="RESULT"]', { timeout: 60000 });
await page.waitForTimeout(1800);
await page.getByRole("button", { name: "최종 기록 보기", exact: true }).first().click();
await page.waitForTimeout(400);
await page.locator("[data-part1-final-record-view]").click();
await page.waitForTimeout(400);

const rows = [];
const groups = new Map();
for (const record of records) {
  const seen = await page.evaluate(async (patch) => {
    window.__part1Store.setState(patch);
    for (let i = 0; i < 3; i += 1) await new Promise((done) => requestAnimationFrame(done));
    document.querySelectorAll(".result-layout details").forEach((element) => { if (!element.open) element.open = true; });
    for (let i = 0; i < 2; i += 1) await new Promise((done) => requestAnimationFrame(done));
    const root = document.querySelector(".result-layout");
    const skip = '[data-part1-ending-gallery] li:not([data-ending-current]), [data-compass-mode="retrospective"], .ending-compass, [data-testid="part1-replay-discovery-archive"], .sr-only, button, [data-result-fold="quests"], [data-result-fold="relations"], [data-result-fold="evidence"]';
    const lines = [...root.querySelectorAll("h1,h2,h3,p,li,span,small,strong,em,summary")].filter((el) => !el.closest(skip) && ![...el.children].some((child) => /^(P|LI|SPAN|SMALL|STRONG|EM|B|H\d|UL|OL|DIV)$/u.test(child.tagName) && child.textContent.trim().length > 14)).map((el) => el.textContent.replace(/\s+/gu, " ").trim()).filter(Boolean);
    return { id: document.querySelector(".result-screen")?.getAttribute("data-ending-id"), lines: [...new Set(lines)], badge: document.querySelector("[data-part1-ending-badge]")?.textContent.trim() ?? null, title: document.querySelector("h1").textContent.trim(), receipt: Boolean(document.querySelector('[data-testid="part1-ending-state-receipt"]')), beats: document.querySelectorAll('[data-testid="part1-ending-coda"] p').length };
  }, patchOf(record));
  const claims = {};
  for (const line of seen.lines) for (const sentence of line.split(/(?<=[.!?])\s+/u)) for (const [name, says, unless] of CLAIMS) if (says.test(sentence) && !(unless && unless.test(sentence))) (claims[name] ??= []).push(sentence);
  const opposed = OPPOSED.filter(([a, b]) => claims[a] && claims[b]).map(([a, b]) => ({ pair: `${a}×${b}`, a: claims[a][0], b: claims[b][0] }));
  const denied = Object.entries(claims).filter(([name]) => DENIED[name]?.(record)).map(([name, list]) => ({ claim: name, line: list[0] }));
  const row = { record, ending: seen.id, badge: seen.badge, receipt: seen.receipt, beats: seen.beats, opposed, denied, claims: Object.keys(claims) };
  rows.push(row);
  const key = `${seen.id} | ${record.control ?? "없음"} | ${record.relay} | ${seen.badge ?? "-"}`;
  const group = groups.get(key) ?? { n: 0, opposed: 0, denied: 0 };
  group.n += 1; group.opposed += opposed.length ? 1 : 0; group.denied += denied.length ? 1 : 0;
  if (shots && group.n === 1) { await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: `${shots}/${key.replace(/[^A-Za-z0-9가-힣]+/gu, "_")}.png` }); }
  groups.set(key, group);
}
await browser.close();
const kinds = new Map();
for (const row of rows) for (const hit of [...row.opposed.map((entry) => ({ key: `${row.ending} ${entry.pair}`, text: `${entry.a} ⟷ ${entry.b}` })), ...row.denied.map((entry) => ({ key: `${row.ending} ${row.record.relay} denies ${entry.claim}`, text: entry.line }))]) {
  const kind = kinds.get(hit.key) ?? { n: 0, text: hit.text };
  kind.n += 1; kinds.set(hit.key, kind);
}
fs.writeFileSync(out, JSON.stringify({ rows, errors }, null, 1));
for (const [key, group] of [...groups].sort()) console.log(key, "| 기록", group.n, "| 서로 반대", group.opposed, "| 기록과 반대", group.denied);
for (const [key, kind] of kinds) console.log(`  ${key} ×${kind.n}: ${kind.text.slice(0, 220)}`);
const bad = rows.filter((row) => row.opposed.length || row.denied.length).length;
console.log(`records ${rows.length} contradictions ${bad} receipts_missing ${rows.filter((row) => !row.receipt).length} beats ${[...new Set(rows.map((row) => row.beats))]} console ${errors.length}`);
process.exitCode = bad || errors.length ? 1 : 0;
