import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const readChapter = (id) => JSON.parse(fs.readFileSync(path.join(root, "private", "content", "data", "chapters", `${id.toLowerCase()}.json`), "utf8"));

const contracts = [
  ["CH01", "EV_CH01_EXTRACTION_PREP", "ch01_extract_salvage", "flag:ch01_extraction_salvage_first", "CH02", "EV_CH02_ENTRY", "EV_CH02_ENTRY_readback_ch01_salvage"],
  ["CH01", "EV_CH01_EXTRACTION_PREP", "ch01_extract_immediate", "flag:ch01_extraction_immediate", "CH02", "EV_CH02_ENTRY", "EV_CH02_ENTRY_readback_ch01_immediate"],
  ["CH02", "EV_CH02_EXTRACTION_PREP", "ch02_extract_sort", "flag:ch02_extraction_sorted", "CH03", "EV_CH03_ENTRY", "EV_CH03_ENTRY_readback_ch02_sorted"],
  ["CH02", "EV_CH02_EXTRACTION_PREP", "ch02_extract_run", "flag:ch02_extraction_rushed", "CH03", "EV_CH03_ENTRY", "EV_CH03_ENTRY_readback_ch02_rushed"],
  ["CH03", "EV_CH03_EXTRACTION_PRESSURE", "ch03_extract_smoke", "flag:ch03_extraction_signal_masked", "CH04", "EV_CH04_ENTRY", "EV_CH04_ENTRY_readback_ch03_masked"],
  ["CH03", "EV_CH03_EXTRACTION_PRESSURE", "ch03_extract_push", "flag:ch03_extraction_body_forced", "CH04", "EV_CH04_ENTRY", "EV_CH04_ENTRY_readback_ch03_forced"],
  ["CH04", "EV_CH04_EXTRACTION_PREP", "ch04_extract_sort", "flag:ch04_medical_crates_first", "CH05", "EV_CH05_ENTRY", "EV_CH05_ENTRY_readback_ch04_medical"],
  ["CH04", "EV_CH04_EXTRACTION_PREP", "ch04_extract_run", "flag:ch04_survivors_first", "CH05", "EV_CH05_ENTRY", "EV_CH05_ENTRY_readback_ch04_survivors"]
];

function audit(chapters, appSource) {
  for (const [fromChapter, fromEvent, choiceId, flag, toChapter, toEvent, blockId] of contracts) {
    const source = chapters[fromChapter];
    const destination = chapters[toChapter];
    const choice = source.events.find((event) => event.event_id === fromEvent)?.choices?.find((row) => row.choice_id === choiceId);
    assert.ok(choice, `${choiceId}: source choice missing`);
    assert.equal(
      choice.effects.filter((effect) => effect.op === "set_flag" && effect.target === flag && effect.value === true).length,
      1,
      `${choiceId}: exact named flag setter required`
    );
    const block = destination.events.find((event) => event.event_id === toEvent)?.text?.scene_blocks?.find((row) => row.block_id === blockId);
    assert.ok(block, `${blockId}: readback block missing`);
    assert.deepEqual(block.conditions, [flag], `${blockId}: exact guarded flag required`);
    assert.equal(block.kind, "system");
    assert.ok(block.lines.length === 1 && block.lines[0].length >= 35, `${blockId}: substantive visible line required`);
  }
  assert.match(appSource, /evaluateCondition\(condition, runtime, \[\], `scene-block:/u);
  assert.match(appSource, /getNarrativeBlocks\(currentEvent, runtime\)/u);
  assert.match(appSource, /getPortraitRailItems\(currentEvent, runtime\)/u);
}

const chapters = Object.fromEntries(["CH01", "CH02", "CH03", "CH04", "CH05"].map((id) => [id, readChapter(id)]));
const appPath = path.join(root, "packages", "app-runtime", "src", "App.tsx");
const appSource = fs.readFileSync(appPath, "utf8");
audit(chapters, appSource);

const negativeMutations = [
  () => {
    const mutated = structuredClone(chapters);
    const choice = mutated.CH01.events.find((event) => event.event_id === "EV_CH01_EXTRACTION_PREP").choices[0];
    choice.effects = choice.effects.filter((effect) => effect.target !== "flag:ch01_extraction_salvage_first");
    audit(mutated, appSource);
  },
  () => {
    const mutated = structuredClone(chapters);
    const entry = mutated.CH05.events.find((event) => event.event_id === "EV_CH05_ENTRY");
    entry.text.scene_blocks.find((block) => block.block_id === "EV_CH05_ENTRY_readback_ch04_medical").conditions = [];
    audit(mutated, appSource);
  },
  () => audit(chapters, appSource.replace("evaluateCondition(condition, runtime, [],", "true || evaluateCondition(condition, runtime, [],")),
  () => audit(chapters, appSource.replace("getNarrativeBlocks(currentEvent, runtime)", "getNarrativeBlocks(currentEvent)")),
  () => audit(chapters, appSource.replace("getPortraitRailItems(currentEvent, runtime)", "getPortraitRailItems(currentEvent)"))
];

let detected = 0;
for (const mutation of negativeMutations) {
  try { mutation(); } catch { detected += 1; }
}
assert.equal(detected, negativeMutations.length);
console.log(`[apr029-p1-consequence-readback] PASS contracts=${contracts.length}/${contracts.length} negative=${detected}/${negativeMutations.length}`);
