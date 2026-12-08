import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const authorityPath = "F:\\DonggriPlatform_Asset\\codex\\logs\\DonggrolGameBook\\20260729-wave12-closeout\\P4_SIX_LINE_CANARY_V1.json";
const reportPath = path.join(root, "docs", "ops", "P4_VOICEBOX_SIX_LINE_CANARY_ACOUSTIC_AUDIT.json");
const write = !process.argv.includes("--no-write");
const mutation = process.argv.find((arg) => arg.startsWith("--self-test-")) ?? null;
const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const round = (value, digits = 6) => Number(value.toFixed(digits));

function parsePcm16(filePath) {
  const buffer = fs.readFileSync(filePath);
  if (buffer.toString("ascii", 0, 4) !== "RIFF" || buffer.toString("ascii", 8, 12) !== "WAVE") throw new Error("not RIFF/WAVE");
  let offset = 12;
  let format = null;
  let dataOffset = null;
  let dataBytes = null;
  while (offset + 8 <= buffer.length) {
    const id = buffer.toString("ascii", offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (body + size > buffer.length) throw new Error(`truncated ${id}`);
    if (id === "fmt ") format = {
      audio_format: buffer.readUInt16LE(body),
      channels: buffer.readUInt16LE(body + 2),
      sample_rate_hz: buffer.readUInt32LE(body + 4),
      byte_rate: buffer.readUInt32LE(body + 8),
      block_align: buffer.readUInt16LE(body + 12),
      bits_per_sample: buffer.readUInt16LE(body + 14)
    };
    if (id === "data") { dataOffset = body; dataBytes = size; }
    offset = body + size + (size % 2);
  }
  if (!format || dataOffset === null || dataBytes === null || format.audio_format !== 1 || format.bits_per_sample !== 16) {
    throw new Error("unsupported WAV format");
  }
  const sampleCount = Math.floor(dataBytes / 2);
  const samples = new Float64Array(sampleCount);
  let sum = 0;
  let squareSum = 0;
  let peak = 0;
  let clipped = 0;
  let nonSilent = 0;
  const threshold = 10 ** (-50 / 20);
  for (let index = 0; index < sampleCount; index += 1) {
    const value = buffer.readInt16LE(dataOffset + index * 2) / 32768;
    samples[index] = value;
    sum += value;
    squareSum += value * value;
    peak = Math.max(peak, Math.abs(value));
    if (Math.abs(value) >= 32760 / 32768) clipped += 1;
    if (Math.abs(value) >= threshold) nonSilent += 1;
  }
  let first = 0;
  while (first < sampleCount && Math.abs(samples[first]) < threshold) first += 1;
  let last = sampleCount - 1;
  while (last >= 0 && Math.abs(samples[last]) < threshold) last -= 1;
  const duration = sampleCount / (format.sample_rate_hz * format.channels);
  return {
    bytes: buffer.length,
    sha256: sha256(buffer),
    ...format,
    sample_count: sampleCount,
    duration_seconds: round(duration, 3),
    peak_amplitude: round(peak),
    peak_dbfs: peak > 0 ? round(20 * Math.log10(peak), 3) : null,
    rms_amplitude: round(Math.sqrt(squareSum / Math.max(sampleCount, 1))),
    rms_dbfs: squareSum > 0 ? round(20 * Math.log10(Math.sqrt(squareSum / sampleCount)), 3) : null,
    dc_offset: round(sum / Math.max(sampleCount, 1)),
    clipping_ratio: round(clipped / Math.max(sampleCount, 1), 8),
    non_silent_ratio: round(nonSilent / Math.max(sampleCount, 1), 6),
    leading_silence_seconds: round(first / (format.sample_rate_hz * format.channels), 3),
    trailing_silence_seconds: round((sampleCount - 1 - last) / (format.sample_rate_hz * format.channels), 3)
  };
}

const authority = JSON.parse(fs.readFileSync(authorityPath, "utf8").replace(/^\uFEFF/u, ""));
const rows = authority.generated.map((entry, entryIndex) => {
  const repoPath = path.join(root, ...entry.repo_file.path.split("/"));
  const metrics = parsePcm16(repoPath);
  if (mutation === "--self-test-silence" && entryIndex === 0) metrics.non_silent_ratio = 0;
  if (mutation === "--self-test-clipping" && entryIndex === 0) metrics.clipping_ratio = 0.25;
  if (mutation === "--self-test-dc-offset" && entryIndex === 0) metrics.dc_offset = 0.2;
  if (mutation === "--self-test-hash" && entryIndex === 0) metrics.sha256 = "f".repeat(64);
  if (mutation === "--self-test-format" && entryIndex === 0) metrics.sample_rate_hz = 22050;
  const checks = {
    exact_bytes_sha256: metrics.bytes === entry.repo_file.bytes && metrics.sha256 === entry.repo_file.sha256,
    pcm16_mono_24khz: metrics.audio_format === 1 && metrics.bits_per_sample === 16 && metrics.channels === 1 && metrics.sample_rate_hz === 24000,
    useful_level: metrics.peak_amplitude >= 0.02 && metrics.rms_amplitude >= 0.002,
    clipping_safe: metrics.clipping_ratio <= 0.001,
    dc_offset_safe: Math.abs(metrics.dc_offset) <= 0.05,
    speech_activity_present: metrics.non_silent_ratio >= 0.12,
    edge_silence_bounded: metrics.leading_silence_seconds <= 2.0 && metrics.trailing_silence_seconds <= 2.0
  };
  return {
    anchor_id: entry.anchor_id,
    speaker_label: entry.speaker_label,
    preset_voice_id: entry.preset_voice_id,
    runtime_path: entry.runtime_path,
    metrics,
    checks,
    pass: Object.values(checks).every(Boolean),
    human_pronunciation_emotion_casting_required: true
  };
});

const report = {
  schema: "donggrol.p4.voicebox_six_line_acoustic_audit.v1",
  generated_at: new Date().toISOString(),
  pass: rows.length === 6 && rows.every((row) => row.pass),
  technical_rows: rows.length,
  total_duration_seconds: round(rows.reduce((sum, row) => sum + row.metrics.duration_seconds, 0), 3),
  acoustic_thresholds: {
    peak_amplitude_min: 0.02,
    rms_amplitude_min: 0.002,
    clipping_ratio_max: 0.001,
    absolute_dc_offset_max: 0.05,
    non_silent_ratio_min: 0.12,
    leading_trailing_silence_seconds_max: 2.0
  },
  human_listening_approved: false,
  casting_approved: false,
  next_batch_allowed: false,
  limitation: "Objective acoustics cannot judge Korean pronunciation, emotion, role conflict, narrative fit, or release quality.",
  rows
};

if (mutation) {
  if (report.pass) throw new Error(`${mutation} escaped validation`);
  console.log(`[p4-acoustics] negative detected ${mutation.slice(12)}`);
  process.exit(0);
}
if (write) fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
console.log(`[p4-acoustics] pass=${report.pass} rows=${rows.filter((row) => row.pass).length}/6 duration=${report.total_duration_seconds}s human=false next_batch=false`);
if (!report.pass) process.exit(1);
