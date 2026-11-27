/**
 * CH05 authored ending authority tests.
 *
 * The chapter `ending_matrix` is the sole selector authority. Route and
 * reputation scores may explain an ending, but cannot replace the authored
 * conditions or priority order.
 *
 * Run: npx tsx scripts/test-part1-endings.ts
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { resolvePart1EndingRule, type EndingMatrixRule } from "../packages/app-runtime/src/content/part1EndingResolver";
import { ashenRecordText, selectPart1Ending } from "../apps/part1/src/utils/survival";
import { checkConditions } from "../apps/part1/src/engine/conditions";
import type { GameState } from "../apps/part1/src/types/game";

type Fixture = {
  stats?: Record<string, string | number>;
  flags?: Record<string, boolean>;
  failedQuestIds?: string[];
  restCount?: number;
};

const chapter = JSON.parse(
  readFileSync(resolve("private/content/data/chapters/ch05.json"), "utf8")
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
const noMatchState = state({
  stats: { "route.truth": "silence", "route.compassion": "pragmatic", "route.control": "bypass", "route.underworld": "clean", "route.strain": 3 },
  flags: { ...COMPLETE_EVIDENCE, ch05_kim_ara_alive: true },
});
// r221 (USER-20261127-P1-R221-UNLOCK-BATTLE-ENDING): when no ending's conditions all hold, the closest ending is taken (fewest unmet conditions, ties by priority), never one with an unmet
// Kim Ara / relay / forgery condition; the default ashen ending only when none is near.
{
  const verdict = selectPart1Ending(noMatchState, endingMatrix);
  check(
    "r221: 어떤 조건도 다 맞지 않으면 가장 가까운 결말(거울의 증언: 부족 2개)로 정해진다",
    verdict.endingId === "P1_END_MIRROR_WITNESS" && verdict.basis === "closest",
    `실제로는 ${verdict.endingId}/${verdict.basis}`
  );
  check("r221: 가장 가까운 결말로 정해졌다는 사실과 못 채운 조건을 결말 화면 한 줄이 말한다", Boolean(verdict.closestNote?.includes("가장 가까운 「거울의 증언」으로") && verdict.closestNote.includes("진실을 공개하는 길") && verdict.closestNote.includes("구조를 먼저 하는 길")), verdict.closestNote ?? "null");
  check("r221: 이유 목록에도 같은 문장이 들어 있고 '기본 결말'이라고 하지 않는다", verdict.reasons.includes(verdict.closestNote ?? "") && !verdict.reasons.some((reason) => reason.includes("기본 결말")));
}
// default: Kim Ara lost, relay bypassed, no forged pass, strain below the line -> nothing is near -> the default ashen ending, and the line says so
{
  const deadBypassClean = state({ stats: { "route.truth": "silence", "route.compassion": "pragmatic", "route.control": "bypass", "route.underworld": "clean", "route.strain": 3 }, flags: { ...COMPLETE_EVIDENCE, ch05_kim_ara_alive: false } });
  const verdict = selectPart1Ending(deadBypassClean, endingMatrix);
  check("r221: 김아라를 잃고 우회·위조 없이 부담이 낮으면 가까운 결말이 없어 기본 결말(잿빛 탈출)", verdict.endingId === "P1_END_ASHEN_ESCAPE" && verdict.basis === "default" && verdict.reasons.some((reason) => reason.includes("기본 결말")) && Boolean(verdict.closestNote?.includes("김아라를 잃음") === false && verdict.closestNote?.includes("누적 부담 7 이상")), `${verdict.endingId}/${verdict.basis}/${verdict.closestNote}`);
  // never an ending whose person / relay / forgery condition is unmet
  const aliveLock = state({ stats: { "route.truth": "truth", "route.compassion": "pragmatic", "route.control": "lock", "route.underworld": "clean", "route.strain": 2 }, flags: { ...COMPLETE_EVIDENCE, ch05_kim_ara_alive: true } });
  check("r221: 김아라 생존·잠금·진실이면 신호 수호자 조건 그대로(가까운 결말 아님)", selectPart1Ending(aliveLock, endingMatrix).endingId === "P1_END_SIGNAL_KEEPERS" && selectPart1Ending(aliveLock, endingMatrix).basis === "conditions");
  const deadForgeBypass = state({ stats: { "route.truth": "truth", "route.compassion": "rescue", "route.control": "bypass", "route.underworld": "forge", "route.strain": 2 }, flags: { ...COMPLETE_EVIDENCE, part1_hidden_evidence_ch05: true, ch05_kim_ara_alive: false } });
  const deadForge = selectPart1Ending(deadForgeBypass, endingMatrix);
  check("r221: 김아라를 잃은 판은 사람 조건이 필요한 거울·신호로 가지 않고 밀수 조류(가장 가까운 결말)", deadForge.endingId === "P1_END_SMUGGLER_TIDE" && deadForge.basis === "closest", `${deadForge.endingId}/${deadForge.basis}`);
  const lockedMirror = state({ stats: { "route.truth": "truth", "route.compassion": "rescue", "route.control": "lock", "route.underworld": "forge", "route.strain": 2 }, flags: { ...COMPLETE_EVIDENCE, part1_hidden_evidence_ch05: true, ch05_kim_ara_alive: true } });
  check("r221: 잠금 경로인 판은 우회가 필요한 거울의 증언으로 가지 않는다", selectPart1Ending(lockedMirror, endingMatrix).endingId === "P1_END_SIGNAL_KEEPERS");
}

for (const [expected, fixture] of REACH) {
  const verdict = selectPart1Ending(state(fixture), endingMatrix);
  check(`${expected} 저자 조건으로 도달`, verdict.endingId === expected, `실제로는 ${verdict.endingId}`);
  const authored = endingMatrix.find((rule) => rule.ending_id === expected);
  // r220: 잿빛 탈출 reads the record (Kim Ara saved / evidence kept); every other ending, and the ashen record that matches the authored text, reads the matrix exactly.
  const ashenRecord = expected === "P1_END_ASHEN_ESCAPE" ? ashenRecordText(state(fixture).flags as Record<string, boolean>) : null;
  check(`${expected} 제목·요약도 matrix 권위`, verdict.title === authored?.title && verdict.summary === (ashenRecord?.summary ?? authored?.summary) && verdict.closingScene.join("\n") === [ashenRecord?.humanCost ?? authored?.closing_scene.human_cost, ...(authored?.closing_scene.surviving_relationship ?? []), authored?.closing_scene.carry_question].join("\n"));
}
// r220: the four records of the default ending each read their own summary; the authored text is the record with Kim Ara lost and no evidence.
{
  const ashenBase = endingMatrix.find((rule) => rule.ending_id === "P1_END_ASHEN_ESCAPE");
  const ruined = { "route.truth": "silence", "route.compassion": "pragmatic", "route.control": "bypass", "route.underworld": "clean", "route.strain": 9 };
  const readSummary = (flags: Record<string, boolean>) => selectPart1Ending(state({ stats: ruined, flags }), endingMatrix);
  const lostNone = readSummary({});
  const lostEvidence = readSummary({ ...COMPLETE_EVIDENCE });
  // r221: Kim Ara alive can no longer end on the default ending (an ending that needs her is near), so the two saved records are read from the same text function the verdict uses for the ashen ending.
  const asVerdict = (flags: Record<string, boolean>) => { const record = ashenRecordText(flags); return { summary: record?.summary ?? ashenBase?.summary ?? "", closingScene: [record?.humanCost ?? ashenBase?.closing_scene?.human_cost ?? "", ...(ashenBase?.closing_scene?.surviving_relationship ?? []), ashenBase?.closing_scene?.carry_question ?? ""] }; };
  const savedNone = asVerdict({ ch05_kim_ara_alive: true });
  const savedEvidence = asVerdict({ ...COMPLETE_EVIDENCE, ch05_kim_ara_alive: true });
  check("잿빛 탈출 기록 A: 김아라를 잃고 증거도 없으면 저자 문안 그대로", lostNone.endingId === "P1_END_ASHEN_ESCAPE" && lostNone.summary === ashenBase?.summary && lostNone.closingScene[0] === ashenBase?.closing_scene?.human_cost);
  const four = [lostNone.summary, lostEvidence.summary, savedNone.summary, savedEvidence.summary];
  check("잿빛 탈출 기록 4종 요약이 서로 다르다", new Set(four).size === 4, four.join(" | "));
  check("김아라를 살린 기록의 요약·첫 줄은 구하지 못했다고 하지 않는다", ![savedNone, savedEvidence].some((verdict) => /구조도 .*흩어|구하지 못했다|구조를 둘 다/u.test([verdict.summary, verdict.closingScene[0]].join(" "))));
  check("증거를 챙긴 기록의 요약·첫 줄은 증거가 흩어졌다고 하지 않는다", ![lostEvidence, savedEvidence].some((verdict) => /증거도 재 속에|증거는 .*흩어|기록과 구조를 둘 다/u.test([verdict.summary, verdict.closingScene[0]].join(" "))));
  check("김아라를 잃은 기록의 요약은 김아라를 구했다고 하지 않는다", ![lostNone, lostEvidence].some((verdict) => /김아라도 데리고|김아라를 구했지만|김아라도 증거도/u.test([verdict.summary, verdict.closingScene[0]].join(" "))));
  check("r221: 김아라를 살린 기록은 기본 결말로 떨어지지 않고 가장 가까운 결말로 정해진다", [readSummary({ ch05_kim_ara_alive: true }), readSummary({ ...COMPLETE_EVIDENCE, ch05_kim_ara_alive: true })].every((verdict) => verdict.endingId !== "P1_END_ASHEN_ESCAPE" && verdict.basis === "closest"));
  check("잿빛 탈출 기록 4종 모두 나머지 줄은 저자 문안", [lostNone, lostEvidence, savedNone, savedEvidence].every((verdict) => verdict.closingScene.slice(1).join("\n") === [...(ashenBase?.closing_scene?.surviving_relationship ?? []), ashenBase?.closing_scene?.carry_question].join("\n")));
}

const priorityState = state({
  stats: {
    "route.truth": "truth",
    "route.compassion": "rescue",
    "route.control": "bypass",
    "route.underworld": "forge",
  },
  flags: { ...COMPLETE_EVIDENCE, part1_hidden_evidence_ch05: true, ch05_kim_ara_alive: true },
});
check(
  "여러 조건 충족 시 priority 100 거울의 증언 우선",
  selectPart1Ending(priorityState, [...endingMatrix].reverse()).endingId === "P1_END_MIRROR_WITNESS"
);

const controlledBase: Fixture = {
  stats: { "route.control": "lock", "route.truth": "silence" },
  flags: { ...COMPLETE_EVIDENCE, ch05_data_first: true, ch05_kim_ara_alive: true },
};
const controlledWithOpposingScores: Fixture = {
  ...controlledBase,
  stats: {
    ...controlledBase.stats,
    "route.truth_score": 999,
    "route.compassion_score": 999,
    "reputation.record_bureau": 999,
  },
  failedQuestIds: ["q1", "q2", "q3"],
  restCount: 99,
};
check(
  "점수·휴식·실패 횟수는 저자 결말 ID를 덮어쓰지 않음",
  selectPart1Ending(state(controlledBase), endingMatrix).endingId ===
    selectPart1Ending(state(controlledWithOpposingScores), endingMatrix).endingId
);

const fallbackState = state({
  stats: {
    "route.truth": "silence",
    "route.compassion": "leave",
    "route.control": "bypass",
    "route.underworld": "trade",
  },
  flags: { ...COMPLETE_EVIDENCE, part1_hidden_evidence_ch05: true, ch05_kim_ara_alive: true },
});
const fallbackVerdict = selectPart1Ending(fallbackState, endingMatrix);
check("r221: 어떤 authored 조건도 다 맞지 않으면 fail-closed 하지 않고 가장 가까운 결말(거울의 증언)", fallbackVerdict.endingId === "P1_END_MIRROR_WITNESS" && fallbackVerdict.basis === "closest");
check("fallback 사용 사실을 플레이어 설명에 숨기지 않음", fallbackVerdict.reasons.some((reason) => reason.includes("가장 가까운")) && Boolean(fallbackVerdict.closestNote));

const mirrorWithoutFullEvidence = state({
  stats: { "route.truth": "truth", "route.compassion": "rescue", "route.control": "bypass" },
  flags: { ...COMPLETE_EVIDENCE, part1_evidence_ch03: false, part1_hidden_evidence_ch05: true, ch05_kim_ara_alive: true },
});
// 2026-09-06 variant G: 은닉 증거가 있으면 CH01~04 묶음이 비어도 거울의 증언(증거 묶음 OR 은닉 증거).
check("G: 거울 노선에서 CH01~04 증거 하나가 비어도 은닉 증거가 있으면 거울의 증언", selectPart1Ending(mirrorWithoutFullEvidence, endingMatrix).endingId === "P1_END_MIRROR_WITNESS");
const mirrorWithoutAnyEvidence = state({
  stats: { "route.truth": "truth", "route.compassion": "rescue", "route.control": "bypass" },
  flags: { ...COMPLETE_EVIDENCE, part1_evidence_ch03: false, part1_hidden_evidence_ch05: false, ch05_kim_ara_alive: true },
});
{
  const verdict = selectPart1Ending(mirrorWithoutAnyEvidence, endingMatrix);
  const authored = endingMatrix.find((rule) => rule.ending_id === "P1_END_MIRROR_WITNESS");
  check("r221: 증거 묶음도 은닉 증거도 없으면 거울의 증언은 조건을 못 채운 가장 가까운 결말이고, 증거를 들고 나왔다는 문장은 쓰지 않는다", verdict.endingId === "P1_END_MIRROR_WITNESS" && verdict.basis === "closest" && verdict.summary !== authored?.summary && !/기록을 들고|기록을 끝까지 들고/u.test([verdict.summary, verdict.closingScene[0]].join(" ")) && Boolean(verdict.closestNote?.includes("증거 묶음이나 숨은 증거")), `${verdict.endingId}/${verdict.basis}/${verdict.summary}`);
}

const mirrorWithCollapse = state({
  stats: { "route.truth": "truth", "route.compassion": "rescue", "route.control": "bypass", "route.strain": 7 },
  flags: { ...COMPLETE_EVIDENCE, part1_hidden_evidence_ch05: true, ch05_kim_ara_alive: false },
});
check("r213: 거울 조건 중 동행 생존이 빠지고 긴장 7 AND 동행 사망이면 잿빛 자체 조건으로 도달(fallback 아님)", selectPart1Ending(mirrorWithCollapse, endingMatrix).endingId === "P1_END_ASHEN_ESCAPE" && resolvePart1EndingRule(endingMatrix, (condition) => checkConditions([condition], mirrorWithCollapse)).usedFallback === false);

// r213 (USER-20261118-P1-R213-ENDING-PRIORITY-55): ashen escape has priority 55, the lowest of the five, so another ending whose own conditions hold beats it
// even when strain >= 7 and the companion is dead.
const ashenPriority = Number(endingMatrix.find((rule) => rule.ending_id === "P1_END_ASHEN_ESCAPE")?.priority);
check("r213: 잿빛 탈출 priority 55, 다른 네 결말 priority 보다 낮다", ashenPriority === 55 && endingMatrix.filter((rule) => rule.ending_id !== "P1_END_ASHEN_ESCAPE").every((rule) => Number(rule.priority) > ashenPriority));
const controlledWithCollapse = state({
  stats: { "route.control": "lock", "route.truth": "silence", "route.strain": 9 },
  flags: { ...COMPLETE_EVIDENCE, ch05_kim_ara_alive: false },
});
check("r213: 긴장 9 AND 동행 사망이어도 잠금+침묵 조건이 맞으면 통제된 통로(60 > 55)", selectPart1Ending(controlledWithCollapse, endingMatrix).endingId === "P1_END_CONTROLLED_PASSAGE");

const smugglerWithoutAra = state({
  stats: { "route.underworld": "forge", "route.control": "bypass" },
  flags: { ...COMPLETE_EVIDENCE, ch05_kim_ara_alive: false },
});
const smugglerWithCollapse = state({
  stats: { "route.underworld": "forge", "route.control": "bypass", "route.truth": "silence", "route.strain": 8 },
  flags: { ...COMPLETE_EVIDENCE, ch05_kim_ara_alive: false },
});
check("r213: 긴장 8 AND 동행 사망이어도 위조+우회+침묵 조건이 맞으면 밀수 조류(70 > 55)", selectPart1Ending(smugglerWithCollapse, endingMatrix).endingId === "P1_END_SMUGGLER_TIDE");
check("r221: 위조+우회만 있고 침묵이 없으면 밀수 조류 조건은 안 맞지만 사람·회선·위조 조건이 맞아 가장 가까운 결말이 된다", selectPart1Ending(smugglerWithoutAra, endingMatrix).endingId === "P1_END_SMUGGLER_TIDE" && selectPart1Ending(smugglerWithoutAra, endingMatrix).basis === "closest");

const staleBundleTrue = state({
  stats: { "route.truth": "truth", "route.compassion": "rescue", "route.control": "bypass" },
  flags: { ...COMPLETE_EVIDENCE, part1_evidence_ch02: false, part1_evidence_bundle_complete: true, part1_hidden_evidence_ch05: false, ch05_kim_ara_alive: true },
});
check("stale bundle=true보다 CH01~04 원본 증거가 우선(은닉 증거 없음 → 거울의 증언 조건 미충족, 가장 가까운 결말)", selectPart1Ending(staleBundleTrue, endingMatrix).endingId === "P1_END_MIRROR_WITNESS" && selectPart1Ending(staleBundleTrue, endingMatrix).basis === "closest");

const staleBundleFalse = state({
  stats: { "route.truth": "truth", "route.compassion": "rescue", "route.control": "bypass" },
  flags: { ...COMPLETE_EVIDENCE, part1_evidence_bundle_complete: false, part1_hidden_evidence_ch05: true, ch05_kim_ara_alive: true },
});
check("stale bundle=false여도 CH01~04 원본 증거가 완성되면 거울의 증언", selectPart1Ending(staleBundleFalse, endingMatrix).endingId === "P1_END_MIRROR_WITNESS");

const direct = resolvePart1EndingRule(
  endingMatrix,
  (condition) => checkConditions([condition], {
    ...priorityState,
    flags: { ...priorityState.flags, part1_evidence_bundle_complete: true }
  })
);
check("공용 resolver도 우선 규칙을 반환", direct.rule?.ending_id === "P1_END_MIRROR_WITNESS" && !direct.usedFallback);

// r221: the 512 semantic paths of the distribution authority under the shipped resolver: every ending at least 5 %, none above 40 %, at most 40 paths on the default ending.
{
  const authority = JSON.parse(readFileSync(resolve("docs/ops/PART1_SEMANTIC_PATH_DISTRIBUTION_AUTHORITY.json"), "utf8")) as { canonicalization: { axes: Array<{ key: string; domain: Array<string | boolean> }> } };
  const axes = authority.canonicalization.axes;
  const counts: Record<string, number> = {};
  let defaults = 0;
  let total = 0;
  const walkAxes = (index: number, values: Record<string, string | boolean>): void => {
    if (index < axes.length) { for (const value of axes[index].domain) walkAxes(index + 1, { ...values, [axes[index].key]: value }); return; }
    const pathState = state({
      stats: { "route.strain": values["route.strain_bucket"] === "gte7" ? 7 : 6, "route.truth": String(values["route.truth"]), "route.compassion": String(values["route.compassion"]), "route.control": String(values["route.control"]), "route.underworld": String(values["route.underworld"]) },
      flags: { part1_evidence_bundle_complete: values.part1_evidence_bundle_complete === true, part1_hidden_evidence_ch05: values.part1_hidden_evidence_ch05 === true, ch05_kim_ara_alive: values.ch05_kim_ara_alive === true, ch05_data_first: values.ch05_data_first === true },
    });
    const resolved = resolvePart1EndingRule(endingMatrix, (condition) => checkConditions([condition], pathState));
    counts[resolved.rule!.ending_id] = (counts[resolved.rule!.ending_id] ?? 0) + 1;
    if (resolved.basis === "default") defaults += 1;
    total += 1;
  };
  walkAxes(0, {});
  check("r221: 의미 경로 512개가 모두 결말을 받는다", total === 512 && Object.values(counts).reduce((sum, value) => sum + value, 0) === 512);
  check("r221: 결말마다 5% 이상, 어느 결말도 40% 이하", endingMatrix.every((rule) => (counts[rule.ending_id] ?? 0) * 100 >= 512 * 5 && (counts[rule.ending_id] ?? 0) * 100 <= 512 * 40), JSON.stringify(counts));
  check("r221: 기본 결말로 떨어지는 경로가 40개 이하", defaults <= 40, String(defaults));
}

const valid = new Set(endingMatrix.map((rule) => rule.ending_id));
check("대표 상태 전체가 유효한 결말과 충분한 설명을 반환", REACH.every(([, fixture]) => {
  const verdict = selectPart1Ending(state(fixture), endingMatrix);
  return valid.has(verdict.endingId) && verdict.reasons.length >= 4;
}));

console.log(`Part 1 엔딩 테스트: ${passed}건 통과, ${failures.length}건 실패`);
for (const failure of failures) console.log(`  실패 — ${failure}`);
if (failures.length) process.exitCode = 1;
