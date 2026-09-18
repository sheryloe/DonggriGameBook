#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-terminal-failure-ledger-retry-001");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-terminal-failure-ledger-retry-001";
const readBuffer = (relative) => readFileSync(path.resolve(ROOT, relative));
const readText = (relative) => readBuffer(relative).toString("utf8");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const replaceOnce = (source, before, after, label) => {
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) throw new Error(`anchor_not_exactly_once:${label}`);
  return source.slice(0, first) + after + source.slice(first + before.length);
};
const outputs = new Map();
outputs.set("apps/part1/src/utils/terminalFailure.ts", Buffer.from(replaceOnce(
  readText("apps/part1/src/utils/terminalFailure.ts"),
  'from "../../types/game";',
  'from "../types/game";',
  "terminal-failure-import",
)));
let store = readText("apps/part1/src/store/gameStore.ts");
store = replaceOnce(
  store,
  "return { elapsedHours, day, timeBlock, stats, inventory, restCount, safehouseRestBudgets, ...applyDeadlineState(nextState), ...criticalFailurePatch(nextState, stats) };",
  "return { elapsedHours, day, timeBlock, stats, inventory, restCount, safehouseRestBudgets, ...applyDeadlineState(nextState), ...criticalFailurePatch(nextState, stats, undefined) };",
  "healing-rest-source",
);
store = replaceOnce(
  store,
  "return { stats, inventory, survivalLog, itemRuntimeReceipts: [...state.itemRuntimeReceipts, receipt].slice(-100), ...criticalFailurePatch(nextState, stats) };",
  "return { stats, inventory, survivalLog, itemRuntimeReceipts: [...state.itemRuntimeReceipts, receipt].slice(-100), ...criticalFailurePatch(nextState, stats, undefined) };",
  "healing-item-source",
);
outputs.set("apps/part1/src/store/gameStore.ts", Buffer.from(store));

const rows = [...outputs].map(([relative, after]) => { const before = readBuffer(relative); return { relative, before, after, before_bytes: before.length, before_sha256: sha256(before), after_bytes: after.length, after_sha256: sha256(after), changed: !before.equals(after) }; });
const report = { schema: "donggrol.p1_terminal_failure_ledger_retry_001_ops.v1", approval: "APR-P1-D17-TERMINAL-FAILURE-RETRY-001", mode: APPLY ? "apply" : "plan", status: APPLY ? "committed-preverification" : "planned", correction_anchors: 3, required_apply_flags: ["--apply", "--confirm-part1-terminal-failure-ledger-retry-001"], targets: rows.map(({ before, after, ...row }) => row), previous_attempt_preserved: true, excluded: ["package.json", "SDD", "P2-P4", "TTS", "git", "delete", "deploy"], writes_performed: false, recovery: null };
if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation:--confirm-part1-terminal-failure-ledger-retry-001");
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, id); if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`); mkdirSync(BACKUP_ROOT, { recursive: true }); mkdirSync(backupDir, { recursive: false });
  const manifestRows = [];
  for (const row of rows) { const destination = path.join(backupDir, "files", row.relative); mkdirSync(path.dirname(destination), { recursive: true }); copyFileSync(path.resolve(ROOT, row.relative), destination); const copied = readFileSync(destination); if (sha256(copied) !== row.before_sha256 || copied.length !== row.before_bytes) throw new Error(`backup_readback:${row.relative}`); manifestRows.push({ relative: row.relative, bytes: row.before_bytes, sha256: row.before_sha256 }); }
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_terminal_failure_ledger_retry_001_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), files: manifestRows }, null, 2)}\n`; writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  for (const row of rows) if (row.changed) writeFileSync(path.resolve(ROOT, row.relative), row.after);
  for (const row of rows) if (sha256(readBuffer(row.relative)) !== row.after_sha256) throw new Error(`write_readback:${row.relative}`);
  report.writes_performed = true; report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) }; writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
