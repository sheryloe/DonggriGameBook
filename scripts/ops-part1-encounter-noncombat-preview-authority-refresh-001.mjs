#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const TARGET = "scripts/test-part1-encounter-choice-copy.mjs";
const TARGET_ABS = path.join(ROOT, TARGET);
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-19\\p1-encounter-noncombat-preview-authority-refresh-001";
const CONFIRM = "--confirm-part1-encounter-noncombat-preview-authority-refresh-001";
const OLD_HASH = "20bb7d79351f1a5c6c3b14f02a9d72c97fa5de5a6ee0bda7335d7a3fd1beb2f8";
const NEW_HASH = "ebc5ec3fa7c9967292d15b25033ccc3e68621ec097cc813df512ecc73110916c";
const CH01 = path.join(ROOT, "private", "content", "data", "chapters", "ch01.json");
const OLD_PREVIEW = "편집실 복도에서 보급 수색 1회를 얻고 소음 1을 치른다.";
const NEW_PREVIEW = "강민재의 증언 호출부호와 윤해인 신뢰 1을 얻는다. 대신 대화가 새어 소음 1이 오른다.";
const args = new Set(process.argv.slice(2));
for (const arg of args) if (!["--apply", CONFIRM, "--self-test"].includes(arg)) throw new Error(`unknown_argument:${arg}`);
const apply = args.has("--apply");
const confirmed = args.has(CONFIRM);
const selfTest = args.has("--self-test");
if (confirmed && !apply) throw new Error("confirmation_without_apply");
if (selfTest && (apply || confirmed)) throw new Error("self_test_must_be_read_only");
const sha = (value) => crypto.createHash("sha256").update(value).digest("hex");
const json = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);

const chapter = JSON.parse(fs.readFileSync(CH01, "utf8"));
const matches = chapter.events.flatMap((event) => event.choices ?? []).filter((choice) => choice.choice_id === "ch01_writer_safe_loot");
if (matches.length !== 1 || matches[0].preview !== NEW_PREVIEW) throw new Error("approved_ch01_writer_preview_missing");

const before = fs.readFileSync(TARGET_ABS);
const text = before.toString("utf8");
if ((text.match(new RegExp(OLD_HASH, "g")) ?? []).length !== 2) throw new Error("old_hash_occurrence_mismatch");
if (text.includes(NEW_HASH)) throw new Error("new_hash_already_present_unexpected");
const after = Buffer.from(text.replaceAll(OLD_HASH, NEW_HASH));
const report = {
  schema: "donggrol.p1_encounter_noncombat_preview_authority_refresh_ops.v1",
  approval: "APR-P1-LOCAL-AUTONOMOUS-CLOSEOUT-001",
  mode: selfTest ? "self-test" : apply ? "apply" : "plan",
  status: selfTest ? "self-test-passed" : apply ? "committed-preverification" : "planned",
  contract: {
    exact_changed_choice: "CH01::EV_CH01_WRITER_SAFEHOUSE::ch01_writer_safe_loot",
    prior_preview: OLD_PREVIEW,
    current_preview: NEW_PREVIEW,
    authority_sha256_before: OLD_HASH,
    authority_sha256_after: NEW_HASH,
    protected_authored_preview_population: 48,
  },
  target: { relative: TARGET, before_bytes: before.length, before_sha256: sha(before), after_bytes: after.length, after_sha256: sha(after) },
  required_apply_flags: ["--apply", CONFIRM],
  writes_performed: false,
  recovery: null,
};

if (apply) {
  if (!confirmed) throw new Error(`missing_confirmation:${CONFIRM}`);
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomUUID().slice(0, 8)}`;
  const dir = path.join(BACKUP_ROOT, attemptId);
  const backup = path.join(dir, "files", TARGET);
  fs.mkdirSync(path.dirname(backup), { recursive: true });
  fs.copyFileSync(TARGET_ABS, backup);
  if (!fs.readFileSync(backup).equals(before)) throw new Error("backup_readback_mismatch");
  const manifest = json({ schema: "donggrol.p1_encounter_noncombat_preview_authority_refresh_backup.v1", attempt_id: attemptId, created_at_utc: new Date().toISOString(), target: { relative: TARGET, backup, bytes: before.length, sha256: sha(before) } });
  fs.writeFileSync(path.join(dir, "prechange-manifest.json"), manifest);
  if (!fs.readFileSync(path.join(dir, "prechange-manifest.json")).equals(manifest)) throw new Error("manifest_readback_mismatch");
  fs.writeFileSync(TARGET_ABS, after);
  if (!fs.readFileSync(TARGET_ABS).equals(after)) throw new Error("target_readback_mismatch");
  report.writes_performed = true;
  report.recovery = { backup_dir: dir, manifest_sha256: sha(manifest) };
  fs.writeFileSync(path.join(dir, "result.json"), json(report));
}
console.log(JSON.stringify(report));
