import type { Chapter, GameState, QuestFailurePolicy, QuestTerminalState, QuestTrack } from "../types/game";
import { PART1_DEADLINES } from "./survival";
import { isQuestClosedByReceiptOrObjective } from "./questReceipt";

export const PART1_DEADLINE_QUEST_IDS = new Set(PART1_DEADLINES.map((deadline) => deadline.questId));

type QuestLifecycleState = Pick<GameState,
  | "currentChapterId"
  | "completedEvents"
  | "stats"
  | "flags"
  | "inventory"
  | "elapsedHours"
  | "deadlineFlags"
  | "failedQuestIds"
  | "missedQuestIds"
  | "questTerminalStates"
  | "questResolutionReceipts"
  | "questReceiptSchemaVersion"
  | "survivalLog"
  | "pendingDeadlineEvent"
>;

export type QuestLifecyclePatch = Pick<GameState,
  | "deadlineFlags"
  | "failedQuestIds"
  | "missedQuestIds"
  | "questTerminalStates"
  | "flags"
  | "survivalLog"
  | "pendingDeadlineEvent"
>;

export function questFailurePolicy(quest: QuestTrack): QuestFailurePolicy {
  if (quest.kind === "main") return "mission_failure";
  return PART1_DEADLINE_QUEST_IDS.has(quest.quest_track_id) ? "deadline" : "missed_at_chapter_exit";
}

function basePatch(state: QuestLifecycleState): QuestLifecyclePatch {
  return {
    deadlineFlags: { ...state.deadlineFlags },
    failedQuestIds: [...state.failedQuestIds],
    missedQuestIds: [...state.missedQuestIds],
    questTerminalStates: { ...state.questTerminalStates },
    flags: { ...state.flags },
    survivalLog: [...state.survivalLog],
    pendingDeadlineEvent: state.pendingDeadlineEvent ?? null,
  };
}

function terminalRecord(state: QuestLifecycleState, status: "failed" | "missed", reason: QuestFailurePolicy, chapterId: string): QuestTerminalState {
  return { status, reason, chapterId, elapsedHours: Number(state.elapsedHours ?? 0) };
}

export function failCurrentMainQuest(chapter: Chapter | null | undefined, state: QuestLifecycleState): QuestLifecyclePatch {
  const patch = basePatch(state);
  if (!chapter || chapter.chapter_id !== state.currentChapterId) return patch;
  const main = (chapter.quest_tracks ?? []).find((quest) => quest.kind === "main");
  if (!main || isQuestClosedByReceiptOrObjective(main, chapter, state) || patch.questTerminalStates[main.quest_track_id]) return patch;
  patch.questTerminalStates[main.quest_track_id] = terminalRecord(state, "failed", "mission_failure", chapter.chapter_id);
  if (!patch.failedQuestIds.includes(main.quest_track_id)) patch.failedQuestIds.push(main.quest_track_id);
  patch.survivalLog.push(`주 임무 실패: ${main.title}`);
  patch.survivalLog = patch.survivalLog.slice(-30);
  return patch;
}

export function closeChapterQuestLifecycle(chapter: Chapter, state: QuestLifecycleState): QuestLifecyclePatch {
  const patch = basePatch(state);
  for (const quest of chapter.quest_tracks ?? []) {
    if (quest.kind === "main" || isQuestClosedByReceiptOrObjective(quest, chapter, state) || patch.questTerminalStates[quest.quest_track_id]) continue;
    const policy = questFailurePolicy(quest);
    if (policy === "deadline") {
      const deadline = PART1_DEADLINES.find((entry) => entry.questId === quest.quest_track_id);
      patch.questTerminalStates[quest.quest_track_id] = terminalRecord(state, "failed", policy, chapter.chapter_id);
      if (!patch.failedQuestIds.includes(quest.quest_track_id)) patch.failedQuestIds.push(quest.quest_track_id);
      patch.deadlineFlags[quest.quest_track_id] = "expired";
      if (deadline) {
        patch.flags[deadline.failFlag] = true;
        patch.survivalLog.push(`기한 실패: ${deadline.failText}`);
        if (!patch.pendingDeadlineEvent) patch.pendingDeadlineEvent = deadline.consequence;
      }
      continue;
    }
    patch.questTerminalStates[quest.quest_track_id] = terminalRecord(state, "missed", policy, chapter.chapter_id);
    if (!patch.missedQuestIds.includes(quest.quest_track_id)) patch.missedQuestIds.push(quest.quest_track_id);
    patch.survivalLog.push(`놓친 의뢰: ${quest.title}`);
  }
  patch.survivalLog = patch.survivalLog.slice(-30);
  return patch;
}
