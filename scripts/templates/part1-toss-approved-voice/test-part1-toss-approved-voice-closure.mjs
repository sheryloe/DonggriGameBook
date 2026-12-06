import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { collectP1RuntimeAssetPaths, validateApprovedP1VoiceAuthority } from "../apps/toss/toss-build-contract.mjs";

const root = process.cwd();
const authority = JSON.parse(await readFile(path.join(root, "apps/part1/src/content/approvedVoiceManifest.json"), "utf8"));
const index = JSON.parse(await readFile(path.join(root, "packages/app-runtime/src/assets/part1ImmutableMediaIndex.json"), "utf8"));
const rows = validateApprovedP1VoiceAuthority(authority, index);
assert.equal(rows.length, 1);
const cue = rows[0];
const source = path.join(root, "public", ...cue.runtimePath.slice(1).split("/"));
assert.equal((await stat(source)).size, cue.bytes);
assert.equal(createHash("sha256").update(await readFile(source)).digest("hex"), cue.sha256);
const paths = await collectP1RuntimeAssetPaths(root);
assert.deepEqual(paths.filter((value) => value.startsWith("generated/audio/tts/P1/")), [cue.runtimePath.slice(1)]);

const clone = () => structuredClone(authority);
for (const mutate of [
  (value) => value.cues.push(structuredClone(value.cues[0])),
  (value) => { value.cues[0].runtimeApproved = false; },
  (value) => { value.cues[0].approval.referenceCommercialRuntimeRightsConfirmed = false; },
  (value) => { value.cues[0].sha256 = "0".repeat(64); },
  (value) => { value.cues[0].runtimePath = "/generated/audio/tts/P1/CH01/UNAPPROVED.mp3"; },
]) {
  const fixture = clone();
  mutate(fixture);
  assert.throws(() => validateApprovedP1VoiceAuthority(fixture, index));
}
const badMime = structuredClone(index);
badMime.rows.find((row) => row.runtime_path === cue.runtimePath).mime = "audio/wav";
assert.throws(() => validateApprovedP1VoiceAuthority(authority, badMime));
console.log(JSON.stringify({ pass: true, approved_voice_cues: 1, runtime_path: cue.runtimePath, bytes: cue.bytes, sha256: cue.sha256, negative_fixtures: 6 }, null, 2));
