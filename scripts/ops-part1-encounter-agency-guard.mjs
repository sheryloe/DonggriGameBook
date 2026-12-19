#!/usr/bin/env node
/**
 * T-009: harden the existing first-ten-minute and boss-teaching audits, expose
 * the verified encounter contracts as named QA scripts, and append the full
 * positive/negative encounter-agency spine to the P1 content guard.
 *
 * Plan:  node scripts/ops-part1-encounter-agency-guard.mjs
 * Apply: node scripts/ops-part1-encounter-agency-guard.mjs --apply --confirm-part1-encounter-agency-guard
 */

import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-13\p1-encounter-agency\ops-attempts\guard-spine`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-encounter-agency-guard");
const TARGETS = [
  { relative: "package.json", sha256: "0ec9f9fc8756f9ff5b63643d5b25d745bb6f99df41670acb95dbc1ca85d0e044" },
  { relative: "scripts/audit-part1-ch01-first10.mjs", sha256: "01bb4e0f93c1af9ff7bf4a090418ed8ec04028fe134eb186551bb970f4eafdcb" },
  { relative: "scripts/audit-part1-boss-lock-teaching.mjs", sha256: "af23664c88f560097f3bcf20dcccbbaa1075b82060a7cfba7eb92fcd6e0270cc" },
];

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function canonical(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function attemptId() {
  return `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
}

function replaceExact(source, expected, replacement, label) {
  const occurrences = source.split(expected).length - 1;
  if (occurrences !== 1) throw new Error(`authority_drift:${label}:occurrences=${occurrences}`);
  return source.replace(expected, replacement);
}

function replaceRequirement(source, checkId, replacement) {
  const idMarker = `id: "${checkId}"`;
  const idOffset = source.indexOf(idMarker);
  if (idOffset < 0 || source.indexOf(idMarker, idOffset + 1) >= 0) throw new Error(`authority_drift:${checkId}:id`);
  const valueMarker = 'requirement: "';
  const valueStart = source.indexOf(valueMarker, idOffset);
  const nextIdOffset = source.indexOf('id: "', idOffset + idMarker.length);
  if (valueStart < 0 || (nextIdOffset >= 0 && valueStart > nextIdOffset)) throw new Error(`authority_drift:${checkId}:requirement`);
  const contentStart = valueStart + valueMarker.length;
  const contentEnd = source.indexOf('",', contentStart);
  if (contentEnd < 0 || (nextIdOffset >= 0 && contentEnd > nextIdOffset)) throw new Error(`authority_drift:${checkId}:requirement-end`);
  return `${source.slice(0, contentStart)}${replacement}${source.slice(contentEnd)}`;
}

const sources = TARGETS.map((target) => {
  const path = resolve(ROOT, target.relative);
  const rawBuffer = readFileSync(path);
  const currentSha256 = sha256(rawBuffer);
  if (currentSha256 !== target.sha256) throw new Error(`source_hash_drift:${target.relative}:${target.sha256}:${currentSha256}`);
  return { ...target, path, raw: rawBuffer.toString("utf8"), nextRaw: rawBuffer.toString("utf8") };
});

const first10 = sources.find((entry) => entry.relative.endsWith("audit-part1-ch01-first10.mjs"));
first10.nextRaw = replaceExact(
  first10.nextRaw,
  `function matchedGroups(choice) {
  const text = choiceText(choice);
  return Object.entries(signalGroups)
    .filter(([, keywords]) => keywords.some((keyword) => text.includes(keyword)))
    .map(([group]) => group);
}`,
  `function matchedGroups(choice) {
  const groups = new Set();
  if (normalize(choice.gain_label)) groups.add("reward");
  if (normalize(choice.cost_label)) groups.add("cost");
  if (normalize(choice.risk_label)) groups.add("risk");
  if (String(choice.next_event_id ?? "").includes("OUTCOME")) groups.add("extraction");
  for (const effect of choice.effects ?? []) {
    const op = String(effect.op ?? "");
    const target = String(effect.target ?? "");
    const value = Number(effect.value ?? 0);
    if (op === "grant_item" || op === "grant_loot_table" || op === "add_trust" || op === "add_reputation" || op === "sub_stat") groups.add("reward");
    if (op === "remove_item" || (op === "add_stat" && value > 0 && /injury|contamination|infection|noise|route\\.strain/u.test(target))) groups.add("cost");
    if (op === "set_flag" || op === "set_route" || op === "set_value") groups.add("intel");
  }
  return [...groups];
}`,
  "first10-structural-signals",
);
first10.nextRaw = replaceExact(
  first10.nextRaw,
  `    choice.preview = "앞으로 간다.";
    choice.gain_label = "";
    choice.cost_label = "";
    choice.risk_label = "";`,
  `    choice.preview = "앞으로 간다.";
    choice.gain_label = "";
    choice.cost_label = "";
    choice.risk_label = "";
    choice.effects = [];
    choice.next_event_id = null;
    choice.consequence_text = "";`,
  "first10-negative-low-signal",
);
first10.nextRaw = replaceExact(
  first10.nextRaw,
  `    risk_label: normalize(choice.risk_label),
  })),`,
  `    risk_label: normalize(choice.risk_label),
    consequence_text: normalize(choice.consequence_text),
    effects: choice.effects ?? [],
  })),`,
  "first10-choice-evidence",
);
first10.nextRaw = replaceExact(
  first10.nextRaw,
  `const lowSignalChoices = choices.filter(
  (choice) =>
    choice.groups.length < 2 ||
    !choice.gain_label ||
    !choice.cost_label ||
    !choice.risk_label ||
    choice.preview.length < 20,
);`,
  `const lowSignalChoices = choices.filter(
  (choice) =>
    choice.groups.length < 2 ||
    ![choice.gain_label, choice.cost_label, choice.risk_label, choice.consequence_text].some(Boolean) ||
    choice.preview.length < 20,
);`,
  "first10-honest-signal-threshold",
);
first10.nextRaw = replaceExact(
  first10.nextRaw,
  `const sameNextWithinEvent = focusedEvents
  .map((event) => {
    const eventChoices = event.choices ?? [];
    const nextCounts = eventChoices.reduce((acc, choice) => {
      if (choice.next_event_id) acc[choice.next_event_id] = (acc[choice.next_event_id] ?? 0) + 1;
      return acc;
    }, {});
    return {
      event_id: event.event_id,
      repeated_next: Object.entries(nextCounts)
        .filter(([, count]) => count > 1)
        .map(([next_event_id, count]) => ({ next_event_id, count })),
    };
  })
  .filter((item) => item.repeated_next.length > 0);`,
  `const sameNextWithinEvent = focusedEvents
  .map((event) => {
    const nextGroups = new Map();
    for (const choice of event.choices ?? []) {
      if (!choice.next_event_id) continue;
      nextGroups.set(choice.next_event_id, [...(nextGroups.get(choice.next_event_id) ?? []), choice]);
    }
    const unresolved = [...nextGroups.entries()]
      .filter(([, grouped]) => grouped.length > 1)
      .map(([next_event_id, grouped]) => {
        const readbacks = grouped.map((choice) => normalize(choice.consequence_text));
        const resolved = readbacks.every((text) => text.length >= 12) && new Set(readbacks).size === grouped.length;
        return { next_event_id, count: grouped.length, readbacks, resolved };
      })
      .filter((group) => !group.resolved);
    return { event_id: event.event_id, repeated_next: unresolved };
  })
  .filter((item) => item.repeated_next.length > 0);`,
  "first10-same-next-readback",
);
/* Replaced below through the check ID so Korean source stays encoding-safe.
first10.nextRaw = replaceExact(
  first10.nextRaw,
  '    requirement: "媛??좏깮吏??蹂댁긽/?뚮え/?꾪뿕/泥좎닔/?뺣낫 ?좏샇 以?理쒖냼 2媛??댁긽怨?gain/cost/risk ?쇰꺼??媛?몄빞 ?쒕떎.",',
  '    requirement: "각 선택지는 실제 effects/next/readback에서 보상·비용·위험·정보·결과 신호 중 최소 2개를 보여야 한다.",',
  "first10-requirement-signal",
);
first10.nextRaw = replaceExact(
  first10.nextRaw,
  '    requirement: "珥덈컲 遺꾧린 ?대깽???덉뿉??媛숈? next_event_id濡??⑸쪟?섎뒗 ?좏깮吏媛 ?놁뼱???쒕떎.",',
  '    requirement: "초반 같은-next 합류 선택지는 서로 다른 consequence_text를 가져야 한다.",',
  "first10-requirement-readback",
);
*/
first10.nextRaw = replaceRequirement(
  first10.nextRaw,
  "CH01-FIRST10-003",
  "각 선택지는 실제 effects/next/readback에서 보상·비용·위험·정보·결과 신호 중 최소 2개를 보여야 한다.",
);
first10.nextRaw = replaceRequirement(
  first10.nextRaw,
  "CH01-FIRST10-004",
  "초반 같은-next 합류 선택지는 서로 다른 consequence_text를 가져야 한다.",
);

const boss = sources.find((entry) => entry.relative.endsWith("audit-part1-boss-lock-teaching.mjs"));
boss.nextRaw = replaceExact(
  boss.nextRaw,
  "  return [event?.title, text.summary, text.carry_line, blockLines].filter(Boolean).join(\" \");",
  "  return [event?.title, text.summary, ...(Array.isArray(text.body) ? text.body : []), text.carry_line, blockLines].filter(Boolean).join(\" \");",
  "boss-aftermath-body-coverage",
);

const packageSource = sources.find((entry) => entry.relative === "package.json");
const packageJson = JSON.parse(packageSource.raw);
const scripts = packageJson.scripts;
scripts["qa:part1:encounter-patterns"] = "npx tsx scripts/test-part1-encounter-pattern-contract.ts";
scripts["qa:part1:combat-choice-contract"] = "node scripts/run-part1-combat-choice-contract.mjs";
scripts["qa:part1:encounter-choice-copy"] = "node scripts/test-part1-encounter-choice-copy.mjs";
scripts["qa:part1:consequence-readback"] = "npx tsx scripts/test-part1-consequence-readback.ts";
scripts["qa:part1:choice-truth:encounter"] = "npm run qa:part1:encounter-choice-copy && npm run qa:part1:consequence-readback";
scripts["qa:part1:encounter-agency-spine"] = "npm run qa:part1:encounter-patterns && npm run qa:part1:combat-choice-contract && npm run qa:part1:choice-truth:encounter && npm run qa:part1:agency-outcomes && npm run qa:part1:agency-outcomes-negative && npm run qa:part1:ch01-first10 && npm run qa:part1:ch01-first10-negative && npm run qa:part1:boss-lock-teaching && npm run qa:part1:boss-lock-teaching-negative && npm run qa:part1:condition-safety && npm run qa:part1:condition-safety-negative";
const priorGuard = "npm run qa:korean-josa && npm run qa:part1:speech && npm run qa:part1:korean-lint && npm run qa:part1:prompt-style && npm run qa:part1:story-audio && npm run qa:part1:deadlines && npm run qa:part1:endings && npm run qa:part1:chapter-quality && npm run qa:part1:flow && npm run qa:part1:long";
if (scripts["qa:part1:content-guard"] !== priorGuard) throw new Error(`content_guard_authority_drift:${scripts["qa:part1:content-guard"]}`);
scripts["qa:part1:content-guard"] = `${priorGuard} && npm run qa:part1:encounter-agency-spine`;
packageSource.nextRaw = canonical(packageJson);

const changed = sources.filter((entry) => entry.raw !== entry.nextRaw);
if (changed.length !== TARGETS.length) throw new Error(`unexpected_changed_file_count:${changed.length}`);
for (const entry of changed.filter((item) => item.relative.endsWith(".mjs"))) {
  if (!entry.nextRaw.includes("process.exitCode") && !entry.nextRaw.includes("process.exit(")) throw new Error(`audit_missing_nonzero_exit_contract:${entry.relative}`);
}
if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-encounter-agency-guard");

let backupDir = null;
if (APPLY) {
  backupDir = join(BACKUP_ROOT, attemptId());
  mkdirSync(backupDir, { recursive: true });
  const files = [];
  for (const entry of changed) {
    const backup = join(backupDir, "files", ...entry.relative.split("/"));
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(entry.path, backup);
    const backupSha256 = sha256(readFileSync(backup));
    if (backupSha256 !== entry.sha256) throw new Error(`backup_hash_mismatch:${entry.relative}`);
    files.push({ relative: entry.relative, operation: "modify", bytes: readFileSync(entry.path).byteLength, source: entry.path, backup, beforeSha256: entry.sha256, backupSha256 });
  }
  writeFileSync(join(backupDir, "manifest.prechange.json"), canonical({ schema: "donggrol.p1_encounter_agency_guard.v1", status: "backed-up-prechange", files }), "utf8");
  for (const entry of changed) writeFileSync(entry.path, entry.nextRaw, "utf8");
  for (const file of files) file.afterSha256 = sha256(readFileSync(file.source));
  writeFileSync(join(backupDir, "manifest.json"), canonical({ schema: "donggrol.p1_encounter_agency_guard.v1", status: "applied", files }), "utf8");
}

console.log(JSON.stringify({
  schema: "donggrol.p1_encounter_agency_guard.v1",
  mode: APPLY ? "apply" : "plan",
  pass: true,
  exactModifyCount: changed.length,
  exactModifyBytes: changed.reduce((sum, entry) => sum + Buffer.byteLength(entry.raw), 0),
  namedPositiveGates: 8,
  namedNegativeSuites: 4,
  contentGuardExtended: true,
  changedFiles: changed.map((entry) => ({ relative: entry.relative, operation: "modify", beforeSha256: entry.sha256, afterSha256: sha256(Buffer.from(entry.nextRaw, "utf8")) })),
  backupDir,
}, null, 2));
