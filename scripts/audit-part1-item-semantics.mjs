#!/usr/bin/env node

import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CONFIRM = "--confirm-part1-item-semantics";
const P1_CHAPTERS = new Set(["CH01", "CH02", "CH03", "CH04", "CH05"]);
const EXPECTED_EFFECT_TYPES = [
  "add_noise",
  "clear_stagger",
  "heal",
  "modify_stat:contamination",
  "modify_stat:filter_integrity",
  "modify_stat:hp",
  "reduce_contamination",
  "reduce_heat",
  "restore_battery",
  "restore_filter",
  "temp_resist",
];
const EXPECTED_COUNTS = {
  total: 86,
  active_producer: 42,
  preserved_dormant: 8,
  preserved_canon_only: 36,
  no_active_producer: 44,
  no_active_consumer: 64,
  deprecated_alias: 5,
  distinct_variant: 10,
  alias_decision_groups: 9,
};
const P2_P4_FINGERPRINT = "0a92f6c6572f5c7cda9f306a514ea105bb911708fc215ff7efe1fc201e293061";

const read = (path) => readFileSync(resolve(ROOT, path), "utf8");
const parse = (path) => JSON.parse(read(path));
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const sorted = (values) => [...values].sort();
const exactJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function p2p4Fingerprint(runtime) {
  const ids = Object.keys(runtime.chapters ?? {}).filter((id) => !P1_CHAPTERS.has(id)).sort();
  return sha256(JSON.stringify(ids.map((id) => [id, runtime.chapters[id]])));
}

function chapterNumber(value) {
  const match = /^CH(\d{2})$/u.exec(String(value ?? ""));
  return match ? Number(match[1]) : null;
}

function requiredAuthorityFields(row) {
  return Boolean(
    row?.item_id
    && row.canonical_identity?.name_ko
    && row.canonical_identity?.category
    && row.chapter_availability?.introduced_in
    && row.chapter_availability?.status
    && Array.isArray(row.acquisition_context?.actual_producers)
    && Array.isArray(row.acquisition_context?.dormant_definitions)
    && row.acquisition_context?.status
    && Array.isArray(row.consumption_context?.actual_consumers)
    && row.consumption_context?.status
    && row.gameplay_semantics?.contract
    && typeof row.narrative_semantics?.displayed_description === "string"
    && row.narrative_semantics?.quest_meaning?.status
    && row.narrative_semantics?.ending_meaning?.status
    && row.narrative_semantics?.carry_meaning?.status
    && typeof row.preservation?.delete_allowed === "boolean"
    && row.preservation?.disposition
  );
}

function audit(state) {
  const failures = [];
  const p1Items = state.inventory.items.filter((item) => P1_CHAPTERS.has(item.introduced_in));
  const p1Ids = p1Items.map((item) => item.item_id);
  const itemById = new Map(p1Items.map((item) => [item.item_id, item]));
  const authorityIds = state.authority.items.map((item) => item.item_id);

  if (p1Items.length !== 86 || new Set(p1Ids).size !== 86) failures.push(`inventory_exact_86_unique:${p1Items.length}:${new Set(p1Ids).size}`);
  if (state.authority.schema !== "donggrol.p1-item-semantic-authority.v1") failures.push("authority_schema");
  if (state.authority.items.length !== 86 || new Set(authorityIds).size !== 86 || !exactJson(sorted(p1Ids), sorted(authorityIds))) failures.push("authority_exact_inventory_identity");
  for (const row of state.authority.items) if (!requiredAuthorityFields(row)) failures.push(`authority_required_fields:${row?.item_id ?? "missing-id"}`);

  for (const row of state.authority.items) {
    const catalog = itemById.get(row.item_id);
    if (!catalog) continue;
    if (row.canonical_identity.name_ko !== catalog.name_ko
      || row.canonical_identity.name_en !== catalog.name_en
      || row.canonical_identity.category !== catalog.category
      || row.canonical_identity.subcategory !== (catalog.subcategory ?? null)
      || row.chapter_availability.introduced_in !== catalog.introduced_in) failures.push(`catalog_identity_drift:${row.item_id}`);
    if (row.narrative_semantics.displayed_description !== String(catalog.description ?? "")) failures.push(`displayed_description_drift:${row.item_id}`);
    if (!exactJson(row.gameplay_semantics.effects ?? [], catalog.effects ?? [])) failures.push(`declared_effect_drift:${row.item_id}`);
    if (row.preservation.delete_allowed !== false) failures.push(`delete_allowed:${row.item_id}`);
  }

  for (const [key, expected] of Object.entries(EXPECTED_COUNTS)) if (state.authority.counts?.[key] !== expected) failures.push(`authority_count:${key}:${state.authority.counts?.[key]}:${expected}`);
  const groups = state.authority.alias_decisions ?? [];
  const deprecated = groups.filter((group) => group.decision === "canonical_deprecated").flatMap((group) => group.deprecated ?? []);
  const distinct = groups.filter((group) => group.decision === "distinct").flatMap((group) => group.members ?? []);
  if (groups.length !== 9 || deprecated.length !== 5 || new Set(deprecated).size !== 5 || distinct.length !== 10 || new Set(distinct).size !== 10) failures.push(`alias_contract:${groups.length}:${deprecated.length}:${distinct.length}`);
  for (const itemId of deprecated) if (state.authority.items.find((row) => row.item_id === itemId)?.canonical_identity.identity_status !== "deprecated_alias") failures.push(`deprecated_alias_status:${itemId}`);
  for (const itemId of distinct) if (state.authority.items.find((row) => row.item_id === itemId)?.canonical_identity.identity_status !== "distinct_variant") failures.push(`distinct_variant_status:${itemId}`);

  const sourceLootMap = Object.fromEntries(state.loot.loot_tables.map((table) => [table.loot_table_id, table]));
  const sourceEnemyMap = Object.fromEntries(state.enemies.enemies.map((enemy) => [enemy.enemy_id, enemy]));
  const sourceItemMap = Object.fromEntries(state.inventory.items.map((item) => [item.item_id, item]));
  const exactMap = (sourceRows, runtimeMap, idKey) => sourceRows.length === Object.keys(runtimeMap ?? {}).length
    && sourceRows.every((row) => exactJson(row, runtimeMap?.[row[idKey]]));
  if (!exactMap(state.loot.loot_tables, state.runtime.loot_tables, "loot_table_id")) failures.push("source_runtime_loot_drift");
  if (!exactMap(state.enemies.enemies, state.runtime.enemies, "enemy_id")) failures.push("source_runtime_enemy_drift");
  if (!exactMap(state.inventory.items, state.runtime.items, "item_id")) failures.push("source_runtime_item_drift");

  const fuel = state.authority.items.find((row) => row.item_id === "itm_boat_fuel_can");
  const fuelTable = sourceLootMap.lt_ch02_market_water;
  const fuelGate = state.chapters.CH02.events.some((event) => (event.choices ?? []).some((choice) => (choice.conditions ?? []).some((condition) => /^item:itm_boat_fuel_can(?:>=|>|==)/u.test(condition))));
  const fuelSink = state.chapters.CH02.events.some((event) => (event.choices ?? []).some((choice) => (choice.effects ?? []).some((effect) => effect.op === "remove_item" && String(effect.target).replace(/^(item|loot):/u, "") === "itm_boat_fuel_can")));
  const fuelProducer = fuel?.acquisition_context.actual_producers.some((row) => row.kind === "loot_table" && row.ref === "lt_ch02_market_water" && row.deterministic_status === "selected")
    && fuelTable?.entries.some((entry) => entry.item_id === "itm_boat_fuel_can")
    && fuelGate && fuelSink;
  if (!fuelProducer) failures.push("boat_fuel_gate_producer_or_sink");

  const selectedLeaks = [];
  for (const row of state.authority.items) {
    const introduced = chapterNumber(row.chapter_availability.introduced_in);
    for (const producer of row.acquisition_context?.actual_producers ?? []) {
      if (producer.kind !== "loot_table" || producer.deterministic_status !== "selected") continue;
      const tableChapter = /^lt_ch(\d{2})_/u.exec(producer.ref)?.[1];
      if (tableChapter && introduced !== null && introduced > Number(tableChapter)) selectedLeaks.push(`${producer.ref}:${row.item_id}`);
      if (!sourceLootMap[producer.ref]?.entries.some((entry) => entry.item_id === row.item_id)) selectedLeaks.push(`missing:${producer.ref}:${row.item_id}`);
    }
  }
  if (selectedLeaks.length > 0) failures.push(`selected_later_chapter_leak:${selectedLeaks.join(",")}`);

  const catalogEffectTypes = sorted(new Set(p1Items.flatMap((item) => (item.effects ?? []).map((effect) => effect.effect_type))));
  if (!exactJson(catalogEffectTypes, EXPECTED_EFFECT_TYPES)) failures.push(`typed_effect_inventory:${catalogEffectTypes.join(",")}`);
  const semanticsSource = state.sources.itemSemantics;
  for (const effectType of EXPECTED_EFFECT_TYPES) if (!semanticsSource.includes(`case "${effectType}"`)) failures.push(`typed_effect_runtime_missing:${effectType}`);
  if (!/Names,[\s\S]*?descriptions and tags/u.test(semanticsSource) || !semanticsSource.includes("item.use_mode !== \"persistent\"") || !semanticsSource.includes("seededRandom") || !semanticsSource.includes("takeWeighted")) failures.push("item_semantics_runtime_markers");
  if (/bandage\|first\|aid\|medical/u.test(state.sources.survival)) failures.push("regex_effect_inference");
  const activeUseStart = state.sources.store.indexOf("useInventoryItem: (itemId)");
  const activeUseEnd = state.sources.store.indexOf("useRuntimeRoleItem: (itemId)", activeUseStart);
  const activeUseBlock = activeUseStart >= 0 && activeUseEnd > activeUseStart ? state.sources.store.slice(activeUseStart, activeUseEnd) : "";
  if (!activeUseBlock.includes("removeInventoryQuantity(state.inventory, normalizedItemId, 1)") || !state.sources.store.includes("isMedicalSupply")) failures.push("active_use_decrement_or_medical_store");
  if (!state.sources.safehouse.includes("isMedicalSupply") || state.sources.safehouse.includes("Boolean(getItemUseEffect")) failures.push("medical_ui_truth");
  if (!state.sources.runner.includes("resolveWeightedLoot") || !state.sources.runner.includes("this.grantEnemyDrops(battle.primaryEnemyId)")) failures.push("weighted_or_enemy_drop_runtime_missing");
  const victoryIndex = state.sources.runner.indexOf("event.combat?.victory_effects");
  const enemyDropIndex = state.sources.runner.indexOf("this.grantEnemyDrops(battle.primaryEnemyId)");
  if (victoryIndex < 0 || enemyDropIndex <= victoryIndex) failures.push("enemy_drop_not_after_victory");

  const p2p4 = p2p4Fingerprint(state.runtime);
  if (p2p4 !== P2_P4_FINGERPRINT) failures.push(`p2_p4_runtime_drift:${p2p4}`);

  return {
    failures,
    counts: {
      p1_items: p1Items.length,
      unique_p1_items: new Set(p1Ids).size,
      active_producer: state.authority.counts.active_producer,
      preserved_dormant: state.authority.counts.preserved_dormant,
      preserved_canon_only: state.authority.counts.preserved_canon_only,
      declared_typed_items: p1Items.filter((item) => (item.effects ?? []).length > 0).length,
      typed_effect_types: catalogEffectTypes.length,
      alias_groups: groups.length,
      deprecated_aliases: deprecated.length,
      distinct_variants: distinct.length,
      selected_later_chapter_leaks: selectedLeaks.length,
    },
    p2_p4_runtime_fingerprint_sha256: p2p4,
  };
}

function loadState() {
  return {
    inventory: parse("private/content/data/inventory.items.json"),
    loot: parse("private/content/data/loot_tables.json"),
    enemies: parse("private/content/data/enemy.registry.json"),
    authority: parse("private/content/data/part1.item-semantic-authority.json"),
    runtime: parse("public/runtime-content/game-content-pack.json"),
    chapters: Object.fromEntries([...P1_CHAPTERS].map((id) => [id, parse(`private/content/data/chapters/${id.toLowerCase()}.json`)])),
    sources: {
      itemSemantics: read("apps/part1/src/utils/itemSemantics.ts"),
      survival: read("apps/part1/src/utils/survival.ts"),
      store: read("apps/part1/src/store/gameStore.ts"),
      safehouse: read("apps/part1/src/screens/SafehouseScreen.tsx"),
      runner: read("apps/part1/src/engine/eventRunner.ts"),
    },
  };
}

const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes(CONFIRM);
const fixture = process.argv.find((arg) => arg.startsWith("--self-test-"));
if (apply !== confirmed) throw new Error(`double_confirmation_required:--apply:${CONFIRM}`);
if (fixture && (apply || confirmed)) throw new Error("self_test_must_not_apply");
const state = loadState();

if (fixture === "--self-test-inventory-count") state.inventory.items = state.inventory.items.filter((item) => item.item_id !== "itm_adrenaline");
else if (fixture === "--self-test-authority-missing") state.authority.items[0].acquisition_context = null;
else if (fixture === "--self-test-description-drift") state.authority.items[0].narrative_semantics.displayed_description = "fixture";
else if (fixture === "--self-test-alias-drift") state.authority.alias_decisions[0].deprecated.push("itm_fixture");
else if (fixture === "--self-test-delete-allowed") state.authority.items[0].preservation.delete_allowed = true;
else if (fixture === "--self-test-loot-drift") state.runtime.loot_tables.lt_ch02_market_water.entries[0].weight += 1;
else if (fixture === "--self-test-boat-fuel") state.loot.loot_tables.find((table) => table.loot_table_id === "lt_ch02_market_water").entries = state.loot.loot_tables.find((table) => table.loot_table_id === "lt_ch02_market_water").entries.filter((entry) => entry.item_id !== "itm_boat_fuel_can");
else if (fixture === "--self-test-later-leak") state.authority.items.find((row) => row.item_id === "itm_adrenaline").acquisition_context.actual_producers.push({ kind: "loot_table", ref: "lt_ch01_archive", deterministic_status: "selected", weight: 1 });
else if (fixture === "--self-test-effect-coverage") state.inventory.items.find((item) => item.item_id === "itm_adrenaline").effects.push({ effect_type: "fixture_effect", value: 1 });
else if (fixture === "--self-test-regex-inference") state.sources.survival += "\n/bandage|first|aid|medical/u;\n";
else if (fixture === "--self-test-consume") {
  const start = state.sources.store.indexOf("useInventoryItem: (itemId)");
  const end = state.sources.store.indexOf("useRuntimeRoleItem: (itemId)", start);
  if (start < 0 || end <= start) throw new Error("active_use_fixture_boundary_missing");
  const block = state.sources.store.slice(start, end).replace("removeInventoryQuantity(state.inventory, normalizedItemId, 1)", "state.inventory");
  state.sources.store = `${state.sources.store.slice(0, start)}${block}${state.sources.store.slice(end)}`;
}
else if (fixture === "--self-test-medical-ui") state.sources.safehouse = state.sources.safehouse.replace("isMedicalSupply(contentLoader.getItem(entry.item_id))", "Boolean(getItemUseEffect(contentLoader.getItem(entry.item_id)))");
else if (fixture === "--self-test-weighted") state.sources.runner = state.sources.runner.replaceAll("resolveWeightedLoot", "resolveTopNFixture");
else if (fixture === "--self-test-enemy-drops") state.sources.runner = state.sources.runner.replaceAll("this.grantEnemyDrops(battle.primaryEnemyId)", "void battle.primaryEnemyId");
else if (fixture === "--self-test-p2p4-drift") state.runtime.chapters.CH06.title = "fixture";
else if (fixture) throw new Error(`unknown_self_test:${fixture}`);

const report = audit(state);
if (fixture) {
  if (report.failures.length === 0) throw new Error(`fixture_not_rejected:${fixture}`);
  console.log(JSON.stringify({ pass: true, expected_rejected: true, fixture: fixture.slice(12), detected: report.failures }, null, 2));
  process.exit(0);
}

console.log(JSON.stringify({
  schema: "donggrol.p1_item_semantics_audit.v1",
  mode: apply ? "apply-verified-noop" : "audit-current",
  pass: report.failures.length === 0,
  failures: report.failures,
  ...report.counts,
  boat_fuel_gate_producer: report.failures.every((failure) => failure !== "boat_fuel_gate_producer_or_sink"),
  no_regex_inference: report.failures.every((failure) => failure !== "regex_effect_inference"),
  active_use_decrement: report.failures.every((failure) => failure !== "active_use_decrement_or_medical_store"),
  medical_ui_truth: report.failures.every((failure) => failure !== "medical_ui_truth"),
  weighted_seeded: report.failures.every((failure) => failure !== "weighted_or_enemy_drop_runtime_missing"),
  enemy_drops_after_victory: report.failures.every((failure) => failure !== "enemy_drop_not_after_victory"),
  p2_p4_runtime_fingerprint_sha256: report.p2_p4_runtime_fingerprint_sha256,
}, null, 2));
if (report.failures.length > 0) process.exitCode = 1;
