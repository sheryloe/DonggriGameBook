import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { auditPcm16File } from "./lib/pcm16-wav-audit.mjs";

const root = process.cwd();
const voiceboxRoot = "F:\\DonggriPlatform_Asset\\tools\\voice\\Voicebox";
const python = path.join(voiceboxRoot, "backend", "venv", "Scripts", "python.exe");
const modelRoot = "E:\\DonggriPlatform_Asset\\models\\voicebox\\qwen3-tts-12hz-0.6b-customvoice\\8f9ebcf8826db6eeb9cdd4caa09d575a7f9ce4bd";
const smokePath = "F:\\DonggriPlatform_Asset\\codex\\logs\\DonggrolGameBook\\20260729-wave12-closeout\\CUDA_MODEL_SMOKE_V3_FP32.json";
const expectedSmokeSha256 = "e1bd590d89e4d8f81ed9b5260e29a705202074c78ac00e848a80f50dbf641fd7";
const voiceManifestPath = path.join(root, "public", "runtime-content", "voice-profiles.json");
const castingPath = path.join(root, "public", "runtime-content", "voicebox-casting-candidates.json");
const repoOutputRoot = path.join(root, "public", "generated", "audio", "tts", "wave12", "p1-canary", "v01");
const evidenceRoot = "F:\\DonggriPlatform_Asset\\codex\\logs\\DonggrolGameBook\\20260806-apr031-p1-closeout\\p1-voicebox-canary";
const reportJsonPath = path.join(root, "docs", "ops", "APR031_P1_VOICEBOX_CANARY.json");
const reportMdPath = path.join(root, "docs", "ops", "APR031_P1_VOICEBOX_CANARY.md");
const expectedModelId = "Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice";
const expectedModelRevision = "8f9ebcf8826db6eeb9cdd4caa09d575a7f9ce4bd";
const canaryIds = [
  "tts_w11_001_yoon_haein_briefing",
  "tts_w11_006_han_somyeong_line_decision",
];

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/u, ""));
}

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function sha256File(file) {
  return sha256(fs.readFileSync(file));
}

function verifyCompletedCanary(rows) {
  if (!fs.existsSync(reportJsonPath)) throw new Error("p1_canary_completion_report_missing");
  const report = readJson(reportJsonPath);
  if (report.schema !== "donggrol.apr031.p1_voicebox_two_line_canary.v1"
    || report.pass !== true
    || report.repo_import_performed !== true
    || report.model_id !== expectedModelId
    || report.model_revision !== expectedModelRevision
    || report.dtype !== "float32"
    || !Array.isArray(report.rows)
    || report.rows.length !== 2) {
    throw new Error("p1_canary_completion_report_invalid");
  }
  const completedById = new Map(report.rows.map((row) => [row.anchor_id, row]));
  for (const row of rows) {
    const completed = completedById.get(row.anchor_id);
    const relativeRepoOutput = path.relative(root, row.repo_output).replaceAll(path.sep, "/");
    if (!completed
      || completed.text_sha256 !== row.text_sha256
      || completed.preset_voice_id !== row.preset_voice_id
      || completed.repo_file?.path !== relativeRepoOutput
      || !fs.existsSync(row.repo_output)
      || completed.repo_file?.bytes !== fs.statSync(row.repo_output).size
      || completed.repo_file?.sha256 !== sha256File(row.repo_output)
      || completed.repo_technical?.pass !== true) {
      throw new Error(`p1_canary_completed_artifact_drift:${row.anchor_id}`);
    }
  }
  return { report_sha256: sha256File(reportJsonPath), completed_count: rows.length };
}

function parseArgs(argv) {
  const args = { mode: "plan", confirm: false, negative: null };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--plan") args.mode = "plan";
    else if (token === "--self-test") args.mode = "self-test";
    else if (token === "--generate") args.mode = "generate";
    else if (token === "--confirm-canary") args.confirm = true;
    else if (token === "--negative") args.negative = argv[++index] ?? null;
    else throw new Error(`Unknown argument: ${token}`);
  }
  return args;
}

function frozenRows(voice, casting) {
  if (voice.schema !== "donggrol.voice_profile_manifest.v1" || voice.anchor_count !== 54) {
    throw new Error("voice_manifest_contract_drift");
  }
  if (voice.tool_contract?.model_id !== expectedModelId || voice.tool_contract?.model_revision !== expectedModelRevision) {
    throw new Error("voice_model_contract_drift");
  }
  const anchorById = new Map(voice.anchors.map((row) => [row.anchor_id, row]));
  const presetBySpeaker = new Map(casting.rows.map((row) => [row.npc_id, row.preset_voice_id]));
  return canaryIds.map((anchorId, index) => {
    const anchor = anchorById.get(anchorId);
    if (!anchor || anchor.part_id !== "P1" || typeof anchor.text !== "string" || anchor.text.trim().length < 10) {
      throw new Error(`p1_canary_anchor_drift:${anchorId}`);
    }
    const presetVoiceId = presetBySpeaker.get(anchor.speaker_id);
    if (typeof presetVoiceId !== "string" || presetVoiceId.length < 2) {
      throw new Error(`p1_canary_casting_missing:${anchorId}`);
    }
    const filename = `${anchorId}.apr031-canary.v01.wav`;
    return {
      sequence: index + 1,
      anchor_id: anchor.anchor_id,
      part_id: anchor.part_id,
      chapter_id: anchor.chapter_id,
      event_id: anchor.event_id,
      speaker_id: anchor.speaker_id,
      speaker_label: anchor.speaker_label,
      preset_voice_id: presetVoiceId,
      text: anchor.text,
      text_sha256: sha256(Buffer.from(anchor.text, "utf8")),
      seed: 2026080601 + index,
      filename,
      repo_output: path.join(repoOutputRoot, filename),
      runtime_path: `/generated/audio/tts/wave12/p1-canary/v01/${filename}`,
    };
  });
}

function preflight(rows, options = {}) {
  const missing = [python, modelRoot, smokePath, voiceManifestPath, castingPath]
    .filter((target) => !fs.existsSync(target));
  if (missing.length > 0) throw new Error(`voicebox_prerequisite_missing:${missing.join("|")}`);
  const smokeHash = options.smokeHash ?? sha256File(smokePath);
  if (smokeHash !== expectedSmokeSha256 || readJson(smokePath).pass !== true) {
    throw new Error("cuda_fp32_smoke_hash_or_status_drift");
  }
  if (rows.length !== 2 || new Set(rows.map((row) => row.anchor_id)).size !== 2) {
    throw new Error("p1_canary_must_be_exactly_two_unique_lines");
  }
  if (rows.some((row) => row.part_id !== "P1") || new Set(rows.map((row) => row.speaker_id)).size !== 2) {
    throw new Error("p1_canary_part_or_casting_diversity_drift");
  }
  const collisions = rows.filter((row) => fs.existsSync(row.repo_output));
  if (collisions.length > 0 && options.allowExactCompleted === true && options.forceCollision !== true) {
    if (collisions.length !== rows.length) throw new Error("p1_canary_partial_repo_collision");
    const completed = verifyCompletedCanary(rows);
    return { smoke_sha256: smokeHash, collision_count: collisions.length, already_completed: true, ...completed };
  }
  if (options.forceCollision === true || collisions.length > 0) {
    throw new Error(`p1_canary_repo_overwrite_forbidden:${collisions.map((row) => row.anchor_id).join("|") || "self-test"}`);
  }
  return { smoke_sha256: smokeHash, collision_count: collisions.length, already_completed: false };
}

function pythonSource(rows) {
  const payload = rows.map((row) => ({
    anchor_id: row.anchor_id,
    text: row.text,
    preset_voice_id: row.preset_voice_id,
    seed: row.seed,
    output: row.attempt_output,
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
assert free_bytes >= 4700 * 1024 * 1024, "insufficient pre-canary VRAM"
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
    sf.write(row["output"], samples, sample_rate, subtype="PCM_16")
    results.append({
        "anchor_id": row["anchor_id"],
        "preset_voice_id": row["preset_voice_id"],
        "bytes": os.path.getsize(row["output"]),
        "sample_rate": sample_rate,
        "duration_seconds": duration,
        "peak": peak,
        "rms": rms,
    })
backend.unload_model()
print("DONGGROL_P1_CANARY_RESULT=" + json.dumps({
    "gpu": torch.cuda.get_device_name(0),
    "capability": list(torch.cuda.get_device_capability(0)),
    "dtype": "float32",
    "pre_free_vram_bytes": int(free_bytes),
    "pre_total_vram_bytes": int(total_bytes),
    "rows": results,
}, ensure_ascii=False))
`;
}

function parseProbe(stdout) {
  const marker = "DONGGROL_P1_CANARY_RESULT=";
  const line = String(stdout ?? "").split(/\r?\n/u).findLast((row) => row.startsWith(marker));
  return line ? JSON.parse(line.slice(marker.length)) : null;
}

function writeStatus(report) {
  fs.mkdirSync(path.dirname(reportJsonPath), { recursive: true });
  fs.writeFileSync(reportJsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  const rows = report.rows ?? [];
  const markdown = [
    "# APR-031 P1 Voicebox Two-Line Canary",
    "",
    `- state: **${report.state}**`,
    `- technical pass: ${report.pass}`,
    `- generated: ${rows.length}/2`,
    `- model: \`${expectedModelId}@${expectedModelRevision}\``,
    "- dtype: `float32` (GTX 1660 Ti / Turing)",
    "- human listening: false",
    "- casting approval: false",
    "- P1 14-line batch allowed: false",
    "",
    "| Anchor | Chapter | Speaker | Preset | Seconds | SHA-256 |",
    "|---|---|---|---|---:|---|",
    ...rows.map((row) => `| ${row.anchor_id} | ${row.chapter_id} | ${row.speaker_label} | ${row.preset_voice_id} | ${row.technical?.metrics?.duration_seconds?.toFixed?.(2) ?? "-"} | ${row.repo_file?.sha256 ?? row.attempt_file?.sha256 ?? "-"} |`),
    "",
    "기술 통과는 사람 청취나 캐스팅 승인이 아니다. 두 파일의 실제 전곡 청취·발음·역할 적합성 승인이 들어오기 전에는 P1 14문장 배치를 실행하지 않는다.",
    "",
  ].join("\n");
  fs.writeFileSync(reportMdPath, markdown, "utf8");
}

function runSelfTest(rows, negative) {
  const allowed = new Set([null, "smoke-hash", "output-collision", "wrong-part", "duplicate-anchor"]);
  if (!allowed.has(negative)) throw new Error(`unknown_negative_case:${negative}`);
  const mutated = structuredClone(rows);
  const options = negative === null ? { allowExactCompleted: true } : {};
  if (negative === "smoke-hash") options.smokeHash = "0".repeat(64);
  else if (negative === "output-collision") options.forceCollision = true;
  else if (negative === "wrong-part") mutated[0].part_id = "P2";
  else if (negative === "duplicate-anchor") mutated[1].anchor_id = mutated[0].anchor_id;
  let rejected = false;
  let reason = null;
  try {
    preflight(mutated, options);
  } catch (error) {
    rejected = true;
    reason = error.message;
  }
  const pass = negative === null ? !rejected : rejected;
  console.log(JSON.stringify({ schema: "donggrol.apr031.p1_voicebox_canary_self_test.v1", pass, case: negative ?? "positive", mutation_rejected: rejected, reason, row_count: rows.length, release_go_allowed: false }, null, 2));
  process.exit(pass ? 0 : 1);
}

function plan(rows) {
  const preflightResult = preflight(rows, { allowExactCompleted: true });
  console.log(JSON.stringify({
    schema: "donggrol.apr031.p1_voicebox_canary_plan.v1",
    mutation_performed: false,
    pass: true,
    model_id: expectedModelId,
    model_revision: expectedModelRevision,
    dtype: "float32",
    preflight: preflightResult,
    rows: rows.map(({ text, repo_output, ...row }) => ({ ...row, repo_output: path.relative(root, repo_output).replaceAll(path.sep, "/") })),
    human_listening_approved: false,
    casting_approved: false,
    p1_batch_14_allowed: false,
    release_go_allowed: false,
  }, null, 2));
}

function generate(rows) {
  const preflightResult = preflight(rows);
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "").replace("Z", "Z")}-${sha256(JSON.stringify(rows.map((row) => row.text_sha256))).slice(0, 10)}`;
  const attemptRoot = path.join(evidenceRoot, attemptId);
  if (fs.existsSync(attemptRoot)) throw new Error(`attempt_collision:${attemptRoot}`);
  fs.mkdirSync(attemptRoot, { recursive: true });
  const attemptRows = rows.map((row) => ({ ...row, attempt_output: path.join(attemptRoot, row.filename) }));
  const result = spawnSync(python, ["-c", pythonSource(attemptRows)], {
    cwd: voiceboxRoot,
    env: {
      ...process.env,
      PYTHONUTF8: "1",
      CUDA_LAUNCH_BLOCKING: "1",
      VOICEBOX_QWEN_CUSTOM_0_6B_PATH: modelRoot,
    },
    encoding: "utf8",
    timeout: 3_600_000,
    windowsHide: true,
    maxBuffer: 32 * 1024 * 1024,
  });
  const probe = parseProbe(result.stdout);
  const generated = attemptRows.flatMap((row) => {
    if (!fs.existsSync(row.attempt_output)) return [];
    const technical = auditPcm16File(row.attempt_output);
    return [{
      ...row,
      attempt_file: {
        path: path.relative(evidenceRoot, row.attempt_output).replaceAll(path.sep, "/"),
        bytes: fs.statSync(row.attempt_output).size,
        sha256: sha256File(row.attempt_output),
      },
      technical,
    }];
  });
  const pass = result.status === 0
    && probe?.dtype === "float32"
    && probe?.rows?.length === 2
    && generated.length === 2
    && generated.every((row) => row.technical.pass === true);

  const baseReport = {
    schema: "donggrol.apr031.p1_voicebox_two_line_canary.v1",
    generated_at: new Date().toISOString(),
    attempt_id: attemptId,
    attempt_root: attemptRoot,
    pass,
    state: pass ? "technical_pass_human_review_pending" : "failed_closed",
    source_manifest_sha256: sha256File(voiceManifestPath),
    casting_manifest_sha256: sha256File(castingPath),
    smoke_sha256: preflightResult.smoke_sha256,
    model_id: expectedModelId,
    model_revision: expectedModelRevision,
    dtype: "float32",
    probe,
    process: { exit_code: result.status, signal: result.signal ?? null, error: result.error?.message ?? null, stdout: result.stdout, stderr: result.stderr },
    rows: generated,
    repo_import_performed: false,
    human_listening_approved: false,
    casting_approved: false,
    p1_batch_14_allowed: false,
    automatic_retry_allowed: false,
    release_go_allowed: false,
  };

  if (!pass) {
    fs.writeFileSync(path.join(attemptRoot, "attempt-report.json"), `${JSON.stringify(baseReport, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
    writeStatus(baseReport);
    throw new Error(`p1_voicebox_canary_failed_closed:${attemptRoot}`);
  }

  for (const row of generated) {
    fs.mkdirSync(path.dirname(row.repo_output), { recursive: true });
    fs.copyFileSync(row.attempt_output, row.repo_output, fs.constants.COPYFILE_EXCL);
    const repoTechnical = auditPcm16File(row.repo_output, { bytes: row.attempt_file.bytes, sha256: row.attempt_file.sha256 });
    if (!repoTechnical.pass) throw new Error(`p1_canary_repo_import_mismatch:${row.anchor_id}`);
    row.repo_file = {
      path: path.relative(root, row.repo_output).replaceAll(path.sep, "/"),
      bytes: fs.statSync(row.repo_output).size,
      sha256: sha256File(row.repo_output),
    };
    row.repo_technical = repoTechnical;
  }
  const report = { ...baseReport, rows: generated, repo_import_performed: true };
  fs.writeFileSync(path.join(attemptRoot, "attempt-report.json"), `${JSON.stringify(report, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
  writeStatus(report);
  console.log(JSON.stringify({ schema: report.schema, pass: true, state: report.state, generated_count: report.rows.length, attempt_root: attemptRoot, report: path.relative(root, reportJsonPath).replaceAll(path.sep, "/"), human_listening_approved: false, casting_approved: false, p1_batch_14_allowed: false, release_go_allowed: false }, null, 2));
}

const args = parseArgs(process.argv.slice(2));
const voice = readJson(voiceManifestPath);
const casting = readJson(castingPath);
const rows = frozenRows(voice, casting);

if (args.mode === "self-test") runSelfTest(rows, args.negative);
else if (args.mode === "plan") plan(rows);
else if (args.mode === "generate") {
  if (args.confirm !== true) throw new Error("--confirm-canary is required with --generate");
  generate(rows);
} else {
  throw new Error(`unsupported_mode:${args.mode}`);
}
