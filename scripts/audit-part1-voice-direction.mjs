import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const repoRoot = path.resolve(import.meta.dirname, "..");
const read = (relativePath) => fs.readFileSync(path.join(repoRoot, relativePath), "utf8");
const readBytes = (relativePath) => fs.readFileSync(path.join(repoRoot, relativePath));
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

const sources = {
  briefing: read("apps/part1/src/screens/BriefingScreen.tsx"),
  event: read("apps/part1/src/screens/EventScreen.tsx"),
  manifest: read("apps/part1/src/content/approvedVoiceManifest.json"),
  prologueVoice: read("apps/part1/src/utils/prologueVoice.ts"),
  prologueScreen: read("apps/part1/src/screens/PrologueScreen.tsx"),
};

/**
 * The approved voice manifest is empty-by-default: a cue exists only after human listening
 * approval, and the runtime plays nothing while the list is empty. Identity is therefore verified
 * generically against the file each cue points at, not against one hardcoded promotion.
 */
function verifyCueAudio(cue) {
  const relativePath = path.join("public", ...String(cue.runtimePath).slice(1).split("/"));
  const absolutePath = path.join(repoRoot, relativePath);
  if (!fs.existsSync(absolutePath) || !fs.statSync(absolutePath).isFile()) return `runtime_audio_missing:${cue.runtimePath}`;
  const bytes = readBytes(relativePath);
  if (bytes.byteLength !== cue.bytes) return `runtime_audio_bytes:${cue.voiceId}:${bytes.byteLength}`;
  if (sha256(bytes) !== cue.sha256) return `runtime_audio_hash:${cue.voiceId}`;
  return null;
}

function validateCue(cue) {
  return Boolean(
    cue
    && cue.runtimeApproved === true
    && typeof cue.voiceId === "string"
    && (typeof cue.eventId === "string" || typeof cue.prologueBeatId === "string")
    && typeof cue.transcript === "string"
    && cue.transcript.trim().length > 0
    && /^[a-f0-9]{64}$/u.test(cue.sourceTextSha256)
    && /^\/generated\/audio\/tts\/P1\//u.test(cue.runtimePath)
    && Number.isInteger(cue.bytes)
    && cue.bytes > 0
    && /^[a-f0-9]{64}$/u.test(cue.sha256)
    && Number.isFinite(cue.durationSeconds)
    && cue.durationSeconds > 0
    && ["user-human-listening", "user-batch-approval+machine-asr"].includes(cue.approval?.transcriptVerifiedBy)
    && typeof cue.approval?.automaticAsrExact === "boolean"
    && cue.approval?.referenceCommercialRuntimeRightsConfirmed === true
  );
}

function audit(source = sources) {
  const failures = [];
  if (source.briefing.includes("FIRST_SCREEN_CH01.mp3") || source.briefing.includes("CH_INTRO_VOICE")) {
    failures.push("rejected_ch01_voice_still_bound");
  }
  if (source.event.includes("RENEWED_PART1_VOICE_READY")) failures.push("global_voice_ready_switch_present");
  if (source.event.includes("/generated/audio/tts/P1/${chapterId}/${eventId}.mp3")) failures.push("inferred_event_voice_path_present");
  if (!source.event.includes("approvedVoiceCueForEvent")) failures.push("approved_manifest_lookup_missing");
  if (!source.event.includes("voiceCue?.transcript ?? narration.text")) failures.push("approved_transcript_not_caption_authority");
  if (!source.event.includes("playAuthoredOrBrowserTts(voiceLine, narrationText")) failures.push("approved_transcript_not_playback_authority");
  if (!source.event.includes("voiceId: voiceCue?.voiceId ?? null")) failures.push("approved_voice_id_debug_missing");
  let authority = null;
  try { authority = JSON.parse(source.manifest); } catch { failures.push("approved_manifest_json_invalid"); }
  if (authority !== null && authority?.schema !== "donggrol.part1.approved_voice_manifest.v1") failures.push("approved_manifest_schema_mismatch");
  if (authority !== null && !Array.isArray(authority?.cues)) failures.push("approved_manifest_cues_not_array");
  const cues = authority?.schema === "donggrol.part1.approved_voice_manifest.v1" && Array.isArray(authority.cues) ? authority.cues : [];
  const seenVoiceIds = new Set();
  const seenRuntimePaths = new Set();
  for (const candidate of cues) {
    if (!validateCue(candidate)) {
      failures.push(`approved_manifest_cue_invalid:${candidate?.voiceId ?? "unknown"}`);
      continue;
    }
    if (seenVoiceIds.has(candidate.voiceId)) failures.push(`approved_manifest_duplicate_voice_id:${candidate.voiceId}`);
    if (seenRuntimePaths.has(candidate.runtimePath)) failures.push(`approved_manifest_duplicate_runtime_path:${candidate.runtimePath}`);
    seenVoiceIds.add(candidate.voiceId);
    seenRuntimePaths.add(candidate.runtimePath);
    const audioFailure = verifyCueAudio(candidate);
    if (audioFailure) failures.push(audioFailure);
  }
  if (!source.prologueVoice.includes("approvedVoiceCueForPrologueBeat")) failures.push("prologue_manifest_lookup_missing");
  if (source.prologueVoice.includes("CH01_PROLOGUE_VOICE_URL")) failures.push("prologue_hardcoded_voice_path_present");
  if ((source.prologueScreen.match(/playCh01PrologueVoice\(\);/gu) ?? []).length !== 3) failures.push("prologue_playback_binding_count");
  for (const token of ["pauseAudioForPageLifecycle(\"prologue-user-pause\")", "await resumeAudioAfterUserGesture()", "stopActiveVoiceLine(\"prologue-mission\")", "stopActiveVoiceLine(\"prologue-briefing\")", "stopActiveVoiceLine(\"prologue-unmount\")", "void resumeAudioAfterUserGesture();"]) {
    if (!source.prologueScreen.includes(token)) failures.push(`prologue_voice_lifecycle_binding_missing:${token}`);
  }
  return failures;
}

const selfTestUnapproved = process.argv.includes("--self-test-unapproved");
const selfTestInferred = process.argv.includes("--self-test-inferred");

if (selfTestUnapproved) {
  const rejected = !validateCue({
    voiceId: "candidate",
    eventId: "EV_CH01_BRIEFING",
    transcript: "후보",
    sourceTextSha256: "a".repeat(64),
    runtimePath: "/generated/audio/tts/P1/CH01/candidate.mp3",
    bytes: 100,
    sha256: "b".repeat(64),
    durationSeconds: 1,
    runtimeApproved: false,
  });
  if (!rejected) throw new Error("unapproved_candidate_was_accepted");
  console.log("[P1 voice direction] PASS negative=unapproved-candidate");
  process.exit(0);
}

if (selfTestInferred) {
  const failures = audit({ ...sources, event: `${sources.event}\n/generated/audio/tts/P1/${"${chapterId}"}/${"${eventId}"}.mp3` });
  if (!failures.includes("inferred_event_voice_path_present")) throw new Error("inferred_path_was_not_rejected");
  console.log("[P1 voice direction] PASS negative=inferred-path");
  process.exit(0);
}

if (process.argv.includes("--self-test-orphan-cue")) {
  const orphan = {
    schema: "donggrol.part1.approved_voice_manifest.v1",
    cues: [{
      voiceId: "orphan",
      prologueBeatId: "city",
      speakerId: "npc_yoon_haein",
      function: "prologue",
      transcript: "존재하지 않는 파일을 가리키는 승인 cue",
      sourceTextSha256: "a".repeat(64),
      runtimePath: "/generated/audio/tts/P1/CH01/DOES_NOT_EXIST.mp3",
      bytes: 1,
      sha256: "b".repeat(64),
      durationSeconds: 1,
      runtimeApproved: true,
      approval: { candidateId: "x", transcriptVerifiedBy: "user-human-listening", automaticAsrExact: false, referenceCommercialRuntimeRightsConfirmed: true },
    }],
  };
  const failures = audit({ ...sources, manifest: JSON.stringify(orphan) });
  if (!failures.some((failure) => failure.startsWith("runtime_audio_missing:"))) throw new Error("orphan_cue_was_not_rejected");
  console.log("[P1 voice direction] PASS negative=orphan-cue");
  process.exit(0);
}

const failures = audit();
const approvedCues = (() => {
  try { return JSON.parse(sources.manifest).cues ?? []; } catch { return []; }
})();
console.log(JSON.stringify({
  pass: failures.length === 0,
  failures,
  approvedCueCount: approvedCues.length,
  runtimePromotion: approvedCues.length > 0,
  state: approvedCues.length === 0 ? "empty-by-default-no-runtime-voice" : "cues-bound",
  voiceIds: approvedCues.map((cue) => cue.voiceId),
}, null, 2));
if (failures.length > 0) process.exitCode = 1;
