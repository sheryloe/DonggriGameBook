import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";

const ROOT = path.resolve(process.cwd());
const GENERATED_ROOT = path.join(ROOT, "public", "generated");
const IMAGE_ROOT = path.join(GENERATED_ROOT, "images");
const AUDIO_ROOT = path.join(GENERATED_ROOT, "audio");
const STORY_AUDIO = path.join(ROOT, "public", "audio", "story1.mp3");
const RECOVERY_PARENT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-12\\p1-four-layer-refactor";
const CANDIDATE_PARENT = path.join(GENERATED_ROOT, "candidates", "p1-four-layer-refactor");

const PNG_TO_JPEG = [
  "boss_p1_ch01_editing_room_infected.png",
  "p1_ch01_abandoned_broadcast_lobby.png",
  "p1_ch01_flooded_archive_room.png",
  "p1_ch01_rooftop_transmitter.png",
  "p1_ch01_yellow_radio_record_warning.png",
  "p1_survival_failure_human.png",
  "p1_survival_failure_infected.png"
];

const WEBP_FILES = [
  "bg_ch01_yeouido_ash_primary.webp",
  "bg_ch01_yeouido_ash_secondary.webp",
  "bg_ch02_flooded_market_primary.webp",
  "bg_ch02_flooded_market_secondary.webp",
  "bg_ch03_jamsil_vertical_primary.webp",
  "bg_ch03_jamsil_vertical_secondary.webp",
  "bg_ch04_munjeong_logistics_primary.webp",
  "bg_ch04_munjeong_logistics_secondary.webp",
  "bg_ch05_pangyo_server_primary.webp",
  "bg_ch05_pangyo_server_secondary.webp",
  "portrait_npc_ahn_bogyeong_ch03_anchor.webp",
  "portrait_npc_han_somyeong_ch04_anchor.webp",
  "portrait_npc_jung_noah_ch01_support.webp",
  "portrait_npc_jung_noah_ch02_anchor.webp",
  "portrait_npc_kim_ara_ch05_anchor.webp",
  "portrait_npc_ryu_seon_ch03_support.webp",
  "portrait_npc_seo_jinseo_ch02_support.webp",
  "portrait_npc_yoon_haein_ch01_anchor.webp",
  "portrait_npc_yoon_haein_ch04_support.webp",
  "portrait_npc_yoon_haein_ch05_support.webp",
  "poster_ch01_yeouido_ash.webp",
  "poster_ch02_flooded_market.webp",
  "poster_ch03_jamsil_vertical.webp",
  "poster_ch04_munjeong_logistics.webp",
  "poster_ch05_pangyo_server.webp",
  "teaser_ch01_entry.webp",
  "teaser_ch01_preclimax.webp",
  "teaser_ch01_pressure.webp",
  "teaser_ch02_entry.webp",
  "teaser_ch02_preclimax.webp",
  "teaser_ch02_pressure.webp",
  "teaser_ch03_entry.webp",
  "teaser_ch03_preclimax.webp",
  "teaser_ch03_pressure.webp",
  "teaser_ch04_entry.webp",
  "teaser_ch04_preclimax.webp",
  "teaser_ch04_pressure.webp",
  "teaser_ch05_entry.webp",
  "teaser_ch05_preclimax.webp",
  "teaser_ch05_pressure.webp",
  "threat_editing_aberration.webp",
  "threat_gate_mauler.webp",
  "threat_mirror_core_lines.webp",
  "threat_picker_prime.webp",
  "threat_sluice_sac_cheongeum.webp",
  "threat_vista_amalgam_glassgarden.webp"
];

const ACTIVE_BGM = Array.from({ length: 8 }, (_, index) => {
  const names = [
    "BENEATH_THE_CONCRETE",
    "TERMINAL_ROOM",
    "UNDER_OBSERVATION",
    "HYDRAULIC_STALKING",
    "QUIET_AT_THIRTY_STORIES",
    "BENEATH_THE_SURFACE",
    "ONE_QUIET_ROOM",
    "THE_MIDNIGHT_BROADCAST"
  ];
  return path.join(AUDIO_ROOT, "bgm", "P1", "system", `P1_BGM_${String(index + 1).padStart(2, "0")}_${names[index]}.mp3`);
});
const UNUSED_BGM = path.join(AUDIO_ROOT, "bgm", "P1", "CH01", "P1_CH01_ABANDONED_BROADCAST_BGM.mp3");
const SFX_FILES = [
  "P1_CH01_ARCHIVE_CONFIRM_BEEP.wav",
  "P1_CH01_CHOICE_SIGNAL_CUT.wav",
  "P1_CH01_CORRUPTED_SIGNAL_BURST.wav",
  "P1_CH01_LOW_EMERGENCY_HUM_LOOP.wav",
  "P1_CH01_RADIO_STATIC_CHIRP.wav",
  "P1_CH01_TEXT_TICK.wav"
].map((name) => path.join(AUDIO_ROOT, "sfx", "P1", "CH01", name));
const ACTIVE_TTS = path.join(AUDIO_ROOT, "tts", "P1", "CH01", "FIRST_SCREEN_CH01.mp3");
const APPROVED_RUNTIME_TTS = Object.freeze({
  voice_id: "p1_ch01_prologue_yoon_haein_cosyvoice3_medium_v003",
  bytes: 100652,
  sha256: "40a747ba4c3dd7d57e0f6d62b63258c1344bcf12cd2b114e33dc16cfba0ece81",
  channels: 1,
  sample_rate_hz: 24000,
  bitrate_kbps: 128,
  transcript_verified_by: "user-human-listening",
  reencode_requires_new_human_approval: true
});

function parseArgs(argv) {
  const parsed = { mode: "plan", confirm: false, attemptId: null, selfTest: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--plan") parsed.mode = "plan";
    else if (arg === "--apply") parsed.mode = "apply";
    else if (arg === "--confirm-part1-media") parsed.confirm = true;
    else if (arg === "--self-test") parsed.selfTest = true;
    else if (arg === "--attempt-id") parsed.attemptId = argv[++index];
    else if (arg.startsWith("--attempt-id=")) parsed.attemptId = arg.slice("--attempt-id=".length);
    else throw new Error(`unknown_argument:${arg}`);
  }
  if (parsed.mode === "apply" && !parsed.confirm) throw new Error("apply_requires:--confirm-part1-media");
  if (parsed.attemptId && !/^[A-Za-z0-9_-]{1,64}$/u.test(parsed.attemptId)) throw new Error("invalid_attempt_id");
  return parsed;
}

function kstAttemptId() {
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).formatToParts(new Date());
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${value.year}${value.month}${value.day}T${value.hour}${value.minute}${value.second}+0900-media`;
}

function assertInside(parent, target) {
  const relative = path.relative(path.resolve(parent), path.resolve(target));
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) throw new Error(`path_boundary:${target}`);
}

async function exists(file) {
  try {
    await fs.access(file);
    return true;
  } catch {
    return false;
  }
}

async function sha256(file) {
  return createHash("sha256").update(await fs.readFile(file)).digest("hex");
}

function repoRelative(file) {
  const relative = path.relative(ROOT, file);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) throw new Error(`source_outside_repo:${file}`);
  return relative.replace(/\\/gu, "/");
}

async function listTts() {
  const results = [];
  for (const chapter of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
    const dir = path.join(AUDIO_ROOT, "tts", "P1", chapter);
    const entries = await fs.readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isFile() && entry.name.toLowerCase().endsWith(".mp3")) results.push(path.join(dir, entry.name));
    }
  }
  return results.sort();
}

async function expectedEventIds() {
  const ids = new Set();
  for (const chapter of ["ch01", "ch02", "ch03", "ch04", "ch05"]) {
    const data = JSON.parse(await fs.readFile(path.join(ROOT, "private", "content", "data", "chapters", `${chapter}.json`), "utf8"));
    for (const event of data.events ?? []) ids.add(event.event_id);
  }
  return ids;
}

async function inventory() {
  const tts = await listTts();
  const sources = [
    ...PNG_TO_JPEG.map((name) => path.join(IMAGE_ROOT, name)),
    ...WEBP_FILES.map((name) => path.join(IMAGE_ROOT, name)),
    ...tts,
    ...ACTIVE_BGM,
    UNUSED_BGM,
    ...SFX_FILES,
    STORY_AUDIO
  ];
  const records = [];
  for (const file of sources) {
    if (!(await exists(file))) {
      records.push({ path: repoRelative(file), exists: false });
      continue;
    }
    const stat = await fs.stat(file);
    records.push({ path: repoRelative(file), exists: true, bytes: stat.size });
  }
  return { tts, sources, records };
}

async function copyRecoverySource(file, backupRoot) {
  const relative = repoRelative(file);
  const destination = path.join(backupRoot, "source", ...relative.split("/"));
  assertInside(backupRoot, destination);
  await fs.mkdir(path.dirname(destination), { recursive: true });
  await fs.copyFile(file, destination);
  return {
    path: relative,
    bytes: (await fs.stat(file)).size,
    sha256: await sha256(file),
    backup_path: destination
  };
}

function runProcess(executable, args) {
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

function parseDurationSeconds(text) {
  const match = text.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/u);
  if (!match) return null;
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}

async function classifyTts(ffmpeg, files) {
  const eventIds = await expectedEventIds();
  const results = [];
  for (const file of files) {
    const id = path.basename(file, ".mp3");
    const active = path.resolve(file) === path.resolve(ACTIVE_TTS);
    const mappingValid = active ? id === "FIRST_SCREEN_CH01" : eventIds.has(id);
    const probe = await runProcess(ffmpeg, [
      "-hide_banner", "-i", file,
      "-af", "silencedetect=noise=-50dB:d=1,astats=metadata=1:reset=0",
      "-f", "null", "NUL"
    ]);
    const duration = parseDurationSeconds(probe.stderr);
    const silenceSeconds = [...probe.stderr.matchAll(/silence_duration:\s*([\d.]+)/gu)]
      .reduce((sum, match) => sum + Number(match[1]), 0);
    const peaks = [...probe.stderr.matchAll(/Peak level dB:\s*(-?[\d.]+)/gu)].map((match) => Number(match[1]));
    const peakDb = peaks.length ? Math.max(...peaks) : null;
    const silenceRatio = duration && duration > 0 ? Math.min(1, silenceSeconds / duration) : null;
    const reasons = [];
    if (probe.code !== 0 || !duration) reasons.push("decode_failed");
    if (!mappingValid) reasons.push("script_mapping_missing");
    if (silenceRatio !== null && silenceRatio >= 0.8) reasons.push("excessive_silence");
    if (peakDb !== null && peakDb >= -0.1) reasons.push("possible_clipping");
    results.push({
      path: repoRelative(file),
      role: active ? "active" : "dormant",
      classification: reasons.length ? "quarantine_candidate" : active ? "active_usable" : "preserved_usable",
      reasons,
      duration_seconds: duration,
      silence_ratio: silenceRatio,
      peak_db: peakDb,
      mapping_valid: mappingValid
    });
  }
  return results;
}

async function transcodeAudio(ffmpeg, source, destination, args) {
  assertInside(CANDIDATE_PARENT, destination);
  await fs.mkdir(path.dirname(destination), { recursive: true });
  const result = await runProcess(ffmpeg, ["-hide_banner", "-nostdin", "-y", "-i", source, ...args, destination]);
  if (result.code !== 0) throw new Error(`ffmpeg_failed:${repoRelative(source)}:${result.stderr.slice(-500)}`);
  return { source: repoRelative(source), output: repoRelative(destination), bytes: (await fs.stat(destination)).size, sha256: await sha256(destination) };
}

async function preserveApprovedRuntimeVoice(source, destination) {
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

async function applyMedia(attemptId, inventoryResult) {
  const backupRoot = path.join(RECOVERY_PARENT, attemptId);
  const candidateRoot = path.join(CANDIDATE_PARENT, attemptId);
  assertInside(RECOVERY_PARENT, backupRoot);
  assertInside(CANDIDATE_PARENT, candidateRoot);
  await fs.mkdir(RECOVERY_PARENT, { recursive: true });
  await fs.mkdir(CANDIDATE_PARENT, { recursive: true });
  if (await exists(backupRoot)) throw new Error(`backup_attempt_exists:${backupRoot}`);
  if (await exists(candidateRoot)) throw new Error(`candidate_attempt_exists:${candidateRoot}`);
  const missing = inventoryResult.records.filter((record) => !record.exists);
  if (missing.length) throw new Error(`missing_sources:${missing.map((record) => record.path).join(",")}`);
  if (inventoryResult.tts.length !== 371) throw new Error(`expected_371_tts:${inventoryResult.tts.length}`);

  await fs.mkdir(backupRoot, { recursive: false });
  const backupFiles = [];
  for (const file of inventoryResult.sources) backupFiles.push(await copyRecoverySource(file, backupRoot));
  const backupManifest = {
    schema: "donggrol.p1_media_backup.v1",
    attempt_id: attemptId,
    created_at: new Date().toISOString(),
    source_count: backupFiles.length,
    source_bytes: backupFiles.reduce((sum, item) => sum + item.bytes, 0),
    files: backupFiles
  };
  await fs.writeFile(path.join(backupRoot, "backup-manifest.json"), `${JSON.stringify(backupManifest, null, 2)}\n`, "utf8");

  const sharp = (await import("sharp")).default;
  const ffmpeg = (await import("ffmpeg-static")).default;
  if (!ffmpeg) throw new Error("ffmpeg_static_unavailable");
  await fs.mkdir(candidateRoot, { recursive: false });

  const images = [];
  for (const name of PNG_TO_JPEG) {
    const source = path.join(IMAGE_ROOT, name);
    const outputName = name.replace(/\.png$/iu, ".jpg");
    const destination = path.join(candidateRoot, "images", outputName);
    await fs.mkdir(path.dirname(destination), { recursive: true });
    await sharp(source).rotate().resize({ width: 1280, withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toFile(destination);
    const metadata = await sharp(destination).metadata();
    images.push({ source: repoRelative(source), output: repoRelative(destination), format: metadata.format, width: metadata.width, height: metadata.height, bytes: (await fs.stat(destination)).size, sha256: await sha256(destination) });
  }
  for (const name of WEBP_FILES) {
    const source = path.join(IMAGE_ROOT, name);
    const destination = path.join(candidateRoot, "images", name);
    await fs.mkdir(path.dirname(destination), { recursive: true });
    await sharp(source).rotate().resize({ width: 1280, height: 1280, fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toFile(destination);
    const metadata = await sharp(destination).metadata();
    images.push({ source: repoRelative(source), output: repoRelative(destination), format: metadata.format, width: metadata.width, height: metadata.height, bytes: (await fs.stat(destination)).size, sha256: await sha256(destination) });
  }

  const ttsClassification = await classifyTts(ffmpeg, inventoryResult.tts);
  const activeTtsRecord = ttsClassification.find((record) => record.role === "active");
  if (!activeTtsRecord || activeTtsRecord.classification !== "active_usable") throw new Error("active_tts_failed_quality_gate");

  const audio = [];
  const activeTtsBytes = (await fs.stat(ACTIVE_TTS)).size;
  const activeTtsSha256 = await sha256(ACTIVE_TTS);
  const activeTtsDestination = path.join(candidateRoot, "audio", "tts", "P1", "CH01", "FIRST_SCREEN_CH01.mp3");
  if (activeTtsBytes === APPROVED_RUNTIME_TTS.bytes && activeTtsSha256 === APPROVED_RUNTIME_TTS.sha256) {
    audio.push(await preserveApprovedRuntimeVoice(ACTIVE_TTS, activeTtsDestination));
  } else {
    audio.push(await transcodeAudio(ffmpeg, ACTIVE_TTS, activeTtsDestination, ["-vn", "-ac", "1", "-ar", "24000", "-codec:a", "libmp3lame", "-b:a", "48k"]));
  }
  for (const source of ACTIVE_BGM) {
    audio.push(await transcodeAudio(ffmpeg, source, path.join(candidateRoot, "audio", "bgm", "P1", "system", path.basename(source)), ["-vn", "-ac", "2", "-ar", "44100", "-codec:a", "libmp3lame", "-joint_stereo", "1", "-b:a", "96k"]));
  }
  for (const source of SFX_FILES) {
    const name = path.basename(source, path.extname(source)) + ".mp3";
    audio.push(await transcodeAudio(ffmpeg, source, path.join(candidateRoot, "audio", "sfx", "P1", "CH01", name), ["-vn", "-ac", "1", "-ar", "44100", "-codec:a", "libmp3lame", "-b:a", "64k"]));
  }

  const manifest = {
    schema: "donggrol.p1_media_candidates.v1",
    attempt_id: attemptId,
    created_at: new Date().toISOString(),
    recovery_authority: backupRoot,
    immutable_candidate_root: candidateRoot,
    profiles: {
      jpeg: { max_width: 1280, quality: 82, metadata: "stripped" },
      webp: { max_long_edge: 1280, quality: 78, upscale: false },
      voice: { codec: "mp3", channels: 1, sample_rate_hz: 24000, bitrate_kbps: 48, scope: "general-unapproved-candidates" },
      approved_runtime_voice_exception: APPROVED_RUNTIME_TTS,
      bgm: { codec: "mp3", channels: 2, joint_stereo: true, sample_rate_hz: 44100, bitrate_kbps: 96 },
      sfx: { codec: "mp3", channels: 1, sample_rate_hz: 44100, bitrate_kbps: 64 }
    },
    images,
    audio,
    tts_classification: ttsClassification,
    preserved_not_transcoded: [repoRelative(UNUSED_BGM), repoRelative(STORY_AUDIO)],
    deletion_performed: false
  };
  await fs.writeFile(path.join(candidateRoot, "candidate-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  return manifest;
}

function runSelfTest() {
  if (PNG_TO_JPEG.length !== 7) throw new Error("self_test_png_count");
  if (WEBP_FILES.length !== 46) throw new Error("self_test_webp_count");
  if (ACTIVE_BGM.length !== 8) throw new Error("self_test_bgm_count");
  if (SFX_FILES.length !== 6) throw new Error("self_test_sfx_count");
  let rejected = false;
  try { assertInside(CANDIDATE_PARENT, path.resolve(CANDIDATE_PARENT, "..", "escape")); } catch { rejected = true; }
  if (!rejected) throw new Error("self_test_boundary");
  rejected = false;
  try { parseArgs(["--apply"]); } catch { rejected = true; }
  if (!rejected) throw new Error("self_test_confirmation");
  return { status: "PASS", png: 7, webp: 46, active_tts: 1, active_bgm: 8, sfx: 6, mutation: false };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.selfTest) {
    console.log(JSON.stringify({ schema: "donggrol.p1_media_self_test.v1", ...runSelfTest() }, null, 2));
    return;
  }
  const current = await inventory();
  const summary = {
    schema: "donggrol.p1_media_plan.v1",
    mode: args.mode,
    expected: { png_to_jpeg: 7, webp: 46, tts: 371, active_tts: 1, active_bgm: 8, unused_bgm: 1, sfx: 6, unused_story_mp3: 1 },
    observed: {
      tts: current.tts.length,
      files: current.records.length,
      bytes: current.records.reduce((sum, record) => sum + (record.bytes ?? 0), 0),
      missing: current.records.filter((record) => !record.exists).map((record) => record.path)
    },
    mutation: false
  };
  if (args.mode === "plan") {
    console.log(JSON.stringify(summary, null, 2));
    return;
  }
  const manifest = await applyMedia(args.attemptId ?? kstAttemptId(), current);
  console.log(JSON.stringify({ ...summary, mode: "apply", mutation: true, result: { recovery_authority: manifest.recovery_authority, candidate_root: manifest.immutable_candidate_root, image_count: manifest.images.length, audio_count: manifest.audio.length } }, null, 2));
}

main().catch((error) => {
  console.error(JSON.stringify({ schema: "donggrol.p1_media_error.v1", status: "FAIL", error: error.message }, null, 2));
  process.exitCode = 1;
});
