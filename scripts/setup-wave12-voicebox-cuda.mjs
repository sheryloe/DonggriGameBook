import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const voiceboxRoot = "F:\\DonggriPlatform_Asset\\tools\\voice\\Voicebox";
const python = path.join(voiceboxRoot, "backend", "venv", "Scripts", "python.exe");
const evidenceRoot = "F:\\DonggriPlatform_Asset\\codex\\logs\\DonggrolGameBook\\20260729-wave12-closeout";
const wheelRoot = path.join(evidenceRoot, "cuda-wheels");
const modelRoot = "E:\\DonggriPlatform_Asset\\models\\voicebox\\qwen3-tts-12hz-0.6b-customvoice\\8f9ebcf8826db6eeb9cdd4caa09d575a7f9ce4bd";
const modelId = "Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice";
const revision = "8f9ebcf8826db6eeb9cdd4caa09d575a7f9ce4bd";
const expectedModelWeightSha = "bc3c7e785eb961179c25450d1acff03f839e0002f2f3a5aeb67b5735c0fa2adb";
const expectedTokenizerModelSha = "836b7b357f5ea43e889936a3709af68dfe3751881acefe4ecf0dbd30ba571258";
const packages = [
  "torch==2.11.0+cu128",
  "torchvision==0.26.0+cu128",
  "torchaudio==2.11.0+cu128"
];

function sha256File(filePath) {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    const stream = fs.createReadStream(filePath);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("error", reject);
    stream.on("end", () => resolve(hash.digest("hex")));
  });
}

async function descriptor(filePath, root = path.dirname(filePath)) {
  return {
    path: path.relative(root, filePath).replaceAll(path.sep, "/"),
    bytes: fs.statSync(filePath).size,
    sha256: await sha256File(filePath)
  };
}

function runPython(source, timeout = 30_000) {
  const result = spawnSync(python, ["-c", source], {
    cwd: voiceboxRoot,
    env: {
      ...process.env,
      PYTHONUTF8: "1",
      PIP_NO_CACHE_DIR: "1",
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

function writeJson(filename, value) {
  fs.mkdirSync(evidenceRoot, { recursive: true });
  fs.writeFileSync(path.join(evidenceRoot, filename), `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

async function verifyWheelManifest() {
  const manifestPath = path.join(evidenceRoot, "CUDA_WHEEL_MANIFEST.json");
  if (!fs.existsSync(manifestPath)) throw new Error(`Missing wheel manifest: ${manifestPath}`);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  if (manifest.schema !== "donggrol.wave12.cuda_wheel_manifest.v1"
    || manifest.wheel_root !== wheelRoot
    || JSON.stringify(manifest.requested_packages) !== JSON.stringify(packages)
    || manifest.files?.length !== 3) {
    throw new Error("Frozen CUDA wheel manifest contract drift");
  }
  const actual = await Promise.all(manifest.files.map(async (entry) => {
    const absolute = path.join(wheelRoot, entry.path);
    if (!fs.existsSync(absolute)) throw new Error(`Frozen CUDA wheel missing: ${absolute}`);
    return descriptor(absolute, wheelRoot);
  }));
  if (JSON.stringify(actual) !== JSON.stringify(manifest.files)) {
    throw new Error("Frozen CUDA wheel bytes or SHA256 drift");
  }
  for (const prefix of [
    "torch-2.11.0+cu128",
    "torchaudio-2.11.0+cu128",
    "torchvision-0.26.0+cu128"
  ]) {
    if (!manifest.files.some((entry) => entry.path.toLowerCase().startsWith(prefix))) {
      throw new Error(`Frozen CUDA wheel filename drift: ${prefix}`);
    }
  }
  return { manifest_path: manifestPath, files: actual };
}

if (process.argv.includes("--self-test")) {
  const batPath = path.join(process.cwd(), "scripts", "setup-wave12-voicebox-cuda.bat");
  const bat = fs.readFileSync(batPath);
  const text = bat.toString("utf8");
  const checks = {
    drive_boundaries: voiceboxRoot.startsWith("F:\\")
      && evidenceRoot.startsWith("F:\\")
      && modelRoot.startsWith("E:\\")
      && process.cwd().startsWith("G:\\")
      && ![voiceboxRoot, evidenceRoot, modelRoot, process.cwd()].some((value) => value.startsWith("D:\\")),
    package_contract: packages.join("|")
      === "torch==2.11.0+cu128|torchvision==0.26.0+cu128|torchaudio==2.11.0+cu128",
    crlf_only: bat.includes(Buffer.from("\r\n")) && !bat.toString("binary").replaceAll("\r\n", "").includes("\n"),
    labels_present: [":self_test", ":usage", ":confirm_error", ":missing_helper", ":missing_python", ":mkdir_error", ":failed_popd"]
      .every((label) => text.includes(label)),
    confirmation_literal: text.includes("APPLY_APR_022_QWEN06B_CUDA_FP16"),
    preinstall_hash_gate: text.includes("--verify-wheel-manifest"),
    postinstall_version_gate: text.includes("--verify-installed-wheels")
  };
  const pass = Object.values(checks).every(Boolean);
  console.log(JSON.stringify({
    schema: "donggrol.wave12.voicebox_cuda_self_test.v1",
    pass,
    mutation_performed: false,
    checks
  }, null, 2));
  process.exit(pass ? 0 : 1);
}

if (process.argv.includes("--wheel-plan")) {
  console.log(JSON.stringify({
    schema: "donggrol.wave12.cuda_wheel_plan.v1",
    index_url: "https://download.pytorch.org/whl/cu128",
    python,
    wheel_root: wheelRoot,
    packages,
    install_policy: "download-then-hash-freeze-before-install",
    global_path_modified: false
  }, null, 2));
  process.exit(0);
}

if (process.argv.includes("--write-wheel-manifest")) {
  if (!fs.existsSync(wheelRoot)) throw new Error(`Missing wheel root: ${wheelRoot}`);
  const files = fs.readdirSync(wheelRoot)
    .filter((name) => name.toLowerCase().endsWith(".whl"))
    .sort()
    .map((name) => path.join(wheelRoot, name));
  for (const expected of ["torch-2.11.0+cu128", "torchvision-0.26.0+cu128", "torchaudio-2.11.0+cu128"]) {
    if (!files.some((file) => path.basename(file).toLowerCase().startsWith(expected))) {
      throw new Error(`Missing expected CUDA wheel: ${expected}`);
    }
  }
  const manifest = {
    schema: "donggrol.wave12.cuda_wheel_manifest.v1",
    created_at: new Date().toISOString(),
    index_url: "https://download.pytorch.org/whl/cu128",
    python,
    wheel_root: wheelRoot,
    requested_packages: packages,
    files: await Promise.all(files.map((file) => descriptor(file, wheelRoot))),
    install_approved: true,
    installed: false,
    global_path_modified: false
  };
  writeJson("CUDA_WHEEL_MANIFEST.json", manifest);
  console.log(JSON.stringify(manifest, null, 2));
  process.exit(0);
}

if (process.argv.includes("--verify-wheel-manifest")) {
  const verified = await verifyWheelManifest();
  const report = {
    schema: "donggrol.wave12.cuda_wheel_manifest_verification.v1",
    created_at: new Date().toISOString(),
    pass: true,
    ...verified,
    install_performed: false,
    global_path_modified: false
  };
  writeJson("CUDA_WHEEL_MANIFEST_VERIFY.json", report);
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

if (process.argv.includes("--verify-installed-wheels")) {
  const verified = await verifyWheelManifest();
  const probe = runPython(`
import json, torch, torchaudio, torchvision
print(json.dumps({
  "torch": torch.__version__,
  "torchaudio": torchaudio.__version__,
  "torchvision": torchvision.__version__,
  "cuda_available": torch.cuda.is_available(),
  "cuda_version": torch.version.cuda,
}, ensure_ascii=False))
`);
  const pass = probe.exit_code === 0
    && probe.stdout.includes('"torch": "2.11.0+cu128"')
    && probe.stdout.includes('"torchaudio": "2.11.0+cu128"')
    && probe.stdout.includes('"torchvision": "0.26.0+cu128"')
    && probe.stdout.includes('"cuda_available": true');
  const report = {
    schema: "donggrol.wave12.cuda_wheel_install_verification.v1",
    created_at: new Date().toISOString(),
    pass,
    frozen_manifest: verified,
    probe,
    global_path_modified: false
  };
  writeJson("CUDA_WHEEL_INSTALL_VERIFY.json", report);
  console.log(JSON.stringify(report, null, 2));
  process.exit(pass ? 0 : 1);
}

if (process.argv.includes("--doctor")) {
  const probe = runPython(`
import json, torch
from backend.backends.qwen_custom_voice_backend import QwenCustomVoiceBackend
b = QwenCustomVoiceBackend(model_size="0.6B")
payload = {
  "torch": torch.__version__,
  "cuda_available": torch.cuda.is_available(),
  "cuda_version": torch.version.cuda,
  "device": b.device,
  "model_path": b._get_model_path("0.6B"),
  "model_path_exists": __import__("os").path.isdir(b._get_model_path("0.6B")),
}
if torch.cuda.is_available():
  payload["gpu"] = torch.cuda.get_device_name(0)
  payload["capability"] = list(torch.cuda.get_device_capability(0))
  payload["selected_dtype"] = str(b._accelerator_dtype())
print(json.dumps(payload, ensure_ascii=False))
`, 120_000);
  const report = {
    schema: "donggrol.wave12.voicebox_cuda_doctor.v1",
    created_at: new Date().toISOString(),
    voicebox_root: voiceboxRoot,
    model_root: modelRoot,
    probe,
    ready: probe.exit_code === 0
      && probe.stdout.includes('"cuda_available": true')
      && probe.stdout.includes('"capability": [7, 5]')
      && probe.stdout.includes('"selected_dtype": "torch.float32"')
      && probe.stdout.includes('"model_path_exists": true'),
    generation_performed: false,
    human_listening_approved: false,
    release_ready: false
  };
  writeJson("CUDA_DOCTOR.json", report);
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.ready ? 0 : 1);
}

if (process.argv.includes("--download-model")) {
  fs.mkdirSync(path.dirname(modelRoot), { recursive: true });
  const source = `
from huggingface_hub import snapshot_download
snapshot_download(
  repo_id=${JSON.stringify(modelId)},
  revision=${JSON.stringify(revision)},
  local_dir=${JSON.stringify(modelRoot)},
)
print(${JSON.stringify(modelRoot)})
`;
  const result = runPython(source, 3_600_000);
  writeJson("MODEL_DOWNLOAD_STATUS.json", {
    schema: "donggrol.wave12.model_download_status.v1",
    created_at: new Date().toISOString(),
    model_id: modelId,
    revision,
    model_root: modelRoot,
    result,
    complete: result.exit_code === 0,
    generation_performed: false,
    human_listening_approved: false,
    release_ready: false
  });
  console.log(JSON.stringify(result, null, 2));
  process.exit(result.exit_code ?? 1);
}

if (process.argv.includes("--write-model-manifest")) {
  if (!fs.existsSync(modelRoot)) throw new Error(`Missing model root: ${modelRoot}`);
  const files = [];
  const visit = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) visit(absolute);
      else if (entry.isFile()) files.push(absolute);
    }
  };
  visit(modelRoot);
  const descriptors = await Promise.all(files.sort().map((file) => descriptor(file, modelRoot)));
  const weight = descriptors.find((file) => file.path === "model.safetensors");
  if (!weight || weight.sha256 !== expectedModelWeightSha) {
    throw new Error(`Pinned model weight hash mismatch: ${weight?.sha256 ?? "missing"}`);
  }
  const tokenizer = descriptors.find((file) => file.path === "speech_tokenizer/model.safetensors");
  if (!tokenizer || tokenizer.sha256 !== expectedTokenizerModelSha) {
    throw new Error(`Pinned speech tokenizer hash mismatch: ${tokenizer?.sha256 ?? "missing"}`);
  }
  for (const requiredPath of [
    "config.json",
    "generation_config.json",
    "preprocessor_config.json",
    "tokenizer_config.json",
    "speech_tokenizer/config.json",
    "speech_tokenizer/configuration.json",
    "speech_tokenizer/preprocessor_config.json",
    "speech_tokenizer/model.safetensors"
  ]) {
    if (!descriptors.some((file) => file.path === requiredPath)) {
      throw new Error(`Pinned model file missing: ${requiredPath}`);
    }
  }
  const manifest = {
    schema: "donggrol.wave12.qwen_custom_voice_model_manifest.v1",
    created_at: new Date().toISOString(),
    model_id: modelId,
    revision,
    license: "Apache-2.0",
    model_root: modelRoot,
    file_count: descriptors.length,
    total_bytes: descriptors.reduce((sum, file) => sum + file.bytes, 0),
    files: descriptors,
    expected_model_weight_sha256: expectedModelWeightSha,
    expected_speech_tokenizer_sha256: expectedTokenizerModelSha,
    exact_revision_verified: true,
    generation_performed: false,
    human_listening_approved: false,
    release_ready: false
  };
  writeJson("MODEL_MANIFEST.json", manifest);
  console.log(JSON.stringify({ ...manifest, files: `[${manifest.file_count} descriptors]` }, null, 2));
  process.exit(0);
}

if (process.argv.includes("--smoke-v2")) {
  const output = path.join(evidenceRoot, "qwen-0.6b-cuda-fp16-smoke-v2.wav");
  const probe = runPython(`
import asyncio, json, os, soundfile as sf, torch
import numpy as np
from backend.backends.qwen_custom_voice_backend import QwenCustomVoiceBackend
assert torch.cuda.is_available(), "CUDA unavailable"
assert tuple(torch.cuda.get_device_capability(0)) == (7, 5), "unexpected compute capability"
fp16_probe = torch.ones((32,), device="cuda", dtype=torch.float16) * 0.5
assert fp16_probe.dtype == torch.float16 and torch.isfinite(fp16_probe).all(), "FP16 tensor smoke failed"
b = QwenCustomVoiceBackend(model_size="0.6B")
assert b._accelerator_dtype() == torch.float16, "Turing must use float16"
audio, sample_rate = asyncio.run(b.generate(
  text="문이 닫히기 전에 명부와 실제 인원을 다시 맞춰.",
  voice_prompt={"preset_voice_id": "Sohee"},
  language="ko",
  seed=20260729,
  instruct="긴박하지만 또렷하고 절제된 한국어 현장 지휘 목소리",
))
samples = np.asarray(audio, dtype=np.float32).reshape(-1)
assert samples.size > 0, "empty audio"
assert np.isfinite(samples).all(), "non-finite audio"
duration_seconds = float(samples.size / sample_rate)
peak = float(np.max(np.abs(samples)))
rms = float(np.sqrt(np.mean(np.square(samples))))
assert 0.25 <= duration_seconds <= 30.0, "unexpected audio duration"
assert peak > 1e-4 and rms > 1e-5, "silent audio"
sf.write(${JSON.stringify(output)}, samples, sample_rate)
b.unload_model()
print(json.dumps({
  "output": ${JSON.stringify(output)},
  "bytes": os.path.getsize(${JSON.stringify(output)}),
  "sample_rate": sample_rate,
  "samples": int(samples.size),
  "duration_seconds": duration_seconds,
  "peak": peak,
  "rms": rms,
  "gpu": torch.cuda.get_device_name(0),
  "capability": list(torch.cuda.get_device_capability(0)),
  "dtype": "float16",
}, ensure_ascii=False))
`, 3_600_000);
  const report = {
    schema: "donggrol.wave12.qwen_cuda_fp16_smoke.v2",
    created_at: new Date().toISOString(),
    corrected_utf8_korean_input: true,
    fp16_tensor_required: true,
    probe,
    output: fs.existsSync(output) ? await descriptor(output, evidenceRoot) : null,
    pass: probe.exit_code === 0
      && fs.existsSync(output)
      && fs.statSync(output).size > 44
      && probe.stdout.includes('"dtype": "float16"')
      && probe.stdout.includes('"duration_seconds"')
      && probe.stdout.includes('"rms"'),
    human_listening_approved: false,
    casting_approved: false,
    release_ready: false
  };
  writeJson("CUDA_MODEL_SMOKE_V2.json", report);
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.pass ? 0 : 1);
}

if (process.argv.includes("--smoke-v3-fp32")) {
  const output = path.join(evidenceRoot, "qwen-0.6b-cuda-fp32-smoke-v3.wav");
  const reportPath = path.join(evidenceRoot, "CUDA_MODEL_SMOKE_V3_FP32.json");
  if (fs.existsSync(output) || fs.existsSync(reportPath)) {
    throw new Error("V3 FP32 smoke targets already exist; overwrite is forbidden");
  }
  const probe = runPython(`
import os
os.environ["CUDA_LAUNCH_BLOCKING"] = "1"
import asyncio, json, soundfile as sf, torch
import numpy as np
from backend.backends.qwen_custom_voice_backend import QwenCustomVoiceBackend
assert torch.cuda.is_available(), "CUDA unavailable"
assert tuple(torch.cuda.get_device_capability(0)) == (7, 5), "unexpected compute capability"
free_bytes, total_bytes = torch.cuda.mem_get_info()
assert free_bytes >= 4800 * 1024 * 1024, "insufficient pre-smoke VRAM"
fp32_probe = torch.ones((32,), device="cuda", dtype=torch.float32) * 0.5
assert fp32_probe.dtype == torch.float32 and torch.isfinite(fp32_probe).all(), "FP32 tensor smoke failed"
b = QwenCustomVoiceBackend(model_size="0.6B")
assert b._accelerator_dtype() == torch.float32, "Turing Qwen3-TTS must use float32"
audio, sample_rate = asyncio.run(b.generate(
  text="문이 닫히기 전에 명부와 실제 인원을 다시 맞춰.",
  voice_prompt={"preset_voice_id": "Sohee"},
  language="ko",
  seed=20260730,
  instruct=None,
))
samples = np.asarray(audio, dtype=np.float32).reshape(-1)
assert samples.size > 0, "empty audio"
assert np.isfinite(samples).all(), "non-finite audio"
duration_seconds = float(samples.size / sample_rate)
peak = float(np.max(np.abs(samples)))
rms = float(np.sqrt(np.mean(np.square(samples))))
assert sample_rate == 24000, "unexpected sample rate"
assert 0.25 <= duration_seconds <= 30.0, "unexpected audio duration"
assert 1e-5 < peak <= 1.0 and rms > 1e-5, "silent or clipped audio"
sf.write(${JSON.stringify(output)}, samples, sample_rate)
b.unload_model()
print(json.dumps({
  "output": ${JSON.stringify(output)},
  "bytes": os.path.getsize(${JSON.stringify(output)}),
  "sample_rate": sample_rate,
  "samples": int(samples.size),
  "duration_seconds": duration_seconds,
  "peak": peak,
  "rms": rms,
  "gpu": torch.cuda.get_device_name(0),
  "capability": list(torch.cuda.get_device_capability(0)),
  "dtype": "float32",
  "pre_free_vram_bytes": int(free_bytes),
  "pre_total_vram_bytes": int(total_bytes),
}, ensure_ascii=False))
`, 3_600_000);
  const forbiddenFailure = /Traceback|device-side assert|out of memory|non-finite/i;
  const report = {
    schema: "donggrol.wave12.qwen_cuda_fp32_smoke.v3",
    created_at: new Date().toISOString(),
    turing_fp16_disabled: true,
    cuda_launch_blocking: true,
    corrected_utf8_korean_input: true,
    instruct_omitted_for_0_6b: true,
    fp32_tensor_required: true,
    probe,
    output: fs.existsSync(output) ? await descriptor(output, evidenceRoot) : null,
    pass: probe.exit_code === 0
      && fs.existsSync(output)
      && fs.statSync(output).size > 44
      && probe.stdout.includes('"dtype": "float32"')
      && probe.stdout.includes('"sample_rate": 24000')
      && probe.stdout.includes('"duration_seconds"')
      && probe.stdout.includes('"rms"')
      && !forbiddenFailure.test(`${probe.stdout}\n${probe.stderr}`),
    human_listening_approved: false,
    casting_approved: false,
    release_ready: false
  };
  writeJson("CUDA_MODEL_SMOKE_V3_FP32.json", report);
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.pass ? 0 : 1);
}

if (process.argv.includes("--smoke-legacy-disabled")) {
  const output = path.join(evidenceRoot, "qwen-0.6b-cuda-fp16-smoke.wav");
  const probe = runPython(`
import asyncio, json, os, soundfile as sf, torch
from backend.backends.qwen_custom_voice_backend import QwenCustomVoiceBackend
assert torch.cuda.is_available(), "CUDA unavailable"
assert tuple(torch.cuda.get_device_capability(0)) == (7, 5), "unexpected compute capability"
b = QwenCustomVoiceBackend(model_size="0.6B")
assert b._accelerator_dtype() == torch.float16, "Turing must use float16"
audio, sample_rate = asyncio.run(b.generate(
  text="문이 닫히기 전에 명부와 실제 인원을 다시 맞춰.",
  voice_prompt={"preset_voice_id": "Sohee"},
  language="ko",
  seed=20260729,
  instruct="긴박하지만 또렷하고 절제된 한국어 현장 지휘 목소리",
))
sf.write(${JSON.stringify(output)}, audio, sample_rate)
b.unload_model()
print(json.dumps({
  "output": ${JSON.stringify(output)},
  "bytes": os.path.getsize(${JSON.stringify(output)}),
  "sample_rate": sample_rate,
  "samples": len(audio),
  "gpu": torch.cuda.get_device_name(0),
  "capability": list(torch.cuda.get_device_capability(0)),
  "dtype": "float16",
}, ensure_ascii=False))
`, 3_600_000);
  const report = {
    schema: "donggrol.wave12.qwen_cuda_fp16_smoke.v1",
    created_at: new Date().toISOString(),
    probe,
    output: fs.existsSync(output) ? await descriptor(output, evidenceRoot) : null,
    pass: probe.exit_code === 0 && fs.existsSync(output) && fs.statSync(output).size > 44,
    human_listening_approved: false,
    casting_approved: false,
    release_ready: false
  };
  writeJson("CUDA_MODEL_SMOKE.json", report);
  console.log(JSON.stringify(report, null, 2));
  process.exit(report.pass ? 0 : 1);
}

console.error("Usage: node scripts/setup-wave12-voicebox-cuda.mjs --self-test|--wheel-plan|--write-wheel-manifest|--verify-wheel-manifest|--verify-installed-wheels|--download-model|--write-model-manifest|--doctor|--smoke-v2|--smoke-v3-fp32");
process.exit(2);
