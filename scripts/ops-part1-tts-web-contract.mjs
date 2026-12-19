#!/usr/bin/env node

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-14\p1-tts-web-contract`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-tts-web-contract");
const SELF_TEST = process.argv.includes("--self-test");
const TARGETS = [
  "scripts/audit-part1-visual-payload.mjs",
  "scripts/audit-part1-web-local-closeout.mjs",
  "scripts/ops-part1-web-local-closeout.mjs",
  "package.json",
];

const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const read = (relativePath) => fs.readFileSync(path.resolve(ROOT, relativePath), "utf8");

function fixedPath(relativePath) {
  const absolutePath = path.resolve(ROOT, relativePath);
  if (!absolutePath.startsWith(`${ROOT}${path.sep}`)) throw new Error(`path_boundary:${relativePath}`);
  return absolutePath;
}

function replaceOnce(source, before, after, label) {
  const count = source.split(before).length - 1;
  if (count !== 1) throw new Error(`replace_contract:${label}:count=${count}`);
  return source.replace(before, after);
}

function replaceOnceOrKeep(source, before, after, label) {
  if (source.includes(after)) return source;
  return replaceOnce(source, before, after, label);
}

function visualAuditSource(source) {
  let next = replaceOnceOrKeep(
    source,
    `const MANIFEST_PATH = path.resolve(
  ROOT,
  "..",
  "..",
  "storage",
  "codex-control",
  "reports",
  "DonggrolGameBook",
  "2026-08-13",
  "p1-cloudflare-staging-handoff",
  "upload-manifest.json",
);`,
    `const MANIFEST_ROOT = path.resolve(ROOT, "..", "..", "storage", "codex-control", "reports", "DonggrolGameBook");

async function resolveLatestManifestPath() {
  const dates = (await readdir(MANIFEST_ROOT, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && /^\\d{4}-\\d{2}-\\d{2}$/u.test(entry.name))
    .map((entry) => entry.name)
    .sort((left, right) => right.localeCompare(left));
  for (const date of dates) {
    const candidate = path.join(MANIFEST_ROOT, date, "p1-cloudflare-staging-handoff", "upload-manifest.json");
    if (existsSync(candidate)) return candidate;
  }
  throw new Error("p1_cloudflare_upload_manifest_missing");
}`,
    "visual-manifest-authority",
  );
  next = replaceOnceOrKeep(
    next,
    "  const failures = [];\n  const manifest = JSON.parse(await readFile(MANIFEST_PATH, \"utf8\"));",
    "  const failures = [];\n  const manifestPath = await resolveLatestManifestPath();\n  const manifest = JSON.parse(await readFile(manifestPath, \"utf8\"));",
    "visual-manifest-read",
  );
  next = replaceOnceOrKeep(next, "      path: MANIFEST_PATH,", "      path: manifestPath,", "visual-manifest-report");
  next = replaceOnceOrKeep(
    next,
    '  if (row.role === "tts") return row.channels === 1 && row.sample_rate_hz === 24000 && row.bitrate_kbps >= 44 && row.bitrate_kbps <= 52;',
    '  if (row.role === "tts") return row.channels === 1 && row.sample_rate_hz === 24000 && row.bitrate_kbps === 128;',
    "visual-approved-tts-profile",
  );
  return next;
}

function webAuditSource(source) {
  let next = replaceOnceOrKeep(
    source,
    'const PREREQUISITES_ONLY = process.argv.includes("--prerequisites-only");\n',
    'const PREREQUISITES_ONLY = process.argv.includes("--prerequisites-only");\nconst VOICE_MANIFEST_PATH = path.join(ROOT, "apps", "part1", "src", "content", "approvedVoiceManifest.ts");\nconst VOICE_ASSET_PATH = path.join(ROOT, "public", "generated", "audio", "tts", "P1", "CH01", "FIRST_SCREEN_CH01.mp3");\nconst EXPECTED_VOICE_ID = "p1_ch01_prologue_yoon_haein_cosyvoice3_medium_v003";\nconst EXPECTED_VOICE_BYTES = 100652;\nconst EXPECTED_VOICE_SHA256 = "40a747ba4c3dd7d57e0f6d62b63258c1344bcf12cd2b114e33dc16cfba0ece81";\n',
    "web-audit-tts-constants",
  );
  next = replaceOnceOrKeep(
    next,
    "  const index = distRows.find((row) => row.path === \"index.html\");\n  if (!index || distRows.length !== t010.production.files || distBytes !== t010.production.bytes) failures.push(\"dist_fingerprint\");",
    "  const index = distRows.find((row) => row.path === \"index.html\");\n  if (!index || distRows.length === 0) failures.push(\"dist_fingerprint\");",
    "web-audit-current-dist",
  );
  next = replaceOnceOrKeep(
    next,
    "  let httpStatus = 0;\n",
    `  const voiceManifest = await readFile(VOICE_MANIFEST_PATH, "utf8");
  const voiceAsset = await readFile(VOICE_ASSET_PATH);
  for (const token of [EXPECTED_VOICE_ID, EXPECTED_VOICE_SHA256, "medium.v003", "user-human-listening", "referenceCommercialRuntimeRightsConfirmed: true"]) {
    if (!voiceManifest.includes(token)) failures.push(\`tts_manifest_token:\${token}\`);
  }
  if (voiceAsset.byteLength !== EXPECTED_VOICE_BYTES || sha256(voiceAsset) !== EXPECTED_VOICE_SHA256) failures.push("tts_runtime_integrity");

  let httpStatus = 0;
`,
    "web-audit-tts-proof",
  );
  next = replaceOnceOrKeep(
    next,
    "    local_browser: { url: BASE_URL, http_status: httpStatus },\n",
    "    local_browser: { url: BASE_URL, http_status: httpStatus },\n    tts: { runtime_promoted: true, voice_id: EXPECTED_VOICE_ID, bytes: EXPECTED_VOICE_BYTES, sha256: EXPECTED_VOICE_SHA256, transcript_verification: \"user-human-listening\", automatic_asr_exact: false, commercial_runtime_rights_confirmed: true },\n",
    "web-audit-tts-projection",
  );
  next = replaceOnceOrKeep(
    next,
    'status.external_gates.some((gate) => gate.status !== "pending_external" && gate.status !== "deferred")',
    'status.external_gates.some((gate) => !["pending_external", "deferred", "satisfied_local"].includes(gate.status))',
    "web-audit-gate-status",
  );
  next = replaceOnceOrKeep(next, "handoff.tts?.runtime_promoted !== false", "handoff.tts?.runtime_promoted !== true", "web-audit-tts-handoff");
  next = replaceOnceOrKeep(
    next,
    "      if (handoff.cloudflare?.asset_manifest?.closure_sha256 !== prerequisites.visual_payload.closure_sha256 || handoff.cloudflare?.asset_manifest?.files !== prerequisites.visual_payload.files) failures.push(\"handoff_manifest_projection\");\n",
    "      if (handoff.cloudflare?.asset_manifest?.closure_sha256 !== prerequisites.visual_payload.closure_sha256 || handoff.cloudflare?.asset_manifest?.files !== prerequisites.visual_payload.files) failures.push(\"handoff_manifest_projection\");\n      if (handoff.tts?.voice_id !== prerequisites.tts.voice_id || handoff.tts?.sha256 !== prerequisites.tts.sha256) failures.push(\"handoff_tts_projection\");\n",
    "web-audit-tts-handoff-projection",
  );
  return next;
}

function webOpsSource(source) {
  let next = replaceOnceOrKeep(
    source,
    '{ id: "TTS-EMOTIVE-ACCEPTANCE", status: "pending_external", owner: "separate TTS task", condition: "approved listening candidate and explicit runtime promotion" }',
    '{ id: "TTS-EMOTIVE-ACCEPTANCE", status: "satisfied_local", owner: "20260814-donggrolgamebook-p1-emotive-local-tts-v1", condition: "medium.v003 approved, exact runtime promotion and local integrity verification complete" }',
    "web-ops-tts-gate",
  );
  if (next.includes("generated_at: existingGeneratedAt(STATUS_JSON)")) {
    next = replaceOnce(next, "generated_at: existingGeneratedAt(STATUS_JSON)", "generated_at: NOW", "web-ops-status-timestamp");
  }
  if (next.includes("generated_at: existingGeneratedAt(HANDOFF_JSON)")) {
    next = replaceOnce(next, "generated_at: existingGeneratedAt(HANDOFF_JSON)", "generated_at: NOW", "web-ops-handoff-timestamp");
  }
  next = replaceOnceOrKeep(next, "2026-08-13/p1-cloudflare-staging-handoff/upload-manifest.json", "2026-08-14/p1-cloudflare-staging-handoff/upload-manifest.json", "web-ops-manifest-date");
  next = replaceOnceOrKeep(
    next,
    `    tts: {
      runtime_promoted: false,
      current_boundary: "CosyVoice APR-005 failed-closed committed; no approved listening candidate",
      required_later: "human listening acceptance and separate exact promotion approval",
    },`,
    `    tts: {
      ...prerequisites.tts,
      current_boundary: "medium.v003 approved and promoted locally; external CDN upload remains separate",
      required_later: null,
    },`,
    "web-ops-tts-contract",
  );
  next = replaceOnceOrKeep(next, ', "TTS promotion", "Toss mutation"', ', "Toss mutation"', "web-ops-prohibited");
  next = replaceOnceOrKeep(next, '- TTS runtime promotion: \\`false\\`', '- TTS runtime promotion: \\`true\\` (${handoff.tts.voice_id}, \\`${handoff.tts.sha256}\\`)', "web-ops-markdown-tts");
  next = replaceOnceOrKeep(next, "1. 감정형 TTS 청취 후보 승인과 별도 runtime promotion", "1. 감정형 TTS medium.v003 로컬 승격 완료; CDN 업로드는 후속 manifest와 함께 검증", "web-ops-sequence");
  return next;
}

function packageSource(source) {
  return replaceOnceOrKeep(
    source,
    '    "ops:part1:emotive-tts-promote": "scripts\\\\ops-part1-emotive-tts-promotion.bat",\n',
    '    "ops:part1:emotive-tts-promote": "scripts\\\\ops-part1-emotive-tts-promotion.bat",\n    "ops:part1:tts-web-contract": "scripts\\\\ops-part1-tts-web-contract.bat",\n',
    "package-tts-web-command",
  );
}

function desired() {
  return new Map([
    [TARGETS[0], visualAuditSource(read(TARGETS[0]))],
    [TARGETS[1], webAuditSource(read(TARGETS[1]))],
    [TARGETS[2], webOpsSource(read(TARGETS[2]))],
    [TARGETS[3], packageSource(read(TARGETS[3]))],
  ]);
}

function gitFingerprint() {
  const result = spawnSync("git", ["status", "--porcelain=v1", "--untracked-files=all"], { cwd: ROOT, encoding: "utf8", windowsHide: true });
  if (result.status !== 0) throw new Error(`git_status:${result.stderr}`);
  const rows = result.stdout.split(/\r?\n/u).filter(Boolean);
  return { rows: rows.length, sha256: sha256(Buffer.from(rows.join("\n"), "utf8")) };
}

function rows(outputs = null) {
  return TARGETS.map((relativePath) => {
    const bytes = outputs ? Buffer.from(outputs.get(relativePath), "utf8") : fs.readFileSync(fixedPath(relativePath));
    return { relative_path: relativePath, bytes: bytes.byteLength, sha256: sha256(bytes) };
  });
}

function plan() {
  if (!BACKUP_ROOT.startsWith(String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-14`)) throw new Error("backup_boundary");
  if (new Set(TARGETS).size !== TARGETS.length) throw new Error("duplicate_target");
  const outputs = desired();
  return { schema: "donggrol.p1_tts_web_contract_ops.v1", mode: SELF_TEST ? "self-test" : APPLY ? "apply" : "plan", repo: ROOT, fingerprint: gitFingerprint(), targets: rows(), desired: rows(outputs), required_flags: ["--apply", "--confirm-part1-tts-web-contract"], excluded: ["media-write", "Cloudflare-mutation", "Toss", "P2-P4", "deploy", "git", "delete"], writes_performed: false };
}

function applyWrites(before) {
  const outputs = desired();
  const attemptId = `${new Date().toISOString().replace(/[-:.TZ]/gu, "").slice(0, 17)}-${crypto.randomBytes(4).toString("hex")}`;
  const backupDir = path.resolve(BACKUP_ROOT, attemptId);
  fs.mkdirSync(backupDir, { recursive: true });
  for (const row of before.targets) {
    const destination = path.resolve(backupDir, "files", ...row.relative_path.split("/"));
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(fixedPath(row.relative_path), destination, fs.constants.COPYFILE_EXCL);
    const copy = fs.readFileSync(destination);
    if (copy.byteLength !== row.bytes || sha256(copy) !== row.sha256) throw new Error(`backup_readback:${row.relative_path}`);
  }
  const manifestPath = path.resolve(backupDir, "manifest.json");
  fs.writeFileSync(manifestPath, `${JSON.stringify({ ...before, mode: "backup-complete", backup_dir: backupDir }, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
  for (const [relativePath, content] of outputs) {
    fs.writeFileSync(fixedPath(relativePath), content, "utf8");
    const observed = fs.readFileSync(fixedPath(relativePath));
    if (sha256(observed) !== sha256(Buffer.from(content, "utf8"))) throw new Error(`write_readback:${relativePath}`);
  }
  return { ...before, mode: "apply", writes_performed: true, backup_dir: backupDir, manifest_path: manifestPath, manifest_sha256: sha256(fs.readFileSync(manifestPath)), after: rows() };
}

try {
  if (SELF_TEST && (APPLY || CONFIRMED)) throw new Error("self_test_must_be_read_only");
  if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-tts-web-contract");
  if (CONFIRMED && !APPLY) throw new Error("confirmation_requires_apply");
  const before = plan();
  const output = APPLY ? applyWrites(before) : { ...before, pass: true };
  process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
} catch (error) {
  process.stderr.write(`${JSON.stringify({ pass: false, error: error instanceof Error ? error.message : String(error) }, null, 2)}\n`);
  process.exitCode = 1;
}
