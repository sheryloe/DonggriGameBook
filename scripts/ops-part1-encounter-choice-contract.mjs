#!/usr/bin/env node
/**
 * T-005: add the minimal combat/bypass choice contract and activate the exact
 * CH03 showroom bypass without changing any other P1 choice.
 *
 * Plan:  node scripts/ops-part1-encounter-choice-contract.mjs
 * Apply: node scripts/ops-part1-encounter-choice-contract.mjs --apply --confirm-part1-encounter-choice-contract
 */

import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-13\p1-encounter-agency\ops-attempts\choice-contract`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-encounter-choice-contract");
const BYPASS_EVENT_ID = "EV_CH03_STAIR_AMBUSH";
const BYPASS_CHOICE_ID = "ch03_skip_showroom";
const BYPASS_CONSEQUENCE = "전시장 수색 기회를 버리고 전력실로 먼저 향했다. 누적 부담 1과 소음 2가 뒤에 남았다.";
const TARGETS = [
  { relative: "apps/part1/src/types/game.ts", sha256: "488c58df9d6d64cd79b3316418301e32aab08af237c3c804400838c44000d0c6" },
  { relative: "apps/part1/src/engine/eventRunner.ts", sha256: "4e5890fa8d248ab5f707817bfde19bb12f4afc9a13d141203196a3f3ea5e0e65" },
  { relative: "schemas/chapter_event.schema.json", sha256: "09e9e0ad65e7afed6b557aafd623b2a08ec9e64bd1b89c9d851fc18daedac676" },
  { relative: "private/content/data/chapters/ch03.json", sha256: "f12dd34303f93edae7fd5ef5c272fac9ea83003930bbbfca7cc02c4e9be4ba75" },
  { relative: "public/runtime-content/game-content-pack.json", sha256: "aa7b55654a6651891f2a9b493e6a04574e66877651738883169d8f98a46fe49c" },
  { relative: "scripts/test-part1-combat-choice-contract.ts", sha256: "fe0dcb562e4c54212bdb0b1a64638fa7275456899dc95b108f5c9e674c4b3058" },
];

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function attemptId() {
  return `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
}

function replaceExact(source, expected, replacement, label) {
  if (source.includes(replacement)) return source;
  const occurrences = source.split(expected).length - 1;
  if (occurrences !== 1) throw new Error(`authority_drift:${label}:occurrences=${occurrences}`);
  return source.replace(expected, replacement);
}

function replaceRegex(source, pattern, replacement, label) {
  const matches = [...source.matchAll(new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`))];
  if (matches.length !== 1) throw new Error(`authority_drift:${label}:occurrences=${matches.length}`);
  return source.replace(pattern, replacement);
}

function findEvent(chapter, eventId) {
  const event = (chapter.events ?? []).find((candidate) => candidate.event_id === eventId);
  if (!event) throw new Error(`missing_event:${eventId}`);
  return event;
}

function applyBypassContract(chapter, label) {
  const event = findEvent(chapter, BYPASS_EVENT_ID);
  const choice = (event.choices ?? []).find((candidate) => candidate.choice_id === BYPASS_CHOICE_ID);
  if (!choice) throw new Error(`missing_choice:${label}:${BYPASS_CHOICE_ID}`);
  if (choice.next_event_id !== "EV_CH03_POWER_ROUTING") throw new Error(`next_event_drift:${label}:${choice.next_event_id}`);
  const exactCosts = (choice.effects ?? []).map((effect) => `${effect.op}:${effect.target}:${effect.value}`).sort();
  const expectedCosts = ["add_stat:noise:2", "add_stat:route.strain:1"].sort();
  if (JSON.stringify(exactCosts) !== JSON.stringify(expectedCosts)) throw new Error(`bypass_effect_drift:${label}:${JSON.stringify(exactCosts)}`);
  choice.resolution_mode = "bypass";
  choice.consequence_text = BYPASS_CONSEQUENCE;
}

const sources = TARGETS.map((target) => {
  const path = resolve(ROOT, target.relative);
  const rawBuffer = readFileSync(path);
  const currentSha256 = sha256(rawBuffer);
  if (currentSha256 !== target.sha256) throw new Error(`source_hash_drift:${target.relative}:${target.sha256}:${currentSha256}`);
  const raw = rawBuffer.toString("utf8");
  return { ...target, path, raw, nextRaw: raw };
});

const types = sources.find((entry) => entry.relative === "apps/part1/src/types/game.ts");
types.nextRaw = replaceExact(
  types.nextRaw,
  "  preview?: string;\n  intent_tags?: string[];",
  '  preview?: string;\n  resolution_mode?: "combat" | "bypass";\n  consequence_text?: string;\n  intent_tags?: string[];',
  "choice-contract-types",
);

const runner = sources.find((entry) => entry.relative === "apps/part1/src/engine/eventRunner.ts");
runner.nextRaw = replaceExact(
  runner.nextRaw,
  "    if (event && this.isCombatEvent(event)) {\n      this.startBattle(event.combat?.encounter_table_id ?? \"default_enemy\", {",
  "    if (event && this.isCombatEvent(event) && choice.resolution_mode !== \"bypass\") {\n      this.startBattle(event.combat?.encounter_table_id ?? \"default_enemy\", {",
  "bypass-skips-battle",
);
runner.nextRaw = replaceExact(
  runner.nextRaw,
  "    return details.length > 0 ? `선택 결과 - ${choice.label} / ${details.join(\" / \")}` : `선택 결과 - ${choice.label}`;",
  "    const consequence = choice.consequence_text?.trim();\n    if (consequence) details.unshift(consequence);\n    return details.length > 0 ? `선택 결과 - ${choice.label} / ${details.join(\" / \")}` : `선택 결과 - ${choice.label}`;",
  "choice-consequence-text",
);

const schema = sources.find((entry) => entry.relative === "schemas/chapter_event.schema.json");
schema.nextRaw = replaceRegex(
  schema.nextRaw,
  /(        "preview": \{\r?\n          "type": "string"\r?\n        \},)/u,
  '$1\n        "resolution_mode": {\n          "type": "string",\n          "enum": [\n            "combat",\n            "bypass"\n          ]\n        },\n        "consequence_text": {\n          "type": "string",\n          "minLength": 1\n        },',
  "choice-contract-schema",
);

const chapterSource = sources.find((entry) => entry.relative === "private/content/data/chapters/ch03.json");
const ch03 = JSON.parse(chapterSource.raw);
applyBypassContract(ch03, "source");
chapterSource.nextRaw = `${JSON.stringify(ch03, null, 2)}\n`;

const runtimeSource = sources.find((entry) => entry.relative === "public/runtime-content/game-content-pack.json");
const runtimePack = JSON.parse(runtimeSource.raw);
const runtimeCh03 = runtimePack.chapters?.CH03;
if (!runtimeCh03) throw new Error("missing_runtime_chapter:CH03");
applyBypassContract(runtimeCh03, "runtime-events");
const runtimeIndexedEvent = runtimeCh03.events_by_id?.[BYPASS_EVENT_ID];
if (!runtimeIndexedEvent) throw new Error(`missing_runtime_indexed_event:${BYPASS_EVENT_ID}`);
const indexedChoice = (runtimeIndexedEvent.choices ?? []).find((candidate) => candidate.choice_id === BYPASS_CHOICE_ID);
if (!indexedChoice) throw new Error(`missing_runtime_indexed_choice:${BYPASS_CHOICE_ID}`);
indexedChoice.resolution_mode = "bypass";
indexedChoice.consequence_text = BYPASS_CONSEQUENCE;
runtimeSource.nextRaw = `${JSON.stringify(runtimePack, null, 2)}\n`;

const test = sources.find((entry) => entry.relative === "scripts/test-part1-combat-choice-contract.ts");
test.nextRaw = replaceExact(
  test.nextRaw,
  'console.log("[part1-combat-choice-contract] PASS events=31 choice-bearing=26 immediate=5 authored-choices=54 victory=once defeat=zero hydration=zero");',
  `const stairAmbush = eventById("CH03", "EV_CH03_STAIR_AMBUSH");
const showroomBypass = stairAmbush.choices.find((choice) => choice.choice_id === "ch03_skip_showroom") as Choice;
assert.equal(showroomBypass.resolution_mode, "bypass");
assert.ok(showroomBypass.consequence_text?.includes("누적 부담 1과 소음 2"));
resetFor("CH03", stairAmbush);
eventRunner.triggerEvent(stairAmbush.event_id);
eventRunner.selectChoice(showroomBypass);
state = useGameStore.getState();
assert.equal(state.battleState, null, "bypass must not start the skipped combat");
assert.equal(state.currentScreenId, "EVENT");
assert.equal(state.currentEventId, "EV_CH03_POWER_ROUTING");
assert.equal(state.stats["route.strain"], Number(baseStats["route.strain"] ?? 0) + 1);
assert.equal(state.stats.noise, Number(baseStats.noise ?? 0) + 2);
assert.equal(state.flags.ch03_stair_cleared, undefined, "bypass must not apply combat victory effects");
assert.ok(state.completedEvents.includes(stairAmbush.event_id));
assert.ok(state.survivalLog.at(-2)?.includes(showroomBypass.consequence_text ?? ""), "bypass consequence must be recorded before the time log");

console.log("[part1-combat-choice-contract] PASS events=31 choice-bearing=26 immediate=5 authored-choices=54 victory=once defeat=zero hydration=zero bypass=immediate");`,
  "bypass-contract-test",
);

const changed = sources.filter((entry) => entry.raw !== entry.nextRaw);
if (changed.length !== TARGETS.length) throw new Error(`unexpected_changed_file_count:${changed.length}`);
if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-encounter-choice-contract");

let backupDir = null;
if (APPLY) {
  backupDir = join(BACKUP_ROOT, attemptId());
  mkdirSync(backupDir, { recursive: true });
  const manifestFiles = [];
  for (const entry of changed) {
    const backup = join(backupDir, "files", ...entry.relative.split("/"));
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(entry.path, backup);
    const backupSha256 = sha256(readFileSync(backup));
    if (backupSha256 !== entry.sha256) throw new Error(`backup_hash_mismatch:${entry.relative}`);
    manifestFiles.push({
      relative: entry.relative,
      bytes: readFileSync(entry.path).byteLength,
      source: entry.path,
      backup,
      beforeSha256: entry.sha256,
      backupSha256,
    });
  }
  writeFileSync(join(backupDir, "manifest.prechange.json"), `${JSON.stringify({ schema: "donggrol.p1_encounter_choice_contract.v1", status: "backed-up-prechange", files: manifestFiles }, null, 2)}\n`, "utf8");
  for (const entry of changed) writeFileSync(entry.path, entry.nextRaw, "utf8");
  for (const item of manifestFiles) item.afterSha256 = sha256(readFileSync(item.source));
  writeFileSync(join(backupDir, "manifest.json"), `${JSON.stringify({ schema: "donggrol.p1_encounter_choice_contract.v1", status: "applied", bypassChoiceIds: [BYPASS_CHOICE_ID], files: manifestFiles }, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify({
  schema: "donggrol.p1_encounter_choice_contract.v1",
  mode: APPLY ? "apply" : "plan",
  pass: true,
  exactTargetCount: changed.length,
  exactTargetBytes: changed.reduce((total, entry) => total + Buffer.byteLength(entry.raw), 0),
  bypassChoiceIds: [BYPASS_CHOICE_ID],
  changedFiles: changed.map((entry) => ({ relative: entry.relative, beforeSha256: entry.sha256, afterSha256: sha256(Buffer.from(entry.nextRaw, "utf8")) })),
  backupDir,
}, null, 2));

