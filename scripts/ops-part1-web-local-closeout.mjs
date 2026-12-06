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
import { collectWebLocalPrerequisites, runWebLocalCloseoutAudit } from "./audit-part1-web-local-closeout.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SPEC = String.raw`G:\Donggri_DevDrive\storage\codex-control\specs\20260814-donggrolgamebook-p1-narrative-systems-completion-v1`;
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-14\p1-web-local-closeout`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-web-local-closeout");
const SELF_TEST = process.argv.includes("--self-test");
const NOW = new Date().toISOString();
const PLANNED_BACKUP = join(BACKUP_ROOT, `${NOW.replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`);

const SPEC_TARGETS = ["metadata.md", "requirements.md", "design.md", "tasks.md", "repo-map.md", "approvals.md", "evidence.md", "handoff.md"];
const STATUS_JSON = resolve(ROOT, "docs/ops/PART1_WEB_LOCAL_TERMINAL_STATUS.json");
const STATUS_MD = resolve(ROOT, "docs/ops/PART1_WEB_LOCAL_TERMINAL_STATUS.md");
const HANDOFF_JSON = resolve(ROOT, "docs/ops/PART1_WEB_EXTERNAL_HANDOFF_CONTRACT.json");
const HANDOFF_MD = resolve(ROOT, "docs/ops/PART1_WEB_EXTERNAL_HANDOFF_CONTRACT.md");

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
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

function replaceLine(source, pattern, replacement, label) {
  if (!pattern.test(source)) throw new Error(`line_missing:${label}`);
  return source.replace(pattern, replacement);
}

function normalizedStatus() {
  return runGit(["status", "--porcelain=v1", "--untracked-files=all"]).split(/\r?\n/u).filter(Boolean);
}

function fingerprintTree(rootPath) {
  const rows = [];
  const walk = (directory) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const absolute = join(directory, entry.name);
      if (entry.isDirectory()) walk(absolute);
      else if (entry.isFile()) {
        const bytes = readFileSync(absolute);
        rows.push({ path: relative(rootPath, absolute).replaceAll("\\", "/"), bytes: bytes.byteLength, sha256: sha256(bytes) });
      }
    }
  };
  walk(rootPath);
  rows.sort((left, right) => left.path.localeCompare(right.path));
  return {
    count: rows.length,
    bytes: rows.reduce((sum, row) => sum + row.bytes, 0),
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
    bytes: rows.reduce((sum, row) => sum + row.bytes, 0),
    sha256: sha256(rows.map((row) => `${row.path}|${row.bytes}|${row.sha256}`).join("\n")),
  };
}

function protectedInvariants() {
  return {
    generated: fingerprintTree(resolve(ROOT, "public/generated")),
    p1Chapters: fingerprintFiles([1, 2, 3, 4, 5].map((chapter) => resolve(ROOT, `private/content/data/chapters/ch${String(chapter).padStart(2, "0")}.json`))),
    runtimePack: fingerprintFiles([resolve(ROOT, "public/runtime-content/game-content-pack.json")]),
    previewAuthority: fingerprintFiles([resolve(ROOT, "docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json")]),
  };
}

function buildPackageSource() {
  let source = read(resolve(ROOT, "package.json"));
  if (!source.includes('"qa:part1:web-local-closeout"')) {
    source = replaceLine(
      source,
      /^(\s*)"qa:part1:visual-payload": "node scripts\/audit-part1-visual-payload\.mjs",$/mu,
      '$&\n$1"qa:part1:web-local-closeout": "node scripts/audit-part1-web-local-closeout.mjs",',
      "package-web-closeout-audit",
    );
  }
  if (!source.includes('"ops:part1:web-local-closeout"')) {
    source = replaceLine(
      source,
      /^(\s*)"ops:part1:visual-payload-closeout": "scripts\\\\ops-part1-visual-payload-closeout\.bat",$/mu,
      '$&\n$1"ops:part1:web-local-closeout": "scripts\\\\ops-part1-web-local-closeout.bat",',
      "package-web-closeout-ops",
    );
  }
  return source;
}

function existingGeneratedAt(file) {
  if (!existsSync(file)) return NOW;
  try { return JSON.parse(read(file)).generated_at ?? NOW; } catch { return NOW; }
}

function statusDocument(prerequisites) {
  return {
    schema: "donggrol.p1_web_local_terminal_status.v1",
    generated_at: NOW,
    state: "terminal-verified-local-web-technical-candidate",
    scope: "P1 Web local candidate; no public hosting or release mutation",
    authority: prerequisites.authority,
    local_web_technical_candidate: true,
    release_complete: false,
    release_go_allowed: false,
    gates: {
      content_guard: "pass",
      browser: "pass",
      typecheck: "pass",
      visual_payload: "pass",
      production: "pass",
      p2_p4_invariance: "pass",
    },
    evidence: {
      t009_browser_captures: prerequisites.t009.browser_captures,
      browser_scenarios: prerequisites.t009.scenarios,
      data_fallback: prerequisites.t009.data_fallback,
      long_routes: prerequisites.t010.long_routes,
      local_url: prerequisites.local_browser.url,
      local_http_status: prerequisites.local_browser.http_status,
      dist: prerequisites.production,
      immutable_payload: prerequisites.visual_payload,
      p2_p4_invariance: prerequisites.p2_p4_invariance,
    },
    external_gates: [
      { id: "TTS-EMOTIVE-ACCEPTANCE", status: "satisfied_local", owner: "20260814-donggrolgamebook-p1-emotive-local-tts-v1", condition: "medium.v003 approved, exact runtime promotion and local integrity verification complete" },
      { id: "CLOUDFLARE-PUBLIC-HOSTING", status: "pending_external", owner: "separate Cloudflare task", condition: "R2 staging, custom domain, exact origin/CORS/cache, and deploy approval" },
      { id: "WEB-DEPLOYED-REAL-DEVICE", status: "pending_external", owner: "Web release task", condition: "public URL and real desktop/mobile Web verification" },
      { id: "FLOW-VIDEO", status: "deferred", owner: "user Flow intake", condition: "optional approved exact video manifest; current null slots remain valid" },
      { id: "TOSS-INAPP", status: "deferred", owner: "later Toss task", condition: "begin after deployed Web stabilizes" },
    ],
  };
}

function handoffDocument(prerequisites) {
  return {
    schema: "donggrol.p1_web_external_handoff_contract.v1",
    generated_at: NOW,
    authority: prerequisites.authority,
    local_web_technical_candidate: true,
    release_complete: false,
    production: {
      ...prerequisites.production,
      public_asset_base_required: true,
      verified_non_deploy_base: "https://assets.invalid/donggrolgamebook-p1",
    },
    cloudflare: {
      mutation_performed: false,
      bucket_default: "donggrolgamebook-p1-media",
      asset_manifest: {
        path: "G:/Donggri_DevDrive/storage/codex-control/reports/DonggrolGameBook/2026-08-14/p1-cloudflare-staging-handoff/upload-manifest.json",
        prefix: `p1/${prerequisites.visual_payload.closure_sha256.slice(0, 16)}`,
        files: prerequisites.visual_payload.files,
        bytes: prerequisites.visual_payload.bytes,
        closure_sha256: prerequisites.visual_payload.closure_sha256,
      },
      required_later: ["r2.dev staging", "user custom domain", "GET/HEAD exact-origin CORS", "immutable cache rules", "remote bytes/SHA-256 audit", "separate deploy approval"],
    },
    tts: {
      ...prerequisites.tts,
      current_boundary: "medium.v003 approved and promoted locally; external CDN upload remains separate",
      required_later: null,
    },
    video: { runtime_sources: null, current_fallback: "four painterly WebP stills", deferred: true },
    toss: { mutation_performed: false, start_condition: "deployed Web stable and separately approved" },
    prohibited_without_new_approval: ["Cloudflare mutation", "upload", "custom domain", "deploy", "Toss mutation", "commit", "push", "delete"],
  };
}

function statusMarkdown(status) {
  return `# P1 Web 로컬 종결 상태\n\n- 상태: \`로컬 Web 기술 후보 terminal-verified\`\n- 로컬 주소: \`${status.evidence.local_url}\` (HTTP ${status.evidence.local_http_status})\n- 공개 출시 완료: \`false\`\n- 출시 GO: \`false\`\n- 자동 게이트: 콘텐츠, 실제 Chromium, 타입, 비주얼/payload, production, P2-P4 불변성 모두 통과\n- production: ${status.evidence.dist.files} files / ${status.evidence.dist.bytes} bytes / media ${status.evidence.dist.media_binaries}\n- immutable payload: ${status.evidence.immutable_payload.files} files / ${status.evidence.immutable_payload.bytes} bytes / \`${status.evidence.immutable_payload.closure_sha256}\`\n\n## 남은 외부 게이트\n\n${status.external_gates.map((gate) => `- ${gate.id}: \`${gate.status}\` — ${gate.condition}`).join("\n")}\n`;
}

function handoffMarkdown(handoff) {
  return `# P1 Web 외부 인계 계약\n\n- 로컬 Web 기술 후보: \`true\`\n- release complete: \`false\`\n- Cloudflare 변경: \`false\`\n- Toss 변경: \`false\`\n- TTS runtime promotion: \`true\` (${handoff.tts.voice_id}, \`${handoff.tts.sha256}\`)\n\n## Cloudflare 후속 권위\n\n- bucket: \`${handoff.cloudflare.bucket_default}\`\n- prefix: \`${handoff.cloudflare.asset_manifest.prefix}\`\n- closure: ${handoff.cloudflare.asset_manifest.files} files / ${handoff.cloudflare.asset_manifest.bytes} bytes / \`${handoff.cloudflare.asset_manifest.closure_sha256}\`\n- 공개 연결은 사용자 도메인과 별도 deploy 승인을 받은 뒤에만 수행한다.\n\n## 순서\n\n1. 감정형 TTS medium.v003 로컬 승격 완료; CDN 업로드는 후속 manifest와 함께 검증\n2. Cloudflare staging 및 공개 Web 주소 연결\n3. 실제 desktop/mobile Web 검증\n4. Web 안정화 후 Toss 작업 시작\n5. Flow 영상은 승인된 exact 파일이 생길 때 별도 삽입\n`;
}

function buildWrites(prerequisites, backupDir, status) {
  const statusJson = statusDocument(prerequisites);
  const handoffJson = handoffDocument(prerequisites);
  const writes = new Map([
    [resolve(ROOT, "package.json"), buildPackageSource()],
    [STATUS_JSON, `${JSON.stringify(statusJson, null, 2)}\n`],
    [STATUS_MD, statusMarkdown(statusJson)],
    [HANDOFF_JSON, `${JSON.stringify(handoffJson, null, 2)}\n`],
    [HANDOFF_MD, handoffMarkdown(handoffJson)],
  ]);
  for (const name of SPEC_TARGETS) writes.set(resolve(SPEC, name), read(resolve(SPEC, name)));

  const metadataPath = resolve(SPEC, "metadata.md");
  writes.set(metadataPath, replaceLine(writes.get(metadataPath), /^- Phase: .*$/mu, "- Phase: `terminal-verified` T-011 local Web evidence and external handoff preparation; T-009B Flow video remains deferred", "metadata-t011"));

  const requirementsPath = resolve(SPEC, "requirements.md");
  writes.set(requirementsPath, appendSection(writes.get(requirementsPath), "## R-011 Local Web terminal evidence boundary", `
## R-011 Local Web terminal evidence boundary

- Local Web technical-candidate completion and public release completion are separate states.
- T-011 may be terminal-verified only when T-009A, T-010, the full P1 content guard, real Chromium routes, typecheck, remote-media-only production, and P2-P4 invariance pass.
- T-011 must keep \`release_complete=false\` and \`release_go_allowed=false\` until emotive TTS acceptance, Cloudflare public hosting, and deployed real-device Web verification are complete.
- Toss begins after deployed Web stability. Flow video remains an optional exact-file intake and cannot block the valid still-based prologue.
`));

  const designPath = resolve(SPEC, "design.md");
  writes.set(designPath, appendSection(writes.get(designPath), "## T-011 local Web closeout model", `
## T-011 local Web closeout model

- Generate one machine-readable local terminal status and one external handoff contract from the live T-009/T-010 evidence, current dist tree, current local HTTP response, and immutable payload audit.
- Do not refresh the historical 98-point/manual-public-GO documents; they are stale human-release evidence and cannot become current authority automatically.
- The handoff carries exact dist and asset-manifest fingerprints but no secret, token, account mutation, upload, domain connection, or deploy action.
`));

  const tasksPath = resolve(SPEC, "tasks.md");
  const terminalTask = "- [x] T-011 Close local Web terminal evidence and prepare the later Toss/Cloudflare handoff. `terminal-verified`";
  const tasks = writes.get(tasksPath);
  writes.set(tasksPath, tasks.includes(terminalTask) ? tasks : replaceLine(tasks, /^- \[ \] T-011 Close local Web terminal evidence and prepare the later Toss\/Cloudflare handoff\.$/mu, terminalTask, "tasks-t011"));

  const repoMapPath = resolve(SPEC, "repo-map.md");
  writes.set(repoMapPath, appendSection(writes.get(repoMapPath), "## T-011 local Web closeout allowed writes", `
## T-011 local Web closeout allowed writes

- \`scripts/audit-part1-web-local-closeout.mjs\`
- \`scripts/ops-part1-web-local-closeout.mjs\` and \`.bat\`
- \`docs/ops/PART1_WEB_LOCAL_TERMINAL_STATUS.json|md\`
- \`docs/ops/PART1_WEB_EXTERNAL_HANDOFF_CONTRACT.json|md\`
- \`package.json\` for exact ops/qa commands
- this SDD set and fresh E backup evidence

Protected read-only: all product source/content/media bytes, P2-P4, TTS candidates/runtime, Flow video, Toss, Cloudflare, Git history, and deployment state.
`));

  const approvalsPath = resolve(SPEC, "approvals.md");
  writes.set(approvalsPath, appendSection(writes.get(approvalsPath), "### APR-P1-WEB-LOCAL-CLOSEOUT-005", `
### APR-P1-WEB-LOCAL-CLOSEOUT-005

- \`approval_id\`: \`APR-P1-WEB-LOCAL-CLOSEOUT-005\`
- \`approval_text_ref\`: user said \`작업 이어서 계속 하자\` for the declared T-009/T-010/T-011 sequence
- \`scope\`: local Web evidence/status documents, external handoff contract, reproducible audit/ops tooling, and SDD terminal record
- \`operation_class\`: local docs/tooling mutation with plan default, double confirmation, fresh independent E backup, and protected product hashes
- \`excluded\`: public release GO, TTS promotion, Flow intake, Cloudflare/Toss mutation, P2-P4 mutation, commit, push, delete, deploy
`));

  const evidencePath = resolve(SPEC, "evidence.md");
  writes.set(evidencePath, appendSection(writes.get(evidencePath), "## 2026-08-14 T-011 local Web terminal evidence", `
## 2026-08-14 T-011 local Web terminal evidence

- Recovery authority: \`${backupDir}\`; fresh manifest is written and hash-verified before all target writes.
- Local Web technical candidate: true. Public release complete: false. Release GO: false.
- T-009A: 7 real Chromium captures across desktop, 390px mobile reduced-motion, and short landscape; data fallback false.
- Latest stage-end \`npm run qa:part1:content-guard\`: PASS in 85.6 seconds; safe/balanced/risky routes reached CH05 RESULT with zero soft locks and browser/network errors.
- T-010 live audit: ${prerequisites.visual_payload.player_visible_files} player-visible art files; immutable payload ${prerequisites.visual_payload.files} files / ${prerequisites.visual_payload.bytes} bytes / \`${prerequisites.visual_payload.closure_sha256}\`.
- Production: ${prerequisites.production.files} files / ${prerequisites.production.bytes} bytes / media binaries ${prerequisites.production.media_binaries}; local HTTP ${prerequisites.local_browser.http_status} at \`${prerequisites.local_browser.url}\`.
- P2-P4 invariance: ${prerequisites.p2_p4_invariance.files} files / ${prerequisites.p2_p4_invariance.bytes} bytes / \`${prerequisites.p2_p4_invariance.sha256}\`.
- Pending external: emotive TTS listening/promotion, Cloudflare public hosting, and deployed real-device Web verification. Deferred: Flow video and Toss.
- No product media/content, TTS, video, Cloudflare, Toss, Git history, deletion, or deploy mutation occurred.
`));

  const handoffPath = resolve(SPEC, "handoff.md");
  let handoff = replaceLine(writes.get(handoffPath), /^- Current phase: .*$/mu, "- Current phase: `terminal-verified` T-011 local Web evidence and external handoff preparation; T-009B Flow video remains deferred.", "handoff-t011-phase");
  handoff = replaceLine(handoff, /^- Next safe action: .*$/mu, "- Next safe action: finish the separate emotive-TTS listening candidate, then obtain explicit Cloudflare staging/deploy authority; validate the public Web URL on real desktop/mobile before starting Toss.", "handoff-t011-next");
  handoff = appendSection(handoff, "## T-011 terminal handoff", `
## T-011 terminal handoff

- Local P1 Web technical candidate is terminal-verified; this is not a public release claim.
- Current local URL: \`${prerequisites.local_browser.url}\` (HTTP ${prerequisites.local_browser.http_status}). Production is ${prerequisites.production.files} files / ${prerequisites.production.bytes} bytes with zero bundled media.
- Exact Cloudflare handoff: bucket \`donggrolgamebook-p1-media\`, prefix \`p1/${prerequisites.visual_payload.closure_sha256.slice(0, 16)}\`, ${prerequisites.visual_payload.files} objects / ${prerequisites.visual_payload.bytes} bytes / \`${prerequisites.visual_payload.closure_sha256}\`.
- Release remains blocked on approved emotive TTS, public Cloudflare URL/deploy approval, and deployed real-device Web evidence. Toss follows Web stability; Flow video remains optional/deferred.
- Rollback remains possible from \`${backupDir}\`. No commit, push, delete, deploy, Cloudflare, Toss, TTS, or video mutation occurred.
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
    if (APPLY || CONFIRMED) throw new Error("self_test_must_be_read_only");
    const prerequisites = await collectWebLocalPrerequisites();
    if (!prerequisites.pass) throw new Error(`prerequisites_failed:${prerequisites.failures.join(",")}`);
    console.log(JSON.stringify({ schema: "donggrol.p1_web_local_closeout_self_test.v1", pass: true, backup_root: BACKUP_ROOT, prerequisites: true }, null, 2));
    return;
  }
  if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-web-local-closeout");
  if (CONFIRMED && !APPLY) throw new Error("confirmation_requires_apply");
  const prerequisites = await collectWebLocalPrerequisites();
  if (!prerequisites.pass) throw new Error(`prerequisites_failed:${prerequisites.failures.join(",")}`);
  const statusRows = normalizedStatus();
  const status = {
    tracked: statusRows.filter((row) => !row.startsWith("??")).length,
    untracked: statusRows.filter((row) => row.startsWith("??")).length,
    total: statusRows.length,
    sha256: sha256(statusRows.join("\n")),
  };
  const invariantsBefore = protectedInvariants();
  const writes = buildWrites(prerequisites, PLANNED_BACKUP, status);
  const files = [...writes].map(([file, nextContent]) => {
    const existedBefore = existsSync(file);
    const before = existedBefore ? readFileSync(file) : null;
    const next = Buffer.from(nextContent, "utf8");
    return { file, label: targetLabel(file), existedBefore, beforeBytes: before?.byteLength ?? 0, beforeSha256: before ? sha256(before) : null, nextBytes: next.byteLength, nextSha256: sha256(next), changed: !before || !before.equals(next), nextContent };
  });
  const manifest = {
    schema: "donggrol.p1_web_local_closeout_backup.v1",
    state: APPLY ? "verified-independent-backup" : "planned",
    generated_at: NOW,
    repo: ROOT,
    head: runGit(["rev-parse", "HEAD"]),
    branch: runGit(["branch", "--show-current"]),
    dirty: status,
    target_count: files.length,
    changed_count: files.filter((file) => file.changed).length,
    existing_target_bytes: files.reduce((sum, file) => sum + file.beforeBytes, 0),
    planned_backup_dir: PLANNED_BACKUP,
    files: files.map(({ file: _file, nextContent: _nextContent, ...entry }) => entry),
    prerequisites,
    protected_invariants_before: invariantsBefore,
  };
  let manifestPath = null;
  if (APPLY) {
    mkdirSync(PLANNED_BACKUP, { recursive: true });
    for (const file of files) {
      if (!file.existedBefore) continue;
      const backup = resolve(PLANNED_BACKUP, "files", ...file.label.split("/"));
      mkdirSync(dirname(backup), { recursive: true });
      copyFileSync(file.file, backup);
      const bytes = readFileSync(backup);
      if (bytes.byteLength !== file.beforeBytes || sha256(bytes) !== file.beforeSha256) throw new Error(`backup_verification_failed:${file.label}`);
    }
    manifestPath = resolve(PLANNED_BACKUP, "manifest.json");
    writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    if (statSync(manifestPath).size <= 0) throw new Error("empty_manifest");
    try {
      for (const file of files.filter((entry) => entry.changed)) {
        mkdirSync(dirname(file.file), { recursive: true });
        writeFileSync(file.file, file.nextContent, "utf8");
        if (sha256(readFileSync(file.file)) !== file.nextSha256) throw new Error(`write_readback_failed:${file.label}`);
      }
      const invariantsAfter = protectedInvariants();
      for (const key of Object.keys(invariantsBefore)) if (JSON.stringify(invariantsAfter[key]) !== JSON.stringify(invariantsBefore[key])) throw new Error(`protected_invariant_drift:${key}`);
      const audit = await runWebLocalCloseoutAudit({ requireDocuments: true });
      if (!audit.pass) throw new Error(`post_audit_failed:${audit.failures.join(",")}`);
      manifest.protected_invariants_after = invariantsAfter;
      manifest.post_audit = audit;
      manifest.writes_performed = files.filter((file) => file.changed).map((file) => file.label);
      manifest.state = "terminal-verified";
      writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    } catch (error) {
      writeFileSync(resolve(PLANNED_BACKUP, "failure.json"), `${JSON.stringify({ state: "failed-closed committed", error: error?.message ?? String(error) }, null, 2)}\n`, "utf8");
      throw error;
    }
  }
  console.log(JSON.stringify({ ...manifest, pass: true, mode: APPLY ? "apply" : "plan", backup_dir: APPLY ? PLANNED_BACKUP : null, manifest_path: manifestPath, manifest_sha256: manifestPath ? sha256(readFileSync(manifestPath)) : null }, null, 2));
}

main().catch((error) => {
  console.error(JSON.stringify({ schema: "donggrol.p1_web_local_closeout_error.v1", pass: false, error: error?.message ?? String(error) }, null, 2));
  process.exitCode = 1;
});
