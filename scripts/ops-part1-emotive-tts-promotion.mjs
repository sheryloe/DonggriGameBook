#!/usr/bin/env node

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-14\p1-emotive-tts-promotion\prechange`;
const CANDIDATE = String.raw`E:\DonggriPlatform_Asset\generated\audio\DonggrolGameBook\P1\CH01\cosyvoice3-instruct-v003\auditions\FIRST_SCREEN_CH01.cosyvoice3-instruct.medium.v003.mp3`;
const RUNTIME_RELATIVE = "public/generated/audio/tts/P1/CH01/FIRST_SCREEN_CH01.mp3";
const CANDIDATE_BYTES = 100652;
const CANDIDATE_SHA256 = "40a747ba4c3dd7d57e0f6d62b63258c1344bcf12cd2b114e33dc16cfba0ece81";
const PRECHANGE_RUNTIME_BYTES = 36381;
const PRECHANGE_RUNTIME_SHA256 = "b8df74890d879ddd9d0234a53bbaf89c010bf91f21ad0211c34c46a8415b385d";
const TRANSCRIPT = "여기는 여의도 방송국. 잡음이 끊기면 바로 들어와. 기록은 살아 있고, 구조 신호는 아직 꺼지지 않았다.";
const TRANSCRIPT_SHA256 = "d073a24151642ab4c43cdcba2d35a633cc234b952080934a7e8c317659a195d8";
const REFERENCE = path.resolve(REPO_ROOT, "private/reference/audio/voices/yoon_haein.wav");
const REFERENCE_SHA256 = "6756688ce8a031ae971ac0297916b17dbd1425cc0f4e3a6b0fa96f754bc4206b";
const VOICE_ID = "p1_ch01_prologue_yoon_haein_cosyvoice3_medium_v003";

const args = new Set(process.argv.slice(2));
const APPLY = args.has("--apply");
const SELF_TEST = args.has("--self-test");
const CONFIRM_PROMOTION = args.has("--confirm-p1-emotive-tts-promotion");
const CONFIRM_MEDIUM = args.has("--confirm-medium-v003-runtime-promotion");
const CONFIRM_RIGHTS = args.has("--confirm-yoon-haein-commercial-rights");

const TEXT_TARGETS = [
  "apps/part1/src/content/approvedVoiceManifest.ts",
  "apps/part1/src/utils/prologueVoice.ts",
  "apps/part1/src/screens/PrologueScreen.tsx",
  "scripts/audit-part1-voice-direction.mjs",
  "scripts/audit-part1-cinematic-prologue.mjs",
  "scripts/templates/part1-voice-direction/approvedVoiceManifest.ts",
  "scripts/templates/part1-cinematic-prologue/prologueVoice.ts",
  "scripts/templates/part1-cinematic-prologue/PrologueScreen.tsx",
  "scripts/templates/part1-cinematic-prologue/audit-part1-cinematic-prologue.mjs",
  "scripts/templates/part1-video-free-cinematic/PrologueScreen.tsx",
  "scripts/templates/part1-video-free-cinematic/audit-part1-cinematic-prologue.mjs",
  "package.json",
];
const TARGETS = [RUNTIME_RELATIVE, ...TEXT_TARGETS];

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function read(relativePath) {
  return fs.readFileSync(path.resolve(REPO_ROOT, relativePath), "utf8");
}

function readBytes(absolutePath) {
  return fs.readFileSync(absolutePath);
}

function fixedRepoPath(relativePath) {
  const absolutePath = path.resolve(REPO_ROOT, relativePath);
  if (!absolutePath.startsWith(`${REPO_ROOT}${path.sep}`)) throw new Error(`path_boundary_failed:${relativePath}`);
  return absolutePath;
}

function replaceOnce(source, before, after, label) {
  const count = source.split(before).length - 1;
  if (count !== 1) throw new Error(`replace_contract_failed:${label}:count=${count}`);
  return source.replace(before, after);
}

function replaceOnceOrKeep(source, before, after, label) {
  if (source.includes(after)) return source;
  return replaceOnce(source, before, after, label);
}

function approvedManifestSource() {
  return `export type ApprovedVoiceFunction =
  | "prologue"
  | "chapter_anchor"
  | "decision_pressure"
  | "relationship_callback"
  | "villain_resolution"
  | "ending_payoff";

export interface ApprovedVoiceEvidence {
  candidateId: string;
  transcriptVerifiedBy: "user-human-listening";
  automaticAsrExact: false;
  referenceCommercialRuntimeRightsConfirmed: true;
}

export interface ApprovedVoiceCue {
  voiceId: string;
  eventId?: string;
  prologueBeatId?: string;
  speakerId: string;
  function: ApprovedVoiceFunction;
  transcript: string;
  sourceTextSha256: string;
  runtimePath: string;
  bytes: number;
  sha256: string;
  durationSeconds: number;
  runtimeApproved: true;
  approval: ApprovedVoiceEvidence;
}

/** Human-listening-approved P1 voice cues only. */
export const APPROVED_PART1_VOICE_CUES: readonly ApprovedVoiceCue[] = Object.freeze([
  Object.freeze({
    voiceId: "${VOICE_ID}",
    prologueBeatId: "city",
    speakerId: "npc_yoon_haein",
    function: "prologue",
    transcript: "${TRANSCRIPT}",
    sourceTextSha256: "${TRANSCRIPT_SHA256}",
    runtimePath: "/generated/audio/tts/P1/CH01/FIRST_SCREEN_CH01.mp3",
    bytes: ${CANDIDATE_BYTES},
    sha256: "${CANDIDATE_SHA256}",
    durationSeconds: 6.264,
    runtimeApproved: true,
    approval: Object.freeze({
      candidateId: "medium.v003",
      transcriptVerifiedBy: "user-human-listening",
      automaticAsrExact: false,
      referenceCommercialRuntimeRightsConfirmed: true,
    }),
  }),
]);

const cueByEventId = new Map(
  APPROVED_PART1_VOICE_CUES
    .filter((cue) => cue.eventId)
    .map((cue) => [cue.eventId as string, cue]),
);

const cueByPrologueBeatId = new Map(
  APPROVED_PART1_VOICE_CUES
    .filter((cue) => cue.prologueBeatId)
    .map((cue) => [cue.prologueBeatId as string, cue]),
);

export function approvedVoiceCueForEvent(eventId: string | null | undefined): ApprovedVoiceCue | null {
  if (!eventId) return null;
  return cueByEventId.get(eventId) ?? null;
}

export function approvedVoiceCueForPrologueBeat(prologueBeatId: string | null | undefined): ApprovedVoiceCue | null {
  if (!prologueBeatId) return null;
  return cueByPrologueBeatId.get(prologueBeatId) ?? null;
}
`;
}

function prologueVoiceSource() {
  return `import { approvedVoiceCueForPrologueBeat } from "../content/approvedVoiceManifest";
import { playVoiceLine } from "./audio";

export const CH01_PROLOGUE_VOICE_BEAT_ID = "city";

export function playCh01PrologueVoice(): HTMLAudioElement | null {
  const cue = approvedVoiceCueForPrologueBeat(CH01_PROLOGUE_VOICE_BEAT_ID);
  return cue ? playVoiceLine(cue.runtimePath, 0.9) : null;
}
`;
}

function promotePrologueScreen(source) {
  let next = replaceOnceOrKeep(
    source,
    'import { startPart1Bgm } from "../utils/bgm";\n',
    'import { startPart1Bgm } from "../utils/bgm";\nimport { playCh01PrologueVoice } from "../utils/prologueVoice";\n',
    "prologue-voice-import",
  );
  const callCount = (next.match(/playCh01PrologueVoice\(\);/gu) ?? []).length;
  if (callCount === 0) {
    next = replaceOnce(
      next,
      "  const startSequence = React.useCallback(() => {\n    primeSequenceAudio();\n",
      "  const startSequence = React.useCallback(() => {\n    primeSequenceAudio();\n    playCh01PrologueVoice();\n",
      "prologue-start-playback",
    );
    next = replaceOnce(
      next,
      "  const replaySequence = () => {\n    setActiveBeatIndex(0);\n",
      "  const replaySequence = () => {\n    playCh01PrologueVoice();\n    setActiveBeatIndex(0);\n",
      "prologue-replay-playback",
    );
  } else if (callCount !== 2) {
    throw new Error(`prologue_playback_call_count:${callCount}`);
  }
  return next;
}

function promoteVoiceAudit(source) {
  let next = replaceOnceOrKeep(
    source,
    'import fs from "node:fs";\n',
    'import { createHash } from "node:crypto";\nimport fs from "node:fs";\n',
    "voice-audit-crypto-import",
  );
  next = replaceOnceOrKeep(
    next,
    'const read = (relativePath) => fs.readFileSync(path.join(repoRoot, relativePath), "utf8");\n',
    'const read = (relativePath) => fs.readFileSync(path.join(repoRoot, relativePath), "utf8");\nconst readBytes = (relativePath) => fs.readFileSync(path.join(repoRoot, relativePath));\nconst sha256 = (value) => createHash("sha256").update(value).digest("hex");\n',
    "voice-audit-byte-reader",
  );
  next = replaceOnceOrKeep(
    next,
    '  manifest: read("apps/part1/src/content/approvedVoiceManifest.ts"),\n};',
    '  manifest: read("apps/part1/src/content/approvedVoiceManifest.ts"),\n  prologueVoice: read("apps/part1/src/utils/prologueVoice.ts"),\n  prologueScreen: read("apps/part1/src/screens/PrologueScreen.tsx"),\n  runtimeAudio: readBytes("public/generated/audio/tts/P1/CH01/FIRST_SCREEN_CH01.mp3"),\n};',
    "voice-audit-sources",
  );
  next = replaceOnceOrKeep(
    next,
    "function validateCue(cue) {\n",
    `const EXPECTED_VOICE_ID = "${VOICE_ID}";
const EXPECTED_AUDIO_BYTES = ${CANDIDATE_BYTES};
const EXPECTED_AUDIO_SHA256 = "${CANDIDATE_SHA256}";
const EXPECTED_TEXT_SHA256 = "${TRANSCRIPT_SHA256}";

function validateCue(cue) {
`,
    "voice-audit-expectations",
  );
  next = replaceOnceOrKeep(
    next,
    "    && cue.durationSeconds > 0\n",
    "    && cue.durationSeconds > 0\n    && cue.approval?.transcriptVerifiedBy === \"user-human-listening\"\n    && cue.approval?.automaticAsrExact === false\n    && cue.approval?.referenceCommercialRuntimeRightsConfirmed === true\n",
    "voice-audit-approval-validation",
  );
  next = replaceOnce(
    next,
    '  if (!source.manifest.includes("APPROVED_PART1_VOICE_CUES: readonly ApprovedVoiceCue[] = []")) failures.push("manifest_not_empty_by_default");\n',
    `  for (const token of [EXPECTED_VOICE_ID, EXPECTED_AUDIO_SHA256, EXPECTED_TEXT_SHA256, "medium.v003", "user-human-listening", "automaticAsrExact: false", "referenceCommercialRuntimeRightsConfirmed: true"]) {
    if (!source.manifest.includes(token)) failures.push(\`approved_manifest_token_missing:\${token}\`);
  }
  if (!source.prologueVoice.includes("approvedVoiceCueForPrologueBeat")) failures.push("prologue_manifest_lookup_missing");
  if (source.prologueVoice.includes("CH01_PROLOGUE_VOICE_URL")) failures.push("prologue_hardcoded_voice_path_present");
  if ((source.prologueScreen.match(/playCh01PrologueVoice\\(\\);/gu) ?? []).length !== 2) failures.push("prologue_playback_binding_count");
  if (source.runtimeAudio.byteLength !== EXPECTED_AUDIO_BYTES) failures.push(\`runtime_audio_bytes:\${source.runtimeAudio.byteLength}\`);
  if (sha256(source.runtimeAudio) !== EXPECTED_AUDIO_SHA256) failures.push("runtime_audio_hash");
`,
    "voice-audit-runtime-promotion",
  );
  next = replaceOnce(
    next,
    "console.log(JSON.stringify({ pass: failures.length === 0, failures, approvedCueCount: 0, runtimePromotion: false }, null, 2));",
    "console.log(JSON.stringify({ pass: failures.length === 0, failures, approvedCueCount: 1, runtimePromotion: true, voiceId: EXPECTED_VOICE_ID, audioSha256: EXPECTED_AUDIO_SHA256, transcriptVerification: \"user-human-listening-override-asr-exact-false\" }, null, 2));",
    "voice-audit-report",
  );
  return next;
}

function promoteCinematicAudit(source) {
  let next = replaceOnceOrKeep(
    source,
    '  screen: resolve(ROOT, "apps/part1/src/screens/PrologueScreen.tsx"),\n',
    '  screen: resolve(ROOT, "apps/part1/src/screens/PrologueScreen.tsx"),\n  voice: resolve(ROOT, "apps/part1/src/utils/prologueVoice.ts"),\n  voiceManifest: resolve(ROOT, "apps/part1/src/content/approvedVoiceManifest.ts"),\n  voiceAsset: resolve(ROOT, "public/generated/audio/tts/P1/CH01/FIRST_SCREEN_CH01.mp3"),\n',
    "cinematic-audit-voice-paths",
  );
  next = replaceOnceOrKeep(
    next,
    `const EXPECTED_COPY_SHA256 = "d0e51b6c830bf3f742ac9f89349ba8daa93e63b2cc3fd49fcf53ee3ac95a8ffb";
`,
    `const EXPECTED_COPY_SHA256 = "d0e51b6c830bf3f742ac9f89349ba8daa93e63b2cc3fd49fcf53ee3ac95a8ffb";
const EXPECTED_VOICE_ID = "${VOICE_ID}";
const EXPECTED_VOICE_BYTES = ${CANDIDATE_BYTES};
const EXPECTED_VOICE_SHA256 = "${CANDIDATE_SHA256}";
`,
    "cinematic-audit-voice-expectations",
  );
  next = replaceOnceOrKeep(
    next,
    '  for (const token of [\n    "P1_VIDEO_FREE_CINEMATIC_V2",',
    `  if ((sources.screen.match(/playCh01PrologueVoice\\(\\);/gu) ?? []).length !== 2) failures.push("prologue_voice_playback_binding");
  if (!sources.voice.includes("approvedVoiceCueForPrologueBeat")) failures.push("prologue_voice_manifest_lookup");
  if (sources.voice.includes("CH01_PROLOGUE_VOICE_URL")) failures.push("prologue_voice_hardcoded_path");
  for (const token of [EXPECTED_VOICE_ID, EXPECTED_VOICE_SHA256, "medium.v003", "referenceCommercialRuntimeRightsConfirmed: true"]) {
    if (!sources.voiceManifest.includes(token)) failures.push(\`prologue_voice_manifest_token:\${token}\`);
  }
  if (!existsSync(paths.voiceAsset)) failures.push("prologue_voice_asset_missing");
  else {
    const voiceBytes = readFileSync(paths.voiceAsset);
    if (voiceBytes.byteLength !== EXPECTED_VOICE_BYTES) failures.push(\`prologue_voice_bytes:\${voiceBytes.byteLength}\`);
    if (sha256(voiceBytes) !== EXPECTED_VOICE_SHA256) failures.push("prologue_voice_hash");
  }

  for (const token of [
    "P1_VIDEO_FREE_CINEMATIC_V2",`,
    "cinematic-audit-voice-contract",
  );
  next = replaceOnceOrKeep(
    next,
    '  screen: read(paths.screen),\n',
    '  screen: read(paths.screen),\n  voice: read(paths.voice),\n  voiceManifest: read(paths.voiceManifest),\n',
    "cinematic-audit-voice-sources",
  );
  next = replaceOnce(next, '  ttsConsumer: "not-promoted",', '  ttsConsumer: "approved-manifest-medium-v003",', "cinematic-audit-report");
  return next;
}

function promotePackage(source) {
  return replaceOnceOrKeep(
    source,
    '    "ops:part1:voice-direction": "scripts\\\\ops-part1-voice-direction.bat",\n',
    '    "ops:part1:voice-direction": "scripts\\\\ops-part1-voice-direction.bat",\n    "ops:part1:emotive-tts-promote": "scripts\\\\ops-part1-emotive-tts-promotion.bat",\n',
    "package-promotion-command",
  );
}

function desiredOutputs() {
  const manifest = approvedManifestSource();
  const prologueVoice = prologueVoiceSource();
  const screen = promotePrologueScreen(read("apps/part1/src/screens/PrologueScreen.tsx"));
  const voiceAudit = promoteVoiceAudit(read("scripts/audit-part1-voice-direction.mjs"));
  const cinematicAudit = promoteCinematicAudit(read("scripts/audit-part1-cinematic-prologue.mjs"));
  const outputs = new Map([
    ["apps/part1/src/content/approvedVoiceManifest.ts", Buffer.from(manifest, "utf8")],
    ["apps/part1/src/utils/prologueVoice.ts", Buffer.from(prologueVoice, "utf8")],
    ["apps/part1/src/screens/PrologueScreen.tsx", Buffer.from(screen, "utf8")],
    ["scripts/audit-part1-voice-direction.mjs", Buffer.from(voiceAudit, "utf8")],
    ["scripts/audit-part1-cinematic-prologue.mjs", Buffer.from(cinematicAudit, "utf8")],
    ["scripts/templates/part1-voice-direction/approvedVoiceManifest.ts", Buffer.from(manifest, "utf8")],
    ["scripts/templates/part1-cinematic-prologue/prologueVoice.ts", Buffer.from(prologueVoice, "utf8")],
    ["scripts/templates/part1-cinematic-prologue/PrologueScreen.tsx", Buffer.from(screen, "utf8")],
    ["scripts/templates/part1-cinematic-prologue/audit-part1-cinematic-prologue.mjs", Buffer.from(cinematicAudit, "utf8")],
    ["scripts/templates/part1-video-free-cinematic/PrologueScreen.tsx", Buffer.from(screen, "utf8")],
    ["scripts/templates/part1-video-free-cinematic/audit-part1-cinematic-prologue.mjs", Buffer.from(cinematicAudit, "utf8")],
    ["package.json", Buffer.from(promotePackage(read("package.json")), "utf8")],
  ]);
  outputs.set(RUNTIME_RELATIVE, readBytes(CANDIDATE));
  if (outputs.size !== TARGETS.length) throw new Error(`output_count_failed:${outputs.size}:${TARGETS.length}`);
  return outputs;
}

function currentFingerprint() {
  const status = spawnSync("git", ["status", "--porcelain=v1", "--untracked-files=all"], { cwd: REPO_ROOT, encoding: "utf8", windowsHide: true });
  if (status.status !== 0) throw new Error(`git_status_failed:${status.stderr}`);
  const rows = status.stdout.split(/\r?\n/u).filter(Boolean);
  const readGit = (gitArgs) => {
    const result = spawnSync("git", gitArgs, { cwd: REPO_ROOT, encoding: "utf8", windowsHide: true });
    if (result.status !== 0) throw new Error(`git_failed:${gitArgs.join(" ")}:${result.stderr}`);
    return result.stdout.trim();
  };
  return {
    branch: readGit(["branch", "--show-current"]),
    head: readGit(["rev-parse", "HEAD"]),
    tracked: rows.filter((row) => !row.startsWith("??")).length,
    untracked: rows.filter((row) => row.startsWith("??")).length,
    total: rows.length,
    status_sha256: sha256(Buffer.from(rows.join("\n"), "utf8")),
  };
}

function fileRow(relativePath) {
  const absolutePath = fixedRepoPath(relativePath);
  if (!fs.existsSync(absolutePath)) return { relative_path: relativePath, state: "missing", bytes: 0, sha256: null };
  const bytes = readBytes(absolutePath);
  return { relative_path: relativePath, state: "present", bytes: bytes.byteLength, sha256: sha256(bytes) };
}

function validateFixedInputs() {
  if (!BACKUP_ROOT.startsWith(String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-14\p1-emotive-tts-promotion`)) throw new Error("backup_boundary_failed");
  if (new Set(TARGETS).size !== TARGETS.length) throw new Error("duplicate_target");
  if (sha256(Buffer.from(TRANSCRIPT, "utf8")) !== TRANSCRIPT_SHA256) throw new Error("transcript_hash_failed");
  const candidate = readBytes(CANDIDATE);
  if (candidate.byteLength !== CANDIDATE_BYTES || sha256(candidate) !== CANDIDATE_SHA256) throw new Error("candidate_drift");
  const reference = readBytes(REFERENCE);
  if (sha256(reference) !== REFERENCE_SHA256) throw new Error("reference_drift");
  const runtime = fileRow(RUNTIME_RELATIVE);
  const prechange = runtime.bytes === PRECHANGE_RUNTIME_BYTES && runtime.sha256 === PRECHANGE_RUNTIME_SHA256;
  const promoted = runtime.bytes === CANDIDATE_BYTES && runtime.sha256 === CANDIDATE_SHA256;
  if (!prechange && !promoted) throw new Error(`runtime_drift:${runtime.bytes}:${runtime.sha256}`);
  return { candidate: { path: CANDIDATE, bytes: candidate.byteLength, sha256: sha256(candidate) }, reference: { path: REFERENCE, bytes: reference.byteLength, sha256: sha256(reference) }, runtime, runtime_state: promoted ? "already-promoted" : "prechange-authority" };
}

function buildPlan() {
  const fixed = validateFixedInputs();
  const outputs = desiredOutputs();
  return {
    schema: "donggrol.p1_emotive_tts_promotion.v1",
    mode: SELF_TEST ? "self-test" : APPLY ? "apply" : "plan",
    approval_id: "APR-P1-EMOTIVE-TTS-PROMOTE-003",
    generated_at_utc: new Date().toISOString(),
    repo_root: REPO_ROOT,
    backup_root: BACKUP_ROOT,
    fingerprint: currentFingerprint(),
    ...fixed,
    transcript: { text: TRANSCRIPT, sha256: TRANSCRIPT_SHA256, verification: "user-human-listening", automatic_asr_exact: false },
    rights: { yoon_haein_reference_commercial_runtime_use_confirmed_by_user: true },
    targets: TARGETS.map(fileRow),
    desired: TARGETS.map((relativePath) => ({ relative_path: relativePath, bytes: outputs.get(relativePath).byteLength, sha256: sha256(outputs.get(relativePath)) })),
    required_flags: ["--apply", "--confirm-p1-emotive-tts-promotion", "--confirm-medium-v003-runtime-promotion", "--confirm-yoon-haein-commercial-rights"],
    excluded: ["tts-regeneration", "other-candidate-promotion", "script-change", "P2-P4", "Toss", "Cloudflare-mutation", "deploy", "git", "delete", "cleanup"],
    writes_performed: false,
  };
}

function writeBackup(plan) {
  const attemptId = `${new Date().toISOString().replace(/[-:.TZ]/gu, "").slice(0, 17)}-${crypto.randomBytes(4).toString("hex")}`;
  const attemptRoot = path.resolve(BACKUP_ROOT, attemptId);
  if (!attemptRoot.startsWith(`${path.resolve(BACKUP_ROOT)}${path.sep}`)) throw new Error("attempt_boundary_failed");
  fs.mkdirSync(BACKUP_ROOT, { recursive: true });
  fs.mkdirSync(attemptRoot, { recursive: false });
  for (const row of plan.targets) {
    if (row.state !== "present") continue;
    const source = fixedRepoPath(row.relative_path);
    const destination = path.resolve(attemptRoot, "files", ...row.relative_path.split("/"));
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(source, destination, fs.constants.COPYFILE_EXCL);
    const copy = readBytes(destination);
    if (copy.byteLength !== row.bytes || sha256(copy) !== row.sha256) throw new Error(`backup_readback_failed:${row.relative_path}`);
  }
  const manifestPath = path.resolve(attemptRoot, "manifest.json");
  const manifest = { ...plan, mode: "backup-complete", attempt_id: attemptId, attempt_root: attemptRoot, backup_completed_at_utc: new Date().toISOString() };
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
  return { attempt_id: attemptId, attempt_root: attemptRoot, manifest_path: manifestPath, manifest_sha256: sha256(readBytes(manifestPath)) };
}

function replaceAtomic(target, bytes, attemptId) {
  const temporary = `${target}.codex-${attemptId}.tmp`;
  if (fs.existsSync(temporary)) throw new Error(`temporary_exists:${temporary}`);
  fs.writeFileSync(temporary, bytes, { flag: "wx" });
  const staged = readBytes(temporary);
  if (staged.byteLength !== bytes.byteLength || sha256(staged) !== sha256(bytes)) throw new Error(`staging_readback_failed:${target}`);
  fs.renameSync(temporary, target);
  const observed = readBytes(target);
  if (observed.byteLength !== bytes.byteLength || sha256(observed) !== sha256(bytes)) throw new Error(`write_readback_failed:${target}`);
}

function applyPromotion(plan, backup) {
  const outputs = desiredOutputs();
  for (const relativePath of TEXT_TARGETS) replaceAtomic(fixedRepoPath(relativePath), outputs.get(relativePath), backup.attempt_id);
  replaceAtomic(fixedRepoPath(RUNTIME_RELATIVE), outputs.get(RUNTIME_RELATIVE), backup.attempt_id);
  const after = TARGETS.map(fileRow);
  for (const desired of plan.desired) {
    const observed = after.find((row) => row.relative_path === desired.relative_path);
    if (!observed || observed.bytes !== desired.bytes || observed.sha256 !== desired.sha256) throw new Error(`post_apply_mismatch:${desired.relative_path}`);
  }
  const result = { ...plan, mode: "apply", writes_performed: true, backup, completed_at_utc: new Date().toISOString(), after };
  const resultPath = path.resolve(backup.attempt_root, "promotion-result.json");
  fs.writeFileSync(resultPath, `${JSON.stringify(result, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
  return { ...result, result_path: resultPath, result_sha256: sha256(readBytes(resultPath)) };
}

try {
  if (SELF_TEST && (APPLY || CONFIRM_PROMOTION || CONFIRM_MEDIUM || CONFIRM_RIGHTS)) throw new Error("self_test_must_be_read_only");
  if (APPLY) {
    const missing = [
      ["--confirm-p1-emotive-tts-promotion", CONFIRM_PROMOTION],
      ["--confirm-medium-v003-runtime-promotion", CONFIRM_MEDIUM],
      ["--confirm-yoon-haein-commercial-rights", CONFIRM_RIGHTS],
    ].filter(([, enabled]) => !enabled).map(([flag]) => flag);
    if (missing.length > 0) throw new Error(`missing_confirmation:${missing.join(",")}`);
  }
  const plan = buildPlan();
  if (SELF_TEST) {
    process.stdout.write(`${JSON.stringify({ ...plan, pass: true, checks: ["fixed-paths", "exact-candidate", "runtime-authority", "reference-hash", "transcript-hash", "desired-output-closure"], writes_performed: false }, null, 2)}\n`);
  } else if (!APPLY) {
    process.stdout.write(`${JSON.stringify(plan, null, 2)}\n`);
  } else {
    const backup = writeBackup(plan);
    process.stdout.write(`${JSON.stringify(applyPromotion(plan, backup), null, 2)}\n`);
  }
} catch (error) {
  process.stderr.write(`${JSON.stringify({ pass: false, phase: APPLY ? "failed-closed committed-or-prechange" : "failed-closed-preflight", error: error instanceof Error ? error.message : String(error), writes_requested: APPLY }, null, 2)}\n`);
  process.exitCode = 1;
}
