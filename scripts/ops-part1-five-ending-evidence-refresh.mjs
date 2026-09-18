#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-P1-QUALITY-CANDIDATE014-20260831-001";
const CONFIRM = "--confirm-part1-five-ending-evidence-refresh";
const BASE_URL = "http://127.0.0.1:5181/";
const ALLOWED_BACKUP_ROOT = path.resolve("E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-31\\p1-9500-step02-runtime-closure");
const endings = ["P1_END_MIRROR_WITNESS", "P1_END_SIGNAL_KEEPERS", "P1_END_SMUGGLER_TIDE", "P1_END_CONTROLLED_PASSAGE", "P1_END_ASHEN_ESCAPE"];
const targets = endings.map((id) => `output/part1-five-ending-dispatch/${id}/result.json`);
const gameplaySources = [
  ...["ch01", "ch02", "ch03", "ch04", "ch05"].map((id) => `private/content/data/chapters/${id}.json`),
  "apps/part1/src/engine/conditions.ts",
  "apps/part1/src/engine/eventRunner.ts",
  "apps/part1/src/store/gameStore.ts",
  "apps/part1/src/screens/EventScreen.tsx",
  "apps/part1/src/utils/survival.ts",
];

const allowedArgs = new Set(["--apply", CONFIRM, "--self-test"]);
const args = new Set(process.argv.slice(2));
for (const arg of args) if (!allowedArgs.has(arg)) throw new Error(`unknown_argument:${arg}`);
const apply = args.has("--apply");
const confirmed = args.has(CONFIRM);
const selfTest = args.has("--self-test");
if (apply !== confirmed) throw new Error("apply_requires_exact_confirmation");
if (selfTest && apply) throw new Error("self_test_must_be_read_only");

const sha = (value) => crypto.createHash("sha256").update(value).digest("hex");
const json = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const abs = (relative) => path.resolve(ROOT, relative);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const inside = (parent, child) => {
  const rel = path.relative(path.resolve(parent), path.resolve(child));
  return rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel);
};
async function reachable() {
  try {
    const response = await fetch(BASE_URL, { signal: AbortSignal.timeout(1200) });
    return response.ok;
  } catch {
    return false;
  }
}
async function waitForReachability(expected, attempts) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    if ((await reachable()) === expected) return true;
    await sleep(250);
  }
  return false;
}
function fileRow(relative) {
  const absolute = abs(relative);
  const body = fs.readFileSync(absolute);
  const stat = fs.statSync(absolute);
  return { relative, bytes: body.length, sha256: sha(body), mtime_utc: stat.mtime.toISOString(), mtime_ms: stat.mtimeMs };
}

for (const target of [...targets, ...gameplaySources, "scripts/qa-part1-five-ending-dispatch.mjs"]) {
  if (!fs.existsSync(abs(target))) throw new Error(`required_input_missing:${target}`);
}
const before = targets.map(fileRow);
const gameplaySourceMaxMtimeMs = Math.max(...gameplaySources.map((relative) => fs.statSync(abs(relative)).mtimeMs));
const report = {
  schema: "donggrol.p1_five_ending_evidence_refresh_ops.v2",
  approval: APPROVAL,
  mode: selfTest ? "self-test" : apply ? "apply" : "plan",
  status: selfTest ? "self-test-passed" : apply ? "applying" : "planned",
  base_url: BASE_URL,
  targets_before: before,
  gameplay_source_max_mtime_ms: gameplaySourceMaxMtimeMs,
  required_apply_flags: ["--apply", CONFIRM],
  writes_performed: false,
  server_owned: false,
  server_pid: null,
  server_stopped: null,
  port_closed: null,
  qa_exit: null,
  recovery: null,
};

if (apply) {
  const backupDir = path.resolve(String(process.env.P1_FIVE_ENDING_BACKUP_ROOT ?? ""));
  if (!process.env.P1_FIVE_ENDING_BACKUP_ROOT || !inside(ALLOWED_BACKUP_ROOT, backupDir)) throw new Error(`backup_root_outside_candidate014:${backupDir}`);
  if (!fs.existsSync(path.dirname(backupDir)) || fs.existsSync(backupDir)) throw new Error(`backup_root_state_invalid:${backupDir}`);
  fs.mkdirSync(backupDir, { recursive: false });
  for (const item of before) {
    const destination = path.join(backupDir, "preimages", item.relative);
    if (!inside(backupDir, destination)) throw new Error(`backup_target_outside_root:${item.relative}`);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(abs(item.relative), destination);
    const copied = fs.readFileSync(destination);
    if (copied.length !== item.bytes || sha(copied) !== item.sha256) throw new Error(`backup_readback:${item.relative}`);
  }
  const manifest = json({ schema: "donggrol.p1_five_ending_evidence_refresh_backup.v2", approval: APPROVAL, created_at_utc: new Date().toISOString(), gameplay_source_max_mtime_ms: gameplaySourceMaxMtimeMs, files: before });
  fs.writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest, { flag: "wx" });
  if (!fs.readFileSync(path.join(backupDir, "prechange-manifest.json")).equals(manifest)) throw new Error("manifest_readback_mismatch");
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha(manifest), files: before.length, bytes: before.reduce((sum, item) => sum + item.bytes, 0) };

  if (await reachable()) throw new Error("bounded_port_already_in_use:5181");
  const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "--config", "apps/part1/vite.config.ts", "--host", "127.0.0.1", "--port", "5181", "--strictPort"], { cwd: ROOT, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });
  report.server_owned = true;
  report.server_pid = server.pid ?? null;
  let serverExited = false;
  const serverExit = new Promise((resolveExit) => server.once("exit", () => { serverExited = true; resolveExit(); }));
  let serverStdout = "";
  let serverStderr = "";
  server.stdout?.on("data", (chunk) => { serverStdout = `${serverStdout}${chunk}`.slice(-8000); });
  server.stderr?.on("data", (chunk) => { serverStderr = `${serverStderr}${chunk}`.slice(-8000); });
  let caught = null;
  try {
    if (!(await waitForReachability(true, 80))) throw new Error(`vite_server_start_failed:${server.exitCode}:${serverStderr || serverStdout}`);
    report.writes_performed = true;
    const run = spawnSync(process.execPath, [abs("scripts/qa-part1-five-ending-dispatch.mjs"), BASE_URL], { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, timeout: 12 * 60 * 1000, windowsHide: true });
    report.qa_exit = run.status;
    report.qa_stdout_tail = String(run.stdout ?? "").slice(-12000);
    report.qa_stderr_tail = String(run.stderr ?? "").slice(-4000);
    if (run.error || run.status !== 0) throw new Error(`five_ending_dispatch_failed:${run.status}:${run.error?.message ?? report.qa_stderr_tail ?? report.qa_stdout_tail}`);
    const after = targets.map(fileRow);
    for (const item of after) {
      const parsed = JSON.parse(fs.readFileSync(abs(item.relative), "utf8"));
      if (item.mtime_ms < gameplaySourceMaxMtimeMs) throw new Error(`evidence_stale_after_refresh:${item.relative}`);
      if (parsed.pass !== true) throw new Error(`ending_result_not_pass:${item.relative}`);
    }
    report.targets_after = after;
    report.status = "committed-preterminal";
  } catch (error) {
    caught = error;
    report.status = report.writes_performed ? "failed-closed-committed" : "failed-closed";
    report.error = error instanceof Error ? error.message : String(error);
  } finally {
    if (server.exitCode === null && !serverExited) server.kill();
    await Promise.race([serverExit, sleep(4_000)]);
    report.server_stopped = serverExited || server.exitCode !== null;
    report.port_closed = await waitForReachability(false, 40);
    if (!report.server_stopped || !report.port_closed) {
      report.error = `${report.error ? `${report.error};` : ""}owned_server_not_closed`;
      caught ??= new Error("owned_server_not_closed");
    }
    if (!caught) report.status = "terminal-verified";
    fs.writeFileSync(path.join(backupDir, "result.json"), json(report), { flag: "wx" });
  }
  if (caught) throw caught;
}

console.log(JSON.stringify(report, null, 2));
