#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-d17-ledger-contingency");
const APPROVAL = "APR-P1-D17-LEDGER-CONTINGENCY-RETRY-002";
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-d17-ledger-contingency-retry-002";
const LEDGER_PATH = "docs/ops/PART1_TERMINAL_FAILURE_LEDGER.json";
const EXPECTED_ADDED_IDS = [
  "TF::CH05::killed::choice_effect::EV_CH05_ENTRY::ch05_contingency_entry::2",
  "TF::CH05::turned::choice_effect::EV_CH05_ENTRY::ch05_contingency_entry::4",
];
const readBuffer = (relative) => readFileSync(path.resolve(ROOT, relative));
const readText = (relative) => readBuffer(relative).toString("utf8");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const jsonText = (value) => `${JSON.stringify(value, null, 2)}\n`;
const replaceOnce = (source, before, after, label) => {
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) throw new Error(`anchor_not_exactly_once:${label}`);
  return source.slice(0, first) + after + source.slice(first + before.length);
};
const ensureOnce = (source, before, after, label) => {
  const beforeCount = source.split(before).length - 1;
  const afterCount = source.split(after).length - 1;
  if (beforeCount === 1 && afterCount === 0) return replaceOnce(source, before, after, label);
  if (beforeCount === 0 && afterCount === 1) return source;
  throw new Error(`anchor_not_old_or_applied:${label}:${beforeCount}:${afterCount}`);
};

const oldCounts = "{ total: 266, authored_hazard_effects: 130, travel_contamination: 62, combat_exposure: 62, deadline_triggers: 12, killed: 82, turned: 172, deadline: 12 }";
const newCounts = "{ total: 268, authored_hazard_effects: 132, travel_contamination: 62, combat_exposure: 62, deadline_triggers: 12, killed: 83, turned: 173, deadline: 12 }";
const libPath = "scripts/lib/part1-terminal-signature-ledger.mjs";
const testPath = "scripts/test-part1-terminal-failure-receipt.ts";
const desiredLib = ensureOnce(readText(libPath), oldCounts, newCounts, "d17-count-contract");
let desiredTest = readText(testPath);
desiredTest = ensureOnce(desiredTest, "assert.equal(ledger.rows.length, 266);", "assert.equal(ledger.rows.length, 268);", "receipt-total");
desiredTest = ensureOnce(desiredTest, "assert.equal(new Set(ledger.rows.map((row) => row.signature_id)).size, 266);", "assert.equal(new Set(ledger.rows.map((row) => row.signature_id)).size, 268);", "receipt-unique");
desiredTest = ensureOnce(desiredTest, 'assert.equal(ledger.rows.filter((row) => row.kind === "killed").length, 82);', 'assert.equal(ledger.rows.filter((row) => row.kind === "killed").length, 83);', "receipt-killed");
desiredTest = ensureOnce(desiredTest, 'assert.equal(ledger.rows.filter((row) => row.kind === "turned").length, 172);', 'assert.equal(ledger.rows.filter((row) => row.kind === "turned").length, 173);', "receipt-turned");
desiredTest = ensureOnce(desiredTest, "PASS signatures=${ledger.rows.length} killed=82 turned=172", "PASS signatures=${ledger.rows.length} killed=83 turned=173", "receipt-console");

const desiredModuleUrl = `data:text/javascript;base64,${Buffer.from(desiredLib).toString("base64")}`;
const { buildPart1TerminalSignatureLedger } = await import(desiredModuleUrl);
const beforeLedger = JSON.parse(readText(LEDGER_PATH));
const desiredLedger = buildPart1TerminalSignatureLedger(ROOT);
const beforeById = new Map(beforeLedger.rows.map((row) => [row.signature_id, row]));
const desiredById = new Map(desiredLedger.rows.map((row) => [row.signature_id, row]));
const preservedRows = beforeLedger.rows.filter((row) => JSON.stringify(desiredById.get(row.signature_id)) === JSON.stringify(row));
const addedIds = desiredLedger.rows.filter((row) => !beforeById.has(row.signature_id)).map((row) => row.signature_id);
const alreadyApplied = beforeLedger.rows.length === 268 && beforeLedger.rows_sha256 === desiredLedger.rows_sha256 && preservedRows.length === 268;
if (!alreadyApplied && (beforeLedger.rows.length !== 266 || preservedRows.length !== 266)) throw new Error(`existing_rows_not_preserved:${preservedRows.length}`);
if (!alreadyApplied && JSON.stringify(addedIds) !== JSON.stringify(EXPECTED_ADDED_IDS)) throw new Error(`added_rows_not_exact:${JSON.stringify(addedIds)}`);
if (alreadyApplied && addedIds.length !== 0) throw new Error(`already_applied_added_rows:${JSON.stringify(addedIds)}`);
for (const id of EXPECTED_ADDED_IDS) if (!desiredById.has(id)) throw new Error(`desired_signature_missing:${id}`);

const outputs = new Map([
  [libPath, Buffer.from(desiredLib)],
  [testPath, Buffer.from(desiredTest)],
  [LEDGER_PATH, Buffer.from(jsonText(desiredLedger))],
]);
const rows = [...outputs].map(([relative, after]) => {
  const before = readBuffer(relative);
  return { relative, before, after, before_bytes: before.length, before_sha256: sha256(before), after_bytes: after.length, after_sha256: sha256(after), changed: !before.equals(after) };
});
const report = {
  schema: "donggrol.p1_d17_ledger_contingency_retry_002_ops.v1",
  approval: APPROVAL,
  mode: APPLY ? "apply" : "plan",
  status: alreadyApplied ? "already-applied-no-write" : APPLY ? "committed-preverification" : "planned",
  required_apply_flags: ["--apply", "--confirm-part1-d17-ledger-contingency"],
  before_rows: beforeLedger.rows.length,
  after_rows: desiredLedger.rows.length,
  preserved_rows: preservedRows.length,
  added_signature_ids: alreadyApplied ? EXPECTED_ADDED_IDS : addedIds,
  before_rows_sha256: beforeLedger.rows_sha256,
  after_rows_sha256: desiredLedger.rows_sha256,
  targets: rows.map(({ before, after, ...row }) => row),
  excluded: ["package.json", "SDD", "P2-P4", "other content", "git", "delete", "deploy"],
  writes_performed: false,
  recovery: null,
};

if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation:--confirm-part1-d17-ledger-contingency");
  if (alreadyApplied) {
    console.log(JSON.stringify(report, null, 2));
    process.exit(0);
  }
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, id);
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(BACKUP_ROOT, { recursive: true });
  mkdirSync(backupDir, { recursive: false });
  const manifestRows = [];
  for (const row of rows) {
    const destination = path.join(backupDir, "files", row.relative);
    mkdirSync(path.dirname(destination), { recursive: true });
    copyFileSync(path.resolve(ROOT, row.relative), destination);
    const copied = readFileSync(destination);
    if (sha256(copied) !== row.before_sha256 || copied.length !== row.before_bytes) throw new Error(`backup_readback:${row.relative}`);
    manifestRows.push({ relative: row.relative, bytes: row.before_bytes, sha256: row.before_sha256 });
  }
  const manifest = jsonText({ schema: "donggrol.p1_d17_ledger_contingency_retry_002_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), approval: APPROVAL, files: manifestRows });
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  for (const row of rows) if (row.changed) writeFileSync(path.resolve(ROOT, row.relative), row.after);
  for (const row of rows) if (sha256(readBuffer(row.relative)) !== row.after_sha256) throw new Error(`write_readback:${row.relative}`);
  report.writes_performed = rows.some((row) => row.changed);
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) };
  writeFileSync(path.join(backupDir, "result.json"), jsonText(report));
}

console.log(JSON.stringify(report, null, 2));
