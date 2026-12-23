import type { Chapter, Choice, GameEvent, GameState, QuestResolutionReceipt, QuestTrack } from "../types/game";
import { checkConditions } from "../engine/conditions";

type ReceiptState = Pick<GameState,
  | "completedEvents"
  | "stats"
  | "flags"
  | "inventory"
  | "elapsedHours"
  | "questResolutionReceipts"
  | "questReceiptSchemaVersion"
  | "questTerminalStates"
> & Partial<Pick<GameState, "deadlineFlags">>;

/** Earlier receipts retain authority over stale terminal records; ties fail closed. */
export function effectiveQuestReceipt(questId: string, state: Partial<Pick<GameState, "questResolutionReceipts" | "questTerminalStates" | "deadlineFlags">>): QuestResolutionReceipt | undefined {
  const receipt = state.questResolutionReceipts?.[questId];
  const terminal = state.questTerminalStates?.[questId];
  if (!receipt) return undefined;
  if (!terminal) return state.deadlineFlags?.[questId] === "expired" ? undefined : receipt;
  return Number.isFinite(receipt.elapsedHours) && Number.isFinite(terminal.elapsedHours) && receipt.elapsedHours < terminal.elapsedHours
    ? receipt
    : undefined;
}

export function isQuestObjectiveResolved(quest: QuestTrack, chapter: Chapter, state: Pick<GameState, "completedEvents" | "stats" | "flags" | "inventory">): boolean {
  const objectives = new Map(chapter.objectives.map((objective) => [objective.objective_id, objective]));
  const linked = (quest.objective_ids ?? []).map((objectiveId) => objectives.get(objectiveId)).filter((objective): objective is NonNullable<typeof objective> => Boolean(objective));
  return linked.length > 0 && linked.every((objective) => {
    const conditions = objective.complete_when ?? [];
    return conditions.length > 0 && conditions.some((condition) => condition.startsWith("event:")
      ? state.completedEvents.includes(condition.replace(/^event:/u, ""))
      : checkConditions([condition], state));
  });
}

export function applyChoiceQuestReceipts(state: ReceiptState, event: GameEvent, choice: Choice, chapterId: string): Pick<GameState, "questResolutionReceipts"> {
  const questResolutionReceipts = { ...state.questResolutionReceipts };
  for (const spec of choice.quest_receipts ?? []) {
    if (questResolutionReceipts[spec.quest_track_id] || state.questTerminalStates?.[spec.quest_track_id] || state.deadlineFlags?.[spec.quest_track_id] === "expired") continue;
    questResolutionReceipts[spec.quest_track_id] = {
      outcome: spec.outcome,
      choiceId: choice.choice_id,
      eventId: event.event_id,
      chapterId,
      elapsedHours: Number(state.elapsedHours ?? 0),
    };
  }
  return { questResolutionReceipts };
}

export function isQuestClosedByReceiptOrObjective(quest: QuestTrack, chapter: Chapter, state: ReceiptState): boolean {
  return Boolean(effectiveQuestReceipt(quest.quest_track_id, state))
    || (!state.questTerminalStates?.[quest.quest_track_id] && state.deadlineFlags?.[quest.quest_track_id] !== "expired" && isQuestObjectiveResolved(quest, chapter, state));
}

export function reconcileLegacyQuestReceipts(chapters: Chapter[], state: ReceiptState): Pick<GameState, "questResolutionReceipts" | "questReceiptSchemaVersion"> {
  if (state.questReceiptSchemaVersion >= 3) {
    return { questResolutionReceipts: state.questResolutionReceipts, questReceiptSchemaVersion: state.questReceiptSchemaVersion };
  }
  const questResolutionReceipts = { ...state.questResolutionReceipts };
  for (const chapter of chapters) {
    for (const quest of chapter.quest_tracks ?? []) {
      if (questResolutionReceipts[quest.quest_track_id] || state.questTerminalStates?.[quest.quest_track_id] || state.deadlineFlags?.[quest.quest_track_id] === "expired") continue;
      const receiptChoices = chapter.events.flatMap((event) => (event.choices ?? []).flatMap((choice) => (choice.quest_receipts ?? [])
        .filter((spec) => spec.quest_track_id === quest.quest_track_id)
        .map((spec) => ({ event, choice, spec }))));
      const declined = receiptChoices.find(({ spec }) => spec.outcome === "declined" && (spec.legacy_when?.length ?? 0) > 0 && checkConditions(spec.legacy_when ?? [], state));
      if (declined) {
        questResolutionReceipts[quest.quest_track_id] = legacyReceipt(declined.event, declined.choice, chapter.chapter_id, state.elapsedHours, "declined");
        continue;
      }
      if (isQuestObjectiveResolved(quest, chapter, state)) {
        questResolutionReceipts[quest.quest_track_id] = {
          outcome: "successful",
          choiceId: "legacy-objective",
          eventId: quest.completion_event_id ?? quest.entry_event_id ?? "legacy-objective",
          chapterId: chapter.chapter_id,
          elapsedHours: Number(state.elapsedHours ?? 0),
        };
      }
    }
  }
  return { questResolutionReceipts, questReceiptSchemaVersion: 3 };
}

function legacyReceipt(event: GameEvent, choice: Choice, chapterId: string, elapsedHours: number, outcome: "successful" | "declined"): QuestResolutionReceipt {
  return { outcome, choiceId: choice.choice_id, eventId: event.event_id, chapterId, elapsedHours: Number(elapsedHours ?? 0) };
}
