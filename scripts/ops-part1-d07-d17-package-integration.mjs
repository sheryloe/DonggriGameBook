#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
const ROOT = path.resolve(import.meta.dirname, "..");
const TARGET = path.join(ROOT, "package.json");
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-d07-d17-package-integration");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-d07-d17-package-integration";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const before = readFileSync(TARGET);
let text = before.toString("utf8");
const replaceOnce = (source, oldText, newText, label) => {
  const first = source.indexOf(oldText);
  if (first < 0 || source.indexOf(oldText, first + oldText.length) >= 0) throw new Error(`anchor_not_exactly_once:${label}`);
  return source.slice(0, first) + newText + source.slice(first + oldText.length);
};
text = replaceOnce(text,
  '    "qa:part1:five-ending-dispatch": "node scripts/qa-part1-five-ending-dispatch.mjs http://127.0.0.1:5181/",',
  '    "qa:part1:five-ending-dispatch": "node scripts/qa-part1-five-ending-dispatch.mjs http://127.0.0.1:5181/",\n    "qa:part1:bounded-state-reachability": "node scripts/audit-part1-bounded-state-reachability.mjs && node scripts/audit-part1-bounded-state-reachability.mjs --self-test-missing-producer && node scripts/audit-part1-bounded-state-reachability.mjs --self-test-choke-trace-order && node scripts/audit-part1-bounded-state-reachability.mjs --self-test-trace-stale && node scripts/audit-part1-bounded-state-reachability.mjs --self-test-truth-cube-drift",\n    "ops:part1:d07-bounded-reachability": "scripts\\\\ops-part1-d07-bounded-reachability.bat",',
  "d07-scripts");
text = replaceOnce(text,
  '    "qa:part1:deadlines": "node scripts/test-part1-deadlines.mjs",',
  '    "qa:part1:deadlines": "node scripts/test-part1-deadlines.mjs",\n    "qa:part1:terminal-failure-ledger": "node scripts/audit-part1-terminal-failure-ledger.mjs && npx tsx scripts/test-part1-terminal-failure-receipt.ts",\n    "ops:part1:terminal-failure-ledger": "scripts\\\\ops-part1-terminal-failure-ledger.bat",',
  "d17-scripts");
text = replaceOnce(text,
  'npm run qa:part1:story-audio && npm run qa:part1:deadlines && npm run qa:part1:endings',
  'npm run qa:part1:story-audio && npm run qa:part1:deadlines && npm run qa:part1:terminal-failure-ledger && npm run qa:part1:endings',
  "d17-content-guard");
text = replaceOnce(text,
  'npm run qa:part1:flow && npm run qa:part1:executable-state-graph && npm run qa:part1:semantic-path-count',
  'npm run qa:part1:flow && npm run qa:part1:executable-state-graph && npm run qa:part1:bounded-state-reachability && npm run qa:part1:semantic-path-count',
  "d07-content-guard");
const after = Buffer.from(text);
const report = { schema: "donggrol.p1_d07_d17_package_integration.v1", approval: "APR-P1-LOCAL-CONTINUATION-002", mode: APPLY ? "apply" : "plan", status: APPLY ? "committed" : "planned", before_sha256: sha256(before), after_sha256: sha256(after), writes_performed: false, recovery: null };
if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation");
  if (sha256(readFileSync(TARGET)) !== report.before_sha256) throw new Error("preimage_drift");
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, id);
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(path.join(backupDir, "files"), { recursive: true });
  copyFileSync(TARGET, path.join(backupDir, "files", "package.json"));
  if (sha256(readFileSync(path.join(backupDir, "files", "package.json"))) !== report.before_sha256) throw new Error("backup_readback");
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_d07_d17_package_integration_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), files: [{ relative: "package.json", bytes: before.length, sha256: report.before_sha256 }] }, null, 2)}\n`;
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  writeFileSync(TARGET, after);
  if (sha256(readFileSync(TARGET)) !== report.after_sha256) throw new Error("write_readback");
  report.writes_performed = true;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) };
  writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
