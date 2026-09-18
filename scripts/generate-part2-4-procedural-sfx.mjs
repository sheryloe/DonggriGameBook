import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const sampleRate = 44_100;
const profiles = [
  ["P2", "CH06", "sfx_p2_checkpoint_state", 1.85, 54, 0.62, 0.34, 0.18],
  ["P2", "CH07", "sfx_p2_red_corridor_state", 1.6, 82, 0.35, 0.42, 0.52],
  ["P2", "CH09", "sfx_p2_smoke_hold_state", 2.1, 46, 0.28, 0.68, 0.2],
  ["P2", "CH10", "sfx_p2_sunken_contract_state", 2.35, 39, 0.66, 0.36, 0.12],
  ["P3", "CH11", "sfx_p3_frozen_relay_state", 1.75, 118, 0.24, 0.28, 0.58],
  ["P3", "CH12", "sfx_p3_bias_evidence_state", 1.9, 73, 0.3, 0.52, 0.44],
  ["P3", "CH13", "sfx_p3_white_archive_state", 2.2, 142, 0.48, 0.2, 0.22],
  ["P3", "CH14", "sfx_p3_power_sacrifice_state", 1.8, 61, 0.42, 0.46, 0.5],
  ["P4", "CH16", "sfx_p4_fracture_harbor_state", 2.25, 49, 0.58, 0.54, 0.16],
  ["P4", "CH19", "sfx_p4_outpost_draft_state", 1.65, 67, 0.72, 0.24, 0.24],
  ["P4", "CH20", "sfx_p4_gate_core_state", 1.95, 43, 0.78, 0.3, 0.28],
  ["P4", "CH20", "sfx_p4_final_verdict_state", 1.7, 57, 0.5, 0.18, 0.12],
  ["P4", "CH20", "sfx_p4_route_order_state", 1.35, 50, 0.78, 0.12, 0.2],
  ["P4", "CH20", "sfx_p4_result_order_state", 1.85, 44, 0.65, 0.28, 0.1],
  ["P4", "CH20", "sfx_p4_route_witness_state", 1.4, 92, 0.28, 0.42, 0.72],
  ["P4", "CH20", "sfx_p4_result_witness_state", 1.95, 76, 0.22, 0.55, 0.64],
  ["P4", "CH20", "sfx_p4_route_solidarity_state", 1.5, 61, 0.45, 0.32, 0.58],
  ["P4", "CH20", "sfx_p4_result_solidarity_state", 2.1, 55, 0.38, 0.46, 0.45]
];

function seedFrom(value) {
  return Number.parseInt(crypto.createHash("sha256").update(value).digest("hex").slice(0, 8), 16) >>> 0;
}

function randomGenerator(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function smoothStep(value) {
  const clamped = Math.max(0, Math.min(1, value));
  return clamped * clamped * (3 - 2 * clamped);
}

function synthesize(id, duration, baseFrequency, metal, noiseAmount, pulse) {
  const count = Math.floor(duration * sampleRate);
  const samples = new Float32Array(count);
  const random = randomGenerator(seedFrom(id));
  let filteredNoise = 0;
  const impactTimes = id.includes("corridor") ? [0.08, 0.42, 0.76] : id.includes("verdict") ? [0.12, 0.54] : [0.06, 0.28];

  for (let index = 0; index < count; index += 1) {
    const time = index / sampleRate;
    const progress = time / duration;
    const fadeIn = smoothStep(time / 0.018);
    const fadeOut = smoothStep((duration - time) / 0.24);
    const envelope = fadeIn * fadeOut;
    const drift = 1 + 0.035 * Math.sin(2 * Math.PI * 0.72 * time);
    const low = Math.sin(2 * Math.PI * baseFrequency * drift * time) * Math.exp(-1.4 * time);
    const harmonic = Math.sin(2 * Math.PI * baseFrequency * (2.9 + metal) * time + 0.6) * Math.exp(-3.2 * time);
    filteredNoise += ((random() * 2 - 1) - filteredNoise) * (0.025 + noiseAmount * 0.035);
    let impacts = 0;
    for (const impactTime of impactTimes) {
      const delta = time - impactTime;
      if (delta >= 0) {
        impacts += Math.sin(2 * Math.PI * (180 + 640 * metal) * delta) * Math.exp(-22 * delta);
        impacts += 0.55 * Math.sin(2 * Math.PI * (64 + baseFrequency) * delta) * Math.exp(-7 * delta);
      }
    }
    const pulseGate = Math.max(0, Math.sin(2 * Math.PI * (1.6 + pulse * 2.4) * time));
    const radio = Math.sin(2 * Math.PI * (820 + 280 * Math.sin(time * 9)) * time) * pulseGate * Math.exp(-0.55 * time);
    const tail = Math.sin(2 * Math.PI * (baseFrequency * 0.62) * time) * Math.pow(1 - progress, 1.7);
    samples[index] = envelope * (0.3 * low + 0.17 * metal * harmonic + 0.34 * metal * impacts + 0.2 * noiseAmount * filteredNoise + 0.12 * pulse * radio + 0.12 * tail);
  }

  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  const gain = peak > 0 ? 0.78 / peak : 1;
  for (let index = 0; index < samples.length; index += 1) samples[index] *= gain;
  return samples;
}

function encodeWav(samples) {
  const dataBytes = samples.length * 2;
  const buffer = Buffer.alloc(44 + dataBytes);
  buffer.write("RIFF", 0);
  buffer.writeUInt32LE(36 + dataBytes, 4);
  buffer.write("WAVE", 8);
  buffer.write("fmt ", 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write("data", 36);
  buffer.writeUInt32LE(dataBytes, 40);
  for (let index = 0; index < samples.length; index += 1) {
    buffer.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[index])) * 32_767), 44 + index * 2);
  }
  return buffer;
}

const rows = [];
for (const [partId, chapterId, assetId, duration, baseFrequency, metal, noiseAmount, pulse] of profiles) {
  const samples = synthesize(assetId, duration, baseFrequency, metal, noiseAmount, pulse);
  const wav = encodeWav(samples);
  const target = path.join(root, "public", "generated", "audio", "sfx", partId, chapterId, `${assetId}.wav`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, wav);
  const peak = samples.reduce((value, sample) => Math.max(value, Math.abs(sample)), 0);
  rows.push({
    asset_id: assetId,
    part_id: partId,
    chapter_id: chapterId,
    runtime_path: `/${path.relative(path.join(root, "public"), target).replaceAll(path.sep, "/")}`,
    duration_seconds: Number((samples.length / sampleRate).toFixed(3)),
    sample_rate: sampleRate,
    channels: 1,
    peak_dbfs: Number((20 * Math.log10(Math.max(peak, Number.EPSILON))).toFixed(2)),
    bytes: wav.length,
    sha256: crypto.createHash("sha256").update(wav).digest("hex"),
    status: "procedural_candidate_human_listening_pending"
  });
}

const report = {
  schema: "donggrol.part2_4.procedural_sfx_candidates.v1",
  generated_at: new Date().toISOString(),
  generator: "deterministic_pcm_synthesis_v1",
  human_listening_required: true,
  release_go_allowed: false,
  candidates: rows
};
fs.writeFileSync(path.join(root, "docs", "ops", "PART2_4_PROCEDURAL_SFX_CANDIDATES.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
fs.writeFileSync(path.join(root, "docs", "ops", "PART2_4_PROCEDURAL_SFX_CANDIDATES.md"), [
  "# P2-P4 Procedural SFX Candidates",
  "",
  `- candidates: ${rows.length}`,
  "- technical state: files generated and measured",
  "- human listening: pending",
  "- release GO: false",
  "",
  "| Part | Chapter | Asset | Seconds | Peak dBFS | Status |",
  "| --- | --- | --- | ---: | ---: | --- |",
  ...rows.map((row) => `| ${row.part_id} | ${row.chapter_id} | ${row.asset_id} | ${row.duration_seconds} | ${row.peak_dbfs} | ${row.status} |`),
  ""
].join("\n"), "utf8");
console.log(`[part2-4-procedural-sfx] candidates=${rows.length} human-listening=pending`);
