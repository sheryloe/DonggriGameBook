// r253 (read-only): 「신호 수호자」 line-lock facts. The summary, closing lines, coda, receipt and carry question say the party locked the line only
// when the CH05 relay lock was actually chosen. route.control=lock inherited from CH01~CH04 with the relay quest failed (no lock/bypass event)
// reads the failed relay instead. A confirmed lock, an old save without a failure record and every other ending keep the authored text.
// Run from the repo root: npx tsx tools/p1-lanes/measure/unit_signal_relay_missed_r253.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { GameState } from "../../../apps/part1/src/types/game";
import { selectPart1Ending } from "../../../apps/part1/src/utils/survival";
import { buildPart1EndingReceipt, ch05RelayMissed, tryBuildPart1EndingReceipt } from "../../../apps/part1/src/utils/endingReceipt";
import { getPart1EndingCoda, PART1_ENDING_CODAS } from "../../../apps/part1/src/content/part1EndingCoda";

const matrix = JSON.parse(readFileSync("private/content/data/chapters/ch05.json", "utf8")).ending_matrix;
const authored = Object.fromEntries(matrix.map((rule: any) => [rule.ending_id, rule]));
const SIGNAL = "P1_END_SIGNAL_KEEPERS";
const LOCK = "EV_CH05_ARC_RELAY_OUTCOME_CH05_RELAY_LOCK";
const DATA = ["EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_RECORD", "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_LIMITED", "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_BROADCAST"];
// What a record that locked the line, or one that kept the key, says: none of it may appear over a record with no lock.
const LOCK_CLAIM = /잠긴 회선|회선을 잠그고|잠근 회선|회선은 잠긴|잠가 둔 회선|선별 회선을 잠|열쇠|잠금|잠긴 채/u;

const p = JSON.parse(readFileSync("output/part1-five-ending-dispatch/P1_END_SIGNAL_KEEPERS/result.json", "utf8")).signature_projection_before;
const base = { completedEvents: p.completed, failedQuestIds: p.failed, flags: p.flags, stats: p.stats, restCount: 1 } as unknown as GameState;
const variant = (edit: (s: GameState) => void): GameState => { const s = structuredClone(base); edit(s); return s; };
const view = (s: GameState) => {
  const v = selectPart1Ending(s, matrix);
  const coda = getPart1EndingCoda(v.endingId, { relayMissed: ch05RelayMissed(s) })!;
  return { v, coda, receipt: tryBuildPart1EndingReceipt(s, v.endingId) };
};
let checks = 0;
const check = (ok: boolean, label: string) => { assert.ok(ok, label); checks += 1; };
const surfaces = (v: ReturnType<typeof selectPart1Ending>, coda: NonNullable<ReturnType<typeof getPart1EndingCoda>>) => [v.summary, ...v.closingScene, coda.namedHumanReaction, ...coda.beats].join(" ");

// 1. Missed / inherited: route.control=lock from earlier chapters, relay quest failed, no lock or bypass event (the dispatch witness and the two reported runs).
{
  const s = variant(() => {});
  const { v, coda, receipt } = view(s);
  check(s.stats["route.control"] === "lock" && ch05RelayMissed(s), "missed: inherited lock + relay failed");
  check(v.endingId === SIGNAL && v.basis === "conditions", "missed: signal keepers by conditions");
  check(!LOCK_CLAIM.test(surfaces(v, coda)), `missed: no lock claim on screen (${LOCK_CLAIM.exec(surfaces(v, coda))?.[0]})`);
  check(v.summary.includes("중계 임무는 끝내지 못했고") && v.closingScene[0].includes("중계 임무를 끝내지 못했고"), "missed: summary + cost name the failed relay");
  check(v.summary.startsWith("사람을 살렸고 구조 신호도 지켰다."), "missed: the ending's own claim (people and signal) stays");
  check(v.closingScene.length === 4 && v.closingScene[1].startsWith("김아라는 지켜 낸 신호를 안고"), "missed: Kim Ara line kept (rescue is the ending's condition)");
  check(coda.beats.length === 4 && coda.namedHumanReaction.startsWith("김아라는") && coda.beats.every((beat, index) => beat !== PART1_ENDING_CODAS[SIGNAL].beats[index]), "missed: all four coda beats and the reaction are rewritten");
  check(coda.audioSlot === PART1_ENDING_CODAS[SIGNAL].audioSlot && coda.visualSlot === PART1_ENDING_CODAS[SIGNAL].visualSlot && coda.durationSeconds === 60, "missed: coda slots unchanged");
  check(receipt !== null && receipt.decisive.some((row) => row.label === "중계 임무 실패"), "missed: receipt relay failure row");
  check(!LOCK_CLAIM.test(receipt!.carryQuestion.text) && receipt!.carryQuestion.text.includes("완수하지 못한 중계 임무"), "missed: receipt carry names the failed relay");
  check(!LOCK_CLAIM.test(receipt!.humanCost.text + receipt!.survivingRelationship.text), "missed: receipt cost + relation without lock claim");
}
// The stored-data variant used to overwrite the failure text with 「송출하지 않고 보관한 신호… 열쇠」.
for (const data of DATA) {
  const s = variant((x) => { x.completedEvents = [...x.completedEvents.filter((id) => !DATA.includes(id)), data]; });
  const receipt = tryBuildPart1EndingReceipt(s, SIGNAL);
  check(receipt !== null && !LOCK_CLAIM.test(receipt.carryQuestion.text) && receipt.carryQuestion.text.includes("완수하지 못한 중계 임무"), `missed + ${data.split("_").pop()}: carry stays on the failed relay`);
}

// 2. Confirmed lock: the relay lock event, no failure. Authored wording stays on every surface.
{
  const s = variant((x) => { x.completedEvents = [...x.completedEvents, LOCK]; x.failedQuestIds = []; });
  const { v, coda, receipt } = view(s);
  check(!ch05RelayMissed(s) && v.endingId === SIGNAL, "lock: signal keepers");
  check(v.summary === authored[SIGNAL].summary, "lock: authored summary");
  check(v.closingScene.join("|") === [authored[SIGNAL].closing_scene.human_cost, ...authored[SIGNAL].closing_scene.surviving_relationship, authored[SIGNAL].closing_scene.carry_question].join("|"), "lock: authored closing scene");
  check(JSON.stringify(coda) === JSON.stringify(PART1_ENDING_CODAS[SIGNAL]), "lock: authored coda");
  check(receipt !== null && receipt.decisive.some((row) => row.label === "회선 잠금") && receipt.carryQuestion.text.includes("열쇠"), "lock: receipt lock row + key carry");
  const stored = variant((x) => { x.completedEvents = [...x.completedEvents.filter((id) => !DATA.includes(id)), DATA[0], LOCK]; x.failedQuestIds = []; });
  check(buildPart1EndingReceipt(stored, SIGNAL).carryQuestion.text.startsWith("송출하지 않고 보관한 신호를 하항에 가져갔을 때"), "lock + stored data: authored carry");
}

// 3. Old save: inherited lock, no relay event, no failure record. Authored text kept, receipt refuses as before.
{
  const s = variant((x) => { x.failedQuestIds = []; });
  const { v, coda, receipt } = view(s);
  check(!ch05RelayMissed(s) && v.summary === authored[SIGNAL].summary && JSON.stringify(coda) === JSON.stringify(PART1_ENDING_CODAS[SIGNAL]) && receipt === null, "old save: authored + receipt null");
}

// 4. Other endings: the relayMissed option changes only the coda of the controlled passage and the signal keepers.
for (const id of Object.keys(PART1_ENDING_CODAS).filter((id) => id !== SIGNAL && id !== "P1_END_CONTROLLED_PASSAGE")) {
  check(JSON.stringify(getPart1EndingCoda(id, { relayMissed: true })) === JSON.stringify(getPart1EndingCoda(id)), `other ${id}: coda unchanged`);
}

console.log(JSON.stringify({ status: "PASS", checks }));
