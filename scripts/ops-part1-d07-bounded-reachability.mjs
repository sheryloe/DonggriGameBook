import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-d07-bounded-reachability`;
const TARGET = "docs/ops/PART1_BOUNDED_STATE_REACHABILITY.json";
const AUDIT = "scripts/audit-part1-bounded-state-reachability.mjs";
const ORACLE = "scripts/part1-bounded-condition-oracle.ts";
const SELF = "scripts/ops-part1-d07-bounded-reachability.mjs";
const BAT = "scripts/ops-part1-d07-bounded-reachability.bat";
const FIXTURES = new Map([
  ["--self-test-missing-producer", "producer_missing:flag:ch01_route_archive"],
  ["--self-test-choke-trace-order", "P1_END_MIRROR_WITNESS:choke_precedence"],
  ["--self-test-trace-stale", "P1_END_MIRROR_WITNESS:stale_gameplay_inputs"],
  ["--self-test-truth-cube-drift", "representative_assignments:752:753"],
  ["--self-test-predecessor-partition", "predecessor_partition_failed:EV_CH01_SECURITY_CLEAR"],
]);
const apply = process.argv.includes("--apply");
const confirm = process.argv.includes("--confirm-part1-d07-bounded-reachability");
if (apply !== confirm) throw new Error("double_confirmation_required");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

function runAudit(args = []) {
  const result = spawnSync(process.execPath, [resolve(ROOT, AUDIT), "--verbose", ...args], { cwd: ROOT, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  let report;
  try { report = JSON.parse(result.stdout); }
  catch { throw new Error(`audit_json:${args.join(":")}:${result.stdout.slice(0, 500)}:${result.stderr.slice(0, 500)}`); }
  if (result.status !== 0 || report.pass !== true) throw new Error(`audit_failed:${args.join(":")}:${result.status}:${JSON.stringify(report.failures ?? [])}`);
  return report;
}

const positive = runAudit();
const negatives = [...FIXTURES].map(([fixture, expectedFailure]) => {
  const report = runAudit([fixture]);
  if (report.expected_rejected !== true || report.status !== "negative-fixture-rejected") throw new Error(`fixture_not_rejected:${fixture}`);
  if (!report.failures.includes(expectedFailure)) throw new Error(`fixture_wrong_reason:${fixture}:${expectedFailure}:${JSON.stringify(report.failures)}`);
  return { fixture, expected_failure: expectedFailure, failures: report.failures };
});
const outputBody = `${JSON.stringify({ ...positive, negative_fixtures: negatives }, null, 2)}\n`;
const before = existsSync(resolve(ROOT, TARGET)) ? readFileSync(resolve(ROOT, TARGET)) : null;
const operation = {
  schema: "donggrol.p1_d07_bounded_reachability_ops.v1",
  mode: apply ? "apply" : "plan",
  pass: true,
  target: TARGET,
  before_exists: before !== null,
  before_sha256: before ? sha256(before) : null,
  after_sha256: sha256(Buffer.from(outputBody)),
  positive: { source_fingerprint_sha256: positive.source_fingerprint_sha256, observed: positive.observed, failures: positive.failures },
  negatives,
  recovery: null,
};

if (apply) {
  mkdirSync(BACKUP_ROOT, { recursive: true });
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const attemptDir = join(BACKUP_ROOT, attemptId);
  mkdirSync(attemptDir);
  const files = [];
  for (const relative of [AUDIT, ORACLE, SELF, BAT, TARGET]) {
    const source = resolve(ROOT, relative);
    if (!existsSync(source)) {
      files.push({ path: relative, existed: false, bytes: 0, sha256: null });
      continue;
    }
    const backup = join(attemptDir, "files", relative);
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(source, backup);
    const digest = sha256(readFileSync(source));
    if (sha256(readFileSync(backup)) !== digest) throw new Error(`backup_hash:${relative}`);
    files.push({ path: relative, existed: true, bytes: statSync(source).size, sha256: digest });
  }
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_d07_bounded_reachability_backup.v1", attempt_id: attemptId, files }, null, 2)}\n`;
  writeFileSync(join(attemptDir, "manifest.json"), manifest, "utf8");
  writeFileSync(resolve(ROOT, TARGET), outputBody, "utf8");
  operation.recovery = { path: attemptDir, manifest_sha256: sha256(Buffer.from(manifest)) };
  writeFileSync(join(attemptDir, "result.json"), `${JSON.stringify(operation, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify(operation, null, 2));
