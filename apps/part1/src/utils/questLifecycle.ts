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

/**
 * r266 (review M3): leaving CH05 closes an unfinished 「아크-P 중계 기록」 as a deadline failure (`closeChapterQuestLifecycle` above) even when its clock still had
 * hours left, so 「기한이 지나 닫혔다」 also showed on a record that left early. This reads whether the clock had actually run out, the same test
 * `expireDeadlinesForState` uses (hour >= chapterEnteredAt.CH05 + hoursAfterChapterEntry). The hour is the one written on the failure record when there is one
 * (the hour the chapter was closed), else the current hour. null when the record has no CH05 entry hour (nothing to measure; callers keep the old wording).
 */
// r276: the relay limit was 14 hours up to r275. A record whose clock ran out then holds a failure hour below today's 18.
const RELAY_LIMIT_BEFORE_R276 = 14;
/** True when that hour was the old clock and not the way out: leaving writes the failure one hour before the chapter closes (eventRunner.completeChapter), an old clock ran out earlier than that. */
export function relayClosedByOldLimit(spentHours: number, closedHour: number, elapsedHours: number): boolean {
  return spentHours >= RELAY_LIMIT_BEFORE_R276 && closedHour < elapsedHours - 1;
}
export function ch05RelayDeadlineState(state: Pick<GameState, "elapsedHours" | "chapterEnteredAt" | "questTerminalStates">): { reached: boolean; spentHours: number; limitHours: number } | null {
  const rule = PART1_DEADLINES.find((deadline) => deadline.questId === "qt_ch05_relay");
  const enteredAt = state.chapterEnteredAt?.[rule?.chapterId ?? "CH05"];
  if (!rule || typeof enteredAt !== "number" || !Number.isFinite(enteredAt)) return null;
  const terminal = state.questTerminalStates?.qt_ch05_relay;
  const hour = terminal && Number.isFinite(terminal.elapsedHours) ? terminal.elapsedHours : Number(state.elapsedHours ?? 0);
  const reached = hour >= enteredAt + rule.hoursAfterChapterEntry || Boolean(terminal && relayClosedByOldLimit(hour - enteredAt, hour, Number(state.elapsedHours ?? 0)));
  return { reached, spentHours: Math.max(0, Math.round(hour - enteredAt)), limitHours: rule.hoursAfterChapterEntry };
}

/** r266 (review M3): the result screen's line on why the relay record closed (shown only when `ch05RelayMissed`). Kept here so the unit tests read the same sentence. */
export function ch05RelayClosedLine(state: Pick<GameState, "elapsedHours" | "chapterEnteredAt" | "questTerminalStates">): string {
  const head = "중계 임무(서버홀의 「아크-P 중계 기록」)는 필수 목표에 들지 않습니다. 이번에는";
  if (state.questTerminalStates?.qt_ch05_relay?.reason === "mission_failure") return `${head} 작전 실패로 닫혔습니다.`;
  const clock = ch05RelayDeadlineState(state);
  if (clock && !clock.reached) return `${head} 기한 ${clock.limitHours}시간 중 ${clock.spentHours}시간째에 중계 기록을 남기지 않고 판교를 떠나 닫혔습니다.`;
  return `${head} 기한이 지나 닫혔습니다.`;
}
