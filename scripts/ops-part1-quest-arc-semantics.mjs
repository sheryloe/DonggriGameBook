import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-quest-arc-semantics");
const SELF_TEST = process.argv.includes("--self-test");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-quest-arc-semantic-foundation`;
const CHAPTER_IDS = ["CH01", "CH02", "CH03", "CH04", "CH05"];

const CONTRACT = [
  { chapter: "CH01", quest: "qt_ch01_side_access", flag: "flag:quest_ch01_last_line_resolved", event: "EV_CH01_ROOFTOP_SIGNAL", choices: ["ch01_signal_keep_broadcast", "ch01_signal_cut_broadcast"] },
  { chapter: "CH01", quest: "qt_ch01_side_signal", flag: "flag:quest_ch01_signal_route_resolved", event: "EV_CH01_SIGNAL_CALIBRATION", choices: ["ch01_signal_precise", "ch01_signal_force"] },
  { chapter: "CH02", quest: "qt_ch02_side_scout", flag: "flag:quest_ch02_scout_resolved", event: "EV_CH02_ALLEY_SCOUT", choices: ["ch02_alley_cold", "ch02_alley_market"] },
  { chapter: "CH02", quest: "qt_ch02_side_diagnose", flag: "flag:quest_ch02_forged_record_resolved", event: "EV_CH02_BLACKMARKET_LEDGER", choices: ["ch02_ledger_take", "ch02_ledger_skip"] },
  { chapter: "CH03", quest: "qt_ch03_side_power", flag: "flag:quest_ch03_power_resolved", event: "EV_CH03_BLACKOUT_REPAIR", choices: ["ch03_blackout_fix", "ch03_blackout_bypass", "ch03_blackout_skip"] },
  { chapter: "CH03", quest: "qt_ch03_side_rescue", flag: "flag:quest_ch03_rescue_signal_resolved", event: "EV_CH03_RESCUE_DETOUR", choices: ["ch03_rescue_help", "ch03_rescue_mark"] },
  { chapter: "CH04", quest: "qt_ch04_side_rail", flag: "flag:quest_ch04_medical_rail_resolved", event: "EV_CH04_RAIL_JAM", choices: ["ch04_rail_continue", "ch04_rail_walk"] },
  { chapter: "CH04", quest: "qt_ch04_side_security", flag: "flag:quest_ch04_han_record_resolved", event: "EV_CH04_SECURITY_SWEEP", choices: ["ch04_security_clear", "ch04_security_copy"] },
  { chapter: "CH05", quest: "qt_ch05_side_signal", flag: "flag:quest_ch05_dokdo_signal_resolved", event: "EV_CH05_SIGNAL_RELAY", choices: ["ch05_signal_boost", "ch05_signal_cut"] },
  { chapter: "CH05", quest: "qt_ch05_side_containment", flag: "flag:quest_ch05_disclosure_scope_resolved", event: "EV_CH05_DATA_ACCESS", choices: ["ch05_data_record", "ch05_data_limited", "ch05_data_broadcast"], forbidden_choices: ["ch05_skip_core_prep"] },
];

const FILES = Object.fromEntries([
  ...CHAPTER_IDS.map((chapter) => [chapter, resolve(ROOT, `private/content/data/chapters/${chapter.toLowerCase()}.json`)]),
  ["runtime", resolve(ROOT, "public/runtime-content/game-content-pack.json")],
  ["package", resolve(ROOT, "package.json")],
]);
const EXPECTED = {
  CH01: "e07805d229e0381d113bf5c61e8abac3aaa1dc445ca13a494f155ac314709085",
  CH02: "7ce9cbd0510efb63100bdcffdc9b094b55d5cc9d7b054ef7acea4dd50a0d853b",
  CH03: "26674315c42da8301e5a8f2e72bdd804c0c2a161e48613a49f688ca8333c5f36",
  CH04: "6d91197cfedfc211702ef1ec91b5cc9770f758ccf19c0cdadc43ccc652d54ce3",
  CH05: "577e708b53ccc920f423c34d653cd00066c0e0ca7e0ded8ad7bea8ac07385b57",
  runtime: "c35f624ee2a0d7dcd51c7c35964b5854cf8d56421bcee08c77deee2dc417446d",
  package: "847fdfe96aaf7927b426827f92ce163fcdb75f8868efc6e4013cb4105aa796bd",
};

if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-quest-arc-semantics");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const jsonBytes = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`, "utf8");
const normalizedFlag = (flag) => flag.startsWith("flag:") ? flag : `flag:${flag}`;

function assertInside(parent, child, label) {
  const rel = relative(resolve(parent), resolve(child));
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) throw new Error(`path_boundary:${label}:${child}`);
}

function byId(rows, key, id, label) {
  const matches = (rows ?? []).filter((row) => row?.[key] === id);
  if (matches.length !== 1) throw new Error(`cardinality:${label}:${id}:${matches.length}`);
  return matches[0];
}

function addDedicatedFlag(choice, flag, label) {
  choice.effects ??= [];
  const duplicates = choice.effects.filter((effect) => effect?.op === "set_flag" && effect?.target === flag);
  if (duplicates.length > 0) throw new Error(`dedicated_flag_preexists:${label}:${flag}`);
  choice.effects.push({ op: "set_flag", target: flag, value: true });
}

function mutateChapter(chapter, rows, runtimeMode = false) {
  for (const row of rows) {
    const flag = normalizedFlag(row.flag);
    const quest = byId(chapter.quest_tracks, "quest_track_id", row.quest, `${row.chapter}:quest`);
    if (quest.kind !== "side" || quest.completion_event_id) throw new Error(`primary_role_drift:${row.quest}`);
    if (!Array.isArray(quest.objective_ids) || quest.objective_ids.length === 0) throw new Error(`objective_inventory:${row.quest}`);
    for (const objectiveId of quest.objective_ids) {
      const objective = byId(chapter.objectives, "objective_id", objectiveId, `${row.quest}:objective`);
      objective.complete_when = [flag];
    }
    const event = byId(chapter.events, "event_id", row.event, `${row.quest}:event`);
    const choiceIds = (event.choices ?? []).map((choice) => choice.choice_id);
    const expectedAll = [...row.choices, ...(row.forbidden_choices ?? [])];
    if (JSON.stringify(choiceIds) !== JSON.stringify(expectedAll)) throw new Error(`producer_choice_order_drift:${row.event}:${choiceIds.join(",")}`);
    for (const choiceId of row.choices) addDedicatedFlag(byId(event.choices, "choice_id", choiceId, `${row.event}:choice`), flag, `${row.event}:${choiceId}`);
    for (const choiceId of row.forbidden_choices ?? []) {
      const choice = byId(event.choices, "choice_id", choiceId, `${row.event}:forbidden-choice`);
      if ((choice.effects ?? []).some((effect) => effect?.target === flag)) throw new Error(`forbidden_choice_resolves:${row.event}:${choiceId}`);
    }
    if (runtimeMode) {
      const indexed = byId(Object.values(chapter.events_by_id ?? {}), "event_id", row.event, `${row.quest}:events_by_id`);
      if (indexed === event) throw new Error(`runtime_projection_alias_unexpected:${row.event}`);
      for (const choiceId of row.choices) addDedicatedFlag(byId(indexed.choices, "choice_id", choiceId, `${row.event}:indexed-choice`), flag, `${row.event}:indexed:${choiceId}`);
    }
  }
}

function assertQuestAuthorityUnchanged(beforeChapter, afterChapter, chapterId) {
  if (JSON.stringify(beforeChapter.quest_tracks) !== JSON.stringify(afterChapter.quest_tracks)) throw new Error(`quest_track_drift:${chapterId}`);
  const beforeText = (beforeChapter.quest_tracks ?? []).map(({ quest_track_id, title, summary, kind, entry_event_id, completion_event_id }) => ({ quest_track_id, title, summary, kind, entry_event_id, completion_event_id }));
  const afterText = (afterChapter.quest_tracks ?? []).map(({ quest_track_id, title, summary, kind, entry_event_id, completion_event_id }) => ({ quest_track_id, title, summary, kind, entry_event_id, completion_event_id }));
  if (JSON.stringify(beforeText) !== JSON.stringify(afterText)) throw new Error(`quest_copy_drift:${chapterId}`);
}

function assertPlannedContract(chapters, runtimePack) {
  const flags = new Set();
  let producerChoices = 0;
  let objectiveRows = 0;
  for (const row of CONTRACT) {
    const flag = normalizedFlag(row.flag);
    flags.add(flag);
    const source = chapters[row.chapter];
    const runtime = runtimePack.chapters[row.chapter];
    const quest = byId(source.quest_tracks, "quest_track_id", row.quest, `${row.quest}:verify`);
    const runtimeQuest = byId(runtime.quest_tracks, "quest_track_id", row.quest, `${row.quest}:runtime-verify`);
    if (JSON.stringify(quest) !== JSON.stringify(runtimeQuest)) throw new Error(`source_runtime_quest_drift:${row.quest}`);
    for (const objectiveId of quest.objective_ids) {
      objectiveRows += 1;
      const sourceObjective = byId(source.objectives, "objective_id", objectiveId, `${row.quest}:verify-objective`);
      const runtimeObjective = byId(runtime.objectives, "objective_id", objectiveId, `${row.quest}:runtime-objective`);
      if (JSON.stringify(sourceObjective.complete_when) !== JSON.stringify([flag])) throw new Error(`condition_not_collapsed:${row.quest}:${objectiveId}`);
      if (JSON.stringify(sourceObjective.complete_when) !== JSON.stringify(runtimeObjective.complete_when)) throw new Error(`source_runtime_condition_drift:${row.quest}:${objectiveId}`);
    }
    const sourceEvent = byId(source.events, "event_id", row.event, `${row.quest}:verify-event`);
    const runtimeEvent = byId(runtime.events, "event_id", row.event, `${row.quest}:runtime-event`);
    const indexedEvent = runtime.events_by_id?.[row.event];
    for (const choiceId of row.choices) {
      producerChoices += 1;
      const choices = [
        byId(sourceEvent.choices, "choice_id", choiceId, `${choiceId}:source`),
        byId(runtimeEvent.choices, "choice_id", choiceId, `${choiceId}:runtime`),
        byId(indexedEvent?.choices, "choice_id", choiceId, `${choiceId}:indexed`),
      ];
      for (const choice of choices) {
        const effects = (choice.effects ?? []).filter((effect) => effect?.op === "set_flag" && effect?.target === flag && effect?.value === true);
        if (effects.length !== 1) throw new Error(`producer_effect_count:${choiceId}:${effects.length}`);
      }
      if (JSON.stringify(choices[0].effects) !== JSON.stringify(choices[1].effects) || JSON.stringify(choices[0].effects) !== JSON.stringify(choices[2].effects)) throw new Error(`source_runtime_effect_drift:${choiceId}`);
    }
    for (const choiceId of row.forbidden_choices ?? []) {
      const choice = byId(sourceEvent.choices, "choice_id", choiceId, `${choiceId}:forbidden`);
      if ((choice.effects ?? []).some((effect) => effect?.target === flag)) throw new Error(`forbidden_choice_resolves:${choiceId}`);
    }
  }
  if (flags.size !== 10 || objectiveRows !== 12 || producerChoices !== 22) throw new Error(`contract_inventory:${flags.size}:${objectiveRows}:${producerChoices}`);
  return { primary_quests: CONTRACT.length, unique_conditions: flags.size, objective_rows: objectiveRows, producer_choices: producerChoices };
}

if (SELF_TEST) {
  if (APPLY) throw new Error("self_test_must_not_apply");
  const fixture = { choices: [{ choice_id: "a", effects: [] }] };
  addDedicatedFlag(fixture.choices[0], "flag:fixture", "fixture:a");
  if (fixture.choices[0].effects.length !== 1 || fixture.choices[0].effects[0].value !== true) throw new Error("self_test_transform_failed");
  console.log(JSON.stringify({ pass: true, mode: "self-test", mutation: false, plan_default: true, confirmation_required: "--confirm-part1-quest-arc-semantics" }, null, 2));
  process.exit(0);
}

const before = {};
for (const [key, path] of Object.entries(FILES)) {
  assertInside(ROOT, path, key);
  before[key] = readFileSync(path);
  const actual = sha256(before[key]);
  if (actual !== EXPECTED[key]) throw new Error(`preimage_drift:${key}:${actual}`);
}

const sourceBefore = Object.fromEntries(CHAPTER_IDS.map((chapter) => [chapter, JSON.parse(before[chapter].toString("utf8"))]));
const sourceAfter = structuredClone(sourceBefore);
const runtimeAfter = JSON.parse(before.runtime.toString("utf8"));
for (const chapterId of CHAPTER_IDS) {
  const rows = CONTRACT.filter((row) => row.chapter === chapterId);
  mutateChapter(sourceAfter[chapterId], rows, false);
  mutateChapter(runtimeAfter.chapters[chapterId], rows, true);
  assertQuestAuthorityUnchanged(sourceBefore[chapterId], sourceAfter[chapterId], chapterId);
}
const contractCounts = assertPlannedContract(sourceAfter, runtimeAfter);

const packageJson = JSON.parse(before.package.toString("utf8"));
for (const name of ["ops:part1:quest-arc-semantics", "qa:part1:quest-arc-semantics", "qa:part1:quest-arc-semantics-negative"]) {
  if (packageJson.scripts[name]) throw new Error(`package_script_already_exists:${name}`);
}
packageJson.scripts["ops:part1:quest-arc-semantics"] = "scripts\\ops-part1-quest-arc-semantics.bat";
packageJson.scripts["qa:part1:quest-arc-semantics"] = "node scripts/audit-part1-quest-arc-semantics.mjs";
packageJson.scripts["qa:part1:quest-arc-semantics-negative"] = "node scripts/audit-part1-quest-arc-semantics.mjs --self-test-missing-producer && node scripts/audit-part1-quest-arc-semantics.mjs --self-test-partial-choice && node scripts/audit-part1-quest-arc-semantics.mjs --self-test-condition-drift && node scripts/audit-part1-quest-arc-semantics.mjs --self-test-runtime-drift && node scripts/audit-part1-quest-arc-semantics.mjs --self-test-quest-identity-drift && node scripts/audit-part1-quest-arc-semantics.mjs --self-test-forbidden-skip";
if (!packageJson.scripts["qa:part1:content-guard"].includes("qa:part1:quest-arc-semantics")) packageJson.scripts["qa:part1:content-guard"] += " && npm run qa:part1:quest-arc-semantics";

const outputs = [
  ...CHAPTER_IDS.map((key) => [key, FILES[key], jsonBytes(sourceAfter[key])]),
  ["runtime", FILES.runtime, jsonBytes(runtimeAfter)],
  ["package", FILES.package, jsonBytes(packageJson)],
].map(([key, path, bytes]) => ({ key, path, relative: relative(ROOT, path).replaceAll("\\", "/"), bytes, size: bytes.length, sha256: sha256(bytes) }));

const report = {
  schema: "donggrol.p1_quest_arc_semantics_operation.v1",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  ...contractCounts,
  exact_files: outputs.map(({ path, bytes, ...row }) => row),
  quest_ids_order_copy_changed: false,
  runtime_projection_updated: true,
  shared_runtime_changed: false,
  p2_p4_changed: false,
  writes_performed: false,
  rollback_performed: false,
  backup_dir: null,
  pass: true,
};

if (APPLY) {
  mkdirSync(BACKUP_PARENT, { recursive: true });
  const attempt = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = join(BACKUP_PARENT, attempt);
  assertInside(BACKUP_PARENT, backupDir, "attempt");
  if (existsSync(backupDir)) throw new Error(`attempt_exists:${backupDir}`);
  mkdirSync(backupDir, { recursive: false });
  report.backup_dir = backupDir;
  const manifest = { schema: "donggrol.p1_quest_arc_semantics_backup.v1", generated_at: new Date().toISOString(), files: [] };
  for (const output of outputs) {
    const backup = resolve(backupDir, output.relative);
    assertInside(backupDir, backup, output.relative);
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(output.path, backup);
    const copied = readFileSync(backup);
    if (sha256(copied) !== EXPECTED[output.key]) throw new Error(`backup_verification:${output.key}`);
    manifest.files.push({ source: output.path, backup, bytes: copied.length, sha256: EXPECTED[output.key] });
  }
  writeFileSync(join(backupDir, "prechange-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  const written = [];
  try {
    for (const output of outputs) {
      writeFileSync(output.path, output.bytes);
      written.push(output.key);
    }
    for (const output of outputs) {
      const current = readFileSync(output.path);
      if (current.length !== output.size || sha256(current) !== output.sha256) throw new Error(`postwrite_drift:${output.key}`);
    }
    const audit = spawnSync(process.execPath, [resolve(ROOT, "scripts/audit-part1-quest-arc-semantics.mjs")], { cwd: ROOT, encoding: "utf8" });
    if (audit.status !== 0) throw new Error(`postwrite_audit_failed:${audit.status}:${audit.stdout}:${audit.stderr}`);
    report.writes_performed = true;
    report.status = "committed-preverification";
  } catch (error) {
    for (const key of written) writeFileSync(FILES[key], before[key]);
    for (const key of written) if (sha256(readFileSync(FILES[key])) !== EXPECTED[key]) throw new Error(`rollback_verification_failed:${key}`);
    report.rollback_performed = true;
    report.status = "rolled-back";
    report.pass = false;
    writeFileSync(join(backupDir, "result.json"), `${JSON.stringify({ ...report, error: error instanceof Error ? error.message : String(error) }, null, 2)}\n`, "utf8");
    throw error;
  }
  writeFileSync(join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify(report, null, 2));
