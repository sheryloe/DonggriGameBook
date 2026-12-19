import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const readJson = (relative) => JSON.parse(readFileSync(path.join(ROOT, relative), "utf8"));
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const index = readJson("packages/app-runtime/src/assets/part1ImmutableMediaIndex.json");
const voice = readJson("apps/part1/src/content/approvedVoiceManifest.json");
const bgmSource = readFileSync(path.join(ROOT, "apps/part1/src/utils/bgm.ts"), "utf8");
const sfxSource = readFileSync(path.join(ROOT, "apps/part1/src/utils/atmosphere.ts"), "utf8") + readFileSync(path.join(ROOT, "apps/part1/src/utils/audio.ts"), "utf8");
const cinematicSource = readFileSync(path.join(ROOT, "apps/part1/src/content/prologueSequence.ts"), "utf8") + readFileSync(path.join(ROOT, "apps/part1/src/screens/PrologueScreen.tsx"), "utf8");
const paths = new Set(index.rows.map((row) => row.runtime_path));
const videos = index.rows.filter((row) => /\.(?:mp4|webm|mov|mkv|gif)$/iu.test(row.runtime_path));
const tts = index.rows.filter((row) => row.runtime_path.includes("/audio/tts/"));
const bgm = index.rows.filter((row) => row.runtime_path.includes("/audio/bgm/"));
const sfx = index.rows.filter((row) => row.runtime_path.includes("/audio/sfx/"));
const art = index.rows.filter((row) => row.mime.startsWith("image/"));
assert.equal(index.status, "provisional-local-not-uploaded");
assert.equal(index.files, index.rows.length);
assert.equal(videos.length, 0);
// 2026-09-17 USER-20260917-P1-APPROVE-ALL-001 lane 11: 2 event cues + 166 per-line mp3s (167 line cues; 69-B line cue aliases its event mp3).
// 2026-10-03 voice v2: the count follows the approved manifest (every distinct cue file is deployed, nothing else under tts/),
// so promoting narration/system cues does not need a new literal here; the per-cue byte/sha checks below still pin each file.
assert.equal(tts.length, new Set(voice.cues.map((cue) => cue.runtimePath)).size);
assert.ok(tts.every((row) => voice.cues.some((cue) => cue.runtimePath === row.runtime_path)), "unapproved_tts_in_index");
assert.equal(bgm.length, 13);
assert.equal(sfx.length, 6);
assert.equal(art.length, index.files - tts.length - bgm.length - sfx.length - 1);
assert.ok(voice.cues.length >= 169, `approved_voice_cues_shrank:${voice.cues.length}`);
for (const cue of voice.cues) {
  assert.equal(cue.runtimeApproved, true);
  assert.equal(cue.approval.referenceCommercialRuntimeRightsConfirmed, true);
  const entry = index.rows.find((row) => row.runtime_path === cue.runtimePath);
  assert.ok(entry, `approved_voice_not_deployable:${cue.runtimePath}`);
  assert.equal(entry.bytes, cue.bytes);
  assert.equal(entry.sha256, cue.sha256);
}
for (const row of bgm) assert.ok(bgmSource.includes(row.runtime_path), `bgm_not_consumed:${row.runtime_path}`);
for (const row of sfx) assert.ok(sfxSource.includes(row.runtime_path), `sfx_not_consumed:${row.runtime_path}`);
assert.doesNotMatch(cinematicSource, /<video\b|\.(?:mp4|webm|mov|mkv|gif)(?:[?"'])/iu);
for (const row of index.rows) assert.equal(row.object_key, `${index.object_prefix}${row.runtime_path}`);
console.log(JSON.stringify({
  schema: "donggrol.p1_web_media_deploy_closure.v1",
  pass: true,
  status: index.status,
  files: index.files,
  bytes: index.bytes,
  closure_sha256: index.closure_sha256,
  categories: { approved_tts: tts.length, bgm: bgm.length, sfx: sfx.length, other_audio: 1, painterly_art_objects: art.length, video: videos.length },
  approved_voice_manifest_sha256: sha256(readFileSync(path.join(ROOT, "apps/part1/src/content/approvedVoiceManifest.json"))),
  original_deletes: 0,
  upload_claimed: false,
}, null, 2));
