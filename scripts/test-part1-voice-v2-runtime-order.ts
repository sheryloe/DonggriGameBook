// 2026-10-03 voice v2 runtime: keep scene ordering and the narration-only setting filter executable without audio files.
import assert from "node:assert/strict";
import { orderLineCuesByScene, type ApprovedVoiceCue } from "../apps/part1/src/content/approvedVoiceManifest";

const cue = (functionName: ApprovedVoiceCue["function"], blockId: string, lineIndex: number) => ({
  function: functionName,
  blockId,
  lineIndex,
});

const shuffled = [
  cue("system_line", "block-c", 0),
  cue("dialogue_line", "block-b", 1),
  cue("narration_line", "block-a", 0),
  cue("dialogue_line", "block-b", 0),
];
const visibleBlocks = ["block-a", "block-b", "block-c"];

assert.deepEqual(
  orderLineCuesByScene(shuffled, visibleBlocks).map((entry) => `${entry.blockId}:${entry.lineIndex}`),
  ["block-a:0", "block-b:0", "block-b:1", "block-c:0"],
);
assert.deepEqual(
  orderLineCuesByScene(shuffled, visibleBlocks, { narrationVoice: false }).map((entry) => entry.function),
  ["dialogue_line", "dialogue_line"],
);

console.log("PASS part1 voice v2 runtime order (2 assertions)");
