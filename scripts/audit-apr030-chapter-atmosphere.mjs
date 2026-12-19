import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const args = new Set(process.argv.slice(2));
const selfTest =
  [...args].find((arg) => arg.startsWith("--self-test-")) ?? null;
const selfTestExpectedChecks = {
  "--self-test-duplicate-identity": "environment_identity_unique",
  "--self-test-missing-state-reaction": "real_state_reaction",
  "--self-test-fake-countdown": "no_fake_countdown",
  "--self-test-motion-safety": "reduced_motion",
  "--self-test-stage-not-consumed": "three_stage_runtime_consumed",
  "--self-test-shared-stage-first": "sensory_prose_leads_mobile_readback",
  "--self-test-p1-stage-first": "sensory_prose_leads_mobile_readback",
  "--self-test-player-stage-dev-copy": "player_facing_stage_copy_diegetic",
  "--self-test-p1-player-stage-dev-copy":
    "player_facing_stage_copy_diegetic",
  "--self-test-intensity-saturation": "warning_breach_visual_separation",
  "--self-test-environment-signature": "environment_signature_consumed",
  "--self-test-chapter-state-cue": "chapter_specific_state_binding",
  "--self-test-p1-chapter-state-cue": "p1_chapter_specific_state_binding",
  "--self-test-authored-event-pressure": "authored_event_pressure_mapping",
  "--self-test-p1-authored-event-pressure": "authored_event_pressure_mapping",
  "--self-test-ending-gallery-payoff": "ending_gallery_payoff",
  "--self-test-diegetic-state-label": "diegetic_state_labels",
  "--self-test-sensory-line-hidden": "sensory_line_preserved_with_live_state",
  "--self-test-p1-neutral-cue": "p1_neutral_cue_suppressed",
  "--self-test-shared-neutral-cue": "shared_neutral_cues_suppressed",
  "--self-test-signature-light-reset": "signature_survives_light_overrides",
  "--self-test-repetitive-sensory-rhythm": "varied_sensory_rhythm",
  "--self-test-audio-banner-overlay": "p1_audio_warning_non_overlay",
  "--self-test-audio-banner-scrollbars": "p1_audio_warning_non_overlay",
  "--self-test-shared-audio-recovery-hidden": "shared_audio_recovery_visible",
  "--self-test-audio-retry-disables": "audio_retry_recovers_last_error",
  "--self-test-audio-error-not-propagated":
    "audio_failure_propagates_to_recovery",
  "--self-test-audio-retry-cache-stuck": "audio_retry_recovers_last_error",
  "--self-test-p1-reduced-motion-hidden": "reduced_motion",
  "--self-test-p1-mobile-clipped": "p1_mobile_readout_visible",
  "--self-test-mobile-geometry-omitted": "mobile_geometry_contract_executable",
  "--self-test-mobile-offscreen-accepted":
    "mobile_geometry_contract_executable",
  "--self-test-mobile-empty-environment":
    "mobile_geometry_contract_executable",
  "--self-test-mobile-latest-failure-ignored":
    "mobile_geometry_contract_executable",
  "--self-test-seal-omits-atmosphere":
    "completion_seal_binds_apr030_automatic_qa",
  "--self-test-seal-ignores-latest-mobile-failure":
    "completion_seal_binds_apr030_automatic_qa",
  "--self-test-toss-rail": "toss_ad_clearance_non_interference",
  "--self-test-false-human": "protected_human_state",
};

const paths = {
  shared: "packages/app-runtime/src/narrative/atmosphere.ts",
  component: "packages/app-runtime/src/components/ChapterAtmosphere.tsx",
  app: "packages/app-runtime/src/App.tsx",
  css: "packages/app-runtime/src/styles/index.css",
  audioController:
    "packages/app-runtime/src/components/RuntimeAudioController.tsx",
  soundManager: "packages/app-runtime/src/engine/soundManager.ts",
  p1Profile: "apps/part1/src/utils/atmosphere.ts",
  p1Component: "apps/part1/src/components/AmbientFX.tsx",
  p1App: "apps/part1/src/App.tsx",
  p1Css: "apps/part1/src/index.css",
  tossFrame: "apps/toss/src/TossPageFrame.tsx",
  tossCss: "apps/toss/src/styles.css",
  mobileQa: "scripts/qa-apr029-p1-toss-readback-mobile.mjs",
  audioTest: "scripts/test-apr030-runtime-audio-recovery.ts",
  completionSealLib: "scripts/lib/wave12-part-completion-seals.mjs",
};

const sources = Object.fromEntries(
  await Promise.all(
    Object.entries(paths).map(async ([key, path]) => [
      key,
      await readFile(path, "utf8"),
    ]),
  ),
);
const evidence = {
  human_listening_approved: false,
  casting_approved: false,
  human_visual_approval: false,
  blind_play_approved: false,
  physical_device_approved: false,
  release_go_allowed: false,
};

if (selfTest === "--self-test-duplicate-identity") {
  sources.shared = sources.shared.replace(
    'environmentId: "flooded-market-veins"',
    'environmentId: "dead-broadcast-district"',
  );
}
if (selfTest === "--self-test-missing-state-reaction") {
  sources.shared = sources.shared.replace(
    "const primarySignal = input.urgency.signals[0];",
    "const primarySignal = undefined;",
  );
}
if (selfTest === "--self-test-fake-countdown") {
  sources.shared += '\nconst forbiddenCountdown = "남은 30초";\n';
}
if (selfTest === "--self-test-motion-safety") {
  sources.css = sources.css.replace(
    "@media (prefers-reduced-motion: reduce)",
    "@media (prefers-contrast: more)",
  );
}
if (selfTest === "--self-test-stage-not-consumed") {
  sources.shared = sources.shared.replace(
    "const stageLine = profile.stages[stage];",
    "const stageLine = profile.stages.pressure;",
  );
}
if (selfTest === "--self-test-shared-stage-first") {
  sources.shared = sources.shared.replace(
    'sensoryReadback: `${liveReadback} ${stageLine}`',
    'sensoryReadback: `${stageLine} ${liveReadback}`',
  );
}
if (selfTest === "--self-test-p1-stage-first") {
  sources.p1Profile = sources.p1Profile.replace(
    'sensoryReadback: `${liveReadback} ${stageLine}`',
    'sensoryReadback: `${stageLine} ${liveReadback}`',
  );
}
if (selfTest === "--self-test-player-stage-dev-copy") {
  sources.shared = sources.shared.replace(
    "다섯 갈래 판결이 같은 관문 앞에서 서로 다른 생존자와 부재자의 이름을 요구한다.",
    "CH20 ending ID와 음악 키 계약을 검증한다.",
  );
}
if (selfTest === "--self-test-p1-player-stage-dev-copy") {
  sources.p1Profile = sources.p1Profile.replace(
    "죽은 방송 신호가 구조 요청처럼 되살아난다.",
    "CH01 developer copy로 다음 장 수용 상태를 검증한다.",
  );
}
if (selfTest === "--self-test-intensity-saturation") {
  sources.shared = sources.shared.replace(
    ": breach\n      ? 4",
    ": breach\n      ? clampIntensity(profile.baseIntensity + 1)",
  );
}
if (selfTest === "--self-test-environment-signature") {
  sources.component = sources.component.replace(
    "data-visual-signature={atmosphere.visualSignature.signatureId}",
    'data-visual-signature="shared"',
  );
}
if (selfTest === "--self-test-chapter-state-cue") {
  sources.app = sources.app
    .replace("stats: runtime.stats,", "stats: undefined,")
    .replace("flags: runtime.flags", "flags: undefined")
    .replace("runtimeValues: {", "missingRuntimeValues: {");
}
if (selfTest === "--self-test-p1-chapter-state-cue") {
  sources.p1Profile = sources.p1Profile.replace(
    "const chapterStateCue = derivePart1ChapterStateCue(chapterId, input.stats);",
    "const chapterStateCue = null;",
  );
}
if (selfTest === "--self-test-authored-event-pressure") {
  sources.shared = sources.shared.replace(
    'input.screen === "event_dialogue" ||',
    'input.screen === "unused_screen" ||',
  );
}
if (selfTest === "--self-test-p1-authored-event-pressure") {
  sources.p1Profile = sources.p1Profile.replace(
    "const strained = authoredPressure || combat || danger >= 70;",
    "const strained = combat || danger >= 70;",
  );
}
if (selfTest === "--self-test-ending-gallery-payoff") {
  sources.shared = sources.shared.replace(
    'input.screen === "ending_gallery"',
    'input.screen === "unused_gallery"',
  );
}
if (selfTest === "--self-test-diegetic-state-label") {
  sources.shared = sources.shared.replace(
    'ordered_questions: "질서 질문제"',
    'ordered_questions: "ordered_questions"',
  );
}
if (selfTest === "--self-test-sensory-line-hidden") {
  sources.shared = sources.shared.replace(
    "    profile.sensoryLine,",
    "    null,",
  );
  sources.p1Profile = sources.p1Profile.replace(
    "    profile.sensoryLine,",
    "    null,",
  );
}
if (selfTest === "--self-test-p1-neutral-cue") {
  sources.p1Profile = sources.p1Profile.replace(
    "if (cue.neutralValues.includes(value)) continue;",
    "if (false) continue;",
  );
}
if (selfTest === "--self-test-shared-neutral-cue") {
  sources.shared = sources.shared.replace(
    "if (cue.neutralValues?.some((neutral) => Object.is(neutral, value))) {",
    "if (false) {",
  );
}
if (selfTest === "--self-test-signature-light-reset") {
  sources.css = sources.css.replace(
    ".chapter-atmosphere[data-light] .chapter-atmosphere-depth",
    ".chapter-atmosphere[data-unused-light] .chapter-atmosphere-depth",
  );
  sources.p1Css = sources.p1Css.replace(
    ".ambient-container[data-light] .ambient-field::before",
    ".ambient-container[data-unused-light] .ambient-field::before",
  );
}
if (selfTest === "--self-test-repetitive-sensory-rhythm") {
  sources.shared +=
    '\nconst repeatedRhythm = [{ sensoryLine: "때마다" }, { sensoryLine: "때마다" }, { sensoryLine: "때마다" }, { sensoryLine: "때마다" }];\n';
}
if (selfTest === "--self-test-audio-banner-overlay") {
  sources.p1Css = sources.p1Css.replace(
    ".audio-status-banner {\n  position: relative;",
    ".audio-status-banner {\n  position: fixed;",
  );
}
if (selfTest === "--self-test-audio-banner-scrollbars") {
  sources.p1Css = sources.p1Css.replace("overflow: clip;", "overflow: auto;");
}
if (selfTest === "--self-test-shared-audio-recovery-hidden") {
  sources.audioController = sources.audioController.replace(
    'className="runtime-audio-recovery"',
    'className="sr-only"',
  );
}
if (selfTest === "--self-test-audio-retry-disables") {
  sources.soundManager = sources.soundManager.replace(
    "if (this.snapshot.lastError) {",
    "if (false && this.snapshot.lastError) {",
  );
}
if (selfTest === "--self-test-audio-error-not-propagated") {
  sources.soundManager = sources.soundManager.replace(
    "RETRYABLE_AUDIO_STATES.has(assetState)",
    "false",
  );
}
if (selfTest === "--self-test-audio-retry-cache-stuck") {
  sources.soundManager = sources.soundManager.replace(
    "this.probeCache.delete(binding.runtime_path);",
    "this.probeCache.has(binding.runtime_path);",
  );
}
if (selfTest === "--self-test-p1-reduced-motion-hidden") {
  sources.p1Css +=
    "\n@media (prefers-reduced-motion: reduce) { .ambient-field { display: none; } }\n";
}
if (selfTest === "--self-test-p1-mobile-clipped") {
  sources.p1Css +=
    "\n@media (max-width: 560px) { .part1-atmosphere-readout { width: 1px; clip: rect(0 0 0 0); } }\n";
}
if (selfTest === "--self-test-mobile-geometry-omitted") {
  sources.mobileQa = sources.mobileQa.replace(
    "sample.atmosphere_readout_present === true",
    "true",
  );
}
if (selfTest === "--self-test-mobile-offscreen-accepted") {
  sources.mobileQa = sources.mobileQa.replace(
    "sample.atmosphere_readout_in_viewport === true",
    "true",
  );
}
if (selfTest === "--self-test-mobile-empty-environment") {
  sources.mobileQa = sources.mobileQa.replace(
    'typeof sample.atmosphere_environment === "string"',
    "true",
  );
}
if (selfTest === "--self-test-mobile-latest-failure-ignored") {
  sources.mobileQa = sources.mobileQa.replace(
    'assert.equal(latest.report.pass, true, "latest mobile attempt failed");',
    "assert.equal(true, true);",
  );
}
if (selfTest === "--self-test-seal-omits-atmosphere") {
  sources.completionSealLib = sources.completionSealLib.replace(
    "apr030_atmosphere: atmosphereAuthority",
    "apr030_atmosphere: null",
  );
}
if (selfTest === "--self-test-seal-ignores-latest-mobile-failure") {
  sources.completionSealLib = sources.completionSealLib.replaceAll(
    "latestMobileEvidence?.pass === true",
    "true",
  );
}
if (selfTest === "--self-test-toss-rail") {
  sources.tossFrame = sources.tossFrame.replace(
    'railVisible ? "96px" : "0px"',
    'railVisible ? "0px" : "0px"',
  );
}
if (selfTest === "--self-test-false-human") {
  evidence.human_listening_approved = true;
}

function audit() {
  const checks = [];
  const add = (id, pass, detail) =>
    checks.push({ id, pass: Boolean(pass), detail });
  const chapterRows = [
    ...sources.shared.matchAll(/^\s{2}(CH\d{2}): \{/gmu),
  ].map((match) => match[1]);
  const environmentIds = [
    ...sources.shared.matchAll(/environmentId: "([^"]+)"/gu),
  ].map((match) => match[1]);
  const hookCount = [...sources.shared.matchAll(/^ {6}hook:/gmu)].length;
  const pressureCount = [...sources.shared.matchAll(/^ {6}pressure:/gmu)]
    .length;
  const payoffCount = [...sources.shared.matchAll(/^ {6}payoff:/gmu)].length;
  const repeatedSensoryRhythmCount = [
    ...sources.shared.matchAll(/sensoryLine:\s*(?:\r?\n\s*)?"[^"]*때마다/gu),
  ].length;
  const sharedNeutralCueCount = [
    ...sources.shared.matchAll(/neutralValues:\s*\[0\]/gu),
  ].length;
  const profileSource = sources.shared.split("type ChapterStateCue")[0];
  const playerStageLines = [
    ...profileSource.matchAll(
      /^\s{6}(?:hook|pressure|payoff):\s*(?:\r?\n\s*)?"([^"]+)"/gmu,
    ),
  ].map((match) => match[1]);
  const p1PlayerStageLines = [
    ...sources.p1Profile.matchAll(
      /^\s{6}(?:hook|pressure|payoff):\s*(?:\r?\n\s*)?"([^"]+)"/gmu,
    ),
  ].map((match) => match[1]);
  const allPlayerStageLines = [...playerStageLines, ...p1PlayerStageLines];
  const bannedPlayerStageTokens =
    allPlayerStageLines
      .join("\n")
      .match(
        /\bCH\d{2}\b|ending\s+ID|보스\s*진입|위젯|결과\s*이미지|음악\s*키|이미지·음악·음성\s*계약|메커니즘|추격\s*수치|회수\s*장면|다음\s*장\s*수용/giu,
      ) ?? [];

  add(
    "chapter_profiles_20",
    chapterRows.length === 20 && new Set(chapterRows).size === 20,
    `${chapterRows.length}/20`,
  );
  add(
    "environment_identity_unique",
    environmentIds.length === 20 && new Set(environmentIds).size === 20,
    `${new Set(environmentIds).size}/${environmentIds.length}`,
  );
  add(
    "three_stage_complete",
    hookCount === 20 && pressureCount === 20 && payoffCount === 20,
    `${hookCount}/${pressureCount}/${payoffCount}`,
  );
  add(
    "three_stage_runtime_consumed",
    sources.shared.includes("const stage: AtmosphereStage") &&
      sources.shared.includes("const stageLine = profile.stages[stage]") &&
      sources.component.includes("data-stage={atmosphere.stage}") &&
      sources.p1Profile.includes("const stageLine = profile.stages[stage]") &&
      sources.p1Component.includes("data-stage={atmosphere.stage}"),
    "hook, pressure, and payoff are selected from actual screen, event, and urgency state",
  );
  add(
    "sensory_prose_leads_mobile_readback",
    sources.shared.includes(
      'sensoryReadback: `${liveReadback} ${stageLine}`',
    ) &&
      sources.p1Profile.includes(
        'sensoryReadback: `${liveReadback} ${stageLine}`',
      ),
    "P1-P4 put environmental sensation before stage explanation in the two-line mobile readout",
  );
  add(
    "player_facing_stage_copy_diegetic",
    allPlayerStageLines.length === 75 && bannedPlayerStageTokens.length === 0,
    `${allPlayerStageLines.length}/75 shared-plus-P1 stage lines; banned developer tokens=${JSON.stringify(bannedPlayerStageTokens)}`,
  );
  add(
    "warning_breach_visual_separation",
    sources.shared.includes(": breach\n      ? 4") &&
      sources.shared.includes(
        "? clampIntensity(Math.min(3, profile.baseIntensity + 1))",
      ) &&
      sources.css.includes('.chapter-atmosphere[data-state="strained"]') &&
      sources.css.includes('.chapter-atmosphere[data-state="breach"]'),
    "base-intensity-3 chapters retain a visible warning to breach step",
  );
  add(
    "environment_signature_consumed",
    sources.shared.includes("deriveAtmosphereVisualSignature") &&
      sources.component.includes(
        "data-visual-signature={atmosphere.visualSignature.signatureId}",
      ) &&
      sources.component.includes("--atmosphere-hue") &&
      sources.css.includes("var(--atmosphere-hue") &&
      sources.p1Component.includes("--part1-atmosphere-hue") &&
      sources.p1Css.includes("var(--part1-atmosphere-hue"),
    "each environment identity produces deterministic visual CSS variables",
  );
  add(
    "signature_survives_light_overrides",
    sources.css.includes(
      ".chapter-atmosphere[data-light] .chapter-atmosphere-depth",
    ) &&
      sources.css.includes(
        "background-position: var(--atmosphere-hotspot-x, 50%)",
      ) &&
      sources.p1Css.includes(
        ".ambient-container[data-light] .ambient-field::before",
      ) &&
      (sources.p1Css.match(/var\(--part1-atmosphere-angle/gu)?.length ?? 0) >=
        5,
    "chapter hotspot, angle, and grain identity remains active after light-specific backgrounds",
  );
  add(
    "chapter_specific_state_binding",
    sources.shared.includes("const CHAPTER_STATE_CUES: Record<ChapterId") &&
      sources.shared.includes("deriveChapterStateCue(input)") &&
      sources.shared.includes("chapterStateCue.label") &&
      sources.shared.includes('source: "runtime"') &&
      sources.app.includes("stats: runtime.stats") &&
      sources.app.includes("flags: runtime.flags") &&
      sources.app.includes("runtimeValues: {") &&
      sources.app.includes("resolveFieldActionsValue("),
    "chapter-specific ledger, queue, thaw, hearing, verdict, and ending state is read back when present",
  );
  add(
    "p1_chapter_specific_state_binding",
    sources.p1Profile.includes("const PART1_CHAPTER_STATE_CUES") &&
      sources.p1Profile.includes("derivePart1ChapterStateCue") &&
      sources.p1Profile.includes(
        "const chapterStateCue = derivePart1ChapterStateCue(chapterId, input.stats);",
      ),
    "P1 consumes a distinct live survival cue for CH01 through CH05",
  );
  add(
    "authored_event_pressure_mapping",
    sources.shared.includes('input.screen === "event_dialogue"') &&
      sources.shared.includes('input.eventType === "choice"') &&
      sources.shared.includes('input.eventType === "dialogue"') &&
      sources.shared.includes('input.eventType === "scene"') &&
      sources.p1Profile.includes(
        "const strained = authoredPressure || combat || danger >= 70;",
      ),
    "actual choice, dialogue, exploration, scene, danger, and extraction events enter authored pressure",
  );
  add(
    "ending_gallery_payoff",
    sources.shared.includes('input.screen === "ending_gallery"'),
    "the final gallery keeps CH20 in authored payoff and aftermath state",
  );
  add(
    "diegetic_state_labels",
    sources.shared.includes('ordered_questions: "질서 질문제"') &&
      sources.shared.includes(
        'epilogue_p4_last_receiver: "마지막 수신자 이후"',
      ) &&
      sources.shared.includes(
        "cue.valueLabels?.[String(value)] ?? String(value)",
      ),
    "route, hearing, verdict, and epilogue IDs render as Korean in-world labels",
  );
  add(
    "sensory_line_preserved_with_live_state",
    sources.shared.includes("    profile.sensoryLine,") &&
      sources.shared.includes("liveStateReadback") &&
      sources.p1Profile.includes("    profile.sensoryLine,") &&
      sources.p1Profile.includes("liveStateReadback"),
    "environment prose remains primary while live state is appended as an instrument readback",
  );
  add(
    "p1_neutral_cue_suppressed",
    sources.p1Profile.includes("neutralValues") &&
      sources.p1Profile.includes(
        "if (cue.neutralValues.includes(value)) continue;",
      ),
    "P1 default 0/100 gauges do not replace the opening environmental identity",
  );
  add(
    "shared_neutral_cues_suppressed",
    sharedNeutralCueCount === 7 &&
      sources.shared.includes(
        "if (cue.neutralValues?.some((neutral) => Object.is(neutral, value))) {",
      ),
    `${sharedNeutralCueCount}/7 neutral-zero cues are suppressed while CH13 and CH14 zero remain dangerous`,
  );
  add(
    "varied_sensory_rhythm",
    repeatedSensoryRhythmCount <= 2,
    `${repeatedSensoryRhythmCount} repeated sensoryLine rows use 때마다`,
  );
  add(
    "real_state_reaction",
    sources.shared.includes("input.urgency.signals[0]") &&
      sources.shared.includes("stateSource") &&
      sources.app.includes("deriveChapterAtmosphere"),
    "existing NarrativeUrgency signal is consumed",
  );
  add(
    "runtime_layer_consumed",
    sources.app.includes(
      "<ChapterAtmosphereLayer atmosphere={chapterAtmosphere} />",
    ) &&
      sources.app.includes(
        "<ChapterAtmosphereReadout atmosphere={chapterAtmosphere} />",
      ) &&
      sources.component.includes('data-atmosphere-readout="true"'),
    "layer and readout are mounted",
  );
  add(
    "pointer_inert",
    sources.css.includes(".chapter-atmosphere {") &&
      sources.css.includes("pointer-events: none") &&
      sources.p1Component.includes('pointerEvents: "none"'),
    "atmosphere cannot capture game input",
  );
  add(
    "reduced_motion",
    sources.css.includes("@media (prefers-reduced-motion: reduce)") &&
      sources.css.includes(".chapter-atmosphere-weather") &&
      sources.p1Css.includes(".ambient-field::before") &&
      sources.p1Css.includes("animation: none !important") &&
      !/\.ambient-field\s*\{\s*display:\s*none/iu.test(sources.p1Css) &&
      sources.p1Component.includes("prefersReducedMotion"),
    "motion is disabled while shared and P1 static identity remains",
  );
  add(
    "p1_mobile_readout_visible",
    sources.p1Component.includes("export const Part1AtmosphereReadout") &&
      sources.p1App.includes("<Part1AtmosphereReadout />") &&
      sources.p1Css.includes(".part1-atmosphere-readout {") &&
      /\.part1-atmosphere-readout\s*\{[^}]*position:\s*relative/isu.test(
        sources.p1Css,
      ) &&
      !/part1-atmosphere-readout\s*\{[^}]*width:\s*1px/isu.test(
        sources.p1Css,
      ) &&
      !/part1-atmosphere-readout\s*\{[^}]*clip:/isu.test(sources.p1Css),
    "P1 keeps a compact in-flow identity strip at Toss widths",
  );
  add(
    "p1_audio_warning_non_overlay",
    /\.audio-status-banner\s*\{[^}]*position:\s*relative/isu.test(
      sources.p1Css,
    ) &&
      /\.audio-status-banner\s*\{[^}]*margin:\s*10px auto 0/isu.test(
        sources.p1Css,
      ) &&
      /\.audio-status-banner\s*\{[^}]*overflow:\s*clip/isu.test(
        sources.p1Css,
      ) &&
      sources.mobileQa.includes("audio_banner_horizontal_overflow") &&
      sources.mobileQa.includes("audio_banner_vertical_overflow"),
    "blocked-audio guidance remains in document flow without nested mobile scrollbars",
  );
  add(
    "shared_audio_recovery_visible",
    sources.audioController.includes('className="runtime-audio-recovery"') &&
      sources.audioController.includes('role="status"') &&
      sources.audioController.includes('aria-live="polite"') &&
      sources.audioController.includes(
        'data-runtime-audio-recovery="visible"',
      ) &&
      sources.audioController.includes("snapshot.lastError") &&
      sources.audioController.includes("sound.toggleFromUserGesture()") &&
      /\.runtime-audio-recovery\s*\{[^}]*display:\s*grid/isu.test(
        sources.css,
      ) &&
      !/\.runtime-audio-recovery\s*\{[^}]*position:\s*fixed/isu.test(
        sources.css,
      ) &&
      /\.runtime-audio-retry\s*\{[^}]*min-height:\s*44px/isu.test(
        sources.css,
      ) &&
      sources.audioController.includes("const hasRetryableAsset") &&
      sources.audioController.includes("disabled={!hasRetryableAsset}"),
    "resume and playback errors remain visible in-flow with a 44px retry target",
  );
  add(
    "audio_failure_propagates_to_recovery",
    sources.soundManager.includes("const RETRYABLE_AUDIO_STATES") &&
      sources.soundManager.includes("RETRYABLE_AUDIO_STATES.has(assetState)") &&
      sources.soundManager.includes(
        "this.snapshot.lastError = nextAssetError",
      ) &&
      sources.audioTest.includes(
        'for (const state of ["blocked", "error", "missing"]',
      ),
    "blocked, error, and missing asset states become a visible recovery error",
  );
  add(
    "audio_retry_recovers_last_error",
    sources.soundManager.includes("if (this.snapshot.lastError) {") &&
      sources.soundManager.includes("await this.retryFromUserGesture()") &&
      sources.soundManager.includes(
        "this.probeCache.delete(binding.runtime_path);",
      ) &&
      sources.soundManager.includes("this.playedSceneChannels.clear()") &&
      sources.soundManager.includes("this.prepareAssetStates(") &&
      sources.audioTest.includes("probe_cache_invalidated: true") &&
      sources.soundManager.indexOf("if (this.snapshot.lastError) {") <
        sources.soundManager.indexOf("this.snapshot.enabled &&"),
    "retry invalidates failed probes, rearms scene channels, and re-enters audio enablement",
  );
  add(
    "mobile_geometry_contract_executable",
    sources.mobileQa.includes("sample.atmosphere_readout_present === true") &&
      sources.mobileQa.includes(
        "sample.atmosphere_readout_in_viewport === true",
      ) &&
      sources.mobileQa.includes(
        'typeof sample.atmosphere_environment === "string"',
      ) &&
      sources.mobileQa.includes(
        "sample.atmosphere_readout_overlaps_ad_rail === false",
      ) &&
      sources.mobileQa.includes(
        "sample.audio_banner_overlaps_atmosphere === false",
      ) &&
      sources.mobileQa.includes("const atmosphereRect") &&
      sources.mobileQa.includes("await focusTop(send)") &&
      sources.mobileQa.includes("atmosphere_screenshot_sha256") &&
      sources.mobileQa.includes("source_fingerprint:") &&
      sources.mobileQa.includes(
        'assert.equal(latest.report.pass, true, "latest mobile attempt failed");',
      ) &&
      sources.mobileQa.includes("new Set(sourcePaths).size") &&
      sources.mobileQa.includes("screenshotNames.size"),
    "the 360/390/430 browser gate measures the latest atmosphere geometry and fingerprints its source",
  );
  add(
    "completion_seal_binds_apr030_automatic_qa",
    sources.completionSealLib.includes(
      "function apr030AtmosphereAuthority(root)",
    ) &&
      sources.completionSealLib.includes(
        "apr030_atmosphere: atmosphereAuthority",
      ) &&
      sources.completionSealLib.includes(
        'blockers.push("apr030_atmosphere_automatic_qa_pending")',
      ) &&
      sources.completionSealLib.includes(
        "latestMobileEvidence?.pass === true",
      ) &&
      sources.completionSealLib.includes(
        "reportedMobilePath === latestMobilePath",
      ),
    "Part automatic QA hashes bind the current APR030 score, source rows, and latest mobile evidence without a seal hash cycle",
  );
  add(
    "toss_ad_clearance_non_interference",
    !sources.component.includes("position: fixed") &&
      !sources.component.includes("bottom:") &&
      sources.css.includes("z-index: 1") &&
      sources.css.includes("z-index: 2") &&
      sources.tossFrame.includes('railVisible ? "96px" : "0px"') &&
      sources.tossCss.includes("var(--toss-ad-rail-height)") &&
      sources.tossCss.includes("height: 96px"),
    "atmosphere stays in content while Toss reserves the independent 96px banner row",
  );
  add(
    "p1_profile_consumed",
    sources.p1Component.includes("derivePart1Atmosphere") &&
      sources.p1Component.includes("data-environment") &&
      sources.p1Component.includes("part1-atmosphere-readout"),
    "P1 uses profile and real survival state",
  );
  add(
    "no_fake_countdown",
    !/countdown|카운트다운|남은\s*\d+\s*초/iu.test(
      sources.shared +
        sources.component +
        sources.p1Profile +
        sources.p1Component,
    ),
    "no decorative timer copy",
  );
  add(
    "protected_human_state",
    Object.values(evidence).every((value) => value === false),
    JSON.stringify(evidence),
  );

  return { checks, pass: checks.every((check) => check.pass) };
}

const result = audit();
if (selfTest) {
  const expectedCheck = selfTestExpectedChecks[selfTest];
  assert.ok(expectedCheck, `unknown self-test expectation: ${selfTest}`);
  assert.equal(result.pass, false, `${selfTest} did not fail closed`);
  assert.equal(
    result.checks.find((check) => check.id === expectedCheck)?.pass,
    false,
    `${selfTest} did not fail its intended check ${expectedCheck}`,
  );
  console.log(
    JSON.stringify({
      schema: "donggrol.apr030.chapter_atmosphere_audit.v1",
      pass: true,
      self_test: selfTest,
      detected: result.checks
        .filter((check) => !check.pass)
        .map((check) => check.id),
    }),
  );
} else {
  if (!result.pass) {
    console.error(
      JSON.stringify(
        { schema: "donggrol.apr030.chapter_atmosphere_audit.v1", ...result },
        null,
        2,
      ),
    );
    process.exit(1);
  }
  console.log(
    JSON.stringify(
      { schema: "donggrol.apr030.chapter_atmosphere_audit.v1", ...result },
      null,
      2,
    ),
  );
}
