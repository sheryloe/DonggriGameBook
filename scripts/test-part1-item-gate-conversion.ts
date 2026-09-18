import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkConditions } from "../apps/part1/src/engine/conditions";

const source = JSON.parse(readFileSync("private/content/data/chapters/ch05.json", "utf8"));
const runtime = JSON.parse(readFileSync("public/runtime-content/game-content-pack.json", "utf8"));
function normalizeChapter(rawChapter: Record<string, unknown> & { nodes?: Array<{ node_id: string }>; events?: Array<{ event_id: string }> }) {
  const nodes = Array.isArray(rawChapter.nodes) ? rawChapter.nodes : [];
  const events = Array.isArray(rawChapter.events) ? rawChapter.events : [];
  return {
    ...rawChapter,
    objectives: Array.isArray(rawChapter.objectives) ? rawChapter.objectives : [],
    quest_tracks: Array.isArray(rawChapter.quest_tracks) ? rawChapter.quest_tracks : [],
    nodes,
    nodes_by_id: Object.fromEntries(nodes.map((node) => [node.node_id, node])),
    node_order: nodes.map((node) => node.node_id),
    events,
    events_by_id: Object.fromEntries(events.map((event) => [event.event_id, event])),
    event_order: Object.fromEntries(events.map((event, index) => [event.event_id, index])),
    ending_matrix: Array.isArray(rawChapter.ending_matrix) ? rawChapter.ending_matrix : [],
  };
}
const choice = source.events.find((event: { event_id: string }) => event.event_id === "EV_CH05_ENTRY")
  ?.choices.find((row: { choice_id: string }) => row.choice_id === "ch05_start");
assert.ok(choice, "CH05 start choice must exist");
assert.deepEqual(runtime.chapters.CH05, normalizeChapter(source), "CH05 source/runtime must stay exact");

const badges = [
  { item_id: "itm_security_badge", quantity: 1 },
  { item_id: "itm_route_clearance_pangyo", quantity: 1 },
];
assert.equal(checkConditions(choice.conditions, {
  stats: {},
  flags: { ch04_delivery_badge_converted_to_clearance: true },
  inventory: badges,
}), true, "converted delivery badge route must reach CH05");
assert.equal(checkConditions(choice.conditions, {
  stats: {},
  flags: {},
  inventory: [...badges, { item_id: "itm_delivery_badge", quantity: 1 }],
}), true, "unspent delivery badge route must reach CH05");
assert.equal(checkConditions(choice.conditions, {
  stats: {},
  flags: {},
  inventory: badges,
}), false, "neither badge nor conversion flag must stay blocked");
assert.equal(checkConditions(choice.conditions, {
  stats: {},
  flags: { ch04_delivery_badge_converted_to_clearance: true },
  inventory: [{ item_id: "itm_route_clearance_pangyo", quantity: 1 }],
}), false, "conversion must not bypass the independent security badge");

console.log("[part1-item-gate-conversion] PASS converted=1 badge=1 neither=blocked security=required source_runtime=exact");
