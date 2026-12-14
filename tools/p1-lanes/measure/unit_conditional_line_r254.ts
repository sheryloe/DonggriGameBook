// r254: the CH02 entry amplifier line is shown only when the record holds the amplifier.
import assert from "node:assert/strict";
import fs from "node:fs";
import { applyConditionalSceneLines, CONDITIONAL_SCENE_LINES } from "../../../apps/part1/src/utils/deadlineEventPolicy";

const chapter = JSON.parse(fs.readFileSync("private/content/data/chapters/ch02.json", "utf8"));
const entry = chapter.events.find((event: any) => event.event_id === "EV_CH02_ENTRY");
const state = (inventory: any[]) => ({ stats: {}, flags: {}, inventory }) as any;
for (const key of Object.keys(CONDITIONAL_SCENE_LINES)) {
  const [, blockId, index] = key.split("::");
  const authored = entry.text.scene_blocks.find((block: any) => block.block_id === blockId).lines[Number(index)];
  assert.ok(authored.includes("증폭기"), "the guarded line is the amplifier line");
}
const without = applyConditionalSceneLines("EV_CH02_ENTRY", entry.text.scene_blocks, state([]));
assert.equal(without.replaced.length, 1);
assert.ok(without.blocks.every((block: any) => block.lines.every((line: string) => !line.includes("증폭기에서"))));
const held = applyConditionalSceneLines("EV_CH02_ENTRY", entry.text.scene_blocks, state([{ item_id: "itm_shortwave_amplifier", quantity: 1 }]));
assert.equal(held.replaced.length, 0);
assert.equal(held.blocks, entry.text.scene_blocks);
assert.equal(applyConditionalSceneLines("EV_CH01_BRIEFING", entry.text.scene_blocks, state([])).replaced.length, 0);
console.log("unit_conditional_line_r254 PASS");
