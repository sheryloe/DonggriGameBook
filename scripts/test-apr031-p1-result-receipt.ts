import assert from "node:assert/strict";
import { buildPart1ResultReceipt } from "../apps/part1/src/utils/resultReceipt";

const branches = [
  ["CH01", "EV_CH01_AGENCY_OUTCOME_CH01_APPROACH_CAREFUL", "EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_OPEN"],
  ["CH01", "EV_CH01_AGENCY_OUTCOME_CH01_APPROACH_CAREFUL", "EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_SKIP"],
  ["CH01", "EV_CH01_AGENCY_OUTCOME_CH01_APPROACH_FORCE", "EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_OPEN"],
  ["CH01", "EV_CH01_AGENCY_OUTCOME_CH01_APPROACH_FORCE", "EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_SKIP"],
  ["CH02", "EV_CH02_AGENCY_OUTCOME_CH02_MARKET_STORAGE", "EV_CH02_AGENCY_OUTCOME_CH02_MARKET_TRADE"],
  ["CH02", "EV_CH02_AGENCY_OUTCOME_CH02_MARKET_STORAGE", "EV_CH02_AGENCY_OUTCOME_CH02_MARKET_ROB"],
  ["CH02", "EV_CH02_AGENCY_OUTCOME_CH02_MARKET_TENTS", "EV_CH02_AGENCY_OUTCOME_CH02_MARKET_TRADE"],
  ["CH02", "EV_CH02_AGENCY_OUTCOME_CH02_MARKET_TENTS", "EV_CH02_AGENCY_OUTCOME_CH02_MARKET_ROB"],
  ["CH03", "EV_CH03_BASEMENT_MEET_OUTCOME_CH03_BASEMENT_SUPPORT", "EV_CH03_POWER_ROUTING_OUTCOME_CH03_POWER_ELEVATOR"],
  ["CH03", "EV_CH03_BASEMENT_MEET_OUTCOME_CH03_BASEMENT_SUPPORT", "EV_CH03_POWER_ROUTING_OUTCOME_CH03_POWER_LOWER"],
  ["CH03", "EV_CH03_BASEMENT_MEET_OUTCOME_CH03_BASEMENT_SUPPORT", "EV_CH03_POWER_ROUTING_OUTCOME_CH03_POWER_UPPER"],
  ["CH03", "EV_CH03_BASEMENT_MEET_OUTCOME_CH03_BASEMENT_NEUTRAL", "EV_CH03_POWER_ROUTING_OUTCOME_CH03_POWER_ELEVATOR"],
  ["CH03", "EV_CH03_BASEMENT_MEET_OUTCOME_CH03_BASEMENT_NEUTRAL", "EV_CH03_POWER_ROUTING_OUTCOME_CH03_POWER_LOWER"],
  ["CH03", "EV_CH03_BASEMENT_MEET_OUTCOME_CH03_BASEMENT_NEUTRAL", "EV_CH03_POWER_ROUTING_OUTCOME_CH03_POWER_UPPER"],
  ["CH04", "EV_CH04_COLD_ALLOC_OUTCOME_CH04_COLD_RECORD", "EV_CH04_LINE_DECISION_OUTCOME_CH04_LINE_ON"],
  ["CH04", "EV_CH04_COLD_ALLOC_OUTCOME_CH04_COLD_RECORD", "EV_CH04_LINE_DECISION_OUTCOME_CH04_LINE_OFF"],
  ["CH04", "EV_CH04_COLD_ALLOC_OUTCOME_CH04_COLD_LOCALS", "EV_CH04_LINE_DECISION_OUTCOME_CH04_LINE_ON"],
  ["CH04", "EV_CH04_COLD_ALLOC_OUTCOME_CH04_COLD_LOCALS", "EV_CH04_LINE_DECISION_OUTCOME_CH04_LINE_OFF"],
  ["CH05", "EV_CH05_LOBBY_MAPPING_OUTCOME_CH05_LOBBY_MAP", "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_RECORD"],
  ["CH05", "EV_CH05_LOBBY_MAPPING_OUTCOME_CH05_LOBBY_MAP", "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_LIMITED"],
  ["CH05", "EV_CH05_LOBBY_MAPPING_OUTCOME_CH05_LOBBY_MAP", "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_BROADCAST"],
  ["CH05", "EV_CH05_LOBBY_MAPPING_OUTCOME_CH05_LOBBY_LOGS", "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_RECORD"],
  ["CH05", "EV_CH05_LOBBY_MAPPING_OUTCOME_CH05_LOBBY_LOGS", "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_LIMITED"],
  ["CH05", "EV_CH05_LOBBY_MAPPING_OUTCOME_CH05_LOBBY_LOGS", "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_BROADCAST"],
] as const;

const noisyTail = Array.from({ length: 31 }, (_, index) => `noise-${index}`);
for (const [chapterId, hookOutcome, decisionOutcome] of branches) {
  const restored = JSON.parse(JSON.stringify({
    chapterId,
    flags: {},
    stats: {},
    completedEvents: [hookOutcome, decisionOutcome],
    survivalLog: noisyTail,
  }));
  const rows = buildPart1ResultReceipt(restored);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map((row) => row.stage), ["hook", "decision", "payoff"]);
  assert.doesNotMatch(rows[0].text, /확인할 수 없습니다/u);
  assert.doesNotMatch(rows[1].text, /확인할 수 없습니다/u);
}

const missing = buildPart1ResultReceipt({ chapterId: "CH01", flags: {}, stats: {}, completedEvents: [], survivalLog: noisyTail });
assert.match(missing[0].text, /거치지 않았습니다/u);
assert.match(missing[1].text, /거치지 않았습니다/u);
assert.doesNotMatch(missing[1].text, /저장본|확인할 수 없습니다/u);

const legalArchiveBypass = buildPart1ResultReceipt({
  chapterId: "CH01",
  flags: { ch01_archive_skipped: true },
  stats: {},
  completedEvents: ["EV_CH01_AGENCY_OUTCOME_CH01_APPROACH_CAREFUL"],
  survivalLog: noisyTail,
});
assert.match(legalArchiveBypass[1].text, /거치지 않았습니다/u);
assert.match(legalArchiveBypass[2].text, /CH02/u);

const contradictory = buildPart1ResultReceipt({
  chapterId: "CH01",
  flags: { ch01_archive_skipped: true },
  stats: {},
  completedEvents: [
    "EV_CH01_AGENCY_OUTCOME_CH01_APPROACH_CAREFUL",
    "EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_OPEN",
    "EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_SKIP",
  ],
});
assert.match(contradictory[1].text, /서로 배타적인/u);
assert.match(contradictory[1].text, /정합성 검사가 필요/u);

console.log(JSON.stringify({
  schema: "donggrol.apr031.p1_result_receipt_test.v2",
  pass: true,
  route_combinations: branches.length,
  individual_branch_choices: 22,
  noisy_tail_rows: noisyTail.length,
  save_restore_round_trip: true,
  legal_bypass_not_mislabeled_as_corruption: true,
  contradictory_outcomes_not_silently_selected: true,
}));
