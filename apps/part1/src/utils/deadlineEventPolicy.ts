import type { Chapter, Effect, GameState } from "../types/game";
import { checkConditions } from "../engine/conditions";
import { isQuestObjectiveComplete } from "./questState";
import { PART1_DEADLINES } from "./survival";
import { effectiveQuestReceipt } from "./questReceipt";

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

// r211: the objective-reach helpers live here (not in questState.ts, which the semantic path authority pins byte for byte).
export type ObjectiveReachState = Pick<GameState, "stats" | "flags" | "inventory" | "completedEvents" | "deadlineFlags" | "questTerminalStates" | "questResolutionReceipts">;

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
  const sceneEffects = (event: Chapter["events"][number]) => [...(event.on_enter_effects ?? []), ...(event.on_complete_effects ?? []), ...(event.combat?.victory_effects ?? []), ...(event.combat?.defeat_effects ?? [])];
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
  const chained = new Set<string>();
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
      if (!here || !(chained.has(event.event_id) ? !isKey(event) || met(event.conditions) : Boolean(event.node_id) && met(event.conditions))) continue;
      if (!possible.has(event.event_id)) { possible.add(event.event_id); grew = true; }
      take(sceneEffects(event));
      chain(event.next_event_id);
      chain(event.fail_event_id);
      chain(event.combat?.fail_event_id);
      chain(event.combat?.setback_event_id);
      for (const choice of event.choices ?? []) {
        if (!met(choice.conditions)) continue;
        take(choice.effects);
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
    const effects = [...(event.on_enter_effects ?? []), ...(event.on_complete_effects ?? []), ...(event.combat?.victory_effects ?? []), ...(event.choices ?? []).flatMap((choice) => choice.effects ?? [])];
    return effects.some((effect) => (effect.op === "set_flag" && effect.value !== false) || effect.op === "grant_item" ? wanted.has(String(effect.target)) : false);
  }).map((event) => event.event_id);
}
