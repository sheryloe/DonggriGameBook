#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const SPEC = "G:\\Donggri_DevDrive\\storage\\codex-control\\specs\\20260815-donggrolgamebook-p1-toss-mobile-completion-v1";
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-d02a-ending-closing-sdd-postflight");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-d02a-ending-closing-sdd-postflight";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const expected = {
  "checklist.md": "15d4657fbf871d51db4ea845d78ae913b1e5d5d8223a3ea51098b0734170246e",
  "evidence.md": "c5686e144dfdbb383465513407596aa4f87936d17a0064261250001adf615bff",
  "handoff.md": "9a8fd5c9f1fab0c4edd3ef5157650281d2de7d2d18c17fe7fa0646c8923cbbfa",
};
const current = new Map();
for (const [relative, digest] of Object.entries(expected)) {
  const absolute = path.join(SPEC, relative);
  const bytes = readFileSync(absolute);
  if (sha256(bytes) !== digest) throw new Error(`preimage_drift:${relative}:${sha256(bytes)}`);
  current.set(relative, { absolute, bytes, text: bytes.toString("utf8") });
}
const preserveEol = (relative, body) => current.get(relative).text.includes("\r\n") ? body.replaceAll("\n", "\r\n") : body;

let checklist = current.get("checklist.md").text.replaceAll("\r\n", "\n");
const todo = "- [ ] D-02A `TODO` Give each ending a distinct 3-5 sentence closing scene that names the human cost, the surviving relationship, and the P2-P4 carry question without revealing the hidden villain.";
const pass = "- [x] D-02A `PASS` Give each ending a distinct 3-5 sentence closing scene that names the human cost, the surviving relationship, and the P2-P4 carry question without revealing the hidden villain.";
if (!checklist.includes(todo)) throw new Error("d02a_checklist_anchor_missing");
checklist = checklist.replace(todo, pass);

let evidence = current.get("evidence.md").text.replaceAll("\r\n", "\n");
if (evidence.includes("## 2026-08-17 D-02A ending closing-scene closure")) throw new Error("evidence_section_exists");
evidence += [
  "",
  "",
  "## 2026-08-17 D-02A ending closing-scene closure",
  "",
  "| ID | Status | Evidence path/hash | Observed result | Reviewer |",
  "| --- | --- | --- | --- | --- |",
  "| D-02A | PASS | `private/content/data/chapters/ch05.json`; closing projection `2c9739862b389b582a0d23e1f7f4de1f48d821707b3d8c563ef71cc7173db755`; five browser results Mirror `aca1a6e217d0e7dd12c3846fb980ff20932809bb22e3ede1bb758e93487c2e9e`, Signal `61e5c61dde430d5b5d00994ddd06669ce4b62538d903b9706fa9e14bde48c60d`, Smuggler `264b6645d8bbdf2e147d2d32846299b2f9e7b813725fc14be2a0adc484170991`, Controlled `e996e48f7529cc1729e77f9d449bc12641d97141b47bc271441a22f80e4169b6`, Ashen `05f68dfed8e4af97bdd8d67ebdefed92e1960839033dc9b04a2fc82789eb8b2d` | Five distinct endings each render exactly four authored sentences: human cost, two surviving-relationship lines, and a Hahang carry question. Hidden-villain reveal, duplicate scene, missing semantic axis, and Ashen Kim-Ara survival assumption fixtures are rejected. Visible and post-hydrate DOM text equals the CH05 authority for all five no-fallback routes. | REVIEW/CONTROL |",
  "",
  "- Runtime closure is atomic: full pack 5,923,778 bytes / `a182c6044ca5a6578f70495e3a9d51e0124fef9d77fc9dadceccab6b1d668bfd`; CH05 deferred chunk 458,812 bytes; CH01 bootstrap and CH02-CH04 chunks are byte-identical; P2-P4 runtime fingerprint remains `5849e5e4322afaec9463801a05acfd24c9272f33aed82212a7a28459111c621c`.",
  "- The first negative-fixture run failed after product commit because the missing-axis fixture called `trim` before its type guard. Retry 002 changed only that guard and is preserved at `E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-ending-closing-scenes-retry-002\\20260817T102831487Z-b451b5da`, manifest `a0791a480a6962dfcede0cfa2f5ee4c5f74da7ab28931d9091cfadd295cf9a4c`.",
  "- The first full guard then exposed only a stale combat authority full-pack SHA. Combat projection `a6512e820eb737c7aa9090eaf46e71c80fbcdd8f35102d411ebfecd237aedc1c`, 31 battles, 51 effects, and P2-P4 fingerprint were unchanged; attributed retry refreshed only the runtime-pack and derived authority hashes. Recovery `E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-combat-reward-runtime-binding-retry-002\\20260817T103154053Z-6fbdc611`, manifest `134da058ccfc87b42b34870217cac5e4bc16913e5187d5de1eafe315e6d4b4af`.",
  "- Final `npm run qa:part1:content-guard` exited 0. Five-ending Chromium closure also exited 0 with exact visible and hydrated closing scenes for all endings. Primary product recovery: `E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-ending-closing-scenes\\20260817T102719135Z-f8bba8b0`, manifest `c6275fbc36d270b124aef2c97d0452365cc2542b3aebeae8e37ae6525e3bc8d1`; browser-witness recovery: `p1-five-ending-closing-scene-witness\\20260817T103604251Z-dbee5ff8`, manifest `085bde9d95b0e3c9a55f086c1e597389055059890352c79db1abca5f097e43f9`.",
  "",
].join("\n");

let handoff = current.get("handoff.md").text.replaceAll("\r\n", "\n");
if (handoff.includes("## D-02A ending closing-scene closeout")) throw new Error("handoff_section_exists");
handoff += [
  "",
  "",
  "## D-02A ending closing-scene closeout — 2026-08-17",
  "",
  "- D-02A is PASS. All five CH05 ending rules now own a four-sentence closing scene and the mobile RESULT screen renders it before stats. Each scene binds human cost, surviving relationship, and the Hahang carry question without naming the hidden villain.",
  "- Source, full runtime pack, deferred CH05 chunk, shared types, ending selector, runtime ending catalog, RESULT UI, and runtime closure are one typed chain. Missing axis, duplicate scene, hidden-villain reveal, and unsafe Ashen survival assumptions fail closed.",
  "- Five real Chromium routes reached the authored endings without direct event/chapter shortcuts; visible and hydrated closing text exactly matched CH05 for all five. Full content guard, typecheck 4/4, mobile bootstrap, atomic closure, and P2-P4 invariance pass.",
  "- Player-visible prose changed, so the final B-10 prose signature remains future work and must be sealed only after all remaining prose-affecting rows. No TTS was generated because these lines have no approved voice binding.",
  "",
].join("\n");

const outputs = [
  ["checklist.md", preserveEol("checklist.md", checklist)],
  ["evidence.md", preserveEol("evidence.md", evidence)],
  ["handoff.md", preserveEol("handoff.md", handoff)],
].map(([relative, body]) => ({ relative, body: Buffer.from(body), before: current.get(relative).bytes, absolute: current.get(relative).absolute }));
const report = { schema: "donggrol.p1_d02a_ending_closing_sdd_postflight.v1", mode: APPLY ? "apply" : "plan", status: APPLY ? "terminal-verified" : "planned", outputs: outputs.map((row) => ({ relative: row.relative, before_sha256: sha256(row.before), after_sha256: sha256(row.body) })), writes_performed: false, recovery: null };
if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation");
  mkdirSync(BACKUP_ROOT, { recursive: true });
  const attempt = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, attempt);
  if (existsSync(backupDir)) throw new Error("backup_exists");
  const files = [];
  for (const row of outputs) {
    const backup = path.join(backupDir, "files", row.relative);
    mkdirSync(path.dirname(backup), { recursive: true });
    copyFileSync(row.absolute, backup);
    if (sha256(readFileSync(backup)) !== sha256(row.before)) throw new Error(`backup_readback:${row.relative}`);
    files.push({ relative: row.relative, bytes: row.before.length, sha256: sha256(row.before) });
  }
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_d02a_ending_closing_sdd_backup.v1", attempt_id: attempt, files }, null, 2)}\n`;
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  for (const row of outputs) writeFileSync(row.absolute, row.body);
  report.writes_performed = true;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) };
  writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
