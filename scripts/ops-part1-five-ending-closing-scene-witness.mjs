#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const TARGET = "scripts/qa-part1-five-ending-dispatch.mjs";
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-five-ending-closing-scene-witness");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-five-ending-closing-scene-witness";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const absolute = path.resolve(ROOT, TARGET);
const before = readFileSync(absolute);
let body = before.toString("utf8");
const replaceOnce = (source, oldValue, newValue, label) => {
  const first = source.indexOf(oldValue);
  if (first < 0 || source.indexOf(oldValue, first + oldValue.length) >= 0) throw new Error(`anchor_not_exactly_once:${label}`);
  return source.slice(0, first) + newValue + source.slice(first + oldValue.length);
};

body = replaceOnce(body,
  "  const actualEndingId = titleToEnding.get(title) ?? null;\n  const signatureProjection = {",
  "  const actualEndingId = titleToEnding.get(title) ?? null;\n  const authoredRule = chapters.CH05.ending_matrix.find((rule) => rule.ending_id === endingId);\n  if (!authoredRule?.closing_scene) throw new Error(`closing_scene_missing:${endingId}`);\n  const expectedClosingScene = [authoredRule.closing_scene.human_cost, ...authoredRule.closing_scene.surviving_relationship, authoredRule.closing_scene.carry_question];\n  const closingSceneLocator = page.locator('[data-testid=\"part1-ending-closing-scene\"] > div > p');\n  await closingSceneLocator.first().waitFor({ state: \"visible\", timeout: 5000 });\n  const visibleClosingScene = (await closingSceneLocator.allTextContents()).map((line) => line.trim());\n  const signatureProjection = {",
  "prehydrate-closing-scene");
body = replaceOnce(body,
  "  await page.waitForFunction(() => Boolean(window.__part1Store), null, { timeout: 60000 });\n  const finalAfter = await state(page);",
  "  await page.waitForFunction(() => Boolean(window.__part1Store), null, { timeout: 60000 });\n  const hydratedClosingSceneLocator = page.locator('[data-testid=\"part1-ending-closing-scene\"] > div > p');\n  await hydratedClosingSceneLocator.first().waitFor({ state: \"visible\", timeout: 5000 });\n  const hydratedClosingScene = (await hydratedClosingSceneLocator.allTextContents()).map((line) => line.trim());\n  const finalAfter = await state(page);",
  "posthydrate-closing-scene");
body = replaceOnce(body,
  "    title,\n    no_direct_trigger_event: true,",
  "    title,\n    expected_closing_scene: expectedClosingScene,\n    visible_closing_scene: visibleClosingScene,\n    hydrated_closing_scene: hydratedClosingScene,\n    closing_scene_visible_exact: JSON.stringify(visibleClosingScene) === JSON.stringify(expectedClosingScene),\n    closing_scene_hydrate_exact: JSON.stringify(hydratedClosingScene) === JSON.stringify(expectedClosingScene),\n    no_direct_trigger_event: true,",
  "result-closing-scene-fields");
body = replaceOnce(body,
  '    pass: actualEndingId === endingId && finalBefore.screen === "RESULT" && beforeSha === sha(afterProjection)',
  '    pass: actualEndingId === endingId && finalBefore.screen === "RESULT" && beforeSha === sha(afterProjection) && JSON.stringify(visibleClosingScene) === JSON.stringify(expectedClosingScene) && JSON.stringify(hydratedClosingScene) === JSON.stringify(expectedClosingScene)',
  "pass-closing-scene");

const after = Buffer.from(body);
const report = {
  schema: "donggrol.p1_five_ending_closing_scene_witness_ops.v1",
  approval: "APR-P1-LOCAL-CONTINUATION-002",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  target: { relative: TARGET, before_bytes: before.length, before_sha256: sha256(before), after_bytes: after.length, after_sha256: sha256(after) },
  required_apply_flags: ["--apply", "--confirm-part1-five-ending-closing-scene-witness"],
  excluded: ["product-content", "P2-P4", "TTS", "git", "delete", "deploy"],
  writes_performed: false,
  recovery: null,
};
if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation");
  mkdirSync(BACKUP_ROOT, { recursive: true });
  const attempt = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, attempt);
  if (existsSync(backupDir)) throw new Error("backup_exists");
  const backupFile = path.join(backupDir, "files", TARGET);
  mkdirSync(path.dirname(backupFile), { recursive: true });
  copyFileSync(absolute, backupFile);
  if (sha256(readFileSync(backupFile)) !== sha256(before)) throw new Error("backup_readback");
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_five_ending_closing_scene_witness_backup.v1", attempt_id: attempt, files: [{ relative: TARGET, bytes: before.length, sha256: sha256(before) }] }, null, 2)}\n`;
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  writeFileSync(absolute, after);
  report.writes_performed = true;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) };
  writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
