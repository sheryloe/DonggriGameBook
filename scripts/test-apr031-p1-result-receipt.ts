import assert from "node:assert/strict";
import { buildPart1ResultReceipt, part1ReceiptDecisionReached } from "../apps/part1/src/utils/resultReceipt";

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

// 2026-10-03 (gamer review 13/19): the bypass lines were rewritten from system-speak (「…지점을 거치지 않았습니다. 우회로의
// 비용은 아래 이월 결과에 반영됩니다」) into spoken Korean; the pins follow the new wording, the branch logic is unchanged.
const missing = buildPart1ResultReceipt({ chapterId: "CH01", flags: {}, stats: {}, completedEvents: [], survivalLog: noisyTail });
assert.match(missing[0].text, /갈림길을 만나지 않았습니다/u);
assert.match(missing[1].text, /큰 갈림길까지 가지 않고 다른 길로 빠져나왔습니다/u);
assert.doesNotMatch(missing[1].text, /저장|확인할 수 없습니다|이월|반영됩니다/u);
assert.equal(part1ReceiptDecisionReached("CH01", []), false);
assert.equal(part1ReceiptDecisionReached("CH01", ["EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_OPEN"]), true);

const legalArchiveBypass = buildPart1ResultReceipt({
  chapterId: "CH01",
  flags: { ch01_archive_skipped: true },
  stats: {},
  completedEvents: ["EV_CH01_AGENCY_OUTCOME_CH01_APPROACH_CAREFUL"],
  survivalLog: noisyTail,
});
assert.match(legalArchiveBypass[1].text, /다른 길로 빠져나왔습니다/u);
// 2026-10-03: the Korean-label pass dropped chapter codes from player text; the carry line names the next place instead of 「CH02」.
assert.match(legalArchiveBypass[2].text, /수몰시장/u);
assert.doesNotMatch(legalArchiveBypass[2].text, /CH0\d/u);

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
// 2026-10-03: 「서로 배타적인 … 저장본 정합성 검사가 필요합니다」 → spoken wording; still never silently picks one branch.
assert.match(contradictory[1].text, /함께 일어날 수 없는 두 선택/u);
assert.match(contradictory[1].text, /기록이 꼬였을 수 있습니다/u);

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
