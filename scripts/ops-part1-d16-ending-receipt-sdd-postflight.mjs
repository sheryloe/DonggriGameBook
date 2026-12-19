#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SPEC = "G:\\Donggri_DevDrive\\storage\\codex-control\\specs\\20260815-donggrolgamebook-p1-toss-mobile-completion-v1";
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-d16-ending-receipt-sdd-postflight");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-d16-ending-receipt-sdd-postflight";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const replaceOnce = (source, before, after, label) => {
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) throw new Error(`anchor_not_exactly_once:${label}`);
  return source.slice(0, first) + after + source.slice(first + before.length);
};
const paths = ["checklist.md", "evidence.md", "handoff.md"];
const before = Object.fromEntries(paths.map((name) => [name, readFileSync(path.join(SPEC, name))]));
const after = {};

after["checklist.md"] = Buffer.from(replaceOnce(
  before["checklist.md"].toString("utf8"),
  "- [ ] D-16 `TODO` Each ending receipt must derive two or three decisive choices/states, human cost, surviving relationship, and P2-P4 carry question from the actual witness state. Invented/static reasons are zero and the receipt remains identical after save/hydrate.",
  "- [x] D-16 `PASS` Each of the five ending receipts derives exactly three decisive completed choices, numeric human cost, an evidence-backed surviving relationship, and a P2-P4 carry question from the actual browser witness state. Every row has refs, invented/static reasons are zero, and visible receipt SHA-256 is identical after save/hydrate. Non-evidence smoke states expose an honest unavailable surface instead of inventing a receipt.",
  "checklist-d16",
));

let evidence = before["evidence.md"].toString("utf8");
evidence = replaceOnce(evidence, "| D-16 | TODO | checklist.md#D-16 | Identified; item-specific completion evidence absent, stale, failed, or incomplete | CONTROL |", "| D-16 | PASS | checklist.md#D-16 | Five normal browser witnesses: 3 decisive rows each, all axes referenced, receipt SHA exact before/after hydrate | CONTROL |", "evidence-table-d16");
evidence += [
  "",
  "## D-16 state-derived ending receipts terminal verification — 2026-08-17 KST",
  "",
  "- Operational state: `terminal-verified`. Product apply, two attributed contract corrections, readonly type correction, non-evidence honest-unavailable correction, full content guard, TypeScript, long-route, and five-ending browser save/hydrate witnesses all passed.",
  "- Runtime authority: `apps/part1/src/utils/endingReceipt.ts`. The strict builder rejects missing or mutually exclusive decisive outcomes; the UI builder returns no receipt for incomplete smoke state and shows `선택 계보 검증 불가` instead of static prose.",
  "- Dedicated gate: five endings, exactly three decisive rows each, invented/unreferenced rows 0, four negative fixtures PASS.",
  "- Full regression: `npm run qa:part1:content-guard` exit 0. P1 remains 370 events / 539 choices; P2-P4 narrative fingerprint remains `471f8fc2040cb14633bbab7272142c369b48cd5ec1c6cd845e9097a4e0a6b45d`; P2-P4 runtime fingerprint remains `5849e5e4322afaec9463801a05acfd24c9272f33aed82212a7a28459111c621c`.",
  "- Browser witnesses all PASS with receipt SHA-256 exact before/after hydrate: Mirror `61e58a9e8538d4e43506527e6311f4cb785fd75f4bd9bbbdd1920407932433a1`; Signal `866426050011a28ff30403f8977da3ccee3070eef9260f8614b4736b754fb38a`; Smuggler `c6699171be4cba928e0f32971afcee55fa05bb20957aa903ede0ffe59728702c`; Controlled `ae27ac3994c1cbdf9c126e2311f17cfaab5bff5c11f6b30fa056efa375170556`; Ashen `f20b169560e77aa1238f4a43e7165d1c058583ce860c5666fef2c6a91929dc68`.",
  "- Recovery authorities: `E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-ending-state-receipts/20260817T105043928Z-20ace5e5` manifest `628b22bf581276c717f0608f71b9ac6a5bdeb10d1c5306fa46bf2cf76eaa891c`; retry-002 `.../20260817T105215004Z-be41ae5d` manifest `9bef8ef25d0ba12745792ce8cbbbbb7090a403732ad90cb7523e262b844bb7a2`; retry-003 `.../20260817T105341606Z-215eea68` manifest `4dbd603d15728e7e51e2004d933d5cf269522a4c3f45a36f53d2087975fc2a0c`; retry-004 `.../20260817T105636852Z-6e35a325` manifest `c628f9276bc5d00763acc82259fa2b0fd18af4bc297b5031a71a2d9067fb2c85`.",
  "- Player-visible receipt prose changed after the previous prose population snapshot. B-10 remains open and must sign the final population later; no TTS was regenerated because these lines are not voice-bound.",
  "",
].join("\n");
after["evidence.md"] = Buffer.from(evidence);

let handoff = before["handoff.md"].toString("utf8");
handoff = replaceOnce(handoff, "- Next safe action: keep J-12/J-12A physical performance/process-kill evidence open, then continue the remaining local K release-contract gates. K-01 staging is complete but human/favicon/Console promotion remains open; K-01A local authority is PASS and K-02 Console readback remains EXTERNAL.", "- Next safe action: freeze D-15 semantic-path normalization and signed pre-counter ending distribution contract, then run D-05 exact semantic-path counting and D-06 separated signature report. J-12/J-12A and external K gates remain open and unchanged.", "handoff-next-safe");
handoff += [
  "",
  "## D-16 terminal handoff — 2026-08-17 KST",
  "",
  "- D-16 is PASS. Five actual CH01-CH05 browser witnesses each expose exactly three completed-choice rows, a numeric human-cost row, an evidence-backed relationship row, and a P2-P4 question row.",
  "- Receipt hashes are identical after save/hydrate for all five endings. Smoke states without full lineage no longer crash and never receive an invented receipt.",
  "- Full content guard, Part 1 TypeScript, and safe/balanced/risky long routes pass with console/page errors zero.",
  "- No commit, push, delete, deploy, upload, Cloudflare, Toss Console, secret, TTS regeneration, or P2-P4 mutation occurred.",
  "",
].join("\n");
after["handoff.md"] = Buffer.from(handoff);

const rows = paths.map((name) => ({ name, before: before[name], after: after[name], before_sha256: sha256(before[name]), after_sha256: sha256(after[name]), changed: !before[name].equals(after[name]) }));
const report = { schema: "donggrol.p1_d16_sdd_postflight.v1", approval: "APR-P1-LOCAL-CONTINUATION-002", mode: APPLY ? "apply" : "plan", status: APPLY ? "committed" : "planned", targets: rows.map(({ before: _b, after: _a, ...row }) => row), required_apply_flags: ["--apply", "--confirm-part1-d16-ending-receipt-sdd-postflight"], writes_performed: false, recovery: null };

if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation");
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, id);
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(path.join(backupDir, "files"), { recursive: true });
  for (const row of rows) {
    copyFileSync(path.join(SPEC, row.name), path.join(backupDir, "files", row.name));
    if (sha256(readFileSync(path.join(backupDir, "files", row.name))) !== row.before_sha256) throw new Error(`backup_readback:${row.name}`);
  }
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_d16_sdd_postflight_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), files: rows.map((row) => ({ relative: row.name, bytes: row.before.length, sha256: row.before_sha256 })) }, null, 2)}\n`;
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  for (const row of rows) if (row.changed) writeFileSync(path.join(SPEC, row.name), row.after);
  report.writes_performed = true;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) };
  writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}

console.log(JSON.stringify(report, null, 2));
