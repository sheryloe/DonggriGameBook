import assert from "node:assert/strict";
import fs from "node:fs";
import { ENCOUNTER_PATTERNS, type LoadoutBonus } from "../apps/part1/src/utils/encounterPatterns";
import { initialEncounterPressure, PRESSURE_OVERFLOW_RATIO, canAffordEncounterPattern, eligibleEncounterPatterns, previewEncounterPattern, resolveEncounterPattern } from "../apps/part1/src/utils/encounterResolver";

const fixture = process.argv.find((arg) => arg.startsWith("--self-test="))?.split("=")[1] ?? null;
const writeReceipt = process.argv.includes("--write");
const encounters = JSON.parse(fs.readFileSync("private/content/data/encounter_tables.json", "utf8")).encounter_tables
  .filter((row: { encounter_table_id: string }) => /^enc_ch0[1-5]_/u.test(row.encounter_table_id));
const enemies = new Map(JSON.parse(fs.readFileSync("private/content/data/enemy.registry.json", "utf8")).enemies.map((row: { enemy_id: string }) => [row.enemy_id, row]));
const loadout: LoadoutBonus = {
  weaponChance: 0.1,
  armorReduction: 8,
  utilityChance: 0.1,
  medicalChance: 0.1,
  medicalItemId: "itm_firstaid_kit_small",
  medicalItemLabel: "소형 구급함",
  sacrificeItemId: "itm_ration_bar",
  sacrificeItemLabel: "압축 식량바",
  mainHandItemId: "itm_service_pistol",
  mainHandAmmoItemId: "itm_ammo_9mm",
  labels: ["권총", "보호구", "의료 도구"],
};

function next(value: number): number {
  let state = value >>> 0;
  state ^= state << 13;
  state ^= state >>> 17;
  state ^= state << 5;
  return state >>> 0;
}
const unit = (value: number) => (value >>> 0) / 0x1_0000_0000;
const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor((values.length - 1) / 2)];
const p95 = (values: number[]) => [...values].sort((a, b) => a - b)[Math.ceil(values.length * 0.95) - 1];

const rows: Array<{ table: string; kind: "normal" | "boss"; actions: number }> = [];
for (const encounter of encounters) {
  const enemy = enemies.get(encounter.units[0].enemy_id) as { base_stats?: { noise_response?: number }; archetype?: string };
  const basePressure = Number(enemy?.base_stats?.noise_response ?? 12);
  // 2026-10-12 L5 (user: ordinary fights end fast, wrong choices make them longer): tiered start + failure raises pressure.
  const isBoss = encounter.threat_level === "boss";
  const initialPressure = initialEncounterPressure(basePressure, isBoss);
  const chapterId = encounter.encounter_table_id.slice(4, 8).toUpperCase();
  for (let run = 0; run < 1000; run += 1) {
    let seed = next(0x5eedc0de ^ run ^ encounter.encounter_table_id.length * 65537);
    let pressure = initialPressure;
    let stamina = 100;
    let observed = false;
    let actions = 0;
    while (pressure > 0 && actions < 20) {
      const context = { chapterId, enemyGroupId: encounter.encounter_table_id, isBoss, isHumanThreat: false, observedBonus: observed ? 0.12 : 0, noise: 30, pressurePercent: pressure / initialPressure * 100, injury: 20, infection: 15, loadout };
      const eligible = eligibleEncounterPatterns(chapterId, observed, loadout, encounter.encounter_table_id.toLowerCase(), 20, 15)
        .filter((pattern) => canAffordEncounterPattern(pattern, stamina));
      assert.ok(eligible.length > 0, `combat_budget_softlock:${encounter.encounter_table_id}:${run}:${actions}`);
      const selected = eligible.map((pattern) => {
        const preview = previewEncounterPattern(pattern, context);
        const expectedRelief = preview.chance * ((preview.success.pressureRelief[0] + preview.success.pressureRelief[1]) / 2)
          + (1 - preview.chance) * 0.72 * ((preview.partial.pressureRelief[0] + preview.partial.pressureRelief[1]) / 2)
          + (1 - preview.chance) * 0.28 * ((preview.failure.pressureRelief[0] + preview.failure.pressureRelief[1]) / 2);
        return { pattern, expectedRelief };
      }).sort((left, right) => right.expectedRelief - left.expectedRelief || left.pattern.staminaCost - right.pattern.staminaCost)[0].pattern;
      seed = next(seed); const outcome = unit(seed);
      seed = next(seed); const relief = unit(seed);
      seed = next(seed); const fatal = 0.999999;
      const resolution = resolveEncounterPattern(selected, context, { outcome, relief, fatal });
      pressure -= fixture === "slow-relief" ? Math.min(12, resolution.pressureRelief) : resolution.pressureRelief;
      pressure = Math.min(pressure, initialPressure * PRESSURE_OVERFLOW_RATIO);
      stamina = Math.max(0, stamina + Number(resolution.statDeltas.stamina ?? 0));
      if (selected.observedAfterUse && resolution.outcome !== "failure") observed = true;
      actions += 1;
    }
    if (!fixture) assert.ok(pressure <= 0, `combat_budget_unresolved:${encounter.encounter_table_id}:${run}:${actions}`);
    if (pressure > 0) actions = 21;
    rows.push({ table: encounter.encounter_table_id, kind: isBoss ? "boss" : "normal", actions });
  }
}

const normal = rows.filter((row) => row.kind === "normal").map((row) => row.actions);
const boss = rows.filter((row) => row.kind === "boss").map((row) => row.actions);
const result = {
  schema: "donggrol.part1.step14.combat-budget.v1",
  runs: rows.length,
  encounter_tables: encounters.length,
  normal: { runs: normal.length, median: median(normal), p95: p95(normal), max: Math.max(...normal) },
  boss: { runs: boss.length, median: median(boss), p95: p95(boss), max: Math.max(...boss) },
  pass: median(normal) <= 3 && median(boss) <= 4,
};
if (fixture) {
  assert.equal(result.pass, false, `negative_fixture_not_rejected:${fixture}`);
  console.log(JSON.stringify({ fixture, expected_rejected: true, result }, null, 2));
} else {
  assert.equal(result.pass, true, `combat_budget_failed:${JSON.stringify(result)}`);
  if (writeReceipt) {
    fs.mkdirSync("output/part1-step14-combat-budget", { recursive: true });
    fs.writeFileSync("output/part1-step14-combat-budget/latest.json", `${JSON.stringify(result, null, 2)}\n`, "utf8");
  }
  console.log(JSON.stringify(result, null, 2));
}
