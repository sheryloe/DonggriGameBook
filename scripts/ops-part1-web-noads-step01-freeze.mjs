#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { p2p4Fingerprint } from "./part1-combat-reward-authority-lib.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const SPEC = "G:\\Donggri_DevDrive\\storage\\codex-control\\specs\\20260821-donggrolgamebook-p1-web-noads-public-v1";
const TARGET = path.join(SPEC, "evidence", "DonggrolGameBook", "2026-08-21", "step-01-authority-freeze", "authority-freeze.json");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-21\\p1-web-noads-step01-freeze";
const CONFIRM = "--confirm-p1-web-noads-step01-freeze";
const EXPECTED_HEAD = "20fc51fd680a0346a6c5cc40b71bf12a83f2ce3b";
const args = new Set(process.argv.slice(2));
for (const arg of args) if (!["--apply", CONFIRM, "--self-test"].includes(arg)) throw new Error(`unknown_argument:${arg}`);
const apply = args.has("--apply");
const confirmed = args.has(CONFIRM);
const selfTest = args.has("--self-test");
if (confirmed && !apply) throw new Error("confirmation_without_apply");
if (selfTest && (apply || confirmed)) throw new Error("self_test_must_be_read_only");
const sha = (value) => crypto.createHash("sha256").update(value).digest("hex");
const json = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const rel = (absolute) => path.relative(ROOT, absolute).replaceAll("\\", "/");
const read = (relative) => fs.readFileSync(path.join(ROOT, relative));
const git = (argv, encoding = "utf8") => {
  const result = spawnSync("git", argv, { cwd: ROOT, encoding, maxBuffer: 128 * 1024 * 1024 });
  if (result.status !== 0) throw new Error(`git_failed:${argv.join(" ")}:${result.stderr}`);
  return result.stdout;
};
const head = git(["rev-parse", "HEAD"]).trim();
if (head !== EXPECTED_HEAD) throw new Error(`head_drift:${head}`);
const branch = git(["branch", "--show-current"]).trim();
const porcelain = git(["status", "--porcelain=v1", "-z", "--untracked-files=all"], "buffer");
const entries = porcelain.toString("utf8").split("\0").filter(Boolean);
const untracked = entries.filter((entry) => entry.startsWith("?? ")).length;
const tracked = entries.length - untracked;

function walkFiles(relativeRoot) {
  const absoluteRoot = path.join(ROOT, relativeRoot);
  if (!fs.existsSync(absoluteRoot)) return [];
  const rows = [];
  const visit = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) visit(absolute);
      else if (entry.isFile()) {
        const bytes = fs.readFileSync(absolute);
        rows.push({ path: rel(absolute), bytes: bytes.length, sha256: sha(bytes) });
      }
    }
  };
  visit(absoluteRoot);
  rows.sort((a, b) => a.path.localeCompare(b.path));
  return rows;
}

const chapterFiles = [1, 2, 3, 4, 5].map((n) => `private/content/data/chapters/ch0${n}.json`);
const criticalFiles = [
  ...chapterFiles,
  "public/runtime-content/game-content-pack.json",
  "public/runtime-content/part1/content-index.json",
  "public/runtime-content/runtime-asset-manifest.json",
  "docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json",
  "docs/ops/PART1_C12_CURRENT_APPROACH_AUTHORITY.json",
  "scripts/test-part1-ch01-social-consequence.ts",
  "scripts/audit-part1-relation-ledger.mjs",
  "package.json",
];
for (const relative of criticalFiles) if (!fs.existsSync(path.join(ROOT, relative))) throw new Error(`critical_file_missing:${relative}`);
const critical = criticalFiles.map((relative) => { const bytes = read(relative); return { path: relative, bytes: bytes.length, sha256: sha(bytes) }; });
const sourceRows = chapterFiles.map((relative) => critical.find((row) => row.path === relative));
const runtime = JSON.parse(read("public/runtime-content/game-content-pack.json"));
const preview = JSON.parse(read("docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json"));
if (preview.choices?.length !== 48 || preview.unchanged_count !== 39 || preview.accepted_truth_repair_exception_count !== 9) throw new Error("protected_preview_authority_drift");
const inventories = {};
for (const root of ["private/content", "public/generated", "public/audio"]) {
  const rows = walkFiles(root);
  inventories[root] = { files: rows.length, bytes: rows.reduce((sum, row) => sum + row.bytes, 0), projection_sha256: sha(json(rows)) };
}
const report = {
  schema: "donggrol.p1_web_noads_step01_authority_freeze.v1",
  approval: "APR-P1-WEB-NOADS-LOCAL-001",
  mode: selfTest ? "self-test" : apply ? "apply" : "plan",
  status: selfTest ? "self-test-passed" : apply ? "committed-preverification" : "planned",
  generated_at_utc: new Date().toISOString(),
  repo: { root: ROOT, branch, head, porcelain: { entries: entries.length, tracked, untracked, bytes: porcelain.length, sha256: sha(porcelain) } },
  product_boundary: { public_part: "P1", chapters: ["CH01", "CH02", "CH03", "CH04", "CH05"], free: true, ads: false, payment: false, account: false, server: false, analytics_sdk: false, toss_release_dependency: false, video: false },
  p1_source: { files: sourceRows, projection_sha256: sha(json(sourceRows)) },
  p2_p4_runtime_fingerprint_sha256: p2p4Fingerprint(runtime),
  protected_previews: { choices: 48, unchanged: 39, accepted_exceptions: 9, authority_sha256: critical.find((row) => row.path === "docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json").sha256 },
  critical_files: critical,
  inventories,
  prohibited_git_mutations: ["stash", "clean", "reset", "checkout", "restore"],
  target: TARGET,
  required_apply_flags: ["--apply", CONFIRM],
  writes_performed: false,
  recovery: null,
};
if (apply) {
  if (!confirmed) throw new Error(`missing_confirmation:${CONFIRM}`);
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomUUID().slice(0, 8)}`;
  const dir = path.join(BACKUP_ROOT, attemptId);
  const backupRows = [];
  for (const relative of criticalFiles) {
    const bytes = read(relative);
    const backup = path.join(dir, "files", relative);
    fs.mkdirSync(path.dirname(backup), { recursive: true });
    fs.writeFileSync(backup, bytes);
    if (!fs.readFileSync(backup).equals(bytes)) throw new Error(`backup_readback_mismatch:${relative}`);
    backupRows.push({ relative, backup, bytes: bytes.length, sha256: sha(bytes) });
  }
  const targetBefore = fs.existsSync(TARGET) ? fs.readFileSync(TARGET) : null;
  if (targetBefore) {
    const targetBackup = path.join(dir, "files", "control-plane", path.basename(TARGET));
    fs.mkdirSync(path.dirname(targetBackup), { recursive: true });
    fs.writeFileSync(targetBackup, targetBefore);
    backupRows.push({ relative: TARGET, backup: targetBackup, bytes: targetBefore.length, sha256: sha(targetBefore) });
  }
  const manifest = json({ schema: "donggrol.p1_web_noads_step01_backup.v1", attempt_id: attemptId, created_at_utc: new Date().toISOString(), targets: backupRows, new_target_before: targetBefore === null });
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "prechange-manifest.json"), manifest);
  if (!fs.readFileSync(path.join(dir, "prechange-manifest.json")).equals(manifest)) throw new Error("manifest_readback_mismatch");
  report.writes_performed = true;
  report.status = "terminal-verified";
  report.recovery = { backup_dir: dir, manifest_sha256: sha(manifest), critical_files: backupRows.length };
  const out = json(report);
  fs.mkdirSync(path.dirname(TARGET), { recursive: true });
  fs.writeFileSync(TARGET, out);
  if (!fs.readFileSync(TARGET).equals(out)) throw new Error("target_readback_mismatch");
  fs.writeFileSync(path.join(dir, "result.json"), out);
}
console.log(JSON.stringify(report));
