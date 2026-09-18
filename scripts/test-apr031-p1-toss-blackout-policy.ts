import assert from "node:assert/strict";
import { derivePart1TossAdPolicy, type Part1TossScreen } from "../apps/toss/src/part1TossAdPolicy";

const screens: Part1TossScreen[] = [
  "PROLOGUE",
  "BRIEFING",
  "CHAPTER_MAP",
  "EVENT",
  "BATTLE",
  "SAFEHOUSE",
  "DEADLINE_CONSEQUENCE",
  "RESULT",
  "FAILURE",
];
const stable = new Set<Part1TossScreen>(["CHAPTER_MAP", "SAFEHOUSE"]);
const base = {
  runtimeMounted: true,
  inventoryOpen: false,
  statsOpen: false,
  domBlocking: false,
  videoPlaying: false,
  authoredVoicePlaying: false,
};

let matrixChecks = 0;
for (const screen of screens) {
  const policy = derivePart1TossAdPolicy({ ...base, screen });
  assert.equal(policy.adEligible, stable.has(screen), `${screen} base eligibility`);
  assert.equal(policy.isAdBlackout, !stable.has(screen), `${screen} base blackout`);
  matrixChecks += 2;

  const loading = derivePart1TossAdPolicy({ ...base, screen, runtimeMounted: false });
  assert.equal(loading.isAdBlackout, true, `${screen} loading blackout`);
  assert.equal(loading.adEligible, false, `${screen} loading eligibility`);
  matrixChecks += 2;
}

for (const screen of ["CHAPTER_MAP", "SAFEHOUSE"] as const) {
  for (const mutation of [
    { inventoryOpen: true },
    { statsOpen: true },
    { domBlocking: true },
    { videoPlaying: true },
    { authoredVoicePlaying: true },
  ]) {
    const policy = derivePart1TossAdPolicy({ ...base, screen, ...mutation });
    assert.equal(policy.isAdBlackout, true, `${screen}/${Object.keys(mutation)[0]} blackout`);
    assert.equal(policy.adEligible, false, `${screen}/${Object.keys(mutation)[0]} eligibility`);
    matrixChecks += 2;
  }
}

const unknown = derivePart1TossAdPolicy({ ...base, screen: "UNKNOWN" });
assert.equal(unknown.hardBlackout, true);
assert.equal(unknown.adEligible, false);

console.log(JSON.stringify({
  schema: "donggrol.apr031.p1_toss_blackout_policy_test.v1",
  pass: true,
  screens: screens.length,
  matrix_checks: matrixChecks,
  unknown_screen_failed_closed: true,
}));
