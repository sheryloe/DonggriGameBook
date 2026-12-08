import crypto from "node:crypto";
import fs from "node:fs";

const DEFAULT_THRESHOLDS = Object.freeze({
  peak_amplitude_min: 0.02,
  rms_amplitude_min: 0.002,
  clipping_ratio_max: 0.001,
  absolute_dc_offset_max: 0.05,
  non_silent_ratio_min: 0.12,
  leading_trailing_silence_seconds_max: 2.0
});

const round = (value, digits = 6) => Number(value.toFixed(digits));
const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");

export function parsePcm16Wav(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 44) throw new Error("WAV is missing or too small");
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
    if (id === "fmt ") {
      if (size < 16) throw new Error("truncated fmt chunk");
      format = {
        audio_format: buffer.readUInt16LE(body),
        channels: buffer.readUInt16LE(body + 2),
        sample_rate_hz: buffer.readUInt32LE(body + 4),
        byte_rate: buffer.readUInt32LE(body + 8),
        block_align: buffer.readUInt16LE(body + 12),
        bits_per_sample: buffer.readUInt16LE(body + 14)
      };
    }
    if (id === "data") {
      dataOffset = body;
      dataBytes = size;
    }
    offset = body + size + (size % 2);
  }
  if (!format || dataOffset === null || dataBytes === null || format.audio_format !== 1 || format.bits_per_sample !== 16) {
    throw new Error("unsupported WAV format; PCM16 is required");
  }
  if (format.channels !== 1 || format.block_align !== 2 || dataBytes % 2 !== 0) throw new Error("invalid mono PCM16 layout");

  const sampleCount = dataBytes / 2;
  const threshold = 10 ** (-50 / 20);
  let sum = 0;
  let squareSum = 0;
  let peak = 0;
  let clipped = 0;
  let nonSilent = 0;
  let firstNonSilent = sampleCount;
  let lastNonSilent = -1;
  for (let index = 0; index < sampleCount; index += 1) {
    const value = buffer.readInt16LE(dataOffset + index * 2) / 32768;
    const absolute = Math.abs(value);
    sum += value;
    squareSum += value * value;
    peak = Math.max(peak, absolute);
    if (absolute >= 32760 / 32768) clipped += 1;
    if (absolute >= threshold) {
      nonSilent += 1;
      if (firstNonSilent === sampleCount) firstNonSilent = index;
      lastNonSilent = index;
    }
  }
  const samplesPerSecond = format.sample_rate_hz * format.channels;
  const rms = Math.sqrt(squareSum / Math.max(sampleCount, 1));
  const leadingSamples = firstNonSilent === sampleCount ? sampleCount : firstNonSilent;
  const trailingSamples = lastNonSilent < 0 ? sampleCount : sampleCount - 1 - lastNonSilent;
  return {
    bytes: buffer.length,
    sha256: sha256(buffer),
    ...format,
    sample_count: sampleCount,
    duration_seconds: round(sampleCount / samplesPerSecond, 3),
    peak_amplitude: round(peak),
    peak_dbfs: peak > 0 ? round(20 * Math.log10(peak), 3) : null,
    rms_amplitude: round(rms),
    rms_dbfs: rms > 0 ? round(20 * Math.log10(rms), 3) : null,
    dc_offset: round(sum / Math.max(sampleCount, 1)),
    clipping_ratio: round(clipped / Math.max(sampleCount, 1), 8),
    non_silent_ratio: round(nonSilent / Math.max(sampleCount, 1), 6),
    leading_silence_seconds: round(leadingSamples / samplesPerSecond, 3),
    trailing_silence_seconds: round(trailingSamples / samplesPerSecond, 3)
  };
}

export function evaluatePcm16Metrics(metrics, expected = {}, thresholds = DEFAULT_THRESHOLDS) {
  const checks = {
    exact_bytes: expected.bytes === undefined || metrics.bytes === expected.bytes,
    exact_sha256: expected.sha256 === undefined || metrics.sha256 === expected.sha256,
    pcm16_mono_24khz: metrics.audio_format === 1 && metrics.bits_per_sample === 16 && metrics.channels === 1 && metrics.sample_rate_hz === 24000,
    duration_bounded: metrics.duration_seconds >= 0.25 && metrics.duration_seconds <= 45,
    useful_level: metrics.peak_amplitude >= thresholds.peak_amplitude_min && metrics.rms_amplitude >= thresholds.rms_amplitude_min,
    clipping_safe: metrics.clipping_ratio <= thresholds.clipping_ratio_max,
    dc_offset_safe: Math.abs(metrics.dc_offset) <= thresholds.absolute_dc_offset_max,
    speech_activity_present: metrics.non_silent_ratio >= thresholds.non_silent_ratio_min,
    edge_silence_bounded: metrics.leading_silence_seconds <= thresholds.leading_trailing_silence_seconds_max && metrics.trailing_silence_seconds <= thresholds.leading_trailing_silence_seconds_max
  };
  return { checks, pass: Object.values(checks).every(Boolean), thresholds };
}

export function auditPcm16File(filePath, expected = {}) {
  const metrics = parsePcm16Wav(fs.readFileSync(filePath));
  return { metrics, ...evaluatePcm16Metrics(metrics, expected) };
}

export { DEFAULT_THRESHOLDS };
