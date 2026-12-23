// r226: the closest-ending note for a record with 2 and with 3 unmet conditions of the nearest ending (npx tsx tools/p1-lanes/measure/unit_closest_note_r226.ts).
/**
 * CH05 authored ending authority tests.
 *
 * The chapter `ending_matrix` is the sole selector authority. Route and
 * reputation scores may explain an ending, but cannot replace the authored
 * conditions or priority order.
 *
 * Run: npx tsx test-part1-endings.ts
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { resolvePart1EndingRule, type EndingMatrixRule } from "../../../packages/app-runtime/src/content/part1EndingResolver";
import { ashenRecordText, selectPart1Ending } from "../../../apps/part1/src/utils/survival";
import { checkConditions } from "../../../apps/part1/src/engine/conditions";
import type { GameState } from "../../../apps/part1/src/types/game";

type Fixture = {
  stats?: Record<string, string | number>;
  flags?: Record<string, boolean>;
  failedQuestIds?: string[];
  restCount?: number;
};

const chapter = JSON.parse(
  readFileSync(resolve("G:/Donggri_DevDrive/repos/DonggrolGameBook/private/content/data/chapters/ch05.json"), "utf8")
) as { ending_matrix: EndingMatrixRule[] };
const endingMatrix = chapter.ending_matrix;
const COMPLETE_EVIDENCE = {
  part1_evidence_ch01: true,
  part1_evidence_ch02: true,
  part1_evidence_ch03: true,
  part1_evidence_ch04: true,
};

function state(fixture: Fixture = {}): GameState {
  return {
    stats: { injury: 10, contamination: 10, "route.strain": 0, ...(fixture.stats ?? {}) },
    flags: fixture.flags ?? {},
    inventory: [],
    failedQuestIds: fixture.failedQuestIds ?? [],
    restCount: fixture.restCount ?? 1,
  } as unknown as GameState;
}

let passed = 0;
const failures: string[] = [];
function check(label: string, condition: boolean, detail?: string): void {
  if (condition) {
    passed += 1;
    return;
  }
  failures.push(detail ? `${label} — ${detail}` : label);
}

const REACH: Array<[string, Fixture]> = [
  ["P1_END_MIRROR_WITNESS", {
    stats: {
      "route.truth": "truth",
      "route.compassion": "rescue",
      "route.control": "bypass",
    },
    flags: { ...COMPLETE_EVIDENCE, part1_hidden_evidence_ch05: true, ch05_kim_ara_alive: true },
  }],
  ["P1_END_SIGNAL_KEEPERS", {
    stats: {
      "route.truth": "truth",
      "route.compassion": "rescue",
      "route.control": "lock",
      "route.strain": 6,
    },
    flags: { ...COMPLETE_EVIDENCE, ch05_kim_ara_alive: true },
  }],
  ["P1_END_SMUGGLER_TIDE", {
    stats: { "route.underworld": "forge", "route.control": "bypass", "route.truth": "silence" },
    flags: { ...COMPLETE_EVIDENCE, ch05_kim_ara_alive: true },
  }],
  ["P1_END_CONTROLLED_PASSAGE", {
    stats: { "route.control": "lock", "route.truth": "silence" },
    flags: { ...COMPLETE_EVIDENCE, ch05_data_first: true, ch05_kim_ara_alive: true },
  }],
  // 2026-09-06 variant G (APR-DGB-P1-DEC-003): 잿빛 탈출 = 부담 7 이상 AND 동행 사망. 부담 7만으로는 더 이상 무너지지 않는다.
  ["P1_END_ASHEN_ESCAPE", {
    stats: { "route.strain": 7 },
    flags: { ...COMPLETE_EVIDENCE, part1_hidden_evidence_ch05: true, ch05_kim_ara_alive: false },
  }],
];

const strainAloneState = state({
  stats: { "route.truth": "truth", "route.compassion": "rescue", "route.control": "bypass", "route.strain": 7 },
  flags: { ...COMPLETE_EVIDENCE, part1_hidden_evidence_ch05: true, ch05_kim_ara_alive: true },
});
check(
  "G: 부담 7이라도 동행이 살아 있으면 잿빛 탈출로 무너지지 않는다(거울의 증언 유지)",
  selectPart1Ending(strainAloneState, endingMatrix).endingId === "P1_END_MIRROR_WITNESS",
  `실제로는 ${selectPart1Ending(strainAloneState, endingMatrix).endingId}`
);

const cases: Array<[string, GameState]> = [
  ["unmet 2 (truth, compassion)", state({ stats: { "route.truth": "silence", "route.compassion": "pragmatic", "route.control": "bypass", "route.underworld": "clean", "route.strain": 3 }, flags: { ...COMPLETE_EVIDENCE, ch05_kim_ara_alive: true } })],
  ["unmet 3 (truth, compassion, evidence)", state({ stats: { "route.truth": "silence", "route.compassion": "pragmatic", "route.control": "bypass", "route.underworld": "clean", "route.strain": 3 }, flags: { ch05_kim_ara_alive: true } })],
];
for (const [name, st] of cases) {
  const v = selectPart1Ending(st, endingMatrix);
  console.log(JSON.stringify({ name, ending: v.endingId, basis: v.basis, unmet: v.unmetConditions.length, note: v.closestNote }, null, 1));
}
