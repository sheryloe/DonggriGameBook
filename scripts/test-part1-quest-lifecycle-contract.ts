import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { Chapter, GameState } from "../apps/part1/src/types/game";
import { closeChapterQuestLifecycle, failCurrentMainQuest, questFailurePolicy } from "../apps/part1/src/utils/questLifecycle";
import { getQuestStates } from "../apps/part1/src/utils/questState";

const root = process.cwd();
const chapters = Array.from({ length: 5 }, (_, index) => JSON.parse(fs.readFileSync(path.join(root, "private", "content", "data", "chapters", `ch${String(index + 1).padStart(2, "0")}.json`), "utf8")) as Chapter);

function state(chapterId = "CH01"): GameState {
  return {
    currentChapterId: chapterId,
    currentNodeId: null,
    currentEventId: null,
    currentScreenId: "CHAPTER_MAP",
    prologueSeen: true,
    stats: {},
    flags: {},
    inventory: [],
    day: 1,
    timeBlock: "새벽",
    elapsedHours: 10,
    chapterEnteredAt: { [chapterId]: 0 },
    deadlineFlags: {},
    failedQuestIds: [],
    missedQuestIds: [],
    questTerminalStates: {},
    questResolutionReceipts: {},
    questReceiptSchemaVersion: 3,
    restCount: 0,
    survivalLog: [],
    pendingDeadlineEvent: null,
    deadlineReturnScreen: null,
    deadlineReturnEventId: null,
    visitedNodes: [],
    completedEvents: [],
    chapterProgress: 0,
    fieldActionBudget: 0,
    battleState: null,
    failureState: null,
    saveSlots: {},
    isInventoryOpen: false,
    isStatsOpen: false,
  };
}

const policies = chapters.flatMap((chapter) => chapter.quest_tracks.map((quest) => ({ id: quest.quest_track_id, policy: questFailurePolicy(quest) })));
assert.equal(policies.length, 27);
assert.equal(new Set(policies.map((entry) => entry.id)).size, 27);
assert.deepEqual(Object.fromEntries(["mission_failure", "deadline", "missed_at_chapter_exit"].map((policy) => [policy, policies.filter((entry) => entry.policy === policy).length])), {
  mission_failure: 5,
  deadline: 6,
  missed_at_chapter_exit: 16,
});

const ch03 = chapters[2];
const failedMain = failCurrentMainQuest(ch03, state("CH03"));
assert.equal(failedMain.questTerminalStates.qt_ch03_main?.reason, "mission_failure");
assert.deepEqual(failedMain.failedQuestIds, ["qt_ch03_main"]);
const completedMainState = state("CH03");
completedMainState.completedEvents = ["EV_CH03_EXTRACTION"];
completedMainState.questResolutionReceipts.qt_ch03_main = { outcome: "successful", choiceId: "ch03_finish", eventId: "EV_CH03_EXTRACTION", chapterId: "CH03", elapsedHours: 10 };
assert.equal(failCurrentMainQuest(ch03, completedMainState).questTerminalStates.qt_ch03_main, undefined, "completed main must never be overwritten by failure");

const ch02 = chapters[1];
const ch02State = state("CH02");
ch02State.completedEvents = ["EV_CH02_TIDE_SCAN"];
ch02State.questResolutionReceipts.qt_ch02_scan = { outcome: "successful", choiceId: "ch02_scan_cold", eventId: "EV_CH02_TIDE_SCAN", chapterId: "CH02", elapsedHours: 10 };
const closed = closeChapterQuestLifecycle(ch02, ch02State);
assert.equal(closed.questTerminalStates.qt_ch02_scan, undefined, "completed deadline quest must stay completed");
assert.equal(closed.questTerminalStates.qt_ch02_sluice?.reason, "deadline");
assert.equal(closed.deadlineFlags.qt_ch02_sluice, "expired");
assert.ok(closed.failedQuestIds.includes("qt_ch02_sluice"));
assert.equal(closed.questTerminalStates.qt_ch02_scavenge?.status, "missed");
assert.ok(closed.missedQuestIds.includes("qt_ch02_scavenge"));
assert.ok(!closed.failedQuestIds.includes("qt_ch02_scavenge"));
assert.equal(closed.pendingDeadlineEvent?.questId, "qt_ch02_sluice");

const closedAgain = closeChapterQuestLifecycle(ch02, { ...ch02State, ...closed });
assert.deepEqual(closedAgain.failedQuestIds, closed.failedQuestIds);
assert.deepEqual(closedAgain.missedQuestIds, closed.missedQuestIds);
assert.equal(closedAgain.survivalLog.length, closed.survivalLog.length, "chapter closure must be idempotent");

const ch05 = chapters[4];
const bypassResolved = state("CH05");
bypassResolved.flags.quest_ch05_disclosure_scope_resolved = true;
const bypassClosed = closeChapterQuestLifecycle(ch05, bypassResolved);
assert.equal(bypassClosed.questTerminalStates.qt_ch05_side_containment, undefined, "authored bypass resolution must remain completed");

const conflictState = state("CH02");
conflictState.completedEvents = ["EV_CH02_TIDE_SCAN"];
conflictState.failedQuestIds = ["qt_ch02_scan"];
conflictState.questTerminalStates.qt_ch02_scan = { status: "failed", reason: "deadline", chapterId: "CH02", elapsedHours: 8 };
conflictState.questResolutionReceipts.qt_ch02_scan = { outcome: "successful", choiceId: "ch02_scan_cold", eventId: "EV_CH02_TIDE_SCAN", chapterId: "CH02", elapsedHours: 7 };
assert.equal(getQuestStates(ch02, conflictState).find((entry) => entry.quest.quest_track_id === "qt_ch02_scan")?.status, "completed", "resolved authority must beat stale terminal state");

const storeSource = fs.readFileSync(path.join(root, "apps", "part1", "src", "store", "gameStore.ts"), "utf8");
assert.match(storeSource, /chapterEnteredAt:\s*state\.chapterEnteredAt/u);
assert.match(storeSource, /missedQuestIds:\s*state\.missedQuestIds/u);
assert.match(storeSource, /questTerminalStates:\s*state\.questTerminalStates/u);
assert.match(storeSource, /version:\s*8/u);
assert.match(storeSource, /version >= 4 \? receiptMigrated/u, "v4 evidence archive migration must remain intact");
assert.match(storeSource, /version >= 5 \? archiveMigrated/u, "v5 safehouse rest migration must remain intact");
assert.match(storeSource, /const choiceMigrated = version >= 6 \? safehouseMigrated/u, "v6 choice receipt migration must layer after v5");
assert.match(storeSource, /const equipmentMigrated = version >= 7 \? choiceMigrated/u, "v7 equipment migration must layer after v6");
assert.match(storeSource, /if \(version >= 8\) return equipmentMigrated/u, "v8 pending-travel migration must layer after v7");

const runnerSource = fs.readFileSync(path.join(root, "apps", "part1", "src", "engine", "eventRunner.ts"), "utf8");
assert.match(runnerSource, /closeChapterQuests\(chapter\)/u);
assert.match(runnerSource, /applyEffectsUntilFailure/u);
assert.match(runnerSource, /currentScreenId === "FAILURE"/u);

const failureSource = fs.readFileSync(path.join(root, "apps", "part1", "src", "screens", "FailureScreen.tsx"), "utf8");
assert.ok(failureSource.indexOf("resetRun()") < failureSource.indexOf('enterChapter("CH01")'), "retry must reset the run before CH01 entry");

console.log("[part1-quest-lifecycle] PASS quests=27 policies=5/6/16 completed-priority=true persistence=true fatal-guard=true retry-reset=true");
