#!/usr/bin/env node
/**
 * Clear only the effectless "continue" previews on P1 outcome events.
 *
 * Usage:
 *   node scripts/ops-part1-outcome-previews.mjs
 *   node scripts/ops-part1-outcome-previews.mjs --apply --confirm-part1-outcome-previews
 */

import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHAPTER_DIR = join(ROOT, "private", "content", "data", "chapters");
const P1 = ["ch01", "ch02", "ch03", "ch04", "ch05"];
const EXPECTED_TARGETS = 211;
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-12\p1-four-layer-refactor\ops-attempts\outcome-previews`;

const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes("--confirm-part1-outcome-previews");

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function attemptId() {
  return `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
}

function isTarget(event, choice) {
  return String(event.event_type ?? "").toLowerCase() === "outcome"
    && (choice.effects ?? []).length === 0;
}

function protectedState(chapters) {
  return chapters.map(({ id, chapter }) => ({
    id,
    chapter: {
      ...chapter,
      events: (chapter.events ?? []).map((event) => ({
        ...event,
        choices: (event.choices ?? []).map((choice) => (
          isTarget(event, choice) ? { ...choice, preview: "<EFFECTLESS_OUTCOME_PREVIEW>" } : choice
        )),
      })),
    },
  }));
}

const loaded = P1.map((id) => {
  const path = join(CHAPTER_DIR, `${id}.json`);
  const raw = readFileSync(path, "utf8");
  return { id, path, raw, chapter: JSON.parse(raw) };
});

const beforeProtectedHash = sha256(JSON.stringify(protectedState(loaded)));
const perChapter = {};
let eligible = 0;
let plannedClears = 0;
let alreadyEmpty = 0;

for (const { id, chapter } of loaded) {
  const counts = { eligible: 0, plannedClears: 0, alreadyEmpty: 0 };
  for (const event of chapter.events ?? []) {
    for (const choice of event.choices ?? []) {
      if (!isTarget(event, choice)) continue;
      eligible += 1;
      counts.eligible += 1;
      if (String(choice.preview ?? "").length > 0) {
        choice.preview = "";
        plannedClears += 1;
        counts.plannedClears += 1;
      } else {
        alreadyEmpty += 1;
        counts.alreadyEmpty += 1;
      }
    }
  }
  perChapter[id] = counts;
}

if (eligible !== EXPECTED_TARGETS) {
  throw new Error(`effectless_outcome_target_count_mismatch:${eligible}/${EXPECTED_TARGETS}`);
}

const afterProtectedHash = sha256(JSON.stringify(protectedState(loaded)));
if (afterProtectedHash !== beforeProtectedHash) {
  throw new Error("protected_content_changed_while_planning_outcome_preview_clear");
}

if (apply && !confirmed) {
  throw new Error("missing_confirmation:--confirm-part1-outcome-previews");
}

let backupDir = null;
const files = [];
if (apply && plannedClears > 0) {
  backupDir = join(BACKUP_ROOT, attemptId());
  mkdirSync(backupDir, { recursive: true });

  for (const entry of loaded) {
    if (perChapter[entry.id].plannedClears === 0) continue;
    const backupPath = join(backupDir, `${entry.id}.json`);
    copyFileSync(entry.path, backupPath);
    files.push({
      chapter: entry.id,
      source: entry.path,
      backup: backupPath,
      beforeSha256: sha256(entry.raw),
      backupSha256: sha256(readFileSync(backupPath)),
    });
  }

  writeFileSync(join(backupDir, "manifest.prechange.json"), `${JSON.stringify({
    operation: "clear-part1-effectless-outcome-previews",
    status: "backed-up-prechange",
    expectedTargets: EXPECTED_TARGETS,
    plannedClears,
    protectedStateSha256: beforeProtectedHash,
    files,
  }, null, 2)}\n`, "utf8");

  for (const entry of loaded) {
    if (perChapter[entry.id].plannedClears === 0) continue;
    writeFileSync(entry.path, `${JSON.stringify(entry.chapter, null, 2)}\n`, "utf8");
  }

  for (const file of files) {
    file.afterSha256 = sha256(readFileSync(file.source));
  }
  writeFileSync(join(backupDir, "manifest.json"), `${JSON.stringify({
    operation: "clear-part1-effectless-outcome-previews",
    status: "applied",
    expectedTargets: EXPECTED_TARGETS,
    cleared: plannedClears,
    alreadyEmpty,
    protectedStateSha256: afterProtectedHash,
    files,
  }, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify({
  mode: apply ? "apply" : "plan",
  pass: true,
  expectedTargets: EXPECTED_TARGETS,
  eligible,
  plannedClears,
  alreadyEmpty,
  perChapter,
  protectedStateSha256: beforeProtectedHash,
  backupDir,
}, null, 2));
