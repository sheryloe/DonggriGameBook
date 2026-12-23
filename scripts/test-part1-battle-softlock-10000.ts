import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { boundedRecoveryGain, canAffordEncounterPattern, eligibleEncounterPatterns, ensureAffordableEncounterPatterns, survivalLoadoutBonus } from "../apps/part1/src/utils/encounterResolver";
import type { EncounterPattern } from "../apps/part1/src/utils/encounterPatterns";
import type { InventoryItem, Item } from "../apps/part1/src/types/game";
import { toggleEquippedItem } from "../apps/part1/src/utils/inventoryResourceSafety";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fixture = process.argv[2] ?? null;
const allowedFixtures = new Set(["--self-test-remove-fallback", "--self-test-unbounded-recovery", "--self-test-equipment-ui"]);
if (fixture && !allowedFixtures.has(fixture)) throw new Error(`unknown_fixture:${fixture}`);

const catalog = JSON.parse(fs.readFileSync(path.join(root, "private/content/data/inventory.items.json"), "utf8")) as { items: Item[] };
const itemById = new Map(catalog.items.map((item) => [item.item_id, item]));
const lookup = (itemId: string) => itemById.get(itemId);
const inventoryUi = fixture === "--self-test-equipment-ui" ? "" : fs.readFileSync(path.join(root, "apps/part1/src/components/InventoryModal.tsx"), "utf8");
const battleUi = fs.readFileSync(path.join(root, "apps/part1/src/screens/BattleScreen.tsx"), "utf8");
const storeSource = fs.readFileSync(path.join(root, "apps/part1/src/store/gameStore.ts"), "utf8");
const seedSet = [0x13579bdf, 0x2468ace0, 0x5eedc0de, 0x7f4a7c15] as const;

function nextRandom(state: number): number {
  let value = state >>> 0;
  value ^= value << 13;
  value ^= value >>> 17;
  value ^= value << 5;
  return value >>> 0;
}

function statePatterns(pool: EncounterPattern[], value: number): EncounterPattern[] {
  if (pool.length <= 4) return pool;
  const rows: EncounterPattern[] = [];
  let cursor = value;
  while (rows.length < 4) {
    cursor = nextRandom(cursor);
    const candidate = pool[cursor % pool.length];
    if (!rows.some((row) => row.id === candidate.id)) rows.push(candidate);
  }
  return rows;
}

function stateInventory(value: number): { inventory: InventoryItem[]; equipped: Record<string, string> } {
  const inventory: InventoryItem[] = [];
  if (value & 1) inventory.push({ item_id: "itm_pipe_rusted", quantity: 1 });
  if (value & 2) inventory.push({ item_id: "itm_service_pistol", quantity: 1 }, { item_id: "itm_ammo_9mm", quantity: 1 });
  if (value & 4) inventory.push({ item_id: "itm_salvage_apron_kevlar", quantity: 1 });
  if (value & 8) inventory.push({ item_id: "itm_firstaid_kit_small", quantity: 1 });
  if (value & 16) inventory.push({ item_id: "itm_emergency_line_reel", quantity: 1 });
  const equipped: Record<string, string> = {};
  if ((value & 4) && (value & 32)) equipped.body = "itm_salvage_apron_kevlar";
  if ((value & 2) && (value & 64)) equipped.main_hand = "itm_service_pistol";
  else if ((value & 1) && (value & 64)) equipped.main_hand = "itm_pipe_rusted";
  return { inventory, equipped };
}

const failures: string[] = [];
const stateManifest: Array<[number, number, number, string]> = [];
for (let index = 0; index < 10_000; index += 1) {
  let value = nextRandom(seedSet[index % seedSet.length] ^ index);
  const chapterId = `CH0${(value % 5) + 1}`;
  value = nextRandom(value);
  const stamina = value % 101;
  const observed = Boolean(value & 1);
  const { inventory, equipped } = stateInventory(value);
  const loadout = survivalLoadoutBonus(inventory, lookup, equipped);
  const contextKey = `${chapterId} battle interior ${index}`.toLowerCase();
  const pool = eligibleEncounterPatterns(chapterId, observed, loadout, contextKey, value % 100, (value >>> 8) % 100);
  const raw = statePatterns(pool, value);
  const offered = fixture === "--self-test-remove-fallback" ? raw : ensureAffordableEncounterPatterns(raw, stamina);
  const affordable = offered.filter((pattern) => canAffordEncounterPattern(pattern, stamina));
  if (affordable.length === 0) failures.push(`softlock:${index}:${stamina}`);
  if (affordable.some((pattern) => pattern.staminaCost > stamina)) failures.push(`unaffordable_enabled:${index}`);
  if (raw.length > 0 && raw.every((pattern) => !canAffordEncounterPattern(pattern, stamina)) && !offered.some((pattern) => pattern.id === "listen_direction")) failures.push(`fallback_missing:${index}`);
  const recoveryUsed = Boolean(value & 128);
  const recovery = fixture === "--self-test-unbounded-recovery" ? 15 : boundedRecoveryGain(stamina, 100, recoveryUsed);
  if (recoveryUsed && recovery !== 0) failures.push(`recovery_repeat:${index}`);
  if (!recoveryUsed && (recovery < 0 || recovery > 15 || stamina + recovery > 100)) failures.push(`recovery_bound:${index}`);
  stateManifest.push([index, stamina, affordable.length, offered.map((pattern) => pattern.id).join(",")]);
}

const reachabilityInventory: InventoryItem[] = [
  { item_id: "itm_salvage_apron_kevlar", quantity: 1 },
  { item_id: "itm_firstaid_kit_small", quantity: 1 },
];
const equipped = toggleEquippedItem({}, reachabilityInventory, "itm_salvage_apron_kevlar", lookup);
assert.deepEqual(equipped, { body: "itm_salvage_apron_kevlar" });
const reachableLoadout = survivalLoadoutBonus(reachabilityInventory, lookup, equipped ?? {});
if (reachableLoadout.armorReduction <= 0 || reachableLoadout.medicalItemId !== "itm_firstaid_kit_small" || reachableLoadout.medicalChance <= 0) failures.push("reachable_resources");
if (!inventoryUi.includes("data-part1-equipment-action") || !inventoryUi.includes("aria-pressed={isEquipped}") || !storeSource.includes("toggleEquipment")) failures.push("natural_equipment_ui");
if (!battleUi.includes("data-affordable={affordable}") || !battleUi.includes("data-part1-bounded-recovery")) failures.push("battle_ui_contract");

const generatorSha256 = crypto.createHash("sha256").update(fs.readFileSync(fileURLToPath(import.meta.url))).digest("hex");
const stateManifestSha256 = crypto.createHash("sha256").update(JSON.stringify(stateManifest)).digest("hex");
if (fixture) {
  const rejected = failures.length > 0;
  console.log(JSON.stringify({ fixture, expected_rejected: true, rejected, failures: failures.slice(0, 8) }, null, 2));
  process.exit(rejected ? 0 : 1);
}
assert.deepEqual(failures, []);
console.log(JSON.stringify({ schema: "donggrol.part1-battle-softlock-10000.v1", pass: true, states: 10_000, fixed_seed_set: seedSet, softlocks: 0, bounded_recovery_max: 15, finite_zero_cost_retreat: "listen_direction", armor_reachable: true, medical_reachable: true, natural_equipment_ui: true, generator_sha256: generatorSha256, state_manifest_sha256: stateManifestSha256 }, null, 2));
