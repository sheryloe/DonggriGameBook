import assert from "node:assert/strict";
import { derivePart1Atmosphere } from "../apps/part1/src/utils/atmosphere";

const stages = {
  CH01: ["EV_CH01_APPROACH", "EV_CH01_ARCHIVE_DECISION", "EV_CH01_EXTRACTION"],
  CH02: ["EV_CH02_MARKET_SWEEP", "EV_CH02_BLACKMARKET", "EV_CH02_EXTRACTION"],
  CH03: ["EV_CH03_BASEMENT_MEET", "EV_CH03_POWER_ROUTING", "EV_CH03_EXTRACTION"],
  CH04: ["EV_CH04_COLD_ALLOC", "EV_CH04_LINE_DECISION", "EV_CH04_EXTRACTION"],
  CH05: ["EV_CH05_LOBBY_MAPPING", "EV_CH05_DATA_ACCESS", "EV_CH05_EXTRACTION"],
} as const;
const expected = ["hook", "pressure", "payoff"] as const;
let checked = 0;
let criticalPrecedenceChecked = 0;
for (const [chapterId, eventIds] of Object.entries(stages)) {
  eventIds.forEach((currentEventId, index) => {
    const snapshot = derivePart1Atmosphere({ chapterId, screenId: "EVENT", currentEventId, stats: { injury: 0, contamination: 0, noise: 0, mental: 100 } });
    assert.equal(snapshot?.stage, expected[index], `${chapterId}/${currentEventId}`);
    checked += 1;
  });
  const other = derivePart1Atmosphere({ chapterId, screenId: "EVENT", currentEventId: `EV_${chapterId}_OTHER`, stats: {} });
  assert.equal(other?.stage, "pressure");
  for (const currentEventId of [eventIds[0], eventIds[2]]) {
    for (const screenId of ["BATTLE", "DEADLINE_CONSEQUENCE", "FAILURE"]) {
      const critical = derivePart1Atmosphere({ chapterId, screenId, currentEventId, stats: {} });
      assert.equal(critical?.stage, "pressure", `${chapterId}/${screenId}/${currentEventId}`);
      criticalPrecedenceChecked += 1;
    }
  }
  const result = derivePart1Atmosphere({ chapterId, screenId: "RESULT", currentEventId: eventIds[0], stats: {} });
  assert.equal(result?.stage, "payoff", `${chapterId}/RESULT override`);
}
console.log(JSON.stringify({ schema: "donggrol.apr031.p1_atmosphere_stage_test.v2", pass: true, designated_beats: checked, fallback_event_pressure: 5, critical_precedence_checks: criticalPrecedenceChecked, result_override_checks: 5 }));
