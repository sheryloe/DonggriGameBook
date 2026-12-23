import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { auditPcm16File } from "./lib/pcm16-wav-audit.mjs";
import {
  loadP1CanaryAuthority,
  validateP1CanaryAcceptanceArtifacts,
} from "./lib/apr031-p1-voicebox-canary-authority.mjs";

const root = process.cwd();
const voiceboxRoot = "F:\\DonggriPlatform_Asset\\tools\\voice\\Voicebox";
const python = path.join(voiceboxRoot, "backend", "venv", "Scripts", "python.exe");
const modelRoot = "E:\\DonggriPlatform_Asset\\models\\voicebox\\qwen3-tts-12hz-0.6b-customvoice\\8f9ebcf8826db6eeb9cdd4caa09d575a7f9ce4bd";
const smokePath = "F:\\DonggriPlatform_Asset\\codex\\logs\\DonggrolGameBook\\20260729-wave12-closeout\\CUDA_MODEL_SMOKE_V3_FP32.json";
const smokeSha256 = "e1bd590d89e4d8f81ed9b5260e29a705202074c78ac00e848a80f50dbf641fd7";
const productionPlanPath = path.join(root, "docs", "ops", "APR028_VOICEBOX_PRODUCTION_PLAN.json");
const castingPath = path.join(root, "public", "runtime-content", "voicebox-casting-candidates.json");
const voicePath = path.join(root, "public", "runtime-content", "voice-profiles.json");
const audioPath = path.join(root, "public", "runtime-content", "part2-4-audio-manifest.json");
const evidenceRoot = "F:\\DonggriPlatform_Asset\\codex\\logs\\DonggrolGameBook\\20260802-apr028-voicebox-batches";

function parseArgs(argv) {
  const args = { batchId: null, mode: "plan", confirm: false, selfTest: "contract" };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--batch") args.batchId = argv[++index] ?? null;
    else if (token === "--plan") args.mode = "plan";
    else if (token === "--self-test") {
      args.mode = "self-test";
      if (argv[index + 1] && !argv[index + 1].startsWith("--")) args.selfTest = argv[++index];
    }
    else if (token === "--readiness") args.mode = "readiness";
    else if (token === "--assert-closed") args.mode = "assert-closed";
    else if (token === "--generate") args.mode = "generate";
    else if (token === "--confirm-batch") args.confirm = true;
    else throw new Error(`Unknown argument: ${token}`);
  }
  return args;
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}
function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}
function sha256File(filePath) {
  return sha256(fs.readFileSync(filePath));
}
function runtimeV01(runtimePath) {
  const parsed = path.posix.parse(runtimePath);
  if (/(?:[._]v01)$/iu.test(parsed.name)) return runtimePath;
  return path.posix.join(parsed.dir, `${parsed.name}.v01${parsed.ext}`);
}
function seedFor(itemId) {
  return 2026080200 + Number.parseInt(sha256(itemId).slice(0, 6), 16) % 1_000_000;
}

function acceptedCanary() {
  const voice = readJson(voicePath);
  const rootPath = path.join(root, "docs", "ops", "attempts", "p4-voicebox-six-line-listening");
  if (voice.next_batch_allowed !== true || !fs.existsSync(rootPath)) return null;
  const accepted = fs.readdirSync(rootPath).flatMap((attemptId) => {
    const filePath = path.join(rootPath, attemptId, "acceptance-audit.json");
    if (!fs.existsSync(filePath)) return [];
    const audit = readJson(filePath);
    return audit.human_listening_approved === true && audit.casting_approved === true && audit.next_batch_allowed === true
      ? [{ filePath, audit }]
      : [];
  }).sort((a, b) => String(b.audit.imported_at).localeCompare(String(a.audit.imported_at)));
  return accepted[0] ?? null;
}

function acceptedApr031P1Canary() {
  try {
    return validateP1CanaryAcceptanceArtifacts(root);
  } catch (error) {
    return { invalid: true, error: error.message };
  }
}

function partHumanReady(partId, voice, audio) {
  const anchors = (voice.anchors ?? []).filter((row) => row.part_id === partId);
  const scene = (audio.scene_voice ?? []).filter((row) => row.part_id === partId);
  return anchors.length > 0
    && anchors.every((row) => row.generated === true && row.human_listening_approved === true && row.casting_approved === true)
    && scene.every((row) => row.generated === true && row.human_listening_approved === true && row.casting_approved === true);
}

function gateFor(batchId, voice, audio) {
  if (batchId === "B1_P4_REMAINING_11") return acceptedCanary() ? { open: true, reason: null } : { open: false, reason: "real_p4_six_line_acceptance_required" };
  if (batchId === "B2_P3_11") return partHumanReady("P4", voice, audio) ? { open: true, reason: null } : { open: false, reason: "p4_full_human_listening_and_casting_required" };
  if (batchId === "B3_P2_24") return partHumanReady("P3", voice, audio) ? { open: true, reason: null } : { open: false, reason: "p3_full_human_listening_and_casting_required" };
  if (batchId === "B4_P1_14") {
    const acceptance = acceptedApr031P1Canary();
    return acceptance && acceptance.invalid !== true
      ? { open: true, reason: null, authority: "APR031_P1_VOICEBOX_CANARY_LISTENING_STATUS", authority_sha256: sha256(acceptance.statusBytes) }
      : { open: false, reason: acceptance?.error ?? "real_p1_two_line_canary_listening_and_casting_required", authority: "APR031_P1_VOICEBOX_CANARY_LISTENING_STATUS" };
  }
  return { open: false, reason: "unsupported_batch" };
}

function rowsFor(batchId) {
  const plan = readJson(productionPlanPath);
  const casting = readJson(castingPath);
  const voice = readJson(voicePath);
  const audio = readJson(audioPath);
  const batch = plan.batches.find((row) => row.batch_id === batchId);
  if (!batch || !["B1_P4_REMAINING_11", "B2_P3_11", "B3_P2_24", "B4_P1_14"].includes(batchId)) throw new Error(`Unsupported batch: ${batchId}`);
  const deliverableById = new Map(plan.deliverables.map((row) => [row.item_id, row]));
  const presetBySpeaker = new Map(casting.rows.map((row) => [row.npc_id, row.preset_voice_id]));
  const rows = batch.item_ids.map((itemId, index) => {
    const item = deliverableById.get(itemId);
    if (!item || !item.text || !item.runtime_path || !presetBySpeaker.has(item.speaker_id)) throw new Error(`Deliverable drift: ${itemId}`);
    const runtimePath = runtimeV01(item.runtime_path);
    const repoOutput = path.join(root, "public", ...runtimePath.replace(/^\/+/, "").split("/"));
    return {
      sequence: index + 1,
      item_type: item.item_type,
      item_id: itemId,
      part_id: item.part_id,
      chapter_id: item.chapter_id,
      event_id: item.event_id,
      speaker_id: item.speaker_id,
      preset_voice_id: presetBySpeaker.get(item.speaker_id),
      text: item.text,
      text_sha256: sha256(Buffer.from(item.text, "utf8")),
      seed: seedFor(itemId),
      runtime_path: runtimePath,
      repo_output: repoOutput
    };
  });
  return { plan, voice, audio, batch, rows, gate: gateFor(batchId, voice, audio) };
}

function pythonSource(rows) {
  const payload = rows.map((row) => ({ item_id: row.item_id, text: row.text, preset_voice_id: row.preset_voice_id, seed: row.seed, output: row.attempt_output }));
  return `
import asyncio, json, os
os.environ["CUDA_LAUNCH_BLOCKING"] = "1"
import numpy as np
import soundfile as sf
import torch
from backend.backends.qwen_custom_voice_backend import QwenCustomVoiceBackend
rows = json.loads(${JSON.stringify(JSON.stringify(payload))})
assert torch.cuda.is_available(), "CUDA unavailable"
assert tuple(torch.cuda.get_device_capability(0)) == (7, 5), "unexpected compute capability"
free_bytes, total_bytes = torch.cuda.mem_get_info()
assert free_bytes >= 4800 * 1024 * 1024, "insufficient VRAM"
backend = QwenCustomVoiceBackend(model_size="0.6B")
assert backend._accelerator_dtype() == torch.float32, "Turing must use float32"
results = []
for row in rows:
    os.makedirs(os.path.dirname(row["output"]), exist_ok=True)
    audio, sample_rate = asyncio.run(backend.generate(text=row["text"], voice_prompt={"preset_voice_id": row["preset_voice_id"]}, language="ko", seed=row["seed"], instruct=None))
    samples = np.asarray(audio, dtype=np.float32).reshape(-1)
    assert sample_rate == 24000 and samples.size > 0 and np.isfinite(samples).all(), row["item_id"]
    duration = float(samples.size / sample_rate)
    peak = float(np.max(np.abs(samples)))
    rms = float(np.sqrt(np.mean(np.square(samples))))
    assert 0.25 <= duration <= 45.0 and 1e-5 < peak <= 1.0 and rms > 1e-5, row["item_id"]
    sf.write(row["output"], samples, sample_rate)
    results.append({"item_id": row["item_id"], "bytes": os.path.getsize(row["output"]), "sample_rate": sample_rate, "duration_seconds": duration, "peak": peak, "rms": rms})
backend.unload_model()
print("DONGGROL_BATCH_RESULT=" + json.dumps({"dtype": "float32", "rows": results}, ensure_ascii=False))
`;
}

function runBatch(context) {
  if (!context.gate.open) throw new Error(`batch_gate_closed:${context.gate.reason}`);
  if (!fs.existsSync(python) || !fs.existsSync(modelRoot) || !fs.existsSync(smokePath) || sha256File(smokePath) !== smokeSha256 || readJson(smokePath).pass !== true) {
    throw new Error("cuda_fp32_smoke_or_model_drift");
  }
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "").replace("Z", "Z")}-${sha256(JSON.stringify(context.rows)).slice(0, 10)}`;
  const attemptRoot = path.join(evidenceRoot, context.batch.batch_id, attemptId);
  if (fs.existsSync(attemptRoot)) throw new Error(`attempt_collision:${attemptRoot}`);
  const rows = context.rows.map((row) => ({ ...row, attempt_output: path.join(attemptRoot, path.basename(row.repo_output)) }));
  const collisions = rows.filter((row) => fs.existsSync(row.repo_output));
  if (collisions.length) throw new Error(`repo_output_overwrite_forbidden:${collisions.map((row) => row.item_id).join(",")}`);
  fs.mkdirSync(attemptRoot, { recursive: true });
  const result = spawnSync(python, ["-c", pythonSource(rows)], {
    cwd: voiceboxRoot,
    env: { ...process.env, PYTHONUTF8: "1", CUDA_LAUNCH_BLOCKING: "1", VOICEBOX_QWEN_CUSTOM_0_6B_PATH: modelRoot },
    encoding: "utf8",
    timeout: 3_600_000,
    windowsHide: true,
    maxBuffer: 32 * 1024 * 1024
  });
  const generated = rows.flatMap((row) => {
    if (!fs.existsSync(row.attempt_output)) return [];
    const technical = auditPcm16File(row.attempt_output);
    return [{
      ...row,
      attempt_bytes: technical.metrics.bytes,
      attempt_sha256: technical.metrics.sha256,
      technical_audit: technical
    }];
  });
  const pass = result.status === 0 && generated.length === rows.length && generated.every((row) => row.technical_audit.pass);
  const reportPath = path.join(attemptRoot, "batch-audit.json");
  const p1CanaryAuthority = context.batch.batch_id === "B4_P1_14" ? validateP1CanaryAcceptanceArtifacts(root) : null;
  if (!pass) {
    fs.writeFileSync(reportPath, `${JSON.stringify({ schema: "donggrol.voicebox_batch_attempt.v1", generated_at: new Date().toISOString(), pass: false, state: "failed_closed", batch_id: context.batch.batch_id, gate_authority: p1CanaryAuthority ? { status_sha256: sha256(p1CanaryAuthority.statusBytes), operator_export_sha256: sha256(p1CanaryAuthority.operatorBytes), technical_report_sha256: p1CanaryAuthority.authority.report_sha256, source_manifest_sha256: p1CanaryAuthority.authority.source_manifest_sha256, casting_manifest_sha256: p1CanaryAuthority.authority.casting_manifest_sha256 } : null, exit_code: result.status, stdout: result.stdout, stderr: result.stderr, generated, repo_import_performed: false, automatic_retry_allowed: false, release_go_allowed: false }, null, 2)}\n`, { flag: "wx" });
    throw new Error(`voicebox_batch_failed_closed:${reportPath}`);
  }
  for (const row of generated) {
    fs.mkdirSync(path.dirname(row.repo_output), { recursive: true });
    fs.copyFileSync(row.attempt_output, row.repo_output, fs.constants.COPYFILE_EXCL);
    const repoTechnical = auditPcm16File(row.repo_output, { bytes: row.attempt_bytes, sha256: row.attempt_sha256 });
    if (!repoTechnical.pass) throw new Error(`repo_import_acoustic_or_hash_mismatch:${row.item_id}`);
    row.repo_bytes = repoTechnical.metrics.bytes;
    row.repo_sha256 = repoTechnical.metrics.sha256;
    row.repo_technical_audit = repoTechnical;
  }
  const voice = readJson(voicePath);
  const audio = readJson(audioPath);
  const generatedById = new Map(generated.map((row) => [row.item_id, row]));
  for (const anchor of voice.anchors) {
    const row = generatedById.get(anchor.anchor_id);
    if (!row) continue;
    Object.assign(anchor, { runtime_path: row.runtime_path, generated: true, production_state: "generated_unreviewed", technical_file: { state: "present_unreviewed", bytes: row.repo_bytes, sha256: row.repo_sha256 }, human_listening_approved: false, casting_approved: false, release_approved: false });
  }
  for (const channel of ["voice", "scene_voice"]) {
    for (const binding of audio[channel] ?? []) {
      const row = generatedById.get(binding.asset_id ?? binding.anchor_id ?? binding.cue_id);
      if (!row) continue;
      Object.assign(binding, { runtime_path: row.runtime_path, generated: true, production_state: "generated_unreviewed", technical_file: { state: "present_unreviewed", bytes: row.repo_bytes, sha256: row.repo_sha256 }, human_listening_approved: false, casting_approved: false, release_approved: false });
    }
  }
  voice.human_listening_approved = false;
  voice.casting_approved = false;
  voice.release_approved = false;
  audio.generation_complete = false;
  audio.human_listening_approved = false;
  audio.voice_casting_approved = false;
  audio.release_go_allowed = false;
  fs.writeFileSync(voicePath, `${JSON.stringify(voice, null, 2)}\n`, "utf8");
  fs.writeFileSync(audioPath, `${JSON.stringify(audio, null, 2)}\n`, "utf8");
  fs.writeFileSync(reportPath, `${JSON.stringify({ schema: "donggrol.voicebox_batch_attempt.v1", generated_at: new Date().toISOString(), pass: true, state: "technical_pass_human_review_pending", batch_id: context.batch.batch_id, gate_authority: p1CanaryAuthority ? { status_sha256: sha256(p1CanaryAuthority.statusBytes), operator_export_sha256: sha256(p1CanaryAuthority.operatorBytes), technical_report_sha256: p1CanaryAuthority.authority.report_sha256, source_manifest_sha256: p1CanaryAuthority.authority.source_manifest_sha256, casting_manifest_sha256: p1CanaryAuthority.authority.casting_manifest_sha256 } : null, generated, repo_import_performed: true, human_listening_approved: false, casting_approved: false, release_approved: false, next_batch_allowed: false, automatic_retry_allowed: false, release_go_allowed: false }, null, 2)}\n`, { flag: "wx" });
  console.log(`[voicebox-batch] batch=${context.batch.batch_id} generated=${generated.length} human=false next=false releaseGo=false`);
}

const args = parseArgs(process.argv.slice(2));
if (!args.batchId) throw new Error("--batch is required");
const context = rowsFor(args.batchId);
const collisions = context.rows.filter((row) => fs.existsSync(row.repo_output)).map((row) => row.item_id);
if (args.mode === "self-test") {
  const allowed = new Set(["contract", "acceptance-absent", "gate-closed-must-exit-nonzero", "current-authority"]);
  if (!allowed.has(args.selfTest)) throw new Error(`unknown_self_test:${args.selfTest}`);
  const p1CanaryAcceptance = args.batchId === "B4_P1_14" ? acceptedApr031P1Canary() : null;
  const contractPass = context.rows.length === context.batch.item_ids.length
    && new Set(context.rows.map((row) => row.item_id)).size === context.rows.length
    && context.rows.every((row) => row.text_sha256.length === 64 && /[._]v01\.wav$/u.test(row.runtime_path))
    && collisions.length === 0
    && context.rows.every((row) => {
      const item = context.plan.deliverables.find((candidate) => candidate.item_id === row.item_id);
      return item.human_listening_approved === false && item.casting_approved === false && item.release_approved === false;
    });
  const acceptancePresent = Boolean(p1CanaryAcceptance && p1CanaryAcceptance.invalid !== true);
  let pass = contractPass;
  if (args.selfTest === "acceptance-absent" || args.selfTest === "gate-closed-must-exit-nonzero") pass = args.batchId === "B4_P1_14" && !acceptancePresent && context.gate.open === false;
  if (args.selfTest === "current-authority") {
    const authority = loadP1CanaryAuthority(root);
    pass = authority.rows.length === 2 && authority.rows.every((row) => /^[a-f0-9]{64}$/u.test(row.expected_sha256));
  }
  console.log(JSON.stringify({ schema: "donggrol.voicebox_batch_self_test.v2", pass, case: args.selfTest, contract_pass: contractPass, readiness_open: context.gate.open, batch_id: args.batchId, rows: context.rows.length, gate: context.gate, apr031_p1_canary_acceptance_present: acceptancePresent, collisions, release_go_allowed: false }, null, 2));
  process.exit(pass ? 0 : 1);
}
if (args.mode === "readiness") {
  const pass = context.gate.open === true;
  console.log(JSON.stringify({ schema: "donggrol.voicebox_batch_readiness.v1", pass, batch_id: args.batchId, gate: context.gate, generation_allowed: pass, release_go_allowed: false }, null, 2));
  process.exit(pass ? 0 : 1);
}
if (args.mode === "assert-closed") {
  const pass = context.gate.open === false;
  console.log(JSON.stringify({ schema: "donggrol.voicebox_batch_closed_expectation.v1", pass, batch_id: args.batchId, gate: context.gate, generation_allowed: false, release_go_allowed: false }, null, 2));
  process.exit(pass ? 0 : 1);
}
if (args.mode === "plan") {
  console.log(JSON.stringify({ schema: "donggrol.voicebox_batch_plan.v1", mutation_performed: false, batch_id: args.batchId, rows: context.rows.map(({ text, repo_output, ...row }) => ({ ...row, repo_output: path.relative(root, repo_output).replaceAll(path.sep, "/") })), gate: context.gate, collisions, release_go_allowed: false }, null, 2));
  process.exit(0);
}
if (!args.confirm) throw new Error("--confirm-batch is required with --generate");
runBatch(context);
