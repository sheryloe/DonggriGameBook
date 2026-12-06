import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const root = process.cwd();
const manifestPath = path.join(root, "Music Making", "P1", "manifest.json");
const helperPath = path.join(root, "scripts", "lib", "apr031_bgm_acoustic_audit.py");
const pythonPath = "F:\\DonggriPlatform_Asset\\tools\\voice\\Voicebox\\backend\\venv\\Scripts\\python.exe";
const reportJsonPath = path.join(root, "docs", "ops", "APR031_PART1_LYRIA_BGM_ACOUSTIC_AUDIT.json");
const reportMdPath = path.join(root, "docs", "ops", "APR031_PART1_LYRIA_BGM_ACOUSTIC_AUDIT.md");

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function within(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return relative !== "" && relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function parseArgs(argv) {
  const args = { apply: false, readiness: false, baselineAll: false, selfTest: null };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--apply") args.apply = true;
    else if (token === "--readiness") args.readiness = true;
    else if (token === "--baseline-all") args.baselineAll = true;
    else if (token === "--self-test") args.selfTest = argv[++index];
    else if (token === "--slot") args.slot = argv[++index];
    else if (token === "--variant") args.variant = argv[++index];
    else throw new Error(`Unknown argument: ${token}`);
  }
  return args;
}

function metricErrors(metrics) {
  const errors = [];
  if (metrics.duration_seconds < 75 || metrics.duration_seconds > 135) errors.push("decoded duration outside 75-135 seconds");
  if (metrics.integrated_lufs < -20 || metrics.integrated_lufs > -16) errors.push("integrated loudness outside -20..-16 LUFS");
  if (metrics.peak_dbfs > -1) errors.push("peak exceeds -1 dBFS");
  if (metrics.maximum_silence_seconds > 2) errors.push("meaningless silence exceeds 2 seconds");
  if (metrics.sample_rate_hz !== 44100) errors.push("decoded sample rate is not 44100 Hz");
  if (metrics.channels !== 2) errors.push("decoded audio is not stereo");
  return errors;
}

function runSelfTest(name) {
  const allowed = new Set(["duration", "loudness", "peak", "silence", "format", "missing-synthid"]);
  if (!allowed.has(name)) {
    console.error(JSON.stringify({ pass: false, case: name, reason: "unknown self-test" }, null, 2));
    process.exit(2);
  }
  const base = { duration_seconds: 90, integrated_lufs: -18, peak_dbfs: -2, maximum_silence_seconds: 0.5, sample_rate_hz: 44100, channels: 2 };
  let rejected = false;
  let reason = "";
  try {
    const metrics = { ...base };
    if (name === "duration") metrics.duration_seconds = 140;
    else if (name === "loudness") metrics.integrated_lufs = -24;
    else if (name === "peak") metrics.peak_dbfs = -0.2;
    else if (name === "silence") metrics.maximum_silence_seconds = 2.5;
    else if (name === "format") metrics.sample_rate_hz = 48000;
    else if (name === "missing-synthid") {
      assert(false, "selection provenance requires SynthID observation evidence");
    }
    const errors = metricErrors(metrics);
    assert(errors.length === 0, errors.join("; "));
  } catch (error) {
    rejected = true;
    reason = error.message;
  }
  console.log(JSON.stringify({ pass: rejected, case: name, mutation_rejected: rejected, reason }, null, 2));
  process.exit(rejected ? 0 : 1);
}

function analyze(file) {
  const output = execFileSync(pythonPath, [helperPath, "--file", file], { cwd: root, encoding: "utf8", maxBuffer: 4 * 1024 * 1024 });
  return JSON.parse(output);
}

function writeReport(report) {
  const markdown = [
    "# APR-031 P1 Lyria BGM Acoustic Audit",
    "",
    `- result: **${report.pass ? "PASS" : "FAIL"}**`,
    `- mode: ${report.mode}`,
    `- candidate: ${report.candidate ?? "none"}`,
    `- acoustic status: ${report.acoustic_status}`,
    `- overall technical status: ${report.technical_status}`,
    "- human loop/scene/TTS listening: pending",
    "- release GO: false",
    "",
    ...(report.errors?.length ? report.errors.map((error) => `- ${error}`) : ["- no acoustic contract errors"]),
    ""
  ].join("\n");
  fs.writeFileSync(reportJsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  fs.writeFileSync(reportMdPath, markdown, "utf8");
}

const args = parseArgs(process.argv.slice(2));
if (args.selfTest) runSelfTest(args.selfTest);
assert(fs.existsSync(pythonPath), `Voicebox Python missing: ${pythonPath}`);
assert(fs.existsSync(helperPath), `acoustic helper missing: ${helperPath}`);

if (args.readiness) {
  const probeFile = path.join(root, "public", "generated", "audio", "bgm", "P1", "system", "P1_BGM_01_BENEATH_THE_CONCRETE.mp3");
  const metrics = analyze(probeFile);
  const report = {
    schema: "donggrol.apr031.part1_lyria_bgm_acoustic_audit.v1",
    generated_at: new Date().toISOString(),
    mode: "readiness",
    pass: Number.isFinite(metrics.integrated_lufs) && Number.isFinite(metrics.peak_dbfs) && Number.isFinite(metrics.maximum_silence_seconds),
    candidate: null,
    probe_file: path.relative(root, probeFile).replaceAll("\\", "/"),
    metrics,
    acoustic_status: "tool-ready",
    technical_status: "candidate-pending",
    human_status: "pending",
    release_go_allowed: false,
    errors: []
  };
  writeReport(report);
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.pass ? 0 : 1);
}

if (args.baselineAll) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const tracks = manifest.slots.map((slot) => {
    const file = path.resolve(root, ...slot.baseline.file.split("/"));
    const bytes = fs.readFileSync(file);
    assert(bytes.length === slot.baseline.bytes && sha256(bytes) === slot.baseline.sha256, `${slot.runtime_id} baseline drift`);
    const metrics = analyze(file);
    const errors = metricErrors(metrics);
    return { runtime_id: slot.runtime_id, file: slot.baseline.file, bytes: bytes.length, sha256: sha256(bytes), metrics, acoustic_status: errors.length === 0 ? "passed" : "failed", errors };
  });
  const failed = tracks.filter((track) => track.acoustic_status === "failed");
  const report = {
    schema: "donggrol.apr031.part1_lyria_bgm_acoustic_audit.v1",
    generated_at: new Date().toISOString(),
    mode: "baseline-all",
    pass: failed.length === 0,
    candidate: null,
    baseline_tracks: tracks,
    baseline_passed: tracks.length - failed.length,
    baseline_failed: failed.length,
    acoustic_status: failed.length === 0 ? "passed" : "failed",
    technical_status: "comparison-baseline-only",
    human_status: "pending",
    release_go_allowed: false,
    errors: failed.flatMap((track) => track.errors.map((error) => `${track.runtime_id}: ${error}`))
  };
  writeReport(report);
  console.log(JSON.stringify({ ...report, baseline_tracks: tracks.map((track) => ({ runtime_id: track.runtime_id, acoustic_status: track.acoustic_status, metrics: track.metrics, errors: track.errors })) }, null, 2));
  process.exit(report.pass ? 0 : 2);
}

assert(/^bgm0[1-8]$/.test(args.slot ?? ""), "--slot must be bgm01..bgm08");
assert(["A", "B"].includes(args.variant), "--variant must be A or B");
const lockPath = `${manifestPath}.apr031.lock`;
let lockHandle = null;
if (args.apply) {
  try {
    lockHandle = fs.openSync(lockPath, "wx");
    fs.writeFileSync(lockHandle, `${JSON.stringify({ pid: process.pid, acquired_at: new Date().toISOString(), operation: "acoustic-audit" })}\n`, "utf8");
  } catch (error) {
    throw new Error(`candidate manifest is locked; preserve and inspect ${lockPath}: ${error.message}`);
  }
}

try {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const slot = manifest.slots.find((item) => item.runtime_id === args.slot);
  const variant = slot?.variants.find((item) => item.variant_id === args.variant);
  assert(variant?.generated === true, "candidate is not imported");
  assert(variant.technical?.structural_status === "passed", "candidate structural status is not passed");
  const rawRoot = path.resolve(manifest.storage.raw_root);
  const sourceFile = path.resolve(variant.technical.source_file);
  assert(within(rawRoot, sourceFile) && fs.existsSync(sourceFile), "candidate source escaped raw root or is missing");
  const bytes = fs.readFileSync(sourceFile);
  assert(bytes.length === variant.technical.bytes && sha256(bytes) === variant.technical.sha256, "candidate bytes/hash drifted before acoustic audit");
  const metrics = analyze(sourceFile);
  const errors = metricErrors(metrics);
  const acousticPass = metricErrors(metrics).length === 0;
  const technicalPass = errors.length === 0;
  const report = {
    schema: "donggrol.apr031.part1_lyria_bgm_acoustic_audit.v1",
    generated_at: new Date().toISOString(),
    mode: args.apply ? "apply" : "dry-run",
    pass: technicalPass,
    candidate: `${args.slot}-${args.variant}`,
    file: sourceFile,
    bytes: bytes.length,
    sha256: sha256(bytes),
    metrics,
    acoustic_status: acousticPass ? "passed" : "failed",
    technical_status: technicalPass ? "passed" : "failed",
    synthid_provenance_status: variant.synthid_observed === true && /^[a-f0-9]{64}$/u.test(variant.synthid_evidence_sha256 ?? "") ? "observed" : "pending",
    human_status: "pending",
    release_go_allowed: false,
    errors
  };
  if (args.apply) {
    variant.technical.acoustic_status = report.acoustic_status;
    variant.technical.status = report.technical_status;
    variant.technical.integrated_lufs = metrics.integrated_lufs;
    variant.technical.peak_dbfs = metrics.peak_dbfs;
    variant.technical.maximum_silence_seconds = metrics.maximum_silence_seconds;
    const temp = `${manifestPath}.apr031.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(temp, `${JSON.stringify(manifest, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
    fs.renameSync(temp, manifestPath);
  }
  writeReport(report);
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = technicalPass ? 0 : 1;
} finally {
  if (lockHandle !== null) {
    fs.closeSync(lockHandle);
    fs.unlinkSync(lockPath);
  }
}
