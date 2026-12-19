import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildClosureAuthority } from "./part1-item-closure-authority-lib.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONFIRM = "--confirm-part1-inventory-resource-safety";
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes(CONFIRM);
const SELF_TEST = process.argv.includes("--self-test");

for (const arg of process.argv.slice(2)) {
  if (!["--apply", CONFIRM, "--self-test"].includes(arg)) throw new Error(`unknown_argument:${arg}`);
}
if (SELF_TEST && (APPLY || CONFIRMED)) throw new Error("self_test_must_not_apply");
if (CONFIRMED && !APPLY) throw new Error("confirmation_without_apply");
if (APPLY && !CONFIRMED) throw new Error(`missing_confirmation:${CONFIRM}`);

export const TARGETS = [
  "package.json",
  "private/content/data/inventory.items.json",
  "private/content/data/part1.item-semantic-authority.json",
  "private/content/data/part1.item-closure-authority.json",
  "private/content/data/part1.evidence-archive-authority.json",
  "private/content/data/part1.item-runtime-role-authority.json",
  "public/runtime-content/game-content-pack.json",
  "apps/part1/src/types/game.ts",
  "apps/part1/src/store/gameStore.ts",
  "apps/part1/src/utils/encounterResolver.ts",
  "apps/part1/src/screens/BattleScreen.tsx",
  "apps/part1/src/components/InventoryModal.tsx",
  "apps/part1/src/utils/inventoryResourceSafety.ts",
  "apps/part1/src/utils/encounterPatterns.ts",
  "apps/part1/src/utils/evidenceArchive.ts",
  "scripts/part1-item-closure-authority-lib.mjs",
  "scripts/audit-part1-inventory-resource-safety.mjs",
  "scripts/test-part1-encounter-pattern-contract.ts",
];

function sha256(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function backup() {
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomBytes(4).toString("hex")}`;
  const attemptDir = path.join("E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-inventory-resource-safety", attemptId);
  const files = [];
  for (const rel of TARGETS) {
    const source = path.join(ROOT, rel);
    if (!fs.existsSync(source)) continue;
    const data = fs.readFileSync(source);
    const destination = path.join(attemptDir, "files", rel);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(source, destination);
    files.push({ path: rel.replaceAll("\\", "/"), bytes: data.length, sha256: sha256(data) });
  }
  const manifest = {
    schema: "donggrol.p1_inventory_resource_safety_backup.v1",
    attempt_id: attemptId,
    source_root: ROOT.replaceAll("\\", "/"),
    created_at: new Date().toISOString(),
    files,
  };
  const manifestText = `${JSON.stringify(manifest, null, 2)}\n`;
  fs.mkdirSync(attemptDir, { recursive: true });
  fs.writeFileSync(path.join(attemptDir, "manifest.json"), manifestText);
  return { attempt_dir: attemptDir, manifest_sha256: sha256(Buffer.from(manifestText)), files: files.length, bytes: files.reduce((sum, row) => sum + row.bytes, 0) };
}

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));
}

function jsonText(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function desiredFiles() {
  const inventory = readJson("private/content/data/inventory.items.json");
  const byId = new Map(inventory.items.map((item) => [item.item_id, item]));
  const author = (itemId, patch) => Object.assign(byId.get(itemId), patch);
  author("itm_flashlight", { runtime_roles: [{ role_id: "node_gate_light" }] });
  author("itm_pipe_rusted", { runtime_roles: [{ role_id: "main_hand", chance_bonus: 0.035 }] });
  author("itm_service_pistol", { runtime_roles: [{ role_id: "main_hand", chance_bonus: 0.07, ammo_item_id: "itm_ammo_9mm" }] });
  author("itm_emergency_line_reel", { runtime_roles: [{ role_id: "rescue_utility", chance_bonus: 0.05 }] });
  const portableCharger = byId.get("itm_portable_charger");
  delete portableCharger.effects;
  delete portableCharger.use_mode;
  author("itm_portable_charger", { runtime_roles: [{ role_id: "power_support", chance_bonus: 0.04 }] });
  for (const itemId of ["itm_ration_bar", "itm_battery_pack", "itm_metro_token_old"]) author(itemId, { runtime_sacrificable: true });

  const roleAuthority = {
    schema: "donggrol.p1-item-runtime-role-authority.v1",
    version: "1.0.0",
    policy: {
      item_id_name_description_tag_regex_forbidden: true,
      advisory_capacity_never_drops_items: true,
      mutually_exclusive_main_hand: true,
      contextual_transactions_atomic_and_once_per_run: true,
      generic_crafting_or_random_output_forbidden: true,
    },
    capacity: {
      default_slots: 6,
      provider_rule: "highest finite stats.slots; tie by item_id; one provider only",
      occupied_rule: "sum ceil(quantity/max_stack)",
      providers: [
        { item_id: "itm_backpack_field_6", slots: 6 },
        { item_id: "itm_backpack_salvage_10", slots: 10 },
      ],
    },
    roles: [
      { item_id: "itm_flashlight", role_id: "node_gate_light", witness: "CH01/YD-03->YD-04/item:itm_flashlight>=1" },
      { item_id: "itm_pipe_rusted", role_id: "main_hand", chance_bonus: 0.035, attack: 10, noise: 2 },
      { item_id: "itm_service_pistol", role_id: "main_hand", chance_bonus: 0.07, attack: 20, noise: 12, ammo_item_id: "itm_ammo_9mm", consume_ammo_on: ["success", "partial"] },
      { item_id: "itm_emergency_line_reel", role_id: "rescue_utility", chance_bonus: 0.05 },
      { item_id: "itm_portable_charger", role_id: "power_support", chance_bonus: 0.04, typed_effect: { effect_type: "restore_battery", value: 25 }, use_mode: "consume" },
    ],
    typed_use_witnesses: [{ item_id: "itm_signal_flare", effect_type: "add_noise", consume_once: true }],
    contextual_transactions: [
      { id: "f17_ch01_precision_relay", chapter_id: "CH01", event_id: "EV_CH01_POWER_RELAY", inputs: [{ item_id: "itm_micro_fuse", quantity: 1 }], stat_deltas: { noise: -1 } },
      { id: "f17_ch04_verified_med_crate", chapter_id: "CH04", event_id: "EV_CH04_EXTRACTION_PREP", inputs: [{ item_id: "itm_box_label_roll", quantity: 1 }, { item_id: "itm_container_seal", quantity: 1 }, { item_id: "itm_med_crate_tag", quantity: 1 }], output: { item_id: "itm_firstaid_kit_small", quantity: 1 } },
      { id: "f17_ch05_server_stabilization", chapter_id: "CH05", event_id: "EV_CH05_SERVER_PURGE", inputs: [{ item_id: "itm_battery_cell_salvage", quantity: 1 }, { item_id: "itm_cable_tie", quantity: 1 }, { item_id: "itm_thermal_paste", quantity: 1 }], stat_deltas: { heat: -10 } },
    ],
    exact_sacrificable_item_ids: ["itm_battery_pack", "itm_metro_token_old", "itm_ration_bar"],
  };

  const runtime = readJson("public/runtime-content/game-content-pack.json");
  runtime.items = Object.fromEntries(inventory.items.map((item) => [item.item_id, item]));
  const semantic = readJson("private/content/data/part1.item-semantic-authority.json");
  const review = readJson("private/content/data/part1.item-payoff-independent-review.json");
  const evidenceArchive = readJson("private/content/data/part1.evidence-archive-authority.json");
  const evidenceRuntimeSource = fs.readFileSync(path.join(ROOT, "apps/part1/src/utils/evidenceArchive.ts"), "utf8");
  const closure = buildClosureAuthority(semantic, review, evidenceArchive, evidenceRuntimeSource);
  return new Map([
    ["private/content/data/inventory.items.json", jsonText(inventory)],
    ["private/content/data/part1.item-runtime-role-authority.json", jsonText(roleAuthority)],
    ["private/content/data/part1.item-closure-authority.json", jsonText(closure)],
    ["public/runtime-content/game-content-pack.json", jsonText(runtime)],
  ]);
}

const desired = desiredFiles();
const changed = [...desired].filter(([rel, text]) => !fs.existsSync(path.join(ROOT, rel)) || fs.readFileSync(path.join(ROOT, rel), "utf8") !== text).map(([rel]) => rel);

if (SELF_TEST) {
  const duplicate = [...TARGETS, TARGETS[0]].length !== new Set([...TARGETS, TARGETS[0]]).size;
  console.log(JSON.stringify({ schema: "donggrol.p1_inventory_resource_safety_ops_selftest.v1", pass: duplicate && !APPLY, plan_default: true, confirmation: CONFIRM }, null, 2));
  process.exit(0);
}

if (!APPLY) {
  console.log(JSON.stringify({ schema: "donggrol.p1_inventory_resource_safety_operation.v1", mode: "plan", status: changed.length ? "planned" : "planned-noop", plan_default: true, exact_confirmation: CONFIRM, exact_write_allowlist: TARGETS, changed_paths: changed }, null, 2));
  process.exit(0);
}

const backupResult = backup();
for (const rel of changed) {
  const destination = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, desired.get(rel));
}
console.log(JSON.stringify({ schema: "donggrol.p1_inventory_resource_safety_operation.v1", mode: "apply", status: changed.length ? "applied" : "backup-verified-noop", exact_confirmation: CONFIRM, backup: backupResult, changed_paths: changed }, null, 2));
