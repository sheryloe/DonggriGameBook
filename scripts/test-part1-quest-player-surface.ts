import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Chapter, GameState } from "../apps/part1/src/types/game";
import { getQuestStates } from "../apps/part1/src/utils/questState";
import { getCompactQuestJournalEntries, QUEST_TAG_LABELS } from "../apps/part1/src/utils/questJournalModel";

const chapter = JSON.parse(readFileSync("private/content/data/chapters/ch01.json", "utf8")) as Chapter;
const base = {
  currentNodeId: "YD-03",
  currentEventId: "EV_CH01_LOBBY_SEARCH",
  completedEvents: [],
  failedQuestIds: [],
  missedQuestIds: [],
  questTerminalStates: {},
  questResolutionReceipts: {},
  stats: {},
  flags: { ch01_briefing_done: true, ch01_archive_opened: true, ch01_broadcast_kept: true },
  inventory: [],
} satisfies Pick<GameState, "currentNodeId" | "currentEventId" | "completedEvents" | "failedQuestIds" | "missedQuestIds" | "questTerminalStates" | "questResolutionReceipts" | "stats" | "flags" | "inventory">;

const states = getQuestStates(chapter, base);
assert.equal(states.length, 5);
assert.ok(states.every((entry) => entry.quest.player_surface));
assert.ok(states.flatMap((entry) => entry.objectives).every((objective) => objective.text.trim().length > 0));
const compact = getCompactQuestJournalEntries(chapter, states, base, 2);
assert.equal(compact[0].quest.quest_track_id, "qt_ch01_main", "current main must lead compact journal");
assert.ok(compact.length <= 3, "compact journal must contain current main plus at most two side quests");
assert.ok(compact.slice(1).every((entry) => entry.status !== "locked"), "locked side quests must not leak into compact journal");
assert.equal(compact[1].quest.quest_track_id, "qt_ch01_writer", "exact current entry event must win side proximity");

const deadlineState = {
  ...base,
  questTerminalStates: { qt_ch01_writer: { status: "failed" as const, reason: "deadline" as const, chapterId: "CH01", elapsedHours: 18 } },
  failedQuestIds: ["qt_ch01_writer"],
};
const failedWriter = getQuestStates(chapter, deadlineState).find((entry) => entry.quest.quest_track_id === "qt_ch01_writer");
assert.equal(failedWriter?.failureText, "편집실의 구조 신호가 끊겼다.", "deadline failure must use exact authored failText");
assert.equal(failedWriter?.payoffText, "구조·잔류 선택이 신뢰·평판·연민에 남고, 다음 파트로 이어지는 기록이 된다.");
assert.deepEqual(QUEST_TAG_LABELS, { survival: "생존", rescue: "구조", evidence: "증거", route: "경로", supply: "보급" });
console.log("[part1-quest-player-surface] PASS quests=5 compact<=3 main=1 side<=2 exact-deadline=1 objective-copy=authored payoff=ledger tags=5");
