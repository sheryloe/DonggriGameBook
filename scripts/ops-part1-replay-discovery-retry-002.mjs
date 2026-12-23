#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const RELATIVE = "scripts/qa-part1-five-ending-dispatch.mjs";
const TARGET = path.join(ROOT, RELATIVE);
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-replay-discovery-retry-002");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-replay-discovery-retry-002";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const before = readFileSync(TARGET);
let afterText = before.toString("utf8");
const replaceOnce = (source, oldText, newText, label) => {
  const first = source.indexOf(oldText);
  if (first < 0 || source.indexOf(oldText, first + oldText.length) >= 0) throw new Error(`anchor_not_exactly_once:${label}`);
  return source.slice(0, first) + newText + source.slice(first + oldText.length);
};
afterText = replaceOnce(afterText,
  "  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });",
  "  const page = await browser.newPage();",
  "shared-context-page");
afterText = replaceOnce(afterText,
  "const browser = await chromium.launch({ headless: true });\nconst results = [];\ntry {\n  const setup = await browser.newPage();",
  "const browser = await chromium.launch({ headless: true });\nconst context = await browser.newContext({ viewport: { width: 390, height: 844 } });\nconst results = [];\ntry {\n  const setup = await context.newPage();",
  "shared-context-setup");
afterText = replaceOnce(afterText,
  "results.push(await runEnding(browser, selected[index], index + 1, replayPair && index === 0));",
  "results.push(await runEnding(context, selected[index], index + 1, replayPair && index === 0));",
  "shared-context-run");
afterText = replaceOnce(afterText,
  "} finally {\n  await browser.close();\n}",
  "} finally {\n  await context.close();\n  await browser.close();\n}",
  "shared-context-close");
const after = Buffer.from(afterText);
const report = { schema: "donggrol.p1_replay_discovery_retry_002.v1", approval: "APR-P1-LOCAL-CONTINUATION-002", mode: APPLY ? "apply" : "plan", status: APPLY ? "committed" : "planned", classification: "browser-context-storage-isolation", target: RELATIVE, before_sha256: sha256(before), after_sha256: sha256(after), writes_performed: false, recovery: null };

if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation");
  if (sha256(readFileSync(TARGET)) !== report.before_sha256) throw new Error("preimage_drift");
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, id);
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(path.join(backupDir, "files", "scripts"), { recursive: true });
  copyFileSync(TARGET, path.join(backupDir, "files", RELATIVE));
  if (sha256(readFileSync(path.join(backupDir, "files", RELATIVE))) !== report.before_sha256) throw new Error("backup_readback");
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_replay_discovery_retry_002_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), files: [{ relative: RELATIVE, bytes: before.length, sha256: report.before_sha256 }] }, null, 2)}\n`;
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  writeFileSync(TARGET, after);
  if (sha256(readFileSync(TARGET)) !== report.after_sha256) throw new Error("write_readback");
  report.writes_performed = true;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) };
  writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
