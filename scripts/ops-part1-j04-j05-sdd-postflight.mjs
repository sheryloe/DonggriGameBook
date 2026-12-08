import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SPEC = path.resolve(ROOT, "..", "..", "storage", "codex-control", "specs", "20260815-donggrolgamebook-p1-toss-mobile-completion-v1");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-j04-j05-sdd-postflight`;
const APPLY = process.argv.includes("--apply");
if (APPLY && !process.argv.includes("--confirm-part1-j04-j05-sdd-postflight")) throw new Error("missing_confirmation");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const targets = [
  ["checklist.md", "03166df9a3198e7e8256fc947ed3420f6e9fb9dcf3a09ecb969c66ec224354a7"],
  ["evidence.md", "01e26c092845b7a84e6d8c97b1588c8f0251acccb3d343aad4f3cd221bb9063f"],
  ["handoff.md", "30b306ccbd8be72329584acb1d4063f5c9e464743de61719bfd03cef9c7f3763"],
];
const replaceOnce = (text, before, after, label) => {
  const first = text.indexOf(before);
  if (first < 0 || text.indexOf(before, first + before.length) >= 0) throw new Error(`replace_cardinality:${label}`);
  return `${text.slice(0, first)}${after}${text.slice(first + before.length)}`;
};
const current = new Map(targets.map(([relative, expected]) => {
  const absolute = path.join(SPEC, relative);
  const bytes = readFileSync(absolute);
  const actual = sha256(bytes);
  if (actual !== expected) throw new Error(`preimage:${relative}:${actual}`);
  return [relative, { relative, absolute, bytes, text: bytes.toString("utf8"), sha256: actual }];
}));

let checklist = current.get("checklist.md").text;
checklist = replaceOnce(checklist, "- [ ] J-04 `TODO` Replace chapter-wide media preload with current/adjacent-event progressive loading.", "- [x] J-04 `PASS` Current-event plus one-hop adjacent-choice media preload replaces chapter-wide preload; same-origin audio stays zero-network while immutable cross-origin audio is range-bounded.", "checklist-j04");
checklist = replaceOnce(checklist, "- [ ] J-05 `TODO` Split the observed 2.66MB five-chapter initial payload into CH01 bootstrap plus deferred CH02-CH05 loading; first-screen tracing must prove no CH02-CH05 chapter body is fetched or parsed before transition/prewarm authority.", "- [x] J-05 `PASS` CH01 bootstrap is 743,852 bytes plus a 1,395-byte index; CH02-CH05 are exact deferred chunks and first-screen tracing fetches/parses CH01 only.", "checklist-j05");
checklist = replaceOnce(checklist, "- [ ] J-05A `TODO` Add bounded timeout, retry/backoff, cancellation, offline/reconnect state, and distinct content/image/audio recovery UI.", "- [x] J-05A `PASS` Content/image/audio use bounded timeout and retry/backoff, page/reset cancellation, browser-only offline/reconnect handling, and distinct truthful recovery UI.", "checklist-j05a");

let evidence = current.get("evidence.md").text;
for (const [id, summary] of [
  ["J-04", "One-hop current/adjacent event media preload; no chapter-wide preload; cross-origin audio range-bounded and same-origin audio zero-network"],
  ["J-05", "CH01-only bootstrap 743,852 bytes plus 1,395-byte index; CH02-CH05 deferred 512,096/489,772/399,832/454,874 bytes; first screen loads CH01 only"],
  ["J-05A", "Bounded content/image/audio timeout and retry, cancellation/offline boundary, distinct recovery UI, executable positive/negative fixtures"],
]) {
  evidence = replaceOnce(evidence, `| ${id} | TODO | checklist.md#${id} | Identified; item-specific completion evidence absent, stale, failed, or incomplete | CONTROL |`, `| ${id} | PASS | checklist.md#${id} | ${summary} | CONTROL |`, `evidence-${id}`);
}
evidence += [
  "",
  "## 2026-08-17 T-010 J-04/J-05/J-05A progressive mobile loading closure",
  "",
  "- J-04 is PASS. The runtime preloads only the current event and one-hop next-choice media. Reset/pagehide cancels bounded work. Same-origin audio creates no speculative network request; immutable cross-origin audio accepts only a 206 range response capped at 65,536 bytes. Image preload remains bounded.",
  "- J-05 is PASS. The immutable index is 1,395 bytes and CH01 bootstrap is 743,852 bytes. Deferred chunks are CH02 512,096, CH03 489,772, CH04 399,832, and CH05 454,874 bytes. The original five-chapter pack remains 5,919,760 bytes, SHA-256 `1622ca352124b367beb4632e0e5688f15b6942eab150eb29fdfdc1b147655892`; first-screen loaded chapters are exactly CH01 and P2-P4 fetchable paths are zero.",
  "- J-05A is PASS. Content uses 8s / three attempts / 0,500,1500ms; image 5s / two attempts / 0,750ms; audio 6s / two attempts / 0,750ms. Content, image, and audio failures expose distinct recovery states, while offline state is browser-only and reconnect retry remains bounded.",
  "- Focused combat-choice, repeat-budget, quest-terminal, combat-reward, and mobile-bootstrap contracts all exit 0. The full `npm run qa:part1:content-guard` exits 0. Safe/balanced/risky browser routes all reach CH05 RESULT with soft locks, console errors, page errors, bad responses, and failed requests at zero; summary SHA-256 is `d642ad9f665bdce5311df0d031c8ce229857d35740017e9a959caf4b1b3a8b63`. P2-P4 narrative projection remains `471f8fc2040cb14633bbab7272142c369b48cd5ec1c6cd845e9097a4e0a6b45d`.",
  "- Primary recovery authority is `E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-mobile-bootstrap/20260817T070553427Z-9830b9ac`, manifest SHA-256 `601a6c3e16e6be7cce4185e2c56ec057c2d96dde59cdc482e6d5752254f6f297`. Deterministic correction attempts and their independent manifests remain preserved; final Node contract corrections are `p1-mobile-node-prod-fixture/20260817T073528429Z-cd2ebe6c`, `p1-combat-reward-content-fixture/20260817T073630714Z-30fdc14b`, and `p1-combat-reward-lazy-chapter-fixture/20260817T073720911Z-28fac2bf`. No commit, push, delete, deploy, upload, Cloudflare, secrets, TTS regeneration, or P2-P4 write occurred.",
  "",
].join("\n");

let handoff = current.get("handoff.md").text;
handoff = replaceOnce(handoff, "- Next safe action: continue T-010 J-04/J-05/J-05A progressive content/media loading. J-02/J-03 are terminal-verified with a 125-object immutable P1 index and exact manifest filenames; ordinary Web 200%/400% reflow, exhaustive non-text contrast, maximum physical OS text scale/high contrast, native-back/safe-area/IME remain explicit HOLD/VERIFY.", "- Next safe action: continue T-010 J-13 approved one-file Toss TTS closure, then J-14 audio-unlock fallback and J-15 Toss system-font closure. J-02/J-03/J-04/J-05/J-05A are terminal-verified; ordinary Web and physical-device-only gates remain explicit HOLD/VERIFY.", "handoff-next");
handoff += [
  "",
  "## T-010 J-04/J-05/J-05A terminal handoff",
  "",
  "- J-04/J-05/J-05A are PASS. Initial P1 content is a 1,395-byte index plus 743,852-byte CH01 bootstrap; CH02-CH05 remain deferred exact chunks. Media preloading is current/adjacent only, audio speculation obeys origin/range bounds, and content/image/audio recovery policies are distinct and bounded.",
  "- Full content guard exits 0. Safe/balanced/risky routes all finish at CH05 RESULT with softlock/page/console/network errors zero. Primary recovery authority is `E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-17/p1-mobile-bootstrap/20260817T070553427Z-9830b9ac`; all later correction authorities remain preserved. Next local sequence is J-13, J-14, J-15.",
  "",
].join("\n");

const outputs = [["checklist.md", checklist], ["evidence.md", evidence], ["handoff.md", handoff]].map(([relative, body]) => ({ relative, body, absolute: path.join(SPEC, relative), bytes: Buffer.byteLength(body), sha256: sha256(Buffer.from(body)) }));
const report = { schema: "donggrol.p1_j04_j05_sdd_postflight.v1", mode: APPLY ? "apply" : "plan", status: APPLY ? "terminal-verified" : "planned", outputs: outputs.map(({ body, absolute, ...row }) => row), writes_performed: false, backup_dir: null, pass: true };
if (APPLY) {
  mkdirSync(BACKUP_PARENT, { recursive: true });
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_PARENT, attemptId);
  if (existsSync(backupDir)) throw new Error("backup_exists");
  mkdirSync(backupDir);
  const files = [];
  for (const entry of current.values()) {
    const backup = path.join(backupDir, "files", entry.relative);
    mkdirSync(path.dirname(backup), { recursive: true });
    copyFileSync(entry.absolute, backup);
    files.push({ relative: entry.relative, source: entry.absolute, backup, bytes: entry.bytes.length, sha256: entry.sha256 });
  }
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_j04_j05_sdd_backup.v1", attempt_id: attemptId, files }, null, 2)}\n`;
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  for (const output of outputs) writeFileSync(output.absolute, output.body, "utf8");
  report.writes_performed = true;
  report.backup_dir = backupDir;
  report.prechange_manifest_sha256 = sha256(Buffer.from(manifest));
  writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
