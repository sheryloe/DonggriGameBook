import type { CriticalFailureSource, GameState, TerminalFailureReceipt } from "../../types/game";

function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => `${JSON.stringify(key)}:${stable(item)}`).join(",")}}`;
  return JSON.stringify(value) ?? "null";
}

export function terminalStateHash(value: unknown): string {
  let hash = 0x811c9dc5;
  for (const char of stable(value)) { hash ^= char.charCodeAt(0); hash = Math.imul(hash, 0x01000193); }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function relationProjection(stats: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(stats).filter(([key]) => key.startsWith("trust.") || key.startsWith("reputation.")).sort(([a], [b]) => a.localeCompare(b)));
}

export function buildTerminalFailureReceipt(
  state: GameState,
  source: CriticalFailureSource | undefined,
  axis: "injury" | "infection",
  before: number,
  delta: number,
  after: number,
): TerminalFailureReceipt {
  if (!source) throw new Error(`critical_failure_source_missing:${axis}`);
  const kind = axis === "injury" ? "killed" : "turned";
  const majorChoiceProjection = {
    flags: Object.entries(state.flags).filter(([, value]) => value).map(([key]) => key).sort(),
    completedEvents: [...state.completedEvents].sort(),
    questResolutionReceipts: state.questResolutionReceipts,
  };
  const lostState = {
    stateHash: terminalStateHash({ chapter: state.currentChapterId, node: state.currentNodeId, event: state.currentEventId, stats: state.stats, inventory: state.inventory, flags: state.flags, completedEvents: state.completedEvents, quests: state.questResolutionReceipts, terminals: state.questTerminalStates, evidence: state.evidenceArchive }),
    majorChoiceHash: terminalStateHash(majorChoiceProjection),
    completedEventCount: state.completedEvents.length,
    resolvedQuestCount: Object.keys(state.questResolutionReceipts).length,
    terminalQuestCount: Object.keys(state.questTerminalStates).length,
    relationshipHash: terminalStateHash(relationProjection(state.stats)),
    inventoryHash: terminalStateHash(state.inventory),
    inventoryCount: state.inventory.reduce((sum, entry) => sum + Number(entry.quantity ?? 0), 0),
    evidenceArchiveHash: terminalStateHash(state.evidenceArchive),
    evidenceCount: Object.keys(state.evidenceArchive).length,
  };
  return {
    schemaVersion: 1,
    receiptId: terminalStateHash({ kind, source, axis, before, delta, after, lostState }),
    kind,
    source,
    exactCause: { axis, before, delta, after, limit: axis === "injury" ? Number(state.stats.maxInjury ?? 100) : Number(state.stats.maxInfection ?? 100) },
    lostState,
    restartPoint: { mode: "fresh_run", chapterId: "CH01", screenId: "BRIEFING", acknowledgementRequired: true },
  };
}
