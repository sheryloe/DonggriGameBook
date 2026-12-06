#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SPEC_ROOT = "G:\\Donggri_DevDrive\\storage\\codex-control\\specs\\20260815-donggrolgamebook-p1-toss-mobile-completion-v1";
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-18\\p1-c12-ch01-social-consequence-retry-002";
const ATTEMPT1 = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-18\\p1-c12-ch01-social-consequence\\20260817T161521122Z-4a50e9b2";
const CONFIRM = "--confirm-part1-c12-ch01-social-consequence-retry-002";
const ACCEPTED_PREVIEW = "증폭기 1개와 원본 테이프 1개를 확보한다. 대신 소음 8, 긴장 2가 올라간다.";
const ACCEPTED_SHA = "f976c0eb63e20416dd9acd1c412476bdae2df9171b7d04278512b3ef5a03f3a7";
const REGRESSED_SHA = "84e3326345cead38f82095b0eb02743d177e9e662c3b53eef20e34de17cc2e5d";
const FLAG = "flag:ch01_writer_testimony_shared";
const args = new Set(process.argv.slice(2));
for (const arg of args) if (!["--apply", CONFIRM, "--self-test"].includes(arg)) throw new Error(`unknown_argument:${arg}`);
const apply = args.has("--apply");
const confirmed = args.has(CONFIRM);
const selfTest = args.has("--self-test");
if (confirmed && !apply) throw new Error("confirmation_without_apply");
if (selfTest && (apply || confirmed)) throw new Error("self_test_must_be_read_only");

const TARGETS = [
  "scripts/ops-part1-c12-ch01-social-consequence.mjs",
  "private/content/data/chapters/ch01.json",
  "public/runtime-content/game-content-pack.json",
  "public/runtime-content/part1/bootstrap.json",
  "public/runtime-content/part1/content-index.json",
];
const abs = (relative) => path.join(ROOT, relative);
const sha = (value) => crypto.createHash("sha256").update(value).digest("hex");
const json = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
if (!fs.existsSync(path.join(ATTEMPT1, "prechange-manifest.json"))) throw new Error("attempt1_recovery_authority_missing");
const attempt1Source = JSON.parse(fs.readFileSync(path.join(ATTEMPT1, "files", "private", "content", "data", "chapters", "ch01.json"), "utf8"));
const findChoices = (tree, choiceId) => {
  const found = [];
  const walk = (node) => {
    if (!node || typeof node !== "object") return;
    if (node.choice_id === choiceId) found.push(node);
    for (const child of Object.values(node)) walk(child);
  };
  walk(tree);
  if (!found.length) throw new Error(`choice_missing:${choiceId}`);
  return found;
};
const recoveredPreview = findChoices(attempt1Source, "ch01_signal_keep_broadcast")[0].preview;
if (recoveredPreview !== ACCEPTED_PREVIEW || sha(recoveredPreview) !== ACCEPTED_SHA) throw new Error("attempt1_preview_authority_mismatch");

const before = new Map(TARGETS.map((relative) => [relative, fs.readFileSync(abs(relative))]));
const desired = new Map(before);
const generatorRelative = TARGETS[0];
const generatorBefore = before.get(generatorRelative).toString("utf8");
const forbiddenAssignment = `node.preview="${ACCEPTED_PREVIEW} 강민재의 호출부호가 있다면 기록국 평판을 추가로 얻는다.";`;
if (!generatorBefore.includes(forbiddenAssignment)) throw new Error("generator_regression_assignment_missing");
desired.set(generatorRelative, Buffer.from(generatorBefore.replace(forbiddenAssignment, "")));

let sourceWitness = null;
const expectedOccurrences = new Map([
  [TARGETS[1], { social: 1, signal: 1 }],
  [TARGETS[2], { social: 2, signal: 2 }],
  [TARGETS[3], { social: 2, signal: 3 }],
]);
for (const relative of TARGETS.slice(1, 4)) {
  const tree = JSON.parse(before.get(relative).toString("utf8"));
  const social = findChoices(tree, "ch01_writer_safe_loot");
  const signal = findChoices(tree, "ch01_signal_keep_broadcast");
  const expected = expectedOccurrences.get(relative);
  if (social.length !== expected.social || signal.length !== expected.signal) throw new Error(`unexpected_occurrence_count:${relative}:${social.length}:${signal.length}`);
  for (const choice of social) if (choice.effects?.filter((effect) => effect.op === "set_flag" && effect.target === FLAG && effect.value === true).length !== 1) throw new Error(`producer_missing:${relative}`);
  for (const choice of signal) {
    if (choice.effects?.filter((effect) => effect.op === "add_reputation" && effect.target === "reputation.record_bureau" && effect.value === 1 && effect.meta?.if === FLAG).length !== 1) throw new Error(`consumer_missing:${relative}`);
    if (sha(choice.preview) !== REGRESSED_SHA) throw new Error(`unexpected_live_preview:${relative}:${sha(choice.preview)}`);
    choice.preview = recoveredPreview;
  }
  desired.set(relative, json(tree));
  if (relative === TARGETS[1]) sourceWitness = { producer: social[0].choice_id, consumer: signal[0].choice_id };
}
const index = JSON.parse(before.get(TARGETS[4]).toString("utf8"));
const packBytes = desired.get(TARGETS[2]);
const bootstrapBytes = desired.get(TARGETS[3]);
index.source_full_pack = { bytes: packBytes.length, sha256: sha(packBytes) };
index.bootstrap.bytes = bootstrapBytes.length;
index.bootstrap.sha256 = sha(bootstrapBytes);
desired.set(TARGETS[4], json(index));
const changes = [...desired].filter(([relative, bytes]) => !before.get(relative).equals(bytes));
if (changes.length !== TARGETS.length) throw new Error(`unexpected_change_count:${changes.length}`);

const report = {
  schema: "donggrol.p1_c12_ch01_social_consequence_retry_002_ops.v1",
  approval: "APR-P1-C12-CH01-SOCIAL-CONSEQUENCE-RETRY-002",
  mode: selfTest ? "self-test" : apply ? "apply" : "plan",
  status: selfTest ? "self-test-passed" : apply ? "committed-preverification" : "planned",
  contract: {
    restored_choice: "CH01::EV_CH01_ROOFTOP_SIGNAL::ch01_signal_keep_broadcast",
    accepted_preview_sha256: ACCEPTED_SHA,
    producer_consumer_preserved: sourceWitness,
    generator_regression_removed: true,
  },
  targets: changes.map(([relative, bytes]) => ({ relative, before_bytes: before.get(relative).length, before_sha256: sha(before.get(relative)), after_bytes: bytes.length, after_sha256: sha(bytes) })),
  required_apply_flags: ["--apply", CONFIRM],
  writes_performed: false,
  recovery: null,
};
if (apply) {
  if (!confirmed) throw new Error(`missing_confirmation:${CONFIRM}`);
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomUUID().slice(0, 8)}`;
  const dir = path.join(BACKUP_ROOT, attemptId);
  const manifestRows = [];
  for (const [relative] of changes) {
    const backup = path.join(dir, "files", relative);
    fs.mkdirSync(path.dirname(backup), { recursive: true });
    fs.copyFileSync(abs(relative), backup);
    if (!fs.readFileSync(backup).equals(before.get(relative))) throw new Error(`backup_readback_mismatch:${relative}`);
    manifestRows.push({ relative, bytes: before.get(relative).length, sha256: sha(before.get(relative)) });
  }
  const manifest = json({ schema: "donggrol.p1_c12_ch01_social_consequence_retry_002_backup.v1", attempt_id: attemptId, created_at_utc: new Date().toISOString(), previous_attempt: ATTEMPT1, targets: manifestRows });
  fs.writeFileSync(path.join(dir, "prechange-manifest.json"), manifest);
  if (!fs.readFileSync(path.join(dir, "prechange-manifest.json")).equals(manifest)) throw new Error("manifest_readback_mismatch");
  for (const [relative, bytes] of changes) {
    fs.writeFileSync(abs(relative), bytes);
    if (!fs.readFileSync(abs(relative)).equals(bytes)) throw new Error(`target_readback_mismatch:${relative}`);
  }
  report.writes_performed = true;
  report.recovery = { backup_dir: dir, manifest_sha256: sha(manifest), previous_attempt: ATTEMPT1 };
  fs.writeFileSync(path.join(dir, "result.json"), json(report));
}
console.log(JSON.stringify(report, null, 2));
