import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";

const repoRoot = path.resolve(import.meta.dirname, "..");
const backupRoot = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-14\\p1-voice-direction";
const targets = [
  "apps/part1/src/screens/BriefingScreen.tsx",
  "apps/part1/src/screens/EventScreen.tsx",
  "apps/part1/src/utils/narration.ts",
  "apps/part1/src/utils/audio.ts",
  "apps/part1/src/content/approvedVoiceManifest.ts",
  "docs/ops/PART1_EMOTIVE_VOICE_DIRECTION_PLAN.md",
  "scripts/audit-part1-voice-direction.mjs",
  "scripts/templates/part1-voice-direction/approvedVoiceManifest.ts",
  "scripts/ops-part1-voice-direction.mjs",
  "scripts/ops-part1-voice-direction.bat",
  "package.json",
];

const args = new Set(process.argv.slice(2));
const apply = args.has("--apply");
const confirmed = args.has("--confirm-part1-voice-direction");
const selfTest = args.has("--self-test");

function sha256(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function currentFingerprint() {
  const result = spawnSync("git", ["status", "--porcelain=v1"], { cwd: repoRoot, encoding: "utf8" });
  if (result.status !== 0) throw new Error(`git_status_failed:${result.stderr}`);
  const rows = result.stdout.split(/\r?\n/u).filter(Boolean);
  return {
    branch: spawnSync("git", ["branch", "--show-current"], { cwd: repoRoot, encoding: "utf8" }).stdout.trim(),
    head: spawnSync("git", ["rev-parse", "HEAD"], { cwd: repoRoot, encoding: "utf8" }).stdout.trim(),
    entries: rows.length,
    tracked: rows.filter((row) => !row.startsWith("??")).length,
    untracked: rows.filter((row) => row.startsWith("??")).length,
    digest: sha256(Buffer.from(rows.join("\n"), "utf8")),
  };
}

function targetRows() {
  return targets.map((relativePath) => {
    const absolutePath = path.resolve(repoRoot, relativePath);
    if (!absolutePath.startsWith(`${repoRoot}${path.sep}`)) throw new Error(`path_boundary_failed:${relativePath}`);
    if (!fs.existsSync(absolutePath)) return { relative_path: relativePath, state: "missing" };
    const buffer = fs.readFileSync(absolutePath);
    return { relative_path: relativePath, state: "present", bytes: buffer.length, sha256: sha256(buffer) };
  });
}

function writeBackup() {
  const attemptId = `${new Date().toISOString().replace(/[-:.TZ]/gu, "").slice(0, 17)}-${crypto.randomBytes(4).toString("hex")}`;
  const attemptRoot = path.join(backupRoot, "prechange", attemptId);
  fs.mkdirSync(attemptRoot, { recursive: true });
  const rows = targetRows();
  for (const row of rows) {
    if (row.state !== "present") continue;
    const source = path.resolve(repoRoot, row.relative_path);
    const destination = path.resolve(attemptRoot, row.relative_path);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(source, destination, fs.constants.COPYFILE_EXCL);
    const copy = fs.readFileSync(destination);
    if (copy.length !== row.bytes || sha256(copy) !== row.sha256) throw new Error(`backup_readback_failed:${row.relative_path}`);
  }
  const manifest = {
    schema: "donggrol.p1.voice_direction_backup.v1",
    attempt_id: attemptId,
    created_at_utc: new Date().toISOString(),
    repo_root: repoRoot,
    fingerprint: currentFingerprint(),
    targets: rows,
    writes_performed: true,
  };
  const manifestPath = path.join(attemptRoot, "manifest.json");
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  return { ...manifest, attempt_root: attemptRoot, manifest_sha256: sha256(fs.readFileSync(manifestPath)) };
}

function replaceOnce(source, before, after, label) {
  const count = source.split(before).length - 1;
  if (count !== 1) throw new Error(`replace_contract_failed:${label}:count=${count}`);
  return source.replace(before, after);
}

function replaceOnceOrKeep(source, before, after, label) {
  if (after.length > 0 && source.includes(after)) return source;
  if (after.length === 0 && !source.includes(before)) return source;
  return replaceOnce(source, before, after, label);
}

function applyFoundation() {
  const briefingPath = path.join(repoRoot, "apps/part1/src/screens/BriefingScreen.tsx");
  let briefing = fs.readFileSync(briefingPath, "utf8");
  briefing = replaceOnceOrKeep(
    briefing,
    'import { playSignalBurst, playVoiceLine, startEmergencyHum, unlockAudio } from "../utils/audio";',
    'import { playSignalBurst, startEmergencyHum, unlockAudio } from "../utils/audio";',
    "briefing-audio-import",
  );
  briefing = replaceOnceOrKeep(
    briefing,
    '\nconst CH_INTRO_VOICE: Record<string, string> = {\n  CH01: "/generated/audio/tts/P1/CH01/FIRST_SCREEN_CH01.mp3",\n};\n',
    "",
    "briefing-rejected-voice-map",
  );
  briefing = replaceOnceOrKeep(
    briefing,
    '    const introVoice = CH_INTRO_VOICE[chapter.chapter_id];\n    if (introVoice) {\n      playVoiceLine(introVoice, 0.9);\n    }\n',
    "",
    "briefing-rejected-voice-playback",
  );
  fs.writeFileSync(briefingPath, briefing, "utf8");

  const eventPath = path.join(repoRoot, "apps/part1/src/screens/EventScreen.tsx");
  let event = fs.readFileSync(eventPath, "utf8");
  event = replaceOnceOrKeep(
    event,
    'import { resolvePart1RuntimeAssetUrl } from "@donggrol/app-runtime";\n',
    'import { resolvePart1RuntimeAssetUrl } from "@donggrol/app-runtime";\nimport { approvedVoiceCueForEvent } from "../content/approvedVoiceManifest";\n',
    "event-manifest-import",
  );
  if (event.includes("const RENEWED_PART1_VOICE_READY = false;\n")) {
    event = replaceOnce(event, "const RENEWED_PART1_VOICE_READY = false;\n", "", "event-global-switch");
  }
  event = replaceOnceOrKeep(
    event,
    'function eventVoiceLine(chapterId: string | null | undefined, eventId: string | null | undefined): string | null {\n  // Runtime MP3s stay disabled until the renewed Part 1 script is regenerated, audited, and approved.\n  if (!RENEWED_PART1_VOICE_READY) return null;\n  if (!chapterId || !eventId) return null;\n  return `/generated/audio/tts/P1/${chapterId}/${eventId}.mp3`;\n}\n',
    'function eventVoiceLine(chapterId: string | null | undefined, eventId: string | null | undefined): string | null {\n  if (!chapterId || !eventId) return null;\n  const cue = approvedVoiceCueForEvent(eventId);\n  return cue?.runtimePath ?? null;\n}\n',
    "event-exact-manifest-lookup",
  );
  event = replaceOnceOrKeep(
    event,
    '      voiceLine: string | null;\n      narrationTextLength: number;',
    '      voiceId: string | null;\n      voiceLine: string | null;\n      narrationTextLength: number;',
    "event-debug-voice-id",
  );
  event = replaceOnceOrKeep(
    event,
    'function eventVoiceLine(chapterId: string | null | undefined, eventId: string | null | undefined): string | null {\n  if (!chapterId || !eventId) return null;\n  const cue = approvedVoiceCueForEvent(eventId);\n  return cue?.runtimePath ?? null;\n}\n',
    '',
    "event-remove-path-only-helper",
  );
  event = replaceOnceOrKeep(
    event,
    '  const voiceLine = eventVoiceLine(currentChapterId, event?.event_id);\n  const narration = React.useMemo(() => eventNarrationText(event), [event]);',
    '  const voiceCue = approvedVoiceCueForEvent(event?.event_id);\n  const voiceLine = voiceCue?.runtimePath ?? null;\n  const narration = React.useMemo(() => eventNarrationText(event), [event]);\n  const narrationText = voiceCue?.transcript ?? narration.text;',
    "event-approved-cue-contract",
  );
  event = replaceOnceOrKeep(
    event,
    '        voiceLine,\n        narrationTextLength: narration.text.length,',
    '        voiceId: voiceCue?.voiceId ?? null,\n        voiceLine,\n        narrationTextLength: narrationText.length,',
    "event-debug-approved-cue",
  );
  event = replaceOnceOrKeep(
    event,
    '    playAuthoredOrBrowserTts(voiceLine, narration.text, {',
    '    playAuthoredOrBrowserTts(voiceLine, narrationText, {',
    "event-approved-transcript-playback",
  );
  event = replaceOnceOrKeep(
    event,
    '  }, [currentChapterId, event?.event_id, event?.event_type, event?.presentation?.music_key, voiceLine, narration.text, narration.mood]);',
    '  }, [currentChapterId, event?.event_id, event?.event_type, event?.presentation?.music_key, voiceCue?.voiceId, voiceLine, narrationText, narration.mood]);',
    "event-approved-transcript-dependencies",
  );
  fs.writeFileSync(eventPath, event, "utf8");

  const templatePath = path.join(repoRoot, "scripts/templates/part1-voice-direction/approvedVoiceManifest.ts");
  const manifestPath = path.join(repoRoot, "apps/part1/src/content/approvedVoiceManifest.ts");
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  fs.copyFileSync(templatePath, manifestPath);

  const packagePath = path.join(repoRoot, "package.json");
  const packageJson = JSON.parse(fs.readFileSync(packagePath, "utf8"));
  packageJson.scripts["ops:part1:voice-direction"] = "scripts\\ops-part1-voice-direction.bat";
  packageJson.scripts["qa:part1:voice-direction"] = "node scripts/audit-part1-voice-direction.mjs && node scripts/audit-part1-voice-direction.mjs --self-test-unapproved && node scripts/audit-part1-voice-direction.mjs --self-test-inferred";
  packageJson.scripts["qa:part1:content-guard"] = packageJson.scripts["qa:part1:content-guard"].includes("qa:part1:voice-direction")
    ? packageJson.scripts["qa:part1:content-guard"]
    : `${packageJson.scripts["qa:part1:content-guard"]} && npm run qa:part1:voice-direction`;
  fs.writeFileSync(packagePath, `${JSON.stringify(packageJson, null, 2)}\n`, "utf8");

  return targetRows();
}

function plan() {
  return {
    schema: "donggrol.p1.voice_direction_ops.v1",
    mode: selfTest ? "self-test" : apply ? "apply" : "plan",
    repo_root: repoRoot,
    backup_root: backupRoot,
    fingerprint: currentFingerprint(),
    targets: targetRows(),
    required_flags: ["--apply", "--confirm-part1-voice-direction"],
    excluded: ["audio-generation", "audio-promotion", "P2-P4", "Toss", "Cloudflare", "git", "delete", "deploy"],
    writes_performed: false,
  };
}

try {
  if (selfTest && (apply || confirmed)) throw new Error("self_test_must_be_read_only");
  if (apply && !confirmed) throw new Error("missing_confirmation:--confirm-part1-voice-direction");
  const output = apply
    ? (() => {
        const before = plan();
        const backup = writeBackup();
        const appliedTargets = applyFoundation();
        return { ...before, backup, applied_targets: appliedTargets, writes_performed: true };
      })()
    : plan();
  process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
} catch (error) {
  process.stderr.write(`${JSON.stringify({ pass: false, error: error instanceof Error ? error.message : String(error) })}\n`);
  process.exitCode = 1;
}
