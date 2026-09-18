#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONTROL = "G:\\Donggri_DevDrive\\storage\\codex-control";
const TTS_SPEC = path.join(CONTROL, "specs", "20260814-donggrolgamebook-p1-emotive-local-tts-v1");
const PARENT_SPEC = path.join(CONTROL, "specs", "20260813-donggrolgamebook-p1-cinematic-prologue-v1");
const ACTIVE = path.join(CONTROL, "specs", "_active.md");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-14\\p1-emotive-tts-terminalize";
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-emotive-tts-terminalize");
if (APPLY !== CONFIRMED) throw new Error("apply_requires_exact_confirmation");

const TARGETS = [
  ["tts-spec/metadata.md", path.join(TTS_SPEC, "metadata.md")],
  ["tts-spec/tasks.md", path.join(TTS_SPEC, "tasks.md")],
  ["tts-spec/approvals.md", path.join(TTS_SPEC, "approvals.md")],
  ["tts-spec/evidence.md", path.join(TTS_SPEC, "evidence.md")],
  ["tts-spec/handoff.md", path.join(TTS_SPEC, "handoff.md")],
  ["control-specs/_active.md", ACTIVE],
  ["parent-spec/metadata.md", path.join(PARENT_SPEC, "metadata.md")],
  ["parent-spec/tasks.md", path.join(PARENT_SPEC, "tasks.md")],
  ["parent-spec/evidence.md", path.join(PARENT_SPEC, "evidence.md")],
  ["parent-spec/handoff.md", path.join(PARENT_SPEC, "handoff.md")],
];

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const attemptId = () => `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;

function replaceOnceOrApplied(source, before, after, label) {
  if (source.includes(after)) return source;
  const count = source.split(before).length - 1;
  if (count !== 1) throw new Error(`authority_drift:${label}:${count}`);
  return source.replace(before, after);
}

function appendOnce(source, marker, section) {
  return source.includes(marker) ? source : `${source.trimEnd()}\n\n${section.trim()}\n`;
}

function transform(label, source) {
  let next = source;
  if (label === "tts-spec/metadata.md") {
    next = replaceOnceOrApplied(next, "- 상태: `promotion-attempt-2-approved`", "- 상태: `complete-local`", "tts-metadata-status");
    next = replaceOnceOrApplied(next, "- 운영 단계: `applying`", "- 운영 단계: `terminal-verified`", "tts-metadata-phase");
    next = appendOnce(next, "## Terminal result — APR-007", `## Terminal result — APR-007

- Exact runtime cue: \`medium.v003\`, 100,652 bytes, SHA-256 \`40a747ba4c3dd7d57e0f6d62b63258c1344bcf12cd2b114e33dc16cfba0ece81\`.
- Local Web technical candidate gates are terminal-verified. Public Cloudflare hosting, public deployment, real-device public URL verification and Toss remain outside this spec.`);
    return next;
  }
  if (label === "tts-spec/tasks.md") {
    for (const id of ["T-016", "T-017", "T-018", "T-018A"]) {
      next = replaceOnceOrApplied(next, `- [ ] ${id} `, `- [x] ${id} `, `tts-task-${id}`);
    }
    return next;
  }
  if (label === "tts-spec/approvals.md") {
    next = replaceOnceOrApplied(next, "- status: approved-in-progress", "- status: approved-consumed-terminal-verified", "apr007-status");
    next = replaceOnceOrApplied(
      next,
      "- postflight_result: pending",
      "- postflight_result: exact runtime/manifest/prologue promotion passed; browser lifecycle, production, immutable closure, Web local closeout and P2-P4 invariance passed",
      "apr007-postflight",
    );
    next = replaceOnceOrApplied(
      next,
      "- evidence_ref: `evidence.md`, `handoff.md`, fresh E attempt manifest",
      "- evidence_ref: `evidence.md`, `handoff.md`, E manifest `95e0e761c34ab69fb2bab081cd22322670564e60bc8c305e238ec115adab339f`, promotion result `9320bb6be80069f48f877f10628ca36e0c79d9273e860ce289efdea639fdf11a`",
      "apr007-evidence",
    );
    return next;
  }
  if (label === "tts-spec/evidence.md") {
    return appendOnce(next, "## APR-007 terminal evidence", `## APR-007 terminal evidence

- Runtime: \`public/generated/audio/tts/P1/CH01/FIRST_SCREEN_CH01.mp3\`, 100,652 bytes, SHA-256 \`40a747ba4c3dd7d57e0f6d62b63258c1344bcf12cd2b114e33dc16cfba0ece81\`; MP3 mono 24kHz 128kbps, 6.26s, decode PASS.
- Exact 128kbps is a human-approved runtime exception. General unapproved voice candidates remain 48kbps; re-encoding this cue requires a new listening approval.
- Promotion recovery: \`E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-14\\p1-emotive-tts-promotion\\prechange\\20260814072927113-dd0f3b60\`; manifest \`95e0e761c34ab69fb2bab081cd22322670564e60bc8c305e238ec115adab339f\`; result \`9320bb6be80069f48f877f10628ca36e0c79d9273e860ce289efdea639fdf11a\`.
- Lifecycle recovery: \`E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-14\\p1-emotive-tts-lifecycle\\20260814T080530802Z-f17f9293\` and \`20260814T080931105Z-24ae02d4\`; manifests \`15bb95ad5b8e2656c80987b9cc84d73298e2bf9f9f025bf149c8b656dd825b69\`, \`40a4cff8a35c10ef7d7e914f019adb5315d4dc8b4ec1492926fb174ec4140093\`.
- Approved profile recovery: \`E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-14\\p1-approved-voice-profile\\20260814T081127815Z-dd0551d7\`; manifest \`9294557586db7d59a640544089a9caf6c8e54fb2dcaba4547993d8755a4400de\`.
- Browser: 7 actual Chromium captures across desktop 1440x900, mobile 390x844 reduced-motion and landscape 844x390; data fallback false. Approved voice start, pause/resume, visibility gesture resume and skip stop passed. Report SHA-256 \`c87308820946a1faac9c7859d0e023ba8da4f8d52d17677ae63173821fbf10d5\`.
- Content guard PASS: 370 events, 539 choices, 21/21 endings, 211 outcome empty previews, authored previews 48 (47 unchanged + 1 allowed truth repair), CH01-CH05 average 49.2/50, safe/balanced/risky routes reach CH05 RESULT.
- Typecheck PASS: parts 4/4, source 164.
- Production: 22 files, 6,899,669 bytes, media binaries 0, index SHA-256 \`47a7785a63a7fca7c4833c3735cc828a18ea01a64595d76a92fa813b921f3403\`, under 60 MiB.
- Immutable local Cloudflare handoff: 125 files, 44,537,035 bytes, prefix \`p1/f284197203d5ebdd\`, closure SHA-256 \`f284197203d5ebdd7578e154f36c83a2aa5ef8ebad42ec26a74ed7894efa4e01\`; external mutations 0.
- Visual payload PASS: 85 player-visible images, JPEG 7, WebP 46, portraits 20, busts 10; TTS/BGM/SFX codec checks PASS.
- P2-P4 invariance PASS: 15 files, 1,402,915 bytes, SHA-256 \`471f8fc2040cb14633bbab7272142c369b48cd5ec1c6cd845e9097a4e0a6b45d\`.
- Web local status SHA-256 \`8da78784fa7add03168c4eb984b3b36057f5d1266229c0039dd26fdb014ddd46\`; external handoff SHA-256 \`7e2ac58882109a7b74cde24cbd64bf5abdfcbf47e6452e4428c5c4c682de83bd\`.
- AGY Pro and Claude Opus were invoked read-only but both headless runs reached the fixed outer timeout without a result. No model finding or usage figure is claimed; local independent audits supplied the lifecycle/profile/SDD findings.
- No commit, push, delete, deploy, Cloudflare external mutation, Toss mutation or P2-P4 content mutation.`);
  }
  if (label === "tts-spec/handoff.md") {
    return appendOnce(next, "## 2026-08-14 APR-007 terminal handoff", `## 2026-08-14 APR-007 terminal handoff

- State: \`terminal-verified\` for local TTS promotion and Web local integration.
- Approved runtime: \`medium.v003\`, 100,652 bytes, SHA-256 \`40a747ba4c3dd7d57e0f6d62b63258c1344bcf12cd2b114e33dc16cfba0ece81\`.
- Prologue playback now follows the approval manifest and synchronizes pause/resume, tab visibility, skip, briefing entry and unmount with the audio lifecycle.
- Latest browser, content, typecheck, production, visual payload, immutable manifest, Web local closeout and P2-P4 invariance gates passed.
- Local Cloudflare handoff only: 125 files / 44,537,035 bytes / closure \`f284197203d5ebdd7578e154f36c83a2aa5ef8ebad42ec26a74ed7894efa4e01\`.
- Next external gates: separately approved R2 upload/custom-domain/CORS/cache work, public Web deploy and public real-device verification. Toss starts only after Web stabilizes.
- Still prohibited: commit, push, delete/cleanup, deploy, Cloudflare external mutation, Toss mutation, P2-P4 mutation, secrets/auth.`);
  }
  if (label === "control-specs/_active.md") {
    next = replaceOnceOrApplied(next, "## Proposed Parallel Child Spec — DonggrolGameBook P1 emotive local TTS", "## Completed Parallel Child Spec — DonggrolGameBook P1 emotive local TTS", "active-heading");
    next = replaceOnceOrApplied(next, "- Status: `minimal-pipeline-attempt-3-applying`", "- Status: `complete-local-release-incomplete`", "active-status");
    next = replaceOnceOrApplied(
      next,
      "## Completed Parallel Child Spec — DonggrolGameBook P1 emotive local TTS\n\n- Spec ID: `20260814-donggrolgamebook-p1-emotive-local-tts-v1`\n- Status: `complete-local-release-incomplete`\n- Phase: `applying`",
      "## Completed Parallel Child Spec — DonggrolGameBook P1 emotive local TTS\n\n- Spec ID: `20260814-donggrolgamebook-p1-emotive-local-tts-v1`\n- Status: `complete-local-release-incomplete`\n- Phase: `terminal-verified-local`",
      "active-phase",
    );
    return next;
  }
  if (label === "parent-spec/metadata.md") {
    next = replaceOnceOrApplied(next, "- Status: `local-web-preview-ready-awaiting-visual-acceptance`", "- Status: `local-web-technical-candidate-human-review-pending`", "parent-status");
    next = replaceOnceOrApplied(next, "- Phase: `postchange-verified-local-preview`", "- Phase: `terminal-verified-technical`", "parent-phase");
    return next;
  }
  if (label === "parent-spec/tasks.md") {
    const before = "- [ ] T-013 Emotional Korean TTS candidate is delegated to the separate `P1 감정형 로컬 TTS 엔진 구축` task. The existing Chatterbox `FIRST_SCREEN_CH01.mp3` was auditioned and rejected for the prologue because emotional delivery was insufficient; runtime prologue binding remains disabled. Human listening approval is required before promotion.";
    const after = "- [x] T-013 Emotional Korean TTS successor completed under APR-007: user-approved CosyVoice `medium.v003` is exact-promoted through the approval manifest, bound to the prologue, lifecycle/browser verified and locally closed; public CDN/deploy remains separate.";
    return replaceOnceOrApplied(next, before, after, "parent-task-t013");
  }
  if (label === "parent-spec/evidence.md") {
    return appendOnce(next, "## Successor TTS APR-007 closure", `## Successor TTS APR-007 closure

- Child spec \`20260814-donggrolgamebook-p1-emotive-local-tts-v1\` is terminal-verified locally.
- Approved exact cue: 100,652 bytes / SHA-256 \`40a747ba4c3dd7d57e0f6d62b63258c1344bcf12cd2b114e33dc16cfba0ece81\`.
- Current browser report proves real playback lifecycle; production is 22 files / 6,899,669 bytes / media 0.
- Human first-three-minute review T-011 remains a user acceptance item; it does not invalidate the technical candidate.`);
  }
  if (label === "parent-spec/handoff.md") {
    return appendOnce(next, "## Successor update — emotive TTS locally complete", `## Successor update — emotive TTS locally complete

- The earlier “TTS not bound” boundary is superseded by APR-007.
- CosyVoice \`medium.v003\` is user-approved, exact-promoted and lifecycle/browser verified.
- Current status is a local Web technical candidate; T-011 human first-three-minute acceptance and all public hosting/deploy gates remain pending.
- Cloudflare, public deploy, Toss, Git and deletion were not performed.`);
  }
  throw new Error(`unknown_target:${label}`);
}

const rows = [];
for (const [label, absolute] of TARGETS) {
  const before = await readFile(absolute);
  const after = Buffer.from(transform(label, before.toString("utf8")), "utf8");
  rows.push({ label, absolute, before, after, beforeSha256: sha256(before), afterSha256: sha256(after), changed: !before.equals(after) });
}
const report = {
  schema: "donggrol.p1_emotive_tts_terminalization.v1",
  mode: APPLY ? "apply" : "plan",
  pass: true,
  state: APPLY ? "terminal-verified" : "planned",
  targetCount: rows.length,
  changedCount: rows.filter((row) => row.changed).length,
  backupDir: null,
  files: rows.map((row) => ({ label: row.label, path: row.absolute, beforeBytes: row.before.length, beforeSha256: row.beforeSha256, afterBytes: row.after.length, afterSha256: row.afterSha256, changed: row.changed })),
};

if (APPLY) {
  const backupDir = path.join(BACKUP_ROOT, attemptId());
  await mkdir(path.join(backupDir, "files"), { recursive: true });
  for (const row of rows) {
    const backup = path.join(backupDir, "files", ...row.label.split("/"));
    await mkdir(path.dirname(backup), { recursive: true });
    await copyFile(row.absolute, backup);
    if (sha256(await readFile(backup)) !== row.beforeSha256) throw new Error(`backup_hash_failed:${row.label}`);
  }
  const manifest = { schema: "donggrol.p1_emotive_tts_terminalization_backup.v1", createdAt: new Date().toISOString(), files: rows.map((row) => ({ label: row.label, path: row.absolute, bytes: row.before.length, sha256: row.beforeSha256 })) };
  await writeFile(path.join(backupDir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  for (const row of rows.filter((entry) => entry.changed)) {
    await writeFile(row.absolute, row.after);
    if (sha256(await readFile(row.absolute)) !== row.afterSha256) throw new Error(`postwrite_hash_failed:${row.label}`);
  }
  report.backupDir = backupDir;
  report.manifestSha256 = sha256(await readFile(path.join(backupDir, "manifest.json")));
}

console.log(JSON.stringify(report, null, 2));
