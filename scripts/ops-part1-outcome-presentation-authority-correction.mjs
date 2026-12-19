import { createHash, randomBytes } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REVIEW = resolve(ROOT, "../../storage/codex-control/reports/DonggrolGameBook/2026-08-15/p1-quality-ledgers/reviews/reviewer-d-outcome-adjudication.json");
const TEMPLATE = "scripts/templates/part1-outcome-presentation-authority-correction/audit-part1-outcome-presentation.mjs";
const TARGETS = ["scripts/audit-part1-outcome-presentation.mjs", "package.json"];
const CONFIRM = "--confirm-part1-outcome-presentation-authority-correction";
const BACKUP_ROOT = "E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-outcome-presentation-authority-correction";
const EXPECTED_REVIEW_SHA256 = "048c79e071e4974d957c409953cb6d6e9cda7db09682de1af3225ae1c7fb37d0";
const PACKAGE_GATE = "scripts\\audit-part1-outcome-presentation.bat --audit-runtime && scripts\\audit-part1-outcome-presentation.bat --self-test=missing-row && scripts\\audit-part1-outcome-presentation.bat --self-test=invalid-decision && scripts\\audit-part1-outcome-presentation.bat --self-test=unknown-event && scripts\\audit-part1-outcome-presentation.bat --self-test=changed-decision && scripts\\audit-part1-outcome-presentation.bat --self-test=missing-event && scripts\\audit-part1-outcome-presentation.bat --self-test=extra-event && scripts\\audit-part1-outcome-presentation.bat --self-test=changed-choice-id && scripts\\audit-part1-outcome-presentation.bat --self-test=changed-effect && scripts\\audit-part1-outcome-presentation.bat --self-test=changed-visible-field && scripts\\audit-part1-outcome-presentation.bat --self-test=allowed-preview-drift && scripts\\audit-part1-outcome-presentation.bat --self-test=allowed-quest-metadata-drift";
const PROTECTED = {
  "apps/part1/src/index.css": "7186f9303a6cc634bdb641bcd4618281dd8f0a70cc0f2cb3d4dc1176f7f1dd2d",
  "apps/part1/src/content/outcomePresentationManifest.ts": "7fa4086866033dcae025a195cfc192f117c21046cc52630e621f31c7d9c083c6",
  "private/content/data/chapters/ch01.json": "612aee0ba994ab28558c437c1553fa8ab4eb3d2b8999e75615bd0dcda8aac835",
  "private/content/data/chapters/ch02.json": "969dafad7f9bb7db9b39a90f894713a4a1738578f3efd2318632da54a3480937",
  "private/content/data/chapters/ch03.json": "3c4736a5bc37629383030732d4021c8035ce5abc1f342ef6fae71d41d23bedf9",
  "private/content/data/chapters/ch04.json": "e7679fc52c0117443422acfccf9a66d7ecf1ca579dbb19377d89acefbe2f5f95",
  "private/content/data/chapters/ch05.json": "037ea0191c2bf36e3ed6ea0f1f26b41c906448884e008c3a322aa1f8666670dd",
  "public/runtime-content/game-content-pack.json": "1622ca352124b367beb4632e0e5688f15b6942eab150eb29fdfdc1b147655892",
};

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const absolute = (path) => resolve(ROOT, path);
const read = (path) => readFileSync(absolute(path), "utf8");
const hashFile = (path) => sha256(readFileSync(absolute(path)));

function desiredPackage(source) {
  const parsed = JSON.parse(source);
  if (!parsed.scripts?.["qa:part1:outcome-presentation"]) throw new Error("package_gate_missing");
  if (parsed.scripts["qa:part1:outcome-presentation"] === PACKAGE_GATE) return source;
  const before = `    "qa:part1:outcome-presentation": ${JSON.stringify(parsed.scripts["qa:part1:outcome-presentation"])},`;
  const after = `    "qa:part1:outcome-presentation": ${JSON.stringify(PACKAGE_GATE)},`;
  const count = source.split(before).length - 1;
  if (count !== 1) throw new Error(`package_gate_replace_cardinality:${count}`);
  return source.replace(before, after);
}

if (sha256(readFileSync(REVIEW)) !== EXPECTED_REVIEW_SHA256) throw new Error("historical_reviewer_authority_drift");
for (const [path, expected] of Object.entries(PROTECTED)) {
  const actual = hashFile(path);
  if (actual !== expected) throw new Error(`protected_hash_drift:${path}:${expected}:${actual}`);
}
const before = Object.fromEntries(TARGETS.map((path) => [path, read(path)]));
const after = {
  "scripts/audit-part1-outcome-presentation.mjs": read(TEMPLATE),
  "package.json": desiredPackage(before["package.json"]),
};
const changed = TARGETS.filter((path) => before[path] !== after[path]);
const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes(CONFIRM);
if (apply !== confirmed) throw new Error(`double_confirmation_required:--apply:${CONFIRM}`);

let recovery = null;
if (apply) {
  const attemptId = `${new Date().toISOString().replace(/[-:.TZ]/gu, "").slice(0, 17)}-${randomBytes(4).toString("hex")}`;
  const attemptDir = resolve(BACKUP_ROOT, attemptId);
  let bytes = 0;
  for (const path of TARGETS) {
    const backupPath = resolve(attemptDir, path);
    mkdirSync(dirname(backupPath), { recursive: true });
    copyFileSync(absolute(path), backupPath);
    if (sha256(readFileSync(backupPath)) !== hashFile(path)) throw new Error(`backup_hash_mismatch:${path}`);
    bytes += statSync(absolute(path)).size;
  }
  const manifest = {
    schema: "donggrol.part1.outcome_presentation_authority_correction_backup.v1",
    attempt_id: attemptId,
    approval: "APR-P1-OUTCOME-PRESENTATION-AUTHORITY-CORRECTION-001",
    targets: TARGETS.map((path) => ({ path, bytes: statSync(absolute(path)).size, sha256: hashFile(path) })),
    historical_reviewer: { path: REVIEW, sha256: EXPECTED_REVIEW_SHA256, preserved: true },
    protected: PROTECTED,
  };
  const manifestText = `${JSON.stringify(manifest, null, 2)}\n`;
  writeFileSync(resolve(attemptDir, "manifest.json"), manifestText, "utf8");
  for (const path of changed) writeFileSync(absolute(path), after[path], "utf8");
  if (sha256(readFileSync(REVIEW)) !== EXPECTED_REVIEW_SHA256) throw new Error("historical_reviewer_postwrite_drift");
  for (const [path, expected] of Object.entries(PROTECTED)) if (hashFile(path) !== expected) throw new Error(`protected_postwrite_drift:${path}`);
  recovery = { path: attemptDir, manifest_sha256: sha256(manifestText), files: TARGETS.length, bytes };
}

console.log(JSON.stringify({
  schema: "donggrol.part1.outcome_presentation_authority_correction_ops.v1",
  mode: apply ? "apply" : "plan",
  pass: true,
  changed,
  targets: TARGETS.map((path) => ({ path, before_sha256: sha256(before[path]), after_sha256: sha256(after[path]) })),
  historical_reviewer_sha256: EXPECTED_REVIEW_SHA256,
  protected: PROTECTED,
  recovery,
}, null, 2));
