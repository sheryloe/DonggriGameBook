import type { Chapter, GameState, Objective, QuestTrack } from "../types/game";
import { checkConditions } from "../engine/conditions";
import { PART1_DEADLINES } from "./survival";
import { effectiveQuestReceipt } from "./questReceipt";

export type QuestStatus = "locked" | "active" | "completed" | "declined" | "missed" | "failed";

export interface QuestStateView {
  quest: QuestTrack;
  status: QuestStatus;
  objectives: Array<{ objectiveId: string; text: string; completed: boolean }>;
  completedObjectives: number;
  totalObjectives: number;
  terminalReason?: "mission_failure" | "deadline" | "missed_at_chapter_exit";
  resolutionOutcome?: "successful" | "declined";
  failureText?: string;
  payoffText?: string;
}

function getQuestFailureText(quest: QuestTrack, terminalReason?: QuestStateView["terminalReason"]): string | undefined {
  const policy = quest.player_surface?.failure_policy;
  if (!policy) return undefined;
  if (policy === "deadline") {
    const deadline = PART1_DEADLINES.find((entry) => entry.questId === quest.quest_track_id);
    if (!deadline) return undefined;
    return terminalReason === "deadline"
      ? deadline.failText
      : `기한: ${deadline.label} · 이 장에 들어선 뒤 ${deadline.hoursAfterChapterEntry}시간 안`;
  }
  if (policy === "mission_failure") return terminalReason === "mission_failure" ? "작전 실패로 중단" : "작전 실패 시 중단";
  return terminalReason === "missed_at_chapter_exit" ? "구역 이탈로 놓침" : "구역 이탈 시 미완료 처리";
}

export function isQuestObjectiveComplete(objective: Objective, state: Pick<GameState, "completedEvents" | "stats" | "flags" | "inventory">): boolean {
  const conditions = objective.complete_when ?? [];
  if (conditions.length === 0) return false;
  return conditions.some((condition) => condition.startsWith("event:")
    ? state.completedEvents.includes(condition.replace(/^event:/u, ""))
    : checkConditions([condition], state));
}

export function getQuestStates(
  chapter: Chapter,
  state: Pick<GameState, "currentEventId" | "completedEvents" | "failedQuestIds" | "stats" | "flags" | "inventory">
    & Partial<Pick<GameState, "missedQuestIds" | "questTerminalStates" | "questResolutionReceipts" | "deadlineFlags">>,
): QuestStateView[] {
  const objectives = new Map(chapter.objectives.map((objective) => [objective.objective_id, objective]));
  return (chapter.quest_tracks ?? []).map((quest) => {
    const questObjectives = (quest.objective_ids ?? []).map((objectiveId) => objectives.get(objectiveId)).filter((objective): objective is Objective => Boolean(objective));
    const objectiveViews = questObjectives.map((objective) => ({
      objectiveId: objective.objective_id,
      text: objective.text,
      completed: isQuestObjectiveComplete(objective, state),
    }));
    const completedObjectives = objectiveViews.filter((objective) => objective.completed).length;
    const completedByObjectives = questObjectives.length > 0 && completedObjectives === questObjectives.length;
    const entered = Boolean(quest.entry_event_id && (state.currentEventId === quest.entry_event_id || state.completedEvents.includes(quest.entry_event_id)));
    const unlocked = quest.kind === "main" || (quest.unlock_when?.length ?? 0) === 0 || checkConditions(quest.unlock_when, state) || entered;
    const terminal = state.questTerminalStates?.[quest.quest_track_id];
    const deadlineExpired = state.deadlineFlags?.[quest.quest_track_id] === "expired";
    const receipt = effectiveQuestReceipt(quest.quest_track_id, state);
    const status: QuestStatus = receipt?.outcome === "successful"
      ? "completed"
      : receipt?.outcome === "declined"
        ? "declined"
        : completedByObjectives && !terminal && !deadlineExpired
          ? "completed"
          : terminal?.status === "missed" || state.missedQuestIds?.includes(quest.quest_track_id)
            ? "missed"
            : deadlineExpired || terminal?.status === "failed" || state.failedQuestIds.includes(quest.quest_track_id)
              ? "failed"
              : unlocked
                ? "active"
                : "locked";
    return {
      quest,
      status,
      objectives: objectiveViews,
      completedObjectives,
      totalObjectives: questObjectives.length,
      terminalReason: terminal?.reason,
      resolutionOutcome: receipt?.outcome,
      failureText: getQuestFailureText(quest, terminal?.reason),
      payoffText: quest.player_surface?.payoff_text,
    };
  });
}
