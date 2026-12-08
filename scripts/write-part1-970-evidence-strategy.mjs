import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_970_EVIDENCE_STRATEGY.json");
const mdOutput = path.join(outputDir, "PART1_970_EVIDENCE_STRATEGY.md");

const knownPendingIds = ["950-05", "950-14", "950-17", "950-20"];

const sources = {
  scorecard: "docs/ops/PART1_950_SCORECARD_AUDIT.json",
  closeoutBoard: "docs/ops/PART1_950_CLOSEOUT_BOARD.json",
  manualSessionPacket: "docs/ops/PART1_950_MANUAL_SESSION_PACKET.json",
  manualPreflight: "docs/ops/PART1_950_MANUAL_EXECUTION_PREFLIGHT.json",
  bgmSystem: "docs/ops/PART1_BGM_SYSTEM_AUDIT.json",
  bgmListeningConsole: "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE_AUDIT.json",
  ttsListeningExport: "docs/ops/PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.json",
  mobileTossApply: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_APPLY_AUDIT.json",
  tossFeasibility: "docs/ops/PART1_TOSS_INAPP_FEASIBILITY_AUDIT.json",
  finalClosure: "docs/ops/PART1_FINAL_EVIDENCE_CLOSURE_AUDIT.json",
  completionPath: "docs/ops/PART1_COMPLETION_PATH_AUDIT.json",
  currentAction: "docs/ops/PART1_REAL_EVIDENCE_CURRENT_ACTION.json",
};

async function readJson(relativePath, fallback = null) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function clean(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function byId(items) {
  return new Map((items ?? []).map((item) => [item.id, item]));
}

function scoreLiftToFloor(item, floor) {
  return Math.max(0, Number(floor) - Number(item?.score ?? 0));
}

function lane({ item, gate, proofAction, command, artifact, whyItMatters }) {
  return {
    scorecard_item_id: item.id,
    title: item.title,
    current_score: Number(item.score ?? 0),
    target_floor: Number(item.floor ?? 48),
    lift_to_floor: scoreLiftToFloor(item, item.floor ?? 48),
    status: item.status,
    gate,
    proof_action: proofAction,
    primary_command: command,
    primary_artifact: artifact,
    why_it_matters: whyItMatters,
  };
}

function renderMarkdown(report) {
  return [
    "# Part 1 970+ Evidence Strategy",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- status: ${report.status}`,
    `- release_evidence_score: ${report.score_math.release_evidence_score}/1000`,
    `- conservative_total: ${report.score_math.conservative_total}/1000`,
    `- release_gap_to_950: ${report.score_math.release_gap_to_950}`,
    `- conservative_total_usage: ${report.score_math.conservative_total_usage}`,
    `- proven_items: ${report.score_math.items_floor_proven}/${report.score_math.item_count}`,
    `- projected_total_at_manual_floor: ${report.score_math.projected_total_at_manual_floor}/1000`,
    `- projected_margin_over_970: ${report.score_math.projected_margin_over_970}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    "",
    "## Why This Is An Assumption Problem",
    "",
    ...report.assumption_problem.map((item) => `- ${item}`),
    "",
    "## Score Math",
    "",
    "| item | current | lift | target | gate | action |",
    "| --- | ---: | ---: | ---: | --- | --- |",
    ...report.manual_floor_lanes.map(
      (entry) =>
        `| ${entry.scorecard_item_id} | ${entry.current_score}/50 | +${entry.lift_to_floor} | ${entry.target_floor}/50 | ${entry.gate} | ${clean(entry.proof_action)} |`,
    ),
    "",
    "## 10-Step 970+ Strategy",
    "",
    ...report.ten_step_strategy.map((step) => `- ${step.step}. ${step.title}: ${step.action}`),
    "",
    "## BGM, TTS, And Mobile Evidence Policy",
    "",
    `- BGM system pass: ${report.audio_policy.bgm_system_pass}`,
    `- BGM track count: ${report.audio_policy.bgm_track_count}`,
    `- BGM listening console status: ${report.audio_policy.bgm_listening_console_status}`,
    `- TTS export status: ${report.audio_policy.tts_export_status}`,
    `- BGM human notes are context, not proof: ${report.audio_policy.bgm_human_notes_are_context_not_proof}`,
    `- TTS human listening required: ${report.audio_policy.tts_human_listening_required}`,
    "",
    "## Toss / App Decision",
    "",
    `- current recommendation: ${report.toss_app_decision.current_recommendation}`,
    `- Toss candidate: ${report.toss_app_decision.toss_inapp_candidate}`,
    `- physical Toss proven: ${report.toss_app_decision.physical_toss_proven}`,
    `- app public go allowed: ${report.toss_app_decision.app_public_go_allowed}`,
    "",
    "## No-Fabrication Guards",
    "",
    ...report.no_fabrication_policy.map((guard) => `- ${guard}`),
    "",
  ].join("\n");
}

const data = {};
for (const [key, file] of Object.entries(sources)) {
  data[key] = await readJson(file, {});
}

const scorecard = data.scorecard;
const scorecardItems = scorecard.items ?? [];
const items = byId(scorecardItems);
const pendingItems = scorecardItems.filter((item) => item.floor_proven !== true);
const pendingIds = pendingItems.map((item) => item.id);
const knownPendingItems = knownPendingIds.map((id) => items.get(id)).filter(Boolean);
const unknownPendingIds = pendingIds.filter((id) => !knownPendingIds.includes(id));
const missingKnownPendingIds = knownPendingIds.filter((id) => !pendingIds.includes(id));
const currentTotal = Number(scorecard.conservative_total ?? 0);
const floorTarget = Number(scorecard.target_item_floor ?? 48);
const scorecardTargetTotal = Number(scorecard.target_total ?? 950);
const releaseEvidenceScore = Number(scorecard.release_evidence_score ?? scorecard.score_semantics?.release_evidence_score ?? 0);
const releaseEvidenceMeets950 =
  scorecard.release_evidence_meets_950 === true || scorecard.score_semantics?.release_evidence_meets_950 === true;
const releaseGapTo950 = Math.max(0, scorecardTargetTotal - releaseEvidenceScore);
const conservativeTotalUsage =
  scorecard.conservative_total_usage ?? scorecard.score_semantics?.conservative_total_usage ?? "product_value_tracking_not_release_readiness";
const manualFloorLift = knownPendingItems.reduce((sum, item) => sum + scoreLiftToFloor(item, floorTarget), 0);
const projectedTotalAtManualFloor = currentTotal + manualFloorLift;
const requiredLiftTo970 = Math.max(0, 970 - currentTotal);
const projectedMarginOver970 = projectedTotalAtManualFloor - 970;

const manualFloorLanes = [
  lane({
    item: items.get("950-14"),
    gate: "MANUAL-001 / MANUAL-002",
    proofAction: "Run real 20-line TTS listening, average 90+, critical defects 0, and record accountable keep/promote/regen/waive decisions.",
    command: "npm run qa:part1:tts-human-listening-export",
    artifact: "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.json",
    whyItMatters: "Voice quality is the largest remaining player-feel risk and unlocks the filled evidence path.",
  }),
  lane({
    item: items.get("950-17"),
    gate: "MANUAL-003",
    proofAction: "Capture a real 360-430px physical mobile or Toss-like WebView session with audio unlock, back, scroll, and asset hash proof.",
    command: "npm run qa:part1:mobile-toss-capture-export",
    artifact: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT.json",
    whyItMatters: "Toss/WebView readiness is only valuable if it survives the actual device shell.",
  }),
  lane({
    item: items.get("950-05"),
    gate: "RELEASE-001",
    proofAction: "Run post-manual AGY/Gemini/Director review after TTS and physical mobile evidence are imported.",
    command: "npm run qa:part1:post-manual-98 -- --require-ready",
    artifact: "docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json",
    whyItMatters: "Fairness and trust cannot be reviewed honestly before the real sensory/mobile evidence exists.",
  }),
  lane({
    item: items.get("950-20"),
    gate: "GOAL-001",
    proofAction: "Rerun scorecard, release freshness, final evidence closure, and completion path after all manual gates pass.",
    command: "npm run qa:part1:completion-path",
    artifact: "docs/ops/PART1_COMPLETION_PATH_AUDIT.json",
    whyItMatters: "This prevents conservative score math from being mistaken for release proof.",
  }),
];

const report = {
  schema: "donggrol.part1.970_evidence_strategy.v1",
  generated_at: new Date().toISOString(),
  pass:
    scorecard.pass === true &&
    currentTotal >= 950 &&
    releaseEvidenceScore < scorecardTargetTotal &&
    releaseEvidenceMeets950 === false &&
    projectedTotalAtManualFloor >= 970 &&
    unknownPendingIds.length === 0 &&
    missingKnownPendingIds.length === 0 &&
    data.bgmSystem.pass === true &&
    data.manualPreflight.pass === true &&
    data.tossFeasibility.public_go_allowed === false &&
    data.finalClosure.public_go_allowed === false,
  status: "strategy_ready_real_evidence_pending",
  public_go_allowed: false,
  manual_score_autofill_allowed: false,
  score_math: {
    current_total: currentTotal,
    conservative_total: currentTotal,
    conservative_total_usage: conservativeTotalUsage,
    product_value_tracking_not_release_ready: conservativeTotalUsage === "product_value_tracking_not_release_readiness",
    release_evidence_score: releaseEvidenceScore,
    release_evidence_meets_950: releaseEvidenceMeets950,
    release_gap_to_950: releaseGapTo950,
    unverified_pending_score: Number(scorecard.score_semantics?.unverified_pending_score ?? 0),
    unverified_pending_items: Number(scorecard.score_semantics?.unverified_pending_items ?? 0),
    target_total: 970,
    scorecard_target_total: scorecardTargetTotal,
    item_floor: floorTarget,
    item_count: Number(scorecard.item_count ?? scorecardItems.length),
    items_floor_proven: Number(scorecard.items_floor_proven ?? 0),
    pending_item_ids: pendingIds,
    manual_floor_lift: manualFloorLift,
    required_lift_to_970: requiredLiftTo970,
    projected_total_at_manual_floor: projectedTotalAtManualFloor,
    projected_margin_over_970: projectedMarginOver970,
    all_items_48_plus_proven: scorecard.all_items_48_plus_proven === true,
  },
  strict_release_readiness: {
    status: releaseEvidenceMeets950 ? "unexpected_release_evidence_ready" : "release_blocked_real_evidence_pending",
    release_evidence_score: releaseEvidenceScore,
    release_evidence_meets_950: releaseEvidenceMeets950,
    release_gap_to_950: releaseGapTo950,
    conservative_total: currentTotal,
    conservative_total_usage: conservativeTotalUsage,
    conservative_total_is_release_readiness: false,
    all_items_48_plus_proven: scorecard.all_items_48_plus_proven === true,
    items_floor_proven: Number(scorecard.items_floor_proven ?? 0),
    pending_manual_ids: pendingIds,
    current_single_next_action: data.currentAction.doctor_next_action ?? "",
    release_go_allowed: false,
    why_blocked:
      "The product-value tracking total is already high, but four manual-only lanes still need real BGM/TTS/Mobile/manual/post-review evidence before release readiness can be claimed.",
  },
  assumption_problem: [
    `Strict release evidence is ${releaseEvidenceScore}/1000; the ${currentTotal}/1000 conservative_total is product-value tracking, not release readiness.`,
    "The 950 target must be judged from release_evidence_score and 20/20 floor-proven items, not from conservative_total alone.",
    "BGM assets, mapping, distribution, and mixer controls are proven automatically, but that does not replace human TTS listening or physical mobile proof.",
    "A TTS console or export template is not a listener score; 950-14 stays pending until real 20-line listening evidence validates.",
    "Desktop CDP mobile checks are useful preflight, but they are not physical Toss/WebView evidence for 950-17.",
    "Post-manual review before manual evidence import would be circular and must not lift 950-05.",
    "Public GO and goal completion cannot come from total score math alone; 950-20 closes only after final evidence closure and completion path agree.",
  ],
  manual_floor_lanes: manualFloorLanes,
  audio_policy: {
    bgm_system_pass: data.bgmSystem.pass === true,
    bgm_track_count: Number(data.bgmSystem.asset_count ?? 0),
    bgm_used_tracks: Number(data.bgmSystem.track_distribution?.used_tracks ?? 0),
    bgm_max_share: data.bgmSystem.track_distribution?.max_track_share ?? null,
    bgm_listening_console_status: data.bgmListeningConsole.status ?? "missing",
    bgm_listening_export_present: data.bgmListeningConsole.export_present === true,
    bgm_listening_export_ready_context_only: data.bgmListeningConsole.export_ready_context_only === true,
    tts_export_status: data.ttsListeningExport.status ?? "missing",
    tts_export_ready_for_apply: data.ttsListeningExport.export_ready_for_apply === true,
    tts_human_listening_required: true,
    bgm_human_notes_are_context_not_proof: true,
    recommended_bgm_listening_sweep: [
      "Play the 8 chronological BGM slots once before TTS scoring to catch mood clashes.",
      "During physical mobile capture, confirm BGM starts after the Tap-to-Start gesture and does not mask voice/text.",
      "Record BGM notes in post-manual review context only; do not use them as a substitute for 950-14 or 950-17 proof.",
    ],
  },
  current_action_policy: {
    single_next_action_enforced: data.currentAction.single_next_action_enforced === true,
    current_action: data.currentAction.doctor_next_action ?? "",
    current_action_status: data.currentAction.status ?? "missing",
    primary_action_title: data.currentAction.primary_actions?.[0]?.title ?? "",
    required_export: data.currentAction.primary_actions?.[0]?.required_export ?? "",
    hard_stops: data.currentAction.hard_stops ?? [],
  },
  ten_step_strategy: [
    {
      step: 1,
      title: "Refresh the single current-action cockpit",
      action:
        "Start from the current-action cockpit so the operator sees one allowed next action: BGM context export. Do not jump straight to TTS, Mobile/Toss, manual import, or post-manual review.",
      commands: [
        "npm run ops:part1:950-assumption-closure",
        "npm run qa:part1:950-assumption-closure",
        "npm run ops:part1:real-evidence-current-action",
        "npm run qa:part1:real-evidence-current-action",
        "npm run ops:part1:970-evidence-strategy",
        "npm run ops:part1:970-real-evidence-doctor",
      ],
    },
    {
      step: 2,
      title: "BGM chronological context export",
      action:
        "Open the BGM operator packet, listen through the 8 BGM slots in order, complete every guarded row, and download only the real operator-created BGM context export.",
      commands: [
        "npm run ops:part1:bgm-operator-open-packet",
        "npm run qa:part1:bgm-operator-open-packet",
        "npm run ops:part1:bgm-evidence-session",
        "npm run qa:part1:bgm-evidence-session",
        "npm run qa:part1:bgm-listening-console",
      ],
    },
    {
      step: 3,
      title: "BGM closeout and next-action advance",
      action:
        "Run the BGM closeout runner with explicit real-listening confirmation only after the browser export exists; the runner may advance the doctor to TTS but may not lift scores by itself.",
      commands: ["npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening", "npm run qa:part1:bgm-evidence-closeout"],
    },
    {
      step: 4,
      title: "Human TTS listening",
      action: "Score 20 locked TTS rows by ear, require average 90+, zero critical defects, and concrete decision owner notes.",
      commands: ["npm run ops:part1:tts-evidence-closeout", "npm run qa:part1:tts-human-listening-export"],
    },
    {
      step: 5,
      title: "TTS closeout and filled-evidence update",
      action: "Import and apply the TTS comparison export only through the guarded closeout runner after real listening validates; keep Public GO false.",
      commands: ["npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening", "npm run qa:part1:tts-evidence-closeout"],
    },
    {
      step: 6,
      title: "Physical mobile or Toss-like capture",
      action: "Run a real 360-430px phone/WebView session with manualCapture=1, audio unlock, scroll, back gesture, and visible challenge.",
      commands: ["npm run ops:part1:mobile-toss-evidence-closeout", "npm run qa:part1:mobile-toss-capture-export"],
    },
    {
      step: 7,
      title: "Mobile/Toss closeout and asset binding",
      action: "Hash screenshot/video assets, bind the visible challenge proof, and import/apply the Mobile/Toss capture only through the guarded closeout runner.",
      commands: ["npm run ops:part1:evidence-assets", "npm run ops:part1:evidence-asset-proof-bind", "npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture"],
    },
    {
      step: 8,
      title: "Filled evidence import and fairness review",
      action: "Import the filled manual evidence only after BGM, TTS, and Mobile/Toss exports are valid; this is where 950-05 can honestly move above floor.",
      commands: ["npm run ops:part1:apply-mobile-toss-capture", "npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json"],
    },
    {
      step: 9,
      title: "Post-manual value review",
      action: "Run AGY/Gemini/Director post-manual review only after real TTS and physical mobile evidence pass.",
      commands: ["npm run ops:part1:post-manual-gemini-review -- --execute", "npm run qa:part1:post-manual-98 -- --require-ready", "npm run qa:part1:950-scorecard"],
    },
    {
      step: 10,
      title: "Prove release readiness and choose route",
      action:
        "Rerun scorecard, doctor, release freshness, final evidence closure, and completion path; choose Toss app only if physical WebView proof passed, otherwise ship/test as web first.",
      commands: ["npm run ops:part1:970-real-evidence-doctor", "npm run qa:part1:950-scorecard", "npm run qa:part1:release-candidate", "npm run qa:part1:final-evidence-closure", "npm run qa:part1:completion-path"],
    },
  ],
  toss_app_decision: {
    current_recommendation:
      data.tossFeasibility.toss_inapp_candidate === true
        ? "web_first_until_physical_toss_or_toss_like_proof_passes"
        : "web_only_until_local_toss_candidate_prerequisites_pass",
    toss_inapp_candidate: data.tossFeasibility.toss_inapp_candidate === true,
    local_toss_feasibility_pass: data.tossFeasibility.pass === true,
    physical_toss_proven: data.tossFeasibility.physical_toss_proven === true,
    app_public_go_allowed: false,
    app_route_condition: [
      "MANUAL-003 passes from a real 360-430px phone, Toss sandbox, or Toss-like WebView.",
      "Back gesture, scroll, audio unlock, BGM start, and first-three-minute score all pass.",
      "Screenshot/video SHA-256 proof is bound to the current in-game challenge phrase.",
      "Post-manual review has no P1 finding and all required lenses are 98+.",
    ],
    fallback_route: "Ship and test as web first; package for Toss/app only after the physical WebView proof is imported.",
  },
  no_fabrication_policy: [
    "Do not auto-fill human listening scores, TTS decisions, mobile scores, timestamps, owner fields, or asset hashes.",
    "Do not treat BGM system readiness as a substitute for human TTS listening or physical mobile proof.",
    "Do not replace the real mobile/Toss-like session with desktop Chrome or CDP evidence.",
    "Do not run post-manual value review as proof before manual evidence import passes.",
    "Do not set Public GO, app GO, or active-goal completion from projected 979 score math alone.",
  ],
  readiness_inputs: {
    bgm_system_pass: data.bgmSystem.pass === true,
    bgm_listening_console_status: data.bgmListeningConsole.status ?? "missing",
    tts_listening_export_status: data.ttsListeningExport.status ?? "missing",
    manual_execution_preflight_pass: data.manualPreflight.pass === true,
    mobile_toss_apply_status: data.mobileTossApply.status ?? "missing",
    toss_feasibility_status: data.tossFeasibility.status ?? "missing",
    final_closure_completion_proven: data.finalClosure.completion_proven === true,
    completion_path_status: data.completionPath.overall_status ?? "missing",
    current_action_status: data.currentAction.status ?? "missing",
    current_action: data.currentAction.doctor_next_action ?? "",
  },
  unknown_pending_ids: unknownPendingIds,
  missing_known_pending_ids: missingKnownPendingIds,
  source_artifacts: sources,
};

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, renderMarkdown(report), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      status: report.status,
      current_total: report.score_math.current_total,
      projected_total_at_manual_floor: report.score_math.projected_total_at_manual_floor,
      projected_margin_over_970: report.score_math.projected_margin_over_970,
      pending_item_ids: report.score_math.pending_item_ids,
      toss_recommendation: report.toss_app_decision.current_recommendation,
      public_go_allowed: report.public_go_allowed,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
