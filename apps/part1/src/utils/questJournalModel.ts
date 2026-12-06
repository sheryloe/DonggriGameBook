import type { Chapter, GameState } from "../types/game";
import type { QuestStateView } from "./questState";

export const QUEST_TAG_LABELS = {
  survival: "생존",
  rescue: "구조",
  evidence: "증거",
  route: "경로",
  supply: "보급",
} as const;

type JournalLocationState = Pick<GameState, "currentNodeId" | "currentEventId">;

function eventNodeId(chapter: Chapter, eventId: string | undefined): string | null {
  if (!eventId) return null;
  return chapter.events.find((event) => event.event_id === eventId)?.node_id ?? null;
}

function shortestNodeDistance(chapter: Chapter, fromNodeId: string | null, toNodeId: string | null): number {
  if (!fromNodeId || !toNodeId) return Number.POSITIVE_INFINITY;
  if (fromNodeId === toNodeId) return 0;
  const neighbours = new Map<string, Set<string>>();
  for (const node of chapter.nodes) {
    if (!neighbours.has(node.node_id)) neighbours.set(node.node_id, new Set());
    for (const connection of node.connections ?? []) {
      if (!neighbours.has(connection.to)) neighbours.set(connection.to, new Set());
      neighbours.get(node.node_id)?.add(connection.to);
      neighbours.get(connection.to)?.add(node.node_id);
    }
  }
  const queue: Array<[string, number]> = [[fromNodeId, 0]];
  const visited = new Set([fromNodeId]);
  while (queue.length > 0) {
    const [nodeId, distance] = queue.shift()!;
    for (const next of neighbours.get(nodeId) ?? []) {
      if (next === toNodeId) return distance + 1;
      if (visited.has(next)) continue;
      visited.add(next);
      queue.push([next, distance + 1]);
    }
  }
  return Number.POSITIVE_INFINITY;
}

function sideProximity(chapter: Chapter, entry: QuestStateView, state: JournalLocationState, sourceIndex: number): readonly number[] {
  const entryEventId = entry.quest.entry_event_id;
  const exactEvent = entryEventId && state.currentEventId === entryEventId ? 0 : 1;
  const distance = shortestNodeDistance(chapter, state.currentNodeId, eventNodeId(chapter, entryEventId));
  const statusRank = entry.status === "active" ? 0 : entry.status === "completed" || entry.status === "declined" ? 1 : 2;
  return [statusRank, exactEvent, Number.isFinite(distance) ? distance : 9999, sourceIndex];
}

function compareTuple(left: readonly number[], right: readonly number[]): number {
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

export function getCompactQuestJournalEntries(
  chapter: Chapter,
  quests: QuestStateView[],
  state: JournalLocationState,
  maxSideQuests = 2,
): QuestStateView[] {
  const main = quests.find((entry) => entry.quest.kind === "main");
  const sides = quests
    .map((entry, sourceIndex) => ({ entry, sourceIndex }))
    .filter(({ entry }) => entry.quest.kind === "side" && entry.status !== "locked")
    .sort((left, right) => compareTuple(
      sideProximity(chapter, left.entry, state, left.sourceIndex),
      sideProximity(chapter, right.entry, state, right.sourceIndex),
    ))
    .slice(0, Math.max(0, maxSideQuests))
    .map(({ entry }) => entry);
  return main ? [main, ...sides] : sides;
}
