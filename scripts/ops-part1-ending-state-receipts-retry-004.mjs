#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-ending-state-receipts-retry-004");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-ending-state-receipts-retry-004";
const read = (relative) => readFileSync(path.resolve(ROOT, relative));
const readText = (relative) => read(relative).toString("utf8");
const readLf = (relative) => readText(relative).replaceAll("\r\n", "\n");
const textBuffer = (relative, body) => Buffer.from(readText(relative).includes("\r\n") ? body.replaceAll("\n", "\r\n") : body);
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const replaceOnce = (source, before, after, label) => {
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) throw new Error(`anchor_not_exactly_once:${label}`);
  return source.slice(0, first) + after + source.slice(first + before.length);
};

const outputs = new Map();
outputs.set("apps/part1/src/utils/endingReceipt.ts", read("scripts/templates/p1-ending-state-receipt/endingReceipt.ts"));
let result = readLf("apps/part1/src/screens/ResultScreen.tsx");
result = replaceOnce(result, 'import { buildPart1EndingReceipt } from "../utils/endingReceipt";', 'import { tryBuildPart1EndingReceipt } from "../utils/endingReceipt";', "result-try-import");
result = replaceOnce(result, "  const endingReceipt = ending ? buildPart1EndingReceipt(store, ending.endingId) : null;", "  const endingReceipt = ending ? tryBuildPart1EndingReceipt(store, ending.endingId) : null;", "result-try-build");
result = replaceOnce(
  result,
  "        {endingReceipt ? (\n          <section",
  `        {ending && !endingReceipt ? (
          <section className="objective-panel tactical-frame" role="status" data-testid="part1-ending-state-receipt-unavailable" style={{ background: "rgba(0,0,0,0.44)", border: "1px solid rgba(255,176,110,0.28)", marginTop: "16px" }}>
            <p className="panel-label">선택 계보 검증 불가</p>
            <p>이 저장 상태에는 결말을 만든 실제 선택 근거가 충분히 남아 있지 않습니다. 정적 사유를 대신 표시하지 않습니다.</p>
          </section>
        ) : null}

        {endingReceipt ? (
          <section`,
  "result-unavailable-surface",
);
outputs.set("apps/part1/src/screens/ResultScreen.tsx", textBuffer("apps/part1/src/screens/ResultScreen.tsx", result));

const rows = [...outputs].map(([relative, after]) => {
  const before = read(relative);
  return { relative, before, after, before_bytes: before.length, before_sha256: sha256(before), after_bytes: after.length, after_sha256: sha256(after), changed: !before.equals(after) };
});
const report = {
  schema: "donggrol.p1_ending_state_receipt_retry_004.v1",
  approval: "APR-P1-LOCAL-CONTINUATION-002",
  cause: "non-evidence long-route fixtures reach RESULT without cross-chapter choice lineage; UI must report unavailable instead of inventing or crashing",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  targets: rows.map(({ before, after, ...row }) => row),
  required_apply_flags: ["--apply", "--confirm-part1-ending-state-receipts-retry-004"],
  excluded: ["content mutation", "P2-P4 mutation", "TTS", "media", "git", "delete", "deploy"],
  writes_performed: false,
  recovery: null,
};

if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation:--confirm-part1-ending-state-receipts-retry-004");
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, id);
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(backupDir, { recursive: true });
  const manifestRows = [];
  for (const row of rows) {
    const destination = path.join(backupDir, "files", row.relative);
    mkdirSync(path.dirname(destination), { recursive: true });
    copyFileSync(path.resolve(ROOT, row.relative), destination);
    const copied = readFileSync(destination);
    if (sha256(copied) !== row.before_sha256) throw new Error(`backup_readback:${row.relative}`);
    manifestRows.push({ relative: row.relative, bytes: row.before_bytes, sha256: row.before_sha256 });
  }
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_ending_state_receipt_retry_004_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), files: manifestRows }, null, 2)}\n`;
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  for (const row of rows) if (row.changed) writeFileSync(path.resolve(ROOT, row.relative), row.after);
  for (const row of rows) if (sha256(read(row.relative)) !== row.after_sha256) throw new Error(`write_readback:${row.relative}`);
  report.writes_performed = true;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) };
  writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}

console.log(JSON.stringify(report, null, 2));
