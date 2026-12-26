import assert from "node:assert/strict";
import { installPart1ContentFetchFixture } from "../../../scripts/lib/part1ContentFetchFixture";
import { contentLoader } from "../../../apps/part1/src/loaders/contentLoader";
import { readFileSync } from "node:fs";
import { checkConditions } from "../../../apps/part1/src/engine/conditions";
import { getActiveDeadlines } from "../../../apps/part1/src/utils/survival";
import { fastestMapRouteHours, findReachableMapPath } from "../../../apps/part1/src/utils/chapterMapLayout";
import type { Chapter } from "../../../apps/part1/src/types/game";
import {
  expiryClosedKeyEvents, requiredGoalStep, requiredObjectiveEventIdsAt, requiredObjectivePlaces, requiredObjectivesClosedByMove, type ObjectiveReachState,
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
  [ch5, "PG-02", "PG-03", 16, "qt_ch05_relay"], // r276: limit 14 -> 18
] as const) {
  const clock = { ...state, elapsedHours, chapterEnteredAt: { [chapter.chapter_id]: 0 } };
  const [next] = getActiveDeadlines(clock, chapter.chapter_id);
  assert.equal(next.deadline.questId, questId);
  assert.equal(next.hoursLeft, fastestMapRouteHours(chapter.nodes, from, to, () => true));
}
const via = fastestMapRouteHours(ch5.nodes, "PG-06", "PG-05", () => true);
assert.equal(via, 2);
// The bunker boss also grants the corridor data and the signal authorization.
// r267: the boss waits for a gate scene. None is listed in the bunker and no road leads back, so without one the move closes all three goals; with one it closes only 김아라.
assert.equal(requiredObjectivesClosedByMove(ch5, "PG-06", "PG-07", state), 3);
const purged = { ...state, flags: { ch05_server_purged: true } };
assert.equal(requiredObjectivesClosedByMove(ch5, "PG-06", "PG-07", purged), 1);
// The prep scene in the bunker opens only as the travel target that the data card sets.
const prepTarget = { ...state, pendingTravel: { chapterId: "CH05", eventId: "EV_CH05_CORE_PREP", targetNodeId: "PG-07", sourceEventId: null } };
assert.equal(requiredObjectivesClosedByMove(ch5, "PG-06", "PG-07", prepTarget), 1);
// The last-card run of r267: data access turned down, 서버 정리 played with a card that opens no gate, 김아라 settled. 서버 정리 can be repeated while a search is left; after that the goals are lost.
const turnedDown = { ...state, flags: { ch05_ara_delayed: true, ch05_server_diag: true }, completedEvents: ["EV_CH05_DATA_ACCESS", "EV_CH05_SERVER_PURGE", "EV_CH05_KIM_ARA"], fieldActionBudget: 2 };
const again = (budget: number) => { const record = { ...turnedDown, fieldActionBudget: budget }; return requiredGoalStep(ch5, "PG-06", record, (id) => id === "EV_CH05_SERVER_PURGE" ? budget > 0 : !record.completedEvents.includes(id) && checkConditions(ch5.events.find((event) => event.event_id === id)!.conditions, record), "PG-07"); };
assert.equal(again(0)?.stepNodeId, "PG-05"); // EV_CH05_DATA_SANITIZE is still unplayed there and leads to the last gate
turnedDown.completedEvents.push("EV_CH05_DATA_SANITIZE");
assert.equal(again(2)?.stepNodeId, "PG-05");
assert.equal(again(0), null);
// 「벙커 채비」 is the travel target and is a gate itself: the highlight goes on to it and does not ask for one more search here, which would replace the target.
const breachDone = { ...turnedDown, completedEvents: [...turnedDown.completedEvents, "EV_CH05_DATA_SANITIZE_OUTCOME_PHOTO", "EV_CH05_CONTAINMENT_BREACH", "EV_CH05_CONTAINMENT_BREACH_OUTCOME_BYPASS"] };
const prepFinal = { ...breachDone, pendingTravel: { chapterId: "CH05", eventId: "EV_CH05_PREP_FINAL", targetNodeId: "PG-07", sourceEventId: null } };
const onward = requiredGoalStep(ch5, "PG-05", prepFinal, (id) => !["EV_CH05_KIM_ARA", "EV_CH05_DATA_ACCESS"].includes(id), "PG-07");
assert.deepEqual([onward?.goalNodeId, onward?.stepNodeId], ["PG-07", "PG-06"]);
assert.equal(requiredObjectivesClosedByMove(ch5, "PG-06", "PG-07", prepFinal), 0);
// The same record after the target was replaced and the searches ran out: the finished scenes are no way back to 「벙커 채비」, so the two goals are lost, not "still open".
const replaced = { ...breachDone, fieldActionBudget: 0, pendingTravel: { chapterId: "CH05", eventId: "EV_CH05_BOSS_LINES", targetNodeId: "PG-07", sourceEventId: null } };
for (const place of ["PG-05", "PG-06"]) assert.equal(requiredObjectivePlaces(ch5, replaced, place).closed, 2, place);
assert.equal(requiredObjectivePlaces(ch5, { ...turnedDown, fieldActionBudget: 0 }, "PG-06").closed, 2);
assert.ok(requiredObjectivePlaces(ch5, state, "PG-06").places.includes("하부 비상벙커"));
// r267: the map highlights the next step of an unfinished required goal, not a story target that skips it.
const openIn = (chapter: Chapter, record: ObjectiveReachState) => (eventId: string) => {
  const event = chapter.events.find((entry) => entry.event_id === eventId)!;
  return !record.completedEvents.includes(eventId) && checkConditions(event.conditions, record);
};
const step = (chapter: Chapter, from: string, record: ObjectiveReachState, rail?: string) => requiredGoalStep(chapter, from, record, openIn(chapter, record), rail);
const lamp = { ...state, inventory: ["itm_flashlight", "itm_flashlight_l", "itm_led_flashlight"].map((item_id) => ({ item_id, quantity: 1 })) };
// The evaluators' case: in the editing corridor with the archive as the story target, the writer is still here.
const corridor = step(ch1, "YD-04", lamp, "YD-05")!;
assert.deepEqual([corridor.here, corridor.stepNodeId], [true, "YD-04"]);
// Writer settled: the studio is a one-way road that closes the amplifier, so it is never the proposed step while the amplifier is open.
const writerDone = { ...lamp, flags: { rescued_writer: true }, completedEvents: ["EV_CH01_WRITER_RESCUE"] };
const afterWriter = step(ch1, "YD-04", writerDone, "YD-05");
assert.ok(afterWriter && !afterWriter.here);
assert.equal(requiredObjectivesClosedByMove(ch1, "YD-04", afterWriter!.stepNodeId, writerDone), 0);
// A scene that opens only through a chain is not a reason to press the current place again (the press would open nothing).
const corridorDone = { ...writerDone, completedEvents: ch1.nodes.find((node) => node.node_id === "YD-04")!.event_ids };
assert.equal(step(ch1, "YD-04", corridorDone)?.here, false);
// The story target keeps the highlight when it is one of the goal places.
assert.equal(step(ch1, "YD-04", corridorDone, "YD-07")?.goalNodeId, "YD-07");
// CH03: the generator hands out no goal item, but the required boss waits for its power.
const generator = step(ch3, "JS-05", state);
assert.equal(generator?.here, true);
// CH03: the lounge talk was turned down (「축전기는 다시 구할 수 없다」). Its two goals are lost there and then, a move is not blamed for them, and the roof keeps the highlight.
const lounge = { ...state, flags: { ch03_power_stable: true }, completedEvents: ["EV_CH03_UPPER_NEGOTIATION"] };
assert.equal(requiredObjectivesClosedByMove(ch3, "JS-06", "JS-08", lounge), 0);
assert.equal(requiredObjectivePlaces(ch3, lounge, "JS-06").closed, 2);
assert.equal(step(ch3, "JS-06", lounge)?.goalNodeId, "JS-08");
// Every proposed step, in every chapter and from every place, is an open road that closes no required goal.
for (const chapterData of [ch1, ch2, ch3, chapter("ch04"), ch5]) for (const node of chapterData.nodes) {
  for (const record of [state, lamp]) {
    const next = step(chapterData, node.node_id, record);
    if (!next || next.here) continue;
    assert.ok(node.connections.some((road) => road.to === next.stepNodeId && checkConditions(road.requires, record)), node.node_id);
    assert.equal(requiredObjectivesClosedByMove(chapterData, node.node_id, next.stepNodeId, record), 0, node.node_id);
  }
}
// Nothing left to do: no goal highlight, the story target leads again.
const allFlags = Object.fromEntries(ch1.events.flatMap((event) => [...(event.on_enter_effects ?? []), ...(event.on_complete_effects ?? []), ...(event.choices ?? []).flatMap((choice) => choice.effects ?? [])])
  .filter((effect) => effect.op === "set_flag").map((effect) => [String(effect.target).replace(/^flag:/u, ""), true]));
const finished = { ...state, flags: allFlags, inventory: ["itm_shortwave_amplifier", "itm_broadcast_log"].map((item_id) => ({ item_id, quantity: 1 })) };
assert.equal(step(ch1, "YD-06", finished, "YD-08"), null);
console.log("unit_map_guidance_r256 PASS");
