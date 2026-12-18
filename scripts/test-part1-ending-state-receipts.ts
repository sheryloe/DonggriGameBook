import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { GameState } from "../apps/part1/src/types/game";
import { buildPart1EndingReceipt, tryBuildPart1EndingReceipt } from "../apps/part1/src/utils/endingReceipt";

const ROOT = path.resolve(import.meta.dirname, "..");
const endings = [
  "P1_END_MIRROR_WITNESS",
  "P1_END_SIGNAL_KEEPERS",
  "P1_END_SMUGGLER_TIDE",
  "P1_END_CONTROLLED_PASSAGE",
  "P1_END_ASHEN_ESCAPE",
] as const;

function witnessState(endingId: string): GameState {
  const result = JSON.parse(readFileSync(path.join(ROOT, "output", "part1-five-ending-dispatch", endingId, "result.json"), "utf8"));
  const projection = result.signature_projection_before;
  return {
    completedEvents: projection.completed,
    failedQuestIds: projection.failed,
    flags: projection.flags,
    stats: projection.stats,
  } as GameState;
}

for (const endingId of endings) {
  const state = witnessState(endingId);
  const receipt = buildPart1EndingReceipt(state, endingId);
  assert.equal(receipt.endingId, endingId);
  assert.equal(receipt.decisive.length, 3);
  assert.ok(receipt.decisive.every((row) => row.refs.length > 0 && row.refs.every((ref) => ref.observed === true)));
  assert.ok(receipt.humanCost.refs.length >= 4);
  assert.ok(receipt.survivingRelationship.refs.length >= 2);
  assert.ok(receipt.carryQuestion.refs.length >= 3);
  assert.match(receipt.sourceStateFingerprint, /^fnv1a64:[a-f0-9]{16}$/u);
  assert.match(receipt.receiptFingerprint, /^fnv1a64:[a-f0-9]{16}$/u);
  assert.deepEqual(buildPart1EndingReceipt(structuredClone(state), endingId), receipt);

  const missingChoice = structuredClone(state);
  missingChoice.completedEvents = missingChoice.completedEvents.filter((id) => id !== receipt.decisive[0].refs[0].key);
  assert.throws(() => buildPart1EndingReceipt(missingChoice, endingId), /part1_ending_receipt_invalid:event_group/u);
  assert.equal(tryBuildPart1EndingReceipt(missingChoice, endingId), null);

  const tampered = structuredClone(state);
  tampered.stats["route.strain"] = Number(tampered.stats["route.strain"]) + 1;
  assert.notEqual(buildPart1EndingReceipt(tampered, endingId).sourceStateFingerprint, receipt.sourceStateFingerprint);
}

const mirror = witnessState("P1_END_MIRROR_WITNESS");
mirror.completedEvents.push("EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_RECORD");
assert.throws(() => buildPart1EndingReceipt(mirror, "P1_END_MIRROR_WITNESS"), /part1_ending_receipt_invalid:event_group/u);

const mirrorRelation = witnessState("P1_END_MIRROR_WITNESS");
mirrorRelation.flags.ch05_kim_ara_alive = false;
assert.throws(() => buildPart1EndingReceipt(mirrorRelation, "P1_END_MIRROR_WITNESS"), /part1_ending_receipt_invalid:flag:ch05_kim_ara_alive/u);

const ashen = buildPart1EndingReceipt(witnessState("P1_END_ASHEN_ESCAPE"), "P1_END_ASHEN_ESCAPE");
assert.ok(!ashen.survivingRelationship.text.includes("김아라는 생존"));
assert.ok(!ashen.survivingRelationship.text.includes("남은 동행"));

const relayEvents = ["EV_CH05_ARC_RELAY_OUTCOME_CH05_RELAY_LOCK", "EV_CH05_ARC_RELAY_OUTCOME_CH05_RELAY_BYPASS"];
let failureRegressionChecks = 0;
function checkFailure(test: () => void) { test(); failureRegressionChecks += 1; }
for (const endingId of endings.filter((id) => id !== "P1_END_ASHEN_ESCAPE")) {
  const historic = witnessState(endingId);
  // Unit fixture pair: completed relay and failed relay must differ even when latest browser evidence already failed.
  historic.completedEvents = [...historic.completedEvents.filter((id) => !relayEvents.includes(id)), relayEvents[0]];
  historic.failedQuestIds = historic.failedQuestIds.filter((id) => id !== "qt_ch05_relay");
  const failed = structuredClone(historic);
  failed.completedEvents = failed.completedEvents.filter((id) => !relayEvents.includes(id));
  failed.failedQuestIds = [...new Set([...failed.failedQuestIds, "qt_ch05_relay"])];
  const beforeInput = JSON.stringify(failed);
  const receipt = buildPart1EndingReceipt(failed, endingId);
  const row = receipt.decisive.find((entry) => entry.refs.some((ref) => ref.kind === "failed_quest"));
  checkFailure(() => assert.deepEqual(row?.refs, [{ kind: "failed_quest", key: "qt_ch05_relay", observed: true }]));
  checkFailure(() => assert.equal(row?.label, "중계 임무 실패"));
  checkFailure(() => assert.ok(row?.text.includes("완수하지 못했습니다") && !row.text.includes("기한")));
  checkFailure(() => assert.ok(receipt.carryQuestion.refs.some((ref) => ref.kind === "failed_quest" && ref.key === "qt_ch05_relay")));
  checkFailure(() => assert.ok(receipt.carryQuestion.text.includes("완수하지 못한 중계 임무") && !receipt.carryQuestion.text.includes("기한")));
  checkFailure(() => assert.ok(!receipt.decisive.flatMap((entry) => entry.refs).some((ref) => ref.kind === "completed_event" && relayEvents.includes(ref.key))));
  checkFailure(() => assert.equal(JSON.stringify(failed), beforeInput));
  checkFailure(() => assert.deepEqual(buildPart1EndingReceipt(structuredClone(failed), endingId), receipt));
  checkFailure(() => assert.notEqual(receipt.sourceStateFingerprint, buildPart1EndingReceipt(historic, endingId).sourceStateFingerprint));
  const noProof = structuredClone(failed);
  noProof.failedQuestIds = noProof.failedQuestIds.filter((id) => id !== "qt_ch05_relay");
  checkFailure(() => assert.equal(tryBuildPart1EndingReceipt(noProof, endingId), null));
  noProof.failedQuestIds.push("qt_ch03_rescue");
  checkFailure(() => assert.equal(tryBuildPart1EndingReceipt(noProof, endingId), null));
  const missingOtherGroup = structuredClone(failed);
  missingOtherGroup.completedEvents = missingOtherGroup.completedEvents.filter((id) => !id.startsWith("EV_CH05_DATA_ACCESS_OUTCOME_"));
  checkFailure(() => assert.equal(tryBuildPart1EndingReceipt(missingOtherGroup, endingId), null));
  const duplicateRelay = structuredClone(failed);
  duplicateRelay.completedEvents.push(...relayEvents);
  checkFailure(() => assert.equal(tryBuildPart1EndingReceipt(duplicateRelay, endingId), null));
}

const archiveEvents = ["EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_OPEN", "EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_SKIP"];
const coreEvents = ["EV_CH05_BOSS_LINES_OUTCOME_CH05_CORE_PRESERVE", "EV_CH05_BOSS_LINES_OUTCOME_CH05_CORE_BREAK"];
const archiveUnvisited = witnessState("P1_END_ASHEN_ESCAPE");
archiveUnvisited.completedEvents = archiveUnvisited.completedEvents.filter((id) => !archiveEvents.includes(id));
for (const coreEvent of coreEvents) {
  const current = structuredClone(archiveUnvisited);
  current.completedEvents = [...current.completedEvents.filter((id) => !coreEvents.includes(id)), coreEvent];
  const beforeInput = JSON.stringify(current);
  const receipt = buildPart1EndingReceipt(current, "P1_END_ASHEN_ESCAPE");
  const coreRow = receipt.decisive.find((row) => row.label === "코어 처리");
  checkFailure(() => assert.deepEqual(coreRow?.refs, [{ kind: "completed_event", key: coreEvent, observed: true }]));
  checkFailure(() => assert.ok(coreRow?.text.includes(coreEvent === coreEvents[0] ? "파괴하지 않고" : "부숴")));
  checkFailure(() => assert.ok(!receipt.decisive.flatMap((row) => row.refs).some((ref) => archiveEvents.includes(ref.key))));
  checkFailure(() => assert.ok(receipt.carryQuestion.refs.some((ref) => ref.key === coreEvent) && !receipt.carryQuestion.text.includes("놓친 기록")));
  checkFailure(() => assert.equal(JSON.stringify(current), beforeInput));
  const duplicateArchive = structuredClone(current);
  duplicateArchive.completedEvents.push(...archiveEvents);
  checkFailure(() => assert.equal(tryBuildPart1EndingReceipt(duplicateArchive, "P1_END_ASHEN_ESCAPE"), null));
}
const noCore = structuredClone(archiveUnvisited);
noCore.completedEvents = noCore.completedEvents.filter((id) => !coreEvents.includes(id));
checkFailure(() => assert.equal(tryBuildPart1EndingReceipt(noCore, "P1_END_ASHEN_ESCAPE"), null));
noCore.completedEvents.push(...coreEvents);
checkFailure(() => assert.equal(tryBuildPart1EndingReceipt(noCore, "P1_END_ASHEN_ESCAPE"), null));

// ch05_skip_lobby bypasses the companion decision entirely.
const skipped = witnessState("P1_END_ASHEN_ESCAPE");
const lobby = "EV_CH05_LOBBY_MAPPING";
skipped.completedEvents = skipped.completedEvents.filter((id) => !id.startsWith(lobby) && !id.startsWith("EV_CH05_KIM_ARA"));
skipped.flags.ch05_kim_ara_alive = false;
const ashenId = "P1_END_ASHEN_ESCAPE";
assert.equal(tryBuildPart1EndingReceipt(skipped, ashenId), null);
skipped.completedEvents.push(lobby);
const skippedReceipt = buildPart1EndingReceipt(skipped, ashenId);
assert.match(skippedReceipt.decisive[0].text, /중계실로 직행/);
assert.equal(skippedReceipt.decisive[0].refs[0].key, lobby);
assert.ok(skippedReceipt.carryQuestion.refs.some((ref) => ref.key === lobby));
for (const event of [lobby + "_OUTCOME_CH05_LOBBY_MAP", "EV_CH05_KIM_ARA"]) {
  assert.equal(tryBuildPart1EndingReceipt({ ...skipped, completedEvents: [...skipped.completedEvents, event] }, ashenId), null);
}
skipped.flags.ch05_kim_ara_alive = true;
assert.equal(tryBuildPart1EndingReceipt(skipped, ashenId), null);

console.log(JSON.stringify({
  status: "PASS",
  endings: endings.length,
  decisive_rows_per_ending: 3,
  negative_fixtures: 4,
  failure_regression_checks: failureRegressionChecks,
  invented_or_unreferenced_rows: 0,
}, null, 2));
