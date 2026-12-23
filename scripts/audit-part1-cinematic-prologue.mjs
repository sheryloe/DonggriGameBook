#!/usr/bin/env node
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const paths = {
  sequence: resolve(ROOT, "apps/part1/src/content/prologueSequence.ts"),
  screen: resolve(ROOT, "apps/part1/src/screens/PrologueScreen.tsx"),
  voice: resolve(ROOT, "apps/part1/src/utils/prologueVoice.ts"),
  voiceManifest: resolve(ROOT, "apps/part1/src/content/approvedVoiceManifest.json"),
  voiceAsset: resolve(ROOT, "public/generated/audio/tts/P1/CH01/FIRST_SCREEN_CH01.mp3"),
  app: resolve(ROOT, "apps/part1/src/App.tsx"),
  css: resolve(ROOT, "apps/part1/src/index.css"),
  package: resolve(ROOT, "package.json"),
};

// 2026-09-15 (APR-DGB-QUEST-018 lane 5, A-08): beat 'line' title keeps 윤해인 in the field; re-pinned from the measured projection.
// 2026-10-12 L3 (user choice 「모순을 드러내기」): beat "call" body gained the day-214 hook line.
// 2026-10-13 r133 (user rule: no AI-sounding text): beat "cost" title/body rewritten as plain lines.
// 2026-12-23 r276 (user-approved): last beat names the two places, the edit room and the flooded archive.
const EXPECTED_COPY_SHA256 = "bf4ed9f22d0fafbeb9bef5db61c861b8017f70e24d29459b4039e1522af8e360";
const EXPECTED_VOICE_ID = "p1_ch01_prologue_yoon_haein_cosyvoice3_medium_v003";
const EXPECTED_VOICE_BYTES = 100652;
const EXPECTED_VOICE_SHA256 = "40a747ba4c3dd7d57e0f6d62b63258c1344bcf12cd2b114e33dc16cfba0ece81";
const EXPECTED_VOICE_DURATION_MS = 6264;
const EXPECTED_MOBILE_TIMELINE_MS = 21600;
// 2026-10-03 art batch2: the four prologue stills were repainted in the cold oil set (same paths and sizes); re-pinned.
const EXPECTED_STILLS = Object.freeze([
  {
    id: "city",
    path: "/generated/images/teaser_ch01_entry.webp",
    bytes: 122178,
    sha256: "9067b84de3ebbb701f6e5cf8b0b9255689533f3fd9d8a2d28f5229a04b4da411",
  },
  {
    id: "call",
    path: "/generated/images/teaser_ch01_pressure.webp",
    bytes: 130450,
    sha256: "81adff25b41e5f85f3165bc209f24c263881606eb385ac25e3b406c4f3c63145",
  },
  {
    id: "line",
    path: "/generated/images/bg_ch01_yeouido_ash_primary.webp",
    bytes: 137434,
    sha256: "2b44f3fc81378acc8ebc675a2b031c68425670c8a2cff134a78b4ed4dd6b5a20",
  },
  {
    id: "cost",
    path: "/generated/images/teaser_ch01_preclimax.webp",
    bytes: 208168,
    sha256: "2a3b3764734d89f0a99aafb1a278fc96aee7af987520f5b232845b92325e45bd",
  },
]);
const FORBIDDEN_REVEALS = [
  "독도 인증값",
  "접근 인증",
  "identity_auth",
  "health_clear",
  "route_code",
  "capacity_slot",
  "C.M.",
  "차문식",
  "ARK-P",
];

function read(path) {
  return readFileSync(path, "utf8");
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function extractCopyProjection(sequence) {
  return [...sequence.matchAll(/id: "(city|call|line|cost)",[\s\S]*?title: "([^"]+)",\s*body: "([^"]+)",/gu)]
    .map((match) => ({ id: match[1], title: match[2], body: match[3] }));
}

function audit(sources) {
  const failures = [];
  const copyProjection = extractCopyProjection(sources.sequence);
  const copySha256 = sha256(JSON.stringify(copyProjection));
  if (copyProjection.length !== 4) failures.push(`beat_count:${copyProjection.length}`);
  if (copySha256 !== EXPECTED_COPY_SHA256) failures.push(`canon_copy_drift:${copySha256}`);

  const durations = [...sources.sequence.matchAll(/durationMs: (\d+)/gu)].map((match) => Number(match[1]));
  const totalDuration = durations.reduce((total, duration) => total + duration, 0);
  if (durations.length !== 4 || totalDuration !== EXPECTED_MOBILE_TIMELINE_MS) failures.push(`timeline:${totalDuration}`);
  if (durations[0] < EXPECTED_VOICE_DURATION_MS || durations[0] - EXPECTED_VOICE_DURATION_MS > 500) failures.push(`voice_tail:${durations[0]}`);
  if (totalDuration < 20000 || totalDuration > 22000) failures.push(`mobile_timeline_range:${totalDuration}`);

  const authoredSequence = sources.sequence.split("export const PROLOGUE_FORBIDDEN_REVEALS")[0];
  const authoredSurface = `${authoredSequence}\n${sources.screen}`;
  for (const term of FORBIDDEN_REVEALS) {
    if (authoredSurface.includes(term)) {
      failures.push(`forbidden_reveal:${term}`);
    }
  }
  if (!sources.sequence.includes("서지훈") || sources.sequence.includes("서지완")) failures.push("protagonist_authority");
  if (/<video\b|\.(?:mp4|webm|mov|mkv|gif)(?:[?"'])/iu.test(authoredSurface)) failures.push("unapproved_motion_media");

  const videoSlots = sources.sequence.match(/videoSlot: \{ id: "[^"]+", src: null \}/gu) ?? [];
  if (videoSlots.length !== 4) failures.push(`video_slots_not_closed:${videoSlots.length}`);

  const authoredPaths = [...sources.sequence.matchAll(/artKey: "([^"]+)",/gu)].map((match) => match[1]);
  if (new Set(authoredPaths).size !== EXPECTED_STILLS.length) failures.push(`distinct_stills:${new Set(authoredPaths).size}`);
  for (const expected of EXPECTED_STILLS) {
    if (!authoredPaths.includes(expected.path)) failures.push(`still_not_authored:${expected.id}`);
    const diskPath = resolve(ROOT, "public", expected.path.replace(/^\//u, ""));
    if (!existsSync(diskPath)) {
      failures.push(`still_missing:${expected.id}`);
      continue;
    }
    const bytes = readFileSync(diskPath);
    if (bytes.byteLength !== expected.bytes) failures.push(`still_bytes:${expected.id}:${bytes.byteLength}`);
    if (sha256(bytes) !== expected.sha256) failures.push(`still_hash:${expected.id}`);
    if (bytes.subarray(0, 4).toString("ascii") !== "RIFF" || bytes.subarray(8, 12).toString("ascii") !== "WEBP") {
      failures.push(`still_magic:${expected.id}`);
    }
  }

  for (const token of [
    "prologue-sequence__skip",
    "prologue-sequence__pause",
    "prologue-sequence__replay",
    "aria-pressed={userPaused}",
    "visibilitychange",
    "documentHidden",
    "usePrefersReducedMotion",
    "transitionLockRef",
    "beatElapsedRef",
    "window.setInterval",
    "window.clearInterval",
    "slice(0, visibleBodyCharacters)",
    "onError={() => markBeatArtFailed(beat.id)}",
    "data-prologue-media=\"still-fallback\"",
    "role=\"progressbar\"",
    "pauseAudioForPageLifecycle(\"prologue-user-pause\")",
    "await resumeAudioAfterUserGesture()",
    "stopActiveVoiceLine(\"prologue-mission\")",
    "stopActiveVoiceLine(\"prologue-briefing\")",
    "stopActiveVoiceLine(\"prologue-unmount\")",
    "void resumeAudioAfterUserGesture();",
    "approvedVoiceCueForPrologueBeat(activeBeat.id)",
    "prologue-sequence__voice-subtitle",
    "aria-label={`${OPERATOR_NAME} 송신 자막`}",
    "aria-live=\"polite\"",
    "{activeVoiceCue.transcript}",
    "formatArchiveTime(PROLOGUE_TOTAL_DURATION_MS)",
  ]) {
    if (!sources.screen.includes(token)) failures.push(`missing_screen_contract:${token}`);
  }

  if ((sources.screen.match(/playCh01PrologueVoice\(\);/gu) ?? []).length !== 3) failures.push("prologue_voice_playback_binding");
  if (!sources.voice.includes("approvedVoiceCueForPrologueBeat")) failures.push("prologue_voice_manifest_lookup");
  if (sources.voice.includes("CH01_PROLOGUE_VOICE_URL")) failures.push("prologue_voice_hardcoded_path");
  let voiceAuthority = null;
  try { voiceAuthority = JSON.parse(sources.voiceManifest); } catch { failures.push("prologue_voice_manifest_json_invalid"); }
  const approvedCues = voiceAuthority?.schema === "donggrol.part1.approved_voice_manifest.v1" && Array.isArray(voiceAuthority.cues) ? voiceAuthority.cues : [];
  const prologueCues = approvedCues.filter((cue) => cue?.function === "prologue" || typeof cue?.prologueBeatId === "string");
  const approvedCue = prologueCues.length === 1 ? prologueCues[0] : null;
  if (prologueCues.length !== 1) failures.push(`prologue_voice_manifest_count:${prologueCues.length}`);
  if (approvedCue?.voiceId !== EXPECTED_VOICE_ID) failures.push("prologue_voice_manifest_voice_id");
  if (approvedCue?.sha256 !== EXPECTED_VOICE_SHA256) failures.push("prologue_voice_manifest_sha256");
  if (approvedCue?.approval?.candidateId !== "medium.v003") failures.push("prologue_voice_manifest_candidate");
  if (approvedCue?.runtimeApproved !== true || approvedCue?.approval?.referenceCommercialRuntimeRightsConfirmed !== true) failures.push("prologue_voice_manifest_approval_or_rights");
  if (!existsSync(paths.voiceAsset)) failures.push("prologue_voice_asset_missing");
  else {
    const voiceBytes = readFileSync(paths.voiceAsset);
    if (voiceBytes.byteLength !== EXPECTED_VOICE_BYTES) failures.push(`prologue_voice_bytes:${voiceBytes.byteLength}`);
    if (sha256(voiceBytes) !== EXPECTED_VOICE_SHA256) failures.push("prologue_voice_hash");
  }

  for (const token of [
    "P1_VIDEO_FREE_CINEMATIC_V2",
    ".prologue-screen--sequence.is-playback-paused",
    "animation-play-state: paused",
    "@media (prefers-reduced-motion: reduce)",
    "@media (max-height: 520px) and (orientation: landscape)",
    "@media (max-width: 640px)",
    "@media (min-width: 901px)",
    "min-height: 44px",
    "100dvh",
    "--mobile-position",
    "prologue-sequence__mission-scroll",
  ]) {
    if (!sources.css.includes(token)) failures.push(`missing_css_contract:${token}`);
  }
  const cinematicCss = sources.css.split("/* P1_VIDEO_FREE_CINEMATIC_V2 */")[1] ?? "";
  if (cinematicCss.includes("transition: width")) failures.push("cinematic_layout_transition");
  if (!cinematicCss.includes("transform: scaleX(var(--progress-scale, 0))")) failures.push("progress_transform_missing");

  if (!sources.app.includes("isCinematicPrologue")) failures.push("app_chrome_not_gated");
  if (!sources.app.includes("!isCinematicPrologue ? <HUD /> : null")) failures.push("hud_not_gated");
  if (!sources.app.includes("!isCinematicPrologue ? (\n        <div className=\"audio-mixer-shell\"")) failures.push("audio_mixer_not_gated");

  const scripts = JSON.parse(sources.package).scripts ?? {};
  const staticCommand = String(scripts["qa:part1:cinematic-prologue"] ?? "");
  for (const token of ["--self-test-forbidden", "--self-test-missing-skip", "--self-test-missing-playback", "--self-test-missing-voice-lifecycle", "--self-test-missing-subtitle", "--self-test-long-timeline", "--self-test-injected-video"]) {
    if (!staticCommand.includes(token)) failures.push(`static_negative_missing:${token}`);
  }
  if (!scripts["qa:part1:cinematic-prologue:browser"]) failures.push("browser_command_missing");
  if (!scripts["ops:part1:video-free-cinematic"]) failures.push("ops_command_missing");
  if (!String(scripts["qa:part1:content-guard"] ?? "").includes("qa:part1:cinematic-prologue")) failures.push("content_guard_not_composed");

  return {
    failures,
    beatCount: copyProjection.length,
    totalDuration,
    copySha256,
    stillCount: authoredPaths.length,
    distinctStillCount: new Set(authoredPaths).size,
  };
}

const sources = {
  sequence: read(paths.sequence),
  screen: read(paths.screen),
  voice: read(paths.voice),
  voiceManifest: read(paths.voiceManifest),
  app: read(paths.app),
  css: read(paths.css),
  package: read(paths.package),
};

if (process.argv.includes("--self-test-forbidden")) {
  const result = audit({ ...sources, screen: sources.screen.replace("죽은 도시에서", "차문식이 지운 죽은 도시에서") });
  if (!result.failures.some((failure) => failure.startsWith("forbidden_reveal:"))) throw new Error("negative_test_failed:forbidden_reveal");
  console.log("[P1 cinematic prologue] PASS negative=forbidden-reveal");
  process.exit(0);
}

if (process.argv.includes("--self-test-missing-skip")) {
  const result = audit({ ...sources, screen: sources.screen.replaceAll("prologue-sequence__skip", "removed-skip") });
  if (!result.failures.some((failure) => failure.includes("prologue-sequence__skip"))) throw new Error("negative_test_failed:missing_skip");
  console.log("[P1 cinematic prologue] PASS negative=missing-skip");
  process.exit(0);
}

if (process.argv.includes("--self-test-missing-playback")) {
  const result = audit({ ...sources, screen: sources.screen.replaceAll("visibilitychange", "removed-visibility") });
  if (!result.failures.some((failure) => failure.includes("visibilitychange"))) throw new Error("negative_test_failed:missing_playback");
  console.log("[P1 cinematic prologue] PASS negative=missing-playback");
  process.exit(0);
}

if (process.argv.includes("--self-test-missing-voice-lifecycle")) {
  const result = audit({ ...sources, screen: sources.screen.replaceAll("pauseAudioForPageLifecycle(\"prologue-user-pause\")", "removed-voice-pause") });
  if (!result.failures.some((failure) => failure.includes("prologue-user-pause"))) throw new Error("negative_test_failed:missing_voice_lifecycle");
  console.log("[P1 cinematic prologue] PASS negative=missing-voice-lifecycle");
  process.exit(0);
}

if (process.argv.includes("--self-test-missing-subtitle")) {
  const result = audit({ ...sources, screen: sources.screen.replaceAll("prologue-sequence__voice-subtitle", "removed-voice-subtitle") });
  if (!result.failures.some((failure) => failure.includes("prologue-sequence__voice-subtitle"))) throw new Error("negative_test_failed:missing_subtitle");
  console.log("[P1 cinematic prologue] PASS negative=missing-subtitle");
  process.exit(0);
}

if (process.argv.includes("--self-test-long-timeline")) {
  const result = audit({ ...sources, sequence: sources.sequence.replaceAll("durationMs: 5000", "durationMs: 7000").replace("durationMs: 6600", "durationMs: 7000") });
  if (!result.failures.some((failure) => failure.startsWith("timeline:") || failure.startsWith("mobile_timeline_range:"))) throw new Error("negative_test_failed:long_timeline");
  console.log("[P1 cinematic prologue] PASS negative=long-timeline");
  process.exit(0);
}

if (process.argv.includes("--self-test-injected-video")) {
  const result = audit({ ...sources, sequence: sources.sequence.replace("src: null", "src: \"/generated/videos/P1_CH01_OPENING.mp4\"") });
  if (!result.failures.includes("unapproved_motion_media")) throw new Error("negative_test_failed:injected_video");
  console.log("[P1 cinematic prologue] PASS negative=injected-video");
  process.exit(0);
}

const result = audit(sources);
if (result.failures.length > 0) {
  console.error(JSON.stringify({ pass: false, ...result }, null, 2));
  process.exit(1);
}
console.log(JSON.stringify({
  pass: true,
  ...result,
  media: "four-approved-painterly-webp-stills",
  videoSlots: "closed-null",
  ttsConsumer: "approved-manifest-medium-v003",
  voiceDurationMs: EXPECTED_VOICE_DURATION_MS,
  voiceTailMs: result.totalDuration > 0 ? 6600 - EXPECTED_VOICE_DURATION_MS : null,
  forbiddenRevealCount: 0,
}, null, 2));
