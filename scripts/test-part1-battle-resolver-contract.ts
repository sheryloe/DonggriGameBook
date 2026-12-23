import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ENCOUNTER_PATTERNS, type EncounterPattern, type LoadoutBonus } from "../apps/part1/src/utils/encounterPatterns";
import { eligibleEncounterPatterns, previewEncounterPattern, resolveEncounterPattern, type EncounterOutcomePreview, type EncounterPatternPreview, type EncounterResolution, type EncounterResolutionContext, type PatternOutcome } from "../apps/part1/src/utils/encounterResolver";

const negative = process.argv.find((arg) => arg.startsWith("--self-test-")) ?? null;
const loadout: LoadoutBonus = {
  weaponChance: 0.1,
  armorReduction: 8,
  utilityChance: 0.1,
  medicalChance: 0.1,
  sacrificeItemId: "itm_ration_bar",
  sacrificeItemLabel: "압축 식량바",
  mainHandItemId: "itm_service_pistol",
  mainHandAmmoItemId: "itm_ammo_9mm",
  labels: ["권총", "보호구", "의료 도구"],
};

const fixtures: EncounterResolutionContext[] = [
  { chapterId: "CH01", enemyGroupId: "editing_broadcast_boss", isBoss: true, isHumanThreat: false, observedBonus: 0.12, noise: 48, pressurePercent: 72, injury: 36, infection: 22, loadout },
  { chapterId: "CH02", enemyGroupId: "sluice_water_boss", isBoss: true, isHumanThreat: false, observedBonus: 0.12, noise: 86, pressurePercent: 78, injury: 42, infection: 31, loadout },
  { chapterId: "CH03", enemyGroupId: "garden_glass_boss", isBoss: true, isHumanThreat: false, observedBonus: 0.12, noise: 52, pressurePercent: 69, injury: 30, infection: 26, loadout },
  { chapterId: "CH04", enemyGroupId: "picker_rail_boss", isBoss: true, isHumanThreat: false, observedBonus: 0.12, noise: 61, pressurePercent: 74, injury: 46, infection: 18, loadout },
  { chapterId: "CH05", enemyGroupId: "mirror_lines_boss", isBoss: true, isHumanThreat: false, observedBonus: 0.12, noise: 77, pressurePercent: 82, injury: 49, infection: 45, loadout },
  { chapterId: "CH03", enemyGroupId: "human_raider", isBoss: false, isHumanThreat: true, observedBonus: 0, noise: 34, pressurePercent: 58, injury: 40, infection: 12, loadout },
  { chapterId: "CH01", enemyGroupId: "erosion_basic", isBoss: false, isHumanThreat: false, observedBonus: 0, noise: 28, pressurePercent: 55, injury: 24, infection: 16, loadout },
];

function sameDeltas(left: object, right: object): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function previewMatchesApplied(preview: EncounterOutcomePreview, low: EncounterResolution, high: EncounterResolution): boolean {
  return preview.outcome === low.outcome
    && low.outcome === high.outcome
    && preview.pressureRelief[0] === low.pressureRelief
    && preview.pressureRelief[1] === high.pressureRelief
    && sameDeltas(preview.exposureStatDeltas, low.exposureStatDeltas)
    && sameDeltas(preview.statDeltas, low.statDeltas)
    && sameDeltas(preview.stateOutcome, low.stateOutcome)
    && preview.bossProfile === low.bossProfile
    && preview.bossNote === low.bossNote
    && preview.fatalChance === low.fatalChance;
}

function branch(preview: EncounterPatternPreview, outcome: PatternOutcome): EncounterOutcomePreview {
  return outcome === "success" ? preview.success : outcome === "partial" ? preview.partial : preview.failure;
}

function applied(pattern: EncounterPattern, context: EncounterResolutionContext, outcome: PatternOutcome, relief: number): EncounterResolution {
  return resolveEncounterPattern(pattern, context, { outcome: 0, relief, fatal: 0.999999 }, outcome);
}

function harmValue(preview: EncounterOutcomePreview, key: "injury" | "infection" | "noise" | "mental" | "stamina"): number {
  const value = preview.statDeltas[key] ?? 0;
  return key === "mental" || key === "stamina" ? Math.max(0, -value) : Math.max(0, value);
}

function dominates(left: EncounterPatternPreview, right: EncounterPatternPreview): boolean {
  const comparisons = [
    left.chance - right.chance,
    left.success.pressureRelief[0] - right.success.pressureRelief[0],
    left.success.pressureRelief[1] - right.success.pressureRelief[1],
    left.partial.pressureRelief[0] - right.partial.pressureRelief[0],
    left.partial.pressureRelief[1] - right.partial.pressureRelief[1],
    right.baseStaminaCost - left.baseStaminaCost,
    ...(["partial", "failure"] as const).flatMap((outcome) => (["injury", "infection", "noise", "mental", "stamina"] as const).map((key) => harmValue(right[outcome], key) - harmValue(left[outcome], key))),
  ];
  return comparisons.every((value) => value >= -1e-9) && comparisons.some((value) => value > 1e-9);
}

function sameTacticalRole(left: EncounterPattern, right: EncounterPattern): boolean {
  const leftTags = [...left.tags].sort().join("|");
  const rightTags = [...right.tags].sort().join("|");
  const leftState = JSON.stringify([left.id === "wrap_wound", left.id === "sacrifice_pack", Boolean(left.bossProfile)]);
  const rightState = JSON.stringify([right.id === "wrap_wound", right.id === "sacrifice_pack", Boolean(right.bossProfile)]);
  return leftTags === rightTags && leftState === rightState;
}

if (negative === "--self-test-display-drift") {
  const pattern = ENCOUNTER_PATTERNS.find((row) => row.id === "shadow_pass")!;
  const context = fixtures[0];
  const preview = structuredClone(previewEncounterPattern(pattern, context));
  preview.partial.exposureStatDeltas.injury = (preview.partial.exposureStatDeltas.injury ?? 0) + 1;
  assert.equal(previewMatchesApplied(preview.partial, applied(pattern, context, "partial", 0), applied(pattern, context, "partial", 0.999999)), false);
  console.log("[part1-battle-resolver] PASS negative=displayed-versus-applied-drift-rejected");
  process.exit(0);
}

if (negative === "--self-test-dominated-pattern") {
  const strong = structuredClone(previewEncounterPattern(ENCOUNTER_PATTERNS[0], fixtures[6]));
  const weak = structuredClone(strong);
  weak.patternId = "synthetic_dominated";
  weak.chance -= 0.1;
  weak.success.pressureRelief = [Math.max(0, weak.success.pressureRelief[0] - 2), Math.max(0, weak.success.pressureRelief[1] - 2)];
  weak.baseStaminaCost += 2;
  weak.failure.statDeltas.injury = (weak.failure.statDeltas.injury ?? 0) + 2;
  assert.equal(dominates(strong, weak), true);
  console.log("[part1-battle-resolver] PASS negative=dominated-pattern-rejected");
  process.exit(0);
}

assert.equal(negative, null, "unknown negative fixture");
let branchChecks = 0;
let bossCostChecks = 0;
const dominanceFindings: string[] = [];
for (const context of fixtures) {
  const contextKey = `${context.chapterId ?? ""} ${context.enemyGroupId}`.toLowerCase();
  const eligible = eligibleEncounterPatterns(context.chapterId, true, context.loadout, contextKey, context.injury, context.infection);
  const previews = eligible.map((pattern) => ({ pattern, preview: previewEncounterPattern(pattern, context) }));
  for (const { pattern, preview } of previews) {
    for (const outcome of ["success", "partial", "failure"] as const) {
      assert.equal(previewMatchesApplied(branch(preview, outcome), applied(pattern, context, outcome, 0), applied(pattern, context, outcome, 0.999999)), true, `${context.enemyGroupId}:${pattern.id}:${outcome}:displayed-applied drift`);
      branchChecks += 1;
    }
    if (context.isBoss && (preview.partial.bossProfile || preview.failure.bossProfile)) {
      assert.ok(preview.partial.bossProfile && preview.failure.bossProfile, `${pattern.id}: boss cost must surface on partial and failure`);
      bossCostChecks += 1;
    }
  }
  for (const left of previews) for (const right of previews) {
    if (left.pattern.id !== right.pattern.id && sameTacticalRole(left.pattern, right.pattern) && dominates(left.preview, right.preview)) dominanceFindings.push(`${context.enemyGroupId}:${left.pattern.id}>${right.pattern.id}`);
  }
}

const battleSource = readFileSync("apps/part1/src/screens/BattleScreen.tsx", "utf8");
assert.match(battleSource, /previewEncounterPattern\(pattern, resolutionContext\)/u);
assert.match(battleSource, /resolveEncounterPattern\(pattern, resolutionContext/u);
assert.doesNotMatch(battleSource, /function\s+(?:bossAdjustedExposure|exposureLabel|applyExposure|rollFatalOutcome)\b/u);
// r70 folded the partial-outcome chip into the card's hover title; the partial cost must still reach the player, and
// since r83 it is also read out to screen readers inside the card.
assert.match(battleSource, /부분 성공: \$\{outcomeCostLabel\(preview\.partial(?:, maxThreatPressure(?:, threatPressure)?)?\)\}/u); // r221: r219 added the pressure-now argument to the card title
assert.match(battleSource, /className="sr-only">\{`실패 시 전체: /u);
assert.match(battleSource, /보스 반영/u);
assert.deepEqual(dominanceFindings, [], `dominated encounter options: ${dominanceFindings.join(", ")}`);

console.log(`[part1-battle-resolver] PASS patterns=${ENCOUNTER_PATTERNS.length} fixtures=${fixtures.length} branches=${branchChecks} boss-costs=${bossCostChecks} dominance=0 displayed-applied=exact`);
