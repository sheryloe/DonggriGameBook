import type { Chapter, Effect, GameState, SceneBlock } from "../types/game";
import { contentLoader } from "../loaders/contentLoader";
import { isItemEligibleForChapter } from "./itemSemantics";
import { checkConditions, inventoryQuantity } from "../engine/conditions";
import { isQuestObjectiveComplete } from "./questState";
import { isRestEligibleNode, PART1_DEADLINES } from "./survival";
import { effectiveQuestReceipt } from "./questReceipt";
import { fastestMapRouteHours, findReachableMapPath } from "./chapterMapLayout";
import { shouldApplyEffect } from "../engine/effectConditions";
import { resolveChoiceTimeCost } from "./choiceEconomy";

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
export function requiredObjectivesClosedFrom(chapter: Chapter, fromNodeId: string, state: ObjectiveReachState, /** r279: other objectives to ask about (side requests). */ asked: (objective: Chapter["objectives"][number]) => boolean = (objective) => objective.required): { unfinished: string[]; closed: string[] } {
  const unfinished = chapter.objectives.filter((objective) => asked(objective) && !(objective.complete_when ?? []).some((condition) => (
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

/** r279: side requests under way that a move to `toNodeId` ends for good: something they still ask for can be had from here and not from there. A request that was already out of reach is not blamed on the move. */
export function requestsClosedByMove(chapter: Chapter, fromNodeId: string | null | undefined, toNodeId: string, state: ObjectiveReachState, requests: ReadonlyArray<{ title: string; objectiveIds: readonly string[] }>): string[] {
  if (!fromNodeId || requests.length === 0) return [];
  const ids = new Set(requests.flatMap((request) => request.objectiveIds));
  const asked = (objective: Chapter["objectives"][number]) => ids.has(objective.objective_id) && !objective.required;
  const before = new Set(requiredObjectivesClosedFrom(chapter, fromNodeId, state, asked).closed);
  const lost = new Set(requiredObjectivesClosedFrom(chapter, toNodeId, state, asked).closed.filter((id) => !before.has(id)));
  return requests.filter((request) => request.objectiveIds.some((id) => lost.has(id)) && !request.objectiveIds.some((id) => before.has(id))).map((request) => request.title);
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


/** r276: the travel target the map may drop when another place is pressed (moved here from ChapterMapScreen so the deadline route walks by the same rule). */
export function canDeferTravelTarget(chapter: Chapter, travel: GameState["pendingTravel"], stranded = false): boolean {
  const event = travel?.chapterId === chapter.chapter_id ? chapter.events.find((entry) => entry.event_id === travel.eventId) : undefined;
  if (!travel || !event) return false;
  const main = new Set((chapter.quest_tracks ?? []).filter((quest) => quest.kind === "main").flatMap((quest) => [quest.entry_event_id, quest.completion_event_id].filter(Boolean)));
  const priority = Number(event.priority ?? 0);
  if (priority >= 70 || ["boss", "extraction"].includes(String(event.event_type ?? "").toLowerCase()) || main.has(event.event_id)) return false;
  return !(travel.sourceEventId && main.has(travel.sourceEventId)) && (priority < 70 || stranded);
}

export interface DeadlineEventRoute {
  /** Least hours until the scene opens: roads, and the scenes that have to be played on the way. */
  hours: number;
  /** The hours of `hours` spent in scenes. */
  sceneHours: number;
  /** The place to press now; the current place when a scene here comes first. */
  stepNodeId: string;
  /** The place whose scene leads to it, while that scene is still to be played. null: the scene opens at its own place. */
  openerNodeId: string | null;
  /** The first scene of the way, wherever it stands. */
  firstEventId: string | null;
  /** r298: how many scenes are still to be played on this way, the deadline's own scene included. */
  scenesLeft: number;
}

type RouteWalk = {
  hours: number; sceneHours: number; node: string; open: string | null; travel: GameState["pendingTravel"];
  flags: GameState["flags"]; stats: GameState["stats"]; items: GameState["inventory"]; done: string[]; budget: number;
  step: string | null; opener: string | null; first: string | null;
};
const ROUTE_WALK_LIMIT = 6000;
const ROUTE_TOKEN = /(?:flag:|item:|stat:)?[A-Za-z_][A-Za-z0-9_.]*/gu;

/** r276: how a deadline's scene can still be opened, by eventRunner's own rules: a place opens only the scenes it lists, every other scene is chained into (next_event_id), a travel target
 *  is walked to without opening what lies between, a fight takes an hour. Nothing is named by hand. Stats of the body, drops and loot are left as they are, and fights count as won.
 *  `via`: the first move is fixed. `after`: the walk starts by picking that card of that scene. null: no way is left. undefined: the search gave up (nothing may be claimed). */
function walkDeadlineRoute(
  chapter: Chapter, fromNodeId: string | null | undefined, state: ObjectiveReachState, targetEventId: string,
  start: DeadlineRouteStart = {},
): DeadlineEventRoute | null | undefined {
  const events = new Map(chapter.events.map((event) => [event.event_id, event]));
  const nodes = new Map(chapter.nodes.map((node) => [node.node_id, node]));
  const target = events.get(targetEventId);
  const from = nodes.get(fromNodeId ?? chapter.entry_node_id);
  if (!target || !from || expiredDeadlineEventRoute(targetEventId, state)) return null;
  const isKey = (event: Chapter["events"][number]) => ["boss", "extraction"].includes(String(event.event_type ?? "").toLowerCase()) || Number(event.priority ?? 0) >= 70;
  const isFight = (event: Chapter["events"][number]) => Boolean(event.combat) || event.event_type === "BATTLE" || event.event_type === "boss";
  // Only what some condition of the chapter reads can tell two walks apart.
  const read = new Set<string>();
  const note = (conditions: unknown) => { for (const token of JSON.stringify(conditions ?? "").match(ROUTE_TOKEN) ?? []) read.add(token.replace(/^(flag|item|stat):/u, "")); };
  for (const node of chapter.nodes) for (const road of node.connections ?? []) note(road.requires);
  for (const event of chapter.events) { note(event.conditions); for (const choice of event.choices ?? []) note(choice.conditions); }
  const holds = (walk: RouteWalk, conditions: string[] | undefined) => checkConditions(conditions, { flags: walk.flags, stats: walk.stats, inventory: walk.items });
  const finished = (walk: RouteWalk, event: Chapter["events"][number]) => walk.done.includes(event.event_id) && (!event.repeatable || Boolean(event.once_per_run) || walk.budget <= 0);
  const canOpen = (walk: RouteWalk, event: Chapter["events"][number]) => !finished(walk, event) && !expiredDeadlineEventRoute(event.event_id, state) && holds(walk, event.conditions)
    && (isFight(event) || !event.choices?.length || event.choices.some((choice) => holds(walk, choice.conditions)));
  const listed = (walk: RouteWalk, node: Chapter["nodes"][number]) => (node.event_ids ?? []).map((id) => events.get(id)).filter((event): event is Chapter["events"][number] => Boolean(event && canOpen(walk, event)))
    .sort((left, right) => Number(walk.done.includes(left.event_id)) - Number(walk.done.includes(right.event_id)) || right.priority - left.priority);
  const apply = (walk: RouteWalk, effects: Effect[] | undefined): RouteWalk => {
    let next = walk;
    for (const effect of effects ?? []) {
      if (!shouldApplyEffect(effect, { flags: next.flags, stats: next.stats, inventory: next.items })) continue;
      const key = String(effect.target).replace(/^(flag|item|loot|stat):/u, "");
      if (!read.has(key)) continue;
      if (effect.op === "set_flag" || effect.op === "clear_flag") next = { ...next, flags: { ...next.flags, [key]: effect.op === "set_flag" && effect.value !== false } };
      else if (effect.op === "set_value" || effect.op === "set_route") next = { ...next, stats: { ...next.stats, [key]: effect.value as never } };
      else if (effect.op === "add_trust" || effect.op === "add_reputation" || (effect.op === "add_stat" && key.startsWith("route."))) next = { ...next, stats: { ...next.stats, [key]: Number(next.stats[key] ?? 0) + Number(effect.value ?? 1) } };
      else if (effect.op === "grant_item" || effect.op === "remove_item") {
        const quantity = Math.max(0, inventoryQuantity({ inventory: next.items }, key) + (effect.op === "grant_item" ? 1 : -1) * Number(effect.value ?? 1));
        next = { ...next, items: [...next.items.filter((item) => item.item_id !== key), { item_id: key, quantity }] as GameState["inventory"] };
      }
    }
    return next;
  };
  /** Same as eventRunner.resolveNextUncompletedEventId, without the last receipt. */
  const resolve = (walk: RouteWalk, eventId: string, seen: string[] = []): string | null => {
    const event = events.get(eventId);
    if (eventId.startsWith("END_") || !event || seen.includes(eventId)) return null;
    const expired = expiredDeadlineEventRoute(eventId, state);
    if (expired) return expired.nextEventId ? resolve(walk, expired.nextEventId, [...seen, eventId]) : null;
    if (!finished(walk, event)) return eventId;
    const onward = event.next_event_id ? [event.next_event_id] : [...new Set((event.choices ?? []).map((choice) => choice.next_event_id).filter((id): id is string => Boolean(id && walk.done.includes(id))))];
    const found = onward.map((id) => resolve(walk, id, [...seen, eventId]));
    return found.length > 0 && found.every((id) => id === found[0]) ? found[0] : null;
  };
  const queue: RouteWalk[] = [];
  const seen = new Set<string>();
  const push = (walk: RouteWalk) => {
    if (start.prune && start.within !== undefined && walk.hours >= start.within) return;
    let low = 0, high = queue.length;
    while (low < high) { const middle = (low + high) >> 1; if (queue[middle].hours > walk.hours) low = middle + 1; else high = middle; }
    queue.splice(low, 0, walk);
  };
  const lead = (walk: RouteWalk, eventId: string | null | undefined, sourceEventId: string) => {
    const id = eventId ? resolve(walk, eventId) : null;
    const event = id ? events.get(id) : undefined;
    if (!event) {
      const next = eventId ? undefined : listed(walk, nodes.get(walk.node)!).find((entry) => Number(entry.priority ?? 0) >= 70 && !walk.done.includes(entry.event_id));
      if (!eventId?.startsWith("END_")) push({ ...walk, open: next?.event_id ?? null, opener: null });
    } else if (event.node_id && event.node_id !== walk.node) push({ ...walk, open: null, travel: { chapterId: chapter.chapter_id, eventId: event.event_id, targetNodeId: event.node_id, sourceEventId } });
    else push({ ...walk, open: isKey(event) && !holds(walk, event.conditions) ? null : event.event_id });
  };
  const pick = (walk: RouteWalk, event: Chapter["events"][number], choice: NonNullable<Chapter["events"][number]["choices"]>[number]) => {
    const fight = isFight(event) && choice.resolution_mode !== "bypass";
    const cost = fight ? 1 : resolveChoiceTimeCost(event, choice);
    let next = apply(walk, choice.effects);
    if (fight) next = apply(next, event.combat?.victory_effects);
    next = apply(next, event.on_complete_effects);
    lead({ ...next, hours: walk.hours + cost, sceneHours: walk.sceneHours + cost, opener: walk.node, budget: walk.done.includes(event.event_id) ? walk.budget - 1 : walk.budget,
      done: walk.done.includes(event.event_id) ? walk.done : [...walk.done, event.event_id] }, choice.next_event_id ?? event.next_event_id, event.event_id);
  };
  const move = (walk: RouteWalk, toId: string) => {
    const road = nodes.get(walk.node)?.connections.find((entry) => entry.to === toId);
    const to = nodes.get(toId);
    if (!road || !to || !holds(walk, road.requires)) return;
    const pass = (requires: string[] | undefined) => holds(walk, requires);
    const kept = walk.travel && walk.travel.targetNodeId !== toId && canDeferTravelTarget(chapter, walk.travel) && findReachableMapPath(chapter.nodes, walk.node, walk.travel.targetNodeId, pass)[1] !== toId ? null : walk.travel;
    const next: RouteWalk = { ...walk, node: toId, travel: kept, opener: kept ? walk.opener : null, hours: walk.hours + Math.max(0, Number(road.cost?.time ?? 0)), step: walk.step ?? toId };
    if (isRestEligibleNode(chapter.chapter_id, to)) { push(next); return; }
    if (kept) {
      const event = events.get(kept.eventId);
      if (kept.targetNodeId !== toId) push(next);
      else if (event) push({ ...next, travel: null, open: isKey(event) && !holds(next, event.conditions) ? null : event.event_id });
      return;
    }
    const first = listed(next, to)[0];
    push({ ...next, open: first && !next.done.includes(first.event_id) ? first.event_id : null });
  };
  const base: RouteWalk = {
    hours: 0, sceneHours: 0, node: from.node_id, open: null, travel: state.pendingTravel?.chapterId === chapter.chapter_id ? state.pendingTravel ?? null : null,
    flags: state.flags, stats: state.stats, items: state.inventory, done: state.completedEvents, budget: Number(state.fieldActionBudget ?? 0), step: null, opener: null, first: null,
  };
  if (start.after) {
    const event = events.get(start.after.eventId);
    const choice = event?.choices?.find((entry) => entry.choice_id === start.after!.choiceId);
    if (!event || !choice) return null;
    pick(base, event, choice);
  } else if (start.via) move(base, start.via);
  else if (!fromNodeId) {
    // First map of a chapter: pressing the entry opens its first scene.
    const first = isRestEligibleNode(chapter.chapter_id, from) ? undefined : listed(base, from)[0];
    push({ ...base, step: from.node_id, open: first?.event_id ?? null });
  } else push(base);
  const known = new Set(state.completedEvents);
  for (let count = 0; queue.length > 0 && count < ROUTE_WALK_LIMIT; count += 1) {
    const walk = queue.pop()!;
    const event = walk.open ? events.get(walk.open) : undefined;
    if (event?.event_id === targetEventId) {
      const opener = walk.opener && walk.opener !== walk.node ? walk.opener : null;
      return { hours: Number(walk.hours.toFixed(2)), sceneHours: Number(walk.sceneHours.toFixed(2)), stepNodeId: walk.step ?? from.node_id, openerNodeId: opener, firstEventId: walk.first ?? event.event_id,
        scenesLeft: walk.done.filter((id) => !known.has(id) && events.get(id)?.event_type !== "outcome").length + 1 };
    }
    const mark = [walk.node, walk.open, walk.travel?.eventId, walk.budget, walk.done.filter((id) => !known.has(id) && events.get(id)?.event_type !== "outcome").sort().join(","),
      [...read].map((key) => `${walk.flags[key] === true ? 1 : 0}${walk.stats[key] ?? ""}${inventoryQuantity({ inventory: walk.items }, key)}`).join("|")].join("~");
    if (seen.has(mark)) continue;
    seen.add(mark);
    if (event) {
      const here = apply({ ...walk, step: walk.step ?? walk.node, first: walk.first ?? event.event_id }, event.on_enter_effects);
      const cards = (event.choices ?? []).filter((choice) => holds(here, choice.conditions));
      for (const choice of cards) pick(here, event, choice);
      if (!event.choices?.length) {
        const done = { ...apply(apply(here, isFight(event) ? event.combat?.victory_effects : undefined), event.on_complete_effects), done: [...here.done, event.event_id], open: null };
        if (isFight(event)) lead({ ...done, hours: here.hours + 1, sceneHours: here.sceneHours + 1, opener: here.node }, event.next_event_id, event.event_id);
        else push(done);
      }
      continue;
    }
    const node = nodes.get(walk.node)!;
    const arrived = walk.travel?.targetNodeId === walk.node ? events.get(walk.travel.eventId) : undefined;
    if (arrived && (!isKey(arrived) || holds(walk, arrived.conditions))) push({ ...walk, travel: null, open: arrived.event_id });
    const here = listed(walk, node);
    if (isRestEligibleNode(chapter.chapter_id, node)) for (const entry of here) push({ ...walk, open: entry.event_id, opener: null });
    else if (!arrived && here[0]) push({ ...walk, open: here[0].event_id, opener: null });
    for (const road of node.connections ?? []) move(walk, road.to);
  }
  return queue.length > 0 && !(start.within !== undefined && queue[queue.length - 1].hours >= start.within) ? undefined : null;
}

/** `within`: hours left on the clock. A search that has to stop early still answers null once every way left to try is at least that long. `prune`: ways that long are not walked at all, for callers that only ask 「in time?」. */
export type DeadlineRouteStart = { via?: string; after?: { eventId: string; choiceId: string }; within?: number; prune?: boolean };
// The record object is replaced on every change, so a route is searched once per record and question.
const routeMemo = new WeakMap<object, Map<string, DeadlineEventRoute | null | undefined>>();
export function deadlineEventRoute(chapter: Chapter, fromNodeId: string | null | undefined, state: ObjectiveReachState, targetEventId: string, start: DeadlineRouteStart = {}): DeadlineEventRoute | null | undefined {
  const known = routeMemo.get(state) ?? new Map<string, DeadlineEventRoute | null | undefined>();
  routeMemo.set(state, known);
  const key = [chapter.chapter_id, fromNodeId, targetEventId, start.via, start.after?.eventId, start.after?.choiceId, start.within, start.prune].join("|");
  if (!known.has(key)) known.set(key, walkDeadlineRoute(chapter, fromNodeId, state, targetEventId, start));
  return known.get(key);
}

export type RunningDeadline = { deadline: { questId: string; completionEventId: string; label: string }; hoursLeft: number };
export interface DeadlineApproach {
  /** The place to go for now: the one whose scene leads there, or the deadline's own place. */
  placeId: string | null;
  finalId: string | null;
  route: DeadlineEventRoute | null | undefined;
  /** Even the quickest way comes too late (a clock that reaches the limit is a miss). */
  late: boolean;
}
export function deadlineApproach(chapter: Chapter, fromNodeId: string | null | undefined, state: ObjectiveReachState, row: RunningDeadline, start: DeadlineRouteStart = {}): DeadlineApproach {
  const finalId = chapter.events.find((event) => event.event_id === row.deadline.completionEventId)?.node_id ?? null;
  const route = deadlineEventRoute(chapter, fromNodeId, state, row.deadline.completionEventId, { within: row.hoursLeft, ...start });
  return { route, finalId, placeId: route?.openerNodeId ?? finalId, late: route === null || (route !== undefined && route.hours >= row.hoursLeft) };
}

/** r298 (r296 evals A and C): the search breaks a tie in favour of the scene on this place, so the CH01 lobby was called 「기한 우선」 three times while the road was just as quick. This asks the roads alone.
 *  `road`: the quickest way that starts by leaving and closes no required goal. `saves`: hours the scene here saves over it (0 or less: the deadline does not need the scene), null: no road gets there in time. */
export function deadlineSceneHere(
  chapter: Chapter, fromNodeId: string, state: ObjectiveReachState, row: RunningDeadline, route: DeadlineEventRoute, closedByStep: (nodeId: string) => number,
): { road: DeadlineEventRoute | null; saves: number | null } {
  let road: DeadlineEventRoute | null = null;
  for (const { to } of chapter.nodes.find((node) => node.node_id === fromNodeId)?.connections ?? []) {
    const way = deadlineEventRoute(chapter, fromNodeId, state, row.deadline.completionEventId, { via: to, within: row.hoursLeft, prune: true });
    if (way && (!road || way.hours < road.hours) && closedByStep(to) === 0) road = way;
  }
  return { road, saves: road ? Number((road.hours - route.hours).toFixed(2)) : null };
}
/** Why a scene on this place goes first: which request it leads to, and how many scenes are left or what it saves. */
export const deadlineSceneWhy = (label: string, route: Pick<DeadlineEventRoute, "scenesLeft">, saves: number | null): string =>
  saves !== null && saves <= 0 ? `「${label}」까지 걸리는 시간은 그대로` : saves !== null ? `「${label}」까지 ${Math.round(saves * 10) / 10}시간 빨라짐` : route.scenesLeft > 1 ? `「${label}」까지 사건 ${route.scenesLeft}개 중 첫째` : `「${label}」 의뢰의 사건`;

export const DEADLINE_HERE_SLACK = 5;
/** r281: a running deadline that can still be kept always goes first. r276 waited until four hours were left to spare, and in 7 of 40 runs of the map button the CH05 relay was missed by then. A step that closes a required goal never leads.
 *  `goalHere`: a required goal's scene stands on this place. It is played on the way while at least DEADLINE_HERE_SLACK hours stay to spare (CH02: the battery is lost when the player walks past the cold store). */
export function deadlineLeadStep(
  chapter: Chapter, fromNodeId: string | null | undefined, state: ObjectiveReachState, rows: readonly RunningDeadline[], closedByStep: (nodeId: string) => number, goalHere = false,
): { questId: string; label: string; goalNodeId: string; stepNodeId: string; here: boolean; firstEventId: string | null; why: string | null } | null {
  for (const row of rows) {
    const approach = deadlineApproach(chapter, fromNodeId, state, row);
    if (!approach.route || approach.late || !approach.placeId || !fromNodeId) continue;
    const atHand = approach.route.stepNodeId === fromNodeId ? deadlineSceneHere(chapter, fromNodeId, state, row, approach.route, closedByStep) : null;
    const byRoad = atHand?.road && atHand.saves !== null && atHand.saves <= 0 ? atHand.road : null;
    const route = byRoad ?? approach.route;
    const placeId = byRoad ? byRoad.openerNodeId ?? approach.finalId ?? approach.placeId : approach.placeId;
    const here = route.stepNodeId === fromNodeId;
    if (!here && goalHere && row.hoursLeft - route.hours >= DEADLINE_HERE_SLACK) continue;
    if (!here && closedByStep(route.stepNodeId) > 0) continue;
    return { questId: row.deadline.questId, label: row.deadline.label, goalNodeId: here ? fromNodeId : placeId, stepNodeId: route.stepNodeId, here, firstEventId: route.firstEventId, why: here ? deadlineSceneWhy(row.deadline.label, route, atHand?.saves ?? null) : null };
  }
  return null;
}

/** r149, moved here from EventScreen in r276: true when taking this card is enough, i.e. every branch open under the flags of the way ends at `targetEventId` within six scenes. */
export function choiceLeadsStraightTo(chapter: Chapter, event: Chapter["events"][number], choice: NonNullable<Chapter["events"][number]["choices"]>[number], state: Pick<GameState, "stats" | "flags" | "inventory">, targetEventId: string): boolean {
  const events = new Map(chapter.events.map((entry) => [entry.event_id, entry]));
  const withEffects = (from: typeof state, effects: Effect[] | undefined): typeof state => {
    if (!effects?.some((effect) => effect.op === "set_flag" || effect.op === "clear_flag")) return from;
    const flags = { ...from.flags };
    for (const effect of effects) {
      const key = String(effect.target).replace(/^flag:/u, "");
      if (effect.op === "set_flag") flags[key] = effect.value !== false;
      else if (effect.op === "clear_flag") delete flags[key];
    }
    return { ...from, flags };
  };
  const always = (eventId: string, from: typeof state, left: number, trail: ReadonlySet<string>): boolean => {
    if (eventId === targetEventId) return true;
    const next = events.get(eventId);
    if (!next || left <= 0 || trail.has(eventId) || !checkConditions(next.conditions, from)) return false;
    const trailHere = new Set(trail).add(eventId);
    if ((next.choices?.length ?? 0) === 0) return next.next_event_id ? always(next.next_event_id, from, left - 1, trailHere) : false;
    const open = (next.choices ?? []).filter((entry) => checkConditions(entry.conditions, from));
    return open.length > 0 && open.every((entry) => {
      const following = entry.next_event_id ?? next.next_event_id;
      return following ? always(following, withEffects(from, entry.effects), left - 1, trailHere) : false;
    });
  };
  const first = choice.next_event_id ?? event.next_event_id;
  return first ? always(first, withEffects(state, choice.effects), 5, new Set([event.event_id])) : false;
}

export type ChoiceDeadlineLead = { questId: string; label: string; kind: "in-time" | "late" | "makes-late" };
/** r149/r276: what the open cards of a scene do to the running deadlines. in-time / late: taking the card is enough to open the deadline's scene, before or after its limit. makes-late: another open card still gets there in time, this one does not.
 *  Nothing is said when every open card does the same. */
export function deadlineChoiceLeads(chapter: Chapter, event: Chapter["events"][number], state: ObjectiveReachState, rows: readonly RunningDeadline[], fromNodeId: string | null | undefined): Map<string, ChoiceDeadlineLead> {
  const leads = new Map<string, ChoiceDeadlineLead>();
  const open = (event.choices ?? []).filter((choice) => checkConditions(choice.conditions, state));
  if (open.length < 2) return leads;
  for (const row of rows) {
    if (row.deadline.completionEventId === event.event_id) continue;
    const seen = open.map((choice) => ({
      id: choice.choice_id,
      direct: choiceLeadsStraightTo(chapter, event, choice, state, row.deadline.completionEventId),
      late: deadlineApproach(chapter, fromNodeId, state, row, { after: { eventId: event.event_id, choiceId: choice.choice_id }, prune: true }).late,
    }));
    const fork = seen.some((entry) => entry.direct) && seen.some((entry) => !entry.direct);
    for (const { id, direct, late } of seen) {
      if (leads.has(id)) continue;
      const kind = direct && fork ? late ? "late" : "in-time" : late && seen.some((entry) => !entry.late) ? "makes-late" : null;
      if (kind) leads.set(id, { questId: row.deadline.questId, label: row.deadline.label, kind });
    }
  }
  return leads;
}

const clockHours = (hours: number) => `${Math.round(hours * 10) / 10}시간`;
/** r282 (r280 eval C): 「10시간 남음 · 이미 늦음」 read as two things that cannot both be true. One sentence with the reason, the same on the map and in the safehouse. */
export function deadlineClockText(hoursLeft: number, approach: Pick<DeadlineApproach, "route" | "late"> | null): string {
  const route = approach?.route;
  if (approach?.late) return !route ? `${clockHours(hoursLeft)} 남았지만 그 안에 닿는 길이 없다`
    // A deadline ends when the clock reaches it, so arriving with nothing left is already too late.
    : `${clockHours(hoursLeft)} 남았지만 ${route.sceneHours > 0 ? "가는 길의 사건까지" : "가는 데"} ${route.hours <= hoursLeft ? `${clockHours(route.hours)}이 들어 닿을 때 끝난다` : `${clockHours(route.hours)}이 든다`}`;
  return `${clockHours(hoursLeft)} 남음${route && route.hours > 0 ? ` · 가는 데 ${route.sceneHours > 0 ? "사건 포함 " : ""}${clockHours(route.hours)}` : ""}`;
}

/** The deadline's name without a code in front (「아크-P 중계 기록」 → 「중계 기록」). */
export const deadlineShortName = (label: string): string => label.replace(/^\S*[A-Za-z]\S*\s+/u, "");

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

// Receipts and the survival log keep the authored label for integrity checks. Every place that prints one shows the card's own name.
// [authored label, the card's name]. r282 (r280 eval C 4): the card said 「단서를 찾는다」, the log 「방송 원본을 회수한다」; the last three promised a record their preview does not give.
const CARD_LABELS: Readonly<Record<string, readonly [string, string]>> = {
  ch01_escape_skip: ["탈출을 보류한다", "비상함 대신 송출표를 맞춘다"],
  ch01_lobby_archive: ["오염된 재를 헤쳐 방송 원본을 회수한다", "재를 헤쳐 방송 로그의 단서를 찾는다"],
  ch01_security_to_archive: ["편집실 복도에서 기록을 회수한다", "편집실 복도에서 기록 보관함 위치를 찾는다"],
  ch02_market_trade: ["정노아와 정식 거래한다", "정노아와 위조 검역 패스를 거래한다"],
  ch02_finish: ["배터리와 수로 지도를 봉인한다", "회수 기록을 봉인하고 수로를 떠난다"],
  ch01_lockdown_archive: ["기록을 회수한다", "봉쇄문 앞에서 기록 상자를 끌어낸다"],
  ch01_lobby_manual: ["동행자 위치를 확인한다", "레버를 붙잡고 윤해인을 먼저 보낸다"],
  ch01_archive_clear: ["서둘러 기록을 회수한다", "선반을 밀어 기록함 앞을 치운다"],
  ch01_archive_detour: ["오염을 무릅쓰고 기록을 회수한다", "오염을 무릅쓰고 기록함까지 돌아간다"],
};
export function choiceCardLabel(choiceId: string, label: string): string {
  return CARD_LABELS[choiceId]?.[1] ?? label;
}
/** The parts of the record line that the card says in other words: [authored label, authored part, the card's part]. */
const RECORD_PARTS: ReadonlyArray<readonly [string, string, string]> = [
  ["오염된 재를 헤쳐 방송 원본을 회수한다", " / 위험: 편집실 구조 경로가 닫힌다", ""],
  ["흔적을 지우고 빠진다", "위험: 방송 원본 미회수", "위험: 로비 단서를 놓침"],
  ["탈출을 보류한다", "얻은 것: 기록 복원", "얻은 것: 방송 순서 복원"],
  ["정노아와 정식 거래한다", "얻은 것: 검역패스 1장", "얻은 것: 위조 검역 패스 1장"],
];
/** r296 (r295 eval A): words that still look forward to something this record has already settled (the card sent the player to 「강민재」 after the rescue).
 *  Keyed by card id or, for the carry line and result lines, by event id. `by`: any of these flags or finished events; 「!」 = not set. None of the lines is recorded. */
type SettledWords = { by: readonly string[]; label?: string; preview?: string; gain_label?: string; risk_label?: string; carry?: string; lines?: readonly (readonly [string, string])[] };
const WRITER_SETTLED = ["rescued_writer", "left_writer"] as const;
export const SETTLED_WORDS: Readonly<Record<string, SettledWords>> = {
  ch01_corridor_break: { by: WRITER_SETTLED, label: "편집실 복도를 끝까지 밀고 나간다", preview: "편집실 복도에서 소음 3을 치르고 길을 뚫는다." },
  ch01_corridor_break_continue: { by: WRITER_SETTLED, label: "울린 복도를 마저 빠져나간다", preview: "복도를 가로지르자 꺼진 스피커들이 발소리를 되받았다." },
  EV_CH01_STAIRWELL_AMBUSH_OUTCOME_BREAK: { by: WRITER_SETTLED, carry: "뒤따라오는 소리를 등지고 복도를 빠져나간다." },
  ch01_stairwell_dark_continue: { by: WRITER_SETTLED, label: "어둠을 유지한 채 복도를 빠져나간다", preview: "불을 내리고 계단참에서 하나씩 처리해 소리를 아래에 묶었다." },
  EV_CH01_STAIRWELL_AMBUSH_OUTCOME_DARK: { by: WRITER_SETTLED, carry: "계단을 지킨 채 어둠 속에서 복도를 빠져나간다." },
  ch01_security_to_writer: { by: WRITER_SETTLED, label: "강민재가 쓰던 락커를 살핀다", preview: "편집실 쪽 락커를 확인해 잠실 아래층 평판이 1 오른다. 문을 천으로 받쳐 닫자 금속 반향도 줄어든다." },
  ch01_locker_writer_skip: { by: WRITER_SETTLED, label: "락커는 열지 않고 복도만 살핀다", preview: "편집실 복도만 확인하고 다음 구간으로 이동한다.", gain_label: "" },
  EV_CH01_DIRECTOR98_CH01_LOCKER_WRITER_SKIP: { by: WRITER_SETTLED, lines: [["락커는 열지 않고 복도에 남은 생존자 흔적을 확인했다. 다음 구간에서 강민재를 찾기로 했다.", "락커는 열지 않고 복도에 남은 흔적을 확인했다."], ["물자는 그대로 두고 강민재가 있는 복도 끝으로 향했다.", "물자는 그대로 두고 복도 끝으로 향했다."]] },
  EV_CH01_WRITER_SAFEHOUSE: { by: ["!rescued_writer"], carry: "강민재는 아직 편집실에 있다. 여기서 들은 말만 적어 간다." },
  ch02_ambush_fight_continue: { by: ["EV_CH02_BLACKMARKET"], label: "조용히 연 문으로 천막촌에 돌아간다", preview: "미끄러진 손으로 문고리를 끝까지 돌린다." },
  EV_CH02_SUBMERGED_AMBUSH_OUTCOME_QUIET: { by: ["EV_CH02_BLACKMARKET"], carry: "문을 조용히 연 덕에 상인들은 총구를 들지 않는다." },
  ch02_submerged_force_continue: { by: ["EV_CH02_BLACKMARKET"], label: "부서진 문을 넘어 천막촌으로 돌아간다" },
  EV_CH02_SUBMERGED_AMBUSH_OUTCOME_FORCE: { by: ["EV_CH02_BLACKMARKET"], carry: "부서진 문과 쏟아진 물을 본 상인들이 해명을 요구한다." },
  ch02_pier_break_continue: { by: ["EV_CH02_PIER_BARGAIN"], label: "꺼진 조명 아래 선착장을 빠져나간다", preview: "매복이 물러난 어둠에서 계류줄을 짚으며 나온다." },
  EV_CH02_PIER_AMBUSH_OUTCOME_DARK: { by: ["EV_CH02_PIER_BARGAIN"], carry: "꺼진 조명 아래 흰 계류줄을 따라 선착장을 나온다." },
  ch02_pier_lit_continue: { by: ["EV_CH02_PIER_BARGAIN"], label: "밝은 계류장을 지나 선착장을 나온다", preview: "연 상자 두 개를 닫아 두고 불빛 아래를 지나 나온다." },
  EV_CH02_PIER_AMBUSH_OUTCOME_LIT: { by: ["EV_CH02_PIER_BARGAIN"], carry: "선착장에서 바꿀 것은 이미 정했다. 상인들은 불빛 아래서 이쪽 얼굴을 봤다." },
  EV_CH01_ESCAPE_BACKTRACK: { by: ["ch01_boss_down"], carry: "비상함에서 꺼낸 것은 가방에 넣어 들고 나간다." },
  ch03_garden_enter_continue: { by: ["ch03_boss_down"], label: "엇갈린 무전 날짜를 적고 온실을 나온다", preview: "먼저 들어온 자리는 들켰지만 기록의 시간차는 알아냈다." },
  EV_CH03_GARDEN_APPROACH_OUTCOME_CROSSCHECK: { by: ["ch03_boss_down"], carry: "어긋난 날짜 두 군데를 기록에 적어 둔다." },
  ch03_garden_record_continue: { by: ["ch03_boss_down"], label: "기록 사본을 송신하고 정원 문 앞을 떠난다" },
  EV_CH03_GARDEN_APPROACH_OUTCOME_RECORD: { by: ["ch03_boss_down"], carry: "기록 사본은 기록국에 닿았고, 정원 문은 열린 채로 둔다." },
  ch04_prep_on: { by: ["ch04_boss_down"], label: "분류 라인을 시험 가동한다", preview: "피커가 물러난 라인을 시험 가동한다. 모터와 경보음 때문에 소음이 2 오른다." },
  ch04_prep_hold: { by: ["ch04_boss_down"], label: "라인을 멈춘 채 메인홀을 치운다", preview: "라인을 멈춘 채 카트를 옆으로 옮긴다. 오염된 카트 손잡이를 잡아 오염이 1 오른다." },
  EV_CH04_PRE_BOSS_CHECK: { by: ["ch04_boss_down"], carry: "피커와의 싸움은 끝났다. 라인을 돌리면 소음만 더 난다." },
  ch04_line_repair_on: { by: ["ch04_boss_down"], label: "분류선 전원을 복구해 레일을 확인한다", preview: "분류선에 전원을 넣어 레일 얼룩을 확인한다. 재가동음 때문에 소음이 1 오른다." },
  EV_CH04_LINE_REPAIR: { by: ["ch04_boss_down"], carry: "피커와의 싸움은 끝났다. 전원을 올리면 레일 소리가 메인홀에 퍼진다." },
  ch04_skip_tunnel_cache: { by: ["ch04_boss_down"], risk_label: "" },
  EV_CH04_LINE_DECISION_OUTCOME_CH04_LINE_OFF: { by: ["ch04_boss_down"], lines: [["피커가 멎고 메인홀에", "벨트가 멎고 메인홀에"]] },
  EV_CH04_LINE_DECISION_OUTCOME_CH04_LINE_ON: { by: ["ch04_boss_down"], lines: [["피커의 경보음이", "재가동 경보음이"]] },
  EV_CH04_SECURITY_SWEEP_OUTCOME_COPY: { by: ["ch04_boss_down"], carry: "붉게 표시된 한소명의 출입 기록도 복사본에 함께 남는다." },
  ch05_ara_wait: { by: ["EV_CH05_DATA_ACCESS"], label: "삭제부터 멈추고 구조를 미룬다", preview: "삭제를 멈출 시간을 얻지만 김아라 신뢰가 1 내려가고 긴장 2가 오른다. [연민 점수 -3 · 문정 +3]", gain_label: "삭제 멈출 시간" },
  ch05_data_photograph_continue: { by: ["EV_CH05_DATA_ACCESS"], label: "파일명 목록을 들고 랙 사이를 빠져나온다", preview: "원본이 남은 서버를 등지고 촬영한 파일명 마흔둘을 챙긴다." },
  ch05_data_sanitize_continue: { by: ["EV_CH05_DATA_ACCESS"], label: "뜨거운 원본을 들고 랙 사이를 빠져나온다", preview: "손바닥까지 올라오는 열을 견디며 드라이브를 챙긴다." },
};
type SettledState = Pick<GameState, "flags" | "completedEvents">;
export function settledWords(id: string | null | undefined, state: SettledState): SettledWords | null {
  const rule = SETTLED_WORDS[id ?? ""];
  const holds = (key: string) => key.startsWith("!") ? state.flags[key.slice(1)] !== true : key.startsWith("EV_") ? state.completedEvents.includes(key) : state.flags[key] === true;
  return rule && rule.by.some(holds) ? rule : null;
}
/** A line of the survival log (「선택: …」, 「선택 결과 - …」) in the words the card had. */
export function choiceRecordText(entry: string): string {
  const [, head, label, tail = ""] = /^(선택: |선택 결과 - )(.+?)( \(\+.*| \/ .*)?$/u.exec(entry) ?? [];
  if (!label) return entry;
  const card = Object.values(CARD_LABELS).find(([authored]) => authored === label)?.[1] ?? label;
  const rest = RECORD_PARTS.filter(([authored]) => authored === label).reduce((text, [, was, now]) => text.replace(was, now), tail);
  return `${head}${card}${rest}`;
}
