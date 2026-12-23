#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-14\\p1-emotive-tts-lifecycle";
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-emotive-tts-lifecycle");
if (APPLY !== CONFIRMED) throw new Error("apply_requires_exact_confirmation");

const TARGETS = [
  "apps/part1/src/screens/PrologueScreen.tsx",
  "scripts/audit-part1-voice-direction.mjs",
  "scripts/audit-part1-cinematic-prologue.mjs",
  "scripts/templates/part1-cinematic-prologue/PrologueScreen.tsx",
  "scripts/templates/part1-cinematic-prologue/audit-part1-cinematic-prologue.mjs",
  "scripts/templates/part1-video-free-cinematic/PrologueScreen.tsx",
  "scripts/templates/part1-video-free-cinematic/audit-part1-cinematic-prologue.mjs",
  "scripts/qa-part1-cinematic-prologue-browser.mjs",
  "scripts/templates/part1-video-free-cinematic/qa-part1-cinematic-prologue-browser.mjs",
  "package.json",
];

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const attemptId = () => `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;

function replaceOnceOrApplied(source, before, after, label) {
  if (source.includes(after)) return source;
  const count = source.split(before).length - 1;
  if (count !== 1) throw new Error(`authority_drift:${label}:${count}`);
  return source.replace(before, after);
}

function transformScreen(source) {
  let next = replaceOnceOrApplied(
    source,
    `  playFrameCue,
  playSignalBurst,
  primeAudioForInitialUserGesture,
  startEmergencyHum,`,
    `  pauseAudioForPageLifecycle,
  playFrameCue,
  playSignalBurst,
  primeAudioForInitialUserGesture,
  resumeAudioAfterUserGesture,
  startEmergencyHum,
  stopActiveVoiceLine,`,
    "screen-audio-imports",
  );
  next = replaceOnceOrApplied(
    next,
    `  const showMission = React.useCallback(() => {
    if (transitionLockRef.current) return;
    transitionLockRef.current = true;`,
    `  const showMission = React.useCallback(() => {
    if (transitionLockRef.current) return;
    transitionLockRef.current = true;
    stopActiveVoiceLine("prologue-mission");`,
    "screen-mission-stop",
  );
  next = replaceOnceOrApplied(
    next,
    `  React.useEffect(() => {
    const handleVisibilityChange = () => setDocumentHidden(document.hidden);
    document.addEventListener("visibilitychange", handleVisibilityChange);`,
    `  React.useEffect(() => {
    const handleVisibilityChange = () => {
      setDocumentHidden(document.hidden);
      if (document.hidden) setUserPaused(true);
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);`,
    "screen-visibility-pause",
  );
  next = replaceOnceOrApplied(
    next,
    `  React.useEffect(() => () => {
    if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
  }, []);`,
    `  React.useEffect(() => () => {
    if (exitTimerRef.current !== null) window.clearTimeout(exitTimerRef.current);
    stopActiveVoiceLine("prologue-unmount");
  }, []);`,
    "screen-unmount-stop",
  );
  next = replaceOnceOrApplied(
    next,
    `  const togglePlayback = () => {
    setUserPaused((paused) => !paused);
  };`,
    `  const togglePlayback = React.useCallback(async () => {
    if (!userPaused) {
      pauseAudioForPageLifecycle("prologue-user-pause");
      setUserPaused(true);
      return;
    }
    await resumeAudioAfterUserGesture();
    setUserPaused(false);
  }, [userPaused]);`,
    "screen-pause-resume",
  );
  next = replaceOnceOrApplied(
    next,
    `  const enterBriefing = () => {
    if (exitedRef.current) return;
    exitedRef.current = true;`,
    `  const enterBriefing = () => {
    if (exitedRef.current) return;
    exitedRef.current = true;
    stopActiveVoiceLine("prologue-briefing");
    void resumeAudioAfterUserGesture();`,
    "screen-briefing-stop",
  );
  next = replaceOnceOrApplied(
    next,
    `  const replaySequence = () => {
    playCh01PrologueVoice();`,
    `  const replaySequence = () => {
    void resumeAudioAfterUserGesture();
    playCh01PrologueVoice();`,
    "screen-replay-resume",
  );
  next = replaceOnceOrApplied(
    next,
    `      if (sequenceState === "playing") {
        if (userPaused) setUserPaused(false);
        else handleAdvance();
      }`,
    `      if (sequenceState === "playing") {
        if (userPaused) void togglePlayback();
        else handleAdvance();
      }`,
    "screen-keyboard-resume",
  );
  next = replaceOnceOrApplied(
    next,
    `  }, [handleAdvance, sequenceState, startSequence, userPaused]);`,
    `  }, [handleAdvance, sequenceState, startSequence, togglePlayback, userPaused]);`,
    "screen-keyboard-dependency",
  );
  return next;
}

function transformVoiceAudit(source) {
  const marker = '  if ((source.prologueScreen.match(/playCh01PrologueVoice\\(\\);/gu) ?? []).length !== 2) failures.push("prologue_playback_binding_count");';
  const replacement = `${marker}
  for (const token of ["pauseAudioForPageLifecycle(\\\"prologue-user-pause\\\")", "await resumeAudioAfterUserGesture()", "stopActiveVoiceLine(\\\"prologue-mission\\\")", "stopActiveVoiceLine(\\\"prologue-briefing\\\")", "stopActiveVoiceLine(\\\"prologue-unmount\\\")", "void resumeAudioAfterUserGesture();"]) {
    if (!source.prologueScreen.includes(token)) failures.push(\`prologue_voice_lifecycle_binding_missing:\${token}\`);
  }`;
  return replaceOnceOrApplied(source, marker, replacement, "voice-audit-lifecycle");
}

function transformCinematicAudit(source) {
  let next = replaceOnceOrApplied(
    source,
    '    "role=\\"progressbar\\"",\n',
    '    "role=\\"progressbar\\"",\n    "pauseAudioForPageLifecycle(\\\"prologue-user-pause\\\")",\n    "await resumeAudioAfterUserGesture()",\n    "stopActiveVoiceLine(\\\"prologue-mission\\\")",\n    "stopActiveVoiceLine(\\\"prologue-briefing\\\")",\n    "stopActiveVoiceLine(\\\"prologue-unmount\\\")",\n    "void resumeAudioAfterUserGesture();",\n',
    "cinematic-screen-lifecycle-tokens",
  );
  next = replaceOnceOrApplied(
    next,
    'for (const token of ["--self-test-forbidden", "--self-test-missing-skip", "--self-test-missing-playback", "--self-test-injected-video"])',
    'for (const token of ["--self-test-forbidden", "--self-test-missing-skip", "--self-test-missing-playback", "--self-test-missing-voice-lifecycle", "--self-test-injected-video"])',
    "cinematic-negative-command",
  );
  const injectedMarker = 'if (process.argv.includes("--self-test-injected-video")) {';
  const negative = `if (process.argv.includes("--self-test-missing-voice-lifecycle")) {
  const result = audit({ ...sources, screen: sources.screen.replaceAll("pauseAudioForPageLifecycle(\\\"prologue-user-pause\\\")", "removed-voice-pause") });
  if (!result.failures.some((failure) => failure.includes("prologue-user-pause"))) throw new Error("negative_test_failed:missing_voice_lifecycle");
  console.log("[P1 cinematic prologue] PASS negative=missing-voice-lifecycle");
  process.exit(0);
}

${injectedMarker}`;
  return replaceOnceOrApplied(next, injectedMarker, negative, "cinematic-negative-handler");
}

function transformBrowserAudit(source) {
  let next = replaceOnceOrApplied(
    source,
    `  await context.addInitScript(() => {
    localStorage.clear();
    sessionStorage.clear();
  });`,
    `  await context.addInitScript(() => {
    localStorage.clear();
    sessionStorage.clear();
    window.__part1VoiceEvents = [];
    window.addEventListener("part1-audio-state", (event) => {
      const detail = event instanceof CustomEvent ? event.detail : null;
      if (detail?.kind) window.__part1VoiceEvents.push(detail);
    });
  });`,
    "browser-voice-event-capture",
  );
  next = replaceOnceOrApplied(
    next,
    `    await page.locator('[data-prologue-state="playing"]').waitFor();
    await page.waitForTimeout(360);
    const pauseButton`,
    `    await page.locator('[data-prologue-state="playing"]').waitFor();
    await page.waitForTimeout(360);
    const voiceStarted = await page.evaluate(() => ({
      debug: window.__part1AudioDebug ?? null,
      events: window.__part1VoiceEvents ?? [],
    }));
    assert(voiceStarted.debug?.voiceLines === 1, "approved_voice_not_requested_once");
    assert(voiceStarted.events.some((event) => event.kind === "voice-playback-started" && String(event.src ?? "").endsWith("/generated/audio/tts/P1/CH01/FIRST_SCREEN_CH01.mp3")), "approved_voice_start_event_missing");
    const pauseButton`,
    "browser-voice-start",
  );
  next = replaceOnceOrApplied(
    next,
    `    assert(pausedBefore === pausedAfter && pausedCopyBefore === pausedCopyAfter, "pause_did_not_hold_timeline");

    await page.getByRole("button", { name: "계속 재생" }).click();`,
    `    assert(pausedBefore === pausedAfter && pausedCopyBefore === pausedCopyAfter, "pause_did_not_hold_timeline");
    const pausedAudio = await page.evaluate(() => ({ debug: window.__part1AudioDebug ?? null, events: window.__part1VoiceEvents ?? [] }));
    assert(pausedAudio.debug?.requiresUserResume === true, "pause_did_not_require_audio_resume");
    assert(pausedAudio.events.some((event) => event.kind === "lifecycle-paused" && event.reason === "prologue-user-pause"), "pause_audio_event_missing");

    await page.getByRole("button", { name: "계속 재생" }).click();`,
    "browser-pause-audio",
  );
  next = replaceOnceOrApplied(
    next,
    `    const resumedProgress = await page.locator('[role="progressbar"]').getAttribute("aria-valuenow");
    assert(Number(resumedProgress) > Number(pausedAfter), "resume_did_not_continue_timeline");`,
    `    const resumedProgress = await page.locator('[role="progressbar"]').getAttribute("aria-valuenow");
    assert(Number(resumedProgress) > Number(pausedAfter), "resume_did_not_continue_timeline");
    const resumedAudio = await page.evaluate(() => ({ debug: window.__part1AudioDebug ?? null, events: window.__part1VoiceEvents ?? [] }));
    assert(resumedAudio.debug?.requiresUserResume === false, "resume_did_not_restore_audio");
    assert(resumedAudio.events.some((event) => event.kind === "lifecycle-resumed"), "resume_audio_event_missing");`,
    "browser-resume-audio",
  );
  next = replaceOnceOrApplied(
    next,
    `    await setSyntheticVisibility(page, false);
    await page.waitForTimeout(350);
    const visibleAfter = await page.locator('[role="progressbar"]').getAttribute("aria-valuenow");
    assert(Number(visibleAfter) > Number(hiddenAfter), "visible_document_did_not_resume");`,
    `    await setSyntheticVisibility(page, false);
    await page.waitForTimeout(350);
    const visibleBeforeGesture = await page.locator('[role="progressbar"]').getAttribute("aria-valuenow");
    assert(visibleBeforeGesture === hiddenAfter, "visible_document_resumed_without_gesture");
    await page.getByRole("button", { name: "계속 재생" }).click();
    await page.waitForTimeout(350);
    const visibleAfter = await page.locator('[role="progressbar"]').getAttribute("aria-valuenow");
    assert(Number(visibleAfter) > Number(hiddenAfter), "visible_document_did_not_resume_after_gesture");`,
    "browser-visibility-resume",
  );
  next = replaceOnceOrApplied(
    next,
    `    await skipButton.click();
    await page.locator('[data-prologue-state="mission"]').waitFor();
    await page.waitForTimeout(760);`,
    `    await skipButton.click();
    await page.locator('[data-prologue-state="mission"]').waitFor();
    const voiceStopped = await page.evaluate(() => window.__part1VoiceEvents ?? []);
    assert(voiceStopped.some((event) => event.kind === "voice-playback-stopped" && event.reason === "prologue-mission"), "skip_did_not_stop_approved_voice");
    await page.waitForTimeout(760);`,
    "browser-skip-stop",
  );
  return next;
}

function transformPackage(source) {
  let parsed;
  try { parsed = JSON.parse(source); } catch { throw new Error("package_json_parse_failed"); }
  const command = String(parsed.scripts?.["qa:part1:cinematic-prologue"] ?? "");
  if (!command.includes("--self-test-missing-voice-lifecycle")) {
    const needle = " && node scripts/audit-part1-cinematic-prologue.mjs --self-test-injected-video";
    if (!command.includes(needle)) throw new Error("authority_drift:package-cinematic-command");
    parsed.scripts["qa:part1:cinematic-prologue"] = command.replace(
      needle,
      " && node scripts/audit-part1-cinematic-prologue.mjs --self-test-missing-voice-lifecycle && node scripts/audit-part1-cinematic-prologue.mjs --self-test-injected-video",
    );
  }
  parsed.scripts["ops:part1:emotive-tts-lifecycle"] = "scripts\\ops-part1-emotive-tts-lifecycle.bat";
  return `${JSON.stringify(parsed, null, 2)}\n`;
}

const transforms = new Map([
  ["apps/part1/src/screens/PrologueScreen.tsx", transformScreen],
  ["scripts/audit-part1-voice-direction.mjs", transformVoiceAudit],
  ["scripts/audit-part1-cinematic-prologue.mjs", transformCinematicAudit],
  ["scripts/templates/part1-cinematic-prologue/PrologueScreen.tsx", transformScreen],
  ["scripts/templates/part1-cinematic-prologue/audit-part1-cinematic-prologue.mjs", transformCinematicAudit],
  ["scripts/templates/part1-video-free-cinematic/PrologueScreen.tsx", transformScreen],
  ["scripts/templates/part1-video-free-cinematic/audit-part1-cinematic-prologue.mjs", transformCinematicAudit],
  ["scripts/qa-part1-cinematic-prologue-browser.mjs", transformBrowserAudit],
  ["scripts/templates/part1-video-free-cinematic/qa-part1-cinematic-prologue-browser.mjs", transformBrowserAudit],
  ["package.json", transformPackage],
]);

const rows = [];
for (const relative of TARGETS) {
  const absolute = path.join(ROOT, relative);
  const before = await readFile(absolute);
  const transform = transforms.get(relative);
  if (!transform) throw new Error(`missing_transform:${relative}`);
  const after = Buffer.from(transform(before.toString("utf8")), "utf8");
  rows.push({ relative, absolute, before, after, beforeSha256: sha256(before), afterSha256: sha256(after), changed: !before.equals(after) });
}

const report = {
  schema: "donggrol.p1_emotive_tts_lifecycle.v1",
  mode: APPLY ? "apply" : "plan",
  pass: true,
  targetCount: rows.length,
  changedCount: rows.filter((row) => row.changed).length,
  backupDir: null,
  files: rows.map((row) => ({ relative: row.relative, beforeBytes: row.before.length, beforeSha256: row.beforeSha256, afterBytes: row.after.length, afterSha256: row.afterSha256, changed: row.changed })),
};

if (APPLY) {
  const backupDir = path.join(BACKUP_ROOT, attemptId());
  await mkdir(path.join(backupDir, "files"), { recursive: true });
  for (const row of rows) {
    const backup = path.join(backupDir, "files", ...row.relative.split("/"));
    await mkdir(path.dirname(backup), { recursive: true });
    await copyFile(row.absolute, backup);
    if (sha256(await readFile(backup)) !== row.beforeSha256) throw new Error(`backup_hash_failed:${row.relative}`);
  }
  const manifest = { schema: "donggrol.p1_emotive_tts_lifecycle_backup.v1", createdAt: new Date().toISOString(), repo: ROOT, files: rows.map((row) => ({ relative: row.relative, bytes: row.before.length, sha256: row.beforeSha256 })) };
  await writeFile(path.join(backupDir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  for (const row of rows.filter((entry) => entry.changed)) {
    await writeFile(row.absolute, row.after);
    if (sha256(await readFile(row.absolute)) !== row.afterSha256) throw new Error(`postwrite_hash_failed:${row.relative}`);
  }
  report.backupDir = backupDir;
  report.manifestSha256 = sha256(await readFile(path.join(backupDir, "manifest.json")));
}

console.log(JSON.stringify(report, null, 2));
