import type { GameState, InventoryItem, Item, ItemRuntimeReceipt } from "../types/game";
import { isMedicalSupply, resolveItemUseEffect } from "./itemSemantics";

const ITEM_ALIASES: Readonly<Record<string, string>> = Object.freeze({
  itm_stim_adrenaline: "itm_adrenaline",
  itm_util_flare: "itm_signal_flare",
  itm_util_lockpick: "itm_lockpick_set",
  itm_val_gold_watch: "itm_luxury_watch",
  itm_junk_wires: "itm_copper_wire",
});

const PROTECTED_ITEM_IDS = new Set([
  "itm_arkp_access_key",
  "itm_broadcast_log",
  "itm_counterfeit_quarantine_pass",
  "itm_data_key_fragment",
  "itm_dokdo_signal_auth",
  "itm_highcap_capacitor",
  "itm_news_opening_tape",
  "itm_relay_lens",
  "itm_river_relay_battery",
  "itm_shortwave_amplifier",
  "itm_southern_corridor_data",
  "itm_waterway_map",
  "itm_backpack_field_6",
  "itm_backpack_salvage_10",
]);

export interface InventoryQuarantineDiagnostic {
  code: "malformed_inventory" | "malformed_entry" | "unknown_item";
  itemId?: string;
  rawIndex?: number;
}

export interface NormalizedInventory {
  inventory: InventoryItem[];
  quarantine: InventoryQuarantineDiagnostic[];
}

export interface InventoryCapacityTruth {
  providerItemId: string | null;
  capacitySlots: number;
  occupiedSlots: number;
  overCapacitySlots: number;
}

export interface RuntimeLoadoutRole {
  itemId: string;
  roleId: string;
  chanceBonus: number;
  attack: number;
  noise: number;
  ammoItemId?: string;
}

export interface RuntimeLoadoutTruth {
  mainHand: RuntimeLoadoutRole | null;
  armorReduction: number;
  armorItemIds: string[];
  medicalChance: number;
  medicalItemId: string | null;
  medicalItemLabel: string | null;
  utilityChance: number;
  utilityItemIds: string[];
  labels: string[];
}

export function normalizeEquippedItems(
  raw: unknown,
  inventory: InventoryItem[],
  itemLookup: (itemId: string) => Item | undefined,
): Record<string, string> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const held = new Set(inventory.filter((entry) => entry.quantity > 0).map((entry) => entry.item_id));
  const normalized: Record<string, string> = {};
  for (const [slotInput, itemIdInput] of Object.entries(raw as Record<string, unknown>)) {
    const slot = String(slotInput).trim();
    const itemId = canonicalItemId(itemIdInput);
    const item = itemId ? itemLookup(itemId) : undefined;
    if (!slot || !itemId || !held.has(itemId) || item?.equip_slot !== slot) continue;
    normalized[slot] = itemId;
  }
  return normalized;
}

export function toggleEquippedItem(
  equippedItems: Record<string, string>,
  inventory: InventoryItem[],
  itemIdInput: unknown,
  itemLookup: (itemId: string) => Item | undefined,
): Record<string, string> | null {
  const itemId = canonicalItemId(itemIdInput);
  const item = itemId ? itemLookup(itemId) : undefined;
  const slot = item?.equip_slot?.trim();
  if (!itemId || !slot || !inventory.some((entry) => entry.item_id === itemId && entry.quantity > 0)) return null;
  const next = { ...normalizeEquippedItems(equippedItems, inventory, itemLookup) };
  if (next[slot] === itemId) delete next[slot];
  else next[slot] = itemId;
  return next;
}

export interface ContextualItemTransaction {
  id: string;
  chapterId: "CH01" | "CH04" | "CH05";
  eventId: "EV_CH01_POWER_RELAY" | "EV_CH04_EXTRACTION_PREP" | "EV_CH05_SERVER_PURGE";
  label: string;
  inputs: Array<{ itemId: string; quantity: number }>;
  output?: { itemId: string; quantity: number };
  statDeltas: Record<string, number>;
  flag: string;
}

export const CONTEXTUAL_ITEM_TRANSACTIONS: readonly ContextualItemTransaction[] = [
  {
    id: "f17_ch01_precision_relay",
    chapterId: "CH01",
    eventId: "EV_CH01_POWER_RELAY",
    label: "마이크로 퓨즈로 릴레이를 정밀 복구한다",
    inputs: [{ itemId: "itm_micro_fuse", quantity: 1 }],
    statDeltas: { noise: -1 },
    flag: "f17_ch01_precision_relay_done",
  },
  {
    id: "f17_ch04_verified_med_crate",
    chapterId: "CH04",
    eventId: "EV_CH04_EXTRACTION_PREP",
    label: "라벨과 봉인을 맞춰 의료 상자를 교환한다",
    inputs: [
      { itemId: "itm_box_label_roll", quantity: 1 },
      { itemId: "itm_container_seal", quantity: 1 },
      { itemId: "itm_med_crate_tag", quantity: 1 },
    ],
    output: { itemId: "itm_firstaid_kit_small", quantity: 1 },
    statDeltas: {},
    flag: "f17_ch04_verified_med_crate_done",
  },
  {
    id: "f17_ch05_server_stabilization",
    chapterId: "CH05",
    eventId: "EV_CH05_SERVER_PURGE",
    label: "회수 부품으로 서버를 임시 안정화한다",
    inputs: [
      { itemId: "itm_battery_cell_salvage", quantity: 1 },
      { itemId: "itm_cable_tie", quantity: 1 },
      { itemId: "itm_thermal_paste", quantity: 1 },
    ],
    statDeltas: { heat: -10 },
    flag: "f17_ch05_server_stabilization_done",
  },
];

export function canonicalItemId(value: unknown): string | null {
  const normalized = String(value ?? "").replace(/^(item|loot):/u, "").trim();
  if (!normalized) return null;
  return ITEM_ALIASES[normalized] ?? normalized;
}

export function validInventoryQuantity(value: unknown): number | null {
  const numeric = Number(value);
  const floored = Math.floor(numeric);
  return Number.isFinite(numeric) && floored >= 1 ? floored : null;
}

export function normalizeInventoryState(raw: unknown, itemLookup: (itemId: string) => Item | undefined): NormalizedInventory {
  if (!Array.isArray(raw)) return { inventory: [], quarantine: [{ code: "malformed_inventory" }] };
  const quantities = new Map<string, number>();
  const quarantine: InventoryQuarantineDiagnostic[] = [];
  raw.forEach((entry, rawIndex) => {
    if (!entry || typeof entry !== "object") {
      quarantine.push({ code: "malformed_entry", rawIndex });
      return;
    }
    const record = entry as Record<string, unknown>;
    const itemId = canonicalItemId(record.item_id);
    const quantity = validInventoryQuantity(record.quantity);
    if (!itemId || quantity === null) {
      quarantine.push({ code: "malformed_entry", itemId: itemId ?? undefined, rawIndex });
      return;
    }
    if (!itemLookup(itemId)) quarantine.push({ code: "unknown_item", itemId, rawIndex });
    quantities.set(itemId, Number(quantities.get(itemId) ?? 0) + quantity);
  });
  return {
    inventory: [...quantities].sort(([left], [right]) => left.localeCompare(right)).map(([item_id, quantity]) => ({ item_id, quantity })),
    quarantine,
  };
}

export function addInventoryQuantity(inventory: InventoryItem[], itemIdInput: unknown, quantityInput: unknown): InventoryItem[] | null {
  const itemId = canonicalItemId(itemIdInput);
  const quantity = validInventoryQuantity(quantityInput);
  if (!itemId || quantity === null) return null;
  const existing = inventory.find((entry) => canonicalItemId(entry.item_id) === itemId);
  if (existing) return inventory.map((entry) => canonicalItemId(entry.item_id) === itemId ? { item_id: itemId, quantity: entry.quantity + quantity } : entry);
  return [...inventory, { item_id: itemId, quantity }];
}

export function removeInventoryQuantity(inventory: InventoryItem[], itemIdInput: unknown, quantityInput: unknown): InventoryItem[] | null {
  const itemId = canonicalItemId(itemIdInput);
  const quantity = validInventoryQuantity(quantityInput);
  if (!itemId || quantity === null) return null;
  return inventory.map((entry) => canonicalItemId(entry.item_id) === itemId
    ? { item_id: itemId, quantity: Math.max(0, Number(entry.quantity ?? 0) - quantity) }
    : entry).filter((entry) => entry.quantity > 0);
}

export function inventoryCapacityTruth(inventory: InventoryItem[], itemLookup: (itemId: string) => Item | undefined): InventoryCapacityTruth {
  const providers = inventory
    .filter((entry) => entry.quantity > 0)
    .map((entry) => ({ itemId: entry.item_id, slots: Number(itemLookup(entry.item_id)?.stats?.slots ?? 0) }))
    .filter((entry) => Number.isFinite(entry.slots) && entry.slots > 0)
    .sort((left, right) => right.slots - left.slots || left.itemId.localeCompare(right.itemId));
  const provider = providers[0] ?? null;
  const occupiedSlots = inventory.reduce((sum, entry) => {
    const maxStack = Math.max(1, Math.floor(Number(itemLookup(entry.item_id)?.max_stack ?? 1)));
    return sum + Math.ceil(Math.max(0, Number(entry.quantity ?? 0)) / maxStack);
  }, 0);
  const capacitySlots = provider?.slots ?? 6;
  return { providerItemId: provider?.itemId ?? null, capacitySlots, occupiedSlots, overCapacitySlots: Math.max(0, occupiedSlots - capacitySlots) };
}

export function isProtectedItem(itemId: string, itemLookup: (itemId: string) => Item | undefined): boolean {
  const item = itemLookup(itemId);
  return PROTECTED_ITEM_IDS.has(itemId) || item?.category === "quest" || item?.subcategory === "document" || item?.equip_slot === "backpack";
}

export function resolveRuntimeLoadout(inventory: InventoryItem[], itemLookup: (itemId: string) => Item | undefined, equippedItems?: Record<string, string>): RuntimeLoadoutTruth {
  const quantity = new Map(inventory.map((entry) => [entry.item_id, Number(entry.quantity ?? 0)]));
  const normalizedEquipment = equippedItems === undefined ? null : normalizeEquippedItems(equippedItems, inventory, itemLookup);
  const roles: RuntimeLoadoutRole[] = [];
  let utilityChance = 0;
  const utilityItemIds: string[] = [];
  const labels = new Set<string>();
  for (const entry of inventory) {
    if (entry.quantity <= 0) continue;
    const item = itemLookup(entry.item_id);
    for (const role of item?.runtime_roles ?? []) {
      if (role.role_id === "main_hand") {
        if (normalizedEquipment && normalizedEquipment.main_hand !== entry.item_id) continue;
        if (role.ammo_item_id && Number(quantity.get(role.ammo_item_id) ?? 0) < 1) continue;
        roles.push({ itemId: entry.item_id, roleId: role.role_id, chanceBonus: Number(role.chance_bonus ?? 0), attack: Number(item?.stats?.attack ?? 0), noise: Number(item?.stats?.noise ?? 0), ammoItemId: role.ammo_item_id });
      } else if (role.role_id === "rescue_utility" || role.role_id === "power_support") {
        utilityChance += Math.max(0, Number(role.chance_bonus ?? 0));
        utilityItemIds.push(entry.item_id);
        labels.add(role.role_id === "rescue_utility" ? "구조 라인" : "전원 보조");
      }
    }
  }
  roles.sort((left, right) => right.attack - left.attack || left.noise - right.noise || left.itemId.localeCompare(right.itemId));
  const mainHand = roles[0] ?? null;
  const armorItemIds = normalizedEquipment
    ? Object.values(normalizedEquipment).filter((itemId) => {
        const item = itemLookup(itemId);
        return item?.category === "gear" && Number(item.stats?.cut_resist ?? 0) > 0;
      }).sort()
    : [];
  const armorReduction = Math.min(8, armorItemIds.reduce((sum, itemId) => sum + Math.max(0, Number(itemLookup(itemId)?.stats?.cut_resist ?? 0)) / 4, 0));
  const medical = inventory
    .filter((entry) => entry.quantity > 0)
    .map((entry) => ({ itemId: entry.item_id, item: itemLookup(entry.item_id) }))
    .filter((entry) => isMedicalSupply(entry.item))
    .map((entry) => ({ ...entry, effect: resolveItemUseEffect(entry.item) }))
    .filter((entry) => entry.effect)
    .sort((left, right) => {
      const leftValue = Math.abs(Number(left.effect?.injuryDelta ?? 0)) + Math.abs(Number(left.effect?.contaminationDelta ?? 0));
      const rightValue = Math.abs(Number(right.effect?.injuryDelta ?? 0)) + Math.abs(Number(right.effect?.contaminationDelta ?? 0));
      return rightValue - leftValue || left.itemId.localeCompare(right.itemId);
    })[0] ?? null;
  const medicalValue = medical ? Math.abs(Number(medical.effect?.injuryDelta ?? 0)) + Math.abs(Number(medical.effect?.contaminationDelta ?? 0)) : 0;
  const medicalChance = medical ? Math.min(0.12, 0.04 + medicalValue / 400) : 0;
  if (mainHand) labels.add(mainHand.ammoItemId ? "탄약 확인 사격" : "거리 확보 도구");
  if (armorReduction > 0) labels.add(`방호 ${armorItemIds.map((itemId) => itemLookup(itemId)?.name_ko ?? itemId).join("+")}`);
  if (medical) labels.add(`응급 ${medical.item?.name_ko ?? medical.itemId}`);
  return {
    mainHand,
    armorReduction,
    armorItemIds,
    medicalChance,
    medicalItemId: medical?.itemId ?? null,
    medicalItemLabel: medical?.item?.name_ko ?? null,
    utilityChance: Math.min(0.2, utilityChance),
    utilityItemIds: utilityItemIds.sort(),
    labels: [...labels],
  };
}

export function exactSacrificeCandidate(inventory: InventoryItem[], itemLookup: (itemId: string) => Item | undefined): { itemId: string; label: string } | null {
  return inventory
    .filter((entry) => entry.quantity > 0 && itemLookup(entry.item_id)?.runtime_sacrificable === true && !isProtectedItem(entry.item_id, itemLookup))
    .map((entry) => ({ itemId: entry.item_id, label: itemLookup(entry.item_id)?.name_ko ?? entry.item_id, value: Number(itemLookup(entry.item_id)?.value ?? 0) }))
    .sort((left, right) => left.value - right.value || left.itemId.localeCompare(right.itemId))[0] ?? null;
}

export function applyContextualItemTransaction(state: Pick<GameState, "currentChapterId" | "currentEventId" | "inventory" | "stats" | "flags" | "itemRuntimeReceipts">, transactionId: string): Partial<GameState> | null {
  const transaction = CONTEXTUAL_ITEM_TRANSACTIONS.find((entry) => entry.id === transactionId);
  if (!transaction || state.currentChapterId !== transaction.chapterId || state.currentEventId !== transaction.eventId || state.flags[transaction.flag]) return null;
  const quantities = new Map(state.inventory.map((entry) => [entry.item_id, Number(entry.quantity ?? 0)]));
  if (!transaction.inputs.every((input) => Number(quantities.get(input.itemId) ?? 0) >= input.quantity)) return null;
  let inventory = state.inventory;
  for (const input of transaction.inputs) inventory = removeInventoryQuantity(inventory, input.itemId, input.quantity) ?? inventory;
  if (transaction.output) inventory = addInventoryQuantity(inventory, transaction.output.itemId, transaction.output.quantity) ?? inventory;
  const stats = { ...state.stats };
  for (const [key, delta] of Object.entries(transaction.statDeltas)) stats[key] = Math.max(0, Number(stats[key] ?? 0) + delta);
  const receipt: ItemRuntimeReceipt = { id: transaction.id, kind: "contextual_transaction", itemIds: [...transaction.inputs.map((input) => input.itemId), ...(transaction.output ? [transaction.output.itemId] : [])], outcome: "success", chapterId: transaction.chapterId, eventId: transaction.eventId };
  return { inventory, stats, flags: { ...state.flags, [transaction.flag]: true }, itemRuntimeReceipts: [...state.itemRuntimeReceipts, receipt].slice(-100) };
}
