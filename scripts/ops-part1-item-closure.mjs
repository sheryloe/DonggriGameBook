#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { buildClosureAuthority } from "./part1-item-closure-authority-lib.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-item-closure`;
const CONFIRM = "--confirm-part1-item-closure";
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes(CONFIRM);
const SELF_TEST = process.argv.includes("--self-test");
const TARGETS = [
  "package.json",
  "private/content/data/chapters/ch04.json",
  "private/content/data/chapters/ch05.json",
  "public/runtime-content/game-content-pack.json",
  "private/content/data/part1.item-closure-authority.json",
  "private/content/data/part1.item-payoff-independent-review.json",
  "private/content/data/part1.evidence-archive-authority.json",
  "apps/part1/src/utils/evidenceArchive.ts",
  "scripts/part1-item-closure-authority-lib.mjs",
  "scripts/audit-part1-item-closure.mjs",
  "scripts/test-part1-item-gate-conversion.ts",
  "scripts/ops-part1-item-closure.mjs",
  "scripts/ops-part1-item-closure.bat",
];

for (const arg of process.argv.slice(2)) if (!["--apply", CONFIRM, "--self-test"].includes(arg)) throw new Error(`unknown_argument:${arg}`);
if (SELF_TEST && (APPLY || CONFIRMED)) throw new Error("self_test_must_not_apply");
if (CONFIRMED && !APPLY) throw new Error("confirmation_without_apply");
if (APPLY && !CONFIRMED) throw new Error(`missing_confirmation:${CONFIRM}`);

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
function bounded(path, parent, label) {
  const rel = relative(resolve(parent), resolve(path));
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) throw new Error(`path_boundary:${label}:${path}`);
}
function targetPath(relativePath) {
  const path = resolve(ROOT, ...relativePath.split("/"));
  bounded(path, ROOT, relativePath);
  return path;
}
const parse = (relativePath) => JSON.parse(readFileSync(targetPath(relativePath), "utf8"));
function normalizeChapter(rawChapter) {
  const nodes = Array.isArray(rawChapter.nodes) ? rawChapter.nodes : [];
  const events = Array.isArray(rawChapter.events) ? rawChapter.events : [];
  return {
    ...rawChapter,
    objectives: Array.isArray(rawChapter.objectives) ? rawChapter.objectives : [],
    quest_tracks: Array.isArray(rawChapter.quest_tracks) ? rawChapter.quest_tracks : [],
    nodes,
    nodes_by_id: Object.fromEntries(nodes.map((node) => [node.node_id, node])),
    node_order: nodes.map((node) => node.node_id),
    events,
    events_by_id: Object.fromEntries(events.map((event) => [event.event_id, event])),
    event_order: Object.fromEntries(events.map((event, index) => [event.event_id, index])),
    ending_matrix: Array.isArray(rawChapter.ending_matrix) ? rawChapter.ending_matrix : [],
  };
}
function currentRows() {
  return TARGETS.map((relativePath) => {
    const path = targetPath(relativePath);
    if (!existsSync(path)) return { relative_path: relativePath, existed: false, bytes: 0, sha256: null };
    const content = readFileSync(path);
    return { relative_path: relativePath, existed: true, bytes: content.length, sha256: sha256(content) };
  });
}
function desiredFiles() {
  const packageJson = parse("package.json");
  const ch04 = parse("private/content/data/chapters/ch04.json");
  const ch05 = parse("private/content/data/chapters/ch05.json");
  const runtime = parse("public/runtime-content/game-content-pack.json");
  const semantic = parse("private/content/data/part1.item-semantic-authority.json");
  const independentReview = parse("private/content/data/part1.item-payoff-independent-review.json");
  const evidenceArchive = parse("private/content/data/part1.evidence-archive-authority.json");
  const evidenceRuntimeSource = readFileSync(targetPath("apps/part1/src/utils/evidenceArchive.ts"), "utf8");
  const repairTrade = ch04.events.find((event) => event.event_id === "EV_CH04_VENDOR_BARTER")?.choices?.find((choice) => choice.choice_id === "ch04_vendor_repair_trade");
  if (!repairTrade) throw new Error("repair_trade_missing");
  if (!repairTrade.effects.some((effect) => effect.op === "set_flag" && effect.target === "flag:ch04_delivery_badge_converted_to_clearance")) {
    repairTrade.effects.push({ op: "set_flag", target: "flag:ch04_delivery_badge_converted_to_clearance", value: true });
  }
  const start = ch05.events.find((event) => event.event_id === "EV_CH05_ENTRY")?.choices?.find((choice) => choice.choice_id === "ch05_start");
  if (!start) throw new Error("ch05_start_missing");
  start.conditions = start.conditions.map((condition) => condition === "item:itm_delivery_badge>=1"
    ? "item:itm_delivery_badge>=1|flag:ch04_delivery_badge_converted_to_clearance"
    : condition);
  runtime.chapters.CH04 = normalizeChapter(ch04);
  runtime.chapters.CH05 = normalizeChapter(ch05);
  packageJson.scripts["qa:part1:item-closure"] = "node scripts/audit-part1-item-closure.mjs && npx tsx scripts/test-part1-item-gate-conversion.ts";
  packageJson.scripts["qa:part1:item-closure:negative"] = "node scripts/audit-part1-item-closure.mjs --self-test-missing-row && node scripts/audit-part1-item-closure.mjs --self-test-preservation-field && node scripts/audit-part1-item-closure.mjs --self-test-review-pending && node scripts/audit-part1-item-closure.mjs --self-test-gate-precedence && node scripts/audit-part1-item-closure.mjs --self-test-runtime-drift && node scripts/audit-part1-item-closure.mjs --self-test-review-hash-drift && node scripts/audit-part1-item-closure.mjs --self-test-false-active-acceptance && node scripts/audit-part1-item-closure.mjs --self-test-ammo-precedence && node scripts/audit-part1-item-closure.mjs --self-test-archive-missing && node scripts/audit-part1-item-closure.mjs --self-test-archive-hash-drift && node scripts/audit-part1-item-closure.mjs --self-test-false-archive-acceptance";
  packageJson.scripts["ops:part1:item-closure"] = "scripts\\ops-part1-item-closure.bat";
  if (!packageJson.scripts["qa:part1:content-guard"].includes("qa:part1:item-closure")) {
    packageJson.scripts["qa:part1:content-guard"] += " && npm run qa:part1:item-closure";
  }
  return new Map([
    ["package.json", `${JSON.stringify(packageJson, null, 2)}\n`],
    ["private/content/data/chapters/ch04.json", `${JSON.stringify(ch04, null, 2)}\n`],
    ["private/content/data/chapters/ch05.json", `${JSON.stringify(ch05, null, 2)}\n`],
    ["public/runtime-content/game-content-pack.json", `${JSON.stringify(runtime, null, 2)}\n`],
    ["private/content/data/part1.item-closure-authority.json", `${JSON.stringify(buildClosureAuthority(semantic, independentReview, evidenceArchive, evidenceRuntimeSource), null, 2)}\n`],
  ]);
}
function createBackup(rows) {
  mkdirSync(BACKUP_PARENT, { recursive: true });
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const attemptDir = resolve(BACKUP_PARENT, attemptId);
  bounded(attemptDir, BACKUP_PARENT, "attempt");
  mkdirSync(attemptDir, { recursive: false });
  const targets = [];
  for (const row of rows) {
    if (!row.existed) { targets.push({ ...row, backup_relative: null, backup_verified: true }); continue; }
    const destination = resolve(attemptDir, "prechange-files", ...row.relative_path.split("/"));
    bounded(destination, attemptDir, row.relative_path);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(targetPath(row.relative_path), destination);
    const copied = readFileSync(destination);
    if (copied.length !== row.bytes || sha256(copied) !== row.sha256) throw new Error(`backup_mismatch:${row.relative_path}`);
    targets.push({ ...row, backup_relative: relative(attemptDir, destination).replaceAll("\\", "/"), backup_verified: true });
  }
  const manifest = { schema: "donggrol.p1_item_closure_backup.v1", generated_at: new Date().toISOString(), attempt_id: attemptId, repo: ROOT, exact_write_allowlist: TARGETS, targets };
  const manifestPath = resolve(attemptDir, "prechange-manifest.json");
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  return { attemptId, attemptDir, manifestPath, manifestSha256: sha256(readFileSync(manifestPath)) };
}
function verify() {
  const result = spawnSync(process.execPath, [targetPath("scripts/audit-part1-item-closure.mjs")], { cwd: ROOT, encoding: "utf8", windowsHide: true });
  const contract = result.status === 0
    ? spawnSync(process.execPath, [targetPath("node_modules/tsx/dist/cli.mjs"), targetPath("scripts/test-part1-item-gate-conversion.ts")], { cwd: ROOT, encoding: "utf8", windowsHide: true })
    : { status: null, stdout: "", stderr: "skipped_after_audit_failure" };
  return { status: result.status, contract_status: contract.status, pass: result.status === 0 && contract.status === 0, stdout: `${result.stdout ?? ""}${contract.stdout ?? ""}`, stderr: `${result.stderr ?? ""}${contract.stderr ?? ""}` };
}

if (SELF_TEST) {
  for (const relativePath of TARGETS) targetPath(relativePath);
  if (new Set(TARGETS).size !== TARGETS.length) throw new Error("duplicate_target");
  console.log(JSON.stringify({ schema: "donggrol.p1_item_closure_ops_self_test.v1", pass: true, targets: TARGETS.length }, null, 2));
  process.exit(0);
}

const before = currentRows();
const desired = desiredFiles();
const changed = [...desired].filter(([relativePath, content]) => !existsSync(targetPath(relativePath)) || sha256(readFileSync(targetPath(relativePath))) !== sha256(content)).map(([relativePath]) => relativePath);
if (!APPLY) {
  console.log(JSON.stringify({ schema: "donggrol.p1_item_closure_operation.v1", mode: "plan", status: changed.length ? "planned" : "planned-noop", plan_default: true, exact_confirmation: CONFIRM, exact_write_allowlist: TARGETS, changed_paths: changed }, null, 2));
  process.exit(0);
}

const backup = createBackup(before);
const written = [];
for (const [relativePath, content] of desired) {
  if (!changed.includes(relativePath)) continue;
  const path = targetPath(relativePath);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content, "utf8");
  if (sha256(readFileSync(path)) !== sha256(content)) throw new Error(`postwrite_mismatch:${relativePath}`);
  written.push(relativePath);
}
const verification = verify();
const desiredRows = currentRows();
const desiredManifest = {
  schema: "donggrol.p1_item_closure_desired_state.v1",
  generated_at: new Date().toISOString(),
  verified: verification.pass,
  targets: desiredRows,
};
const desiredPath = resolve(backup.attemptDir, "desired-manifest.json");
writeFileSync(desiredPath, `${JSON.stringify(desiredManifest, null, 2)}\n`, "utf8");
console.log(JSON.stringify({
  schema: "donggrol.p1_item_closure_operation.v1",
  mode: "apply",
  status: verification.pass ? "committed-precleanup" : "failed-closed-committed",
  plan_default: true,
  exact_confirmation: CONFIRM,
  exact_write_allowlist: TARGETS,
  backup_dir: backup.attemptDir,
  manifest_sha256: backup.manifestSha256,
  desired_manifest_sha256: sha256(readFileSync(desiredPath)),
  changed_paths: written,
  verification,
}, null, 2));
if (!verification.pass) process.exitCode = 1;
