import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const strategyPath = "docs/ops/PART1_970_EVIDENCE_STRATEGY.json";
const jsonOutput = path.join(outputDir, "PART1_970_EVIDENCE_STRATEGY_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_970_EVIDENCE_STRATEGY_AUDIT.md");
const expectedPendingIds = ["950-05", "950-14", "950-17", "950-20"];

const selfTestFalseGo = process.argv.includes("--self-test-false-go");
const selfTestUnder970 = process.argv.includes("--self-test-under-970");
const selfTestMissingLane = process.argv.includes("--self-test-missing-lane");
const selfTestPrematureAppGo = process.argv.includes("--self-test-premature-app-go");
const selfTestReleaseScoreConflation = process.argv.includes("--self-test-release-score-conflation");

async function readJson(relativePath) {
  const text = await readFile(path.join(root, relativePath), "utf8");
  return JSON.parse(text.replace(/^\uFEFF/u, ""));
}

function clean(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function check(id, requirement, ok, evidence) {
  return {
    id,
    requirement,
    status: ok ? "pass" : "fail",
    evidence,
  };
}

function renderMarkdown(report) {
  return [
    "# Part 1 970+ Evidence Strategy Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- self_test_false_go: ${report.self_test_false_go}`,
    `- self_test_under_970: ${report.self_test_under_970}`,
    `- self_test_missing_lane: ${report.self_test_missing_lane}`,
    `- self_test_premature_app_go: ${report.self_test_premature_app_go}`,
    `- self_test_release_score_conflation: ${report.self_test_release_score_conflation}`,
    "",
    "| id | status | requirement | evidence |",
    "| --- | --- | --- | --- |",
    ...report.checks.map((item) => `| ${item.id} | ${item.status} | ${clean(item.requirement)} | ${clean(item.evidence)} |`),
    "",
  ].join("\n");
}

const source = await readJson(strategyPath);
const strategy = structuredClone(source);

if (selfTestFalseGo) strategy.public_go_allowed = true;
if (selfTestUnder970) strategy.score_math.projected_total_at_manual_floor = 969;
if (selfTestMissingLane) strategy.manual_floor_lanes = strategy.manual_floor_lanes.filter((lane) => lane.scorecard_item_id !== "950-20");
if (selfTestPrematureAppGo) {
  strategy.toss_app_decision.current_recommendation = "app_go_now";
  strategy.toss_app_decision.app_public_go_allowed = true;
}
if (selfTestReleaseScoreConflation) {
  strategy.score_math.release_evidence_score = strategy.score_math.conservative_total;
  strategy.score_math.release_evidence_meets_950 = true;
  strategy.score_math.release_gap_to_950 = 0;
  strategy.score_math.product_value_tracking_not_release_ready = false;
  strategy.strict_release_readiness.release_evidence_score = strategy.score_math.conservative_total;
  strategy.strict_release_readiness.release_evidence_meets_950 = true;
  strategy.strict_release_readiness.release_gap_to_950 = 0;
  strategy.strict_release_readiness.conservative_total_is_release_readiness = true;
}

const laneIds = (strategy.manual_floor_lanes ?? []).map((lane) => lane.scorecard_item_id).sort();
const pendingIds = (strategy.score_math?.pending_item_ids ?? []).sort();
const stepText = (strategy.ten_step_strategy ?? []).map((step) => `${step.title} ${step.action} ${(step.commands ?? []).join(" ")}`).join("\n");
const guardText = (strategy.no_fabrication_policy ?? []).join("\n");
const assumptionText = (strategy.assumption_problem ?? []).join("\n");

const checks = [
  check(
    "STRATEGY-970-001",
    "Strategy board must be generated from the current state and keep Public GO closed.",
    strategy.schema === "donggrol.part1.970_evidence_strategy.v1" &&
      strategy.pass === true &&
      strategy.public_go_allowed === false &&
      strategy.manual_score_autofill_allowed === false,
    `schema=${strategy.schema}, sourcePass=${strategy.pass}, publicGo=${strategy.public_go_allowed}, autofill=${strategy.manual_score_autofill_allowed}`,
  ),
  check(
    "STRATEGY-970-002",
    "Score math must separate release evidence from conservative tracking and show a floor-only path to at least 970.",
    Number(strategy.score_math?.release_evidence_score ?? 0) < Number(strategy.score_math?.scorecard_target_total ?? 950) &&
      strategy.score_math?.release_evidence_meets_950 === false &&
      Number(strategy.score_math?.release_gap_to_950 ?? 0) > 0 &&
      Number(strategy.score_math?.conservative_total ?? 0) >= 950 &&
      strategy.score_math?.product_value_tracking_not_release_ready === true &&
      Number(strategy.score_math?.projected_total_at_manual_floor ?? 0) >= 970 &&
      Number(strategy.score_math?.projected_margin_over_970 ?? -1) >= 0,
    `release=${strategy.score_math?.release_evidence_score}, conservative=${strategy.score_math?.conservative_total}, gap=${strategy.score_math?.release_gap_to_950}, projected=${strategy.score_math?.projected_total_at_manual_floor}, margin=${strategy.score_math?.projected_margin_over_970}`,
  ),
  check(
    "STRATEGY-970-003",
    "Manual floor lanes must cover exactly the four unproven scorecard items.",
    laneIds.length === expectedPendingIds.length &&
      expectedPendingIds.every((id, index) => id === laneIds[index]) &&
      expectedPendingIds.every((id, index) => id === pendingIds[index]),
    `lanes=${laneIds.join(",")}, pending=${pendingIds.join(",")}`,
  ),
  check(
    "STRATEGY-970-004",
    "Assumption problem must explicitly distinguish readiness from real proof.",
    /Strict release evidence/i.test(assumptionText) &&
      /conservative_total/i.test(assumptionText) &&
      /product-value tracking/i.test(assumptionText) &&
      /BGM assets/i.test(assumptionText) &&
      /TTS console|listener score/i.test(assumptionText) &&
      /Desktop CDP/i.test(assumptionText) &&
      /Post-manual review/i.test(assumptionText) &&
      /Public GO/i.test(assumptionText),
    `assumptionTextLength=${assumptionText.length}`,
  ),
  check(
    "STRATEGY-970-005",
    "10-step strategy must include current-action routing, BGM context, BGM closeout, human TTS, TTS closeout, physical mobile, Mobile/Toss closeout, import, post-manual review, scorecard, and final closure.",
      /950-assumption-closure/i.test(stepText) &&
      /real-evidence-current-action/i.test(stepText) &&
      /970-real-evidence-doctor/i.test(stepText) &&
      /BGM context/i.test(stepText) &&
      /bgm-evidence-session/i.test(stepText) &&
      /bgm-evidence-closeout/i.test(stepText) &&
      /Human TTS|TTS/i.test(stepText) &&
      /tts-evidence-closeout/i.test(stepText) &&
      /Physical mobile|phone|WebView/i.test(stepText) &&
      /mobile-toss-evidence-closeout/i.test(stepText) &&
      /import/i.test(stepText) &&
      /Post-manual|post-manual/i.test(stepText) &&
      /scorecard/i.test(stepText) &&
      /final evidence closure|completion path/i.test(stepText),
    `steps=${(strategy.ten_step_strategy ?? []).length}`,
  ),
  check(
    "STRATEGY-970-006",
    "Audio policy must prove BGM system readiness while keeping TTS human listening required.",
    strategy.audio_policy?.bgm_system_pass === true &&
      Number(strategy.audio_policy?.bgm_track_count ?? 0) === 8 &&
      /console_ready|export_valid|waiting/i.test(strategy.audio_policy?.bgm_listening_console_status ?? "") &&
      strategy.audio_policy?.tts_human_listening_required === true &&
      strategy.audio_policy?.bgm_human_notes_are_context_not_proof === true,
    `bgm=${strategy.audio_policy?.bgm_system_pass}, tracks=${strategy.audio_policy?.bgm_track_count}, bgmConsole=${strategy.audio_policy?.bgm_listening_console_status}, ttsRequired=${strategy.audio_policy?.tts_human_listening_required}, bgmContext=${strategy.audio_policy?.bgm_human_notes_are_context_not_proof}`,
  ),
  check(
    "STRATEGY-970-007",
    "Toss/app decision must remain web-first until physical WebView proof exists.",
    strategy.toss_app_decision?.toss_inapp_candidate === true &&
      strategy.toss_app_decision?.physical_toss_proven === false &&
      strategy.toss_app_decision?.app_public_go_allowed === false &&
      /web_first_until_physical/i.test(strategy.toss_app_decision?.current_recommendation ?? ""),
    `candidate=${strategy.toss_app_decision?.toss_inapp_candidate}, physical=${strategy.toss_app_decision?.physical_toss_proven}, appGo=${strategy.toss_app_decision?.app_public_go_allowed}, rec=${strategy.toss_app_decision?.current_recommendation}`,
  ),
  check(
    "STRATEGY-970-008",
    "No-fabrication policy must block score autofill, BGM substitution, CDP substitution, premature review, and projected-score GO.",
    /auto-fill/i.test(guardText) &&
      /BGM system readiness/i.test(guardText) &&
      /desktop Chrome|CDP/i.test(guardText) &&
      /post-manual/i.test(guardText) &&
      /projected 979/i.test(guardText),
    `guardTextLength=${guardText.length}`,
  ),
  check(
    "STRATEGY-970-009",
    "Current-action policy must expose exactly the BGM context export as the next safe action.",
    strategy.current_action_policy?.single_next_action_enforced === true &&
      strategy.current_action_policy?.current_action === "create_bgm_context_export" &&
      strategy.current_action_policy?.required_export === "PART1_BGM_CHRONO_LISTENING_EXPORT.json" &&
      strategy.strict_release_readiness?.status === "release_blocked_real_evidence_pending" &&
      strategy.strict_release_readiness?.conservative_total_is_release_readiness === false,
    `single=${strategy.current_action_policy?.single_next_action_enforced}, action=${strategy.current_action_policy?.current_action}, export=${strategy.current_action_policy?.required_export}, strict=${strategy.strict_release_readiness?.status}`,
  ),
];

const failed = checks.filter((item) => item.status !== "pass");
const expectedRejected =
  (selfTestFalseGo && checks.find((item) => item.id === "STRATEGY-970-001")?.status === "fail") ||
  (selfTestUnder970 && checks.find((item) => item.id === "STRATEGY-970-002")?.status === "fail") ||
  (selfTestMissingLane && checks.find((item) => item.id === "STRATEGY-970-003")?.status === "fail") ||
  (selfTestPrematureAppGo && checks.find((item) => item.id === "STRATEGY-970-007")?.status === "fail") ||
  (selfTestReleaseScoreConflation && checks.find((item) => item.id === "STRATEGY-970-002")?.status === "fail");
const selfTestMode =
  selfTestFalseGo || selfTestUnder970 || selfTestMissingLane || selfTestPrematureAppGo || selfTestReleaseScoreConflation;
const pass = selfTestMode ? expectedRejected : failed.length === 0;

const report = {
  schema: "donggrol.part1.970_evidence_strategy_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  public_go_allowed: false,
  self_test_false_go: selfTestFalseGo,
  self_test_under_970: selfTestUnder970,
  self_test_missing_lane: selfTestMissingLane,
  self_test_premature_app_go: selfTestPrematureAppGo,
  self_test_release_score_conflation: selfTestReleaseScoreConflation,
  expected_rejected: selfTestMode ? expectedRejected : null,
  failed: failed.map((item) => item.id),
  checks,
  source_strategy: strategyPath,
};

if (!selfTestMode) {
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, renderMarkdown(report), "utf8");
}

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      checks: report.checks.length,
      failed: report.failed,
      public_go_allowed: report.public_go_allowed,
      self_test_false_go: report.self_test_false_go,
      self_test_under_970: report.self_test_under_970,
      self_test_missing_lane: report.self_test_missing_lane,
      self_test_premature_app_go: report.self_test_premature_app_go,
      self_test_release_score_conflation: report.self_test_release_score_conflation,
      expected_rejected: report.expected_rejected,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
