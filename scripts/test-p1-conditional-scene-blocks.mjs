#!/usr/bin/env node
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";

const childFlag = "--tsx-child";

// 2026-10-03: EventScreen now imports its own stylesheet (styles/event-polish.css, gamer review 53/65). Node cannot load
// .css, so the child gets a loader hook that turns any .css import into an empty module; nothing else changes.
const cssStubLoader = `data:text/javascript,${encodeURIComponent("export async function load(url, context, next) { return url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context); }")}`;
const cssStubRegister = `data:text/javascript,${encodeURIComponent(`import { register } from "node:module"; register(${JSON.stringify(cssStubLoader)});`)}`;

if (!process.argv.includes(childFlag)) {
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", "--import", cssStubRegister, fileURLToPath(import.meta.url), childFlag],
    { cwd: process.cwd(), encoding: "utf8" },
  );
  process.stdout.write(result.stdout ?? "");
  process.stderr.write(result.stderr ?? "");
  process.exit(result.status ?? 1);
}

const [{ getNarrativeBlocks, getPortraitRailItems }, { filterVisibleSceneBlocks, outcomeCopyFromVisibleSceneBlocks }, { eventNarrationText }] = await Promise.all([
  import("../packages/app-runtime/src/App.tsx"),
  import("../apps/part1/src/screens/EventScreen.tsx"),
  import("../apps/part1/src/utils/narration.ts"),
]);

const blocks = [
  { block_id: "always", kind: "system", lines: ["항상 보이는 기록"] },
  { block_id: "alive", kind: "dialogue", speaker_id: "npc_kim_ara", speaker_label: "김아라", conditions: ["flag:ch05_kim_ara_alive"], lines: ["살아 있는 분기"] },
  { block_id: "lost", kind: "narration", conditions: ["!flag:ch05_kim_ara_alive"], lines: ["상실 분기"] },
];
const event = {
  event_id: "EV_TEST_CONDITIONAL_BLOCKS",
  title: "조건부 장면 블록",
  text: { summary: "fixture", body: ["조건부 블록이 숨겨진 뒤 재노출되면 안 됨"], scene_blocks: blocks },
  presentation: { art_key: "bg_fixture" },
};
const sharedRuntime = (alive) => ({ flags: { ch05_kim_ara_alive: alive }, stats: {}, inventory: { quantities: {} } });
const legacyState = (alive) => ({ flags: { ch05_kim_ara_alive: alive }, stats: {}, inventory: [] });

const sharedAlive = getNarrativeBlocks(event, sharedRuntime(true));
const sharedLost = getNarrativeBlocks(event, sharedRuntime(false));
assert.deepEqual(sharedAlive.map((block) => block.block_id), ["always", "alive"]);
assert.deepEqual(sharedLost.map((block) => block.block_id), ["always", "lost"]);
assert.deepEqual(getPortraitRailItems(event, sharedAlive, "CH05").map((item) => item.label), ["김아라"]);
assert.equal(getPortraitRailItems(event, sharedLost, "CH05").some((item) => item.label === "김아라"), false);

const legacyAlive = filterVisibleSceneBlocks(blocks, legacyState(true));
const legacyLost = filterVisibleSceneBlocks(blocks, legacyState(false));
assert.deepEqual(legacyAlive.map((block) => block.block_id), ["always", "alive"]);
assert.deepEqual(legacyLost.map((block) => block.block_id), ["always", "lost"]);
assert.equal(eventNarrationText(event, legacyAlive).text, "살아 있는 분기");
assert.equal(eventNarrationText(event, legacyLost).text, "상실 분기");

const allHiddenEvent = {
  ...event,
  text: { ...event.text, scene_blocks: [blocks[1]] },
};
assert.deepEqual(getNarrativeBlocks(allHiddenEvent, sharedRuntime(false)), []);
assert.deepEqual(getPortraitRailItems(allHiddenEvent, [], "CH05"), []);
assert.equal(eventNarrationText(allHiddenEvent, []).text, "");

const conditionalCompactAlive = outcomeCopyFromVisibleSceneBlocks(
  "원문 요약은 숨은 분기를 누설한다",
  ["원문 본문도 숨은 분기를 누설한다"],
  blocks,
  legacyAlive,
);
assert.deepEqual(conditionalCompactAlive, {
  summary: "",
  bodyLines: ["항상 보이는 기록", "살아 있는 분기"],
});
assert.equal(JSON.stringify(conditionalCompactAlive).includes("숨은 분기"), false);

const conditionalCompactAllHidden = outcomeCopyFromVisibleSceneBlocks(
  "숨겨야 할 요약",
  ["숨겨야 할 본문"],
  [blocks[1]],
  [],
);
assert.deepEqual(conditionalCompactAllHidden, { summary: "", bodyLines: [] });
assert.equal(JSON.stringify(conditionalCompactAllHidden).includes("숨겨야 할"), false);

assert.deepEqual(
  outcomeCopyFromVisibleSceneBlocks("조건 없는 요약", ["조건 없는 본문"], [blocks[0]], [blocks[0]]),
  { summary: "조건 없는 요약", bodyLines: ["조건 없는 본문"] },
);

const schema = JSON.parse(readFileSync(new URL("../schemas/chapter_event.schema.json", import.meta.url), "utf8"));
const part1EventScreenSource = readFileSync(new URL("../apps/part1/src/screens/EventScreen.tsx", import.meta.url), "utf8");
assert.match(part1EventScreenSource, /<OutcomeCopyReceipt summary=\{outcomeCopy\.summary\} bodyLines=\{outcomeCopy\.bodyLines\}/);
assert.match(part1EventScreenSource, /<OutcomeAccessibilityStatus summary=\{outcomeCopy\.summary\} bodyLines=\{outcomeCopy\.bodyLines\}/);
assert.doesNotMatch(part1EventScreenSource, /<OutcomeCopyReceipt summary=\{event\.text\.summary/);
assert.doesNotMatch(part1EventScreenSource, /<OutcomeAccessibilityStatus summary=\{event\.text\.summary/);
assert.deepEqual(schema.$defs.sceneBlock.properties.conditions, {
  type: "array",
  items: { type: "string", pattern: "^!?flag:[A-Za-z0-9_.-]+$" },
});
const sceneBlockConditionPattern = new RegExp(schema.$defs.sceneBlock.properties.conditions.items.pattern);
const validateSceneBlock = new Ajv2020({ allErrors: true, strict: false }).compile({
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $ref: "#/$defs/sceneBlock",
  $defs: { sceneBlock: schema.$defs.sceneBlock },
});
for (const accepted of ["flag:ch05_kim_ara_alive", "!flag:ch05_kim_ara_alive"]) {
  assert.equal(sceneBlockConditionPattern.test(accepted), true, `${accepted} must be accepted`);
  assert.equal(validateSceneBlock({ block_id: "accepted", kind: "narration", conditions: [accepted], lines: ["ok"] }), true);
}
for (const rejected of ["stat:trust>=2", "loot:medical", "flag:alive==true"]) {
  assert.equal(sceneBlockConditionPattern.test(rejected), false, `${rejected} must be rejected`);
  assert.equal(validateSceneBlock({ block_id: "rejected", kind: "narration", conditions: [rejected], lines: ["no"] }), false);
}

console.log(JSON.stringify({
  pass: true,
  shared: { alive: ["always", "alive"], lost: ["always", "lost"], portrait_leak: false },
  part1: {
    alive: ["always", "alive"],
    lost: ["always", "lost"],
    narration_body_leak: false,
    compact_outcome_body_leak: false,
    all_hidden_outcome_body_leak: false,
    scene_block_condition_grammar: "flag-only",
  },
}, null, 2));
