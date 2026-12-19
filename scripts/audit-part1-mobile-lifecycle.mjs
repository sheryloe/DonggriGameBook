import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const appPath = path.join(root, "apps", "part1", "src", "App.tsx");
const audioPath = path.join(root, "apps", "part1", "src", "utils", "audio.ts");
const prologuePath = path.join(root, "apps", "part1", "src", "screens", "PrologueScreen.tsx");
const cssPath = path.join(root, "apps", "part1", "src", "index.css");
const jsonOut = path.join(root, "docs", "ops", "PART1_MOBILE_LIFECYCLE_AUDIT.json");
const mdOut = path.join(root, "docs", "ops", "PART1_MOBILE_LIFECYCLE_AUDIT.md");

function read(filePath) {
  return fs.readFileSync(filePath, "utf8");
}

const app = read(appPath);
let audio = read(audioPath);
const prologue = read(prologuePath);
const css = read(cssPath);
const selfTestDropPendingAudio = process.argv.includes("--self-test-drop-pending-audio");
if (selfTestDropPendingAudio) {
  audio = audio
    .replace("await startStoryBgm(pendingBgmRequest.src, pendingBgmRequest.volume);", "")
    .replace("await startEmergencyHum(pendingHumRequest.src, pendingHumRequest.volume);", "");
}
const prologueEnterBriefing = prologue.slice(prologue.indexOf("const enterBriefing"));

function appearsInOrder(source, needles) {
  let cursor = -1;
  return needles.every((needle) => {
    const index = source.indexOf(needle, cursor + 1);
    if (index < 0) return false;
    cursor = index;
    return true;
  });
}

const checks = [
  {
    id: "back_guard_popstate",
    area: "back",
    pass: app.includes("popstate") && app.includes("pushPart1BackGuard") && app.includes("isActiveRunScreen"),
    detail: "App installs a popstate guard for active gameplay screens.",
  },
  {
    id: "back_guard_confirmation",
    area: "back",
    pass: app.includes("data-part1-back-confirm") && app.includes("backConfirmOpen") && app.includes("handleAbandonRun"),
    detail: "Back navigation opens an explicit run-abandon confirmation instead of silently leaving.",
  },
  {
    id: "modal_back_closes_panels",
    area: "back",
    pass: app.includes("state.isInventoryOpen") && app.includes("state.toggleInventory()") && app.includes("state.isStatsOpen") && app.includes("state.toggleStats()"),
    detail: "Back input closes inventory/stats panels before showing abandon confirmation.",
  },
  {
    id: "audio_lifecycle_handlers",
    area: "audio",
    pass: audio.includes("installPart1AudioLifecycleHandlers") && audio.includes("visibilitychange") && audio.includes("pagehide") && audio.includes("pageshow"),
    detail: "Audio layer installs visibility/pagehide/pageshow lifecycle handlers.",
  },
  {
    id: "audio_lifecycle_suspend",
    area: "audio",
    pass: audio.includes("pauseAudioForPageLifecycle") && audio.includes("audioContext.suspend") && audio.includes("requiresUserResume"),
    detail: "Hidden/pagehide state pauses active audio and requires an intentional resume.",
  },
  {
    id: "audio_user_resume",
    area: "audio",
    pass: audio.includes("resumeAudioAfterUserGesture") && app.includes("resumeAudioAfterUserGesture"),
    detail: "Audio resume is tied to a user gesture in the app shell.",
  },
  {
    id: "initial_audio_gesture_contract",
    area: "audio",
    pass:
      audio.includes("primeAudioForInitialUserGesture") &&
      audio.includes("initialGestureAttempts") &&
      audio.includes("initial-audio-gesture-accepted"),
    detail: "Initial entry exposes a debug/event contract for WebView audio gesture acceptance.",
  },
  {
    id: "prologue_tap_to_start_audio_gate",
    area: "audio",
    pass:
      prologue.includes('data-part1-initial-audio-gate="true"') &&
      prologue.includes('data-part1-initial-audio-gesture="prologue-start"') &&
      prologue.includes("primeAudioForInitialUserGesture"),
    detail: "The Prologue start control is the explicit tap-to-start audio gate.",
  },
  {
    id: "prologue_audio_before_screen_transition",
    area: "audio",
    pass:
      prologue.includes('await Promise.all([startPart1Bgm({ chapterId: "CH01", screen: "prologue" })') &&
      appearsInOrder(prologueEnterBriefing, [
        "resumeAudioAfterUserGesture",
        "primeSequenceAudio",
        "markPrologueSeen",
      ]),
    detail: "The Prologue click primes audio before BGM and before leaving the Prologue screen.",
  },
  {
    id: "hidden_autoplay_block",
    area: "audio",
    pass: audio.includes("hidden-start-blocked") && audio.includes("hidden-hum-blocked") && audio.includes("document.hidden"),
    detail: "BGM/hum start calls are blocked while the page is hidden.",
  },
  {
    id: "hidden_track_switch_replayed_after_gesture",
    area: "audio",
    pass:
      audio.includes("pendingStoryBgm = { src, volume }") &&
      audio.includes("pendingEmergencyHum = { src, volume }") &&
      audio.includes("await startStoryBgm(pendingBgmRequest.src, pendingBgmRequest.volume)") &&
      audio.includes("await startEmergencyHum(pendingHumRequest.src, pendingHumRequest.volume)") &&
      audio.includes("Boolean(pendingStoryBgm)") &&
      audio.includes("Boolean(pendingEmergencyHum)"),
    detail: "A track switch requested while hidden is retained and applied by the next user resume gesture.",
  },
  {
    id: "saved_session_resume_gate",
    area: "resume",
    pass: app.includes("shouldGateHydratedSession") && app.includes("resumeGateOpen") && app.includes("data-part1-resume-gate"),
    detail: "Hydrated gameplay sessions require a tap-to-resume gate before gameplay screens mount.",
  },
  {
    id: "resume_gate_prevents_screen_mount",
    area: "resume",
    pass:
      app.includes("showResumeGate ? (") &&
      app.includes(") : (") &&
      app.includes("{renderScreen()}") &&
      app.includes("!showResumeGate && !isCinematicPrologue ? <HUD /> : null") &&
      app.includes("!showResumeGate ? <InventoryModal /> : null"),
    detail: "The resume gate blocks HUD/screen mounting until the player resumes.",
  },
  {
    id: "mobile_overlay_css",
    area: "ui",
    pass: css.includes(".resume-operation-gate") && css.includes(".part1-modal-backdrop") && css.includes("@media (max-width: 560px)"),
    detail: "Resume/back overlays have responsive mobile styling.",
  },
];

const failed = checks.filter((check) => !check.pass);
const report = {
  schema: "donggrol.part1.mobile_lifecycle_audit.v1",
  generated_at: new Date().toISOString(),
  pass: failed.length === 0,
  checks: checks.length,
  failed: failed.length,
  by_area: checks.reduce((acc, check) => {
    acc[check.area] ??= { pass: 0, fail: 0 };
    acc[check.area][check.pass ? "pass" : "fail"]++;
    return acc;
  }, {}),
  results: checks,
};

if (selfTestDropPendingAudio) {
  const detected = report.pass === false && failed.some((check) => check.id === "hidden_track_switch_replayed_after_gesture");
  if (!detected) {
    console.error("[part1-mobile-lifecycle] pending-audio negative mutation escaped");
    process.exit(1);
  }
  console.log("[part1-mobile-lifecycle] pending-audio negative mutation detected");
  process.exit(0);
}

fs.mkdirSync(path.dirname(jsonOut), { recursive: true });
fs.writeFileSync(jsonOut, `${JSON.stringify(report, null, 2)}\n`, "utf8");

const lines = [
  "# Part 1 Mobile Lifecycle Audit",
  "",
  `- Pass: ${report.pass}`,
  `- Checks: ${checks.length}`,
  `- Failed: ${failed.length}`,
  "",
  "| ID | Area | Pass | Detail |",
  "| --- | --- | --- | --- |",
  ...checks.map((check) => `| ${check.id} | ${check.area} | ${check.pass} | ${check.detail} |`),
  "",
  "## Korean Summary",
  "",
  report.pass
    ? "Wave A 모바일/Toss 생명주기 핵심 조건이 코드상 확인되었습니다: 뒤로가기 보호, 저장 세션 탭 재개, 백그라운드 오디오 pause/resume guard."
    : "Wave A 모바일/Toss 생명주기 조건 중 실패 항목이 있습니다. 실패 항목을 먼저 수정해야 합니다.",
  "",
];
fs.writeFileSync(mdOut, `${lines.join("\n")}\n`, "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      checks: `${checks.length - failed.length}/${checks.length}`,
      total_checks: checks.length,
      failed: failed.length,
      by_area: report.by_area,
      audio_pass: report.by_area.audio?.pass ?? 0,
      audio_fail: report.by_area.audio?.fail ?? 0,
      json: path.relative(root, jsonOut),
      markdown: path.relative(root, mdOut),
    },
    null,
    2,
  ),
);

if (!report.pass) {
  process.exitCode = 1;
}
