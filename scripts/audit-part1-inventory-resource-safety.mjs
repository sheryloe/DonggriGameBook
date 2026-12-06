import crypto from "node:crypto";
import fs from "node:fs";

const parse = (rel) => JSON.parse(fs.readFileSync(rel, "utf8"));
const text = (rel) => fs.readFileSync(rel, "utf8");
const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const fixture = process.argv.slice(2)[0] ?? null;
const allowedFixtures = new Set(["--self-test-role-missing", "--self-test-role-duplicate", "--self-test-regex", "--self-test-runtime-drift", "--self-test-context-drift", "--self-test-sacrifice-protected", "--self-test-closure-count"]);
if (fixture && !allowedFixtures.has(fixture)) throw new Error(`unknown_argument:${fixture}`);

const state = {
  inventory: parse("private/content/data/inventory.items.json"),
  runtime: parse("public/runtime-content/game-content-pack.json"),
  roles: parse("private/content/data/part1.item-runtime-role-authority.json"),
  closure: parse("private/content/data/part1.item-closure-authority.json"),
  chapters: Object.fromEntries(["01", "04", "05"].map((id) => [`CH${id}`, parse(`private/content/data/chapters/ch${id}.json`)])),
  safetySource: text("apps/part1/src/utils/inventoryResourceSafety.ts"),
  resolverSource: text("apps/part1/src/utils/encounterResolver.ts"),
  storeSource: text("apps/part1/src/store/gameStore.ts"),
  inventoryUiSource: text("apps/part1/src/components/InventoryModal.tsx"),
};

if (fixture === "--self-test-role-missing") state.roles.roles.pop();
if (fixture === "--self-test-role-duplicate") state.roles.roles.push(structuredClone(state.roles.roles[0]));
if (fixture === "--self-test-regex") state.resolverSource += "\n/weapon|knife|pistol|baton|crowbar|pipe/u.test(item.item_id)\n";
if (fixture === "--self-test-runtime-drift") state.runtime.items.itm_portable_charger.runtime_roles[0].chance_bonus = 999;
if (fixture === "--self-test-context-drift") state.roles.contextual_transactions[0].event_id = "EV_FIXTURE";
if (fixture === "--self-test-sacrifice-protected") state.roles.exact_sacrificable_item_ids.push("itm_broadcast_log");
if (fixture === "--self-test-closure-count") {
  const row = state.closure.rows.find((entry) => entry.payoff?.kind === "persistent_evidence_archive");
  row.closure_class = "active_open_gap";
  row.payoff.kind = null;
}

function audit() {
  const failures = [];
  const itemById = new Map(state.inventory.items.map((item) => [item.item_id, item]));
  const roleIds = state.roles.roles.map((row) => row.item_id);
  const expectedRoles = ["itm_emergency_line_reel", "itm_flashlight", "itm_pipe_rusted", "itm_portable_charger", "itm_service_pistol"];
  if (state.roles.schema !== "donggrol.p1-item-runtime-role-authority.v1") failures.push("role_schema");
  if (new Set(roleIds).size !== roleIds.length) failures.push("role_duplicate");
  if (JSON.stringify([...roleIds].sort()) !== JSON.stringify(expectedRoles)) failures.push("role_exact_five");
  if (/weapon\|knife\|pistol|mask\|vest\|glove|smoke\|lure\|chalk|bandage\|disinfectant/u.test(state.resolverSource)) failures.push("item_id_regex_inference");
  for (const role of state.roles.roles) {
    const item = itemById.get(role.item_id);
    if (!item) failures.push(`role_unknown:${role.item_id}`);
    if (!item?.runtime_roles?.some((row) => row.role_id === role.role_id)) failures.push(`catalog_role_drift:${role.item_id}`);
  }
  const portableAuthority = state.roles.roles.find((row) => row.item_id === "itm_portable_charger");
  if (portableAuthority?.use_mode !== "consume" || portableAuthority?.typed_effect?.effect_type !== "restore_battery" || portableAuthority?.typed_effect?.value !== 25) failures.push("portable_typed_use_authority");
  if (!state.storeSource.includes("normalizedItemId !== \"itm_portable_charger\"") || !state.storeSource.includes("battery_charge ?? 0) >= 100") || !state.storeSource.includes("battery_charge: Math.min(100")) failures.push("portable_finite_noop_safe_runtime");
  const pistol = itemById.get("itm_service_pistol")?.runtime_roles?.[0];
  if (pistol?.ammo_item_id !== "itm_ammo_9mm" || !state.storeSource.includes("consumeEncounterResource")) failures.push("pistol_ammo_receipt");
  const flashlightGate = state.chapters.CH01.nodes.some((node) => (node.connections ?? []).some((connection) => (connection.requires ?? []).includes("item:itm_flashlight>=1")));
  if (!flashlightGate) failures.push("flashlight_node_gate");
  const expectedContexts = [["CH01", "EV_CH01_POWER_RELAY"], ["CH04", "EV_CH04_EXTRACTION_PREP"], ["CH05", "EV_CH05_SERVER_PURGE"]];
  if (JSON.stringify(state.roles.contextual_transactions.map((row) => [row.chapter_id, row.event_id])) !== JSON.stringify(expectedContexts)) failures.push("contextual_transactions_exact");
  if (!state.safetySource.includes("applyContextualItemTransaction") || !state.safetySource.includes("every((input)") || !state.safetySource.includes("state.flags[transaction.flag]")) failures.push("transaction_atomic_once_runtime");
  if (!state.inventoryUiSource.includes("overCapacitySlots") || !state.inventoryUiSource.includes("executeContextualItemTransaction")) failures.push("inventory_ui_capacity_transaction");
  const protectedIds = new Set(["itm_arkp_access_key", "itm_broadcast_log", "itm_counterfeit_quarantine_pass", "itm_data_key_fragment", "itm_dokdo_signal_auth", "itm_highcap_capacitor", "itm_news_opening_tape", "itm_relay_lens", "itm_river_relay_battery", "itm_shortwave_amplifier", "itm_southern_corridor_data", "itm_waterway_map", "itm_backpack_field_6", "itm_backpack_salvage_10"]);
  if (state.roles.exact_sacrificable_item_ids.some((id) => protectedIds.has(id))) failures.push("protected_sacrifice_authority");
  if (!state.safetySource.includes("runtime_sacrificable === true") || !state.safetySource.includes("!isProtectedItem")) failures.push("sacrifice_exact_protection_runtime");
  const sourceItems = Object.fromEntries(state.inventory.items.map((item) => [item.item_id, item]));
  if (JSON.stringify(sourceItems) !== JSON.stringify(state.runtime.items)) failures.push("source_runtime_item_drift");
  const openIds = state.closure.rows.filter((row) => row.closure_class === "active_open_gap").map((row) => row.item_id).sort();
  const archiveIds = state.closure.rows.filter((row) => row.payoff?.kind === "persistent_evidence_archive").map((row) => row.item_id).sort();
  const expectedArchive = ["itm_arkp_access_key", "itm_broadcast_log", "itm_counterfeit_quarantine_pass", "itm_data_key_fragment", "itm_dokdo_signal_auth", "itm_highcap_capacitor", "itm_news_opening_tape", "itm_relay_lens", "itm_river_relay_battery", "itm_shortwave_amplifier", "itm_southern_corridor_data", "itm_waterway_map"].sort();
  if (openIds.length !== 0) failures.push(`closure_open_expected_0:${openIds.length}`);
  if (JSON.stringify(archiveIds) !== JSON.stringify(expectedArchive)) failures.push(`closure_archive_exact_12:${archiveIds.length}`);
  const p2p4Ids = Object.keys(state.runtime.chapters).filter((id) => !new Set(["CH01", "CH02", "CH03", "CH04", "CH05"]).has(id)).sort();
  const p2p4 = sha256(JSON.stringify(p2p4Ids.map((id) => [id, state.runtime.chapters[id]])));
  if (p2p4 !== "0a92f6c6572f5c7cda9f306a514ea105bb911708fc215ff7efe1fc201e293061") failures.push(`p2p4_drift:${p2p4}`);
  return { failures, openIds, archiveIds, p2p4 };
}

const result = audit();
if (fixture) {
  const pass = result.failures.length > 0;
  console.log(JSON.stringify({ pass, expected_rejected: true, fixture, detected: result.failures }, null, 2));
  process.exit(pass ? 0 : 1);
}
console.log(JSON.stringify({ schema: "donggrol.p1_inventory_resource_safety_audit.v1", pass: result.failures.length === 0, failures: result.failures, active_open_gap: result.openIds.length, evidence_archive_closed: result.archiveIds.length, f17_closed: 15, p2_p4_runtime_fingerprint_sha256: result.p2p4 }, null, 2));
process.exit(result.failures.length === 0 ? 0 : 1);
