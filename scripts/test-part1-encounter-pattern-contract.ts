import assert from "node:assert/strict";
import { ENCOUNTER_PATTERNS, type LoadoutBonus } from "../apps/part1/src/utils/encounterPatterns";
import { BASE_OBSERVATION_PATTERN_IDS, eligibleEncounterPatterns, encounterPatternStateOutcome, pickEncounterPatterns, survivalLoadoutBonus } from "../apps/part1/src/utils/encounterResolver";

const bare: LoadoutBonus = { weaponChance: 0, armorReduction: 0, utilityChance: 0, medicalChance: 0, labels: [] };
const equipped: LoadoutBonus = { weaponChance: 0.1, armorReduction: 8, utilityChance: 0.1, medicalChance: 0.1, sacrificeItemId: "itm_ration_bar", sacrificeItemLabel: "압축 식량바", labels: [] };
assert.equal(ENCOUNTER_PATTERNS.length, 28, "encounter inventory drift");

const profiles = [
  ["CH01", "ch01 broadcast editing boss", "edit_static_cut"],
  ["CH02", "ch02 sluice water boss", "sluice_listen_hold"],
  ["CH03", "ch03 garden glass boss", "glass_reflection_fold"],
  ["CH04", "ch04 picker rail boss", "picker_rail_lock"],
  ["CH05", "ch05 mirror server boss", "mirror_blind_spot"],
] as const;

for (const [chapterId, contextKey, bossPatternId] of profiles) {
  const before = pickEncounterPatterns(chapterId, "encounter", false, equipped, contextKey, 20, 20).map((pattern) => pattern.id);
  assert.equal(before.filter((id) => BASE_OBSERVATION_PATTERN_IDS.includes(id as typeof BASE_OBSERVATION_PATTERN_IDS[number])).length, 1, chapterId + " must offer exactly one context observation before observation");
  assert.ok(!before.includes(bossPatternId), chapterId + " boss response must stay hidden before observation");
  const after = pickEncounterPatterns(chapterId, "encounter", true, equipped, contextKey, 20, 20).map((pattern) => pattern.id);
  assert.ok(after.includes(bossPatternId), chapterId + " must offer " + bossPatternId + " after observation");
}

const contexts = profiles.map(([chapterId, contextKey]) => ({ chapterId, contextKey }));
const reachable = new Set<string>();
for (const { chapterId, contextKey } of contexts) {
  for (const observed of [false, true]) {
    for (const pattern of eligibleEncounterPatterns(chapterId, observed, equipped, contextKey, 30, 30)) reachable.add(pattern.id);
  }
}
assert.deepEqual([...ENCOUNTER_PATTERNS.map((pattern) => pattern.id).filter((id) => !reachable.has(id))], [], "all 28 patterns need a satisfiable fixture");

assert.deepEqual(encounterPatternStateOutcome("wrap_wound", "success"), { statDeltas: { injury: -8, infection: -3, contamination: -3 }, consumeSacrifice: false });
assert.deepEqual(encounterPatternStateOutcome("wrap_wound", "partial"), { statDeltas: { injury: -3, infection: -1, contamination: -1 }, consumeSacrifice: false });
assert.equal(encounterPatternStateOutcome("sacrifice_pack", "success").consumeSacrifice, true);
assert.equal(encounterPatternStateOutcome("sacrifice_pack", "partial").consumeSacrifice, true);
assert.equal(encounterPatternStateOutcome("sacrifice_pack", "failure").consumeSacrifice, false);

const inventory = [{ item_id: "itm_dokdo_signal_auth", quantity: 1 }, { item_id: "itm_ration_bar", quantity: 2 }];
const lookup = (itemId: string) => itemId === "itm_dokdo_signal_auth" ? { name_ko: "독도 인증값", category: "quest", value: 0, runtime_sacrificable: false } : { name_ko: "압축 식량바", category: "consumable", value: 12, runtime_sacrificable: true };
const loadout = survivalLoadoutBonus(inventory, lookup);
assert.equal(loadout.sacrificeItemId, "itm_ration_bar", "quest item must never be selected as the sacrifice");
assert.equal(loadout.sacrificeItemLabel, "압축 식량바");
const noSacrifice = { ...bare };
assert.ok(!eligibleEncounterPatterns("CH03", true, noSacrifice, "ch03 garden glass boss", 30, 30).some((pattern) => pattern.id === "sacrifice_pack"));
assert.ok(!eligibleEncounterPatterns("CH03", true, equipped, "ch03 garden glass boss", 0, 0).some((pattern) => pattern.id === "wrap_wound"));

console.log("[part1-encounter-pattern-contract] PASS patterns=28 base-observation-per-encounter=1 boss-after-observation=5 truth-gaps=2 quest-sacrifice=blocked");
