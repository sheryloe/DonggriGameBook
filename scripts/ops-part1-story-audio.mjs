import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";

const ROOT = process.cwd();
const SOURCE = path.join(ROOT, "public", "audio", "story1.mp3");
const BACKUP_PARENT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-13\\p1-quality-hardening";
const CANDIDATE_PARENT = path.join(ROOT, "public", "generated", "candidates", "p1-quality-hardening");

function parseArgs(argv) {
  const options = { mode: "plan", attemptId: null, candidateAttempt: null };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--plan") options.mode = "plan";
    else if (arg === "--audit") options.mode = "audit";
    else if (arg === "--apply") options.mode = "apply";
    else if (arg === "--promote") options.mode = "promote";
    else if (arg === "--confirm-part1-story-audio") options.applyConfirmed = true;
    else if (arg === "--confirm-part1-story-audio-promote") options.promoteConfirmed = true;
    else if (arg === "--attempt-id") options.attemptId = argv[++index];
    else if (arg === "--candidate-attempt") options.candidateAttempt = argv[++index];
    else throw new Error(`unknown_argument:${arg}`);
  }
  for (const value of [options.attemptId, options.candidateAttempt].filter(Boolean)) {
    if (!/^[A-Za-z0-9_-]{1,80}$/u.test(value)) throw new Error("invalid_attempt_id");
  }
  if (options.mode === "apply" && !options.applyConfirmed) throw new Error("apply_requires:--confirm-part1-story-audio");
  if (options.mode === "promote" && (!options.promoteConfirmed || !options.candidateAttempt)) {
    throw new Error("promote_requires:--confirm-part1-story-audio-promote_and_--candidate-attempt");
  }
  return options;
}

function assertChild(parent, target) {
  const relative = path.relative(path.resolve(parent), path.resolve(target));
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) throw new Error(`path_boundary:${target}`);
}

function run(executable, args) {
  return new Promise((resolve) => {
    const child = spawn(executable, args, { cwd: ROOT, windowsHide: true });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("error", (error) => resolve({ code: -1, stdout, stderr: `${stderr}${error.message}` }));
    child.on("close", (code) => resolve({ code: code ?? -1, stdout, stderr }));
  });
}

const sha256 = async (file) => createHash("sha256").update(await readFile(file)).digest("hex");

function duration(text) {
  const match = text.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/u);
  return match ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) : null;
}

async function inspect(ffmpeg, file) {
  const result = await run(ffmpeg, ["-hide_banner", "-nostdin", "-i", file, "-f", "null", "NUL"]);
  const stream = result.stderr.split(/\r?\n/u).find((line) => line.includes("Audio: mp3")) ?? "";
  const sampleRate = Number(stream.match(/(\d+) Hz/u)?.[1] ?? 0);
  const bitrate = Number(stream.match(/(\d+) kb\/s/u)?.[1] ?? 0);
  const channels = /stereo/u.test(stream) ? 2 : /mono/u.test(stream) ? 1 : 0;
  return {
    path: path.relative(ROOT, file).replace(/\\/gu, "/"),
    bytes: (await stat(file)).size,
    sha256: await sha256(file),
    duration_seconds: duration(result.stderr),
    sample_rate_hz: sampleRate,
    channels,
    bitrate_kbps: bitrate,
    decode_ok: result.code === 0 && Boolean(duration(result.stderr))
  };
}

function assertBgm(row, sourceDuration = null) {
  if (!row.decode_ok) throw new Error("story_audio_decode_failed");
  if (row.channels !== 2 || row.sample_rate_hz !== 44100) throw new Error(`story_audio_format:${row.channels}:${row.sample_rate_hz}`);
  if (row.bitrate_kbps < 90 || row.bitrate_kbps > 100) throw new Error(`story_audio_bitrate:${row.bitrate_kbps}`);
  if (sourceDuration !== null && Math.abs(row.duration_seconds - sourceDuration) > 0.25) throw new Error("story_audio_duration_drift");
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const ffmpeg = (await import("ffmpeg-static")).default;
  const current = await inspect(ffmpeg, SOURCE);
  if (options.mode === "plan") return console.log(JSON.stringify({ schema: "donggrol.p1_story_audio.v1", mode: "plan", target: { channels: 2, sample_rate_hz: 44100, bitrate_kbps: 96, joint_stereo: true }, current }, null, 2));
  if (options.mode === "audit") {
    assertBgm(current);
    return console.log(JSON.stringify({ schema: "donggrol.p1_story_audio.v1", mode: "audit", status: "pass", current }, null, 2));
  }

  if (options.mode === "apply") {
    const attemptId = options.attemptId ?? `${new Date().toISOString().replace(/[-:.]/gu, "")}-story-audio`;
    const backupRoot = path.join(BACKUP_PARENT, attemptId);
    const candidateRoot = path.join(CANDIDATE_PARENT, attemptId);
    const candidate = path.join(candidateRoot, "audio", "story1.mp3");
    assertChild(BACKUP_PARENT, backupRoot);
    assertChild(CANDIDATE_PARENT, candidateRoot);
    await mkdir(BACKUP_PARENT, { recursive: true });
    await mkdir(backupRoot, { recursive: false });
    await mkdir(path.dirname(candidate), { recursive: true });
    await copyFile(SOURCE, path.join(backupRoot, "story1.mp3"));
    const encoded = await run(ffmpeg, ["-hide_banner", "-nostdin", "-y", "-i", SOURCE, "-vn", "-ac", "2", "-ar", "44100", "-codec:a", "libmp3lame", "-joint_stereo", "1", "-b:a", "96k", candidate]);
    if (encoded.code !== 0) throw new Error(`ffmpeg_failed:${encoded.stderr.slice(-800)}`);
    const candidateRow = await inspect(ffmpeg, candidate);
    assertBgm(candidateRow, current.duration_seconds);
    const manifest = { schema: "donggrol.p1_story_audio_candidate.v1", attempt_id: attemptId, source: current, candidate: candidateRow };
    await writeFile(path.join(backupRoot, "backup-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    await writeFile(path.join(candidateRoot, "candidate-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    return console.log(JSON.stringify({ ...manifest, mode: "apply", backup_root: backupRoot, candidate_root: candidateRoot }, null, 2));
  }

  const candidateRoot = path.join(CANDIDATE_PARENT, options.candidateAttempt);
  const candidate = path.join(candidateRoot, "audio", "story1.mp3");
  const manifest = JSON.parse(await readFile(path.join(candidateRoot, "candidate-manifest.json"), "utf8"));
  const candidateRow = await inspect(ffmpeg, candidate);
  assertBgm(candidateRow, current.duration_seconds);
  if (candidateRow.sha256 !== manifest.candidate.sha256) throw new Error("candidate_hash_drift");
  const attemptId = options.attemptId ?? `${new Date().toISOString().replace(/[-:.]/gu, "")}-story-promote`;
  const backupRoot = path.join(BACKUP_PARENT, attemptId);
  assertChild(BACKUP_PARENT, backupRoot);
  await mkdir(BACKUP_PARENT, { recursive: true });
  await mkdir(backupRoot, { recursive: false });
  await copyFile(SOURCE, path.join(backupRoot, "story1.mp3"));
  await writeFile(path.join(backupRoot, "backup-manifest.json"), `${JSON.stringify({ schema: "donggrol.p1_story_audio_promote_backup.v1", attempt_id: attemptId, runtime_before: current, candidate: candidateRow }, null, 2)}\n`, "utf8");
  await copyFile(candidate, SOURCE);
  const promoted = await inspect(ffmpeg, SOURCE);
  if (promoted.sha256 !== candidateRow.sha256) throw new Error("promoted_hash_mismatch");
  return console.log(JSON.stringify({ schema: "donggrol.p1_story_audio_promote.v1", mode: "promote", status: "pass", attempt_id: attemptId, backup_root: backupRoot, candidate_attempt: options.candidateAttempt, promoted }, null, 2));
}

main().catch((error) => {
  console.error(JSON.stringify({ schema: "donggrol.p1_story_audio_error.v1", status: "failed", error: error.message }, null, 2));
  process.exitCode = 1;
});
