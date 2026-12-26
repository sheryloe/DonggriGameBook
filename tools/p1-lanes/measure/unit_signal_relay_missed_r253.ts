// r253 (read-only): 「신호 수호자」 line-lock facts. The summary, closing lines, coda, receipt and carry question say the party locked the line only
// when the CH05 relay lock was actually chosen. route.control=lock inherited from CH01~CH04 with the relay quest failed (no lock/bypass event)
// reads the failed relay instead. A confirmed lock and an old save without a failure record keep the authored outcome. r256 also covers inherited bypass.
// Run from the repo root: npx tsx tools/p1-lanes/measure/unit_signal_relay_missed_r253.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { GameState } from "../../../apps/part1/src/types/game";
import { selectPart1Ending } from "../../../apps/part1/src/utils/survival";
import { buildPart1EndingReceipt, ch05RelayMissed, tryBuildPart1EndingReceipt } from "../../../apps/part1/src/utils/endingReceipt";
import { getPart1EndingCoda, PART1_ENDING_CODAS } from "../../../apps/part1/src/content/part1EndingCoda";
import { ch05RelayClosedLine, ch05RelayDeadlineState } from "../../../apps/part1/src/utils/questLifecycle";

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
  const coda = getPart1EndingCoda(v.endingId, { relayMissed: ch05RelayMissed(s), truthUndisclosed: v.basis === "closest" && (v.unmetConditions ?? []).some((condition) => /^route\.truth=/u.test(condition)) })!;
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
  check(coda.beats[0].includes("구조 신호는 계속 들렸다") && coda.beats[0].includes("중계 기록이 닫혀"), "missed: the signal survives but the relay record is closed");
  check(!/신호[^.]*끊겼/u.test(surfaces(v, coda)), "missed: no conflicting loss of the rescue signal");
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
  check(coda.beats[0].includes("구조 신호는 계속 들렸다") && coda.beats[0].includes("잠긴 회선 밖에서 온 호출"), "lock: the signal survives while a call outside the lock goes unanswered");
  check(!/신호[^.]*끊겼|중계 기록이 닫혀/u.test(coda.beats.join(" ")), "lock: no lost signal or expired relay in the coda");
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

// 4. The CH04 bypass route and the actual CH05 relay choice are separate facts.
const MIRROR = "P1_END_MIRROR_WITNESS";
const SMUGGLER = "P1_END_SMUGGLER_TIDE";
const BYPASS = "EV_CH05_ARC_RELAY_OUTCOME_CH05_RELAY_BYPASS";
const missed = (id: string): GameState => {
  const projection = JSON.parse(readFileSync(`output/part1-five-ending-dispatch/${id}/result.json`, "utf8")).signature_projection_before;
  return { completedEvents: projection.completed, failedQuestIds: projection.failed, flags: projection.flags, stats: projection.stats, restCount: 1 } as unknown as GameState;
};
for (const id of [MIRROR, SMUGGLER]) {
  const s = missed(id);
  const { v, coda, receipt } = view(s);
  check(ch05RelayMissed(s) && v.endingId === id && v.basis === "conditions", id + ": direct match without relay");
  check(!/우회 회선|회선을 우회했|우회로 일행/u.test(surfaces(v, coda)), id + ": no fictitious bypass");
  check(coda.beats.length === 4 && coda.beats.some((line) => line.includes("중계 기록")), id + ": coda acknowledges missing record");
  check(receipt !== null && receipt.decisive.some((row) => row.label === "중계 임무 실패") && !receipt.carryQuestion.text.includes("우회 회선"), id + ": receipt");
  const old = structuredClone(s);
  old.failedQuestIds = [];
  const oldView = view(old);
  check(oldView.v.summary === authored[id].summary && oldView.coda === PART1_ENDING_CODAS[id] && oldView.receipt === null, id + ": legacy save");
  old.completedEvents.push(BYPASS);
  const actual = view(old);
  check(actual.v.closingScene[0] === authored[id].closing_scene.human_cost && actual.coda === PART1_ENDING_CODAS[id], id + ": recorded bypass preserved");
  check(actual.receipt !== null && actual.receipt.decisive.some((row) => row.label === "회선 우회"), id + ": recorded bypass receipt");
}
for (const truth of ["truth", "silence"]) {
  for (const evidence of [true, false]) {
    const s = missed(MIRROR);
    s.stats["route.truth"] = truth;
    s.flags.part1_hidden_evidence_ch05 = evidence;
    s.flags.part1_evidence_ch01 = false;
    s.stats["campaign.P1.axis.record"] = 0;
    if (truth === "silence") s.completedEvents = [...s.completedEvents.filter((id) => !DATA.includes(id)), DATA[0]];
    const { v, coda } = view(s);
    const all = surfaces(v, coda);
    check(v.endingId === MIRROR && !all.includes("우회 회선"), "mirror: missing relay with truth/evidence variants");
    check(/증거[도는] 다 챙기지 못했다/u.test(v.summary) === !evidence, "mirror: evidence accurate");
    check(truth === "truth" ? all.includes("증언은 바깥으로 나갔지만") : all.includes("알리지 못") && !/증언|공개한 진실/u.test(all), "mirror: disclosure accurate");
  }
}
{
  const s = missed(SMUGGLER);
  s.stats["route.truth"] = "truth";
  s.flags.ch05_kim_ara_alive = false;
  const { v, coda } = view(s);
  check(v.endingId === SMUGGLER && v.summary.includes("진실은 이미 알려졌지만") && !surfaces(v, coda).includes("우회 회선"), "smuggler: disclosed truth, missing relay");
}
check(!PART1_ENDING_CODAS[SIGNAL].beats.join(" ").includes("김아라가 잠가"), "lock: no unsupported actor");

// 5. r266 (review M3): a relay failed past its clock vs. CH05 left before the clock ran out, on the signal-keeper record. Leaving closes the relay as a deadline
// failure either way; only a record whose clock reached chapterEnteredAt.CH05 + 18h (14h until r275) may say the deadline passed. The signal, mirror and smuggler codas say
// 「중계 기록이 닫혀/비어」 and never name a deadline, so both records read the same there; the result-screen line is the one that differs.
{
  const s = variant(() => {});
  const entered = 30;
  const timed = (failedAt: number | null, now: number): GameState => ({ ...structuredClone(s), elapsedHours: now, chapterEnteredAt: { CH05: entered }, questTerminalStates: failedAt === null ? {} : { qt_ch05_relay: { status: "failed", reason: "deadline", chapterId: "CH05", elapsedHours: failedAt } } }) as unknown as GameState;
  const late = timed(null, entered + 20);
  const early = timed(entered + 6, entered + 7);
  check(ch05RelayMissed(late) && ch05RelayMissed(early), "M3: both records miss the relay");
  check(ch05RelayDeadlineState(late)!.reached === true && ch05RelayDeadlineState(early)!.reached === false, "M3: late reached, early not");
  check(ch05RelayClosedLine(late).endsWith("기한이 지나 닫혔습니다."), "M3 late: result line says the deadline passed");
  check(ch05RelayClosedLine(early).includes("기한 18시간 중 6시간째에 중계 기록을 남기지 않고 판교를 떠나 닫혔습니다.") && !ch05RelayClosedLine(early).includes("기한이 지나"), `M3 early: result line (${ch05RelayClosedLine(early)})`);
  for (const id of [SIGNAL, MIRROR, SMUGGLER]) {
    for (const [label, record] of [["late", late], ["early", early]] as const) {
      const closedEarly = !ch05RelayDeadlineState(record)!.reached;
      const coda = getPart1EndingCoda(id, { relayMissed: true, relayClosedEarly: closedEarly })!;
      check(!/기한/u.test([coda.namedHumanReaction, ...coda.beats].join(" ")), `M3 ${label} ${id}: coda names no deadline`);
      check(JSON.stringify(coda) === JSON.stringify(getPart1EndingCoda(id, { relayMissed: true })), `M3 ${label} ${id}: coda same as before r266`);
    }
  }
  // A failure by the main mission keeps its own wording.
  const mission = { ...early, questTerminalStates: { qt_ch05_relay: { status: "failed", reason: "mission_failure", chapterId: "CH05", elapsedHours: entered + 6 } } } as unknown as GameState;
  check(ch05RelayClosedLine(mission).endsWith("작전 실패로 닫혔습니다."), "M3 mission failure wording");
}
const ashen = "P1_END_ASHEN_ESCAPE";
check(getPart1EndingCoda(ashen, { relayMissed: true }) === getPart1EndingCoda(ashen), "ashen coda unchanged");

console.log(JSON.stringify({ status: "PASS", checks }));
