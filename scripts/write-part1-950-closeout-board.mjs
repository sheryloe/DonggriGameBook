import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_950_CLOSEOUT_BOARD.json");
const mdOutput = path.join(outputDir, "PART1_950_CLOSEOUT_BOARD.md");

const knownManualGapIds = ["950-05", "950-14", "950-17", "950-20"];
const requiredSources = {
  scorecard: "docs/ops/PART1_950_SCORECARD_AUDIT.json",
  manualGoKit: "docs/ops/PART1_MANUAL_GO_KIT.json",
  manualStatus: "docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json",
  publicGate: "docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json",
  postManual98: "docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json",
  finalClosure: "docs/ops/PART1_FINAL_EVIDENCE_CLOSURE_AUDIT.json",
  closeoutChain: "docs/ops/PART1_POST_MANUAL_CLOSEOUT_CHAIN.json",
  packageJson: "package.json",
};

async function readJson(relativePath, required = true) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch (error) {
    if (required) throw new Error(`Could not read ${relativePath}: ${error.message}`);
    return null;
  }
}

function hasScript(packageJson, name) {
  return Boolean(packageJson?.scripts?.[name]);
}

function commandAvailable(packageJson, command) {
  const match = command.match(/^npm run ([^ ]+)/u);
  if (!match) return true;
  return hasScript(packageJson, match[1]);
}

function manualGate(manualStatus, id) {
  return (manualStatus?.gates ?? []).find((gate) => gate.id === id) ?? null;
}

function clean(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function lane(config) {
  return {
    scorecard_item_id: config.itemId,
    title: config.title,
    status: config.status,
    target_score: 48,
    current_score: config.currentScore,
    required_gates: config.requiredGates,
    required_artifacts: config.requiredArtifacts,
    commands: config.commands,
    pass_criteria: config.passCriteria,
    no_fabrication_guards: config.noFabricationGuards,
    next_owner_action: config.nextOwnerAction,
  };
}

function renderMarkdown(report) {
  return [
    "# Part 1 950 Closeout Board",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- closeout_status: ${report.closeout_status}`,
    `- status_headline: ${report.scorecard.score_semantics.status_headline}`,
    `- release_evidence_score: ${report.scorecard.score_semantics.release_evidence_score}/1000`,
    `- conservative_total: ${report.scorecard.conservative_total}/1000 (${report.scorecard.score_semantics.conservative_total_usage})`,
    `- items_floor_proven: ${report.scorecard.items_floor_proven}/${report.scorecard.item_count}`,
    `- all_items_48_plus_proven: ${report.scorecard.all_items_48_plus_proven}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    "",
    "## Remaining Lanes",
    "",
    "| item | current | status | gates | next action |",
    "| --- | ---: | --- | --- | --- |",
    ...report.closeout_lanes.map(
      (entry) =>
        `| ${entry.scorecard_item_id} | ${entry.current_score}/50 | ${entry.status} | ${entry.required_gates.join(", ")} | ${clean(entry.next_owner_action)} |`,
    ),
    "",
    "## Exact Run Order",
    "",
    ...report.exact_run_order.map((step) => `- ${step.order}. ${step.phase}: \`${step.command}\``),
    "",
    "## Guards",
    "",
    ...report.no_fabrication_policy.map((guard) => `- ${guard}`),
    "",
  ].join("\n");
}

const sources = {};
const missingSources = [];
for (const [key, file] of Object.entries(requiredSources)) {
  const value = await readJson(file, false);
  sources[key] = value;
  if (!value) missingSources.push(file);
}

const scorecard = sources.scorecard ?? {};
const packageJson = sources.packageJson ?? {};
const pendingItems = (scorecard.items ?? []).filter((item) => item.floor_proven !== true);
const pendingIds = pendingItems.map((item) => item.id);
const unknownPendingIds = pendingIds.filter((id) => !knownManualGapIds.includes(id));
const pendingById = new Map(pendingItems.map((item) => [item.id, item]));
const manual001 = manualGate(sources.manualStatus, "MANUAL-001");
const manual002 = manualGate(sources.manualStatus, "MANUAL-002");
const manual003 = manualGate(sources.manualStatus, "MANUAL-003");

const closeoutLanes = [
  lane({
    itemId: "950-14",
    title: "TTS human listening readiness",
    status: pendingById.has("950-14") ? "pending_manual" : "proven",
    currentScore: pendingById.get("950-14")?.score ?? 48,
    requiredGates: ["MANUAL-001", "MANUAL-002"],
    requiredArtifacts: [
      "docs/ops/PART1_TTS_20LINE_LISTENING_TEMPLATE.md",
      "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html",
      "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
      "docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json",
    ],
    commands: [
      "npm run ops:part1:manual-workbench",
      "npm run qa:part1:manual-workbench",
      "npm run qa:part1:manual-workbench-session",
      "npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
      "npm run qa:part1:gates",
    ],
    passCriteria: [
      "20/20 TTS lines have human listening scores.",
      "Average human listening score is at least 90/100.",
      "Critical defect count is 0.",
      "Every TTS line has keep/promote/regenerate/waive decision with owner notes where needed.",
    ],
    noFabricationGuards: [
      "Do not auto-fill human listening scores.",
      "Do not mark MANUAL-002 complete without a real owner decision.",
    ],
    nextOwnerAction: `Score all 20 lines by ear. Current scored rows: ${manual001?.evidence?.scored_rows ?? 0}/20; decision: ${sources.manualStatus?.decision ?? "pending"}.`,
  }),
  lane({
    itemId: "950-17",
    title: "Toss/WebView back behavior",
    status: pendingById.has("950-17") ? "pending_manual" : "proven",
    currentScore: pendingById.get("950-17")?.score ?? 49,
    requiredGates: ["MANUAL-003"],
    requiredArtifacts: [
      "docs/ops/PART1_MANUAL_PUBLIC_TEST_CHECKLIST.md",
      "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
      "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
      "docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json",
    ],
    commands: [
      "npm run dev:part1 -- --host 0.0.0.0",
      "npm run ops:part1:evidence-assets",
      "npm run qa:part1:evidence-assets",
      "npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
      "npm run qa:part1:gates",
    ],
    passCriteria: [
      "A physical 360-430px mobile or Toss-like WebView session is recorded.",
      "First 3-minute score is at least 90/100.",
      "Back gesture, scroll, and audio unlock are observed.",
      "Screenshot or video SHA-256 is recorded when an asset is used.",
    ],
    noFabricationGuards: [
      "CDP evidence cannot replace physical MANUAL-003 proof.",
      "Do not claim Toss in-app readiness from desktop Chrome alone.",
    ],
    nextOwnerAction: `Run the physical phone session. Current MANUAL-003 status: ${manual003?.status ?? "missing"}.`,
  }),
  lane({
    itemId: "950-05",
    title: "Fairness and trust parity",
    status: pendingById.has("950-05") ? "pending_manual_review" : "proven",
    currentScore: pendingById.get("950-05")?.score ?? 48,
    requiredGates: ["RELEASE-001"],
    requiredArtifacts: [
      "docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.json",
      "docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json",
      "docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json",
    ],
    commands: [
      "npm run ops:part1:post-manual-review-packet",
      "npm run qa:part1:post-manual-review-packet",
      "npm run ops:part1:post-manual-gemini-prompt",
      "npm run ops:part1:post-manual-gemini-review -- --execute",
      "npm run qa:part1:post-manual-98 -- --require-ready",
    ],
    passCriteria: [
      "Manual evidence is imported before review.",
      "All required post-manual lenses are 98+.",
      "No P1 finding or required follow-up remains.",
      "Review fingerprint matches current manual evidence and release candidate.",
    ],
    noFabricationGuards: [
      "Do not generate director status before real manual evidence is ready.",
      "Do not use generic review text as proof.",
    ],
    nextOwnerAction: `Run post-manual review only after MANUAL-001/002/003 pass. Current post-manual pass: ${sources.postManual98?.pass === true}.`,
  }),
  lane({
    itemId: "950-20",
    title: "Release evidence and no-false-GO boundary",
    status: pendingById.has("950-20") ? "pending_final_chain" : "proven",
    currentScore: pendingById.get("950-20")?.score ?? 48,
    requiredGates: ["GOAL-001"],
    requiredArtifacts: [
      "docs/ops/PART1_950_SCORECARD_AUDIT.json",
      "docs/ops/PART1_RELEASE_CANDIDATE_MANIFEST.json",
      "docs/ops/PART1_FINAL_EVIDENCE_CLOSURE_AUDIT.json",
      "docs/ops/PART1_COMPLETION_PATH_AUDIT.json",
    ],
    commands: [
      "npm run qa:part1:950-scorecard",
      "npm run qa:part1:final-evidence-closure",
      "npm run qa:part1:completion-path",
    ],
    passCriteria: [
      "Scorecard reports 20/20 items floor-proven.",
      "Release candidate freshness is true.",
      "Final evidence closure reports completion_proven=true and goal_achieved=true.",
      "Completion path is rerun after manual and post-manual evidence.",
    ],
    noFabricationGuards: [
      "Do not set Public GO true until scorecard, release, final closure, and completion path all agree.",
      "Do not close the active goal from conservative total alone.",
    ],
    nextOwnerAction: `Rerun final chain after the other lanes pass. Current all-items floor proven: ${scorecard.all_items_48_plus_proven === true}.`,
  }),
];

const exactRunOrder = [
  { order: 1, phase: "refresh manual kit", command: "npm run ops:part1:manual-go-kit" },
  { order: 2, phase: "audit manual kit", command: "npm run qa:part1:manual-go-kit" },
  { order: 3, phase: "fill human TTS evidence", command: "docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html" },
  { order: 4, phase: "run physical mobile session", command: "npm run dev:part1 -- --host 0.0.0.0" },
  { order: 5, phase: "hash evidence assets", command: "npm run ops:part1:evidence-assets" },
  { order: 6, phase: "import real manual evidence", command: "npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json" },
  { order: 7, phase: "verify public gates remain honest", command: "npm run qa:part1:gates" },
  { order: 8, phase: "post-manual review", command: "npm run ops:part1:post-manual-gemini-review -- --execute" },
  { order: 9, phase: "verify post-manual 98+", command: "npm run qa:part1:post-manual-98 -- --require-ready" },
  { order: 10, phase: "verify all 20 scorecard items", command: "npm run qa:part1:950-scorecard" },
  { order: 11, phase: "final evidence closure", command: "npm run qa:part1:final-evidence-closure" },
  { order: 12, phase: "completion path", command: "npm run qa:part1:completion-path" },
];

const allCommands = [
  ...closeoutLanes.flatMap((entry) => entry.commands),
  ...exactRunOrder.map((step) => step.command).filter((command) => command.startsWith("npm run ")),
];
const missingCommands = [...new Set(allCommands.filter((command) => !commandAvailable(packageJson, command)))];
const laneCoverageMissing = pendingIds.filter((id) => !closeoutLanes.some((entry) => entry.scorecard_item_id === id));
const pass =
  missingSources.length === 0 &&
  scorecard.pass === true &&
  scorecard.score_assumption_guard_pass === true &&
  Number(scorecard.automatic_items_below_floor ?? 1) === 0 &&
  unknownPendingIds.length === 0 &&
  laneCoverageMissing.length === 0 &&
  missingCommands.length === 0 &&
  sources.manualGoKit?.public_go_allowed === false &&
  sources.closeoutChain?.pass === true;

const report = {
  schema: "donggrol.part1.950_closeout_board.v1",
  generated_at: new Date().toISOString(),
  pass,
  public_go_allowed: false,
  closeout_status: scorecard.all_items_48_plus_proven === true ? "all_items_floor_proven" : "manual_proof_required",
  ready_to_execute_manual_session: pass && scorecard.all_items_48_plus_proven !== true,
  ready_for_public_go: false,
  scorecard: {
    artifact: requiredSources.scorecard,
    conservative_total: Number(scorecard.conservative_total ?? 0),
    score_assumption_guard_pass: scorecard.score_assumption_guard_pass === true,
    score_semantics: {
      status_headline: scorecard.score_semantics?.status_headline ?? "RELEASE BLOCKED: score semantics unavailable",
      release_evidence_score: Number(scorecard.score_semantics?.release_evidence_score ?? 0),
      release_evidence_meets_950: scorecard.score_semantics?.release_evidence_meets_950 === true,
      proven_score: Number(scorecard.score_semantics?.proven_score ?? 0),
      proven_score_max: Number(scorecard.score_semantics?.proven_score_max ?? 0),
      unverified_pending_score: Number(scorecard.score_semantics?.unverified_pending_score ?? 0),
      unverified_pending_score_max: Number(scorecard.score_semantics?.unverified_pending_score_max ?? 0),
      conservative_total_usage:
        scorecard.score_semantics?.conservative_total_usage ?? "product_value_tracking_not_release_readiness",
      pending_manual_ids: scorecard.score_semantics?.pending_manual_ids ?? pendingIds,
    },
    item_count: Number(scorecard.item_count ?? 0),
    items_floor_proven: Number(scorecard.items_floor_proven ?? 0),
    all_items_48_plus_proven: scorecard.all_items_48_plus_proven === true,
    pending_ids: pendingIds,
    automatic_items_below_floor: Number(scorecard.automatic_items_below_floor ?? 0),
    manual_only_items_below_floor: Number(scorecard.manual_only_items_below_floor ?? 0),
  },
  manual_status: {
    decision: sources.manualStatus?.decision ?? "missing",
    public_test_ready: sources.manualStatus?.public_test_ready === true,
    manual_001_status: manual001?.status ?? "missing",
    manual_002_status: manual002?.status ?? "missing",
    manual_003_status: manual003?.status ?? "missing",
  },
  missing_sources: missingSources,
  unknown_pending_ids: unknownPendingIds,
  lane_coverage_missing: laneCoverageMissing,
  missing_commands: missingCommands,
  closeout_lanes: closeoutLanes,
  exact_run_order: exactRunOrder,
  no_fabrication_policy: [
    "Human TTS scores must be entered by a real listener, not generated by scripts.",
    "Physical mobile/Toss-like WebView proof must come from a real 360-430px device session.",
    "Post-manual review must be created only after real manual evidence is imported.",
    "Public GO and active-goal completion must stay false until every scorecard item is floor-proven and final closure/completion path agree.",
  ],
  source_artifacts: requiredSources,
};

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, renderMarkdown(report), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      closeout_status: report.closeout_status,
      ready_to_execute_manual_session: report.ready_to_execute_manual_session,
      ready_for_public_go: report.ready_for_public_go,
      scorecard_items_floor_proven: report.scorecard.items_floor_proven,
      scorecard_item_count: report.scorecard.item_count,
      release_evidence_score: report.scorecard.score_semantics.release_evidence_score,
      score_assumption_guard_pass: report.scorecard.score_assumption_guard_pass,
      pending_ids: report.scorecard.pending_ids,
      lanes: report.closeout_lanes.length,
      missing_commands: report.missing_commands.length,
      public_go_allowed: report.public_go_allowed,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
