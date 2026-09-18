import { createHash } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { appendFile, copyFile, link, mkdir, readFile, readdir, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const repoRoot = "G:\\Donggri_DevDrive\\repos\\DonggrolGameBook";
const voiceboxRoot = "F:\\DonggriPlatform_Asset\\tools\\voice\\Voicebox";
const toolchainRoot = "F:\\DonggriPlatform_Asset\\tools\\voice\\Voicebox-toolchain";
const evidenceRoot = "F:\\DonggriPlatform_Asset\\codex\\logs\\DonggrolGameBook\\20260729-wave11-voicebox-deps";
const python312 = "C:\\Users\\wlflq\\AppData\\Local\\Programs\\Python\\Python312\\python.exe";
const vswhere = "C:\\Program Files (x86)\\Microsoft Visual Studio\\Installer\\vswhere.exe";
const confirmation = "APPLY_APR_021_VOICEBOX_DEPS_AT_F_TOOL_ROOT";
const voiceboxHead = "2bcb98d1a8b6fe05e15fbc1559e3085669e4035d";
const voiceboxTag = "v0.5.0";

const downloads = {
  bun: {
    version: "1.3.8",
    url: "https://github.com/oven-sh/bun/releases/download/bun-v1.3.8/bun-windows-x64.zip",
    bytes: 40679296,
    sha256: "4c0a82866424e23d1bdaa9517307ec2f143ed513c15546dba0b859c6c55c47c7",
    archive: path.join(toolchainRoot, "downloads", "bun-windows-x64-1.3.8.zip")
  },
  just: {
    version: "1.50.0",
    url: "https://github.com/casey/just/releases/download/1.50.0/just-1.50.0-x86_64-pc-windows-msvc.zip",
    bytes: 1971550,
    sha256: "5dc713f049e174e22de41fd06292a26c9b90f2d37c1be9390d2082fe6928b376",
    archive: path.join(toolchainRoot, "downloads", "just-1.50.0-x86_64-pc-windows-msvc.zip")
  },
  rustup: {
    version: "stable-bootstrap-2026-03-12",
    url: "https://static.rust-lang.org/rustup/dist/x86_64-pc-windows-msvc/rustup-init.exe",
    bytes: 12814336,
    sha256: "86478e53f769379d7f0ebfa7c9aa97cb76ca92233f79aa2cc0dbee2efaac73c7",
    archive: path.join(toolchainRoot, "downloads", "rustup-init-x86_64-pc-windows-msvc.exe")
  }
};

const bunRoot = path.join(toolchainRoot, "bun", downloads.bun.version);
const bunExe = path.join(bunRoot, "bun-windows-x64", "bun.exe");
const bunxExe = path.join(path.dirname(bunExe), "bunx.exe");
const justRoot = path.join(toolchainRoot, "just", downloads.just.version);
const justExe = path.join(justRoot, "just.exe");
const cargoHome = path.join(toolchainRoot, "cargo");
const rustupHome = path.join(toolchainRoot, "rustup");
const cargoBin = path.join(cargoHome, "bin");
const rustupExe = path.join(cargoBin, "rustup.exe");
const rustcExe = path.join(cargoBin, "rustc.exe");
const cargoExe = path.join(cargoBin, "cargo.exe");
const venvPython = path.join(voiceboxRoot, "backend", "venv", "Scripts", "python.exe");
const statusPath = path.join(evidenceRoot, "STATUS.json");
const logPath = path.join(evidenceRoot, "setup.log");
const manifestPath = path.join(evidenceRoot, "INSTALL_MANIFEST.json");
const attemptsRoot = path.join(evidenceRoot, "attempts");

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function isWithin(child, parent) {
  const relative = path.relative(path.resolve(parent), path.resolve(child));
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function runCapture(executable, args, options = {}) {
  const result = spawnSync(executable, args, {
    cwd: options.cwd,
    env: options.env,
    encoding: "utf8",
    windowsHide: true
  });
  return {
    status: result.status,
    stdout: String(result.stdout ?? "").trim(),
    stderr: String(result.stderr ?? "").trim()
  };
}

function git(args) {
  return runCapture("git", ["-C", voiceboxRoot, ...args]);
}

async function sha256File(file) {
  return createHash("sha256").update(await readFile(file)).digest("hex");
}

async function descriptor(file) {
  if (!existsSync(file)) return { exists: false, path: file };
  const fileStat = await stat(file);
  return {
    exists: true,
    path: file,
    bytes: fileStat.size,
    sha256: fileStat.isFile() ? await sha256File(file) : null
  };
}

async function samePhysicalFile(first, second) {
  if (!existsSync(first) || !existsSync(second)) return false;
  const [firstStat, secondStat] = await Promise.all([stat(first), stat(second)]);
  if (!firstStat.isFile() || !secondStat.isFile()) return false;
  if (firstStat.dev === secondStat.dev && firstStat.ino !== 0 && firstStat.ino === secondStat.ino) return true;
  return false;
}

function toolVersion(executable, args = ["--version"]) {
  if (!existsSync(executable)) return null;
  const result = runCapture(executable, args, { env: isolatedEnv() });
  return result.status === 0 ? result.stdout.split(/\r?\n/u)[0] : null;
}

function isolatedEnv() {
  const originalPath = process.env.Path ?? process.env.PATH ?? "";
  return {
    ...process.env,
    BUN_INSTALL: path.dirname(bunExe),
    CARGO_HOME: cargoHome,
    RUSTUP_HOME: rustupHome,
    PYTHONUTF8: "1",
    PIP_DISABLE_PIP_VERSION_CHECK: "1",
    Path: [
      path.dirname(python312),
      path.dirname(bunExe),
      justRoot,
      cargoBin,
      originalPath
    ].join(path.delimiter)
  };
}

function sourceState() {
  const head = git(["rev-parse", "HEAD"]);
  const tag = git(["describe", "--tags", "--exact-match"]);
  const status = git(["status", "--porcelain=v1"]);
  return {
    exists: existsSync(voiceboxRoot),
    head: head.status === 0 ? head.stdout : null,
    tag: tag.status === 0 ? tag.stdout : null,
    dirty_entries: status.status === 0 && status.stdout ? status.stdout.split(/\r?\n/u).length : 0,
    ready: head.status === 0 && tag.status === 0 && status.status === 0 &&
      head.stdout === voiceboxHead && tag.stdout === voiceboxTag && status.stdout === ""
  };
}

function prerequisiteState() {
  const py = existsSync(python312) ? runCapture(python312, ["--version"]) : { status: 1, stdout: "", stderr: "missing" };
  const vs = existsSync(vswhere)
    ? runCapture(vswhere, ["-products", "*", "-requires", "Microsoft.VisualStudio.Component.VC.Tools.x86.x64", "-property", "installationPath"])
    : { status: 1, stdout: "", stderr: "missing" };
  return {
    python312_path: python312,
    python312_version: [py.stdout, py.stderr].filter(Boolean).join(" ").trim(),
    python312_ready: py.status === 0 && [py.stdout, py.stderr].join(" ").includes("Python 3.12"),
    visual_studio_cpp_path: vs.status === 0 ? vs.stdout : null,
    visual_studio_cpp_ready: vs.status === 0 && vs.stdout.length > 0
  };
}

async function doctor() {
  const source = sourceState();
  const prerequisites = prerequisiteState();
  return {
    schema: "donggrol.wave11.voicebox_dependency_doctor.v2",
    approval_id: "APR-021",
    operational_scope: "dependencies-only-no-model-no-generation",
    voicebox_root: voiceboxRoot,
    toolchain_root: toolchainRoot,
    evidence_root: evidenceRoot,
    source,
    prerequisites,
    tools: {
      bun: { path: bunExe, version: toolVersion(bunExe) },
      bunx: { path: bunxExe, version: toolVersion(bunxExe) },
      just: { path: justExe, version: toolVersion(justExe) },
      rustup: { path: rustupExe, version: toolVersion(rustupExe) },
      rustc: { path: rustcExe, version: toolVersion(rustcExe) },
      cargo: { path: cargoExe, version: toolVersion(cargoExe) }
    },
    dependencies: {
      node_modules: existsSync(path.join(voiceboxRoot, "node_modules")),
      python_venv: existsSync(venvPython),
      venv_python_version: toolVersion(venvPython)
    },
    global_path_modified: false,
    model_download_performed: false,
    model_cache_ready: false,
    generation_performed: false,
    human_listening_proven: false,
    casting_approval: false,
    release_ready: false
  };
}

async function writeStatus(phase, extra = {}) {
  const state = {
    schema: "donggrol.wave11.voicebox_dependency_status.v1",
    approval_id: "APR-021",
    phase,
    updated_at: new Date().toISOString(),
    ...extra
  };
  await writeFile(statusPath, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  console.log(`[voicebox-deps] phase=${phase}`);
}

async function logLine(text) {
  await appendFile(logPath, `${text}\n`, "utf8");
}

async function preservePriorFailedAttempt() {
  if (!existsSync(statusPath)) return null;

  let priorStatus;
  try {
    priorStatus = JSON.parse(await readFile(statusPath, "utf8"));
  } catch (error) {
    throw new Error(`prior STATUS.json is unreadable; refusing to overwrite evidence: ${error}`);
  }
  if (priorStatus.phase !== "failed-closed") return null;

  await mkdir(attemptsRoot, { recursive: true });
  const timestamp = new Date().toISOString().replace(/[:.]/gu, "-");
  const attemptDirectory = path.join(attemptsRoot, `${timestamp}-failed-closed-${process.pid}`);
  assert(isWithin(attemptDirectory, attemptsRoot), "prior attempt evidence boundary violation");
  assert(!existsSync(attemptDirectory), `prior attempt evidence path already exists: ${attemptDirectory}`);
  await mkdir(attemptDirectory, { recursive: false });

  const preservedFiles = [];
  for (const source of [statusPath, logPath, manifestPath]) {
    if (!existsSync(source)) continue;
    const destination = path.join(attemptDirectory, path.basename(source));
    await copyFile(source, destination);
    preservedFiles.push({
      source,
      destination,
      ...await descriptor(destination)
    });
  }
  assert(preservedFiles.some((entry) => path.basename(entry.source) === "STATUS.json"), "prior failed STATUS.json was not preserved");
  assert(preservedFiles.some((entry) => path.basename(entry.source) === "setup.log"), "prior failed setup.log was not preserved");
  await writeFile(path.join(attemptDirectory, "ATTEMPT_EVIDENCE.json"), `${JSON.stringify({
    schema: "donggrol.wave11.voicebox_dependency_attempt_evidence.v1",
    approval_id: "APR-021",
    preserved_at: new Date().toISOString(),
    prior_phase: priorStatus.phase,
    preservation_note: "Current STATUS.json and the complete append-only setup.log are copied as-is. The log preserves the first bunx failure and the second attemptsRoot mkdir failure in chronology; no historical STATUS file is reconstructed.",
    files: preservedFiles
  }, null, 2)}\n`, "utf8");
  return attemptDirectory;
}

async function runLogged(label, executable, args, options = {}) {
  await writeStatus(label, { command: [executable, ...args] });
  await logLine(`\n[${new Date().toISOString()}] START ${label}: ${executable} ${args.join(" ")}`);
  return await new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(executable, args, {
      cwd: options.cwd,
      env: options.env,
      windowsHide: false,
      stdio: ["ignore", "pipe", "pipe"]
    });
    child.stdout.on("data", (chunk) => {
      process.stdout.write(chunk);
      void appendFile(logPath, chunk);
    });
    child.stderr.on("data", (chunk) => {
      process.stderr.write(chunk);
      void appendFile(logPath, chunk);
    });
    child.on("error", rejectPromise);
    child.on("close", async (code) => {
      await logLine(`[${new Date().toISOString()}] END ${label}: exit=${code}`);
      if (code === 0) resolvePromise();
      else rejectPromise(new Error(`${label} failed with exit ${code}`));
    });
  });
}

async function downloadVerified(name, spec) {
  if (existsSync(spec.archive)) {
    const existing = await descriptor(spec.archive);
    assert(existing.bytes === spec.bytes, `${name} existing archive byte drift: ${existing.bytes}`);
    assert(existing.sha256 === spec.sha256, `${name} existing archive hash drift: ${existing.sha256}`);
    await logLine(`[download] reuse ${name} ${spec.archive}`);
    return;
  }
  await writeStatus(`download_${name}`, { url: spec.url, expected_bytes: spec.bytes, expected_sha256: spec.sha256 });
  const response = await fetch(spec.url, { redirect: "follow" });
  assert(response.ok, `${name} download failed: HTTP ${response.status}`);
  const data = Buffer.from(await response.arrayBuffer());
  assert(data.byteLength === spec.bytes, `${name} download byte mismatch: ${data.byteLength}`);
  const hash = createHash("sha256").update(data).digest("hex");
  assert(hash === spec.sha256, `${name} download hash mismatch: ${hash}`);
  const temporary = `${spec.archive}.${process.pid}.tmp`;
  assert(!existsSync(temporary), `temporary download path already exists: ${temporary}`);
  await writeFile(temporary, data);
  await rename(temporary, spec.archive);
  await logLine(`[download] verified ${name} bytes=${data.byteLength} sha256=${hash}`);
}

async function ensureExtracted(label, archive, destination, expectedExe) {
  if (existsSync(expectedExe)) {
    await logLine(`[extract] reuse ${label} ${expectedExe}`);
    return;
  }
  if (existsSync(destination)) {
    const entries = await readdir(destination);
    assert(entries.length === 0, `${label} destination is non-empty but expected executable is missing: ${destination}`);
  } else {
    await mkdir(destination, { recursive: true });
  }
  await runLogged(`extract_${label}`, "tar.exe", ["-xf", archive, "-C", destination], { env: isolatedEnv() });
  assert(existsSync(expectedExe), `${label} executable missing after extraction: ${expectedExe}`);
}

async function ensureBunxHardlink() {
  assert(existsSync(bunExe), `Bun executable is unavailable: ${bunExe}`);
  if (existsSync(bunxExe)) {
    assert(await samePhysicalFile(bunExe, bunxExe), `existing bunx.exe is not a hardlink to pinned bun.exe: ${bunxExe}`);
    await logLine(`[toolchain] verified existing Bun hardlink ${bunxExe}`);
    return;
  }

  await link(bunExe, bunxExe);
  assert(await samePhysicalFile(bunExe, bunxExe), `bunx.exe hardlink verification failed: ${bunxExe}`);
  await logLine(`[toolchain] created Bun hardlink ${bunxExe} -> ${bunExe}`);
}

async function apply() {
  assert(isWithin(toolchainRoot, "F:\\DonggriPlatform_Asset\\tools\\voice"), "toolchain boundary violation");
  assert(isWithin(evidenceRoot, "F:\\DonggriPlatform_Asset\\codex\\logs\\DonggrolGameBook"), "evidence boundary violation");
  assert(sourceState().ready, "Voicebox source is not the clean pinned v0.5.0 checkout");
  const prerequisites = prerequisiteState();
  assert(prerequisites.python312_ready, `Python 3.12 prerequisite failed: ${prerequisites.python312_version}`);
  assert(prerequisites.visual_studio_cpp_ready, "Visual Studio C++ prerequisite is unavailable");

  await mkdir(path.join(toolchainRoot, "downloads"), { recursive: true });
  await mkdir(evidenceRoot, { recursive: true });
  const priorAttemptEvidence = await preservePriorFailedAttempt();
  if (!existsSync(logPath)) await writeFile(logPath, "", "utf8");
  await writeStatus("applying", {
    source_head: voiceboxHead,
    source_tag: voiceboxTag,
    prior_attempt_evidence: priorAttemptEvidence,
    global_path_modified: false,
    model_download_performed: false
  });

  for (const [name, spec] of Object.entries(downloads)) await downloadVerified(name, spec);
  await ensureExtracted("bun", downloads.bun.archive, bunRoot, bunExe);
  await ensureExtracted("just", downloads.just.archive, justRoot, justExe);
  await ensureBunxHardlink();

  assert(toolVersion(bunExe) === downloads.bun.version, `Bun version mismatch: ${toolVersion(bunExe)}`);
  assert(toolVersion(bunxExe) === downloads.bun.version, `bunx hardlink version mismatch: ${toolVersion(bunxExe)}`);
  assert(toolVersion(justExe)?.includes(downloads.just.version), `just version mismatch: ${toolVersion(justExe)}`);

  if (!existsSync(rustcExe) || !existsSync(cargoExe) || !existsSync(rustupExe)) {
    await runLogged("install_rust_stable", downloads.rustup.archive, [
      "-y",
      "--no-modify-path",
      "--profile",
      "minimal",
      "--default-toolchain",
      "stable"
    ], { cwd: toolchainRoot, env: isolatedEnv() });
  }
  assert(toolVersion(rustcExe)?.startsWith("rustc "), "rustc verification failed");
  assert(toolVersion(cargoExe)?.startsWith("cargo "), "cargo verification failed");

  const nodeModulesReady = existsSync(path.join(voiceboxRoot, "node_modules"));
  const pythonVenvReady = existsSync(venvPython);
  if (nodeModulesReady && pythonVenvReady) {
    await logLine(`[setup] reuse Voicebox dependencies node_modules=${nodeModulesReady} python_venv=${pythonVenvReady}`);
  } else {
    await runLogged("voicebox_just_setup", justExe, ["setup"], { cwd: voiceboxRoot, env: isolatedEnv() });
  }
  assert(existsSync(path.join(voiceboxRoot, "node_modules")), "Voicebox node_modules missing after setup");
  assert(existsSync(venvPython), "Voicebox Python venv missing after setup");

  await runLogged("voicebox_typecheck", bunExe, ["run", "typecheck"], { cwd: voiceboxRoot, env: isolatedEnv() });
  await runLogged("voicebox_python_import_smoke", venvPython, [
    "-c",
    "import fastapi, torch; print('fastapi=' + fastapi.__version__); print('torch=' + torch.__version__); print('cuda=' + str(torch.cuda.is_available()))"
  ], { cwd: voiceboxRoot, env: isolatedEnv() });
  await runLogged("voicebox_cargo_metadata", cargoExe, [
    "metadata",
    "--no-deps",
    "--format-version",
    "1",
    "--manifest-path",
    path.join(voiceboxRoot, "tauri", "src-tauri", "Cargo.toml")
  ], { cwd: voiceboxRoot, env: isolatedEnv() });

  const finalDoctor = await doctor();
  const manifest = {
    schema: "donggrol.wave11.voicebox_dependency_install_manifest.v1",
    approval_id: "APR-021",
    completed_at: new Date().toISOString(),
    operation: "dependency-install-only",
    source: finalDoctor.source,
    prerequisites: finalDoctor.prerequisites,
    downloads: Object.fromEntries(await Promise.all(Object.entries(downloads).map(async ([name, spec]) => [
      name,
      { ...spec, ...await descriptor(spec.archive) }
    ]))),
    tools: finalDoctor.tools,
    dependencies: finalDoctor.dependencies,
    boundaries: {
      toolchain_root: toolchainRoot,
      source_root: voiceboxRoot,
      evidence_root: evidenceRoot,
      global_path_modified: false,
      model_download_performed: false,
      generation_performed: false,
      release_ready: false
    }
  };
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  await writeStatus("terminal-verified-dependencies", {
    manifest_path: manifestPath,
    model_download_performed: false,
    generation_performed: false,
    release_ready: false
  });
  console.log(JSON.stringify(finalDoctor, null, 2));
}

function selfTest() {
  assert(isWithin(toolchainRoot, "F:\\DonggriPlatform_Asset\\tools\\voice"), "toolchain boundary invalid");
  assert(isWithin(evidenceRoot, "F:\\DonggriPlatform_Asset\\codex\\logs\\DonggrolGameBook"), "evidence boundary invalid");
  assert(isWithin(attemptsRoot, evidenceRoot), "attempt evidence boundary invalid");
  assert(path.dirname(bunxExe) === path.dirname(bunExe), "bunx hardlink must share Bun's directory");
  assert(path.basename(bunxExe).toLowerCase() === "bunx.exe", "bunx hardlink name invalid");
  assert(Object.values(downloads).every((entry) => /^https:\/\//u.test(entry.url)), "non-HTTPS download detected");
  assert(Object.values(downloads).every((entry) => /^[a-f0-9]{64}$/u.test(entry.sha256)), "invalid SHA-256 contract");
  assert(Object.values(downloads).every((entry) => entry.bytes > 0), "invalid download size contract");
  console.log(JSON.stringify({
    schema: "donggrol.wave11.voicebox_dependency_self_test.v1",
    valid: true,
    writes_performed: false,
    network_performed: false,
    confirmation,
    toolchain_root: toolchainRoot,
    evidence_root: evidenceRoot,
    attempts_root: attemptsRoot,
    bunx_hardlink_path: bunxExe,
    pinned_downloads: Object.keys(downloads)
  }, null, 2));
}

const args = process.argv.slice(2);
try {
  if (args.length === 1 && args[0] === "--self-test") {
    selfTest();
  } else if (args.length === 1 && args[0] === "--doctor") {
    console.log(JSON.stringify(await doctor(), null, 2));
  } else if (args.length === 1 && args[0] === "--print-plan") {
    console.log(JSON.stringify({
      approval_id: "APR-021",
      confirmation,
      source_root: voiceboxRoot,
      toolchain_root: toolchainRoot,
      evidence_root: evidenceRoot,
      downloads,
      phases: ["verify", "download", "extract", "rustup", "just setup", "typecheck", "python import", "cargo metadata"],
      exclusions: ["models", "generation", "listening", "casting", "bundle", "deploy", "global PATH"]
    }, null, 2));
  } else if (args.length === 2 && args[0] === "--apply" && args[1] === `--confirm=${confirmation}`) {
    await apply();
  } else {
    throw new Error(`Usage: node scripts/setup-wave11-voicebox-deps.mjs [--self-test|--doctor|--print-plan|--apply --confirm=${confirmation}]`);
  }
} catch (error) {
  const message = error instanceof Error ? error.stack ?? error.message : String(error);
  if (existsSync(evidenceRoot)) {
    try {
      await writeStatus("failed-closed", { error: message });
      await logLine(`[${new Date().toISOString()}] FAILED-CLOSED ${message}`);
    } catch {
      // Preserve the original failure when evidence writing also fails.
    }
  }
  console.error(message);
  process.exitCode = 1;
}
