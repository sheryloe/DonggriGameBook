#!/usr/bin/env node
/**
 * T-006: repair P1 encounter observation reachability and the two known
 * state-truth gaps (wrap_wound and sacrifice_pack).
 *
 * Plan:  node scripts/ops-part1-encounter-patterns.mjs
 * Apply: node scripts/ops-part1-encounter-patterns.mjs --apply --confirm-part1-encounter-patterns
 */

import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-13\p1-encounter-agency\ops-attempts\patterns`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-encounter-patterns");
const TEST_RELATIVE = "scripts/test-part1-encounter-pattern-contract.ts";
const TARGETS = [
  { relative: "apps/part1/src/utils/encounterPatterns.ts", sha256: "da70d0328ff68b5805e3d19f26bdd7de5c5a8a8a14b92aa7536b7429b6a0bf9c" },
  { relative: "apps/part1/src/utils/encounterResolver.ts", sha256: "8642b919c91f9d62ca80b59b0013cbafcfb3fdc98a7d1cc339391df496479722" },
  { relative: "apps/part1/src/screens/BattleScreen.tsx", sha256: "1cd296477e7e35d6670dc4b250725241f6e7813932c5868675849b053aa0d199" },
];

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function attemptId() {
  return `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
}

function replaceExact(source, expected, replacement, label) {
  if (source.includes(replacement)) return source;
  const occurrences = source.split(expected).length - 1;
  if (occurrences !== 1) throw new Error(`authority_drift:${label}:occurrences=${occurrences}`);
  return source.replace(expected, replacement);
}

const sources = TARGETS.map((target) => {
  const path = resolve(ROOT, target.relative);
  const rawBuffer = readFileSync(path);
  const currentSha256 = sha256(rawBuffer);
  if (currentSha256 !== target.sha256) throw new Error(`source_hash_drift:${target.relative}:${target.sha256}:${currentSha256}`);
  const raw = rawBuffer.toString("utf8");
  return { ...target, path, raw, nextRaw: raw };
});

const patterns = sources.find((entry) => entry.relative.endsWith("encounterPatterns.ts"));
patterns.nextRaw = replaceExact(
  patterns.nextRaw,
  "  medicalChance: number;\n  labels: string[];",
  "  medicalChance: number;\n  sacrificeItemId?: string;\n  sacrificeItemLabel?: string;\n  labels: string[];",
  "loadout-sacrifice-contract",
);
patterns.nextRaw = replaceExact(
  patterns.nextRaw,
  'pattern("wrap_wound", "상처를 묶고 버틴다", "지금 움직이기보다 출혈과 오염을 먼저 줄인다."',
  'pattern("wrap_wound", "상처를 묶고 버틴다", "성공하면 부상 8과 감염·오염 3을 낮추고, 부분 성공이면 부상 3과 감염·오염 1을 낮춘다."',
  "wrap-wound-preview-truth",
);
patterns.nextRaw = replaceExact(
  patterns.nextRaw,
  'pattern("sacrifice_pack", "가방을 미끼로 놓고 빠진다", "물자를 잃을 수 있지만 몸은 비껴 간다."',
  'pattern("sacrifice_pack", "가방을 미끼로 놓고 빠진다", "퀘스트 물품이 아닌 가방 물자 1개를 실제 미끼로 내주고 큰 거리를 번다."',
  "sacrifice-pack-preview-truth",
);
patterns.nextRaw = replaceExact(
  patterns.nextRaw,
  '"[노출] 핀이 끝까지 들어가기 전에 레일이 다시 움직였다.", false, { bossProfile: "picker"',
  '"[노출] 핀이 끝까지 들어가기 전에 레일이 다시 움직였다.", true, { bossProfile: "picker"',
  "picker-unlocks-after-observation",
);

const resolver = sources.find((entry) => entry.relative.endsWith("encounterResolver.ts"));
resolver.nextRaw = replaceExact(
  resolver.nextRaw,
  'import { ENCOUNTER_PATTERNS, type BossProfile, type EncounterPattern, type LoadoutBonus } from "./encounterPatterns";',
  'import { ENCOUNTER_PATTERNS, type BossProfile, type EncounterPattern, type LoadoutBonus } from "./encounterPatterns";\n\nexport const BASE_OBSERVATION_PATTERN_IDS = ["watch_cycle", "listen_direction"] as const;\nconst BASE_OBSERVATION_PATTERN_SET = new Set<string>(BASE_OBSERVATION_PATTERN_IDS);\nconst SACRIFICE_CATEGORIES = new Set(["ammo", "barter", "consumable", "crafting", "utility"]);\n\ntype InventoryEntry = { item_id: string; quantity: number };\ntype InventoryCatalogItem = { name_ko?: string; category?: string; value?: number };\ntype PatternOutcome = "success" | "partial" | "failure";\n\nexport interface EncounterPatternStateOutcome {\n  statDeltas: Partial<Record<"injury" | "infection" | "contamination", number>>;\n  consumeSacrifice: boolean;\n}',
  "resolver-contract-types",
);
resolver.nextRaw = replaceExact(
  resolver.nextRaw,
  'export function survivalLoadoutBonus(inventory: Array<{ item_id: string; quantity: number }>): LoadoutBonus {',
  'export function survivalLoadoutBonus(inventory: InventoryEntry[], itemLookup: (itemId: string) => InventoryCatalogItem | undefined = () => undefined): LoadoutBonus {',
  "loadout-item-lookup",
);
resolver.nextRaw = replaceExact(
  resolver.nextRaw,
  "  return {\n    weaponChance: Math.min(0.22, weapon),\n    armorReduction: Math.min(22, armor),\n    utilityChance: Math.min(0.2, utility),\n    medicalChance: Math.min(0.22, medical),\n    labels: [...labels],\n  };",
  `  const sacrifice = inventory
    .filter((entry) => Number(entry.quantity ?? 0) > 0)
    .map((entry) => ({ entry, item: itemLookup(entry.item_id) }))
    .filter(({ item }) => item?.category && SACRIFICE_CATEGORIES.has(item.category))
    .sort((left, right) => Number(left.item?.value ?? 0) - Number(right.item?.value ?? 0) || left.entry.item_id.localeCompare(right.entry.item_id))[0];

  return {
    weaponChance: Math.min(0.22, weapon),
    armorReduction: Math.min(22, armor),
    utilityChance: Math.min(0.2, utility),
    medicalChance: Math.min(0.22, medical),
    sacrificeItemId: sacrifice?.entry.item_id,
    sacrificeItemLabel: sacrifice?.item?.name_ko,
    labels: [...labels],
  };`,
  "loadout-sacrifice-selection",
);
resolver.nextRaw = replaceExact(
  resolver.nextRaw,
  '  if (pattern.id === "wrap_wound" && input.injury < 8 && input.infection < 8 && input.loadout.medicalChance <= 0) return false;',
  '  if (pattern.id === "wrap_wound" && input.injury < 8 && input.infection < 8) return false;\n  if (pattern.id === "sacrifice_pack" && !input.loadout.sacrificeItemId) return false;',
  "truth-pattern-eligibility",
);
resolver.nextRaw = replaceExact(
  resolver.nextRaw,
  "export function pickEncounterPatterns(chapterId: string | null, frameTone: string, isObserved: boolean, loadout: LoadoutBonus, contextKey: string, injury: number, infection: number): EncounterPattern[] {\n  const selected: EncounterPattern[] = [];\n  const profile = bossProfileForContext(chapterId, contextKey);\n  const baseVisible = (pattern: EncounterPattern) => isObserved || !pattern.observedAfterUse;\n  let pool = ENCOUNTER_PATTERNS\n    .filter(baseVisible)\n    .filter((pattern) => isPatternEligible(pattern, { chapterId, contextKey, injury, infection, loadout }));",
  `export function eligibleEncounterPatterns(chapterId: string | null, isObserved: boolean, loadout: LoadoutBonus, contextKey: string, injury: number, infection: number): EncounterPattern[] {
  return ENCOUNTER_PATTERNS
    .filter((pattern) => BASE_OBSERVATION_PATTERN_SET.has(pattern.id) || isObserved || !pattern.observedAfterUse)
    .filter((pattern) => isPatternEligible(pattern, { chapterId, contextKey, injury, infection, loadout }));
}

export function encounterPatternStateOutcome(patternId: string, outcome: PatternOutcome): EncounterPatternStateOutcome {
  if (patternId === "wrap_wound" && outcome === "success") {
    return { statDeltas: { injury: -8, infection: -3, contamination: -3 }, consumeSacrifice: false };
  }
  if (patternId === "wrap_wound" && outcome === "partial") {
    return { statDeltas: { injury: -3, infection: -1, contamination: -1 }, consumeSacrifice: false };
  }
  return { statDeltas: {}, consumeSacrifice: patternId === "sacrifice_pack" && outcome !== "failure" };
}

export function pickEncounterPatterns(chapterId: string | null, frameTone: string, isObserved: boolean, loadout: LoadoutBonus, contextKey: string, injury: number, infection: number): EncounterPattern[] {
  const selected: EncounterPattern[] = [];
  const profile = bossProfileForContext(chapterId, contextKey);
  const baseVisible = (pattern: EncounterPattern) => BASE_OBSERVATION_PATTERN_SET.has(pattern.id) || isObserved || !pattern.observedAfterUse;
  let pool = eligibleEncounterPatterns(chapterId, isObserved, loadout, contextKey, injury, infection);

  if (!isObserved) {
    for (const observationId of BASE_OBSERVATION_PATTERN_IDS) {
      const observation = pool.find((pattern) => pattern.id === observationId);
      if (observation) selected.push(observation);
    }
    pool = pool.filter((pattern) => !BASE_OBSERVATION_PATTERN_SET.has(pattern.id));
  }`,
  "observation-reachability",
);
resolver.nextRaw = replaceExact(
  resolver.nextRaw,
  "  if (profile) {",
  "  if (profile && isObserved) {",
  "boss-pattern-after-observation",
);

const screen = sources.find((entry) => entry.relative.endsWith("BattleScreen.tsx"));
screen.nextRaw = replaceExact(
  screen.nextRaw,
  'import { chancePercent, chapterEncounterHint, fatalOutcomeChance, pickEncounterPatterns, randomInt, resolvePatternChance, survivalLoadoutBonus } from "../utils/encounterResolver";',
  'import { chancePercent, chapterEncounterHint, encounterPatternStateOutcome, fatalOutcomeChance, pickEncounterPatterns, randomInt, resolvePatternChance, survivalLoadoutBonus } from "../utils/encounterResolver";',
  "screen-outcome-import",
);
screen.nextRaw = replaceExact(
  screen.nextRaw,
  "function patternChips(pattern: EncounterPattern, chance: number, isHumanThreat: boolean, armorReduction: number): Array<{ label: string; value: string }> {\n  return [\n    { label: \"성공\", value: `${chancePercent(chance)}%` },\n    { label: \"확보\", value: `거리 ${pattern.relief[0]}-${pattern.relief[1]}` },\n    { label: \"소모\", value: `기력 ${pattern.staminaCost}` },\n    { label: \"실패\", value: exposureLabel(pattern, isHumanThreat, armorReduction) },\n  ];\n}",
  [
    'function patternChips(pattern: EncounterPattern, chance: number, isHumanThreat: boolean, armorReduction: number, sacrificeItemLabel?: string): Array<{ label: string; value: string }> {',
    '  const chips = [',
    '    { label: "성공", value: `${chancePercent(chance)}%` },',
    '    { label: "확보", value: `거리 ${pattern.relief[0]}-${pattern.relief[1]}` },',
    '    { label: "소모", value: `기력 ${pattern.staminaCost}` },',
    '    { label: "실패", value: exposureLabel(pattern, isHumanThreat, armorReduction) },',
    '  ];',
    '  if (pattern.id === "wrap_wound") chips.splice(3, 0, { label: "회복", value: "성공 부상 8·감염 3" });',
    '  if (pattern.id === "sacrifice_pack" && sacrificeItemLabel) chips.splice(3, 0, { label: "미끼", value: `${sacrificeItemLabel} 1` });',
    '  return chips;',
    '}',
  ].join("\n"),
  "truth-pattern-chips",
);
screen.nextRaw = replaceExact(
  screen.nextRaw,
  "  const { battleState, stats, inventory, currentChapterId, currentNodeId, currentEventId, updateStat, addBattleLog, updateThreatPressure } = useGameStore();",
  "  const { battleState, stats, inventory, currentChapterId, currentNodeId, currentEventId, updateStat, addBattleLog, updateThreatPressure, removeInventoryItem } = useGameStore();",
  "screen-remove-inventory",
);
screen.nextRaw = replaceExact(
  screen.nextRaw,
  "  const loadout = useMemo(() => survivalLoadoutBonus(inventory), [inventory]);",
  "  const loadout = useMemo(() => survivalLoadoutBonus(inventory, (itemId) => contentLoader.getItem(itemId)), [inventory]);",
  "screen-loadout-catalog",
);
screen.nextRaw = replaceExact(
  screen.nextRaw,
  "  const rerollPatterns = () => {\n    window.setTimeout(() => setPatternRoll((value) => value + 1), 120);\n  };\n\n  const handlePattern = (pattern: EncounterPattern) => {",
  [
    '  const rerollPatterns = () => {',
    '    window.setTimeout(() => setPatternRoll((value) => value + 1), 120);',
    '  };',
    '',
    '  const applyPatternStateOutcome = (pattern: EncounterPattern, outcome: "success" | "partial") => {',
    '    const stateOutcome = encounterPatternStateOutcome(pattern.id, outcome);',
    '    for (const [key, delta] of Object.entries(stateOutcome.statDeltas)) {',
    '      if (delta) updateStat(key, delta);',
    '    }',
    '    if (pattern.id === "wrap_wound" && Object.keys(stateOutcome.statDeltas).length > 0) {',
    '      const label = outcome === "success" ? "부상 -8 / 감염·오염 -3" : "부상 -3 / 감염·오염 -1";',
    '      addBattleLog(`[응급 처치 반영] ${label}.`);',
    '      addPopup(outcome === "success" ? "상처 안정" : "임시 지혈", "distance");',
    '    }',
    '    if (stateOutcome.consumeSacrifice && loadout.sacrificeItemId) {',
    '      removeInventoryItem(loadout.sacrificeItemId, 1);',
    '      addBattleLog(`[미끼 소모] ${loadout.sacrificeItemLabel ?? loadout.sacrificeItemId} 1개를 실제로 내줬다.`);',
    '      addPopup("물자 -1", "risk");',
    '    }',
    '  };',
    '',
    '  const handlePattern = (pattern: EncounterPattern) => {',
  ].join("\n"),
  "screen-apply-state-outcome",
);
screen.nextRaw = replaceExact(
  screen.nextRaw,
  "    if (fullSuccess) {\n      addBattleLog(`${pattern.successLog} 성공률 ${chancePercent(chance)}%.`);\n      if (pattern.observedAfterUse) setIsObserved(true);",
  "    if (fullSuccess) {\n      addBattleLog(`${pattern.successLog} 성공률 ${chancePercent(chance)}%.`);\n      applyPatternStateOutcome(pattern, \"success\");\n      if (pattern.observedAfterUse) setIsObserved(true);",
  "screen-success-state-outcome",
);
screen.nextRaw = replaceExact(
  screen.nextRaw,
  "      addBattleLog(`${pattern.partialLog} 성공률 ${chancePercent(chance)}%.`);\n      if (pattern.observedAfterUse) setIsObserved(true);",
  "      addBattleLog(`${pattern.partialLog} 성공률 ${chancePercent(chance)}%.`);\n      applyPatternStateOutcome(pattern, \"partial\");\n      if (pattern.observedAfterUse) setIsObserved(true);",
  "screen-partial-state-outcome",
);
screen.nextRaw = replaceExact(
  screen.nextRaw,
  "              const chips = patternChips(pattern, patternChance(pattern), isHumanThreat, loadout.armorReduction);",
  "              const chips = patternChips(pattern, patternChance(pattern), isHumanThreat, loadout.armorReduction, loadout.sacrificeItemLabel);",
  "screen-truth-chips-call",
);

const testSource = `import assert from "node:assert/strict";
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
  for (const observationId of BASE_OBSERVATION_PATTERN_IDS) assert.ok(before.includes(observationId), chapterId + " must offer " + observationId + " before observation");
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
const lookup = (itemId: string) => itemId === "itm_dokdo_signal_auth" ? { name_ko: "독도 인증값", category: "quest", value: 0 } : { name_ko: "압축 식량바", category: "consumable", value: 12 };
const loadout = survivalLoadoutBonus(inventory, lookup);
assert.equal(loadout.sacrificeItemId, "itm_ration_bar", "quest item must never be selected as the sacrifice");
assert.equal(loadout.sacrificeItemLabel, "압축 식량바");
const noSacrifice = { ...bare };
assert.ok(!eligibleEncounterPatterns("CH03", true, noSacrifice, "ch03 garden glass boss", 30, 30).some((pattern) => pattern.id === "sacrifice_pack"));
assert.ok(!eligibleEncounterPatterns("CH03", true, equipped, "ch03 garden glass boss", 0, 0).some((pattern) => pattern.id === "wrap_wound"));

console.log("[part1-encounter-pattern-contract] PASS patterns=28 base-observation=2 boss-after-observation=5 truth-gaps=2 quest-sacrifice=blocked");
`;

const testPath = resolve(ROOT, TEST_RELATIVE);
if (existsSync(testPath)) throw new Error(`created_target_already_exists:${TEST_RELATIVE}`);

const changed = sources.filter((entry) => entry.raw !== entry.nextRaw);
if (changed.length !== TARGETS.length) throw new Error(`unexpected_changed_file_count:${changed.length}`);
if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-encounter-patterns");

let backupDir = null;
if (APPLY) {
  backupDir = join(BACKUP_ROOT, attemptId());
  mkdirSync(backupDir, { recursive: true });
  const manifestFiles = [];
  for (const entry of changed) {
    const backup = join(backupDir, "files", ...entry.relative.split("/"));
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(entry.path, backup);
    const backupSha256 = sha256(readFileSync(backup));
    if (backupSha256 !== entry.sha256) throw new Error(`backup_hash_mismatch:${entry.relative}`);
    manifestFiles.push({ relative: entry.relative, operation: "modify", bytes: readFileSync(entry.path).byteLength, source: entry.path, backup, beforeSha256: entry.sha256, backupSha256 });
  }
  manifestFiles.push({ relative: TEST_RELATIVE, operation: "create", bytes: 0, source: testPath, backup: null, beforeSha256: null, backupSha256: null });
  writeFileSync(join(backupDir, "manifest.prechange.json"), `${JSON.stringify({ schema: "donggrol.p1_encounter_patterns.v1", status: "backed-up-prechange", files: manifestFiles }, null, 2)}\n`, "utf8");
  for (const entry of changed) writeFileSync(entry.path, entry.nextRaw, "utf8");
  writeFileSync(testPath, testSource, "utf8");
  for (const item of manifestFiles) item.afterSha256 = sha256(readFileSync(item.source));
  writeFileSync(join(backupDir, "manifest.json"), `${JSON.stringify({ schema: "donggrol.p1_encounter_patterns.v1", status: "applied", files: manifestFiles }, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify({
  schema: "donggrol.p1_encounter_patterns.v1",
  mode: APPLY ? "apply" : "plan",
  pass: true,
  exactModifyCount: changed.length,
  exactCreateCount: 1,
  exactModifyBytes: changed.reduce((total, entry) => total + Buffer.byteLength(entry.raw), 0),
  changedFiles: [
    ...changed.map((entry) => ({ relative: entry.relative, operation: "modify", beforeSha256: entry.sha256, afterSha256: sha256(Buffer.from(entry.nextRaw, "utf8")) })),
    { relative: TEST_RELATIVE, operation: "create", beforeSha256: null, afterSha256: sha256(Buffer.from(testSource, "utf8")) },
  ],
  backupDir,
}, null, 2));
