import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_950_SCORECARD_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_950_SCORECARD_AUDIT.md");

const TARGET_TOTAL = 950;
const TARGET_ITEM_FLOOR = 48;
const MAX_ITEM_SCORE = 50;
const SCORE_MAX_TOTAL = 1000;
const args = process.argv.slice(2);
const selfTestMode = args.find((arg) => arg.startsWith("--self-test-")) ?? "";
const selfTestModes = new Set([
  "--self-test-missing-bgm-launcher-routing",
  "--self-test-stale-tts-action",
  "--self-test-mobile-import-before-asset",
  "--self-test-missing-completion-command",
  "--self-test-import-command-bypasses-download-guard",
  "--self-test-mobile-import-command-bypasses-download-guard",
  "--self-test-missing-bgm-closeout-routing",
  "--self-test-score-assumption-headline",
]);

if (selfTestMode && !selfTestModes.has(selfTestMode)) {
  throw new Error(`Unknown self-test mode: ${selfTestMode}`);
}

const requiredArtifacts = {
  narrative950: "docs/ops/PART1_NARRATIVE_FORMULA_950_AUDIT.json",
  bgmSystem: "docs/ops/PART1_BGM_SYSTEM_AUDIT.json",
  mobileCdp: "output/part1-mobile-cdp/summary.json",
  agency: "docs/ops/PART1_AGENCY_OUTCOME_AUDIT.json",
  ch01First10: "docs/ops/PART1_CH01_FIRST10_AUDIT.json",
  bossLock: "docs/ops/PART1_BOSS_LOCK_TEACHING_AUDIT.json",
  extraction: "docs/ops/PART1_EXTRACTION_QUALITY_AUDIT.json",
  tts20: "docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json",
  publicGate: "docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json",
  manualStatus: "docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json",
  postManual98: "docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json",
  finalClosure: "docs/ops/PART1_FINAL_EVIDENCE_CLOSURE_AUDIT.json",
  goalBlockers: "docs/ops/PART1_GOAL_BLOCKER_AUDIT.json",
};

const sourceFiles = {
  app: "apps/part1/src/App.tsx",
  audio: "apps/part1/src/utils/audio.ts",
};

const actionCommands = {
  bgm:
    "Run npm run ops:part1:bgm-operator-open-packet, run npm run qa:part1:bgm-operator-open-packet, open docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.html, run npm run ops:part1:bgm-evidence-session, open docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html, run npm run qa:part1:bgm-evidence-session, open docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html, run npm run qa:part1:bgm-technical-preflight, open docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html, download PART1_BGM_CHRONO_LISTENING_EXPORT.json, then run npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening so the closeout runner checks default download candidates, internally runs the BGM context importer, audits the export, and reruns the real evidence doctor when valid. Finally run npm run qa:part1:bgm-evidence-closeout. Use an explicit --input only after intentionally selecting an exact numbered browser download.",
  tts:
    "After BGM closeout is valid, run npm run ops:part1:tts-evidence-closeout, open docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html, human-listen all 20 locked lines, download PART1_TTS_20LINE_COMPARISON_EXPORT.json, then run npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening so the runner checks default download candidates and internally runs npm run ops:part1:import-tts-listening, npm run qa:part1:tts-human-listening-export, npm run ops:part1:apply-tts-comparison, and the real evidence doctor when the export is valid. Use an explicit --input only after intentionally selecting an exact numbered browser download.",
  mobile:
    "After TTS closeout is valid, run npm run ops:part1:mobile-toss-evidence-closeout, open docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html, run a real 360-430px physical/Toss-like session, save screenshot/video assets, run npm run ops:part1:evidence-assets, run npm run ops:part1:evidence-asset-proof-bind with the exact asset/challenge transcript after real visual inspection, download PART1_MOBILE_TOSS_CAPTURE_EXPORT.json, then run npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture so the runner checks default download candidates and internally runs npm run ops:part1:import-mobile-toss-capture, npm run qa:part1:mobile-toss-capture-export, npm run ops:part1:apply-mobile-toss-capture, and the real evidence doctor when TTS and Mobile/Toss evidence are valid. Use an explicit --input only after intentionally selecting an exact numbered browser download.",
  postManual:
    "After BGM, TTS, and Mobile/Toss exports are imported/applied, run npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json, then npm run qa:part1:post-manual-98 -- --require-ready, then npm run qa:part1:950-scorecard.",
  completion:
    "After all manual lanes are real-proof ready, run npm run qa:part1:950-scorecard, npm run qa:part1:completion-path, node scripts/write-part1-release-candidate-manifest.mjs, and npm run qa:part1:release-candidate before any completion claim.",
};

async function readJson(relativePath, required = true) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch (error) {
    if (required) {
      throw new Error(`Could not read ${relativePath}: ${error.message}`);
    }
    return null;
  }
}

async function readText(relativePath, required = true) {
  try {
    return await readFile(path.join(root, relativePath), "utf8");
  } catch (error) {
    if (required) {
      throw new Error(`Could not read ${relativePath}: ${error.message}`);
    }
    return "";
  }
}

function gateById(manualStatus, id) {
  return (manualStatus?.gates ?? []).find((gate) => gate.id === id) ?? null;
}

function isPass(value) {
  return value === true || value === "pass" || value === "proven" || value === "ready";
}

function clean(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function item({
  id,
  title,
  lens,
  proofClass,
  condition,
  score,
  pendingScore = 0,
  evidence,
  sources,
  nextAction = "",
}) {
  const proven = Boolean(condition);
  const resolvedScore = proven ? score : pendingScore;
  return {
    id,
    title,
    lens,
    proof_class: proofClass,
    max_score: MAX_ITEM_SCORE,
    floor: TARGET_ITEM_FLOOR,
    score: resolvedScore,
    status: proven ? "proven" : proofClass === "manual_required" ? "pending_manual" : "fail",
    floor_met_by_score: resolvedScore >= TARGET_ITEM_FLOOR,
    floor_proven: proven && resolvedScore >= TARGET_ITEM_FLOOR,
    evidence,
    source_artifacts: sources,
    next_action: nextAction,
  };
}

function renderMarkdown(report) {
  return [
    "# Part 1 950 Scorecard Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- scorecard_tracking_pass: ${report.scorecard_tracking_pass}`,
    `- manual_action_routing_pass: ${report.manual_action_routing_pass}`,
    `- score_assumption_guard_pass: ${report.score_assumption_guard_pass}`,
    `- status_headline: ${report.score_semantics.status_headline}`,
    `- target_total: ${report.target_total}/${report.score_max_total}`,
    `- release_evidence_score: ${report.score_semantics.release_evidence_score}/${report.score_max_total}`,
    `- proven_score: ${report.score_semantics.proven_score}/${report.score_semantics.proven_score_max}`,
    `- unverified_pending_score: ${report.score_semantics.unverified_pending_score}/${report.score_semantics.unverified_pending_score_max}`,
    `- conservative_total: ${report.conservative_total}/${report.score_max_total} (${report.score_semantics.conservative_total_usage})`,
    `- conservative_total_meets_950: ${report.conservative_total_meets_950}`,
    `- release_evidence_meets_950: ${report.score_semantics.release_evidence_meets_950}`,
    `- agy_followup_reported_total: ${report.agy_followup_reported_total}/1000`,
    `- item_floor: ${report.target_item_floor}/${MAX_ITEM_SCORE}`,
    `- items_at_or_above_floor_by_score: ${report.items_at_or_above_floor_by_score}/${report.item_count}`,
    `- items_floor_proven: ${report.items_floor_proven}/${report.item_count}`,
    `- all_items_48_plus_proven: ${report.all_items_48_plus_proven}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- completion_proven: ${report.completion_proven}`,
    "",
    "## Score Semantics",
    "",
    `- ${report.score_semantics.status_headline}`,
    `- target_total: ${report.target_total}/${report.score_max_total}`,
    `- release_evidence_score: ${report.score_semantics.release_evidence_score}/${report.score_max_total}`,
    `- proven_score: ${report.score_semantics.proven_score}/${report.score_semantics.proven_score_max}`,
    `- unverified_pending_score: ${report.score_semantics.unverified_pending_score}/${report.score_semantics.unverified_pending_score_max}`,
    `- conservative_total_usage: ${report.score_semantics.conservative_total_usage}`,
    `- pending_manual_ids: ${report.score_semantics.pending_manual_ids.join(", ") || "none"}`,
    "",
    "## Items",
    "",
    "| id | lens | proof | score | status | floor proven | evidence |",
    "| --- | --- | --- | ---: | --- | --- | --- |",
    ...report.items.map(
      (entry) =>
        `| ${entry.id} | ${clean(entry.lens)} | ${entry.proof_class} | ${entry.score}/50 | ${entry.status} | ${entry.floor_proven} | ${clean(entry.evidence)} |`,
    ),
    "",
    "## Below-Floor Or Unproven Items",
    "",
    ...(report.items_below_floor_or_unproven.length
      ? report.items_below_floor_or_unproven.map(
          (entry) => {
            const nextAction = clean(entry.next_action);
            return `- ${entry.id}: ${entry.title} (${entry.score}/50, ${entry.status})${nextAction ? ` - ${nextAction}` : ""}`;
          },
        )
      : ["- none"]),
    "",
    "## Next Manual Actions",
    "",
    ...report.next_manual_actions.map((action) => `- ${action}`),
    "",
  ].join("\n");
}

const artifacts = {};
const missingArtifacts = [];
for (const [key, relativePath] of Object.entries(requiredArtifacts)) {
  const value = await readJson(relativePath, false);
  artifacts[key] = value;
  if (!value) missingArtifacts.push(relativePath);
}

const appSource = await readText(sourceFiles.app, false);
const audioSource = await readText(sourceFiles.audio, false);
const manual001 = gateById(artifacts.manualStatus, "MANUAL-001");
const manual002 = gateById(artifacts.manualStatus, "MANUAL-002");
const manual003 = gateById(artifacts.manualStatus, "MANUAL-003");

const ttsHumanReady =
  isPass(manual001?.status) &&
  Number(manual001?.evidence?.scored_rows ?? 0) >= 20 &&
  Number(manual001?.evidence?.score_average ?? 0) >= 90 &&
  Number(manual001?.evidence?.critical_defect_count ?? 1) === 0;

const ttsDecisionReady =
  isPass(manual002?.status) ||
  (ttsHumanReady && String(artifacts.manualStatus?.decision ?? "").match(/pass|go|waiver/u));

const physicalMobileReady =
  isPass(manual003?.status) &&
  artifacts.manualStatus?.public_test_ready === true &&
  String(artifacts.manualStatus?.decision ?? "").match(/pass|go/u);

const postManualReady =
  artifacts.postManual98?.pass === true &&
  artifacts.postManual98?.manual_pass === true &&
  artifacts.postManual98?.gate_ready === true;

const finalCompletionReady =
  artifacts.finalClosure?.completion_proven === true &&
  artifacts.finalClosure?.goal_achieved === true &&
  artifacts.finalClosure?.public_go_allowed === true;

const auto = {
  narrative: artifacts.narrative950?.pass === true,
  bgm: artifacts.bgmSystem?.pass === true,
  bgmDistribution: artifacts.bgmSystem?.track_distribution_pass === true,
  audioMixer: artifacts.bgmSystem?.audio_mixer_pass === true,
  mobile:
    artifacts.mobileCdp?.pass === true &&
    artifacts.mobileCdp?.horizontalOverflow === false &&
    Number(artifacts.mobileCdp?.textOverflowCount ?? 1) === 0 &&
    Number(artifacts.mobileCdp?.outOfBoundsCount ?? 1) === 0,
  mobileAudio:
    artifacts.mobileCdp?.pass === true &&
    artifacts.mobileCdp?.audioContextProvenRunning === true &&
    artifacts.mobileCdp?.audioUnlockProven === true &&
    Number(artifacts.mobileCdp?.audioFailureSplit?.blocking ?? 1) === 0,
  mobileLifecycle:
    artifacts.mobileCdp?.lifecycleProbe?.ok === true &&
    Number(artifacts.mobileCdp?.audio?.lifecyclePauses ?? 0) >= 1 &&
    Number(artifacts.mobileCdp?.audio?.lifecycleGestureResumes ?? 0) >= 1,
  mobileMixer:
    artifacts.mobileCdp?.audioMixerProbe?.ok === true &&
    Number(artifacts.mobileCdp?.audioMixerProbe?.sliderCount ?? 0) >= 3,
  agency:
    artifacts.agency?.pass === true &&
    Number(artifacts.agency?.totals?.splitChoices ?? 0) >= 200 &&
    Number(artifacts.agency?.totals?.sameNextGroups ?? 1) === 0,
  ch01:
    artifacts.ch01First10?.pass === true &&
    Number(artifacts.ch01First10?.choice_count ?? 0) >= 17 &&
    Number(artifacts.ch01First10?.same_next_within_event?.length ?? 1) === 0,
  boss: artifacts.bossLock?.pass === true,
  extraction: artifacts.extraction?.pass === true,
  ttsTechnical:
    artifacts.tts20?.pass === true &&
    Number(artifacts.tts20?.summary?.exists ?? 0) >= 20 &&
    Number(artifacts.tts20?.summary?.missing ?? 1) === 0,
  releaseBoundary:
    artifacts.publicGate?.automatic_gates_passed === true &&
    artifacts.publicGate?.final_public_go_allowed === false &&
    artifacts.finalClosure?.pass === true &&
    artifacts.finalClosure?.public_go_allowed === false,
  backGuard:
    appSource.includes("part1BackGuard") &&
    appSource.includes("popstate") &&
    appSource.includes("data-part1-back-confirm"),
  savedSessionResume:
    appSource.includes("data-part1-resume-gate") &&
    appSource.includes("resumeAudioAfterUserGesture") &&
    artifacts.mobileCdp?.audioUnlockProven === true,
  lifecycleSource:
    audioSource.includes("visibilitychange") &&
    audioSource.includes("pagehide") &&
    audioSource.includes("resumeAudioAfterUserGesture"),
};

const scoreItems = [
  item({
    id: "950-01",
    title: "First 30-second hook",
    lens: "early retention",
    proofClass: "automatic",
    condition: auto.ch01 && auto.mobileAudio,
    score: 48,
    evidence: `CH01 first10=${artifacts.ch01First10?.pass}, choices=${artifacts.ch01First10?.choice_count}, mobileAudio=${auto.mobileAudio}`,
    sources: [requiredArtifacts.ch01First10, requiredArtifacts.mobileCdp],
  }),
  item({
    id: "950-02",
    title: "First 3-minute retention",
    lens: "early retention",
    proofClass: "automatic",
    condition: auto.mobile && auto.mobileAudio,
    score: 49,
    evidence: `mobileCdp=${artifacts.mobileCdp?.pass}, width=${artifacts.mobileCdp?.viewportWidth}, blockingAudio=${artifacts.mobileCdp?.audioFailureSplit?.blocking}`,
    sources: [requiredArtifacts.mobileCdp],
  }),
  item({
    id: "950-03",
    title: "Choice clarity",
    lens: "choice UX",
    proofClass: "automatic",
    condition: auto.ch01 && auto.agency && auto.extraction,
    score: 50,
    evidence: `first10=${artifacts.ch01First10?.pass}, splitChoices=${artifacts.agency?.totals?.splitChoices}, extraction=${artifacts.extraction?.pass}`,
    sources: [requiredArtifacts.ch01First10, requiredArtifacts.agency, requiredArtifacts.extraction],
  }),
  item({
    id: "950-04",
    title: "Felt agency",
    lens: "systems narrative",
    proofClass: "automatic",
    condition: auto.agency,
    score: 49,
    evidence: `splitChoices=${artifacts.agency?.totals?.splitChoices}, outcomeEvents=${artifacts.agency?.totals?.outcomeEvents}, sameNext=${artifacts.agency?.totals?.sameNextGroups}`,
    sources: [requiredArtifacts.agency],
  }),
  item({
    id: "950-05",
    title: "Fairness and trust parity",
    lens: "player trust",
    proofClass: "manual_required",
    condition: postManualReady,
    score: 48,
    pendingScore: 40,
    evidence: `postManual98=${artifacts.postManual98?.pass}, manualPass=${artifacts.postManual98?.manual_pass}, gateReady=${artifacts.postManual98?.gate_ready}`,
    sources: [requiredArtifacts.postManual98, requiredArtifacts.publicGate],
    nextAction: actionCommands.postManual,
  }),
  item({
    id: "950-06",
    title: "Chapter variety",
    lens: "story structure",
    proofClass: "automatic",
    condition: auto.narrative && auto.agency,
    score: 50,
    evidence: `narrative950=${artifacts.narrative950?.pass}, splitSourceEvents=${artifacts.agency?.totals?.splitSourceEvents}`,
    sources: [requiredArtifacts.narrative950, requiredArtifacts.agency],
  }),
  item({
    id: "950-07",
    title: "Boss and climax freshness",
    lens: "climax design",
    proofClass: "automatic",
    condition: auto.narrative && auto.boss,
    score: 50,
    evidence: `narrative950=${artifacts.narrative950?.pass}, bossLock=${artifacts.bossLock?.pass}`,
    sources: [requiredArtifacts.narrative950, requiredArtifacts.bossLock],
  }),
  item({
    id: "950-08",
    title: "Horror atmosphere",
    lens: "mood and sensory writing",
    proofClass: "automatic",
    condition: auto.narrative,
    score: 50,
    evidence: `ch05SensoryCount=${artifacts.narrative950?.metrics?.ch05_body_count}, ch05AbstractCount=${artifacts.narrative950?.metrics?.ch05_abstract_count}`,
    sources: [requiredArtifacts.narrative950],
  }),
  item({
    id: "950-09",
    title: "NPC voice and text cadence",
    lens: "app-game writing",
    proofClass: "automatic",
    condition: auto.narrative,
    score: 49,
    evidence: `narrativeChecks=${artifacts.narrative950?.checks?.length}, narrativePass=${artifacts.narrative950?.pass}`,
    sources: [requiredArtifacts.narrative950],
  }),
  item({
    id: "950-10",
    title: "Replay motivation",
    lens: "replay value",
    proofClass: "automatic",
    condition: auto.agency && auto.boss,
    score: 48,
    evidence: `splitChoices=${artifacts.agency?.totals?.splitChoices}, rewrittenOutcomes=${artifacts.agency?.totals?.outcomeEvents}, bossLock=${artifacts.bossLock?.pass}`,
    sources: [requiredArtifacts.agency, requiredArtifacts.bossLock],
  }),
  item({
    id: "950-11",
    title: "BGM fit",
    lens: "audio direction",
    proofClass: "automatic",
    condition: auto.bgm && Number(artifacts.bgmSystem?.asset_count ?? 0) === 8,
    score: 49,
    evidence: `bgmPass=${artifacts.bgmSystem?.pass}, assets=${artifacts.bgmSystem?.asset_count}, unmapped=${artifacts.bgmSystem?.unmapped_music_keys?.length}`,
    sources: [requiredArtifacts.bgmSystem],
  }),
  item({
    id: "950-12",
    title: "BGM variety and distribution",
    lens: "audio direction",
    proofClass: "automatic",
    condition: auto.bgmDistribution,
    score: 49,
    evidence: `usedTracks=${artifacts.bgmSystem?.track_distribution?.used_tracks}, maxShare=${artifacts.bgmSystem?.track_distribution?.max_track_share}`,
    sources: [requiredArtifacts.bgmSystem],
  }),
  item({
    id: "950-13",
    title: "SFX weight and responsiveness",
    lens: "audio feedback",
    proofClass: "automatic",
    condition:
      auto.mobileAudio &&
      Number(artifacts.mobileCdp?.audio?.textTicks ?? 0) >= 20 &&
      Number(artifacts.mobileCdp?.audio?.choiceSelects ?? 0) >= 2,
    score: 48,
    evidence: `textTicks=${artifacts.mobileCdp?.audio?.textTicks}, choiceSelects=${artifacts.mobileCdp?.audio?.choiceSelects}, blockingAudio=${artifacts.mobileCdp?.audioFailureSplit?.blocking}`,
    sources: [requiredArtifacts.mobileCdp],
  }),
  item({
    id: "950-14",
    title: "TTS human listening readiness",
    lens: "voice quality",
    proofClass: "manual_required",
    condition: auto.ttsTechnical && ttsHumanReady && ttsDecisionReady,
    score: 48,
    pendingScore: 40,
    evidence: `ttsTechnical=${auto.ttsTechnical}, scoredRows=${manual001?.evidence?.scored_rows ?? 0}/20, average=${manual001?.evidence?.score_average ?? "pending"}, manualDecision=${artifacts.manualStatus?.decision}`,
    sources: [requiredArtifacts.tts20, requiredArtifacts.manualStatus],
    nextAction: actionCommands.tts,
  }),
  item({
    id: "950-15",
    title: "Audio controls",
    lens: "mobile audio UX",
    proofClass: "automatic",
    condition: auto.audioMixer && auto.mobileMixer,
    score: 49,
    evidence: `mixerAudit=${artifacts.bgmSystem?.audio_mixer_pass}, cdpMixer=${artifacts.mobileCdp?.audioMixerProbe?.ok}, sliders=${artifacts.mobileCdp?.audioMixerProbe?.sliderCount}`,
    sources: [requiredArtifacts.bgmSystem, requiredArtifacts.mobileCdp],
  }),
  item({
    id: "950-16",
    title: "Mobile layout",
    lens: "mobile UX",
    proofClass: "automatic",
    condition: auto.mobile,
    score: 50,
    evidence: `width=${artifacts.mobileCdp?.viewportWidth}, overflow=${artifacts.mobileCdp?.horizontalOverflow}, textOverflow=${artifacts.mobileCdp?.textOverflowCount}, outOfBounds=${artifacts.mobileCdp?.outOfBoundsCount}`,
    sources: [requiredArtifacts.mobileCdp],
  }),
  item({
    id: "950-17",
    title: "Toss/WebView back behavior",
    lens: "Toss in-app feasibility",
    proofClass: "manual_required",
    condition: auto.backGuard && physicalMobileReady,
    score: 49,
    pendingScore: 47,
    evidence: `sourceBackGuard=${auto.backGuard}, manualMobile=${physicalMobileReady}, manualDecision=${artifacts.manualStatus?.decision}`,
    sources: [sourceFiles.app, requiredArtifacts.manualStatus],
    nextAction: actionCommands.mobile,
  }),
  item({
    id: "950-18",
    title: "Background lifecycle",
    lens: "Toss in-app feasibility",
    proofClass: "automatic",
    condition: auto.lifecycleSource && auto.mobileLifecycle,
    score: 50,
    evidence: `sourceLifecycle=${auto.lifecycleSource}, lifecycleProbe=${artifacts.mobileCdp?.lifecycleProbe?.ok}, pauses=${artifacts.mobileCdp?.audio?.lifecyclePauses}, resumes=${artifacts.mobileCdp?.audio?.lifecycleGestureResumes}`,
    sources: [sourceFiles.audio, requiredArtifacts.mobileCdp],
  }),
  item({
    id: "950-19",
    title: "Saved-session resume",
    lens: "Toss in-app feasibility",
    proofClass: "automatic",
    condition: auto.savedSessionResume && auto.mobileAudio,
    score: 49,
    evidence: `resumeGate=${auto.savedSessionResume}, unlock=${artifacts.mobileCdp?.audioUnlockProven}, finalScreen=${artifacts.mobileCdp?.finalScreen}`,
    sources: [sourceFiles.app, requiredArtifacts.mobileCdp],
  }),
  item({
    id: "950-20",
    title: "Release evidence and no-false-GO boundary",
    lens: "release readiness",
    proofClass: "manual_required",
    condition: finalCompletionReady,
    score: 48,
    pendingScore: 40,
    evidence: `finalClosurePass=${artifacts.finalClosure?.pass}, completion=${artifacts.finalClosure?.completion_proven}, goal=${artifacts.finalClosure?.goal_achieved}, publicGo=${artifacts.finalClosure?.public_go_allowed}, blockers=${artifacts.goalBlockers?.pending_blocker_count}`,
    sources: [requiredArtifacts.finalClosure, requiredArtifacts.goalBlockers],
    nextAction: actionCommands.completion,
  }),
];

if (selfTestMode === "--self-test-stale-tts-action") {
  scoreItems.find((entry) => entry.id === "950-14").next_action =
    "Score the 20 locked TTS lines with human listening, average 90+, critical defects 0, then record regen/waiver decision.";
}

if (selfTestMode === "--self-test-mobile-import-before-asset") {
  scoreItems.find((entry) => entry.id === "950-17").next_action =
    "Run npm run ops:part1:import-mobile-toss-capture first, then run npm run ops:part1:evidence-assets and npm run ops:part1:evidence-asset-proof-bind afterward.";
}

if (selfTestMode === "--self-test-missing-completion-command") {
  scoreItems.find((entry) => entry.id === "950-20").next_action =
    "After manual evidence and post-manual review pass, declare the goal done.";
}

if (selfTestMode === "--self-test-import-command-bypasses-download-guard") {
  scoreItems.find((entry) => entry.id === "950-14").next_action =
    "Open docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html, download PART1_TTS_20LINE_COMPARISON_EXPORT.json, run npm run ops:part1:import-tts-listening -- --input \"$env:USERPROFILE\\Downloads\\PART1_TTS_20LINE_COMPARISON_EXPORT.json\" --confirm-real-listening, then npm run qa:part1:tts-human-listening-export.";
}

if (selfTestMode === "--self-test-mobile-import-command-bypasses-download-guard") {
  scoreItems.find((entry) => entry.id === "950-17").next_action =
    "Open docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html, download PART1_MOBILE_TOSS_CAPTURE_EXPORT.json, run npm run ops:part1:import-mobile-toss-capture -- --input \"$env:USERPROFILE\\Downloads\\PART1_MOBILE_TOSS_CAPTURE_EXPORT.json\" --confirm-real-capture, then npm run qa:part1:mobile-toss-capture-export.";
}

if (selfTestMode === "--self-test-missing-bgm-launcher-routing") {
  actionCommands.bgm =
    "Open docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html, run npm run qa:part1:bgm-technical-preflight, open docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html, download PART1_BGM_CHRONO_LISTENING_EXPORT.json, run npm run ops:part1:import-bgm-context -- --confirm-real-listening, then npm run qa:part1:bgm-context-importer.";
}

if (selfTestMode === "--self-test-missing-bgm-closeout-routing") {
  actionCommands.bgm =
    "Run npm run ops:part1:bgm-operator-open-packet, run npm run qa:part1:bgm-operator-open-packet, open docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.html, run npm run ops:part1:bgm-evidence-session, open docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html, run npm run qa:part1:bgm-evidence-session, open docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html, run npm run qa:part1:bgm-technical-preflight, open docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html, download PART1_BGM_CHRONO_LISTENING_EXPORT.json, run npm run ops:part1:import-bgm-context -- --confirm-real-listening, then npm run qa:part1:bgm-context-importer.";
}

function containsAll(value, needles) {
  return needles.every((needle) => value.includes(needle));
}

function indexOrder(value, needles) {
  const indexes = needles.map((needle) => value.indexOf(needle));
  return indexes.every((index) => index >= 0) && indexes.every((index, i) => i === 0 || index > indexes[i - 1]);
}

function defaultImportBypassPattern(value) {
  return (
    /import-(?:bgm-context|tts-listening)\s+--\s+--input\s+["']?\$env:USERPROFILE\\Downloads\\PART1_(?:BGM_CHRONO_LISTENING_EXPORT|TTS_20LINE_COMPARISON_EXPORT)\.json["']?\s+--confirm-real-listening/u.test(
      value,
    ) ||
    /import-mobile-toss-capture\s+--\s+--input\s+["']?\$env:USERPROFILE\\Downloads\\PART1_MOBILE_TOSS_CAPTURE_EXPORT\.json["']?\s+--confirm-real-capture/u.test(
      value,
    )
  );
}

function manualRoutingChecks(items) {
  const byId = new Map(items.map((entry) => [entry.id, entry.next_action ?? ""]));
  return [
    {
      id: "SCORECARD-ACTION-BGM-LAUNCHER",
      status:
        containsAll(actionCommands.bgm, [
          "ops:part1:bgm-operator-open-packet",
          "qa:part1:bgm-operator-open-packet",
          "PART1_BGM_OPERATOR_OPEN_PACKET.html",
          "ops:part1:bgm-evidence-session",
          "PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html",
          "qa:part1:bgm-evidence-session",
          "PART1_BGM_CONTEXT_RUN_SHEET.html",
          "ops:part1:bgm-evidence-closeout -- --confirm-real-listening",
          "qa:part1:bgm-evidence-closeout",
        ]) &&
        indexOrder(actionCommands.bgm, [
          "ops:part1:bgm-operator-open-packet",
          "qa:part1:bgm-operator-open-packet",
          "PART1_BGM_OPERATOR_OPEN_PACKET.html",
          "ops:part1:bgm-evidence-session",
          "PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html",
          "qa:part1:bgm-evidence-session",
          "PART1_BGM_CONTEXT_RUN_SHEET.html",
          "PART1_BGM_CHRONO_LISTENING_CONSOLE.html",
          "ops:part1:bgm-evidence-closeout -- --confirm-real-listening",
        ]),
      evidence: "BGM STEP-01 must start from the operator packet and finish through the BGM closeout runner, not direct importer guidance",
    },
    {
      id: "SCORECARD-ACTION-950-05",
      status: containsAll(byId.get("950-05"), ["ops:part1:import-evidence", "qa:part1:post-manual-98", "qa:part1:950-scorecard"]) &&
        indexOrder(byId.get("950-05"), ["ops:part1:import-evidence", "qa:part1:post-manual-98"]),
      evidence: "post-manual lane routes through canonical manual evidence import before post-manual 98+ audit",
    },
    {
      id: "SCORECARD-ACTION-950-14",
      status: containsAll(byId.get("950-14"), [
        "ops:part1:tts-evidence-closeout",
        "ops:part1:import-tts-listening",
        "qa:part1:tts-human-listening-export",
        "ops:part1:apply-tts-comparison",
      ]) &&
        indexOrder(byId.get("950-14"), [
          "ops:part1:tts-evidence-closeout",
          "PART1_TTS_20LINE_LISTENING_CONSOLE.html",
          "ops:part1:tts-evidence-closeout -- --confirm-real-listening",
        ]),
      evidence: "TTS lane starts from the TTS closeout runner before the listening/import/audit/apply path",
    },
    {
      id: "SCORECARD-ACTION-950-17",
      status: containsAll(byId.get("950-17"), [
        "ops:part1:mobile-toss-evidence-closeout",
        "ops:part1:evidence-assets",
        "ops:part1:evidence-asset-proof-bind",
        "ops:part1:import-mobile-toss-capture",
        "qa:part1:mobile-toss-capture-export",
        "ops:part1:apply-mobile-toss-capture",
      ]) &&
        indexOrder(byId.get("950-17"), [
          "ops:part1:mobile-toss-evidence-closeout",
          "ops:part1:evidence-assets",
          "ops:part1:evidence-asset-proof-bind",
          "ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture",
        ]),
      evidence: "Mobile/Toss lane starts from the closeout runner and requires asset hash/proof binding before confirmed capture import",
    },
    {
      id: "SCORECARD-ACTION-950-20",
      status: containsAll(byId.get("950-20"), [
        "qa:part1:950-scorecard",
        "qa:part1:completion-path",
        "write-part1-release-candidate-manifest",
        "qa:part1:release-candidate",
      ]),
      evidence: "completion lane reruns scorecard, completion path, manifest, and release freshness before any done claim",
    },
    {
      id: "SCORECARD-ACTION-DOWNLOAD-GUARD",
      status: !defaultImportBypassPattern(byId.get("950-05")) &&
        !defaultImportBypassPattern(byId.get("950-14")) &&
        !defaultImportBypassPattern(byId.get("950-17")) &&
        !defaultImportBypassPattern(byId.get("950-20")),
      evidence: "BGM/TTS/Mobile default import guidance must not pass the canonical Downloads path through --input because that bypasses duplicate-download inspection",
    },
  ];
}

const conservativeTotal = scoreItems.reduce((sum, entry) => sum + entry.score, 0);
const itemsAtOrAboveFloorByScore = scoreItems.filter((entry) => entry.floor_met_by_score).length;
const itemsFloorProven = scoreItems.filter((entry) => entry.floor_proven).length;
const automaticItemsBelowFloor = scoreItems.filter(
  (entry) => entry.proof_class === "automatic" && !entry.floor_proven,
);
const manualOnlyItemsBelowFloor = scoreItems.filter(
  (entry) => entry.proof_class === "manual_required" && !entry.floor_proven,
);
const itemsBelowFloorOrUnproven = scoreItems.filter((entry) => !entry.floor_proven);
const manualActionRoutingChecks = manualRoutingChecks(scoreItems);
const manualActionRoutingErrors = manualActionRoutingChecks.filter((check) => !check.status);
const manualActionRoutingPass = manualActionRoutingErrors.length === 0;
const allItems48PlusProven = itemsFloorProven === scoreItems.length;
const provenItems = scoreItems.filter((entry) => entry.floor_proven);
const unverifiedItems = scoreItems.filter((entry) => !entry.floor_proven);
const provenScore = provenItems.reduce((sum, entry) => sum + entry.score, 0);
const provenScoreMax = provenItems.length * MAX_ITEM_SCORE;
const unverifiedPendingScore = unverifiedItems.reduce((sum, entry) => sum + entry.score, 0);
const unverifiedPendingScoreMax = unverifiedItems.length * MAX_ITEM_SCORE;
const pendingManualIds = unverifiedItems.filter((entry) => entry.proof_class === "manual_required").map((entry) => entry.id);
let releaseEvidenceScore = provenScore;
let releaseEvidenceMeets950 = releaseEvidenceScore >= TARGET_TOTAL;
let conservativeTotalUsage = "product_value_tracking_not_release_readiness";
let statusHeadline = allItems48PlusProven
  ? `RELEASE EVIDENCE READY: all ${scoreItems.length} scorecard items are floor-proven`
  : `RELEASE BLOCKED: ${pendingManualIds.length} manual evidence lanes pending (${pendingManualIds.join(", ")})`;

if (selfTestMode === "--self-test-score-assumption-headline") {
  releaseEvidenceMeets950 = conservativeTotal >= TARGET_TOTAL;
  conservativeTotalUsage = "release_readiness";
  statusHeadline = `950 target met by conservative_total=${conservativeTotal}`;
}

const scoreAssumptionGuardChecks = [
  {
    id: "SCORE-SEMANTICS-001",
    status: allItems48PlusProven || (releaseEvidenceScore < TARGET_TOTAL && releaseEvidenceMeets950 === false),
    evidence: "unverified manual scores must not make the release evidence score meet the 950 target",
  },
  {
    id: "SCORE-SEMANTICS-002",
    status: allItems48PlusProven || statusHeadline.startsWith("RELEASE BLOCKED:"),
    evidence: "headline must show Release Blocked while any manual evidence lane is pending",
  },
  {
    id: "SCORE-SEMANTICS-003",
    status: allItems48PlusProven || conservativeTotalUsage === "product_value_tracking_not_release_readiness",
    evidence: "conservative_total is product-value tracking only until all items are floor-proven",
  },
  {
    id: "SCORE-SEMANTICS-004",
    status: pendingManualIds.length === manualOnlyItemsBelowFloor.length,
    evidence: `pending_manual_ids=${pendingManualIds.join(",") || "none"}`,
  },
  {
    id: "SCORE-SEMANTICS-005",
    status: SCORE_MAX_TOTAL === scoreItems.length * MAX_ITEM_SCORE && TARGET_TOTAL < SCORE_MAX_TOTAL,
    evidence: `score_max_total=${SCORE_MAX_TOTAL}, target_total=${TARGET_TOTAL}, item_count=${scoreItems.length}, item_max=${MAX_ITEM_SCORE}`,
  },
];
const scoreAssumptionGuardErrors = scoreAssumptionGuardChecks.filter((check) => !check.status);
const scoreAssumptionGuardPass = scoreAssumptionGuardErrors.length === 0;

const scorecardTrackingPass =
  missingArtifacts.length === 0 &&
  automaticItemsBelowFloor.length === 0 &&
  manualActionRoutingPass &&
  scoreAssumptionGuardPass &&
  artifacts.finalClosure?.public_go_allowed === false &&
  artifacts.publicGate?.final_public_go_allowed === false;

const report = {
  schema: "donggrol.part1.scorecard_950_audit.v1",
  generated_at: new Date().toISOString(),
  self_test_mode: selfTestMode || null,
  pass: scorecardTrackingPass,
  scorecard_tracking_pass: scorecardTrackingPass,
  manual_action_routing_pass: manualActionRoutingPass,
  manual_action_routing_checks: manualActionRoutingChecks,
  manual_action_routing_errors: manualActionRoutingErrors,
  score_assumption_guard_pass: scoreAssumptionGuardPass,
  score_assumption_guard_checks: scoreAssumptionGuardChecks,
  score_assumption_guard_errors: scoreAssumptionGuardErrors,
  score_semantics: {
    status_headline: statusHeadline,
    release_evidence_score: releaseEvidenceScore,
    release_evidence_meets_950: releaseEvidenceMeets950,
    proven_score: provenScore,
    proven_score_max: provenScoreMax,
    proven_items: provenItems.length,
    unverified_pending_score: unverifiedPendingScore,
    unverified_pending_score_max: unverifiedPendingScoreMax,
    unverified_pending_items: unverifiedItems.length,
    pending_manual_ids: pendingManualIds,
    conservative_total_usage: conservativeTotalUsage,
    conservative_total_not_release_ready: !allItems48PlusProven,
  },
  target_total: TARGET_TOTAL,
  score_max_total: SCORE_MAX_TOTAL,
  target_item_floor: TARGET_ITEM_FLOOR,
  item_count: scoreItems.length,
  conservative_total: conservativeTotal,
  conservative_total_meets_950: conservativeTotal >= TARGET_TOTAL,
  agy_followup_reported_total: 972,
  agy_followup_note:
    "AGY Pro follow-up timed out after partial output, but the readable partial response assessed the Wave B state as 972/1000 with no remaining Codex-fixable automatic blocker.",
  items_at_or_above_floor_by_score: itemsAtOrAboveFloorByScore,
  items_floor_proven: itemsFloorProven,
  all_items_48_plus_proven: allItems48PlusProven,
  automatic_items_below_floor: automaticItemsBelowFloor.length,
  manual_only_items_below_floor: manualOnlyItemsBelowFloor.length,
  public_go_allowed: false,
  completion_proven: finalCompletionReady,
  missing_artifacts: missingArtifacts,
  items: scoreItems,
  items_below_floor_or_unproven: itemsBelowFloorOrUnproven.map((entry) => ({
    id: entry.id,
    title: entry.title,
    proof_class: entry.proof_class,
    score: entry.score,
    status: entry.status,
    next_action: entry.next_action,
  })),
  remaining_blockers: (artifacts.goalBlockers?.blockers ?? []).map((blocker) => ({
    id: blocker.id,
    status: blocker.status,
    tracked: blocker.tracked,
    required_action: blocker.required_action,
  })),
  next_manual_actions: [
    `STEP-01 BGM context: ${actionCommands.bgm}`,
    `STEP-02 TTS human listening closeout: ${actionCommands.tts}`,
    `STEP-03 Mobile/Toss physical proof: ${actionCommands.mobile}`,
    `STEP-04 Post-manual 98+ review: ${actionCommands.postManual}`,
    `STEP-05 Completion boundary: ${actionCommands.completion}`,
  ],
};

if (!selfTestMode) {
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, renderMarkdown(report), "utf8");
}

const commandPass = selfTestMode
  ? report.pass === false && (manualActionRoutingErrors.length > 0 || scoreAssumptionGuardErrors.length > 0)
  : report.pass;

console.log(
  JSON.stringify(
    {
      pass: commandPass,
      audit_pass: report.pass,
      self_test_mode: selfTestMode || null,
      expected_rejected: Boolean(selfTestMode),
      scorecard_tracking_pass: report.scorecard_tracking_pass,
      manual_action_routing_pass: report.manual_action_routing_pass,
      manual_action_routing_errors: manualActionRoutingErrors.map((check) => check.id),
      score_assumption_guard_pass: report.score_assumption_guard_pass,
      score_assumption_guard_errors: scoreAssumptionGuardErrors.map((check) => check.id),
      release_evidence_score: report.score_semantics.release_evidence_score,
      release_evidence_meets_950: report.score_semantics.release_evidence_meets_950,
      conservative_total_usage: report.score_semantics.conservative_total_usage,
      score_max_total: report.score_max_total,
      conservative_total: report.conservative_total,
      conservative_total_meets_950: report.conservative_total_meets_950,
      all_items_48_plus_proven: report.all_items_48_plus_proven,
      items_floor_proven: report.items_floor_proven,
      item_count: report.item_count,
      automatic_items_below_floor: report.automatic_items_below_floor,
      manual_only_items_below_floor: report.manual_only_items_below_floor,
      public_go_allowed: report.public_go_allowed,
      completion_proven: report.completion_proven,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!commandPass) process.exitCode = 1;
