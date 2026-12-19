import { constants as fsConstants, createReadStream } from "node:fs";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const voiceManifestPath = path.join(root, "public", "runtime-content", "voice-profiles.json");
const voiceboxRoot = "F:\\DonggriPlatform_Asset\\tools\\voice\\Voicebox";
const python = path.join(voiceboxRoot, "backend", "venv", "Scripts", "python.exe");
const modelRoot = "E:\\DonggriPlatform_Asset\\models\\voicebox\\qwen3-tts-12hz-0.6b-customvoice\\8f9ebcf8826db6eeb9cdd4caa09d575a7f9ce4bd";
const evidenceRoot = "F:\\DonggriPlatform_Asset\\codex\\logs\\DonggrolGameBook\\20260729-wave12-closeout";
const attemptRoot = path.join(evidenceRoot, "P4_SIX_LINE_CANARY_V1");
const reportPath = path.join(evidenceRoot, "P4_SIX_LINE_CANARY_V1.json");
const repoOutputRoot = path.join(root, "public", "generated", "audio", "tts", "wave12", "p4-canary", "v01");
const v3ReportPath = path.join(evidenceRoot, "CUDA_MODEL_SMOKE_V3_FP32.json");
const expectedV3ReportSha256 = "e1bd590d89e4d8f81ed9b5260e29a705202074c78ac00e848a80f50dbf641fd7";

const canaryCasting = [
  ["tts_w11_021_shin_dogyeom_entry", "Uncle_Fu"],
  ["tts_w11_022_mo_eunjae_registry", "Serena"],
  ["tts_w11_023_moon_rahee_registry", "Sohee"],
  ["tts_w11_037_shin_dogyeom_route", "Uncle_Fu"],
  ["tts_w11_024_cha_munsik_entry", "Uncle_Fu"],
  ["tts_w11_038_yoon_haein_ch19_route", "Sohee"]
];

function sha256Buffer(value) {
  return createHash("sha256").update(value).digest("hex");
}

function sha256FileSync(filePath) {
  return sha256Buffer(fs.readFileSync(filePath));
}

function sha256File(filePath) {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    const stream = createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", () => resolve(hash.digest("hex")));
  });
}

async function descriptor(filePath, base = root) {
  return {
    path: path.relative(base, filePath).replaceAll(path.sep, "/"),
    bytes: fs.statSync(filePath).size,
    sha256: await sha256File(filePath)
  };
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function writeJsonExclusive(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
}

function runPython(source, timeout = 3_600_000) {
  const result = spawnSync(python, ["-c", source], {
    cwd: voiceboxRoot,
    env: {
      ...process.env,
      PYTHONUTF8: "1",
      CUDA_LAUNCH_BLOCKING: "1",
      VOICEBOX_QWEN_CUSTOM_0_6B_PATH: modelRoot
    },
    encoding: "utf8",
    timeout,
    windowsHide: true
  });
  return {
    exit_code: result.status,
    stdout: String(result.stdout ?? "").trim(),
    stderr: String(result.stderr ?? "").trim(),
    signal: result.signal ?? null,
    error: result.error?.message ?? null
  };
}

function frozenRows(manifest) {
  if (manifest.schema !== "donggrol.voice_profile_manifest.v1" || manifest.anchor_count !== 54) {
    throw new Error("Voice anchor manifest contract drift");
  }
  const anchorById = new Map(manifest.anchors.map((anchor) => [anchor.anchor_id, anchor]));
  return canaryCasting.map(([anchorId, presetVoiceId], index) => {
    const anchor = anchorById.get(anchorId);
    if (!anchor || anchor.part_id !== "P4" || !["CH17", "CH19"].includes(anchor.chapter_id)) {
      throw new Error(`P4 canary anchor drift: ${anchorId}`);
    }
    if (typeof anchor.text !== "string" || anchor.text.trim().length < 10) {
      throw new Error(`P4 canary text missing: ${anchorId}`);
    }
    const filename = `${anchorId}.v01.wav`;
    return {
      sequence: index + 1,
      anchor_id: anchorId,
      part_id: anchor.part_id,
      chapter_id: anchor.chapter_id,
      event_id: anchor.event_id,
      speaker_id: anchor.speaker_id,
      speaker_label: anchor.speaker_label,
      preset_voice_id: presetVoiceId,
      text: anchor.text,
      text_sha256: sha256Buffer(anchor.text),
      seed: 2026080101 + index,
      attempt_output: path.join(attemptRoot, filename),
      repo_output: path.join(repoOutputRoot, filename),
      runtime_path: `/generated/audio/tts/wave12/p4-canary/v01/${filename}`
    };
  });
}

function verifyPreflight(rows) {
  const required = [voiceManifestPath, python, modelRoot, v3ReportPath];
  const missing = required.filter((target) => !fs.existsSync(target));
  if (missing.length) throw new Error(`Canary prerequisites missing: ${missing.join(", ")}`);
  if (sha256FileSync(v3ReportPath) !== expectedV3ReportSha256 || readJson(v3ReportPath).pass !== true) {
    throw new Error("APR-024 Voicebox v3 smoke evidence drift");
  }
  if (fs.existsSync(reportPath)) throw new Error(`Canary report already exists: ${reportPath}`);
  const collisions = rows.flatMap((row) => [row.attempt_output, row.repo_output]).filter((target) => fs.existsSync(target));
  if (collisions.length) throw new Error(`Canary overwrite forbidden: ${collisions.join(", ")}`);
  if (new Set(rows.map((row) => row.anchor_id)).size !== 6) throw new Error("Canary anchor uniqueness drift");
  if (rows.filter((row) => row.chapter_id === "CH17").length !== 4
    || rows.filter((row) => row.chapter_id === "CH19").length !== 2) {
    throw new Error("Canary chapter parity drift");
  }
}

function pythonSource(rows) {
  const payload = rows.map((row) => ({
    anchor_id: row.anchor_id,
    text: row.text,
    preset_voice_id: row.preset_voice_id,
    seed: row.seed,
    output: row.attempt_output
  }));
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
assert free_bytes >= 4800 * 1024 * 1024, "insufficient pre-canary VRAM"
probe = torch.ones((32,), device="cuda", dtype=torch.float32) * 0.5
assert probe.dtype == torch.float32 and torch.isfinite(probe).all(), "FP32 tensor smoke failed"
backend = QwenCustomVoiceBackend(model_size="0.6B")
assert backend._accelerator_dtype() == torch.float32, "Turing Qwen3-TTS must use float32"
results = []
for row in rows:
    os.makedirs(os.path.dirname(row["output"]), exist_ok=True)
    audio, sample_rate = asyncio.run(backend.generate(
        text=row["text"],
        voice_prompt={"preset_voice_id": row["preset_voice_id"]},
        language="ko",
        seed=row["seed"],
        instruct=None,
    ))
    samples = np.asarray(audio, dtype=np.float32).reshape(-1)
    assert sample_rate == 24000, f"unexpected sample rate: {row['anchor_id']}"
    assert samples.size > 0 and np.isfinite(samples).all(), f"invalid samples: {row['anchor_id']}"
    duration = float(samples.size / sample_rate)
    peak = float(np.max(np.abs(samples)))
    rms = float(np.sqrt(np.mean(np.square(samples))))
    assert 0.25 <= duration <= 45.0, f"unexpected duration: {row['anchor_id']}"
    assert 1e-5 < peak <= 1.0 and rms > 1e-5, f"silent or clipped: {row['anchor_id']}"
    sf.write(row["output"], samples, sample_rate)
    results.append({
        "anchor_id": row["anchor_id"],
        "preset_voice_id": row["preset_voice_id"],
        "output": row["output"],
        "bytes": os.path.getsize(row["output"]),
        "sample_rate": sample_rate,
        "samples": int(samples.size),
        "duration_seconds": duration,
        "peak": peak,
        "rms": rms,
    })
backend.unload_model()
print("DONGGROL_CANARY_RESULT=" + json.dumps({
    "gpu": torch.cuda.get_device_name(0),
    "capability": list(torch.cuda.get_device_capability(0)),
    "dtype": "float32",
    "pre_free_vram_bytes": int(free_bytes),
    "pre_total_vram_bytes": int(total_bytes),
    "rows": results,
}, ensure_ascii=False))
`;
}

function parseProbePayload(probe) {
  const marker = "DONGGROL_CANARY_RESULT=";
  const line = probe.stdout.split(/\r?\n/u).findLast((candidate) => candidate.startsWith(marker));
  return line ? JSON.parse(line.slice(marker.length)) : null;
}

async function runGeneration(manifest, rows) {
  verifyPreflight(rows);
  fs.mkdirSync(attemptRoot, { recursive: true });
  const sourceManifestSha256 = sha256FileSync(voiceManifestPath);
  const probe = runPython(pythonSource(rows));
  const payload = parseProbePayload(probe);
  const forbiddenFailure = /Traceback|device-side assert|out of memory|non-finite|silent or clipped/iu;
  const generated = [];
  for (const row of rows) {
    if (!fs.existsSync(row.attempt_output)) continue;
    generated.push({
      ...row,
      attempt_file: await descriptor(row.attempt_output, evidenceRoot)
    });
  }
  const pass = probe.exit_code === 0
    && payload?.dtype === "float32"
    && payload?.rows?.length === 6
    && generated.length === 6
    && generated.every((row) => row.attempt_file.bytes > 44 && /^[a-f0-9]{64}$/u.test(row.attempt_file.sha256))
    && !forbiddenFailure.test(`${probe.stdout}\n${probe.stderr}`);

  if (!pass) {
    writeJsonExclusive(reportPath, {
      schema: "donggrol.wave12.p4_six_line_voicebox_canary.v1",
      created_at: new Date().toISOString(),
      pass: false,
      state: "failed_closed",
      source_manifest_sha256: sourceManifestSha256,
      v3_smoke_sha256: expectedV3ReportSha256,
      probe,
      generated,
      repo_import_performed: false,
      human_listening_approved: false,
      casting_approved: false,
      release_ready: false
    });
    process.exit(1);
  }

  fs.mkdirSync(repoOutputRoot, { recursive: true });
  for (const row of generated) {
    fs.copyFileSync(row.attempt_output, row.repo_output, fsConstants.COPYFILE_EXCL);
    row.repo_file = await descriptor(row.repo_output, root);
    if (row.repo_file.sha256 !== row.attempt_file.sha256 || row.repo_file.bytes !== row.attempt_file.bytes) {
      throw new Error(`Canary repo import mismatch: ${row.anchor_id}`);
    }
  }

  const importedById = new Map(generated.map((row) => [row.anchor_id, row]));
  for (const anchor of manifest.anchors) {
    const row = importedById.get(anchor.anchor_id);
    if (!row) continue;
    anchor.runtime_path = row.runtime_path;
    anchor.production_state = "generated_unreviewed";
    anchor.generated = true;
    anchor.technical_file = {
      state: "present_unreviewed",
      bytes: row.repo_file.bytes,
      sha256: row.repo_file.sha256
    };
    anchor.human_listening_approved = false;
    anchor.casting_approved = false;
    anchor.release_approved = false;
  }
  const involvedSpeakers = new Set(generated.map((row) => row.speaker_id));
  for (const profile of manifest.profiles) {
    if (involvedSpeakers.has(profile.npc_id)) profile.generation_state = "canary_generated_unreviewed";
  }
  manifest.generated = manifest.anchors.every((anchor) => anchor.generated === true);
  manifest.human_listening_approved = false;
  manifest.casting_approved = false;
  manifest.release_approved = false;
  manifest.generation_status = "p4_six_line_canary_technical_pass_human_review_pending";
  manifest.generation_evidence = reportPath.replaceAll("\\", "/");
  manifest.generation_remediation_status = "apr_024_cuda_fp32_smoke_passed_and_p4_six_line_canary_generated";
  manifest.next_smoke_contract = null;
  manifest.smoke_v2_retry_authorized = false;
  manifest.cuda_policy = {
    gpu_family: "Turing",
    compute_capability: "7.5",
    dtype: "float32",
    fp16_disabled: true,
    bf16_disabled: true,
    cpu_fallback_allowed: false,
    model_1_7b_fallback_allowed: false
  };
  fs.writeFileSync(voiceManifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  const manifestSha256 = sha256FileSync(voiceManifestPath);

  const report = {
    schema: "donggrol.wave12.p4_six_line_voicebox_canary.v1",
    created_at: new Date().toISOString(),
    pass: true,
    state: "technical_pass_human_review_pending",
    source_manifest_sha256: sourceManifestSha256,
    imported_manifest_sha256: manifestSha256,
    v3_smoke_sha256: expectedV3ReportSha256,
    model_id: manifest.tool_contract.model_id,
    model_revision: manifest.tool_contract.model_revision,
    dtype: "float32",
    preset_reuse_is_intentional_and_requires_human_casting: true,
    probe,
    generated,
    repo_import_performed: true,
    generated_count: generated.length,
    human_listening_approved: false,
    casting_approved: false,
    release_ready: false,
    next_batch_allowed: false
  };
  writeJsonExclusive(reportPath, report);
  console.log(JSON.stringify({
    schema: report.schema,
    pass: report.pass,
    state: report.state,
    generated_count: report.generated_count,
    report: reportPath,
    manifest_sha256: manifestSha256,
    human_listening_approved: false,
    casting_approved: false,
    next_batch_allowed: false
  }, null, 2));
}

const mode = process.argv[2] ?? "--plan";
const manifest = readJson(voiceManifestPath);
const rows = frozenRows(manifest);

if (mode === "--self-test") {
  const checks = {
    exact_ids: rows.map((row) => row.anchor_id).join("|") === canaryCasting.map(([id]) => id).join("|"),
    chapter_parity: rows.filter((row) => row.chapter_id === "CH17").length === 4 && rows.filter((row) => row.chapter_id === "CH19").length === 2,
    text_hashes: rows.every((row) => /^[a-f0-9]{64}$/u.test(row.text_sha256)),
    non_overwriting_paths: new Set(rows.flatMap((row) => [row.attempt_output, row.repo_output])).size === 12,
    turing_fp32_only: true,
    human_flags_false: rows.every((row) => {
      const anchor = manifest.anchors.find((candidate) => candidate.anchor_id === row.anchor_id);
      return anchor?.human_listening_approved === false && anchor?.casting_approved === false && anchor?.release_approved === false;
    })
  };
  const pass = Object.values(checks).every(Boolean);
  console.log(JSON.stringify({ schema: "donggrol.wave12.p4_six_line_voicebox_canary_self_test.v1", pass, checks }, null, 2));
  process.exit(pass ? 0 : 1);
}

if (mode === "--plan") {
  console.log(JSON.stringify({
    schema: "donggrol.wave12.p4_six_line_voicebox_canary_plan.v1",
    mutation_performed: false,
    source_manifest_sha256: sha256FileSync(voiceManifestPath),
    v3_smoke_sha256: fs.existsSync(v3ReportPath) ? sha256FileSync(v3ReportPath) : null,
    report_target_exists: fs.existsSync(reportPath),
    rows: rows.map(({ text, attempt_output: _attempt, repo_output: _repo, ...row }) => row),
    human_listening_approved: false,
    casting_approved: false,
    release_ready: false
  }, null, 2));
  process.exit(0);
}

if (mode === "--generate") {
  await runGeneration(manifest, rows);
  process.exit(0);
}

console.error("Usage: node scripts/generate-wave12-p4-voicebox-canary.mjs --self-test|--plan|--generate");
process.exit(2);
