#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-ending-state-receipts");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-ending-state-receipts";
const readBuffer = (relative) => readFileSync(path.resolve(ROOT, relative));
const readText = (relative) => readBuffer(relative).toString("utf8");
const readLf = (relative) => readText(relative).replaceAll("\r\n", "\n");
const textBuffer = (relative, body) => Buffer.from(existsSync(path.resolve(ROOT, relative)) && readText(relative).includes("\r\n") ? body.replaceAll("\n", "\r\n") : body);
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const jsonText = (value) => `${JSON.stringify(value, null, 2)}\n`;
const replaceOnce = (source, before, after, label) => {
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) throw new Error(`anchor_not_exactly_once:${label}`);
  return source.slice(0, first) + after + source.slice(first + before.length);
};

function buildMutations() {
  const outputs = new Map();
  outputs.set("apps/part1/src/utils/endingReceipt.ts", readBuffer("scripts/templates/p1-ending-state-receipt/endingReceipt.ts"));

  let survival = readLf("apps/part1/src/utils/survival.ts");
  survival = replaceOnce(
    survival,
    'import { resolveItemUseEffect, type ItemUseEffect } from "./itemSemantics";',
    'import { resolveItemUseEffect, type ItemUseEffect } from "./itemSemantics";\nimport { buildPart1EndingReceipt, type Part1EndingReceipt } from "./endingReceipt";',
    "survival-receipt-import",
  );
  survival = replaceOnce(
    survival,
    "  closingScene: string[];\n  reasons: string[];",
    "  closingScene: string[];\n  receipt: Part1EndingReceipt;\n  reasons: string[];",
    "ending-verdict-receipt",
  );
  survival = replaceOnce(
    survival,
    "    closingScene: rule.closing_scene\n      ? [rule.closing_scene.human_cost, ...rule.closing_scene.surviving_relationship, rule.closing_scene.carry_question]\n      : [],\n    reasons:",
    "    closingScene: rule.closing_scene\n      ? [rule.closing_scene.human_cost, ...rule.closing_scene.surviving_relationship, rule.closing_scene.carry_question]\n      : [],\n    receipt: buildPart1EndingReceipt(state, rule.ending_id),\n    reasons:",
    "ending-verdict-receipt-return",
  );
  outputs.set("apps/part1/src/utils/survival.ts", textBuffer("apps/part1/src/utils/survival.ts", survival));

  let resultScreen = readLf("apps/part1/src/screens/ResultScreen.tsx");
  resultScreen = replaceOnce(
    resultScreen,
    "        {ending ? (\n          <div className=\"objective-panel tactical-frame\" style={{ background: \"rgba(0,0,0,0.32)\", border: \"none\", marginTop: \"16px\" }}>",
    `        {ending ? (
          <section
            className="objective-panel tactical-frame"
            data-testid="part1-ending-state-receipt"
            data-receipt-fingerprint={ending.receipt.receiptFingerprint}
            data-source-state-fingerprint={ending.receipt.sourceStateFingerprint}
            style={{ background: "rgba(0,0,0,0.44)", border: "1px solid rgba(156,207,214,0.32)", marginTop: "16px" }}
          >
            <p className="panel-label">실제 선택으로 만든 결말 영수증</p>
            <ol style={{ margin: "10px 0 0", paddingLeft: "22px", display: "grid", gap: "10px" }}>
              {ending.receipt.decisive.map((row, index) => (
                <li key={row.refs[0]?.key ?? index} data-decisive={index} data-ref-count={row.refs.length}>
                  <strong style={{ display: "block", color: "#ffb06e" }}>{row.label}</strong>
                  <span>{row.text}</span>
                </li>
              ))}
            </ol>
            <div style={{ display: "grid", gap: "10px", marginTop: "14px" }}>
              {([
                ["human-cost", ending.receipt.humanCost],
                ["surviving-relationship", ending.receipt.survivingRelationship],
                ["carry-question", ending.receipt.carryQuestion],
              ] as const).map(([axis, row]) => (
                <p key={axis} data-axis={axis} data-ref-count={row.refs.length} style={{ margin: 0 }}>
                  <strong style={{ display: "block", color: axis === "carry-question" ? "#ffd29d" : "var(--accent-color)" }}>{row.label}</strong>
                  <span style={{ color: "var(--text-muted)" }}>{row.text}</span>
                </p>
              ))}
            </div>
          </section>
        ) : null}

        {ending ? (
          <div className="objective-panel tactical-frame" style={{ background: "rgba(0,0,0,0.32)", border: "none", marginTop: "16px" }}>`,
    "result-ending-receipt-panel",
  );
  outputs.set("apps/part1/src/screens/ResultScreen.tsx", textBuffer("apps/part1/src/screens/ResultScreen.tsx", resultScreen));

  let browserQa = readLf("scripts/qa-part1-five-ending-dispatch.mjs");
  browserQa = replaceOnce(
    browserQa,
    "async function resolveSurface(page, endingId, trace) {",
    `async function readEndingReceipt(page) {
  return page.evaluate(() => {
    const root = document.querySelector('[data-testid="part1-ending-state-receipt"]');
    if (!root) return null;
    const readRow = (element) => ({
      text: element?.textContent?.trim() ?? "",
      ref_count: Number(element?.getAttribute("data-ref-count") ?? 0),
    });
    return {
      fingerprint: root.getAttribute("data-receipt-fingerprint"),
      source_fingerprint: root.getAttribute("data-source-state-fingerprint"),
      decisive: [...root.querySelectorAll("[data-decisive]")].map(readRow),
      human_cost: readRow(root.querySelector('[data-axis="human-cost"]')),
      surviving_relationship: readRow(root.querySelector('[data-axis="surviving-relationship"]')),
      carry_question: readRow(root.querySelector('[data-axis="carry-question"]')),
    };
  });
}

async function resolveSurface(page, endingId, trace) {`,
    "browser-read-receipt-helper",
  );
  browserQa = replaceOnce(
    browserQa,
    "  const visibleClosingScene = (await closingSceneLocator.allTextContents()).map((line) => line.trim());\n  const signatureProjection = {",
    "  const visibleClosingScene = (await closingSceneLocator.allTextContents()).map((line) => line.trim());\n  const visibleEndingReceipt = await readEndingReceipt(page);\n  if (!visibleEndingReceipt) throw new Error(`ending_receipt_missing:${endingId}`);\n  const signatureProjection = {",
    "browser-receipt-before",
  );
  browserQa = replaceOnce(
    browserQa,
    "  const hydratedClosingScene = (await hydratedClosingSceneLocator.allTextContents()).map((line) => line.trim());\n  const finalAfter = await state(page);",
    "  const hydratedClosingScene = (await hydratedClosingSceneLocator.allTextContents()).map((line) => line.trim());\n  const hydratedEndingReceipt = await readEndingReceipt(page);\n  if (!hydratedEndingReceipt) throw new Error(`hydrated_ending_receipt_missing:${endingId}`);\n  const finalAfter = await state(page);",
    "browser-receipt-after",
  );
  browserQa = replaceOnce(
    browserQa,
    "    closing_scene_hydrate_exact: JSON.stringify(hydratedClosingScene) === JSON.stringify(expectedClosingScene),\n    no_direct_trigger_event:",
    "    closing_scene_hydrate_exact: JSON.stringify(hydratedClosingScene) === JSON.stringify(expectedClosingScene),\n    ending_receipt_before: visibleEndingReceipt,\n    ending_receipt_after: hydratedEndingReceipt,\n    ending_receipt_sha256_before: sha(visibleEndingReceipt),\n    ending_receipt_sha256_after: sha(hydratedEndingReceipt),\n    ending_receipt_hydrate_exact: sha(visibleEndingReceipt) === sha(hydratedEndingReceipt),\n    ending_receipt_decisive_count: visibleEndingReceipt.decisive.length,\n    ending_receipt_all_rows_referenced: [...visibleEndingReceipt.decisive, visibleEndingReceipt.human_cost, visibleEndingReceipt.surviving_relationship, visibleEndingReceipt.carry_question].every((row) => row.ref_count > 0),\n    no_direct_trigger_event:",
    "browser-receipt-result",
  );
  browserQa = replaceOnce(
    browserQa,
    "    pass: actualEndingId === endingId && finalBefore.screen === \"RESULT\" && beforeSha === sha(afterProjection) && JSON.stringify(visibleClosingScene) === JSON.stringify(expectedClosingScene) && JSON.stringify(hydratedClosingScene) === JSON.stringify(expectedClosingScene)",
    "    pass: actualEndingId === endingId && finalBefore.screen === \"RESULT\" && beforeSha === sha(afterProjection) && JSON.stringify(visibleClosingScene) === JSON.stringify(expectedClosingScene) && JSON.stringify(hydratedClosingScene) === JSON.stringify(expectedClosingScene) && visibleEndingReceipt.decisive.length === 3 && [...visibleEndingReceipt.decisive, visibleEndingReceipt.human_cost, visibleEndingReceipt.surviving_relationship, visibleEndingReceipt.carry_question].every((row) => row.ref_count > 0) && sha(visibleEndingReceipt) === sha(hydratedEndingReceipt)",
    "browser-receipt-pass",
  );
  outputs.set("scripts/qa-part1-five-ending-dispatch.mjs", textBuffer("scripts/qa-part1-five-ending-dispatch.mjs", browserQa));

  const packageJson = JSON.parse(readText("package.json"));
  packageJson.scripts["qa:part1:ending-state-receipts"] = "tsx scripts/test-part1-ending-state-receipts.ts";
  packageJson.scripts["ops:part1:ending-state-receipts"] = "scripts\\ops-part1-ending-state-receipts.bat";
  packageJson.scripts["qa:part1:content-guard"] = replaceOnce(
    packageJson.scripts["qa:part1:content-guard"],
    "npm run qa:part1:ending-closing-scenes &&",
    "npm run qa:part1:ending-closing-scenes && npm run qa:part1:ending-state-receipts &&",
    "content-guard-registration",
  );
  outputs.set("package.json", textBuffer("package.json", jsonText(packageJson)));
  return outputs;
}

function attemptId() {
  return `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
}

const outputs = buildMutations();
const rows = [...outputs].map(([relative, after]) => {
  const absolute = path.resolve(ROOT, relative);
  const existed = existsSync(absolute);
  const before = existed ? readBuffer(relative) : Buffer.alloc(0);
  return { relative, existed, before, after, before_bytes: before.length, before_sha256: existed ? sha256(before) : null, after_bytes: after.length, after_sha256: sha256(after), changed: !existed || !before.equals(after) };
});
const report = {
  schema: "donggrol.p1_ending_state_receipt_ops.v1",
  approval: "APR-P1-LOCAL-CONTINUATION-002",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  targets: rows.map(({ before, after, ...row }) => row),
  required_apply_flags: ["--apply", "--confirm-part1-ending-state-receipts"],
  excluded: ["P2-P4 mutation", "TTS", "media", "Toss Console", "Cloudflare", "git", "delete", "deploy"],
  writes_performed: false,
  recovery: null,
};

if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation:--confirm-part1-ending-state-receipts");
  const id = attemptId();
  const backupDir = path.join(BACKUP_ROOT, id);
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(BACKUP_ROOT, { recursive: true });
  mkdirSync(backupDir, { recursive: false });
  const manifestRows = [];
  for (const row of rows) {
    if (row.existed) {
      const destination = path.join(backupDir, "files", row.relative);
      mkdirSync(path.dirname(destination), { recursive: true });
      copyFileSync(path.resolve(ROOT, row.relative), destination);
      const copied = readFileSync(destination);
      if (sha256(copied) !== row.before_sha256 || copied.length !== row.before_bytes) throw new Error(`backup_readback:${row.relative}`);
    }
    manifestRows.push({ relative: row.relative, existed: row.existed, bytes: row.before_bytes, sha256: row.before_sha256 });
  }
  const manifest = jsonText({ schema: "donggrol.p1_ending_state_receipt_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), files: manifestRows });
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  for (const row of rows) if (row.changed) {
    mkdirSync(path.dirname(path.resolve(ROOT, row.relative)), { recursive: true });
    writeFileSync(path.resolve(ROOT, row.relative), row.after);
  }
  for (const row of rows) if (sha256(readBuffer(row.relative)) !== row.after_sha256) throw new Error(`write_readback:${row.relative}`);
  report.status = "committed-preverification";
  report.writes_performed = true;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) };
  writeFileSync(path.join(backupDir, "result.json"), jsonText(report));
}

console.log(JSON.stringify(report, null, 2));
