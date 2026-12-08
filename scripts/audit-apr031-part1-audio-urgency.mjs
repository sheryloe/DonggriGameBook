import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const audioPath = path.join(root, "apps", "part1", "src", "utils", "audio.ts");
const narrationPath = path.join(root, "apps", "part1", "src", "utils", "narration.ts");
const jsonPath = path.join(root, "docs", "ops", "APR031_PART1_AUDIO_URGENCY_AUDIT.json");
const mdPath = path.join(root, "docs", "ops", "APR031_PART1_AUDIO_URGENCY_AUDIT.md");

const negativeIndex = process.argv.indexOf("--negative");
const negative = negativeIndex >= 0 ? process.argv[negativeIndex + 1] : null;
let audio = fs.readFileSync(audioPath, "utf8");
let narration = fs.readFileSync(narrationPath, "utf8");
if (negative === "choice-duck") audio = audio.replace('setBgmDuck("choice", 0.28);', "");
else if (negative === "voice-duck") audio = audio.replace('setBgmDuck("voice", 0.34);', "");
else if (negative === "stale-voice") audio = audio.replace("if (generation !== voiceDuckGeneration) return;", "");
else if (negative === "narration-cancel") narration = narration.replace('stopActiveVoiceLine("narration-cancelled");', "");
else if (negative === "crossfade") audio = audio.replace("fadeAudioElement(previousBgm, 0, 220", "void previousBgm; // removed(");
else if (negative === "lifecycle") audio = audio.replace("voicePausedByLifecycle, activeVoiceLine", "false, activeVoiceLine");
else if (negative === "latest-reason") audio = audio.replace("if (entry.sequence > latest.sequence) latest = entry;", "if (entry.factor < latest.factor) latest = entry;");
else if (negative === "dynamic-fade") audio = audio.replace('const currentTarget = typeof targetVolume === "function" ? targetVolume() : targetVolume;', 'const currentTarget = typeof targetVolume === "function" ? 1 : targetVolume;');
else if (negative === "hidden-voice") audio = audio.replace('export function playVoiceLine(src: string, volume = 0.86): HTMLAudioElement | null {\n  stopActiveVoiceLine("voice-replaced");\n  if (typeof window === "undefined" || document.hidden) {', 'export function playVoiceLine(src: string, volume = 0.86): HTMLAudioElement | null {\n  stopActiveVoiceLine("voice-replaced");\n  if (typeof window === "undefined") {');
else if (negative === "rapid-generation") audio = audio.replaceAll("requestGeneration !== bgmStartGeneration || ", "");
else if (negative === "deferred-play-race") audio = audio.replace("if (trackChanged) retireBgmElement(activeBgmElement);", "void activeBgmElement;");
else if (negative === "resume-failure") audio = audio.replace('markLifecycleState("resume-required", "user-gesture-resume-failed");', 'markLifecycleState("active", "user-gesture-resume-failed");');
else if (negative !== null) throw new Error(`Unknown negative case: ${negative}`);

const checks = [
  { id: "choice-duck", pass: audio.includes('setBgmDuck("choice", 0.28);') && audio.includes("}, 1400);") },
  { id: "voice-duck", pass: audio.includes('setBgmDuck("voice", 0.34);') && audio.includes('clearBgmDuck("voice");') },
  { id: "stale-voice-end", pass: audio.includes("if (generation !== voiceDuckGeneration) return;") },
  { id: "voice-error-restores", pass: audio.includes('audio.addEventListener("error", finish') && audio.includes("finish();") },
  { id: "narration-cancel", pass: narration.includes('stopActiveVoiceLine("narration-cancelled");') },
  { id: "bounded-crossfade", pass: audio.includes("fadeAudioElement(activeBgmElement, () => currentBgmVolume(), 320") && audio.includes("fadeAudioElement(previousBgm, 0, 220") },
  { id: "failed-new-track-preserves-old", pass: audio.indexOf("if (trackChanged && !nextTrackStarted)") < audio.indexOf("if (trackChanged) bgmElement = activeBgmElement;") && audio.includes("retireBgmElement(activeBgmElement);") },
  { id: "lifecycle-voice-resume", pass: audio.includes('[voicePausedByLifecycle, activeVoiceLine, "lifecycle-voice-resume"]') },
  { id: "mixer-final-authority", pass: audio.includes('channelVolume("bgm", bgmBaseVolume) * currentBgmDuckFactor()') },
  { id: "latest-duck-reason-wins", pass: audio.includes("sequence: ++bgmDuckSequence") && audio.includes("if (entry.sequence > latest.sequence) latest = entry;") },
  { id: "fade-obeys-live-authority", pass: audio.includes('const currentTarget = typeof targetVolume === "function" ? targetVolume() : targetVolume;') && audio.includes("if (ceiling) nextVolume = Math.min(nextVolume, ceiling());") },
  { id: "hidden-voice-fails-closed", pass: audio.includes('export function playVoiceLine(src: string, volume = 0.86): HTMLAudioElement | null {\n  stopActiveVoiceLine("voice-replaced");\n  if (typeof window === "undefined" || document.hidden) {') && audio.includes('kind: "voice-playback-blocked"') },
  { id: "rapid-bgm-request-guard", pass: audio.includes("const requestGeneration = ++bgmStartGeneration;") && (audio.match(/requestGeneration !== bgmStartGeneration/gu) ?? []).length >= 2 },
  { id: "deferred-play-race-retired", pass: audio.includes("if (trackChanged) retireBgmElement(activeBgmElement);") && audio.includes("const ownedBgmElements = new Set<HTMLAudioElement>();") },
  { id: "outgoing-fade-lifecycle-owned", pass: audio.includes("for (const element of [...ownedBgmElements])") && audio.includes("cancelBgmFade(element);") },
  { id: "resume-failure-stays-blocked", pass: audio.includes('markLifecycleState("resume-required", "user-gesture-resume-failed");') && audio.includes('kind: "lifecycle-resume-failed"') && audio.includes("if (debug) debug.requiresUserResume = true;") },
  { id: "debug-observable", pass: audio.includes("bgmDuckReasons?: string[]") && audio.includes("bgmTransitions?: number") },
];
const pass = checks.every((check) => check.pass);
if (negative !== null) {
  const rejected = !pass;
  console.log(JSON.stringify({ pass: rejected, case: negative, mutation_rejected: rejected, failing_checks: checks.filter((check) => !check.pass) }, null, 2));
  process.exit(rejected ? 0 : 1);
}

const report = {
  schema: "donggrol.apr031.part1_audio_urgency_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  checks_passed: checks.filter((check) => check.pass).length,
  checks_total: checks.length,
  human_listening_substituted: false,
  release_go_allowed: false,
  checks,
};
const markdown = [
  "# APR-031 P1 Audio Urgency Audit",
  "",
  `- result: **${pass ? "PASS" : "FAIL"}**`,
  `- checks: ${report.checks_passed}/${report.checks_total}`,
  "- human listening substituted: no",
  "- release GO: false",
  "",
  ...checks.map((check) => `- ${check.pass ? "PASS" : "FAIL"}: ${check.id}`),
  "",
].join("\n");
fs.writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
fs.writeFileSync(mdPath, markdown, "utf8");
console.log(JSON.stringify(report, null, 2));
process.exit(pass ? 0 : 1);
