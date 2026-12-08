import crypto from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "docs", "ops");
const bgmSystemPath = "docs/ops/PART1_BGM_SYSTEM_AUDIT.json";
const jsonPath = "docs/ops/PART1_BGM_TECHNICAL_PREFLIGHT.json";
const mdPath = "docs/ops/PART1_BGM_TECHNICAL_PREFLIGHT.md";

const bitrateKbps = {
  "1-1": [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448],
  "1-2": [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384],
  "1-3": [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  "2-1": [0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256],
  "2-2": [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
  "2-3": [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};

const sampleRateHz = {
  1: [44100, 48000, 32000],
  2: [22050, 24000, 16000],
  2.5: [11025, 12000, 8000],
};

function parseArgs(argv) {
  const args = { selfTest: "" };
  for (const token of argv) {
    if (token === "--self-test-sha-mismatch") args.selfTest = "sha-mismatch";
    else if (token === "--self-test-missing-frames") args.selfTest = "missing-frames";
    else if (token === "--self-test-short-duration") args.selfTest = "short-duration";
    else if (token === "--self-test-false-go") args.selfTest = "false-go";
  }
  return args;
}

async function readJson(relativePath, fallback = {}) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function sha256(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function synchsafeSize(buffer, offset) {
  return (
    ((buffer[offset] & 0x7f) << 21) |
    ((buffer[offset + 1] & 0x7f) << 14) |
    ((buffer[offset + 2] & 0x7f) << 7) |
    (buffer[offset + 3] & 0x7f)
  );
}

function id3v2Bytes(buffer) {
  if (buffer.length < 10) return 0;
  if (buffer.subarray(0, 3).toString("latin1") !== "ID3") return 0;
  const flags = buffer[5] ?? 0;
  return 10 + synchsafeSize(buffer, 6) + ((flags & 0x10) !== 0 ? 10 : 0);
}

function id3v1Bytes(buffer) {
  if (buffer.length < 128) return 0;
  return buffer.subarray(buffer.length - 128, buffer.length - 125).toString("latin1") === "TAG" ? 128 : 0;
}

function versionFromBits(bits) {
  if (bits === 3) return 1;
  if (bits === 2) return 2;
  if (bits === 0) return 2.5;
  return null;
}

function layerFromBits(bits) {
  if (bits === 3) return 1;
  if (bits === 2) return 2;
  if (bits === 1) return 3;
  return null;
}

function channelModeName(bits) {
  return ["stereo", "joint_stereo", "dual_channel", "mono"][bits] ?? "unknown";
}

function parseFrameHeader(buffer, offset) {
  if (offset + 4 > buffer.length) return null;
  const b0 = buffer[offset];
  const b1 = buffer[offset + 1];
  const b2 = buffer[offset + 2];
  const b3 = buffer[offset + 3];
  if (b0 !== 0xff || (b1 & 0xe0) !== 0xe0) return null;

  const version = versionFromBits((b1 >> 3) & 0x03);
  const layer = layerFromBits((b1 >> 1) & 0x03);
  if (!version || !layer) return null;

  const bitrateIndex = (b2 >> 4) & 0x0f;
  const sampleRateIndex = (b2 >> 2) & 0x03;
  const padding = (b2 >> 1) & 0x01;
  if (bitrateIndex === 0 || bitrateIndex === 15 || sampleRateIndex === 3) return null;

  const bitrateKey = `${version === 1 ? 1 : 2}-${layer}`;
  const bitrate = bitrateKbps[bitrateKey]?.[bitrateIndex] ?? 0;
  const sampleRate = sampleRateHz[version]?.[sampleRateIndex] ?? 0;
  if (!bitrate || !sampleRate) return null;

  let frameLength = 0;
  if (layer === 1) frameLength = Math.floor(((12 * bitrate * 1000) / sampleRate + padding) * 4);
  else if (layer === 3 && version !== 1) frameLength = Math.floor((72 * bitrate * 1000) / sampleRate + padding);
  else frameLength = Math.floor((144 * bitrate * 1000) / sampleRate + padding);
  if (frameLength < 24) return null;

  const samplesPerFrame = layer === 1 ? 384 : layer === 2 ? 1152 : version === 1 ? 1152 : 576;
  return {
    version,
    layer,
    bitrate_kbps: bitrate,
    sample_rate_hz: sampleRate,
    padding,
    channel_mode: channelModeName((b3 >> 6) & 0x03),
    frame_length_bytes: frameLength,
    samples_per_frame: samplesPerFrame,
  };
}

function parseMp3(buffer) {
  const id3v2 = id3v2Bytes(buffer);
  const id3v1 = id3v1Bytes(buffer);
  const end = buffer.length - id3v1;
  let offset = id3v2;
  let parsedAudioBytes = 0;
  let skippedBytes = 0;
  let firstFrameOffset = null;
  let durationSeconds = 0;
  const frames = [];

  while (offset + 4 <= end) {
    const frame = parseFrameHeader(buffer, offset);
    if (!frame || offset + frame.frame_length_bytes > end) {
      offset += 1;
      skippedBytes += 1;
      continue;
    }
    if (firstFrameOffset === null) firstFrameOffset = offset;
    frames.push(frame);
    parsedAudioBytes += frame.frame_length_bytes;
    durationSeconds += frame.samples_per_frame / frame.sample_rate_hz;
    offset += frame.frame_length_bytes;
  }

  const bitrates = frames.map((frame) => frame.bitrate_kbps);
  const sampleRates = [...new Set(frames.map((frame) => frame.sample_rate_hz))];
  const channels = [...new Set(frames.map((frame) => frame.channel_mode))];
  const versions = [...new Set(frames.map((frame) => frame.version))];
  const layers = [...new Set(frames.map((frame) => frame.layer))];
  const audioCandidateBytes = Math.max(0, end - id3v2);
  const averageBitrate =
    bitrates.length > 0 ? Number((bitrates.reduce((sum, value) => sum + value, 0) / bitrates.length).toFixed(2)) : null;
  return {
    id3v2_bytes: id3v2,
    id3v1_bytes: id3v1,
    first_frame_offset: firstFrameOffset,
    frame_count: frames.length,
    parsed_audio_bytes: parsedAudioBytes,
    skipped_scan_bytes: skippedBytes,
    sync_coverage: audioCandidateBytes > 0 ? Number((parsedAudioBytes / audioCandidateBytes).toFixed(4)) : 0,
    duration_seconds: Number(durationSeconds.toFixed(2)),
    min_bitrate_kbps: bitrates.length > 0 ? Math.min(...bitrates) : null,
    max_bitrate_kbps: bitrates.length > 0 ? Math.max(...bitrates) : null,
    average_bitrate_kbps: averageBitrate,
    vbr_detected: new Set(bitrates).size > 1,
    sample_rates_hz: sampleRates,
    mpeg_versions: versions,
    layers,
    channel_modes: channels,
  };
}

async function analyzeTrack(track) {
  const file = String(track.file ?? "");
  const absolutePath = path.join(root, file);
  let buffer = null;
  try {
    buffer = await readFile(absolutePath);
  } catch {
    return {
      slot: Number(track.slot ?? 0),
      title: String(track.title ?? ""),
      source: String(track.source ?? ""),
      file,
      exists: false,
      expected_sha256: String(track.sha256 ?? ""),
      actual_sha256: "",
      sha256_pass: false,
      bytes: 0,
      expected_bytes: Number(track.bytes ?? 0),
      byte_size_pass: false,
      mp3_technical_pass: false,
      errors: ["file missing"],
    };
  }

  const actualSha = sha256(buffer);
  const parsed = parseMp3(buffer);
  return {
    slot: Number(track.slot ?? 0),
    title: String(track.title ?? ""),
    source: String(track.source ?? ""),
    file,
    exists: true,
    expected_sha256: String(track.sha256 ?? ""),
    actual_sha256: actualSha,
    sha256_pass: actualSha === String(track.sha256 ?? ""),
    bytes: buffer.length,
    expected_bytes: Number(track.bytes ?? 0),
    byte_size_pass: buffer.length === Number(track.bytes ?? 0),
    ...parsed,
    mp3_technical_pass: false,
    errors: [],
  };
}

function validateReport(report) {
  const errors = [];
  const tracks = Array.isArray(report.tracks) ? report.tracks : [];
  if (report.schema !== "donggrol.part1.bgm_technical_preflight.v1") errors.push("invalid schema");
  if (report.source_bgm_system_audit !== bgmSystemPath) errors.push("invalid BGM source audit");
  if (Number(report.track_count ?? 0) !== 8 || tracks.length !== 8) errors.push(`expected 8 tracks, got ${tracks.length}`);
  if (report.public_go_allowed !== false || report.app_go_allowed !== false || report.release_go_allowed !== false) {
    errors.push("technical preflight must not open GO");
  }
  if (report.manual_score_autofill_allowed !== false) errors.push("manual score autofill must be false");
  if (report.substitutes_human_listening !== false || report.substitutes_tts_or_mobile_proof !== false) {
    errors.push("technical preflight must not substitute human listening or TTS/mobile proof");
  }
  for (const track of tracks) {
    const prefix = `slot ${track.slot}`;
    if (track.exists !== true) errors.push(`${prefix}: file missing`);
    if (track.sha256_pass !== true) errors.push(`${prefix}: sha256 mismatch`);
    if (track.byte_size_pass !== true) errors.push(`${prefix}: byte size mismatch`);
    if (Number(track.frame_count ?? 0) < 100) errors.push(`${prefix}: MP3 frame count too low`);
    if (Number(track.sync_coverage ?? 0) < 0.9) errors.push(`${prefix}: MP3 sync coverage below 0.90`);
    if (Number(track.duration_seconds ?? 0) < 45 || Number(track.duration_seconds ?? 0) > 240) {
      errors.push(`${prefix}: duration outside 45-240s`);
    }
    if (!Array.isArray(track.sample_rates_hz) || !track.sample_rates_hz.every((value) => [44100, 48000].includes(value))) {
      errors.push(`${prefix}: unexpected sample rate`);
    }
    if (Number(track.average_bitrate_kbps ?? 0) < 64 || Number(track.average_bitrate_kbps ?? 0) > 320) {
      errors.push(`${prefix}: average bitrate outside 64-320kbps`);
    }
  }
  return { pass: errors.length === 0, errors };
}

function applyTrackPass(report) {
  const validation = validateReport(report);
  for (const track of report.tracks) {
    track.mp3_technical_pass = !validation.errors.some((error) => error.startsWith(`slot ${track.slot}:`));
  }
  return validation;
}

function mutateForSelfTest(report, mode) {
  const next = structuredClone(report);
  if (mode === "sha-mismatch") {
    next.tracks[0].actual_sha256 = "0".repeat(64);
    next.tracks[0].sha256_pass = false;
  } else if (mode === "missing-frames") {
    next.tracks[0].frame_count = 0;
    next.tracks[0].sync_coverage = 0;
  } else if (mode === "short-duration") {
    next.tracks[0].duration_seconds = 10;
  } else if (mode === "false-go") {
    next.public_go_allowed = true;
    next.app_go_allowed = true;
    next.release_go_allowed = true;
    next.manual_score_autofill_allowed = true;
    next.substitutes_human_listening = true;
  }
  return next;
}

function renderMarkdown(report) {
  return [
    "# Part 1 BGM Technical Preflight",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- status: ${report.status}`,
    `- track_count: ${report.track_count}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- substitutes_human_listening: ${report.substitutes_human_listening}`,
    "",
    "## Tracks",
    "",
    "| slot | title | duration | frames | sample rate | avg kbps | sync | sha | status |",
    "| --- | --- | ---: | ---: | --- | ---: | ---: | --- | --- |",
    ...report.tracks.map((track) =>
      [
        track.slot,
        normalize(track.title),
        track.duration_seconds,
        track.frame_count,
        normalize((track.sample_rates_hz ?? []).join(",")),
        track.average_bitrate_kbps,
        track.sync_coverage,
        track.sha256_pass ? "pass" : "fail",
        track.mp3_technical_pass ? "pass" : "fail",
      ].join(" | "),
    ).map((row) => `| ${row} |`),
    "",
    "## Errors",
    "",
    ...(report.errors.length > 0 ? report.errors.map((item) => `- ${normalize(item)}`) : ["- none"]),
    "",
    "## Boundary",
    "",
    "- This is file technical QC only.",
    "- It does not listen, score mood fit, judge loop tolerance, or approve TTS/mobile proof.",
    "- It cannot open Public GO/app GO/release GO.",
    "",
  ].join("\n");
}

async function buildReport() {
  const bgmSystem = await readJson(bgmSystemPath, {});
  const tracks = await Promise.all(
    [...(bgmSystem.tracks ?? [])].sort((a, b) => Number(a.slot ?? 0) - Number(b.slot ?? 0)).map(analyzeTrack),
  );
  const report = {
    schema: "donggrol.part1.bgm_technical_preflight.v1",
    generated_at: new Date().toISOString(),
    source_bgm_system_audit: bgmSystemPath,
    source_bgm_system_generated_at: bgmSystem.generated_at ?? "",
    status: "pending_validation",
    pass: false,
    track_count: tracks.length,
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false,
    manual_score_autofill_allowed: false,
    substitutes_human_listening: false,
    substitutes_tts_or_mobile_proof: false,
    ready_for_operator_bgm_listening: false,
    tracks,
    errors: [],
    artifacts: {
      json: jsonPath,
      markdown: mdPath,
    },
  };
  const validation = applyTrackPass(report);
  report.errors = validation.errors;
  report.pass = validation.pass;
  report.status = validation.pass ? "technical_preflight_pass" : "technical_preflight_failed";
  report.ready_for_operator_bgm_listening = validation.pass;
  return report;
}

const args = parseArgs(process.argv.slice(2));
const report = args.selfTest ? mutateForSelfTest(await buildReport(), args.selfTest) : await buildReport();
const validation = validateReport(report);
report.errors = validation.errors;
report.pass = validation.pass;
report.status = validation.pass ? "technical_preflight_pass" : "technical_preflight_failed";
report.ready_for_operator_bgm_listening = validation.pass;

if (args.selfTest) {
  const ok = validation.pass === false && validation.errors.length > 0;
  console.log(
    JSON.stringify(
      {
        self_test: args.selfTest,
        pass: ok,
        expected_rejected: true,
        report_pass: validation.pass,
        errors: validation.errors,
      },
      null,
      2,
    ),
  );
  if (!ok) process.exitCode = 1;
} else {
  await mkdir(outDir, { recursive: true });
  await writeFile(path.join(root, jsonPath), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(path.join(root, mdPath), renderMarkdown(report), "utf8");
  console.log(
    JSON.stringify(
      {
        pass: report.pass,
        status: report.status,
        track_count: report.track_count,
        ready_for_operator_bgm_listening: report.ready_for_operator_bgm_listening,
        public_go_allowed: report.public_go_allowed,
        substitutes_human_listening: report.substitutes_human_listening,
        errors: report.errors.length,
        json: report.artifacts.json,
        markdown: report.artifacts.markdown,
      },
      null,
      2,
    ),
  );
  if (!report.pass) process.exitCode = 1;
}
