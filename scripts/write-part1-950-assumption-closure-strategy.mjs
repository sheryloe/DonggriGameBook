import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_950_ASSUMPTION_CLOSURE_STRATEGY.json");
const mdOutput = path.join(outputDir, "PART1_950_ASSUMPTION_CLOSURE_STRATEGY.md");

const expectedPendingIds = ["950-05", "950-14", "950-17", "950-20"];

const sources = {
  scorecard: "docs/ops/PART1_950_SCORECARD_AUDIT.json",
  completionPath: "docs/ops/PART1_COMPLETION_PATH_AUDIT.json",
  currentAction: "docs/ops/PART1_REAL_EVIDENCE_CURRENT_ACTION.json",
  closeoutBoard: "docs/ops/PART1_950_CLOSEOUT_BOARD.json",
  strategy970: "docs/ops/PART1_970_EVIDENCE_STRATEGY.json",
};

async function readJson(relativePath, fallback = {}) {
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

function itemById(items, id) {
  return (items ?? []).find((item) => item.id === id) ?? { id, title: id, score: 0, floor: 48, floor_proven: false };
}

function scoreGap(item) {
  return Math.max(0, Number(item.floor ?? 48) - Number(item.score ?? 0));
}

function renderMarkdown(report) {
  return [
    "# Part 1 950+ Assumption Closure Strategy",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- status: ${report.status}`,
    `- release_evidence_score: ${report.score_boundary.release_evidence_score}/1000`,
    `- conservative_total: ${report.score_boundary.conservative_total}/1000`,
    `- release_gap_to_950: ${report.score_boundary.release_gap_to_950}`,
    `- items_floor_proven: ${report.score_boundary.items_floor_proven}/${report.score_boundary.item_count}`,
    `- all_items_48_plus_proven: ${report.score_boundary.all_items_48_plus_proven}`,
    `- public_go_allowed: ${report.go_boundaries.public_go_allowed}`,
    `- app_go_allowed: ${report.go_boundaries.app_go_allowed}`,
    `- release_go_allowed: ${report.go_boundaries.release_go_allowed}`,
    `- goal_achieved: ${report.go_boundaries.goal_achieved}`,
    "",
    "## Assumption Closures",
    "",
    "| id | false assumption | actual boundary | closes | required proof |",
    "| --- | --- | --- | --- | --- |",
    ...report.assumption_closures.map(
      (item) =>
        `| ${item.id} | ${clean(item.false_assumption)} | ${clean(item.actual_boundary)} | ${item.closes_scorecard_items.join(", ")} | ${clean(item.required_real_proof.join("; "))} |`,
    ),
    "",
    "## Pending Scorecard Items",
    "",
    "| item | score | floor | gap | status | next proof |",
    "| --- | ---: | ---: | ---: | --- | --- |",
    ...report.pending_item_closure.map(
      (item) => `| ${item.id} ${clean(item.title)} | ${item.score}/50 | ${item.floor}/50 | +${item.gap_to_floor} | ${item.status} | ${clean(item.next_real_proof)} |`,
    ),
    "",
    "## Locked Execution Order",
    "",
    ...report.locked_execution_order.map((step) => `- ${step.order}. ${step.phase}: ${step.command}`),
    "",
    "## No-False-GO Rules",
    "",
    ...report.no_false_go_rules.map((rule) => `- ${rule}`),
    "",
  ].join("\n");
}

const data = {};
for (const [key, file] of Object.entries(sources)) {
  data[key] = await readJson(file);
}

const scorecard = data.scorecard;
const completionPath = data.completionPath;
const currentAction = data.currentAction;
const scoreItems = scorecard.items ?? [];
const pendingItems = expectedPendingIds.map((id) => itemById(scoreItems, id));
const releaseEvidenceScore = Number(scorecard.release_evidence_score ?? scorecard.score_semantics?.release_evidence_score ?? 0);
const conservativeTotal = Number(scorecard.conservative_total ?? scorecard.score_semantics?.conservative_total ?? 0);
const targetTotal = Number(scorecard.target_total ?? 950);
const releaseGapTo950 = Math.max(0, targetTotal - releaseEvidenceScore);
const itemsFloorProven = Number(scorecard.items_floor_proven ?? 0);
const itemCount = Number(scorecard.item_count ?? scoreItems.length);
const allItemsProven = scorecard.all_items_48_plus_proven === true;
const currentActionId = currentAction.doctor_next_action ?? currentAction.current_action_policy?.current_action ?? "";
const pendingIds = (scorecard.items_below_floor_or_unproven ?? scoreItems.filter((item) => item.floor_proven !== true)).map((item) => item.id);
const unknownPendingIds = pendingIds.filter((id) => !expectedPendingIds.includes(id));
const missingExpectedPendingIds = expectedPendingIds.filter((id) => !pendingIds.includes(id));

const pendingItemClosure = pendingItems.map((item) => ({
  id: item.id,
  title: item.title,
  score: Number(item.score ?? 0),
  floor: Number(item.floor ?? 48),
  gap_to_floor: scoreGap(item),
  status: item.status ?? "pending",
  floor_proven: item.floor_proven === true,
  next_real_proof:
    item.id === "950-14"
      ? "Real 20-line TTS listening export with average 90+, zero critical defects, and owner decisions."
      : item.id === "950-17"
        ? "Real 360-430px physical phone or Toss-like WebView capture with back, scroll, audio unlock, challenge, and asset hash proof."
        : item.id === "950-05"
          ? "Post-manual AGY/Gemini/Director review after BGM, TTS, and Mobile/Toss evidence are imported."
          : "Final scorecard, release candidate freshness, final evidence closure, and completion path after all real evidence lanes pass.",
}));

const assumptionClosures = [
  {
    id: "ASSUMPTION-950-01",
    kind: "score_conflation",
    false_assumption: "`conservative_total=954/1000` means the game is release-ready.",
    actual_boundary: "`release_evidence_score=787/1000` is the strict release proof; conservative total is product-value tracking only.",
    closes_scorecard_items: ["950-20"],
    required_real_proof: [
      "20/20 scorecard items floor-proven",
      "`qa:part1:950-scorecard` after manual/post-manual evidence",
      "`qa:part1:completion-path` after release manifest refresh",
    ],
    blocked_until: "release evidence score and completion path agree after real evidence",
  },
  {
    id: "ASSUMPTION-950-02",
    kind: "bgm_context_not_score",
    false_assumption: "BGM system readiness or MP3 presence can lift the manual lanes by itself.",
    actual_boundary: "BGM is chronological context only; it unlocks TTS/mobile review context but does not close 950-14, 950-17, or 950-20.",
    closes_scorecard_items: [],
    required_real_proof: [
      "`PART1_BGM_CHRONO_LISTENING_EXPORT.json` created by real listening",
      "`npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening`",
    ],
    blocked_until: "operator downloads and closes real BGM context export",
  },
  {
    id: "ASSUMPTION-950-03",
    kind: "tts_human_listening",
    false_assumption: "TTS templates, locked scripts, or console readiness prove spoken quality.",
    actual_boundary: "950-14 closes only after a human listens to 20 lines and the guarded TTS closeout runner validates the export.",
    closes_scorecard_items: ["950-14"],
    required_real_proof: [
      "`PART1_TTS_20LINE_COMPARISON_EXPORT.json`",
      "average human score >= 90",
      "critical defect count = 0",
      "`npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening`",
    ],
    blocked_until: "BGM closeout is valid and real TTS listening export passes",
  },
  {
    id: "ASSUMPTION-950-04",
    kind: "physical_mobile_toss",
    false_assumption: "Desktop CDP mobile QA proves Toss in-app/WebView readiness.",
    actual_boundary: "950-17 closes only with physical 360-430px phone or Toss-like WebView proof, including back, scroll, audio unlock, challenge, and asset hash.",
    closes_scorecard_items: ["950-17"],
    required_real_proof: [
      "`PART1_MOBILE_TOSS_CAPTURE_EXPORT.json`",
      "screenshot/video asset SHA-256 proof",
      "`npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture`",
    ],
    blocked_until: "validated TTS filled evidence exists and physical capture passes",
  },
  {
    id: "ASSUMPTION-950-05",
    kind: "post_manual_final",
    false_assumption: "A post-manual review can honestly score fairness/trust before manual evidence is imported.",
    actual_boundary: "950-05 and final 950+ readiness close only after filled evidence, post-manual review, scorecard, release freshness, final closure, and completion path run in order.",
    closes_scorecard_items: ["950-05", "950-20"],
    required_real_proof: [
      "`docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`",
      "`npm run qa:part1:post-manual-98 -- --require-ready`",
      "`npm run qa:part1:final-evidence-closure`",
      "`npm run qa:part1:completion-path`",
    ],
    blocked_until: "BGM, TTS, and Mobile/Toss lanes are real-proof ready",
  },
];

const lockedExecutionOrder = [
  {
    order: 1,
    phase: "refresh assumption/current-action boards",
    command: "npm run ops:part1:950-assumption-closure && npm run qa:part1:950-assumption-closure && npm run ops:part1:real-evidence-current-action",
  },
  {
    order: 2,
    phase: "BGM chronological context",
    command: "npm run ops:part1:bgm-operator-open-packet && npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening",
  },
  {
    order: 3,
    phase: "human TTS listening",
    command: "npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening",
  },
  {
    order: 4,
    phase: "physical Mobile/Toss capture",
    command: "npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture",
  },
  {
    order: 5,
    phase: "filled evidence import",
    command: "npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
  },
  {
    order: 6,
    phase: "post-manual fairness/trust review",
    command: "npm run ops:part1:post-manual-gemini-review -- --execute && npm run qa:part1:post-manual-98 -- --require-ready",
  },
  {
    order: 7,
    phase: "final 950+/release proof",
    command: "npm run qa:part1:950-scorecard && npm run qa:part1:final-evidence-closure && npm run qa:part1:completion-path",
  },
  {
    order: 8,
    phase: "release freshness after final proof",
    command: "node scripts/write-part1-release-candidate-manifest.mjs && npm run qa:part1:release-candidate",
  },
];

const report = {
  schema: "donggrol.part1.950_assumption_closure_strategy.v1",
  generated_at: new Date().toISOString(),
  pass:
    scorecard.pass === true &&
    releaseEvidenceScore < targetTotal &&
    conservativeTotal >= targetTotal &&
    releaseGapTo950 > 0 &&
    allItemsProven === false &&
    itemsFloorProven === 16 &&
    unknownPendingIds.length === 0 &&
    missingExpectedPendingIds.length === 0 &&
    currentAction.single_next_action_enforced === true &&
    currentActionId === "create_bgm_context_export" &&
    completionPath.real_goal_achieved === false &&
    completionPath.release_go_pass === false,
  status: "assumption_closure_ready_real_evidence_pending",
  score_boundary: {
    release_evidence_score: releaseEvidenceScore,
    conservative_total: conservativeTotal,
    conservative_total_usage:
      scorecard.conservative_total_usage ?? scorecard.score_semantics?.conservative_total_usage ?? "product_value_tracking_not_release_readiness",
    conservative_total_is_release_readiness: false,
    target_total: targetTotal,
    release_gap_to_950: releaseGapTo950,
    item_count: itemCount,
    items_floor_proven: itemsFloorProven,
    all_items_48_plus_proven: allItemsProven,
    pending_item_ids: pendingIds,
    unknown_pending_ids: unknownPendingIds,
    missing_expected_pending_ids: missingExpectedPendingIds,
  },
  go_boundaries: {
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false,
    goal_achieved: false,
    completion_path_status: completionPath.overall_status ?? "missing",
    real_goal_achieved: completionPath.real_goal_achieved === true,
  },
  next_action_policy: {
    single_next_action_enforced: currentAction.single_next_action_enforced === true,
    current_action: currentActionId,
    expected_current_action: "create_bgm_context_export",
    current_action_artifact: currentAction.primary_actions?.[0]?.open_artifact ?? "",
    required_first_export: currentAction.primary_actions?.[0]?.required_export ?? "PART1_BGM_CHRONO_LISTENING_EXPORT.json",
  },
  pending_item_closure: pendingItemClosure,
  assumption_closures: assumptionClosures,
  locked_execution_order: lockedExecutionOrder,
  toss_app_route: {
    current_route: "web_first_until_physical_toss_or_toss_like_proof_passes",
    app_route_allowed_now: false,
    app_route_condition: "Only after MANUAL-003 physical WebView proof, asset hash binding, post-manual review, and final completion path pass.",
  },
  no_false_go_rules: [
    "Do not claim 950+/970+ release readiness from conservative_total alone.",
    "Do not use BGM context notes as TTS or Mobile/Toss proof.",
    "Do not substitute desktop CDP evidence for physical Mobile/Toss proof.",
    "Do not run or accept post-manual fairness review before real manual evidence is imported.",
    "Do not mark Public GO, app GO, release GO, or active-goal completion until scorecard, final closure, completion path, and release freshness all agree.",
  ],
  source_artifacts: sources,
};

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, `${renderMarkdown(report)}\n`, "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      status: report.status,
      release_evidence_score: report.score_boundary.release_evidence_score,
      conservative_total: report.score_boundary.conservative_total,
      release_gap_to_950: report.score_boundary.release_gap_to_950,
      pending_item_ids: report.score_boundary.pending_item_ids,
      current_action: report.next_action_policy.current_action,
      public_go_allowed: report.go_boundaries.public_go_allowed,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
