#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
const ROOT = path.resolve(import.meta.dirname, "..");
const RELATIVE = "scripts/qa-part1-five-ending-dispatch.mjs";
const TARGET = path.join(ROOT, RELATIVE);
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-replay-discovery-retry-003");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-replay-discovery-retry-003";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const before = readFileSync(TARGET);
const oldText = `  if (verifyNewGameReset) {
    await page.getByTestId("part1-new-game-from-ending").click();`;
const newText = `  if (verifyNewGameReset) {
    const expectedAudioPreference = JSON.stringify({ bgm: 0.35, sfx: 0.55, voice: 0.75 });
    await page.evaluate((value) => localStorage.setItem("part1-audio-mix-v1", value), expectedAudioPreference);
    await page.getByTestId("part1-new-game-from-ending").click();`;
let text = before.toString("utf8");
const first = text.indexOf(oldText);
if (first < 0 || text.indexOf(oldText, first + oldText.length) >= 0) throw new Error("anchor_not_exactly_once:audio-preference-setup");
text = text.slice(0, first) + newText + text.slice(first + oldText.length);
const oldEvaluate = `    const reset = await page.evaluate((key) => {
      const current = window.__part1Store.getState();`;
const newEvaluate = `    const reset = await page.evaluate((input) => {
      const [key, expectedAudioPreference] = input;
      const current = window.__part1Store.getState();`;
const evaluateFirst = text.indexOf(oldEvaluate);
if (evaluateFirst < 0 || text.indexOf(oldEvaluate, evaluateFirst + oldEvaluate.length) >= 0) throw new Error("anchor_not_exactly_once:audio-preference-evaluate");
text = text.slice(0, evaluateFirst) + newEvaluate + text.slice(evaluateFirst + oldEvaluate.length);
const oldField = `audio_preserved: localStorage.getItem("part1-audio-mix-v1") !== null,`;
const newField = `audio_preserved: localStorage.getItem("part1-audio-mix-v1") === expectedAudioPreference,`;
const fieldFirst = text.indexOf(oldField);
if (fieldFirst < 0 || text.indexOf(oldField, fieldFirst + oldField.length) >= 0) throw new Error("anchor_not_exactly_once:audio-preference-readback");
text = text.slice(0, fieldFirst) + newField + text.slice(fieldFirst + oldField.length);
const oldArgument = `    }, replayStorageKey);`;
const newArgument = `    }, [replayStorageKey, expectedAudioPreference]);`;
const argumentFirst = text.indexOf(oldArgument);
if (argumentFirst < 0 || text.indexOf(oldArgument, argumentFirst + oldArgument.length) >= 0) throw new Error("anchor_not_exactly_once:audio-preference-argument");
text = text.slice(0, argumentFirst) + newArgument + text.slice(argumentFirst + oldArgument.length);
const oldPass = `reset.terminal === 0 && reset.archive === expectedDiscoveryCount;`;
const newPass = `reset.terminal === 0 && reset.archive === expectedDiscoveryCount && reset.audio_preserved;`;
const passFirst = text.indexOf(oldPass);
if (passFirst < 0 || text.indexOf(oldPass, passFirst + oldPass.length) >= 0) throw new Error("anchor_not_exactly_once:audio-preference-pass");
text = text.slice(0, passFirst) + newPass + text.slice(passFirst + oldPass.length);
const after = Buffer.from(text);
const report = { schema: "donggrol.p1_replay_discovery_retry_003.v1", approval: "APR-P1-LOCAL-CONTINUATION-002", mode: APPLY ? "apply" : "plan", status: APPLY ? "committed" : "planned", classification: "preference-preservation-witness-strengthening", target: RELATIVE, before_sha256: sha256(before), after_sha256: sha256(after), writes_performed: false, recovery: null };
if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation");
  if (sha256(readFileSync(TARGET)) !== report.before_sha256) throw new Error("preimage_drift");
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, id);
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(path.join(backupDir, "files", "scripts"), { recursive: true });
  copyFileSync(TARGET, path.join(backupDir, "files", RELATIVE));
  if (sha256(readFileSync(path.join(backupDir, "files", RELATIVE))) !== report.before_sha256) throw new Error("backup_readback");
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_replay_discovery_retry_003_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), files: [{ relative: RELATIVE, bytes: before.length, sha256: report.before_sha256 }] }, null, 2)}\n`;
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  writeFileSync(TARGET, after);
  if (sha256(readFileSync(TARGET)) !== report.after_sha256) throw new Error("write_readback");
  report.writes_performed = true;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) };
  writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
