import type { Chapter, Effect, GameState, SceneBlock } from "../types/game";
import { contentLoader } from "../loaders/contentLoader";
import { isItemEligibleForChapter } from "./itemSemantics";
import { checkConditions, inventoryQuantity } from "../engine/conditions";
import { isQuestObjectiveComplete } from "./questState";
import { PART1_DEADLINES } from "./survival";
import { effectiveQuestReceipt } from "./questReceipt";
import { fastestMapRouteHours } from "./chapterMapLayout";

/** Only the dedicated opportunity and its outcomes close. Shared main events remain open. */
export const DEADLINE_EVENT_ROUTES = [
  { questId: "qt_ch01_writer", blockedEventIds: [
    "EV_CH01_WRITER_RESCUE", "EV_CH01_AGENCY_OUTCOME_CH01_WRITER_RESCUE", "EV_CH01_AGENCY_OUTCOME_CH01_WRITER_LEAVE",
    "EV_CH01_WRITER_SAFEHOUSE", "EV_CH01_DIRECTOR98_CH01_WRITER_SAFE_LOOT", "EV_CH01_DIRECTOR98_CH01_WRITER_SAFE_SKIP",
  ], nextEventId: "EV_CH01_CACHE_SEARCH" },
  { questId: "qt_ch02_scan", blockedEventIds: ["EV_CH02_TIDE_SCAN"], nextEventId: null },
  { questId: "qt_ch02_sluice", blockedEventIds: [
    "EV_CH02_SLUICE_DIAGNOSTIC", "EV_CH02_AGENCY_OUTCOME_CH02_SLUICE_RESET", "EV_CH02_AGENCY_OUTCOME_CH02_SLUICE_BYPASS",
  ], nextEventId: "EV_CH02_SLICE_ESCAPE" },
  { questId: "qt_ch03_rescue", blockedEventIds: [
    "EV_CH03_RESCUE_DETOUR", "EV_CH03_RESCUE_DETOUR_OUTCOME_CH03_RESCUE_HELP", "EV_CH03_RESCUE_DETOUR_OUTCOME_CH03_RESCUE_MARK",
  ], nextEventId: "EV_CH03_GLASS_PREP" },
  { questId: "qt_ch04_vendor", blockedEventIds: [
    "EV_CH04_VENDOR_BARTER", "EV_CH04_VENDOR_BARTER_OUTCOME_CH04_VENDOR_TRADE", "EV_CH04_VENDOR_BARTER_OUTCOME_CH04_VENDOR_SKIP",
    "EV_CH04_VENDOR_BARTER_OUTCOME_CH04_VENDOR_FARM", "EV_CH04_VENDOR_BARTER_OUTCOME_CH04_VENDOR_REPAIR_TRADE",
  ], nextEventId: "EV_CH04_ROUTE_SELECTION" },
  { questId: "qt_ch05_relay", blockedEventIds: [
    "EV_CH05_ARC_RELAY", "EV_CH05_ARC_RELAY_OUTCOME_CH05_RELAY_LOCK", "EV_CH05_ARC_RELAY_OUTCOME_CH05_RELAY_BYPASS",
  ], nextEventId: "EV_CH05_DATA_ACCESS" },
];

type DeadlineEventState = Pick<GameState, "deadlineFlags" | "questTerminalStates" | "questResolutionReceipts" | "flags">;

export function expiredDeadlineEventRoute(eventId: string, state: DeadlineEventState): { questId: string; nextEventId: string | null; failText: string } | null {
  const route = DEADLINE_EVENT_ROUTES.find((entry) => entry.blockedEventIds.includes(eventId));
  if (!route || effectiveQuestReceipt(route.questId, state)) return null;
  const terminal = state.questTerminalStates?.[route.questId];
  const deadline = PART1_DEADLINES.find((entry) => entry.questId === route.questId)!;
  if (state.deadlineFlags[route.questId] !== "expired" && terminal?.reason !== "deadline" && !state.flags[deadline.failFlag]) return null;
  const nextEventId = route.questId === "qt_ch02_scan"
    ? state.flags.ch02_route_cold ? "EV_CH02_COLD_STORAGE" : state.flags.ch02_route_blackmarket ? "EV_CH02_BLACKMARKET" : null
    : route.nextEventId;
  return { questId: route.questId, nextEventId, failText: deadline.failText };
}

export interface ExpiryClosedKeyEvent {
  /** The deadline the scene depends on, as the player reads it (「배수문 진단」). */
  label: string;
  /** The scene whose loss closes this one: the expired opportunity itself, or a key scene that is already closed. */
  viaTitle: string;
  /** true: the flag this scene needs is handed out only by the expired scene. false: it needs a key scene that is itself closed. */
  direct: boolean;
}

/**
 * r253: key scenes (boss / extraction) that a missed deadline has shut for good. 「배수문 점검」 (CH02) is the only scene that hands out ch02_sluice_diagnosed, which the boss 「청음」 requires,
 * and the chapter's exit scene needs the boss's escape flag; once the 31 hours are gone the map said 「먼저 이곳 「배수문 점검」」 for scenes that can no longer open.
 * A flag condition counts as out of reach only when it is unset and every scene that sets it is closed (a deadline route that expired, or a key scene already closed by that rule); a scene
 * holding the flag through any other scene, a stat, an item or a negation is left alone. Nothing here changes what can open: eventRunner and the deadline routes decide that. Before a deadline expires the map is empty.
 */
export function expiryClosedKeyEvents(chapter: Chapter, state: Pick<GameState, "flags" | "completedEvents" | "deadlineFlags" | "questTerminalStates" | "questResolutionReceipts">): Map<string, ExpiryClosedKeyEvent> {
  const closed = new Map<string, ExpiryClosedKeyEvent>();
  const labels = new Map<string, string>();
  for (const event of chapter.events) {
    if (state.completedEvents.includes(event.event_id)) continue;
    const route = expiredDeadlineEventRoute(event.event_id, state);
    if (route) labels.set(event.event_id, PART1_DEADLINES.find((entry) => entry.questId === route.questId)?.label ?? event.title);
  }
  if (labels.size === 0) return closed;
  const effectsOf = (event: Chapter["events"][number]) => [
    ...(event.on_enter_effects ?? []), ...(event.on_complete_effects ?? []),
    ...(event.combat?.victory_effects ?? []), ...(event.combat?.defeat_effects ?? []),
    ...(event.choices ?? []).flatMap((choice) => choice.effects ?? []),
  ];
  const producers = new Map<string, string[]>();
  for (const event of chapter.events) {
    for (const effect of effectsOf(event)) {
      if (effect.op !== "set_flag" || effect.value === false) continue;
      const key = String(effect.target);
      producers.set(key, [...(producers.get(key) ?? []), event.event_id]);
    }
  }
  const titleOf = (eventId: string) => chapter.events.find((event) => event.event_id === eventId)?.title ?? eventId;
  const isKey = (event: Chapter["events"][number]) => ["boss", "extraction"].includes(String(event.event_type ?? "").toLowerCase()) || Number(event.priority ?? 0) >= 70;
  /** The scene that keeps every alternative of one condition out of reach, or null when any alternative can still be met. */
  const shutBy = (condition: string): string | null => {
    const alternatives = String(condition).split("|").map((part) => part.trim()).filter(Boolean);
    if (alternatives.length === 0) return null;
    let first: string | null = null;
    for (const alternative of alternatives) {
      if (!/^flag:[A-Za-z0-9_.-]+$/u.test(alternative) || state.flags[alternative.slice(5)] === true) return null;
      const makers = producers.get(alternative) ?? [];
      if (makers.length === 0 || !makers.every((eventId) => labels.has(eventId) || closed.has(eventId))) return null;
      first = first ?? makers[0];
    }
    return first;
  };
  for (let pass = 0; pass < chapter.events.length; pass += 1) {
    let grew = false;
    for (const event of chapter.events) {
      if (closed.has(event.event_id) || labels.has(event.event_id) || state.completedEvents.includes(event.event_id) || !isKey(event)) continue;
      for (const condition of event.conditions ?? []) {
        const via = shutBy(condition);
        if (!via) continue;
        const direct = labels.has(via);
        closed.set(event.event_id, { label: direct ? labels.get(via)! : closed.get(via)!.label, viaTitle: titleOf(via), direct });
        grew = true;
        break;
      }
    }
    if (!grew) break;
  }
  return closed;
}

// r211: the objective-reach helpers live here (not in questState.ts, which the semantic path authority pins byte for byte).
export type ObjectiveReachState = Pick<GameState, "stats" | "flags" | "inventory" | "completedEvents" | "deadlineFlags" | "questTerminalStates" | "questResolutionReceipts">
  & Partial<Pick<GameState, "pendingTravel" | "currentEventId" | "lastChoiceReceipt" | "fieldActionBudget">>;

/** r267: a finished scene that will not open again (eventRunner.isCompletedLockedEvent): not repeatable, or no extra search left. */
const isSpentScene = (event: Chapter["events"][number], state: ObjectiveReachState) => state.completedEvents.includes(event.event_id)
  && (!event.repeatable || Number(state.fieldActionBudget ?? 1) <= 0);
/** r267: a press on a place opens the scenes the place lists. Any other scene needs a chain, or is the travel target already set. */
const isListedScene = (chapter: Chapter, event: Chapter["events"][number]) => chapter.nodes.some((node) => node.node_id === event.node_id && (node.event_ids ?? []).includes(event.event_id));

// Victory also grants the primary enemy's eligible drops (eventRunner.grantEnemyDrops).
// On CH05 the bunker boss can supply two objective items even when the server hall was skipped.
function objectiveRewards(chapter: Chapter, event: Chapter["events"][number]): Effect[] {
  const effects = [...(event.on_enter_effects ?? []), ...(event.on_complete_effects ?? []), ...(event.combat?.victory_effects ?? [])];
  if (event.combat?.encounter_table_id) {
    const { enemy } = contentLoader.getPrimaryEnemy(event.combat.encounter_table_id);
    for (const id of enemy?.drops ?? []) {
      if (isItemEligibleForChapter(contentLoader.getItem(id), chapter.chapter_id)) {
        effects.push({ op: "grant_item", target: `item:${id}`, value: 1 });
      }
    }
  }
  return effects;
}

/** r207 (closeout C2, moved here in r211 so the map cards, the 「다음 행동」 line and the chapter result ask the same question): which unfinished required objectives can no longer be finished once the player stands on `fromNodeId`.
 *  r211: a scene whose deadline route has closed (expiredDeadlineEventRoute) is not obtainable, which is what lets the result screen see a lost 「편집실 잔류자」 goal.
 *  An objective is counted only when that is certain. Everything still obtainable from there is gathered as a best case: every scene on a place that can still be walked to, every choice
 *  of it, every scene those chain into on such a place (a chained boss/extraction/priority>=70 scene still has to pass its own conditions, as in the engine). A condition this cannot decide (a stat, a negation, a flag or item that no scene of the chapter hands out) counts as met.
 *  Roads are re-opened with what the best case holds, and each objective's own `complete_when` is asked of the engine's checkConditions against it. */
export function requiredObjectivesClosedFrom(chapter: Chapter, fromNodeId: string, state: ObjectiveReachState): { unfinished: string[]; closed: string[] } {
  const unfinished = chapter.objectives.filter((objective) => objective.required && !(objective.complete_when ?? []).some((condition) => (
    condition.startsWith("event:") ? state.completedEvents.includes(condition.replace(/^event:/u, "")) : checkConditions([condition], state)
  )));
  if (unfinished.length === 0) return { unfinished: [], closed: [] };
  const handsOut = (effect: Effect) => (effect.op === "set_flag" && effect.value !== false) || effect.op === "grant_item";
  // The four effect lists a scene carries besides its choices (a fight's result effects included: CH01's boss gate flag is a victory effect).
  const sceneEffects = (event: Chapter["events"][number]) => [...objectiveRewards(chapter, event), ...(event.combat?.defeat_effects ?? [])];
  const produced = new Set<string>();
  for (const event of chapter.events) {
    for (const effect of [...sceneEffects(event), ...(event.choices ?? []).flatMap((choice) => choice.effects ?? [])]) {
      if (handsOut(effect)) produced.add(String(effect.target));
    }
  }
  const decidable = (condition: string) => String(condition).split("|").every((part) => {
    const token = part.trim().replace(/\s*>=\s*\d+$/u, "");
    return /^(flag|item):[A-Za-z0-9_.-]+$/u.test(token) && produced.has(token);
  });
  const best = { stats: state.stats, flags: { ...state.flags }, inventory: state.inventory.map((item) => ({ ...item })) };
  const met = (conditions: string[] | undefined) => checkConditions((conditions ?? []).filter(decidable), best);
  const nodeById = new Map(chapter.nodes.map((node) => [node.node_id, node]));
  const possible = new Set<string>();
  const chained = new Set<string>([state.pendingTravel?.eventId, state.currentEventId].filter((id): id is string => Boolean(id)));
  let grew = true;
  const take = (effects: Effect[] | undefined) => {
    for (const effect of effects ?? []) {
      if (!handsOut(effect)) continue;
      const key = String(effect.target).replace(/^(flag|item):/u, "");
      if (effect.op === "set_flag") {
        if (best.flags[key] !== true) { best.flags[key] = true; grew = true; }
      } else if (!best.inventory.some((item) => item.item_id === key && item.quantity >= 99)) {
        const held = best.inventory.find((item) => item.item_id === key);
        if (held) held.quantity = 99; else best.inventory.push({ ...(state.inventory[0] ?? {}), item_id: key, quantity: 99 } as GameState["inventory"][number]);
        grew = true;
      }
    }
  };
  // Same test as eventRunner's isKeyEvent: a scene chained into opens past its own conditions unless it is a key scene (guardKeyEvent keeps those shut).
  const isKey = (event: Chapter["events"][number]) => ["boss", "extraction"].includes(String(event.event_type ?? "").toLowerCase()) || Number(event.priority ?? 0) >= 70;
  const chain = (eventId: string | null | undefined) => { if (eventId && !chained.has(eventId)) { chained.add(eventId); grew = true; } };
  for (let pass = 0; grew && pass < chapter.events.length + chapter.nodes.length + 2; pass += 1) {
    grew = false;
    const reach = new Set<string>([fromNodeId]);
    const queue = [fromNodeId];
    for (let index = 0; index < queue.length; index += 1) {
      for (const connection of nodeById.get(queue[index])?.connections ?? []) {
        if (reach.has(connection.to) || !nodeById.has(connection.to) || !met(connection.requires)) continue;
        reach.add(connection.to);
        queue.push(connection.to);
      }
    }
    for (const event of chapter.events) {
      const here = !event.node_id || reach.has(event.node_id);
      if (expiredDeadlineEventRoute(event.event_id, state)) continue;
      // r267: a finished scene is no way in and hands out nothing more. Chained into, it still leads on through the card that was played (eventRunner.resolveNextUncompletedEventId).
      const spent = isSpentScene(event, state);
      if (!here || !(chained.has(event.event_id) ? !isKey(event) || met(event.conditions) : !spent && isListedScene(chapter, event) && met(event.conditions))) continue;
      if (!possible.has(event.event_id)) { possible.add(event.event_id); grew = true; }
      if (!spent) take(sceneEffects(event));
      chain(event.next_event_id);
      chain(event.fail_event_id);
      chain(event.combat?.fail_event_id);
      chain(event.combat?.setback_event_id);
      for (const choice of event.choices ?? []) {
        if (!met(choice.conditions)) continue;
        if (spent && state.lastChoiceReceipt?.choiceId !== choice.choice_id && !state.completedEvents.includes(String(choice.next_event_id))) continue;
        if (!spent) take(choice.effects);
        chain(choice.next_event_id);
      }
    }
  }
  return {
    unfinished: unfinished.map((objective) => objective.objective_id),
    closed: unfinished.filter((objective) => !(objective.complete_when ?? []).some((condition) => (
      condition.startsWith("event:") ? possible.has(condition.replace(/^event:/u, "")) : !decidable(condition) || checkConditions([condition], best)
    ))).map((objective) => objective.objective_id),
  };
}

/** r211 (E1): the unfinished required objectives that a move to `toNodeId` closes and standing on `fromNodeId` does not (a goal that was already out of reach is not blamed on the move). */
export function requiredObjectivesClosedByMove(chapter: Chapter, fromNodeId: string | null | undefined, toNodeId: string, state: ObjectiveReachState): number {
  const before = new Set(fromNodeId ? requiredObjectivesClosedFrom(chapter, fromNodeId, state).closed : []);
  return requiredObjectivesClosedFrom(chapter, toNodeId, state).closed.filter((id) => !before.has(id)).length;
}

/** r254: for each unfinished required objective, the places whose scenes hand out what it asks for (flag or item in complete_when), so the map can say where to go. A scene already completed or closed by its deadline is not named. */
export function requiredObjectivePlaces(chapter: Chapter, state: ObjectiveReachState, fromNodeId?: string | null) {
  const unfinished = chapter.objectives.filter((objective) => objective.required && !isQuestObjectiveComplete(objective, state));
  const closed = fromNodeId ? requiredObjectivesClosedFrom(chapter, fromNodeId, state).closed : [];
  const places = new Set<string>();
  const groups = new Set<string>();
  for (const objective of unfinished) {
    if (closed.includes(objective.objective_id)) continue;
    const wanted = new Set((objective.complete_when ?? []).flatMap((condition) => condition.split("|").map((part) => part.trim().replace(/\s*>=\s*\d+$/u, ""))));
    const names = chapter.events.filter((event) => {
      if (!event.node_id || state.completedEvents.includes(event.event_id) || expiredDeadlineEventRoute(event.event_id, state)) return false;
      const effects = [...objectiveRewards(chapter, event), ...(event.choices ?? []).flatMap((choice) => choice.effects ?? [])];
      return effects.some((effect) => ((effect.op === "set_flag" && effect.value !== false) || effect.op === "grant_item") && wanted.has(String(effect.target)));
    }).map((event) => chapter.nodes.find((node) => node.node_id === event.node_id)?.name ?? "");
    // Different scenes can grant the same item, e.g. the CH01 log at the archive or the boss.
    const alternatives = [...new Set(names.filter(Boolean))];
    for (const name of alternatives) places.add(name);
    if (alternatives.length) groups.add(alternatives.join(" 또는 "));
  }
  return { places: [...places], groups: [...groups], unfinished: unfinished.length, closed: closed.length };
}

/** r211 (E2): how many unfinished required objectives can still be finished from `nodeId`. The result screen offers 「지도에서 보완」 only when this is above 0. */
export function requiredObjectivesFillableFrom(chapter: Chapter, nodeId: string | null | undefined, state: ObjectiveReachState): number {
  const { unfinished, closed } = requiredObjectivesClosedFrom(chapter, nodeId ?? chapter.entry_node_id, state);
  return unfinished.length - closed.length;
}

/** r211 (E1): the scenes on `nodeId` that can open now and that hand out what an unfinished required objective asks for (a flag or item in its complete_when), or that the objective names as `event:`. Direct effects only. */
export function requiredObjectiveEventIdsAt(chapter: Chapter, nodeId: string | null | undefined, state: ObjectiveReachState, canOpen: (eventId: string) => boolean): string[] {
  if (!nodeId) return [];
  const unfinished = chapter.objectives.filter((objective) => objective.required && !isQuestObjectiveComplete(objective, state));
  const wanted = new Set<string>();
  for (const objective of unfinished) {
    for (const condition of objective.complete_when ?? []) {
      if (condition.startsWith("event:")) { wanted.add(condition); continue; }
      for (const part of condition.split("|")) wanted.add(part.trim().replace(/\s*>=\s*\d+$/u, ""));
    }
  }
  if (wanted.size === 0) return [];
  return chapter.events.filter((event) => {
    if (event.node_id !== nodeId || state.completedEvents.includes(event.event_id) || !canOpen(event.event_id)) return false;
    if (wanted.has(`event:${event.event_id}`)) return true;
    const effects = [...objectiveRewards(chapter, event), ...(event.choices ?? []).flatMap((choice) => choice.effects ?? [])];
    return effects.some((effect) => (effect.op === "set_flag" && effect.value !== false) || effect.op === "grant_item" ? wanted.has(String(effect.target)) : false);
  }).map((event) => event.event_id);
}

export interface RequiredGoalStep {
  objectiveId: string;
  /** The place whose scene moves the goal on. */
  goalNodeId: string;
  /** The place to press now: the goal itself, a neighbour on the way to it, or the current place. */
  stepNodeId: string;
  here: boolean;
}

/** r267: the place the map highlights for the unfinished required goals. A scene that is still locked is followed back to the scenes that hand out the flag or item it waits for (at most eight steps: CH05 「자료 정리」 → 「격리 구역 격벽」 → 「벙커 채비」 → the bunker boss is six with the result scenes).
 *  A move that would close another required goal is never proposed. With several goals open the nearest by road hours is taken; `railNodeId` (the story's own move target) wins when it is one of the goal places. */
export function requiredGoalStep(
  chapter: Chapter,
  fromNodeId: string | null | undefined,
  state: ObjectiveReachState,
  canOpen: (eventId: string) => boolean,
  railNodeId?: string | null,
): RequiredGoalStep | null {
  const from = chapter.nodes.find((node) => node.node_id === fromNodeId);
  if (!from) return null;
  const closed = requiredObjectivesClosedFrom(chapter, from.node_id, state).closed;
  const givesAny = (effects: Effect[] | undefined, wanted: Set<string>) => (effects ?? []).some((effect) => (
    ((effect.op === "set_flag" && effect.value !== false) || effect.op === "grant_item") && wanted.has(String(effect.target))));
  const tokensOf = (conditions: string[]) => conditions
    .flatMap((condition) => condition.split("|").map((part) => part.trim().replace(/\s*>=\s*\d+$/u, "")))
    .filter((token) => /^(flag|item|event):/u.test(token));
  const unmet = (conditions: string[] | undefined) => (conditions ?? []).filter((condition) => !checkConditions([condition], state));
  const canPass = (requires: string[] | undefined) => checkConditions(requires, state);
  const ready: { objectiveId: string; nodeId: string }[] = [];
  for (const objective of chapter.objectives) {
    // rank 0: the travel target already set. 1: a scene not played yet. 2: one more search. Another scene played first replaces the travel target, so a lower rank hides the higher ones.
    const found: { nodeId: string; rank: number }[] = [];
    if (!objective.required || closed.includes(objective.objective_id) || isQuestObjectiveComplete(objective, state)) continue;
    let wanted = new Set(tokensOf(objective.complete_when ?? []));
    const asked = new Set<string>();
    for (let depth = 0; depth < 8 && wanted.size > 0; depth += 1) {
      const next: string[] = [];
      for (const event of chapter.events) {
        if (isSpentScene(event, state) || expiredDeadlineEventRoute(event.event_id, state)) continue;
        const byScene = wanted.has(`event:${event.event_id}`) || wanted.has(`event:${event.next_event_id}`) || givesAny(objectiveRewards(chapter, event), wanted);
        const givingChoices = (event.choices ?? []).filter((choice) => givesAny(choice.effects, wanted) || wanted.has(`event:${choice.next_event_id}`));
        if (!byScene && givingChoices.length === 0) continue;
        const choiceOpen = byScene || givingChoices.some((choice) => unmet(choice.conditions).length === 0);
        // A press on a place opens only the scenes the place lists. A scene that is only chained into is followed back to the one before it.
        const listed = isListedScene(chapter, event) || state.pendingTravel?.eventId === event.event_id;
        if (event.node_id && listed && choiceOpen && canOpen(event.event_id)) {
          const rank = state.pendingTravel?.eventId === event.event_id && fastestMapRouteHours(chapter.nodes, from.node_id, event.node_id, canPass) !== null ? 0
            : state.completedEvents.includes(event.event_id) ? 2 : 1;
          found.push({ nodeId: event.node_id, rank });
          continue;
        }
        if (!listed) next.push(`event:${event.event_id}`);
        next.push(...tokensOf(unmet(event.conditions)));
        if (!byScene) next.push(...givingChoices.flatMap((choice) => tokensOf(unmet(choice.conditions))));
      }
      if (found.some((entry) => entry.rank < 2)) break;
      for (const token of wanted) asked.add(token);
      wanted = new Set(next.filter((token) => !asked.has(token)));
    }
    const best = Math.min(...found.map((entry) => entry.rank));
    ready.push(...found.filter((entry) => entry.rank === best).map((entry) => ({ objectiveId: objective.objective_id, nodeId: entry.nodeId })));
  }
  const here = ready.find((entry) => entry.nodeId === from.node_id);
  if (here) return { objectiveId: here.objectiveId, goalNodeId: from.node_id, stepNodeId: from.node_id, here: true };
  // The place the player leaves is taken off the roads, so a detour cannot send them straight back.
  const roads = chapter.nodes.filter((node) => node !== from);
  const steps = (from.connections ?? []).flatMap((connection) => {
    if (!canPass(connection.requires) || requiredObjectivesClosedByMove(chapter, from.node_id, connection.to, state) > 0) return [];
    return ready.flatMap((entry) => {
      const onward = fastestMapRouteHours(roads, connection.to, entry.nodeId, canPass);
      if (onward === null) return [];
      return [{ ...entry, stepNodeId: connection.to, hours: Number(connection.cost?.time ?? 0) + onward, rail: entry.nodeId === railNodeId ? 0 : 1 }];
    });
  }).sort((left, right) => left.rail - right.rail || left.hours - right.hours);
  const best = steps[0];
  return best ? { objectiveId: best.objectiveId, goalNodeId: best.nodeId, stepNodeId: best.stepNodeId, here: false } : null;
}

// Extraction succeeds independently of the two item objectives. A past acquisition is not proof of current possession.
const BATTERY = "itm_river_relay_battery";
const WATERWAY_MAP = "itm_waterway_map";
export function ch02Recovery(state: Pick<GameState, "inventory" | "evidenceArchive">) {
  const held = (id: string) => inventoryQuantity(state, id) >= 1;
  const status = (id: string) => held(id) ? "확보" : (state.evidenceArchive?.[id]?.quantityAcquired ?? 0) > 0 ? "확보 후 현재 없음" : "미확보";
  return {
    both: held(BATTERY) && held(WATERWAY_MAP),
    summary: `강변 중계배터리 ${status(BATTERY)} · 수로 지도 ${status(WATERWAY_MAP)}`,
  };
}

/** r254: recorded lines that are only true for some records. When the condition is not met the line is replaced (and its recording is not played), so chapter JSON and the voice lock stay as they are.
 *  EV_CH02_ENTRY said the player carried the Yeouido amplifier even on a run that left it behind (independent review, 2026-12-13). */
export const CONDITIONAL_SCENE_LINES: Readonly<Record<string, { needs: string | string[]; otherwise: string }>> = {
  "EV_CH02_EXTRACTION::EV_CH02_EXTRACTION_lit_narration::1": { needs: [`item:${BATTERY}>=1`, `item:${WATERWAY_MAP}>=1`], otherwise: "정노아가 방수포를 펴고 서진서가 회수품 목록에 빈칸을 표시한다." },
  "EV_CH03_ENTRY::EV_CH03_ENTRY_exit_supplies_readback::0": { needs: `item:${BATTERY}>=1`, otherwise: "수몰시장에서 기름천으로 싸 온 보급품이 어깨를 누른다. 계단을 오르는 걸음이 느려진다." },
  "EV_CH03_ENTRY::EV_CH03_ENTRY_exit_signal_readback::0": { needs: "!flag:ch02_exit_readback_signal", otherwise: "암거에서 상자를 분류할 새도 없이 구조등을 따라 나왔다. 붉은 불빛이 아직 눈에 밟힌다." },
  "EV_CH02_ENTRY::EV_CH02_ENTRY_exit_immediate_readback::0": { needs: "!flag:ch01_exit_readback_immediate", otherwise: "물결에 비친 불빛을 보자 철수 길에 본 야광 화살표가 떠오른다." },
  "EV_CH02_ENTRY::EV_CH02_ENTRY_lit_narration::1": { needs: "item:itm_shortwave_amplifier>=1", otherwise: "윤해인의 구조 신호가 검문대의 낡은 수신기에 희미하게 잡힌다." },
  "EV_CH02_PIER_BARGAIN::EV_CH02_PIER_BARGAIN_baek_fallback_receipt::0": { needs: "flag:ch02_ledger_skip", otherwise: "선착장 경비가 위조 통행증을 만들던 백도형을 내쫓았다고 한다. 철문에는 그가 쓰던 출입표가 두 조각으로 잘려 걸려 있다." },
  "EV_CH05_EXTRACTION::EV_CH05_EXTRACTION_kim_reaction::0": { needs: "!flag:ch05_data_record_only", otherwise: "선별표는 밖으로 보내지 않았잖아. 다음 사람한테는 우리가 직접 보여 주자." },
};

export function applyConditionalSceneLines(
  eventId: string | null | undefined,
  blocks: SceneBlock[],
  state: Pick<GameState, "stats" | "flags" | "inventory">,
): { blocks: SceneBlock[]; replaced: string[] } {
  const replaced: string[] = [];
  const next = blocks.map((block) => {
    let changed = false;
    const lines = block.lines.map((line, index) => {
      const rule = CONDITIONAL_SCENE_LINES[`${eventId}::${block.block_id}::${index}`];
      if (!rule || checkConditions(Array.isArray(rule.needs) ? rule.needs : [rule.needs], state)) return line;
      changed = true;
      replaced.push(`${block.block_id}::${index}`);
      if (block.block_id === "EV_CH02_ENTRY_exit_immediate_readback" && state.flags.ch01_escape_loot) {
        return "계단 밑 비상함을 열 때 경첩이 울렸다. 야광 화살표를 따라 달리는 동안에도 그 소리가 귓가에 남았다.";
      }
      return rule.otherwise;
    });
    return changed ? { ...block, lines } : block;
  });
  return { blocks: replaced.length > 0 ? next : blocks, replaced };
}

// Receipts keep the authored label for integrity checks. Display the same name as the card.
export function choiceCardLabel(choiceId: string, label: string): string {
  if (choiceId === "ch01_escape_skip") return "비상함 대신 송출표를 맞춘다";
  if (choiceId === "ch01_lobby_archive") return "재를 헤쳐 방송 로그의 단서를 찾는다";
  if (choiceId === "ch01_security_to_archive") return "편집실 복도에서 기록 보관함 위치를 찾는다";
  if (choiceId === "ch02_market_trade") return "정노아와 위조 검역 패스를 거래한다";
  return label;
}
