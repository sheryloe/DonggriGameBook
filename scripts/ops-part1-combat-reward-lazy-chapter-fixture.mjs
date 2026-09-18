import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-combat-reward-lazy-chapter-fixture`;
const APPLY = process.argv.includes("--apply");
if (APPLY && !process.argv.includes("--confirm-part1-combat-reward-lazy-chapter-fixture")) throw new Error("missing_confirmation");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const relative = "scripts/test-part1-combat-reward-closure.tsx";
const absolute = path.join(ROOT, relative);
const before = readFileSync(absolute);
const expected = "943f0d37a7a8e051e2fbb12354e4e406c34dbb29b3c4b2d82e0eeb2c5bd89ba4";
if (sha256(before) !== expected) throw new Error(`preimage:${sha256(before)}`);
const needle = 'const chapters = Object.fromEntries(["CH01", "CH02", "CH03", "CH04", "CH05"].map((id) => [id, contentLoader.getChapter(id) as Chapter]));';
let body = before.toString("utf8");
if (body.split(needle).length - 1 !== 1) throw new Error("chapter_fixture_cardinality");
body = body.replace(needle, 'const chapterIds = ["CH01", "CH02", "CH03", "CH04", "CH05"];\nawait Promise.all(chapterIds.map((id) => contentLoader.ensureChapter(id)));\nconst chapters = Object.fromEntries(chapterIds.map((id) => [id, contentLoader.getChapter(id) as Chapter]));');
const report = { schema: "donggrol.p1_combat_reward_lazy_chapter_fixture.v1", mode: APPLY ? "apply" : "plan", status: APPLY ? "committed-preverification" : "planned", output: { relative, before_sha256: expected, after_sha256: sha256(Buffer.from(body)) }, backup_dir: null, writes_performed: false, pass: true };
if (APPLY) {
  mkdirSync(BACKUP, { recursive: true });
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const attemptDir = path.join(BACKUP, attemptId);
  if (existsSync(attemptDir)) throw new Error("backup_exists");
  const backupPath = path.join(attemptDir, "files", relative);
  mkdirSync(path.dirname(backupPath), { recursive: true });
  copyFileSync(absolute, backupPath);
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_combat_reward_lazy_chapter_fixture_backup.v1", attempt_id: attemptId, files: [{ relative, backup: backupPath, bytes: before.length, sha256: expected }] }, null, 2)}\n`;
  writeFileSync(path.join(attemptDir, "prechange-manifest.json"), manifest);
  writeFileSync(absolute, body);
  report.backup_dir = attemptDir;
  report.prechange_manifest_sha256 = sha256(Buffer.from(manifest));
  report.writes_performed = true;
  writeFileSync(path.join(attemptDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
