import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import {
  assertRuntimeAudioManifest,
  isRuntimeAudioBindingPlayable,
  resolveRuntimeAudioCues
} from "../packages/app-runtime/src/audio/runtimeAudioManifest.ts";

const root = process.cwd();
const manifest = JSON.parse(fs.readFileSync(
  path.join(root, "public", "runtime-content", "part2-4-audio-manifest.json"),
  "utf8"
));
const chapter = JSON.parse(fs.readFileSync(
  path.join(root, "private", "content", "data", "chapters", "ch20.json"),
  "utf8"
));

const expected = [
  {
    ending_sequence: 1,
    ending_id: "P4_END_ORDERED_SELECTION",
    state_value: "p4_end_ordered_selection",
    asset_id: "bgm_p4_result_order"
  },
  {
    ending_sequence: 2,
    ending_id: "P4_END_GATE_BROKEN",
    state_value: "p4_end_gate_broken",
    asset_id: "bgm_p4_result_solidarity"
  },
  {
    ending_sequence: 3,
    ending_id: "P4_END_WITNESSED_REDESIGN",
    state_value: "p4_end_witnessed_redesign",
    asset_id: "bgm_p4_result_witness"
  },
  {
    ending_sequence: 4,
    ending_id: "P4_END_ARCHIVE_OF_ABSENCE",
    state_value: "p4_end_archive_of_absence",
    asset_id: "bgm_p4_final_verdict"
  },
  {
    ending_sequence: 5,
    ending_id: "P4_END_LAST_RECEIVER",
    state_value: "p4_end_last_receiver",
    asset_id: "bgm_p4_route_witness"
  }
];

assertRuntimeAudioManifest(manifest);
assert.deepEqual(
  chapter.ending_matrix.map((ending) => ending.ending_id),
  expected.map((ending) => ending.ending_id),
  "CH20 ending ID order must remain unchanged"
);

const endingRows = manifest.bgm
  .filter((binding) => binding.ending_selection)
  .sort((left, right) => left.ending_selection.ending_sequence - right.ending_selection.ending_sequence);
assert.deepEqual(
  endingRows.map((binding) => ({
    ending_sequence: binding.ending_selection.ending_sequence,
    ending_id: binding.ending_selection.ending_id,
    state_value: binding.ending_selection.state_value,
    asset_id: binding.asset_id
  })),
  expected,
  "five ending keys must have ordered, data-driven BGM bindings"
);

const selectedAssetIds = expected.map((ending) => {
  const selected = resolveRuntimeAudioCues(
    manifest,
    "P4",
    "CH20",
    "END_CH20_RESOLVED",
    { state: { "p4.ending_audio_key": ending.state_value } }
  ).bgmBinding;
  assert.equal(selected?.asset_id, ending.asset_id, ending.ending_id + " must resolve deterministically");
  assert.equal(selected?.release_approved, false, ending.ending_id + " must remain release closed");
  assert.equal(
    isRuntimeAudioBindingPlayable("bgm", selected ?? null),
    false,
    ending.ending_id + " unapproved binding must be runtime unavailable"
  );
  if (selected?.generated === false) {
    assert.deepEqual(
      selected.technical_file,
      { state: "missing", bytes: 0, sha256: null },
      ending.ending_id + " missing candidate must remain honestly missing"
    );
  }
  return selected?.asset_id;
});
assert.equal(new Set(selectedAssetIds).size, 5, "five endings must select five distinct BGM assets");
assert.equal(manifest.release_go_allowed, false, "runtime manifest must remain release closed");

const unknown = resolveRuntimeAudioCues(
  manifest,
  "P4",
  "CH20",
  "EV_CH20_VERDICT",
  { state: { "p4.ending_audio_key": "p4_end_unknown" } }
).bgmBinding;
assert.equal(unknown?.asset_id, "bgm_p4_final_verdict", "unknown ending key must use the exact-event fallback");

const missingContract = structuredClone(manifest);
for (const binding of missingContract.bgm) delete binding.ending_selection;
assert.throws(
  () => assertRuntimeAudioManifest(missingContract),
  /CH20 ending BGM contract missing/u,
  "v3 manifest without the ending contract must fail closed"
);
assert.equal(
  resolveRuntimeAudioCues(
    missingContract,
    "P4",
    "CH20",
    "END_CH20_RESOLVED",
    { state: { "p4.ending_audio_key": expected[0].state_value } }
  ).bgmBinding?.asset_id,
  "bgm_p4_gate_core",
  "resolver without selection metadata must retain the chapter fallback"
);

const missingRuntimePath = structuredClone(manifest);
delete missingRuntimePath.bgm.find((binding) => binding.asset_id === expected[0].asset_id).runtime_path;
assert.throws(
  () => assertRuntimeAudioManifest(missingRuntimePath),
  /binding contract mismatch/u,
  "selected BGM without a runtime path must fail closed before playback"
);

const collision = structuredClone(manifest);
const collisionRows = collision.bgm
  .filter((binding) => binding.ending_selection)
  .sort((left, right) => left.ending_selection.ending_sequence - right.ending_selection.ending_sequence);
collisionRows[1].ending_selection.state_value = collisionRows[0].ending_selection.state_value;
assert.throws(
  () => assertRuntimeAudioManifest(collision),
  /ending BGM selection mismatch/u,
  "duplicate ending state keys must fail closed"
);

const swappedEndingIds = structuredClone(manifest);
const swappedRows = swappedEndingIds.bgm
  .filter((binding) => binding.ending_selection)
  .sort((left, right) => left.ending_selection.ending_sequence - right.ending_selection.ending_sequence);
[
  swappedRows[0].ending_selection.ending_id,
  swappedRows[1].ending_selection.ending_id
] = [
  swappedRows[1].ending_selection.ending_id,
  swappedRows[0].ending_selection.ending_id
];
assert.throws(
  () => assertRuntimeAudioManifest(swappedEndingIds),
  /ending BGM selection mismatch/u,
  "canonical ending ID and sequence pairs must not be swappable"
);

console.log("[ch20-ending-audio] PASS endings=5 distinct=5 unknown=fallback release=false runtime=unavailable");
