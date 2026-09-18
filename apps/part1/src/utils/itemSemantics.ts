import type { Chapter, Choice, InventoryItem, Item, LootTable, LootTableEntry } from "../types/game";

export interface ItemUseEffect {
  injuryDelta: number;
  infectionDelta: number;
  contaminationDelta: number;
  staminaDelta: number;
  mentalDelta: number;
  statDeltas: Record<string, number>;
  statSets: Record<string, number>;
  consume: boolean;
  label: string;
}

const CHAPTER_ID = /^CH(\d{2})$/u;

function chapterNumber(chapterId: string | null | undefined): number | null {
  const match = CHAPTER_ID.exec(String(chapterId ?? "").toUpperCase());
  return match ? Number(match[1]) : null;
}

export function isItemEligibleForChapter(item: Item | undefined, chapterId: string | null | undefined): boolean {
  if (!item) return false;
  const introduced = chapterNumber(item.introduced_in);
  const current = chapterNumber(chapterId);
  return introduced === null || current === null || introduced <= current;
}

function addDelta(target: Record<string, number>, key: string, value: number): void {
  target[key] = Number(target[key] ?? 0) + value;
}

function signed(value: number): string {
  return value > 0 ? `+${value}` : String(value);
}

/**
 * Active item semantics are defined only by the typed `effects` array. Names,
 * descriptions and tags are presentation/categorisation data and never invent
 * a runtime effect.
 */
export function resolveItemUseEffect(item: Item | undefined): ItemUseEffect | null {
  if (!item || !Array.isArray(item.effects) || item.effects.length === 0) return null;

  const statDeltas: Record<string, number> = {};
  const statSets: Record<string, number> = {};
  const labels: string[] = [];

  for (const effect of item.effects) {
    const value = Number(effect.value ?? 0);
    if (!Number.isFinite(value)) continue;

    switch (effect.effect_type) {
      case "heal":
      case "modify_stat:hp":
        addDelta(statDeltas, "injury", -Math.abs(value));
        labels.push(`부상 ${signed(-Math.abs(value))}`);
        break;
      case "reduce_contamination":
        addDelta(statDeltas, "infection", -Math.abs(value));
        addDelta(statDeltas, "contamination", -Math.abs(value));
        labels.push(`감염·오염 ${signed(-Math.abs(value))}`);
        break;
      case "modify_stat:contamination":
        addDelta(statDeltas, "infection", value);
        addDelta(statDeltas, "contamination", value);
        labels.push(`감염·오염 ${signed(value)}`);
        break;
      case "restore_stamina":
        addDelta(statDeltas, "stamina", Math.abs(value));
        labels.push(`기력 ${signed(Math.abs(value))}`);
        break;
      case "restore_mental":
        addDelta(statDeltas, "mental", Math.abs(value));
        labels.push(`정신 ${signed(Math.abs(value))}`);
        break;
      case "restore_battery":
        addDelta(statDeltas, "battery_charge", Math.abs(value));
        labels.push(`배터리 ${signed(Math.abs(value))}`);
        break;
      case "reduce_heat":
        addDelta(statDeltas, "heat", -Math.abs(value));
        labels.push(`열 ${signed(-Math.abs(value))}`);
        break;
      case "restore_filter":
      case "modify_stat:filter_integrity":
        addDelta(statDeltas, "filter_integrity", Math.abs(value));
        labels.push(`필터 ${signed(Math.abs(value))}`);
        break;
      case "add_noise":
      case "modify_stat:noise":
        addDelta(statDeltas, "noise", value);
        labels.push(`소음 ${signed(value)}`);
        break;
      case "temp_resist":
        addDelta(statDeltas, "temporary_resistance", Math.abs(value));
        labels.push(`임시 저항 ${signed(Math.abs(value))}`);
        break;
      case "clear_stagger":
        statSets.stagger = 0;
        labels.push("경직 해제");
        break;
    }
  }

  if (Object.keys(statDeltas).length === 0 && Object.keys(statSets).length === 0) return null;

  return {
    injuryDelta: statDeltas.injury ?? 0,
    infectionDelta: statDeltas.infection ?? 0,
    contaminationDelta: statDeltas.contamination ?? 0,
    staminaDelta: statDeltas.stamina ?? 0,
    mentalDelta: statDeltas.mental ?? 0,
    statDeltas,
    statSets,
    // Every active effect is one-shot unless content explicitly declares a
    // passive/persistent use mode. This prevents non-consumable infinite use.
    consume: item.use_mode !== "persistent" && item.use_mode !== "passive",
    label: labels.join(" / "),
  };
}

export function isMedicalSupply(item: Item | undefined): boolean {
  const effect = resolveItemUseEffect(item);
  const classifiedMedical = item?.subcategory === "medical" || item?.tags?.includes("medical");
  return Boolean(classifiedMedical && effect && (effect.injuryDelta < 0 || effect.infectionDelta < 0 || effect.contaminationDelta < 0));
}

function hashSeed(value: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function seededRandom(seed: string): () => number {
  let state = hashSeed(seed);
  return () => {
    state += 0x6d2b79f5;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function takeWeighted(entries: LootTableEntry[], random: () => number): LootTableEntry | null {
  const total = entries.reduce((sum, entry) => sum + Math.max(0, Number(entry.weight ?? 0)), 0);
  if (total <= 0) return entries[0] ?? null;
  let cursor = random() * total;
  for (const entry of entries) {
    cursor -= Math.max(0, Number(entry.weight ?? 0));
    if (cursor < 0) return entry;
  }
  return entries.at(-1) ?? null;
}

export function requiredItemIdsForChapter(chapter: Chapter | undefined): string[] {
  if (!chapter) return [];
  const ids = new Set<string>();
  for (const event of chapter.events) {
    for (const choice of event.choices ?? []) {
      for (const condition of choice.conditions ?? []) {
        const match = /^item:([^<>=!]+)(?:>=|>|==)\s*\d+/u.exec(String(condition).trim());
        if (match) ids.add(match[1].trim());
      }
    }
  }
  return [...ids].sort();
}

export function requiredChoiceItemCosts(choice: Choice): Record<string, number> {
  const costs: Record<string, number> = {};
  for (const effect of choice.effects ?? []) {
    if (effect.op !== "remove_item") continue;
    const itemId = String(effect.target ?? "").replace(/^(item|loot):/u, "").trim();
    if (!itemId) continue;
    costs[itemId] = Number(costs[itemId] ?? 0) + Math.max(0, Math.floor(Number(effect.value ?? 1)));
  }
  return costs;
}

export function canAffordChoiceItemCosts(choice: Choice, inventory: InventoryItem[]): boolean {
  const quantities = new Map(inventory.map((entry) => [entry.item_id, Math.max(0, Number(entry.quantity ?? 0))]));
  return Object.entries(requiredChoiceItemCosts(choice)).every(([itemId, cost]) => Number(quantities.get(itemId) ?? 0) >= cost);
}

export interface LootResolutionContext {
  seed: string;
  chapterId: string | null | undefined;
  requiredItemIds: string[];
  inventory: InventoryItem[];
  itemLookup: (itemId: string) => Item | undefined;
}

export function resolveWeightedLoot(
  table: LootTable,
  context: LootResolutionContext,
): Array<{ item_id: string; qty: number }> {
  const eligible = table.entries.filter((entry) => isItemEligibleForChapter(context.itemLookup(entry.item_id), context.chapterId));
  const remaining = [...eligible];
  const selected: LootTableEntry[] = [];
  const owned = new Set(context.inventory.filter((entry) => entry.quantity > 0).map((entry) => entry.item_id));
  const progressEntry = context.requiredItemIds
    .filter((itemId) => !owned.has(itemId))
    .map((itemId) => remaining.find((entry) => entry.item_id === itemId))
    .find((entry): entry is LootTableEntry => Boolean(entry));

  if (progressEntry) {
    selected.push(progressEntry);
    remaining.splice(remaining.indexOf(progressEntry), 1);
  }

  const random = seededRandom(context.seed);
  const rolls = Math.min(eligible.length, Math.max(1, Math.floor(Number(table.rolls) || 1)));
  while (selected.length < rolls && remaining.length > 0) {
    const picked = takeWeighted(remaining, random);
    if (!picked) break;
    selected.push(picked);
    remaining.splice(remaining.indexOf(picked), 1);
  }

  return selected.map((entry) => {
    const min = Math.max(1, Math.floor(Number(entry.qty_min ?? 1)));
    const max = Math.max(min, Math.floor(Number(entry.qty_max ?? min)));
    const qty = min + Math.floor(random() * (max - min + 1));
    return { item_id: entry.item_id, qty };
  });
}
