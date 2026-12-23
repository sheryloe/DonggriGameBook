#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const TARGET = "scripts/test-part1-encounter-choice-copy.mjs";
const TARGET_ABS = path.join(ROOT, TARGET);
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-19\\p1-encounter-dialogue-authority-refresh-001";
const CONFIRM = "--confirm-part1-encounter-dialogue-authority-refresh-001";
const OLD_HASH = "c6538500ce0d60e180213a77d7ef23e0d758e29a84be961aa7457efb57377358";
const NEW_HASH = "23f82833989e690f607f9e5579589ecf61ce24331848ba262076ff878f3ffad2";
const EXPECTED_EVENT = {
  event_id: "EV_CH01_DIRECTOR98_CH01_WRITER_SAFE_LOOT",
  summary: "강민재가 누락 명단의 호출부호를 건넸다. 옥상 방송에 그 증언을 실으면 기록국의 반응이 한 단계 더 커진다.",
  body: ["증언 호출부호와 윤해인 신뢰 1 상승을 확보했다.", "대화가 길어진 값으로 소음 1과 무전 감청 위험이 남았다."],
};
const args = new Set(process.argv.slice(2));
for (const arg of args) if (!["--apply", CONFIRM, "--self-test"].includes(arg)) throw new Error(`unknown_argument:${arg}`);
const apply = args.has("--apply");
const confirmed = args.has(CONFIRM);
const selfTest = args.has("--self-test");
if (confirmed && !apply) throw new Error("confirmation_without_apply");
if (selfTest && (apply || confirmed)) throw new Error("self_test_must_be_read_only");
const sha = (value) => crypto.createHash("sha256").update(value).digest("hex");
const json = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const chapter = JSON.parse(fs.readFileSync(path.join(ROOT, "private", "content", "data", "chapters", "ch01.json"), "utf8"));
const event = chapter.events.filter((item) => item.event_id === EXPECTED_EVENT.event_id);
if (event.length !== 1 || event[0].text?.summary !== EXPECTED_EVENT.summary || JSON.stringify(event[0].text?.body) !== JSON.stringify(EXPECTED_EVENT.body)) throw new Error("approved_writer_receipt_missing");
const before = fs.readFileSync(TARGET_ABS);
const text = before.toString("utf8");
if ((text.match(new RegExp(OLD_HASH, "g")) ?? []).length !== 1) throw new Error("old_hash_occurrence_mismatch");
if (text.includes(NEW_HASH)) throw new Error("new_hash_already_present_unexpected");
const after = Buffer.from(text.replace(OLD_HASH, NEW_HASH));
const report = { schema: "donggrol.p1_encounter_dialogue_authority_refresh_ops.v1", approval: "APR-P1-LOCAL-AUTONOMOUS-CLOSEOUT-001", mode: selfTest ? "self-test" : apply ? "apply" : "plan", status: selfTest ? "self-test-passed" : apply ? "committed-preverification" : "planned", contract: { exact_changed_event: EXPECTED_EVENT.event_id, authority_sha256_before: OLD_HASH, authority_sha256_after: NEW_HASH, other_dialogue_changes: 0 }, target: { relative: TARGET, before_bytes: before.length, before_sha256: sha(before), after_bytes: after.length, after_sha256: sha(after) }, required_apply_flags: ["--apply", CONFIRM], writes_performed: false, recovery: null };
if (apply) {
  if (!confirmed) throw new Error(`missing_confirmation:${CONFIRM}`);
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomUUID().slice(0, 8)}`;
  const dir = path.join(BACKUP_ROOT, attemptId);
  const backup = path.join(dir, "files", TARGET);
  fs.mkdirSync(path.dirname(backup), { recursive: true });
  fs.copyFileSync(TARGET_ABS, backup);
  if (!fs.readFileSync(backup).equals(before)) throw new Error("backup_readback_mismatch");
  const manifest = json({ schema: "donggrol.p1_encounter_dialogue_authority_refresh_backup.v1", attempt_id: attemptId, created_at_utc: new Date().toISOString(), target: { relative: TARGET, backup, bytes: before.length, sha256: sha(before) } });
  fs.writeFileSync(path.join(dir, "prechange-manifest.json"), manifest);
  if (!fs.readFileSync(path.join(dir, "prechange-manifest.json")).equals(manifest)) throw new Error("manifest_readback_mismatch");
  fs.writeFileSync(TARGET_ABS, after);
  if (!fs.readFileSync(TARGET_ABS).equals(after)) throw new Error("target_readback_mismatch");
  report.writes_performed = true;
  report.recovery = { backup_dir: dir, manifest_sha256: sha(manifest) };
  fs.writeFileSync(path.join(dir, "result.json"), json(report));
}
console.log(JSON.stringify(report));
