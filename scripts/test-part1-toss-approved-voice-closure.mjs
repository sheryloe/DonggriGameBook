import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { collectP1RuntimeAssetPaths, validateApprovedP1VoiceAuthority } from "../apps/toss/toss-build-contract.mjs";

const root = process.cwd();
const authority = JSON.parse(await readFile(path.join(root, "apps/part1/src/content/approvedVoiceManifest.json"), "utf8"));
const index = JSON.parse(await readFile(path.join(root, "packages/app-runtime/src/assets/part1ImmutableMediaIndex.json"), "utf8"));

// Live authority: empty-by-default until a cue passes human listening approval.
const rows = validateApprovedP1VoiceAuthority(authority, index);
const paths = await collectP1RuntimeAssetPaths(root);
const bundledVoicePaths = paths.filter((value) => value.startsWith("generated/audio/tts/P1/"));
assert.equal(rows.length, authority.cues.length);
// 2026-09-17 lane 11: 169 cues — the bundle list is path-sorted while the manifest keeps promotion order, so compare as exact sets.
assert.deepEqual([...bundledVoicePaths].sort(), rows.map((cue) => cue.runtimePath.slice(1)).sort());

// Every bound cue must resolve to the exact approved file on disk.
for (const cue of rows) {
  const source = path.join(root, "public", ...cue.runtimePath.slice(1).split("/"));
  assert.equal((await stat(source)).size, cue.bytes);
  assert.equal(createHash("sha256").update(await readFile(source)).digest("hex"), cue.sha256);
}

// The negative contract still has to hold for any future promotion, so exercise it against a
// synthetic cue built from a real immutable-index row rather than against the live manifest.
const sampleRow = index.rows.find((row) => /^\/generated\/audio\/tts\/P1\/CH0[1-5]\/.+\.mp3$/u.test(String(row.runtime_path ?? "")) && row.mime === "audio/mpeg");
assert.ok(sampleRow, "immutable index has no P1 mp3 row to build the negative contract from");
const sampleAuthority = {
  schema: "donggrol.part1.approved_voice_manifest.v1",
  cues: [{
    voiceId: "contract_probe",
    prologueBeatId: "city",
    speakerId: "npc_yoon_haein",
    function: "prologue",
    transcript: "계약 검증용 합성 cue",
    sourceTextSha256: "a".repeat(64),
    runtimePath: sampleRow.runtime_path,
    bytes: sampleRow.bytes,
    sha256: sampleRow.sha256,
    durationSeconds: 1,
    runtimeApproved: true,
    approval: {
      candidateId: "contract-probe",
      transcriptVerifiedBy: "user-human-listening",
      automaticAsrExact: false,
      referenceCommercialRuntimeRightsConfirmed: true,
    },
  }],
};
assert.equal(validateApprovedP1VoiceAuthority(sampleAuthority, index).length, 1);

const clone = () => structuredClone(sampleAuthority);
for (const mutate of [
  (value) => value.cues.push(structuredClone(value.cues[0])),
  (value) => { value.cues[0].runtimeApproved = false; },
  (value) => { value.cues[0].approval.referenceCommercialRuntimeRightsConfirmed = false; },
  (value) => { value.cues[0].sha256 = "0".repeat(64); },
  (value) => { value.cues[0].runtimePath = "/generated/audio/tts/P1/CH01/UNAPPROVED.mp3"; },
  (value) => { value.schema = "donggrol.part1.approved_voice_manifest.v0"; },
  (value) => { value.cues = null; },
]) {
  const fixture = clone();
  mutate(fixture);
  assert.throws(() => validateApprovedP1VoiceAuthority(fixture, index));
}
const badMime = structuredClone(index);
badMime.rows.find((row) => row.runtime_path === sampleRow.runtime_path).mime = "audio/wav";
assert.throws(() => validateApprovedP1VoiceAuthority(sampleAuthority, badMime));

console.log(JSON.stringify({
  pass: true,
  approved_voice_cues: rows.length,
  state: rows.length === 0 ? "empty-by-default-no-runtime-voice" : "cues-bound",
  bundled_voice_paths: bundledVoicePaths,
  negative_fixtures: 8,
}, null, 2));
