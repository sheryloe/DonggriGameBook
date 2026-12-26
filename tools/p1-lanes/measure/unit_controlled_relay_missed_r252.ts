// r252 (read-only): 「통제된 통로」 line-lock facts. The closing lines, coda, receipt and carry question say the party locked the line only
// when the CH05 relay lock was actually chosen. route.control=lock inherited from CH01~CH04 with the relay quest failed (no lock/bypass event)
// reads the failed relay instead. Other endings, a confirmed lock, a confirmed bypass and an old save without a failure record are unchanged.
// Run from the repo root: npx tsx tools/p1-lanes/measure/unit_controlled_relay_missed_r252.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { GameState } from "../../../apps/part1/src/types/game";
import { selectPart1Ending } from "../../../apps/part1/src/utils/survival";
import { buildPart1EndingReceipt, ch05RelayMissed, tryBuildPart1EndingReceipt } from "../../../apps/part1/src/utils/endingReceipt";
import { getPart1EndingCoda, PART1_ENDING_CODAS } from "../../../apps/part1/src/content/part1EndingCoda";
import { ch05RelayClosedLine, ch05RelayDeadlineState } from "../../../apps/part1/src/utils/questLifecycle";

const matrix = JSON.parse(readFileSync("private/content/data/chapters/ch05.json", "utf8")).ending_matrix;
const authored = Object.fromEntries(matrix.map((rule: any) => [rule.ending_id, rule]));
const LOCK = "EV_CH05_ARC_RELAY_OUTCOME_CH05_RELAY_LOCK";
const BYPASS = "EV_CH05_ARC_RELAY_OUTCOME_CH05_RELAY_BYPASS";
const CORE_PRESERVE = "EV_CH05_BOSS_LINES_OUTCOME_CH05_CORE_PRESERVE";
const CORE_BREAK = "EV_CH05_BOSS_LINES_OUTCOME_CH05_CORE_BREAK";
const LOCK_CLAIM = /잠긴 회선|회선을 잠그고|잠근 회선|회선은 잠긴|잠가 둔 회선/u;

const p = JSON.parse(readFileSync("output/part1-five-ending-dispatch/P1_END_CONTROLLED_PASSAGE/result.json", "utf8")).signature_projection_before;
const base = { completedEvents: p.completed, failedQuestIds: p.failed, flags: p.flags, stats: p.stats, restCount: 1 } as unknown as GameState;
const variant = (edit: (s: GameState) => void): GameState => { const s = structuredClone(base); edit(s); return s; };
const view = (s: GameState) => {
  const v = selectPart1Ending(s, matrix);
  const coda = getPart1EndingCoda(v.endingId, { relayMissed: ch05RelayMissed(s) })!;
  return { v, coda, receipt: tryBuildPart1EndingReceipt(s, v.endingId) };
};
let checks = 0;
const check = (ok: boolean, label: string) => { assert.ok(ok, label); checks += 1; };

// 1. Missed / inherited: route.control=lock from earlier chapters, relay quest failed, no lock or bypass event (the dispatch witness and kbs0213 shape).
const missed = variant(() => {});
check(missed.stats["route.control"] === "lock" && ch05RelayMissed(missed), "missed: inherited lock + relay failed");
for (const core of [CORE_PRESERVE, CORE_BREAK]) {
  const s = variant((x) => { x.completedEvents = [...x.completedEvents.filter((id) => id !== CORE_PRESERVE && id !== CORE_BREAK), core]; });
  const { v, coda, receipt } = view(s);
  check(v.endingId === "P1_END_CONTROLLED_PASSAGE" && v.basis === "conditions", `missed ${core}: controlled by conditions`);
  check(!LOCK_CLAIM.test([v.summary, ...v.closingScene, coda.beats.join(" "), coda.namedHumanReaction].join(" ")), `missed ${core}: no lock claim on screen`);
  check(v.closingScene[0].includes("중계 임무는 완수하지 못했고"), `missed ${core}: cost names the failed relay`);
  check(v.closingScene.slice(1).join("|") === [...authored.P1_END_CONTROLLED_PASSAGE.closing_scene.surviving_relationship, authored.P1_END_CONTROLLED_PASSAGE.closing_scene.carry_question].join("|"), `missed ${core}: other closing lines authored`);
  check(coda.beats.slice(1).join("|") === PART1_ENDING_CODAS.P1_END_CONTROLLED_PASSAGE.beats.slice(1).join("|"), `missed ${core}: coda beats 2-4 unchanged`);
  check(receipt !== null && receipt.decisive.some((row) => row.label === "중계 임무 실패"), `missed ${core}: receipt relay failure row`);
  check(!LOCK_CLAIM.test(receipt!.carryQuestion.text) && receipt!.carryQuestion.text.includes("완수하지 못한 중계 임무") && receipt!.carryQuestion.text.includes("비공개로 둔 기록"), `missed ${core}: carry names failed relay + stored data`);
  check(receipt!.carryQuestion.text.includes(core === CORE_PRESERVE ? "보존한 코어" : "부서진 코어"), `missed ${core}: carry names actual core`);
  check(receipt!.survivingRelationship.text.startsWith("김아라는 생존했고"), `missed ${core}: Kim Ara rescue kept separate`);
}
// Closest with the truth disclosed (Kim Ara lost, strain < 7): the disclosed-truth controlled text without the lock.
{
  const s = variant((x) => { x.stats["route.truth"] = "truth"; delete x.flags.ch05_kim_ara_alive; x.stats["trust.npc_kim_ara"] = 0; });
  const { v } = view(s);
  check(v.endingId === "P1_END_CONTROLLED_PASSAGE" && v.basis === "closest", "missed truth: controlled closest");
  check(!LOCK_CLAIM.test([v.summary, v.closingScene[0]].join(" ")) && v.closingScene[0].includes("진실은 이미 공개됐지만"), "missed truth: disclosed text, no lock");
}

// 2. Local confirmed lock: the relay lock event, no failure. Authored lock wording stays.
{
  const s = variant((x) => { x.completedEvents = [...x.completedEvents, LOCK]; x.failedQuestIds = []; });
  const { v, coda, receipt } = view(s);
  check(!ch05RelayMissed(s) && v.endingId === "P1_END_CONTROLLED_PASSAGE", "lock: controlled");
  check(v.closingScene[0] === authored.P1_END_CONTROLLED_PASSAGE.closing_scene.human_cost && coda.beats[0] === PART1_ENDING_CODAS.P1_END_CONTROLLED_PASSAGE.beats[0], "lock: authored cost + coda");
  check(receipt!.decisive.some((row) => row.label === "회선 잠금") && receipt!.carryQuestion.text.startsWith("잠근 회선과 비공개 기록"), "lock: receipt lock row + lock carry");
  const broke = variant((x) => { x.completedEvents = [...x.completedEvents.filter((id) => id !== CORE_PRESERVE), CORE_BREAK, LOCK]; x.failedQuestIds = []; });
  check(buildPart1EndingReceipt(broke, "P1_END_CONTROLLED_PASSAGE").carryQuestion.text.includes("잠근 회선과 비공개 기록을 하항에서도 유지한다면, 누가 명단 밖의 이름과 부서진 코어"), "lock + core break: authored carry");
}

// 3. Local confirmed bypass: route.control=bypass, no failure. Never the controlled passage; nothing reads as missed.
{
  const s = variant((x) => { x.completedEvents = [...x.completedEvents, BYPASS]; x.failedQuestIds = []; x.stats["route.control"] = "bypass"; });
  const { v } = view(s);
  check(!ch05RelayMissed(s) && v.endingId !== "P1_END_CONTROLLED_PASSAGE", `bypass: ${v.endingId}`);
}

// 4. Old save: inherited lock, no relay event, no failure record. Authored text kept, receipt still refuses (unchanged fallback).
{
  const s = variant((x) => { x.failedQuestIds = []; });
  const { v, coda, receipt } = view(s);
  check(!ch05RelayMissed(s) && v.closingScene[0] === authored.P1_END_CONTROLLED_PASSAGE.closing_scene.human_cost && coda.beats[0] === PART1_ENDING_CODAS.P1_END_CONTROLLED_PASSAGE.beats[0] && receipt === null, "old save: authored + receipt null");
}

// 4b. r266 (review M3): the relay failed past its clock vs. CH05 left before the clock ran out. Leaving CH05 closes the relay as a deadline failure either way
// (questLifecycle.closeChapterQuestLifecycle); the first coda beat says 「기한은 지났다」 only when chapterEnteredAt.CH05 + 18h was reached (r276: 14 -> 18, approved 2026-12-23).
{
  const limit = 18;
  const entered = 40;
  const record = (failedAt: number | null, now: number) => ({
    elapsedHours: now,
    chapterEnteredAt: { CH01: 0, CH05: entered },
    questTerminalStates: failedAt === null ? {} : { qt_ch05_relay: { status: "failed", reason: "deadline", chapterId: "CH05", elapsedHours: failedAt } },
  }) as unknown as GameState;
  const coda = (closedEarly: boolean) => getPart1EndingCoda("P1_END_CONTROLLED_PASSAGE", { relayMissed: true, relayClosedEarly: closedEarly })!;
  // Past the deadline: the clock expired in CH05 (expireDeadlinesForState writes no terminal record) and the chapter closed later.
  const late = ch05RelayDeadlineState(record(null, entered + limit + 3));
  check(late !== null && late.reached && late.limitHours === limit && late.spentHours === limit + 3, "M3 late: deadline reached");
  const lateCoda = coda(late !== null && !late.reached);
  check(lateCoda.beats[0].startsWith("중계 기록을 남길 기한은 지났다."), "M3 late: coda says the deadline passed");
  // Closed at the deadline hour exactly counts as reached (same test as expireDeadlinesForState: hour >= entered + limit).
  check(ch05RelayDeadlineState(record(entered + limit, entered + limit + 1))!.reached, "M3 at the hour: reached");
  // Left early: CH05 closed at hour 9 of 18; the result screen later shows a later hour, but the failure record's hour decides.
  const early = ch05RelayDeadlineState(record(entered + 9, entered + limit + 5));
  check(early !== null && !early.reached && early.spentHours === 9, "M3 early: deadline not reached, 9h spent");
  const earlyCoda = coda(early !== null && !early.reached);
  check(!/기한/u.test(earlyCoda.beats[0]) && earlyCoda.beats[0].includes("중계 기록은 남기지 않고"), "M3 early: coda names leaving without the record, no deadline");
  check(earlyCoda.beats.slice(1).join("|") === PART1_ENDING_CODAS.P1_END_CONTROLLED_PASSAGE.beats.slice(1).join("|"), "M3 early: beats 2-4 unchanged");
  check(!LOCK_CLAIM.test(earlyCoda.beats.join(" ")), "M3 early: no lock claim");
  // The result screen's line (ResultScreen reads ch05RelayClosedLine).
  check(ch05RelayClosedLine(record(null, entered + limit + 3)).endsWith("기한이 지나 닫혔습니다."), "M3 late: result line says the deadline passed");
  const earlyLine = ch05RelayClosedLine(record(entered + 9, entered + limit + 5));
  check(!earlyLine.includes("기한이 지나") && earlyLine.includes("기한 18시간 중 9시간째에 중계 기록을 남기지 않고 판교를 떠나 닫혔습니다."), `M3 early: result line names leaving early (${earlyLine})`);
  // r276: a record whose clock ran out under the old 14 h limit (hour 14-17, the chapter went on) still reads as a passed deadline; leaving at that hour under 18 h does not.
  for (const hour of [14, 15, 17]) {
    check(ch05RelayDeadlineState(record(entered + hour, entered + hour + 6))!.reached && ch05RelayClosedLine(record(entered + hour, entered + hour + 6)).endsWith("기한이 지나 닫혔습니다."), `r276 old limit at ${hour}h: deadline passed`);
    check(!ch05RelayDeadlineState(record(entered + hour, entered + hour + 1))!.reached, `r276 left at ${hour}h: not passed`);
  }
  // No CH05 entry hour: nothing to measure, the old wording stays.
  check(ch05RelayDeadlineState({ elapsedHours: 99, chapterEnteredAt: {}, questTerminalStates: {} } as unknown as GameState) === null, "M3 unknown entry: null");
  // relayClosedEarly alone does nothing without relayMissed (a recorded lock keeps the authored beat).
  check(getPart1EndingCoda("P1_END_CONTROLLED_PASSAGE", { relayClosedEarly: true })!.beats[0] === PART1_ENDING_CODAS.P1_END_CONTROLLED_PASSAGE.beats[0], "M3: early flag without a missed relay changes nothing");
}
// S8 (r266): beats 1 and 2 no longer end on the same knock.
check(!PART1_ENDING_CODAS.P1_END_CONTROLLED_PASSAGE.beats[1].includes("세 번 두드렸다"), "S8: second beat is not the first beat's knock again");

// 5. unit_signal_relay_missed_r253.ts covers the signal, mirror and smuggler endings
// for missed and recorded relay choices. Ashen escape has no relay-specific coda.
const ashen = "P1_END_ASHEN_ESCAPE";
check(getPart1EndingCoda(ashen, { relayMissed: true }) === getPart1EndingCoda(ashen), "ashen coda unchanged");

console.log(JSON.stringify({ status: "PASS", checks }));
