#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-14\\p1-approved-voice-profile";
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-approved-voice-profile");
if (APPLY !== CONFIRMED) throw new Error("apply_requires_exact_confirmation");

const TARGETS = ["scripts/ops-part1-media.mjs", "package.json"];
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const attemptId = () => `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;

function replaceOnceOrApplied(source, before, after, label) {
  if (source.includes(after)) return source;
  const count = source.split(before).length - 1;
  if (count !== 1) throw new Error(`authority_drift:${label}:${count}`);
  return source.replace(before, after);
}

function transformMedia(source) {
  let next = replaceOnceOrApplied(
    source,
    'const ACTIVE_TTS = path.join(AUDIO_ROOT, "tts", "P1", "CH01", "FIRST_SCREEN_CH01.mp3");',
    `const ACTIVE_TTS = path.join(AUDIO_ROOT, "tts", "P1", "CH01", "FIRST_SCREEN_CH01.mp3");
const APPROVED_RUNTIME_TTS = Object.freeze({
  voice_id: "p1_ch01_prologue_yoon_haein_cosyvoice3_medium_v003",
  bytes: 100652,
  sha256: "40a747ba4c3dd7d57e0f6d62b63258c1344bcf12cd2b114e33dc16cfba0ece81",
  channels: 1,
  sample_rate_hz: 24000,
  bitrate_kbps: 128,
  transcript_verified_by: "user-human-listening",
  reencode_requires_new_human_approval: true
});`,
    "approved-runtime-tts-constant",
  );
  const helperMarker = `async function applyMedia(attemptId, inventoryResult) {`;
  next = replaceOnceOrApplied(
    next,
    helperMarker,
    `async function preserveApprovedRuntimeVoice(source, destination) {
  assertInside(CANDIDATE_PARENT, destination);
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.copyFile(source, destination);
  const bytes = (await fs.stat(destination)).size;
  const digest = await sha256(destination);
  if (bytes !== APPROVED_RUNTIME_TTS.bytes || digest !== APPROVED_RUNTIME_TTS.sha256) {
    throw new Error("approved_runtime_tts_copy_mismatch");
  }
  return { source: repoRelative(source), output: repoRelative(destination), bytes, sha256: digest, profile: "approved-exact-runtime-exception" };
}

${helperMarker}`,
    "approved-runtime-tts-copy-helper",
  );
  next = replaceOnceOrApplied(
    next,
    `  const audio = [];
  audio.push(await transcodeAudio(ffmpeg, ACTIVE_TTS, path.join(candidateRoot, "audio", "tts", "P1", "CH01", "FIRST_SCREEN_CH01.mp3"), ["-vn", "-ac", "1", "-ar", "24000", "-codec:a", "libmp3lame", "-b:a", "48k"]));`,
    `  const audio = [];
  const activeTtsBytes = (await fs.stat(ACTIVE_TTS)).size;
  const activeTtsSha256 = await sha256(ACTIVE_TTS);
  const activeTtsDestination = path.join(candidateRoot, "audio", "tts", "P1", "CH01", "FIRST_SCREEN_CH01.mp3");
  if (activeTtsBytes === APPROVED_RUNTIME_TTS.bytes && activeTtsSha256 === APPROVED_RUNTIME_TTS.sha256) {
    audio.push(await preserveApprovedRuntimeVoice(ACTIVE_TTS, activeTtsDestination));
  } else {
    audio.push(await transcodeAudio(ffmpeg, ACTIVE_TTS, activeTtsDestination, ["-vn", "-ac", "1", "-ar", "24000", "-codec:a", "libmp3lame", "-b:a", "48k"]));
  }`,
    "approved-runtime-tts-branch",
  );
  next = replaceOnceOrApplied(
    next,
    `      voice: { codec: "mp3", channels: 1, sample_rate_hz: 24000, bitrate_kbps: 48 },`,
    `      voice: { codec: "mp3", channels: 1, sample_rate_hz: 24000, bitrate_kbps: 48, scope: "general-unapproved-candidates" },
      approved_runtime_voice_exception: APPROVED_RUNTIME_TTS,`,
    "approved-runtime-tts-profile",
  );
  return next;
}

function transformPackage(source) {
  const parsed = JSON.parse(source);
  parsed.scripts["ops:part1:approved-voice-profile"] = "scripts\\ops-part1-approved-voice-profile.bat";
  return `${JSON.stringify(parsed, null, 2)}\n`;
}

const transforms = new Map([
  ["scripts/ops-part1-media.mjs", transformMedia],
  ["package.json", transformPackage],
]);
const rows = [];
for (const relative of TARGETS) {
  const absolute = path.join(ROOT, relative);
  const before = await readFile(absolute);
  const after = Buffer.from(transforms.get(relative)(before.toString("utf8")), "utf8");
  rows.push({ relative, absolute, before, after, beforeSha256: sha256(before), afterSha256: sha256(after), changed: !before.equals(after) });
}

const report = {
  schema: "donggrol.p1_approved_voice_profile_contract.v1",
  mode: APPLY ? "apply" : "plan",
  pass: true,
  targetCount: rows.length,
  changedCount: rows.filter((row) => row.changed).length,
  backupDir: null,
  files: rows.map((row) => ({ relative: row.relative, beforeBytes: row.before.length, beforeSha256: row.beforeSha256, afterBytes: row.after.length, afterSha256: row.afterSha256, changed: row.changed })),
};

if (APPLY) {
  const backupDir = path.join(BACKUP_ROOT, attemptId());
  await mkdir(path.join(backupDir, "files"), { recursive: true });
  for (const row of rows) {
    const backup = path.join(backupDir, "files", ...row.relative.split("/"));
    await mkdir(path.dirname(backup), { recursive: true });
    await copyFile(row.absolute, backup);
    if (sha256(await readFile(backup)) !== row.beforeSha256) throw new Error(`backup_hash_failed:${row.relative}`);
  }
  const manifest = { schema: "donggrol.p1_approved_voice_profile_backup.v1", createdAt: new Date().toISOString(), files: rows.map((row) => ({ relative: row.relative, bytes: row.before.length, sha256: row.beforeSha256 })) };
  await writeFile(path.join(backupDir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  for (const row of rows.filter((entry) => entry.changed)) {
    await writeFile(row.absolute, row.after);
    if (sha256(await readFile(row.absolute)) !== row.afterSha256) throw new Error(`postwrite_hash_failed:${row.relative}`);
  }
  report.backupDir = backupDir;
  report.manifestSha256 = sha256(await readFile(path.join(backupDir, "manifest.json")));
}

console.log(JSON.stringify(report, null, 2));
