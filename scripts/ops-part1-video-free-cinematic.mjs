#!/usr/bin/env node
/**
 * P1 Web T-009A video-free cinematic operation.
 *
 * Plan:     node scripts/ops-part1-video-free-cinematic.mjs
 * Apply:    node scripts/ops-part1-video-free-cinematic.mjs --apply --confirm-part1-video-free-cinematic
 * Finalize: node scripts/ops-part1-video-free-cinematic.mjs --record-terminal --evidence-file=<json> --apply --confirm-part1-video-free-cinematic
 */

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SPEC = String.raw`G:\Donggri_DevDrive\storage\codex-control\specs\20260814-donggrolgamebook-p1-narrative-systems-completion-v1`;
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-14\p1-video-free-cinematic`;
const TEMPLATE_ROOT = resolve(ROOT, "scripts/templates/part1-video-free-cinematic");
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-video-free-cinematic");
const RECORD_TERMINAL = process.argv.includes("--record-terminal");
const SELF_TEST = process.argv.includes("--self-test");
const evidenceArg = process.argv.find((value) => value.startsWith("--evidence-file="));

const REPO_TARGETS = [
  "apps/part1/src/App.tsx",
  "apps/part1/src/content/prologueSequence.ts",
  "apps/part1/src/screens/PrologueScreen.tsx",
  "apps/part1/src/index.css",
  "scripts/audit-part1-cinematic-prologue.mjs",
  "scripts/qa-part1-cinematic-prologue-browser.mjs",
  "scripts/ops-part1-video-free-cinematic.bat",
  "scripts/ops-part1-production-verification.mjs",
  "package.json",
];
const SPEC_TARGETS = [
  "metadata.md",
  "requirements.md",
  "design.md",
  "tasks.md",
  "repo-map.md",
  "approvals.md",
  "evidence.md",
  "handoff.md",
];

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function attemptId() {
  return `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
}

function read(path) {
  return readFileSync(path, "utf8");
}

function template(name) {
  return read(resolve(TEMPLATE_ROOT, name));
}

function runGit(args) {
  const result = spawnSync("git", args, { cwd: ROOT, encoding: "utf8", windowsHide: true });
  if (result.status !== 0) throw new Error(`git_failed:${args.join(" ")}:${result.stderr || result.stdout}`);
  return result.stdout.trim();
}

function replaceRequired(source, before, after, label) {
  if (!source.includes(before)) throw new Error(`anchor_missing:${label}`);
  return source.replace(before, after);
}

function appendSection(source, marker, block) {
  if (source.includes(marker)) return source;
  return `${source.trimEnd()}\n\n${block.trim()}\n`;
}

function normalizedStatus() {
  return runGit(["status", "--porcelain=v1", "--untracked-files=all"])
    .split(/\r?\n/u)
    .filter(Boolean);
}

function fingerprintTree(rootPath) {
  const rows = [];
  const walk = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const absolute = join(directory, entry.name);
      if (entry.isDirectory()) walk(absolute);
      else if (entry.isFile()) {
        const bytes = readFileSync(absolute);
        rows.push({
          path: relative(rootPath, absolute).replaceAll("\\", "/"),
          bytes: bytes.byteLength,
          sha256: sha256(bytes),
        });
      }
    }
  };
  walk(rootPath);
  rows.sort((left, right) => left.path.localeCompare(right.path));
  return {
    count: rows.length,
    bytes: rows.reduce((total, row) => total + row.bytes, 0),
    sha256: sha256(rows.map((row) => `${row.path}|${row.bytes}|${row.sha256}`).join("\n")),
  };
}

function fingerprintFiles(paths) {
  const rows = paths.map((path) => {
    const bytes = readFileSync(path);
    return { path, bytes: bytes.byteLength, sha256: sha256(bytes) };
  });
  return {
    count: rows.length,
    bytes: rows.reduce((total, row) => total + row.bytes, 0),
    sha256: sha256(rows.map((row) => `${row.path}|${row.bytes}|${row.sha256}`).join("\n")),
  };
}

function protectedInvariants() {
  return {
    generated: fingerprintTree(resolve(ROOT, "public/generated")),
    p1Chapters: fingerprintFiles([1, 2, 3, 4, 5].map((chapter) =>
      resolve(ROOT, `private/content/data/chapters/ch${String(chapter).padStart(2, "0")}.json`),
    )),
    runtimePack: fingerprintFiles([resolve(ROOT, "public/runtime-content/game-content-pack.json")]),
    previewAuthority: fingerprintFiles([resolve(ROOT, "docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json")]),
  };
}

function buildAppSource() {
  let source = read(resolve(ROOT, "apps/part1/src/App.tsx"));
  if (!source.includes("const isCinematicPrologue")) {
    source = replaceRequired(
      source,
      "  const showResumeGate =\n    resumeGateOpen && shouldGateHydratedSession(currentScreenId, prologueSeen);",
      "  const showResumeGate =\n    resumeGateOpen && shouldGateHydratedSession(currentScreenId, prologueSeen);\n  const isCinematicPrologue = !showResumeGate && currentScreenId === \"PROLOGUE\";",
      "app-cinematic-state",
    );
    source = replaceRequired(source, "      {!showResumeGate ? <HUD /> : null}", "      {!showResumeGate && !isCinematicPrologue ? <HUD /> : null}", "app-hud");
    source = replaceRequired(source, "      {!showResumeGate ? (\n        <div className=\"audio-mixer-shell\"", "      {!showResumeGate && !isCinematicPrologue ? (\n        <div className=\"audio-mixer-shell\"", "app-mixer");
    source = replaceRequired(source, "      {!showResumeGate && audioWarning ? (", "      {!showResumeGate && !isCinematicPrologue && audioWarning ? (", "app-audio-warning");
    source = replaceRequired(source, "          {!showResumeGate ? <Part1AtmosphereReadout /> : null}", "          {!showResumeGate && !isCinematicPrologue ? <Part1AtmosphereReadout /> : null}", "app-atmosphere-readout");
  }
  return source;
}

function buildCssSource() {
  const source = read(resolve(ROOT, "apps/part1/src/index.css"));
  const markers = ["/* P1_CINEMATIC_PROLOGUE_V1 */", "/* P1_VIDEO_FREE_CINEMATIC_V2 */"];
  const indexes = markers.map((marker) => source.indexOf(marker)).filter((index) => index >= 0);
  if (indexes.length === 0) throw new Error("anchor_missing:cinematic-css-marker");
  return `${source.slice(0, Math.min(...indexes)).trimEnd()}\n\n${template("cinematic-prologue-v2.css").trim()}\n`;
}

function buildPackageSource() {
  let source = read(resolve(ROOT, "package.json"));
  const nextStatic = '    "qa:part1:cinematic-prologue": "node scripts/audit-part1-cinematic-prologue.mjs && node scripts/audit-part1-cinematic-prologue.mjs --self-test-forbidden && node scripts/audit-part1-cinematic-prologue.mjs --self-test-missing-skip && node scripts/audit-part1-cinematic-prologue.mjs --self-test-missing-playback && node scripts/audit-part1-cinematic-prologue.mjs --self-test-injected-video",';
  source = source.replace(/^    "qa:part1:cinematic-prologue": .*,$/mu, nextStatic);
  if (!source.includes('"qa:part1:cinematic-prologue:browser"')) {
    source = replaceRequired(
      source,
      `${nextStatic}\n`,
      `${nextStatic}\n    "qa:part1:cinematic-prologue:browser": "node scripts/qa-part1-cinematic-prologue-browser.mjs",\n`,
      "package-browser-command",
    );
  }
  if (!source.includes('"ops:part1:video-free-cinematic"')) {
    source = replaceRequired(
      source,
      '    "ops:part1:cinematic-prologue": "scripts\\\\ops-part1-cinematic-prologue.bat",\n',
      '    "ops:part1:cinematic-prologue": "scripts\\\\ops-part1-cinematic-prologue.bat",\n    "ops:part1:video-free-cinematic": "scripts\\\\ops-part1-video-free-cinematic.bat",\n',
      "package-ops-command",
    );
  }
  JSON.parse(source);
  return source;
}

function buildProductionVerificationSource() {
  const path = resolve(ROOT, "scripts/ops-part1-production-verification.mjs");
  let source = read(path);
  if (!source.includes("mp4|webm|mov|mkv")) {
    source = replaceRequired(
      source,
      "/\\.(?:png|jpe?g|webp|gif|svg|mp3|wav|ogg|m4a|aac|flac)$/iu",
      "/\\.(?:png|jpe?g|webp|gif|svg|mp3|wav|ogg|m4a|aac|flac|mp4|webm|mov|mkv)$/iu",
      "production-media-regex",
    );
  }
  return source;
}

function buildImplementationSpecWrites(status, invariants) {
  const writes = new Map();
  const metadataPath = resolve(SPEC, "metadata.md");
  const metadata = read(metadataPath).replace(
    /^- Phase: .*$/mu,
    "- Phase: `applying` T-009A video-free Web cinematic; T-009B Flow video intake, T-010, and T-011 remain pending",
  );
  writes.set(metadataPath, metadata);

  const requirementPath = resolve(SPEC, "requirements.md");
  writes.set(requirementPath, appendSection(read(requirementPath), "## R-009 Video-free cinematic acceptance", `
## R-009 Video-free cinematic acceptance

- T-009A must complete on Web without a video file, GIF, new image, or TTS promotion.
- Four approved painterly CH01 WebP stills are resolved through the shared runtime asset URL resolver by exact path.
- Playback exposes skip, pause/resume, replay, progress, keyboard operation, visibility pause, and reduced-motion behavior.
- Desktop, portrait-mobile, and short-landscape layouts are distinct and browser-verified; data fallback is not accepted.
- Missing stills degrade to an honest signal-loss surface while all narrative copy remains readable.
- Future Flow video slots remain present but closed with null sources until a separately approved T-009B intake.
`));

  const designPath = resolve(SPEC, "design.md");
  writes.set(designPath, appendSection(read(designPath), "## T-009A motion thesis", `
## T-009A motion thesis

- Focal moment: four recovered broadcast records move from ruined Seoul to a final human-versus-record cost, using distinct painterly stills and a restrained archive scan motif.
- Continuity: one preserved 28-second clock drives typewritten body copy, still motion, progress, pause/resume, and visibility suspension without timer catch-up.
- Feedback: the first activation primes existing BGM/ambient audio; screen press completes the current sentence before advancing; mission replay restarts immediately.
- Budget: no new dependency or media binary, one active transform animation, bounded filters, no video/GIF, and full reduced-motion fallback.
- PC keeps the authored left narrative/right record rail composition. Mobile becomes a lower transcript surface over the same still; short landscape allows mission-content scrolling.
`));

  const tasksPath = resolve(SPEC, "tasks.md");
  let tasks = read(tasksPath);
  if (!tasks.includes("T-009A")) {
    tasks = replaceRequired(
      tasks,
      "- [ ] T-009 Integrate the accepted cinematic prologue and any user-supplied Flow videos without revealing the hidden main villain.",
      "- [ ] T-009 Complete the P1 Web cinematic prologue without revealing the hidden main villain.\n  - [ ] T-009A Ship a video-independent painterly-still cinematic with Web desktop/mobile controls and real-browser evidence. `applying`\n  - [ ] T-009B Integrate only later user-approved Flow video files through closed fallback slots.",
      "tasks-t009-split",
    );
  } else {
    tasks = tasks.replace(/  - \[[ x]\] T-009A .*$/mu, "  - [ ] T-009A Ship a video-independent painterly-still cinematic with Web desktop/mobile controls and real-browser evidence. `applying`");
  }
  writes.set(tasksPath, tasks);

  const repoMapPath = resolve(SPEC, "repo-map.md");
  writes.set(repoMapPath, appendSection(read(repoMapPath), "## T-009A video-free cinematic allowed writes", `
## T-009A video-free cinematic allowed writes

- \`apps/part1/src/App.tsx\`
- \`apps/part1/src/content/prologueSequence.ts\`
- \`apps/part1/src/screens/PrologueScreen.tsx\`
- \`apps/part1/src/index.css\`
- \`scripts/audit-part1-cinematic-prologue.mjs\`
- \`scripts/qa-part1-cinematic-prologue-browser.mjs\`
- \`scripts/ops-part1-video-free-cinematic.mjs\` and \`.bat\`
- \`scripts/ops-part1-production-verification.mjs\` media-extension closure only
- \`scripts/templates/part1-video-free-cinematic/*\`
- \`package.json\`
- this SDD set and T-009A report evidence

Protected: all P1 chapter/event/choice copy, handwritten previews, \`public/generated\` media bytes, P2-P4, Toss, Cloudflare, TTS, video sources, and Git/deploy state.
`));

  const approvalsPath = resolve(SPEC, "approvals.md");
  writes.set(approvalsPath, appendSection(read(approvalsPath), "### APR-P1-VIDEO-FREE-CINEMATIC-003", `
### APR-P1-VIDEO-FREE-CINEMATIC-003

- \`approval_id\`: \`APR-P1-VIDEO-FREE-CINEMATIC-003\`
- \`approval_text_ref\`: user said \`진행해\` after accepting the plan to complete T-009/T-010/T-011 without video first and insert Flow video later
- \`scope\`: local P1 Web T-009A only, exact allowlist in \`repo-map.md\`
- \`operation_class\`: local source/docs mutation with plan default, double confirmation, and fresh independent E backup
- \`excluded\`: T-009B video, image generation, TTS promotion/regeneration, Toss, Cloudflare, P2-P4 mutation, commit, push, delete, deploy
`));

  const evidencePath = resolve(SPEC, "evidence.md");
  let evidence = appendSection(read(evidencePath), "## 2026-08-14 T-009A preflight", `
## 2026-08-14 T-009A preflight

- State before product apply: \`preflight\`, main@${runGit(["rev-parse", "HEAD"])}.
- Dirty inventory at ops plan: tracked ${status.tracked}, untracked ${status.untracked}, total ${status.total}, digest \`${status.sha256}\`.
- Frozen \`public/generated\`: ${invariants.generated.count} files / ${invariants.generated.bytes} bytes / \`${invariants.generated.sha256}\`.
- Frozen P1 CH01-CH05 source projection: \`${invariants.p1Chapters.sha256}\`; runtime pack: \`${invariants.runtimePack.sha256}\`; preview authority: \`${invariants.previewAuthority.sha256}\`.
- Scope: exact-path reuse of four existing painterly WebP stills; new image/audio/video bytes 0; TTS consumer remains unpromoted.
`);
  evidence = appendSection(evidence, "## 2026-08-14 T-009A attempt 1", `
## 2026-08-14 T-009A attempt 1

- State: \`failed-closed committed\`; product and SDD writes completed with protected hashes unchanged, then the first negative cinematic self-test failed.
- Recovery authority: \`E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-14\\p1-video-free-cinematic\\20260814T040937414Z-61bfa5d6\`; manifest SHA-256 \`4dc5c63ba5b332b04b66088f113d1267cec68c993ede6aec69b5c8e31b8ad3ce\`.
- Deterministic cause: the forbidden-screen-copy audit truncated the combined source at the sequence's exported forbidden-term authority before reaching the screen source. The positive four-still/runtime contract passed.
- Retry policy: no automatic retry. The audit boundary correction is a separate plan/apply with a fresh independent E backup.
`);
  evidence = appendSection(evidence, "## 2026-08-14 T-009A browser round 1", `
## 2026-08-14 T-009A browser round 1

- State: \`failed-closed committed\` after the bounded audit correction; static gate and 4/4 typecheck passed, but the first real Chromium evidence report failed.
- Audit-correction recovery: \`E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-14\\p1-video-free-cinematic\\20260814T041026752Z-1b93df87\`; manifest SHA-256 \`92b58470f88fb65d4dce012c36999713f9c741bad32786dbbd089a113c9b78a7\`.
- Preserved browser report: \`G:\\Donggri_DevDrive\\storage\\codex-control\\reports\\DonggrolGameBook\\2026-08-14\\t009-video-free-cinematic\\browser\\report.json\`.
- Findings: React emitted an unsupported \`fetchPriority\` DOM warning; the audit did not retain the URL for a transient generic 404 console line; an external font abort during context close was over-counted; desktop ready copy left the final Korean syllable on a third line; mobile playback compressed the archive mark.
- Correction boundary: remove the unsupported prop, capture HTTP status with URL, await font readiness, settle authored entrance motion before screenshots, and repair only responsive typography/header composition. No content or media mutation.
`);
  evidence = appendSection(evidence, "## 2026-08-14 T-009A Impeccable detector", `
## 2026-08-14 T-009A Impeccable detector

- The one required post-UI mechanical detector run found one warning inside the new cinematic block: the four-segment progress indicator transitioned \`width\`.
- Bounded repair: render each segment at full width and animate only \`transform: scaleX()\` from the existing progress value.
- Other detector warnings were pre-existing selectors outside T-009A and were not mutated.
`);
  writes.set(evidencePath, evidence);

  const handoffPath = resolve(SPEC, "handoff.md");
  let handoff = read(handoffPath).replace(
    /^- Current phase: .*$/mu,
    "- Current phase: `applying` T-009A video-free Web cinematic; T-009B, T-010, and T-011 remain pending.",
  );
  handoff = appendSection(handoff, "## T-009A implementation handoff", `
## T-009A implementation handoff

- Active: implement and browser-verify four exact painterly stills, typewritten record copy, pause/resume, hidden-tab suspension, replay, no-video fallback, and distinct PC/mobile/short-landscape composition.
- Boundary: no Flow video, TTS promotion, media generation, Toss, Cloudflare, P2-P4 mutation, commit, push, delete, or deploy.
`);
  writes.set(handoffPath, handoff);
  return writes;
}

function buildTerminalSpecWrites(evidence) {
  if (!evidence || evidence.pass !== true) throw new Error("terminal_evidence_not_passed");
  const writes = new Map();
  const metadataPath = resolve(SPEC, "metadata.md");
  writes.set(metadataPath, read(metadataPath).replace(
    /^- Phase: .*$/mu,
    "- Phase: `terminal-verified` T-009A video-free Web cinematic; T-009B Flow video intake, T-010, and T-011 remain pending",
  ));

  const tasksPath = resolve(SPEC, "tasks.md");
  writes.set(tasksPath, read(tasksPath).replace(
    /  - \[[ x]\] T-009A .*$/mu,
    "  - [x] T-009A Ship a video-independent painterly-still cinematic with Web desktop/mobile controls and real-browser evidence. `terminal-verified`",
  ));

  const evidencePath = resolve(SPEC, "evidence.md");
  writes.set(evidencePath, appendSection(read(evidencePath), "## 2026-08-14 T-009A terminal verification", `
## 2026-08-14 T-009A terminal verification

- Apply recovery: \`${evidence.backupDir}\`; manifest SHA-256 \`${evidence.manifestSha256}\`.
- Static cinematic gate: ${evidence.staticGate}; browser gate: ${evidence.browserGate}; full content guard: ${evidence.contentGuard}.
- TypeScript: ${evidence.typecheck}; production verification: ${evidence.productionVerification}.
- Browser captures: ${evidence.browserCaptureCount}; data fallback accepted: false.
- \`dist/part1\`: ${evidence.distFiles} files / ${evidence.distBytes} bytes / media binaries ${evidence.distMediaBinaryFiles}; ceiling ${evidence.distCeilingBytes}.
- Postflight \`public/generated\`: ${evidence.generatedCount} files / ${evidence.generatedBytes} bytes / \`${evidence.generatedSha256}\`, unchanged=${evidence.generatedUnchanged}.
- Git authority remains \`${evidence.head}\`; no commit, push, delete, deploy, Cloudflare, Toss, TTS, image generation, or video mutation occurred.
`));

  const handoffPath = resolve(SPEC, "handoff.md");
  let handoff = read(handoffPath).replace(
    /^- Current phase: .*$/mu,
    "- Current phase: `terminal-verified` T-009A video-free Web cinematic; T-009B, T-010, and T-011 remain pending.",
  );
  handoff = appendSection(handoff, "## T-009A terminal handoff", `
## T-009A terminal handoff

- The Web prologue now completes without video using four exact painterly CH01 WebP stills, honest media-error fallback, typewritten narration, pause/resume, hidden-tab suspension, replay, and accessible progress.
- PC, portrait-mobile, reduced-motion, and short-landscape evidence passed in real Chromium; the app HUD/audio mixer is suppressed during the cinematic.
- Future Flow slots remain closed with \`src: null\`; T-009B requires a separate exact video manifest and user-supplied approved file.
- Next safe action: T-010 visual/payload closeout, keeping Cloudflare, Toss, TTS, video, commit, push, delete, and deploy outside this completed stage.
- Rollback remains possible from \`${evidence.backupDir}\`.
`);
  writes.set(handoffPath, handoff);
  return writes;
}

function buildWrites(status, invariants) {
  if (RECORD_TERMINAL) {
    if (!evidenceArg) throw new Error("missing_evidence_file");
    const evidencePath = resolve(ROOT, evidenceArg.slice("--evidence-file=".length));
    return buildTerminalSpecWrites(JSON.parse(read(evidencePath)));
  }

  const writes = new Map([
    [resolve(ROOT, "apps/part1/src/content/prologueSequence.ts"), template("prologueSequence.ts")],
    [resolve(ROOT, "apps/part1/src/screens/PrologueScreen.tsx"), template("PrologueScreen.tsx")],
    [resolve(ROOT, "apps/part1/src/index.css"), buildCssSource()],
    [resolve(ROOT, "apps/part1/src/App.tsx"), buildAppSource()],
    [resolve(ROOT, "scripts/audit-part1-cinematic-prologue.mjs"), template("audit-part1-cinematic-prologue.mjs")],
    [resolve(ROOT, "scripts/qa-part1-cinematic-prologue-browser.mjs"), template("qa-part1-cinematic-prologue-browser.mjs")],
    [resolve(ROOT, "scripts/ops-part1-video-free-cinematic.bat"), template("ops-part1-video-free-cinematic.bat").replace(/\r?\n/gu, "\r\n")],
    [resolve(ROOT, "scripts/ops-part1-production-verification.mjs"), buildProductionVerificationSource()],
    [resolve(ROOT, "package.json"), buildPackageSource()],
  ]);
  for (const [path, content] of buildImplementationSpecWrites(status, invariants)) writes.set(path, content);
  return writes;
}

function targetLabel(path) {
  if (path.startsWith(`${ROOT}\\`) || path.startsWith(`${ROOT}/`)) return `repo/${relative(ROOT, path).replaceAll("\\", "/")}`;
  if (path.startsWith(`${SPEC}\\`) || path.startsWith(`${SPEC}/`)) return `control-spec/${relative(SPEC, path).replaceAll("\\", "/")}`;
  throw new Error(`target_outside_boundary:${path}`);
}

if (SELF_TEST) {
  if (APPLY || CONFIRMED || RECORD_TERMINAL) throw new Error("self_test_must_be_read_only");
  if (!BACKUP_ROOT.startsWith(String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-14`)) throw new Error("backup_boundary_failed");
  for (const relativePath of REPO_TARGETS) targetLabel(resolve(ROOT, relativePath));
  for (const relativePath of SPEC_TARGETS) targetLabel(resolve(SPEC, relativePath));
  console.log(JSON.stringify({
    schema: "donggrol.p1_video_free_cinematic_self_test.v1",
    pass: true,
    mode: "self-test-read-only",
    repoTargetCount: REPO_TARGETS.length,
    specTargetCount: SPEC_TARGETS.length,
    backupRoot: BACKUP_ROOT,
  }, null, 2));
  process.exit(0);
}

if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-video-free-cinematic");
if (CONFIRMED && !APPLY) throw new Error("confirmation_requires_apply");

const statusRows = normalizedStatus();
const status = {
  tracked: statusRows.filter((row) => !row.startsWith("??")).length,
  untracked: statusRows.filter((row) => row.startsWith("??")).length,
  total: statusRows.length,
  sha256: sha256(statusRows.join("\n")),
};
const invariantsBefore = protectedInvariants();
const writes = buildWrites(status, invariantsBefore);
const files = [...writes].map(([path, nextContent]) => {
  const existedBefore = existsSync(path);
  const beforeBytes = existedBefore ? readFileSync(path) : null;
  const nextBytes = Buffer.from(nextContent, "utf8");
  return {
    path,
    label: targetLabel(path),
    existedBefore,
    beforeBytes: beforeBytes?.byteLength ?? 0,
    beforeSha256: beforeBytes ? sha256(beforeBytes) : null,
    nextBytes: nextBytes.byteLength,
    nextSha256: sha256(nextBytes),
    changed: !beforeBytes || !beforeBytes.equals(nextBytes),
    nextContent,
  };
});

const manifest = {
  schema: "donggrol.p1_video_free_cinematic_backup.v1",
  status: APPLY ? "verified-independent-backup" : "planned",
  stage: RECORD_TERMINAL ? "terminal-record" : "implementation",
  generatedAt: new Date().toISOString(),
  repo: ROOT,
  head: runGit(["rev-parse", "HEAD"]),
  branch: runGit(["branch", "--show-current"]),
  dirty: status,
  targetCount: files.length,
  changedCount: files.filter((file) => file.changed).length,
  existingTargetBytes: files.reduce((total, file) => total + file.beforeBytes, 0),
  files: files.map(({ nextContent: _nextContent, path: _path, ...file }) => file),
  protectedInvariantsBefore: invariantsBefore,
};

let backupDir = null;
let manifestPath = null;
let manifestSha256 = null;
if (APPLY) {
  backupDir = join(BACKUP_ROOT, attemptId());
  mkdirSync(backupDir, { recursive: true });
  for (const file of files) {
    if (!file.existedBefore) continue;
    const backup = resolve(backupDir, "files", ...file.label.split("/"));
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(file.path, backup);
    const backupBytes = readFileSync(backup);
    if (backupBytes.byteLength !== file.beforeBytes || sha256(backupBytes) !== file.beforeSha256) {
      throw new Error(`backup_verification_failed:${file.label}`);
    }
  }
  manifest.backupDir = backupDir;
  manifestPath = resolve(backupDir, "manifest.json");
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  if (statSync(manifestPath).size <= 0) throw new Error("empty_manifest");

  try {
    for (const file of files.filter((entry) => entry.changed)) {
      mkdirSync(dirname(file.path), { recursive: true });
      writeFileSync(file.path, file.nextContent, "utf8");
      if (sha256(readFileSync(file.path)) !== file.nextSha256) throw new Error(`write_readback_failed:${file.label}`);
    }
    const invariantsAfter = protectedInvariants();
    for (const key of Object.keys(invariantsBefore)) {
      if (JSON.stringify(invariantsAfter[key]) !== JSON.stringify(invariantsBefore[key])) throw new Error(`protected_invariant_drift:${key}`);
    }
    manifest.protectedInvariantsAfter = invariantsAfter;
    manifest.writesPerformed = files.filter((file) => file.changed).map((file) => file.label);
    manifest.status = "committed-preverification";
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  } catch (error) {
    const failurePath = resolve(backupDir, "failure.json");
    writeFileSync(failurePath, `${JSON.stringify({ status: "failed-closed committed", error: error?.message ?? String(error) }, null, 2)}\n`, "utf8");
    throw error;
  }
  manifestSha256 = sha256(readFileSync(manifestPath));
}

console.log(JSON.stringify({
  ...manifest,
  pass: true,
  mode: APPLY ? "apply" : "plan",
  backupDir,
  manifestPath,
  manifestSha256,
}, null, 2));
