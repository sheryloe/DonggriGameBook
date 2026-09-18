import type { Chapter, GameState, LastChoiceAxisMutation, LastChoiceItemMutation, LastChoiceReceipt } from "../types/game";
import { checkConditions } from "../engine/conditions";
import { P1_RELATION_GATE_AUTHORITY } from "../content/part1RelationGateAuthority";
import { requiredItemIdsForChapter } from "./itemSemantics";
import { getCompactQuestJournalEntries } from "./questJournalModel";
import { getQuestStates, type QuestStateView } from "./questState";
import { stableHash, validateLastChoiceReceipt, type LastChoiceContentAuthority } from "./lastChoiceReceipt";

export type LastChoiceSelectorRow =
  | { kind: "axes"; id: string; mutations: LastChoiceAxisMutation[] }
  | { kind: "items"; id: string; mutations: LastChoiceItemMutation[] }
  | { kind: "relation_gate"; id: string; eventId: string; choiceId: string; distance: number; conditions: string[] }
  | { kind: "quest"; id: string; quest: QuestStateView };

export interface LastChoiceSelectorModel {
  receipt: LastChoiceReceipt | null;
  rows: LastChoiceSelectorRow[];
  allRows: LastChoiceSelectorRow[];
  hiddenCount: number;
  inputHash: string;
  stale: boolean;
}

function eventEdges(chapter: Chapter, eventId: string): string[] {
  const event = chapter.events.find((entry) => entry.event_id === eventId);
  if (!event) return [];
  return [event.next_event_id, ...(event.choices ?? []).map((choice) => choice.next_event_id)]
    .filter((entry): entry is string => Boolean(entry && !entry.startsWith("END_")));
}

export function directedEventDistances(chapter: Chapter, startEventId: string | null, maxHops = 3): Map<string, number> {
  const distances = new Map<string, number>();
  if (!startEventId) return distances;
  const queue: Array<[string, number]> = [[startEventId, 0]];
  while (queue.length > 0) {
    const [eventId, distance] = queue.shift()!;
    if (distance > maxHops || (distances.has(eventId) && distances.get(eventId)! <= distance)) continue;
    distances.set(eventId, distance);
    if (distance === maxHops) continue;
    for (const next of eventEdges(chapter, eventId)) queue.push([next, distance + 1]);
  }
  return distances;
}

function reachableGateItemIds(chapter: Chapter, distances: Map<string, number>): Set<string> {
  const ids = new Set(requiredItemIdsForChapter(chapter));
  for (const event of chapter.events) {
    if (!distances.has(event.event_id)) continue;
    for (const choice of event.choices ?? []) {
      for (const condition of choice.conditions ?? []) {
        const match = /^item:([^<>=!]+)(?:>=|>|==|=)?/u.exec(condition.trim());
        if (match) ids.add(match[1].trim());
      }
    }
  }
  return ids;
}

function relationGateRows(chapter: Chapter, state: GameState, distances: Map<string, number>): LastChoiceSelectorRow[] {
  return P1_RELATION_GATE_AUTHORITY
    .map((gate, authorityIndex) => ({ gate, authorityIndex, distance: distances.get(gate.eventId) }))
    .filter((entry): entry is typeof entry & { distance: number } => entry.gate.chapterId === chapter.chapter_id && entry.distance !== undefined && entry.distance <= 3)
    .filter(({ gate }) => {
      const event = chapter.events.find((entry) => entry.event_id === gate.eventId);
      const choice = event?.choices?.find((entry) => entry.choice_id === gate.choiceId);
      if (!choice) return false;
      const authored = (choice.conditions ?? []).filter((condition) => condition.startsWith("trust.") || condition.startsWith("reputation."));
      return authored.length === gate.conditions.length && authored.every((condition, index) => condition === gate.conditions[index]) && !checkConditions([...gate.conditions], state);
    })
    .sort((left, right) => left.distance - right.distance || left.authorityIndex - right.authorityIndex)
    .slice(0, 2)
    .map(({ gate, distance }) => ({ kind: "relation_gate" as const, id: `gate:${gate.choiceId}`, eventId: gate.eventId, choiceId: gate.choiceId, distance, conditions: [...gate.conditions] }));
}

export function buildLastChoiceSelectorModel(chapter: Chapter | undefined, state: GameState, maxRows = 7, authority?: LastChoiceContentAuthority): LastChoiceSelectorModel {
  const normalized = state.lastChoiceReceipt;
  const receipt = state.currentChapterId === chapter?.chapter_id ? validateLastChoiceReceipt(normalized, chapter, authority) : null;
  const completed = receipt?.resolution === "interrupted_failure" || Boolean(receipt && state.completedEvents.includes(receipt.sourceEventId));
  const temporal = Boolean(receipt && receipt.sequence <= state.lastChoiceSequence && receipt.committedAtElapsedHours <= state.elapsedHours);
  if (!chapter || !receipt || !completed || !temporal) return { receipt: null, rows: [], allRows: [], hiddenCount: 0, inputHash: stableHash(null), stale: Boolean(normalized) };

  const distances = directedEventDistances(chapter, state.currentEventId ?? receipt.nextEventId, 3);
  const gateItems = reachableGateItemIds(chapter, distances);
  const criticalItems = receipt.itemMutations.filter((mutation) => gateItems.has(mutation.itemId) || mutation.delta < 0);
  const quests = getCompactQuestJournalEntries(chapter, getQuestStates(chapter, state), state, 2);
  const main = quests.filter((entry) => entry.quest.kind === "main").slice(0, 1);
  const sides = quests.filter((entry) => entry.quest.kind === "side").slice(0, 2);
  const allRows: LastChoiceSelectorRow[] = [
    ...(receipt.axisMutations.length > 0 ? [{ kind: "axes" as const, id: "axes", mutations: receipt.axisMutations }] : []),
    ...(criticalItems.length > 0 ? [{ kind: "items" as const, id: "items", mutations: criticalItems }] : []),
    ...relationGateRows(chapter, state, distances),
    ...main.map((quest) => ({ kind: "quest" as const, id: `quest:${quest.quest.quest_track_id}`, quest })),
    ...sides.map((quest) => ({ kind: "quest" as const, id: `quest:${quest.quest.quest_track_id}`, quest })),
  ];
  const rows = allRows.slice(0, Math.max(0, maxRows));
  const inputHash = stableHash({ receipt, currentChapterId: state.currentChapterId, currentEventId: state.currentEventId, currentNodeId: state.currentNodeId, stats: state.stats, inventory: state.inventory, completedEvents: state.completedEvents, questTerminalStates: state.questTerminalStates, questResolutionReceipts: state.questResolutionReceipts });
  return { receipt, rows, allRows, hiddenCount: Math.max(0, allRows.length - rows.length), inputHash, stale: false };
}
