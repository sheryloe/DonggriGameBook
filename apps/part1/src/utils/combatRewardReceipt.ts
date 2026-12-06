import type { BattleState, Chapter, Effect, GameEvent, GameState } from "../types/game";
import { stripConditionPrefix } from "../engine/conditions";
import { stableHash } from "./lastChoiceReceipt";

export const COMBAT_REWARD_RECEIPT_SCHEMA_VERSION = 1 as const;

export interface CombatRewardTransaction {
  chapterId: string;
  sourceEventId: string;
  sourceNodeId: string | null;
  encounterTableId: string;
  bossId: string | null;
  primaryEnemyId: string | null;
  sourceFingerprint: string;
  effects: NonNullable<GameState["lastCombatRewardReceipt"]>["effects"];
}

function effectPayload(effect: Effect) {
  return {
    op: effect.op,
    target: stripConditionPrefix(String(effect.target ?? "")),
    value: effect.value ?? null,
    meta: effect.meta ?? null,
  };
}

export function combatRewardSourceFingerprint(event: GameEvent): string {
  return stableHash({
    eventId: event.event_id,
    nodeId: event.node_id ?? null,
    encounterTableId: event.combat?.encounter_table_id ?? null,
    bossId: event.combat?.boss_id ?? null,
    victoryEffects: (event.combat?.victory_effects ?? []).map(effectPayload),
  });
}

export function combatRewardStateHash(state: Pick<GameState, "stats" | "flags" | "inventory">): string {
  return stableHash({
    stats: state.stats,
    flags: state.flags,
    inventory: state.inventory.map((entry) => ({ item_id: entry.item_id, quantity: entry.quantity })),
  });
}

export function beginCombatRewardTransaction(chapterId: string, event: GameEvent, battle: BattleState): CombatRewardTransaction | null {
  if (!event.combat || (event.combat.victory_effects?.length ?? 0) === 0) return null;
  return {
    chapterId,
    sourceEventId: event.event_id,
    sourceNodeId: event.node_id ?? null,
    encounterTableId: event.combat.encounter_table_id,
    bossId: event.combat.boss_id ?? null,
    primaryEnemyId: battle.primaryEnemyId ?? null,
    sourceFingerprint: combatRewardSourceFingerprint(event),
    effects: [],
  };
}

export function appendCombatRewardEffect(
  transaction: CombatRewardTransaction | null,
  effectIndex: number,
  effect: Effect,
  beforeStateHash: string,
  afterStateHash: string,
): void {
  if (!transaction) return;
  transaction.effects.push({
    effectIndex,
    op: effect.op,
    target: stripConditionPrefix(String(effect.target ?? "")),
    value: effect.value ?? null,
    effectFingerprint: stableHash(effectPayload(effect)),
    beforeStateHash,
    afterStateHash,
  });
}

export function normalizeCombatRewardReceipt(value: unknown): GameState["lastCombatRewardReceipt"] {
  if (!value || typeof value !== "object") return null;
  const receipt = value as NonNullable<GameState["lastCombatRewardReceipt"]>;
  if (receipt.schemaVersion !== 1 || !Number.isInteger(receipt.sequence) || receipt.sequence < 1) return null;
  if (![receipt.receiptId, receipt.chapterId, receipt.sourceEventId, receipt.encounterTableId, receipt.sourceFingerprint].every((entry) => typeof entry === "string" && entry.length > 0)) return null;
  if (!Array.isArray(receipt.effects) || receipt.effects.length < 1) return null;
  if (!receipt.effects.every((row, index) => row.effectIndex === index
    && typeof row.op === "string" && row.op.length > 0
    && typeof row.target === "string" && row.target.length > 0
    && typeof row.effectFingerprint === "string"
    && typeof row.beforeStateHash === "string"
    && typeof row.afterStateHash === "string")) return null;
  return {
    ...receipt,
    sourceNodeId: typeof receipt.sourceNodeId === "string" ? receipt.sourceNodeId : null,
    bossId: typeof receipt.bossId === "string" ? receipt.bossId : null,
    primaryEnemyId: typeof receipt.primaryEnemyId === "string" ? receipt.primaryEnemyId : null,
    effects: receipt.effects.map((row) => ({ ...row })),
  };
}

export function validateCombatRewardReceipt(receipt: GameState["lastCombatRewardReceipt"], chapter: Chapter | undefined): GameState["lastCombatRewardReceipt"] {
  if (!receipt || !chapter || chapter.chapter_id !== receipt.chapterId) return null;
  const event = chapter.events.find((entry) => entry.event_id === receipt.sourceEventId);
  const effects = event?.combat?.victory_effects ?? [];
  if (!event?.combat || effects.length === 0 || effects.length !== receipt.effects.length) return null;
  if (event.combat.encounter_table_id !== receipt.encounterTableId || (event.combat.boss_id ?? null) !== receipt.bossId) return null;
  if (combatRewardSourceFingerprint(event) !== receipt.sourceFingerprint) return null;
  if (!effects.every((effect, index) => receipt.effects[index].effectFingerprint === stableHash(effectPayload(effect)))) return null;
  return receipt;
}

export function commitCombatRewardTransaction(
  transaction: CombatRewardTransaction,
  sequence: number,
  elapsedHours: number,
): NonNullable<GameState["lastCombatRewardReceipt"]> {
  return {
    schemaVersion: COMBAT_REWARD_RECEIPT_SCHEMA_VERSION,
    receiptId: `${transaction.chapterId}:${transaction.sourceEventId}:combat-reward:${sequence}`,
    sequence,
    chapterId: transaction.chapterId,
    sourceEventId: transaction.sourceEventId,
    sourceNodeId: transaction.sourceNodeId,
    encounterTableId: transaction.encounterTableId,
    bossId: transaction.bossId,
    primaryEnemyId: transaction.primaryEnemyId,
    sourceFingerprint: transaction.sourceFingerprint,
    committedAtElapsedHours: Number(elapsedHours ?? 0),
    effects: transaction.effects.map((row) => ({ ...row })),
  };
}
