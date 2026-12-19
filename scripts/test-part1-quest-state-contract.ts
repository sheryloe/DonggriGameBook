import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { Chapter, GameState } from "../apps/part1/src/types/game";
import { getQuestStates } from "../apps/part1/src/utils/questState";

const chapter = JSON.parse(fs.readFileSync(path.join(process.cwd(), "private/content/data/chapters/ch01.json"), "utf8")) as Chapter;
type QuestStateInput = Pick<GameState, "currentEventId" | "completedEvents" | "failedQuestIds" | "stats" | "flags" | "inventory" | "questResolutionReceipts">;

const baseState: QuestStateInput = {
  currentEventId: null,
  completedEvents: [],
  failedQuestIds: [],
  questResolutionReceipts: {},
  stats: {},
  flags: {},
  inventory: [],
};

const byId = (state: QuestStateInput, questId: string) => {
  const entry = getQuestStates(chapter, state).find((quest) => quest.quest.quest_track_id === questId);
  assert.ok(entry, `${questId} must exist`);
  return entry;
};

assert.equal(byId(baseState, "qt_ch01_main").status, "active", "main quest must be active on chapter entry");
assert.equal(byId(baseState, "qt_ch01_writer").status, "locked", "side quest must remain locked before its authored condition");

const unlocked = { ...baseState, flags: { ch01_briefing_done: true } };
assert.equal(byId(unlocked, "qt_ch01_writer").status, "active", "unlock_when must activate side quest");

const eventOnly = { ...unlocked, completedEvents: ["EV_CH01_WRITER_RESCUE"] };
assert.notEqual(byId(eventOnly, "qt_ch01_writer").status, "completed", "completion_event_id alone must not invent quest success");

const completed = { ...eventOnly, questResolutionReceipts: { qt_ch01_writer: { outcome: "successful" as const, choiceId: "ch01_writer_rescue", eventId: "EV_CH01_WRITER_RESCUE", chapterId: "CH01", elapsedHours: 1 } } };
assert.equal(byId(completed, "qt_ch01_writer").status, "completed", "successful receipt must complete quest");

const declined = { ...eventOnly, questResolutionReceipts: { qt_ch01_writer: { outcome: "declined" as const, choiceId: "ch01_writer_leave", eventId: "EV_CH01_WRITER_RESCUE", chapterId: "CH01", elapsedHours: 1 } } };
assert.equal(byId(declined, "qt_ch01_writer").status, "declined", "declined receipt must stay truthful");

const completedWinsConflict = { ...completed, failedQuestIds: ["qt_ch01_writer"] };
assert.equal(byId(completedWinsConflict, "qt_ch01_writer").status, "completed", "authored completion must win over a stale terminal marker");

const failed = { ...unlocked, failedQuestIds: ["qt_ch01_writer"] };
assert.equal(byId(failed, "qt_ch01_writer").status, "failed", "deadline failure must be terminal and visible");

const objectiveCompleted = { ...baseState, flags: { ch01_briefing_done: true, quest_ch01_last_line_resolved: true } };
const objectiveQuest = byId(objectiveCompleted, "qt_ch01_side_access");
assert.equal(objectiveQuest.status, "completed", "quest without completion event must complete from all linked objectives");
assert.equal(objectiveQuest.completedObjectives, 2);
assert.equal(objectiveQuest.totalObjectives, 2);

const entered = { ...baseState, currentEventId: "EV_CH01_ARCHIVE_DECISION" };
assert.equal(byId(entered, "qt_ch01_cache").status, "active", "entering the quest entry event must activate it even before a resulting flag is set");

console.log("[part1-quest-state-contract] PASS locked=1 active=unlock completed=receipt+objectives declined=receipt failed=terminal entry=active");
