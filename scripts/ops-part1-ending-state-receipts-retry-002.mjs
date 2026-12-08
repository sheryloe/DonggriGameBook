#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-ending-state-receipts-retry-002");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-ending-state-receipts-retry-002";
const readBuffer = (relative) => readFileSync(path.resolve(ROOT, relative));
const readText = (relative) => readBuffer(relative).toString("utf8");
const readLf = (relative) => readText(relative).replaceAll("\r\n", "\n");
const textBuffer = (relative, body) => Buffer.from(readText(relative).includes("\r\n") ? body.replaceAll("\n", "\r\n") : body);
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const jsonText = (value) => `${JSON.stringify(value, null, 2)}\n`;
const replaceOnce = (source, before, after, label) => {
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) throw new Error(`anchor_not_exactly_once:${label}`);
  return source.slice(0, first) + after + source.slice(first + before.length);
};

function mutations() {
  const outputs = new Map();
  let survival = readLf("apps/part1/src/utils/survival.ts");
  survival = replaceOnce(survival, '\nimport { buildPart1EndingReceipt, type Part1EndingReceipt } from "./endingReceipt";', "", "selector-receipt-import");
  survival = replaceOnce(survival, "  closingScene: string[];\n  receipt: Part1EndingReceipt;\n  reasons: string[];", "  closingScene: string[];\n  reasons: string[];", "selector-receipt-field");
  survival = replaceOnce(survival, "      : [],\n    receipt: buildPart1EndingReceipt(state, rule.ending_id),\n    reasons:", "      : [],\n    reasons:", "selector-receipt-return");
  outputs.set("apps/part1/src/utils/survival.ts", textBuffer("apps/part1/src/utils/survival.ts", survival));

  let result = readLf("apps/part1/src/screens/ResultScreen.tsx");
  result = replaceOnce(result, 'import { buildPart1ResultReceipt } from "../utils/resultReceipt";', 'import { buildPart1ResultReceipt } from "../utils/resultReceipt";\nimport { buildPart1EndingReceipt } from "../utils/endingReceipt";', "result-receipt-import");
  result = replaceOnce(result, "  const decisionReceipt = buildPart1ResultReceipt({ chapterId: chapter.chapter_id, flags, stats, completedEvents, survivalLog });", "  const decisionReceipt = buildPart1ResultReceipt({ chapterId: chapter.chapter_id, flags, stats, completedEvents, survivalLog });\n  const endingReceipt = ending ? buildPart1EndingReceipt(store, ending.endingId) : null;", "result-receipt-build");
  result = result.replaceAll("ending.receipt.", "endingReceipt.");
  result = replaceOnce(result, "        {ending ? (\n          <section\n            className=\"objective-panel tactical-frame\"\n            data-testid=\"part1-ending-state-receipt\"", "        {endingReceipt ? (\n          <section\n            className=\"objective-panel tactical-frame\"\n            data-testid=\"part1-ending-state-receipt\"", "result-receipt-condition");
  outputs.set("apps/part1/src/screens/ResultScreen.tsx", textBuffer("apps/part1/src/screens/ResultScreen.tsx", result));
  return outputs;
}

const outputs = mutations();
const rows = [...outputs].map(([relative, after]) => {
  const before = readBuffer(relative);
  return { relative, before, after, before_bytes: before.length, before_sha256: sha256(before), after_bytes: after.length, after_sha256: sha256(after), changed: !before.equals(after) };
});
const report = {
  schema: "donggrol.p1_ending_state_receipt_retry_002.v1",
  approval: "APR-P1-LOCAL-CONTINUATION-002",
  cause: "ending selector unit fixtures intentionally omit runtime choice lineage; receipt construction belongs at the completed ResultScreen boundary",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  targets: rows.map(({ before, after, ...row }) => row),
  required_apply_flags: ["--apply", "--confirm-part1-ending-state-receipts-retry-002"],
  excluded: ["content mutation", "P2-P4 mutation", "TTS", "media", "git", "delete", "deploy"],
  writes_performed: false,
  recovery: null,
};

if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation:--confirm-part1-ending-state-receipts-retry-002");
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
    if (sha256(copied) !== row.before_sha256) throw new Error(`backup_readback:${row.relative}`);
    manifestRows.push({ relative: row.relative, bytes: row.before_bytes, sha256: row.before_sha256 });
  }
  const manifest = jsonText({ schema: "donggrol.p1_ending_state_receipt_retry_002_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), files: manifestRows });
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  for (const row of rows) if (row.changed) writeFileSync(path.resolve(ROOT, row.relative), row.after);
  for (const row of rows) if (sha256(readBuffer(row.relative)) !== row.after_sha256) throw new Error(`write_readback:${row.relative}`);
  report.status = "committed-preverification";
  report.writes_performed = true;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) };
  writeFileSync(path.join(backupDir, "result.json"), jsonText(report));
}

console.log(JSON.stringify(report, null, 2));
