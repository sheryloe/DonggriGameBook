#!/usr/bin/env node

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
import { runVisualPayloadAudit } from "./audit-part1-visual-payload.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SPEC = String.raw`G:\Donggri_DevDrive\storage\codex-control\specs\20260814-donggrolgamebook-p1-narrative-systems-completion-v1`;
const T009_EVIDENCE = String.raw`G:\Donggri_DevDrive\storage\codex-control\reports\DonggrolGameBook\2026-08-14\t009-video-free-cinematic\terminal-evidence.json`;
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-14\p1-visual-payload-closeout`;
const APPLY = process.argv.includes("--apply");
const RECORD_TERMINAL = process.argv.includes("--record-terminal");
const CONFIRMED = process.argv.includes("--confirm-part1-visual-payload-closeout");
const SELF_TEST = process.argv.includes("--self-test");
const evidenceArg = process.argv.find((value) => value.startsWith("--evidence-file="));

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

function read(file) {
  return readFileSync(file, "utf8");
}

function runGit(args) {
  const result = spawnSync("git", args, { cwd: ROOT, encoding: "utf8", windowsHide: true });
  if (result.status !== 0) throw new Error(`git_failed:${args.join(" ")}:${result.stderr || result.stdout}`);
  return result.stdout.trim();
}

function appendSection(source, marker, block) {
  if (source.includes(marker)) return source;
  return `${source.trimEnd()}\n\n${block.trim()}\n`;
}

function replaceSection(source, heading, block) {
  const start = source.indexOf(heading);
  if (start < 0) throw new Error(`section_missing:${heading}`);
  const next = source.indexOf("\n## ", start + heading.length);
  const end = next < 0 ? source.length : next + 1;
  return `${source.slice(0, start)}${block.trim()}\n\n${source.slice(end).replace(/^\s+/u, "")}`.trimEnd() + "\n";
}

function replaceLine(source, pattern, replacement, label) {
  if (!pattern.test(source)) throw new Error(`line_missing:${label}`);
  return source.replace(pattern, replacement);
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
  const rows = paths.map((file) => {
    const bytes = readFileSync(file);
    return { path: file, bytes: bytes.byteLength, sha256: sha256(bytes) };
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

function buildPackageSource() {
  let source = read(resolve(ROOT, "package.json"));
  if (!source.includes('"qa:part1:visual-payload"')) {
    source = replaceLine(
      source,
      /^(\s*)"qa:part1:visual-style": "node scripts\/audit-part1-visual-style\.mjs",$/mu,
      '$&\n$1"qa:part1:visual-payload": "node scripts/audit-part1-visual-payload.mjs",',
      "package-visual-payload-audit",
    );
  }
  if (!source.includes('"ops:part1:visual-payload-closeout"')) {
    source = replaceLine(
      source,
      /^(\s*)"ops:part1:cloudflare-r2": "scripts\\\\ops-part1-cloudflare-r2\.bat",$/mu,
      '$&\n$1"ops:part1:visual-payload-closeout": "scripts\\\\ops-part1-visual-payload-closeout.bat",',
      "package-visual-payload-ops",
    );
  }
  return source;
}

function t009TerminalBlock(evidence) {
  return `## 2026-08-14 T-009A terminal verification

- Apply recovery: \`${evidence.backupDir}\`; manifest SHA-256 \`${evidence.manifestSha256}\`.
- Static cinematic gate: ${evidence.staticGate}; browser gate: ${evidence.browserGate}; full content guard: ${evidence.contentGuard}.
- TypeScript: ${evidence.typecheck}; production verification: ${evidence.productionVerification}.
- Browser captures: ${evidence.browserCaptureCount}; data fallback accepted: false.
- \`dist/part1\`: ${evidence.distFiles} files / ${evidence.distBytes} bytes / media binaries ${evidence.distMediaBinaryFiles}; ceiling ${evidence.distCeilingBytes}.
- Postflight \`public/generated\`: ${evidence.generatedCount} files / ${evidence.generatedBytes} bytes / \`${evidence.generatedSha256}\`, unchanged=${evidence.generatedUnchanged}.
- Git authority remains \`${evidence.head}\`; no commit, push, delete, deploy, Cloudflare, Toss, TTS, image generation, or video mutation occurred.`;
}

function t009HandoffBlock(evidence) {
  return `## T-009A terminal handoff

- The Web prologue now completes without video using four exact painterly CH01 WebP stills, honest media-error fallback, typewritten narration, pause/resume, hidden-tab suspension, replay, and accessible progress.
- PC, portrait-mobile, reduced-motion, and short-landscape evidence passed in real Chromium; the app HUD/audio mixer is suppressed during the cinematic.
- Future Flow slots remain closed with \`src: null\`; T-009B requires a separate exact video manifest and user-supplied approved file.
- Next safe action: T-010 visual/payload closeout, keeping Cloudflare, Toss, TTS, video, commit, push, delete, and deploy outside this completed stage.
- Rollback remains possible from \`${evidence.backupDir}\`.`;
}

function repairT009(writes) {
  const evidence = JSON.parse(read(T009_EVIDENCE));
  if (evidence.status !== "terminal-verified" || evidence.pass !== true || !evidence.backupDir || !evidence.manifestSha256) {
    throw new Error("t009_terminal_evidence_invalid");
  }
  const evidencePath = resolve(SPEC, "evidence.md");
  const handoffPath = resolve(SPEC, "handoff.md");
  writes.set(evidencePath, replaceSection(writes.get(evidencePath) ?? read(evidencePath), "## 2026-08-14 T-009A terminal verification", t009TerminalBlock(evidence)));
  writes.set(handoffPath, replaceSection(writes.get(handoffPath) ?? read(handoffPath), "## T-009A terminal handoff", t009HandoffBlock(evidence)));
}

function buildPreflightWrites(status, invariants, audit) {
  const writes = new Map([[resolve(ROOT, "package.json"), buildPackageSource()]]);
  for (const name of SPEC_TARGETS) writes.set(resolve(SPEC, name), read(resolve(SPEC, name)));
  repairT009(writes);

  const metadataPath = resolve(SPEC, "metadata.md");
  writes.set(metadataPath, replaceLine(
    writes.get(metadataPath),
    /^- Phase: .*$/mu,
    "- Phase: `applying` T-010 P1 visual/payload verification-only closeout; T-009B and T-011 remain pending",
    "metadata-phase",
  ));

  const requirementsPath = resolve(SPEC, "requirements.md");
  writes.set(requirementsPath, appendSection(writes.get(requirementsPath), "## R-010 P1 visual and payload closeout", `
## R-010 P1 visual and payload closeout

- T-010 is verification-only because the prior four-layer refactor already completed the painterly P1 art and media optimization.
- The current player-visible visual inventory remains exactly 85 files: backgrounds 10, posters/teasers 20, portraits 20, busts 10, and threats/scenes 25.
- The seven JPEG targets remain JPEG with maximum width 1280; the exact 46 mobile WebP targets remain WebP with maximum long edge 1280.
- The 10 bust cutouts remain 720x1080 alpha PNG and all 10 runtime mappings resolve.
- The immutable remote closure remains exact by local bytes and SHA-256; production output contains zero image/audio binaries and stays at or below 60 MiB.
- Any media-byte drift fails closed and requires a new separately approved correction. T-010 does not regenerate, re-encode, promote, upload, or delete media.
`));

  const designPath = resolve(SPEC, "design.md");
  writes.set(designPath, appendSection(writes.get(designPath), "## T-010 visual/payload closeout", `
## T-010 visual/payload closeout

- Reuse the immutable 125-object upload manifest as the exact payload authority and recompute every local file's bytes and SHA-256.
- Audit the prior media profiles rather than rerunning conversion: JPEG 7, WebP 46, TTS 1, BGM 9 including \`story1.mp3\`, and SFX 6.
- Recount the 85-player-visible art inventory and prove portrait/bust mapping from the current runtime consumer.
- Keep \`public/generated\` byte-identical before and after the SDD/tooling apply. Final production build uses only the non-deploying \`assets.invalid\` base and must contain zero media binaries.
- Correct the malformed T-009A \`undefined\` SDD projection from its already-verified terminal JSON under the same fresh-backup operation.
`));

  const repoMapPath = resolve(SPEC, "repo-map.md");
  writes.set(repoMapPath, appendSection(writes.get(repoMapPath), "## T-010 visual/payload closeout allowed writes", `
## T-010 visual/payload closeout allowed writes

- \`scripts/audit-part1-visual-payload.mjs\`
- \`scripts/ops-part1-visual-payload-closeout.mjs\` and \`.bat\`
- \`package.json\` for the exact \`qa:part1:visual-payload\` and \`ops:part1:visual-payload-closeout\` commands
- this SDD set and \`storage/codex-control/reports/DonggrolGameBook/2026-08-14/t010-visual-payload-closeout/*\`

Protected read-only: all image/audio/video/TTS bytes, P1 chapter/event/choice copy, 48 handwritten previews, P2-P4, Toss, Cloudflare, Git history, and deployment state.
`));

  const approvalsPath = resolve(SPEC, "approvals.md");
  writes.set(approvalsPath, appendSection(writes.get(approvalsPath), "### APR-P1-VISUAL-PAYLOAD-CLOSEOUT-004", `
### APR-P1-VISUAL-PAYLOAD-CLOSEOUT-004

- \`approval_id\`: \`APR-P1-VISUAL-PAYLOAD-CLOSEOUT-004\`
- \`approval_text_ref\`: user said \`작업 이어서 계속 하자\` after T-009A and before the declared T-010/T-011 sequence
- \`scope\`: local P1 Web T-010 verification, reproducible audit/ops tooling, SDD evidence correction, and non-deploy production proof
- \`operation_class\`: local tooling/docs mutation with plan default, double confirmation, and fresh independent E backup
- \`excluded\`: media generation/re-encoding/promotion, TTS, video, Toss, Cloudflare mutation, P2-P4 mutation, commit, push, delete, deploy
- \`expires_at\`: T-010 terminal verification or explicit user stop
`));

  const evidencePath = resolve(SPEC, "evidence.md");
  writes.set(evidencePath, appendSection(writes.get(evidencePath), "## 2026-08-14 T-010 visual/payload preflight", `
## 2026-08-14 T-010 visual/payload preflight

- State: \`preflight\`; authority \`main@${runGit(["rev-parse", "HEAD"])}\`.
- Dirty inventory: tracked ${status.tracked}, untracked ${status.untracked}, total ${status.total}, digest \`${status.sha256}\`.
- Frozen \`public/generated\`: ${invariants.generated.count} files / ${invariants.generated.bytes} bytes / \`${invariants.generated.sha256}\`.
- Current visual audit: ${audit.visuals.total} player-visible files; JPEG ${audit.visuals.jpeg_profile.files}/max ${audit.visuals.jpeg_profile.max_width}px; WebP ${audit.visuals.webp_profile.files}/max long edge ${audit.visuals.webp_profile.max_long_edge}px; portraits ${audit.visuals.portraits}; busts/mappings ${audit.visuals.busts}/${audit.visuals.bust_runtime_mappings}.
- Current payload audit: ${audit.manifest.files} files / ${audit.manifest.bytes} bytes / \`${audit.manifest.closure_sha256}\`; local closure recomputation matches; audio TTS/BGM/SFX ${audit.audio.counts.tts}/${audit.audio.counts.bgm}/${audit.audio.counts.sfx}.
- Product media mutations authorized: zero. The stage fails closed on any bytes/SHA, format, mapping, content, or P2-P4 drift.
`));

  const handoffPath = resolve(SPEC, "handoff.md");
  let handoff = replaceLine(
    writes.get(handoffPath),
    /^- Current phase: .*$/mu,
    "- Current phase: `applying` T-010 P1 visual/payload verification-only closeout; T-009B and T-011 remain pending.",
    "handoff-phase",
  );
  handoff = replaceLine(
    handoff,
    /^- Next safe action: .*$/mu,
    "- Next safe action: apply and terminal-verify the bounded T-010 audit/docs operation, then proceed to T-011 Web release evidence without Cloudflare/Toss/TTS/video mutation.",
    "handoff-next",
  );
  writes.set(handoffPath, handoff);
  return writes;
}

function validateTerminalEvidence(evidence) {
  if (evidence.schema !== "donggrol.p1_visual_payload_terminal_evidence.v1" || evidence.status !== "terminal-verified" || evidence.pass !== true) {
    throw new Error("terminal_evidence_contract");
  }
  for (const key of ["content_guard", "typecheck", "production", "browser", "p2_p4_invariance"]) {
    if (evidence[key]?.pass !== true) throw new Error(`terminal_gate_failed:${key}`);
  }
  if (evidence.production.media_binaries !== 0 || evidence.production.bytes > evidence.production.ceiling_bytes) throw new Error("terminal_production_contract");
  if (!evidence.apply_recovery?.backup_dir || !/^[a-f0-9]{64}$/u.test(evidence.apply_recovery.manifest_sha256 ?? "")) throw new Error("terminal_recovery_missing");
}

function buildTerminalWrites(evidence, audit, invariants) {
  validateTerminalEvidence(evidence);
  const writes = new Map();
  for (const name of SPEC_TARGETS) writes.set(resolve(SPEC, name), read(resolve(SPEC, name)));
  repairT009(writes);

  const metadataPath = resolve(SPEC, "metadata.md");
  writes.set(metadataPath, replaceLine(
    writes.get(metadataPath),
    /^- Phase: .*$/mu,
    "- Phase: `terminal-verified` T-010 P1 visual/payload closeout; T-009B Flow video intake and T-011 remain pending",
    "metadata-terminal",
  ));
  const tasksPath = resolve(SPEC, "tasks.md");
  const tasks = writes.get(tasksPath);
  const terminalTask = "- [x] T-010 Complete P1 visual asset and runtime-payload gates. `terminal-verified`";
  writes.set(tasksPath, tasks.includes(terminalTask)
    ? tasks
    : replaceLine(
      tasks,
      /^- \[ \] T-010 Complete P1 visual asset and runtime-payload gates\.$/mu,
      terminalTask,
      "tasks-t010",
    ));
  const evidencePath = resolve(SPEC, "evidence.md");
  writes.set(evidencePath, appendSection(writes.get(evidencePath), "## 2026-08-14 T-010 terminal verification", `
## 2026-08-14 T-010 terminal verification

- Apply recovery: \`${evidence.apply_recovery.backup_dir}\`; manifest SHA-256 \`${evidence.apply_recovery.manifest_sha256}\`.
- Visual/payload audit: PASS; 85 player-visible files (10 backgrounds, 20 posters/teasers, 20 portraits, 10 busts, 25 threats/scenes).
- Media profiles: JPEG 7/max width ${audit.visuals.jpeg_profile.max_width}; WebP 46/max long edge ${audit.visuals.webp_profile.max_long_edge}; TTS/BGM/SFX ${audit.audio.counts.tts}/${audit.audio.counts.bgm}/${audit.audio.counts.sfx}; all decode/profile checks passed.
- Immutable payload: ${audit.manifest.files} files / ${audit.manifest.bytes} bytes / SHA-256 \`${audit.manifest.closure_sha256}\`; all local source bytes and SHA-256 match.
- Content guard: PASS in ${evidence.content_guard.duration_seconds} seconds. TypeScript: PASS, parts ${evidence.typecheck.parts}/4, source ${evidence.typecheck.source_files}.
- Real Web browser: HTTP ${evidence.browser.http_status} at \`${evidence.browser.url}\`, data fallback=false.
- Production: \`dist/part1\` ${evidence.production.files} files / ${evidence.production.bytes} bytes / media binaries ${evidence.production.media_binaries}; ceiling ${evidence.production.ceiling_bytes}.
- P2-P4 invariance: ${evidence.p2_p4_invariance.files} files / ${evidence.p2_p4_invariance.bytes} bytes / \`${evidence.p2_p4_invariance.sha256}\`, mismatches 0.
- Postflight \`public/generated\`: ${invariants.generated.count} files / ${invariants.generated.bytes} bytes / \`${invariants.generated.sha256}\`; product media mutations 0.
- No commit, push, delete, deploy, Cloudflare, Toss, TTS, image generation, re-encoding, or video mutation occurred.
`));
  const handoffPath = resolve(SPEC, "handoff.md");
  let handoff = replaceLine(
    writes.get(handoffPath),
    /^- Current phase: .*$/mu,
    "- Current phase: `terminal-verified` T-010 P1 visual/payload closeout; T-009B Flow video intake and T-011 remain pending.",
    "handoff-terminal-phase",
  );
  handoff = replaceLine(
    handoff,
    /^- Next safe action: .*$/mu,
    "- Next safe action: T-011 local Web terminal evidence and later Toss/Cloudflare handoff preparation; Flow video and emotive TTS remain separate intake gates.",
    "handoff-terminal-next",
  );
  handoff = appendSection(handoff, "## T-010 terminal handoff", `
## T-010 terminal handoff

- T-010 is terminal-verified without regenerating or re-encoding media: all prior painterly art and optimized payload contracts still hold in the current workspace.
- Player-visible art is 85/85; portraits 20/20 and bust mappings 10/10 resolve. The exact 125-object immutable manifest matches every local file by bytes and SHA-256.
- Production remains remote-media-only and below 60 MiB with zero image/audio binaries.
- Recovery remains possible from \`${evidence.apply_recovery.backup_dir}\` and the terminal-record backup created by this operation.
- Next: T-011 local Web evidence. Cloudflare upload/domain/cache, Toss, emotive TTS promotion, Flow video, commit, push, delete, and deploy remain outside this stage.
`);
  writes.set(handoffPath, handoff);
  return writes;
}

function targetLabel(file) {
  if (file.startsWith(`${ROOT}\\`) || file.startsWith(`${ROOT}/`)) return `repo/${relative(ROOT, file).replaceAll("\\", "/")}`;
  if (file.startsWith(`${SPEC}\\`) || file.startsWith(`${SPEC}/`)) return `control-spec/${relative(SPEC, file).replaceAll("\\", "/")}`;
  throw new Error(`target_outside_boundary:${file}`);
}

async function main() {
  if (SELF_TEST) {
    if (APPLY || RECORD_TERMINAL || CONFIRMED) throw new Error("self_test_must_be_read_only");
    if (!BACKUP_ROOT.startsWith(String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-14`)) throw new Error("backup_boundary");
    const audit = await runVisualPayloadAudit();
    if (!audit.pass) throw new Error("visual_payload_audit_failed");
    console.log(JSON.stringify({ schema: "donggrol.p1_visual_payload_closeout_self_test.v1", pass: true, audit_pass: true, spec_targets: SPEC_TARGETS.length }, null, 2));
    return;
  }
  if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-visual-payload-closeout");
  if (CONFIRMED && !APPLY) throw new Error("confirmation_requires_apply");

  const audit = await runVisualPayloadAudit();
  if (!audit.pass) throw new Error(`visual_payload_audit_failed:${audit.failures.join(",")}`);
  const rows = normalizedStatus();
  const status = {
    tracked: rows.filter((row) => !row.startsWith("??")).length,
    untracked: rows.filter((row) => row.startsWith("??")).length,
    total: rows.length,
    sha256: sha256(rows.join("\n")),
  };
  const invariantsBefore = protectedInvariants();
  let writes;
  if (RECORD_TERMINAL) {
    if (!evidenceArg) throw new Error("missing_evidence_file");
    const terminalEvidencePath = resolve(ROOT, evidenceArg.slice("--evidence-file=".length));
    writes = buildTerminalWrites(JSON.parse(read(terminalEvidencePath)), audit, invariantsBefore);
  } else {
    writes = buildPreflightWrites(status, invariantsBefore, audit);
  }

  const files = [...writes].map(([file, nextContent]) => {
    const existedBefore = existsSync(file);
    const before = existedBefore ? readFileSync(file) : null;
    const next = Buffer.from(nextContent, "utf8");
    return {
      file,
      label: targetLabel(file),
      existedBefore,
      beforeBytes: before?.byteLength ?? 0,
      beforeSha256: before ? sha256(before) : null,
      nextBytes: next.byteLength,
      nextSha256: sha256(next),
      changed: !before || !before.equals(next),
      nextContent,
    };
  });
  const manifest = {
    schema: "donggrol.p1_visual_payload_closeout_backup.v1",
    state: APPLY ? "verified-independent-backup" : "planned",
    stage: RECORD_TERMINAL ? "terminal-record" : "preflight",
    generated_at: new Date().toISOString(),
    repo: ROOT,
    head: runGit(["rev-parse", "HEAD"]),
    branch: runGit(["branch", "--show-current"]),
    dirty: status,
    target_count: files.length,
    changed_count: files.filter((file) => file.changed).length,
    existing_target_bytes: files.reduce((sum, file) => sum + file.beforeBytes, 0),
    files: files.map(({ file: _file, nextContent: _nextContent, ...entry }) => entry),
    visual_payload_audit: audit,
    protected_invariants_before: invariantsBefore,
  };

  let backupDir = null;
  let manifestPath = null;
  if (APPLY) {
    backupDir = join(BACKUP_ROOT, attemptId());
    mkdirSync(backupDir, { recursive: true });
    for (const file of files) {
      if (!file.existedBefore) continue;
      const backup = resolve(backupDir, "files", ...file.label.split("/"));
      mkdirSync(dirname(backup), { recursive: true });
      copyFileSync(file.file, backup);
      const backupBytes = readFileSync(backup);
      if (backupBytes.byteLength !== file.beforeBytes || sha256(backupBytes) !== file.beforeSha256) throw new Error(`backup_verification_failed:${file.label}`);
    }
    manifest.backup_dir = backupDir;
    manifestPath = resolve(backupDir, "manifest.json");
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    if (statSync(manifestPath).size <= 0) throw new Error("empty_manifest");
    try {
      for (const file of files.filter((entry) => entry.changed)) {
        mkdirSync(dirname(file.file), { recursive: true });
        writeFileSync(file.file, file.nextContent, "utf8");
        if (sha256(readFileSync(file.file)) !== file.nextSha256) throw new Error(`write_readback_failed:${file.label}`);
      }
      const invariantsAfter = protectedInvariants();
      for (const key of Object.keys(invariantsBefore)) {
        if (JSON.stringify(invariantsAfter[key]) !== JSON.stringify(invariantsBefore[key])) throw new Error(`protected_invariant_drift:${key}`);
      }
      const postAudit = await runVisualPayloadAudit();
      if (!postAudit.pass) throw new Error(`post_audit_failed:${postAudit.failures.join(",")}`);
      manifest.protected_invariants_after = invariantsAfter;
      manifest.post_audit = postAudit;
      manifest.writes_performed = files.filter((file) => file.changed).map((file) => file.label);
      manifest.state = "committed-preverification";
      writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    } catch (error) {
      writeFileSync(resolve(backupDir, "failure.json"), `${JSON.stringify({ state: "failed-closed committed", error: error?.message ?? String(error) }, null, 2)}\n`, "utf8");
      throw error;
    }
  }

  console.log(JSON.stringify({
    ...manifest,
    pass: true,
    mode: RECORD_TERMINAL ? (APPLY ? "record-terminal" : "terminal-plan") : APPLY ? "apply" : "plan",
    backup_dir: backupDir,
    manifest_path: manifestPath,
    manifest_sha256: manifestPath ? sha256(readFileSync(manifestPath)) : null,
  }, null, 2));
}

main().catch((error) => {
  console.error(JSON.stringify({ schema: "donggrol.p1_visual_payload_closeout_error.v1", pass: false, error: error?.message ?? String(error) }, null, 2));
  process.exitCode = 1;
});
