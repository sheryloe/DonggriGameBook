import assert from "node:assert/strict";
import { installPart1ContentFetchFixture } from "../../../scripts/lib/part1ContentFetchFixture";
import { contentLoader } from "../../../apps/part1/src/loaders/contentLoader";
import { readFileSync } from "node:fs";
import { checkConditions } from "../../../apps/part1/src/engine/conditions";
import { getActiveDeadlines } from "../../../apps/part1/src/utils/survival";
import { fastestMapRouteHours, findReachableMapPath } from "../../../apps/part1/src/utils/chapterMapLayout";
import type { Chapter } from "../../../apps/part1/src/types/game";
import {
  expiryClosedKeyEvents, requiredObjectiveEventIdsAt, requiredObjectivePlaces, requiredObjectivesClosedByMove, type ObjectiveReachState,
} from "../../../apps/part1/src/utils/deadlineEventPolicy";

installPart1ContentFetchFixture();
await contentLoader.loadAll();
await contentLoader.ensureChapter("CH05");
const chapter = (id: string): Chapter => JSON.parse(readFileSync(`private/content/data/chapters/${id}.json`, "utf8"));
const state: ObjectiveReachState = {
  stats: {}, flags: {}, inventory: [], completedEvents: [], deadlineFlags: {}, questTerminalStates: {}, questResolutionReceipts: {},
};
const ch1 = chapter("ch01");
// From the roof the boss is open but the exit is one-way, even when no required goal remains to lose.
const roof = {
  ...state, flags: { ch01_signal_calibrated: true, left_writer: true },
  inventory: ["itm_shortwave_amplifier", "itm_broadcast_log"].map((item_id) => ({ item_id, quantity: 1 })),
};
const boss = ch1.events.find((event) => event.event_id === ch1.boss_event_id)!;
const canPass = (requires: string[] | undefined) => checkConditions(requires, roof);
assert.ok(canPass(boss.conditions));
assert.deepEqual(findReachableMapPath(ch1.nodes, "YD-07", boss.node_id, canPass), ["YD-07", "YD-06"]);
assert.deepEqual(findReachableMapPath(ch1.nodes, "YD-08", boss.node_id, canPass), []);
assert.equal(requiredObjectivesClosedByMove(ch1, "YD-07", "YD-08", roof), 0);
const log = requiredObjectivePlaces(ch1, state);
assert.equal(log.unfinished, 3);
assert.ok(log.groups.includes("침수 자료실 또는 메인 스튜디오"));
const afterArchive = requiredObjectivePlaces(ch1, { ...state, completedEvents: ["EV_CH01_ARCHIVE_DECISION"] });
assert.ok(!afterArchive.places.includes("침수 자료실") && afterArchive.places.includes("메인 스튜디오"));
assert.ok(requiredObjectiveEventIdsAt(chapter("ch02"), "NR-05", state, () => true).includes("EV_CH02_PIER_BARGAIN"));
const ch3 = chapter("ch03");
// The generator opens a required boss by flag, even though it does not grant a required item directly.
assert.equal(requiredObjectiveEventIdsAt(ch3, "JS-05", state, () => true).length, 0);
assert.equal(requiredObjectivesClosedByMove(ch3, "JS-05", "JS-06", state), 1);
assert.equal(requiredObjectivesClosedByMove(ch3, "JS-05", "JS-06", { ...state, flags: { ch03_power_stable: true } }), 0);
assert.equal(requiredObjectivesClosedByMove(ch3, "JS-06", "JS-08", state), 2);
const ch2 = chapter("ch02");
const closed = expiryClosedKeyEvents(ch2, { ...state, deadlineFlags: { qt_ch02_sluice: "expired" } });
assert.deepEqual([...closed.keys()].sort(), ["EV_CH02_EXTRACTION", "EV_CH02_SLUICE_BOSS"]);
assert.equal(fastestMapRouteHours(ch3.nodes, "JS-08", "JS-02", () => true), null);
const ch5 = chapter("ch05");
// These two-hour edges spend the full deadline budget on arrival, even without an objective loss.
for (const [chapter, from, to, elapsedHours, questId] of [
  [ch2, "NR-03", "NR-04", 29, "qt_ch02_sluice"],
  [ch5, "PG-02", "PG-03", 12, "qt_ch05_relay"],
] as const) {
  const clock = { ...state, elapsedHours, chapterEnteredAt: { [chapter.chapter_id]: 0 } };
  const [next] = getActiveDeadlines(clock, chapter.chapter_id);
  assert.equal(next.deadline.questId, questId);
  assert.equal(next.hoursLeft, fastestMapRouteHours(chapter.nodes, from, to, () => true));
}
const via = fastestMapRouteHours(ch5.nodes, "PG-06", "PG-05", () => true);
assert.equal(via, 2);
// The bunker boss also grants the corridor data and the signal authorization.
assert.equal(requiredObjectivesClosedByMove(ch5, "PG-06", "PG-07", state), 1);
assert.ok(requiredObjectivePlaces(ch5, state, "PG-06").places.includes("하부 비상벙커"));
console.log("unit_map_guidance_r256 PASS");
