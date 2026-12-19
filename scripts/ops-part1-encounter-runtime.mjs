#!/usr/bin/env node
/**
 * T-004: expose authored combat choices and resolve their effects exactly once.
 *
 * Plan:  node scripts/ops-part1-encounter-runtime.mjs
 * Apply: node scripts/ops-part1-encounter-runtime.mjs --apply --confirm-part1-encounter-runtime
 */

import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-13\p1-encounter-agency\ops-attempts\runtime`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-encounter-runtime");
const TARGETS = [
  { relative: "apps/part1/src/types/game.ts", sha256: "bea60d64d99de83f5082a200344b9d16887bae1e0ed91a4be58def809c97a929" },
  { relative: "apps/part1/src/store/gameStore.ts", sha256: "3d464e8439ff3fa8f4d8e8d89a550e49cc254896b75b8616da8f7d0b4a45c758" },
  { relative: "apps/part1/src/engine/eventRunner.ts", sha256: "4162461a0aa9d1d7eeb0a0777cf1dd514c9d16b7c284f243e6ffe28a21d054b6" },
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
  const raw = readFileSync(path, "utf8");
  const currentSha256 = sha256(Buffer.from(raw, "utf8"));
  if (currentSha256 !== target.sha256) throw new Error(`source_hash_drift:${target.relative}:${target.sha256}:${currentSha256}`);
  return { ...target, path, raw, nextRaw: raw };
});

const types = sources.find((entry) => entry.relative.endsWith("types/game.ts"));
types.nextRaw = replaceExact(
  types.nextRaw,
  '  encounterKind: "infected" | "human" | "environment";\n}',
  '  encounterKind: "infected" | "human" | "environment";\n  sourceEventId?: string;\n  pendingChoiceId?: string;\n  pendingChoiceEffects?: Effect[];\n  pendingNextEventId?: string | null;\n}',
  "battle-state-pending-choice"
);

const store = sources.find((entry) => entry.relative.endsWith("store/gameStore.ts"));
store.nextRaw = replaceExact(
  store.nextRaw,
  'import type { GameState, RestKind } from "../types/game";',
  'import type { BattleState, GameState, RestKind } from "../types/game";',
  "store-battle-state-import"
);
store.nextRaw = replaceExact(
  store.nextRaw,
  '  startBattle: (enemyGroupId: string) => void;',
  '  startBattle: (enemyGroupId: string, context?: Partial<Pick<BattleState, "sourceEventId" | "pendingChoiceId" | "pendingChoiceEffects" | "pendingNextEventId">>) => void;',
  "store-start-battle-contract"
);
store.nextRaw = replaceExact(
  store.nextRaw,
  '      startBattle: (enemyGroupId) => {\n        const { enemyId, enemy } = contentLoader.getPrimaryEnemy(enemyGroupId);\n        const basePressure = Number(enemy?.base_stats?.noise_response ?? enemy?.speed ?? enemy?.level ?? 12);\n        const initialPressure = Math.max(70, Math.min(120, 82 + basePressure));\n        const archetype = String(enemy?.archetype ?? enemyId).toLowerCase();\n        const encounterKind = archetype.includes("human") || archetype.includes("raider") || archetype.includes("survivor") ? "human" : "infected";\n        set({ battleState: { active: true, enemyGroupId, primaryEnemyId: enemyId, turn: 1, log: ["[조우] 소리가 먼저 닿았다. 위협과의 거리를 다시 재야 한다."], threatPressure: initialPressure, maxThreatPressure: initialPressure, encounterKind } });\n      },',
  '      startBattle: (enemyGroupId, context = {}) => {\n        const { enemyId, enemy } = contentLoader.getPrimaryEnemy(enemyGroupId);\n        const basePressure = Number(enemy?.base_stats?.noise_response ?? enemy?.speed ?? enemy?.level ?? 12);\n        const initialPressure = Math.max(70, Math.min(120, 82 + basePressure));\n        const archetype = String(enemy?.archetype ?? enemyId).toLowerCase();\n        const encounterKind = archetype.includes("human") || archetype.includes("raider") || archetype.includes("survivor") ? "human" : "infected";\n        set({ battleState: {\n          active: true,\n          enemyGroupId,\n          primaryEnemyId: enemyId,\n          turn: 1,\n          log: ["[조우] 소리가 먼저 닿았다. 위협과의 거리를 다시 재야 한다."],\n          threatPressure: initialPressure,\n          maxThreatPressure: initialPressure,\n          encounterKind,\n          sourceEventId: context.sourceEventId,\n          pendingChoiceId: context.pendingChoiceId,\n          pendingChoiceEffects: [...(context.pendingChoiceEffects ?? [])],\n          pendingNextEventId: context.pendingNextEventId ?? null,\n        } });\n      },',
  "store-start-battle-state"
);

const runner = sources.find((entry) => entry.relative.endsWith("engine/eventRunner.ts"));
runner.nextRaw = replaceExact(
  runner.nextRaw,
  'import { Choice, Effect, GameEvent, LootTable } from "../types/game";',
  'import { BattleState, Choice, Effect, GameEvent, LootTable } from "../types/game";',
  "runner-battle-state-import"
);
runner.nextRaw = replaceExact(
  runner.nextRaw,
  '    if (this.isCombatEvent(event)) {\n      this.startBattle(event.combat?.encounter_table_id ?? "default_enemy");\n      return;\n    }\n    store.setScreen("EVENT");',
  '    if (this.isCombatEvent(event)) {\n      if ((event.choices?.length ?? 0) > 0) {\n        store.setScreen("EVENT");\n        return;\n      }\n      this.startBattle(event.combat?.encounter_table_id ?? "default_enemy", { sourceEventId: event.event_id });\n      return;\n    }\n    store.setScreen("EVENT");',
  "choice-bearing-combat-opens-event"
);
runner.nextRaw = replaceExact(
  runner.nextRaw,
  '  startBattle(enemyGroupId: string) {\n    const store = useGameStore.getState();\n    store.startBattle(enemyGroupId);\n    store.setScreen("BATTLE");\n  }',
  '  startBattle(\n    enemyGroupId: string,\n    context: Partial<Pick<BattleState, "sourceEventId" | "pendingChoiceId" | "pendingChoiceEffects" | "pendingNextEventId">> = {},\n  ) {\n    const store = useGameStore.getState();\n    store.startBattle(enemyGroupId, context);\n    store.setScreen("BATTLE");\n  }',
  "runner-start-battle-contract"
);
runner.nextRaw = replaceExact(
  runner.nextRaw,
  '  finishBattle(victory: boolean) {\n    const store = useGameStore.getState();\n    const event = this.getCurrentEvent();\n    if (!event) {\n      store.endBattle();\n      store.setScreen("CHAPTER_MAP");\n      return;\n    }\n    store.advanceTime(1, victory ? "조우 생존" : "조우 실패");\n    if (victory) {\n      for (const effect of event.combat?.victory_effects ?? []) this.applyEffect(effect);\n      store.completeEvent(event.event_id);\n      store.endBattle();\n      const nextEventId = event.next_event_id ?? event.choices?.[0]?.next_event_id;\n      if (this.presentDeadlineConsequence(nextEventId ? "EVENT" : "CHAPTER_MAP", nextEventId)) return;\n      if (nextEventId) this.routeToNext(nextEventId); else store.setScreen("CHAPTER_MAP");\n      return;\n    }\n    for (const effect of event.combat?.defeat_effects ?? []) this.applyEffect(effect);\n    store.completeEvent(event.event_id);\n    store.endBattle();\n    const latestStore = useGameStore.getState();\n    if (Number(latestStore.stats.infection ?? latestStore.stats.contamination ?? 0) >= 100) {\n      latestStore.failRun({ kind: "turned", title: "감염 전환", body: "상처 안쪽으로 오염이 닫혔다. 무전은 아직 켜져 있지만, 대답하는 목소리는 더 이상 사람의 것이 아니다." });\n      return;\n    }\n    if (Number(latestStore.stats.injury ?? 0) >= 100) {\n      latestStore.failRun({ kind: "killed", title: "사망 기록", body: "몸이 먼저 멈췄다. 기록 장치에는 마지막 발소리만 같은 구간을 반복 재생한다." });\n      return;\n    }\n    const failEventId = event.combat?.fail_event_id ?? event.combat?.setback_event_id ?? event.fail_event_id;\n    if (this.presentDeadlineConsequence(failEventId ? "EVENT" : "CHAPTER_MAP", failEventId)) return;\n    if (failEventId) this.triggerEvent(failEventId); else store.setScreen("CHAPTER_MAP");\n  }',
  '  finishBattle(victory: boolean) {\n    const store = useGameStore.getState();\n    const battle = store.battleState;\n    if (!battle?.active) return;\n    const event = this.getCurrentEvent(battle.sourceEventId);\n    if (!event) {\n      store.endBattle();\n      store.setScreen("CHAPTER_MAP");\n      return;\n    }\n    const pendingChoice = battle.pendingChoiceId\n      ? event.choices?.find((choice) => choice.choice_id === battle.pendingChoiceId)\n      : null;\n    store.advanceTime(1, victory ? "조우 생존" : "조우 실패");\n    if (victory) {\n      for (const effect of battle.pendingChoiceEffects ?? []) this.applyEffect(effect);\n      for (const effect of event.combat?.victory_effects ?? []) this.applyEffect(effect);\n      for (const effect of event.on_complete_effects ?? []) this.applyEffect(effect);\n      if (pendingChoice) store.appendSurvivalLog(this.choiceConsequenceLine(pendingChoice));\n      store.completeEvent(event.event_id);\n      store.endBattle();\n      const nextEventId = battle.pendingChoiceId\n        ? battle.pendingNextEventId ?? pendingChoice?.next_event_id ?? event.next_event_id ?? null\n        : event.next_event_id ?? event.choices?.[0]?.next_event_id ?? null;\n      if (this.presentDeadlineConsequence(nextEventId ? "EVENT" : "CHAPTER_MAP", nextEventId)) return;\n      if (nextEventId) this.routeToNext(nextEventId); else store.setScreen("CHAPTER_MAP");\n      return;\n    }\n    for (const effect of event.combat?.defeat_effects ?? []) this.applyEffect(effect);\n    store.completeEvent(event.event_id);\n    store.endBattle();\n    const latestStore = useGameStore.getState();\n    if (Number(latestStore.stats.infection ?? latestStore.stats.contamination ?? 0) >= 100) {\n      latestStore.failRun({ kind: "turned", title: "감염 전환", body: "상처 안쪽으로 오염이 닫혔다. 무전은 아직 켜져 있지만, 대답하는 목소리는 더 이상 사람의 것이 아니다." });\n      return;\n    }\n    if (Number(latestStore.stats.injury ?? 0) >= 100) {\n      latestStore.failRun({ kind: "killed", title: "사망 기록", body: "몸이 먼저 멈췄다. 기록 장치에는 마지막 발소리만 같은 구간을 반복 재생한다." });\n      return;\n    }\n    const failEventId = event.combat?.fail_event_id ?? event.combat?.setback_event_id ?? event.fail_event_id;\n    if (this.presentDeadlineConsequence(failEventId ? "EVENT" : "CHAPTER_MAP", failEventId)) return;\n    if (failEventId) this.triggerEvent(failEventId); else store.setScreen("CHAPTER_MAP");\n  }',
  "runner-finish-battle-exact-once"
);
runner.nextRaw = replaceExact(
  runner.nextRaw,
  '    const event = this.getCurrentEvent();\n    const store = useGameStore.getState();\n    for (const effect of choice.effects ?? []) this.applyEffect(effect);',
  '    const event = this.getCurrentEvent();\n    const store = useGameStore.getState();\n    if (event && this.isCombatEvent(event)) {\n      this.startBattle(event.combat?.encounter_table_id ?? "default_enemy", {\n        sourceEventId: event.event_id,\n        pendingChoiceId: choice.choice_id,\n        pendingChoiceEffects: choice.effects ?? [],\n        pendingNextEventId: choice.next_event_id ?? event.next_event_id ?? null,\n      });\n      return;\n    }\n    for (const effect of choice.effects ?? []) this.applyEffect(effect);',
  "runner-stage-combat-choice"
);
runner.nextRaw = replaceExact(
  runner.nextRaw,
  '  private getCurrentEvent(): GameEvent | null {\n    const store = useGameStore.getState();\n    const chapter = contentLoader.getChapter(store.currentChapterId ?? "");\n    return chapter?.events.find((event) => event.event_id === store.currentEventId) ?? null;\n  }',
  '  private getCurrentEvent(eventId?: string): GameEvent | null {\n    const store = useGameStore.getState();\n    const chapter = contentLoader.getChapter(store.currentChapterId ?? "");\n    return chapter?.events.find((event) => event.event_id === (eventId ?? store.currentEventId)) ?? null;\n  }',
  "runner-source-event-lookup"
);

const changed = sources.filter((entry) => entry.raw !== entry.nextRaw);
if (changed.length !== 3) throw new Error(`unexpected_changed_file_count:${changed.length}`);
if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-encounter-runtime");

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
    manifestFiles.push({ relative: entry.relative, source: entry.path, backup, beforeSha256: entry.sha256, backupSha256 });
  }
  writeFileSync(join(backupDir, "manifest.prechange.json"), `${JSON.stringify({ schema: "donggrol.p1_encounter_runtime.v1", status: "backed-up-prechange", files: manifestFiles }, null, 2)}\n`, "utf8");
  for (const entry of changed) writeFileSync(entry.path, entry.nextRaw, "utf8");
  for (const item of manifestFiles) item.afterSha256 = sha256(readFileSync(item.source));
  writeFileSync(join(backupDir, "manifest.json"), `${JSON.stringify({ schema: "donggrol.p1_encounter_runtime.v1", status: "applied", files: manifestFiles }, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify({
  schema: "donggrol.p1_encounter_runtime.v1",
  mode: APPLY ? "apply" : "plan",
  pass: true,
  changedFiles: changed.map((entry) => entry.relative),
  backupDir,
}, null, 2));
