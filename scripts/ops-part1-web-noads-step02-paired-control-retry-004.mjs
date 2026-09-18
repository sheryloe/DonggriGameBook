#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const TARGET = "scripts/test-part1-ch01-social-consequence.ts";
const EXPECTED_SHA256 = "6b921670f3332ce47945a6125c913d28d8526ea6c643cd31e67dc9a1eda9d46c";
const CONFIRM = "--confirm-p1-web-noads-step02-paired-control-retry-004";
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-21\\p1-web-noads-step02-paired-control-retry-004";
const EVIDENCE_ROOT = "G:\\Donggri_DevDrive\\storage\\codex-control\\specs\\20260821-donggrolgamebook-p1-web-noads-public-v1\\evidence\\DonggrolGameBook\\2026-08-21\\step-02-paired-control";
const args = new Set(process.argv.slice(2));
for (const arg of args) if (!["--apply", CONFIRM, "--self-test"].includes(arg)) throw new Error(`unknown_argument:${arg}`);
const apply = args.has("--apply");
const confirmed = args.has(CONFIRM);
const selfTest = args.has("--self-test");
if (confirmed && !apply) throw new Error("confirmation_without_apply");
if (selfTest && (apply || confirmed)) throw new Error("self_test_must_be_read_only");
const sha = (value) => crypto.createHash("sha256").update(value).digest("hex");
const json = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const targetPath = path.join(ROOT, TARGET);
const before = fs.readFileSync(targetPath);
if (sha(before) !== EXPECTED_SHA256) throw new Error(`preimage_sha256_mismatch:${sha(before)}:${EXPECTED_SHA256}`);
const oldLine = `reset({}, writerEvent.event_id);
eventRunner.selectChoice(writerChoice);`;
const newLine = `reset({ rescued_writer: true }, writerEvent.event_id);
assert.equal(eventRunner.canSelectChoice(writerChoice), true, "producer fixture does not satisfy rescued_writer precondition");
eventRunner.selectChoice(writerChoice);`;
const beforeText = before.toString("utf8");
if (!beforeText.includes(oldLine)) throw new Error("producer_fixture_preimage_mismatch");
const after = Buffer.from(beforeText.replace(oldLine, newLine));
const report = {
  schema: "donggrol.p1_web_noads_step02_paired_control_retry_004.v1",
  approval: "APR-P1-WEB-NOADS-STEPS-02-19-ALL-001",
  mode: selfTest ? "self-test" : apply ? "apply" : "plan",
  status: selfTest ? "self-test-passed" : apply ? "committed-preverification" : "planned",
  contract: { producer_precondition: "flag:rescued_writer", baseline: 1, treatment: 2, differential: 1 },
  mutation_scope: "paired-control-test-fixture-only",
  product_content_mutated: false,
  target: { relative: TARGET, before_bytes: before.length, before_sha256: sha(before), after_bytes: after.length, after_sha256: sha(after) },
  required_apply_flags: ["--apply", CONFIRM], writes_performed: false, recovery: null,
};
if (apply) {
  if (!confirmed) throw new Error(`missing_confirmation:${CONFIRM}`);
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  const backupPath = path.join(backupDir, "files", TARGET);
  fs.mkdirSync(path.dirname(backupPath), { recursive: true });
  fs.writeFileSync(backupPath, before);
  if (!fs.readFileSync(backupPath).equals(before)) throw new Error("backup_readback_mismatch");
  const manifest = json({ schema: "donggrol.p1_web_noads_step02_retry_004_backup.v1", attempt_id: attemptId, created_at_utc: new Date().toISOString(), targets: [{ relative: TARGET, backup: backupPath, bytes: before.length, sha256: sha(before) }] });
  fs.writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  if (!fs.readFileSync(path.join(backupDir, "prechange-manifest.json")).equals(manifest)) throw new Error("manifest_readback_mismatch");
  fs.writeFileSync(targetPath, after);
  if (!fs.readFileSync(targetPath).equals(after)) throw new Error("target_readback_mismatch");
  report.writes_performed = true;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha(manifest) };
  const reportBytes = json(report);
  fs.mkdirSync(EVIDENCE_ROOT, { recursive: true });
  fs.writeFileSync(path.join(EVIDENCE_ROOT, "retry-004-apply-result.json"), reportBytes);
  fs.writeFileSync(path.join(backupDir, "result.json"), reportBytes);
}
console.log(JSON.stringify(report));
