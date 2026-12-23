import type {
  Chapter,
  Choice,
  Effect,
  Encounter,
  Enemy,
  GameEvent,
  LastChoiceAxisMutation,
  LastChoiceItemMutation,
  LastChoiceMutationSource,
  LastChoiceReceipt,
  LootTable,
} from "../types/game";
import { stripConditionPrefix } from "../engine/conditions";
import { canonicalItemId } from "./inventoryResourceSafety";
import { isRelationshipStatKey } from "./relationshipLedger";

export const LAST_CHOICE_RECEIPT_SCHEMA_VERSION = 1 as const;
export const LAST_CHOICE_MAX_MUTATIONS = 64;

export interface LastChoiceTransaction {
  chapterId: string;
  sourceEventId: string;
  sourceNodeId: string | null;
  choiceId: string;
  choiceLabel: string;
  sourceFingerprint: string;
  nextEventId: string | null;
  axisMutations: LastChoiceAxisMutation[];
  itemMutations: LastChoiceItemMutation[];
}

export interface LastChoiceContentAuthority {
  getEncounter: (id: string) => Encounter | undefined;
  getEnemy: (id: string) => Enemy | undefined;
  getLootTable: (id: string) => LootTable | undefined;
}

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, entry]) => [key, stableValue(entry)]));
  }
  return value;
}

export function stableJson(value: unknown): string {
  return JSON.stringify(stableValue(value));
}

export function stableHash(value: unknown): string {
  const text = stableJson(value);
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return `fnv1a32:${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

function effectFingerprint(effect: Effect): unknown {
  return { op: effect.op, target: effect.target, value: effect.value ?? null, meta: effect.meta ?? null };
}

export function choiceSourceFingerprint(event: GameEvent, choice: Choice): string {
  return stableHash({
    chapterEventId: event.event_id,
    eventNodeId: event.node_id,
    choiceId: choice.choice_id,
    choiceLabel: choice.label,
    nextEventId: choice.next_event_id ?? event.next_event_id ?? null,
    choiceEffects: (choice.effects ?? []).map(effectFingerprint),
    onCompleteEffects: (event.on_complete_effects ?? []).map(effectFingerprint),
    combatVictoryEffects: (event.combat?.victory_effects ?? []).map(effectFingerprint),
    combatEncounterTableId: event.combat?.encounter_table_id ?? null,
    combatBossId: event.combat?.boss_id ?? null,
  });
}

export function beginLastChoiceTransaction(chapterId: string, event: GameEvent, choice: Choice): LastChoiceTransaction {
  return {
    chapterId,
    sourceEventId: event.event_id,
    sourceNodeId: event.node_id ?? null,
    choiceId: choice.choice_id,
    choiceLabel: choice.label,
    sourceFingerprint: choiceSourceFingerprint(event, choice),
    nextEventId: choice.next_event_id ?? event.next_event_id ?? null,
    axisMutations: [],
    itemMutations: [],
  };
}

export function mutationSource(path: LastChoiceMutationSource["path"], index: number, effect: Pick<Effect, "op" | "target">): LastChoiceMutationSource {
  return { path, index, op: effect.op, target: stripConditionPrefix(String(effect.target ?? "")) };
}

export function axisKind(key: string): LastChoiceAxisMutation["kind"] {
  if (isRelationshipStatKey(key)) return "relationship";
  if (key.includes("route") || key.includes("path") || key.includes("alignment")) return "route";
  return "survival";
}

export function appendAxisMutation(transaction: LastChoiceTransaction | null, mutation: LastChoiceAxisMutation): void {
  if (!transaction || transaction.axisMutations.length >= LAST_CHOICE_MAX_MUTATIONS) return;
  if (Object.is(mutation.before, mutation.after)) return;
  transaction.axisMutations.push(mutation);
}

export function appendItemMutation(transaction: LastChoiceTransaction | null, mutation: LastChoiceItemMutation): void {
  if (!transaction || transaction.itemMutations.length >= LAST_CHOICE_MAX_MUTATIONS || mutation.delta === 0) return;
  const itemId = canonicalItemId(mutation.itemId);
  if (!itemId) return;
  transaction.itemMutations.push({ ...mutation, itemId });
}

function finiteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function validSource(value: unknown): value is LastChoiceMutationSource {
  if (!value || typeof value !== "object") return false;
  const source = value as LastChoiceMutationSource;
  return ["choice.effects", "event.on_complete_effects", "combat.victory_effects", "loot_table", "enemy_drop"].includes(source.path)
    && Number.isInteger(source.index) && source.index >= 0
    && typeof source.op === "string" && source.op.length > 0
    && typeof source.target === "string" && source.target.length > 0;
}

export function normalizeLastChoiceReceipt(value: unknown): LastChoiceReceipt | null {
  if (!value || typeof value !== "object") return null;
  const receipt = value as LastChoiceReceipt;
  if (receipt.schemaVersion !== 1 || !Number.isInteger(receipt.sequence) || receipt.sequence < 1) return null;
  if (![receipt.chapterId, receipt.sourceEventId, receipt.choiceId, receipt.choiceLabel, receipt.sourceFingerprint, receipt.receiptId].every((entry) => typeof entry === "string" && entry.length > 0)) return null;
  if (!["immediate", "combat_victory", "interrupted_failure"].includes(receipt.resolution) || !finiteNumber(receipt.committedAtElapsedHours)) return null;
  if (!Array.isArray(receipt.axisMutations) || !Array.isArray(receipt.itemMutations)) return null;
  if (receipt.axisMutations.length > LAST_CHOICE_MAX_MUTATIONS || receipt.itemMutations.length > LAST_CHOICE_MAX_MUTATIONS) return null;
  const axisMutations = receipt.axisMutations.filter((entry) => {
    if (!entry || typeof entry.key !== "string" || !["survival", "route", "relationship"].includes(entry.kind) || !validSource(entry.source)) return false;
    if (entry.delta !== undefined && !finiteNumber(entry.delta)) return false;
    return [entry.before, entry.after].every((part) => part === null || typeof part === "string" || typeof part === "boolean" || finiteNumber(part));
  });
  const itemMutations = receipt.itemMutations.filter((entry) => entry && typeof entry.itemId === "string" && entry.itemId.length > 0
    && [entry.beforeQty, entry.afterQty, entry.delta].every(finiteNumber) && validSource(entry.source));
  if (axisMutations.length !== receipt.axisMutations.length || itemMutations.length !== receipt.itemMutations.length) return null;
  return {
    ...receipt,
    sourceNodeId: typeof receipt.sourceNodeId === "string" ? receipt.sourceNodeId : null,
    nextEventId: typeof receipt.nextEventId === "string" ? receipt.nextEventId : null,
    axisMutations: axisMutations.map((entry) => ({ ...entry, source: { ...entry.source } })),
    itemMutations: itemMutations.map((entry) => ({ ...entry, itemId: canonicalItemId(entry.itemId) ?? entry.itemId, source: { ...entry.source } })),
  };
}

function sourceEffect(event: GameEvent, choice: Choice, source: LastChoiceMutationSource): Effect | null {
  if (source.path === "choice.effects") return choice.effects?.[source.index] ?? null;
  if (source.path === "event.on_complete_effects") return event.on_complete_effects?.[source.index] ?? null;
  if (source.path === "combat.victory_effects") return event.combat?.victory_effects?.[source.index] ?? null;
  return null;
}

function sourceMatches(event: GameEvent, choice: Choice, source: LastChoiceMutationSource): boolean {
  if (source.path === "loot_table") {
    const tables = [
      ...(choice.effects ?? []).filter((effect) => effect.op === "grant_loot_table").map((effect) => stripConditionPrefix(effect.target)),
      ...(event.on_complete_effects ?? []).filter((effect) => effect.op === "grant_loot_table").map((effect) => stripConditionPrefix(effect.target)),
      ...(event.combat?.victory_effects ?? []).filter((effect) => effect.op === "grant_loot_table").map((effect) => stripConditionPrefix(effect.target)),
    ];
    return source.op === "grant_loot_table" && tables.includes(source.target);
  }
  if (source.path === "enemy_drop") return source.op === "grant_item" || source.op === "grant_loot_table";
  const effect = sourceEffect(event, choice, source);
  return Boolean(effect && effect.op === source.op && stripConditionPrefix(effect.target) === source.target);
}

function directAxisMatches(source: LastChoiceMutationSource, key: string): boolean {
  if (!["choice.effects", "event.on_complete_effects", "combat.victory_effects"].includes(source.path)) return false;
  if (!["add_stat", "sub_stat", "add_trust", "add_reputation", "set_value", "set_route"].includes(source.op)) return false;
  if (source.target === "hp") return key === "injury";
  if (source.target === "contamination") return key === "contamination" || key === "infection";
  return key === source.target;
}

function directItemMatches(source: LastChoiceMutationSource, itemId: string): boolean {
  return ["choice.effects", "event.on_complete_effects", "combat.victory_effects"].includes(source.path)
    && ["grant_item", "remove_item"].includes(source.op)
    && canonicalItemId(source.target) === itemId;
}

function lootTableContains(authority: LastChoiceContentAuthority | undefined, tableId: string, itemId: string): boolean {
  return Boolean(authority?.getLootTable(tableId)?.entries.some((entry) => canonicalItemId(entry.item_id) === itemId));
}

function encounterEnemies(event: GameEvent, authority: LastChoiceContentAuthority | undefined): Enemy[] {
  if (!authority || !event.combat) return [];
  const encounter = authority.getEncounter(event.combat.encounter_table_id);
  const ids = new Set([
    ...(event.combat.boss_id ? [event.combat.boss_id] : []),
    ...(encounter?.units ?? []).map((entry) => entry.enemy_id),
    ...(encounter?.enemies ?? []).map((entry) => entry.enemy_id),
  ]);
  return [...ids].map((id) => authority.getEnemy(id)).filter((enemy): enemy is Enemy => Boolean(enemy));
}

function itemMutationMatches(event: GameEvent, mutation: LastChoiceItemMutation, authority: LastChoiceContentAuthority | undefined): boolean {
  const itemId = canonicalItemId(mutation.itemId);
  if (!itemId) return false;
  const source = mutation.source;
  if (directItemMatches(source, itemId)) return true;
  if (source.path === "loot_table") return source.op === "grant_loot_table" && lootTableContains(authority, source.target, itemId);
  if (source.path !== "enemy_drop") return false;
  const enemies = encounterEnemies(event, authority);
  if (source.op === "grant_item") return canonicalItemId(source.target) === itemId
    && enemies.some((enemy) => canonicalItemId((enemy.drops ?? [])[source.index]) === itemId);
  if (source.op === "grant_loot_table") return enemies.some((enemy) => enemy.loot_table_id === source.target && (enemy.drops?.length ?? 0) === source.index)
    && lootTableContains(authority, source.target, itemId);
  return false;
}

export function validateLastChoiceReceipt(receipt: LastChoiceReceipt | null, chapter: Chapter | undefined, authority?: LastChoiceContentAuthority): LastChoiceReceipt | null {
  if (!receipt || !chapter || receipt.chapterId !== chapter.chapter_id) return null;
  const event = chapter.events.find((entry) => entry.event_id === receipt.sourceEventId);
  const choice = event?.choices?.find((entry) => entry.choice_id === receipt.choiceId);
  if (!event || !choice || choice.label !== receipt.choiceLabel) return null;
  if (receipt.sourceFingerprint !== choiceSourceFingerprint(event, choice)) return null;
  if (receipt.nextEventId !== (choice.next_event_id ?? event.next_event_id ?? null)) return null;
  if (![...receipt.axisMutations, ...receipt.itemMutations].every((mutation) => sourceMatches(event, choice, mutation.source))) return null;
  if (!receipt.axisMutations.every((mutation) => directAxisMatches(mutation.source, mutation.key))) return null;
  if (!receipt.itemMutations.every((mutation) => itemMutationMatches(event, mutation, authority))) return null;
  return receipt;
}

export function commitLastChoiceTransaction(transaction: LastChoiceTransaction, sequence: number, elapsedHours: number, resolution: LastChoiceReceipt["resolution"]): LastChoiceReceipt {
  const receipt: LastChoiceReceipt = {
    schemaVersion: LAST_CHOICE_RECEIPT_SCHEMA_VERSION,
    receiptId: `${transaction.chapterId}:${transaction.sourceEventId}:${transaction.choiceId}:${sequence}`,
    sequence,
    chapterId: transaction.chapterId,
    sourceEventId: transaction.sourceEventId,
    sourceNodeId: transaction.sourceNodeId,
    choiceId: transaction.choiceId,
    choiceLabel: transaction.choiceLabel,
    sourceFingerprint: transaction.sourceFingerprint,
    resolution,
    nextEventId: transaction.nextEventId,
    committedAtElapsedHours: Number(elapsedHours ?? 0),
    axisMutations: transaction.axisMutations.map((entry) => ({ ...entry, source: { ...entry.source } })),
    itemMutations: transaction.itemMutations.map((entry) => ({ ...entry, source: { ...entry.source } })),
  };
  return receipt;
}
