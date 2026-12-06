#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const TARGET = "scripts/test-part1-ch01-social-consequence.ts";
const EXPECTED_SHA256 = "cd505678e8f2469e24d0d03ac11cec41bf879dec9c7b29a4621150e24a8ba7f9";
const CONFIRM = "--confirm-p1-web-noads-step02-paired-control-retry-003";
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-21\\p1-web-noads-step02-paired-control-retry-003";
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
const beforeText = before.toString("utf8");

const oldControl = `eventRunner.selectChoice(signalChoice);
assert.equal(Number(useGameStore.getState().stats["reputation.record_bureau"] ?? 0), 0, "conditional reputation leaked without producer flag");`;
const newControl = `eventRunner.selectChoice(signalChoice);
const controlReputation = Number(useGameStore.getState().stats["reputation.record_bureau"] ?? 0);
assert.equal(controlReputation, 1, "unconditional reputation baseline is incorrect without producer flag");`;
const oldTreatment = `eventRunner.selectChoice(signalChoice);
assert.equal(Number(useGameStore.getState().stats["reputation.record_bureau"] ?? 0), 1, "conditional reputation did not apply after producer");
console.log("[part1-ch01-social-consequence] PASS producer=flag+trust control=0 treatment=1 leakage=0");`;
const newTreatment = `eventRunner.selectChoice(signalChoice);
const treatmentReputation = Number(useGameStore.getState().stats["reputation.record_bureau"] ?? 0);
assert.equal(treatmentReputation, 2, "conditional reputation did not add to the unconditional baseline after producer");
assert.equal(treatmentReputation - controlReputation, 1, "paired-control conditional reputation differential is incorrect");
console.log("[part1-ch01-social-consequence] PASS producer=flag+trust baseline=1 treatment=2 differential=1");`;
if (!beforeText.includes(oldControl)) throw new Error("control_assertion_preimage_mismatch");
if (!beforeText.includes(oldTreatment)) throw new Error("treatment_assertion_preimage_mismatch");
const after = Buffer.from(beforeText.replace(oldControl, newControl).replace(oldTreatment, newTreatment));

const report = {
  schema: "donggrol.p1_web_noads_step02_paired_control_retry_003.v1",
  approval: "APR-P1-WEB-NOADS-STEPS-02-19-ALL-001",
  mode: selfTest ? "self-test" : apply ? "apply" : "plan",
  status: selfTest ? "self-test-passed" : apply ? "committed-preverification" : "planned",
  contract: { baseline: 1, treatment: 2, differential: 1 },
  mutation_scope: "paired-control-test-expectations-and-pass-message-only",
  product_content_mutated: false,
  target: { relative: TARGET, before_bytes: before.length, before_sha256: sha(before), after_bytes: after.length, after_sha256: sha(after) },
  required_apply_flags: ["--apply", CONFIRM],
  writes_performed: false,
  recovery: null,
};

if (apply) {
  if (!confirmed) throw new Error(`missing_confirmation:${CONFIRM}`);
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  const backupPath = path.join(backupDir, "files", TARGET);
  fs.mkdirSync(path.dirname(backupPath), { recursive: true });
  fs.writeFileSync(backupPath, before);
  if (!fs.readFileSync(backupPath).equals(before)) throw new Error("backup_readback_mismatch");
  const manifest = json({ schema: "donggrol.p1_web_noads_step02_retry_003_backup.v1", attempt_id: attemptId, created_at_utc: new Date().toISOString(), targets: [{ relative: TARGET, backup: backupPath, bytes: before.length, sha256: sha(before) }] });
  fs.writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  if (!fs.readFileSync(path.join(backupDir, "prechange-manifest.json")).equals(manifest)) throw new Error("manifest_readback_mismatch");
  fs.writeFileSync(targetPath, after);
  if (!fs.readFileSync(targetPath).equals(after)) throw new Error("target_readback_mismatch");
  report.writes_performed = true;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha(manifest) };
  const reportBytes = json(report);
  fs.mkdirSync(EVIDENCE_ROOT, { recursive: true });
  fs.writeFileSync(path.join(EVIDENCE_ROOT, "retry-003-apply-result.json"), reportBytes);
  fs.writeFileSync(path.join(backupDir, "result.json"), reportBytes);
}

console.log(JSON.stringify(report));
