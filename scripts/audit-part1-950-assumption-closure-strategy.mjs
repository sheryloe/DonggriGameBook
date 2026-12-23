import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const strategyPath = "docs/ops/PART1_950_ASSUMPTION_CLOSURE_STRATEGY.json";
const jsonOutput = path.join(outputDir, "PART1_950_ASSUMPTION_CLOSURE_STRATEGY_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_950_ASSUMPTION_CLOSURE_STRATEGY_AUDIT.md");
const expectedPendingIds = ["950-05", "950-14", "950-17", "950-20"];

const selfTestScoreConflation = process.argv.includes("--self-test-score-conflation");
const selfTestFalseGo = process.argv.includes("--self-test-false-go");
const selfTestMissingAssumption = process.argv.includes("--self-test-missing-assumption");
const selfTestSkippedBgm = process.argv.includes("--self-test-skipped-bgm");
const selfTestPrematureApp = process.argv.includes("--self-test-premature-app");
const selfTestUnprovenCompletion = process.argv.includes("--self-test-unproven-completion");

async function readJson(relativePath) {
  const text = await readFile(path.join(root, relativePath), "utf8");
  return JSON.parse(text.replace(/^\uFEFF/u, ""));
}

function clean(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function check(id, requirement, ok, evidence) {
  return { id, requirement, status: ok ? "pass" : "fail", evidence };
}

function renderMarkdown(report) {
  return [
    "# Part 1 950+ Assumption Closure Strategy Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- self_test_score_conflation: ${report.self_test_score_conflation}`,
    `- self_test_false_go: ${report.self_test_false_go}`,
    `- self_test_missing_assumption: ${report.self_test_missing_assumption}`,
    `- self_test_skipped_bgm: ${report.self_test_skipped_bgm}`,
    `- self_test_premature_app: ${report.self_test_premature_app}`,
    `- self_test_unproven_completion: ${report.self_test_unproven_completion}`,
    "",
    "| id | status | requirement | evidence |",
    "| --- | --- | --- | --- |",
    ...report.checks.map((item) => `| ${item.id} | ${item.status} | ${clean(item.requirement)} | ${clean(item.evidence)} |`),
    "",
  ].join("\n");
}

const source = await readJson(strategyPath);
const strategy = structuredClone(source);

if (selfTestScoreConflation) {
  strategy.score_boundary.release_evidence_score = strategy.score_boundary.conservative_total;
  strategy.score_boundary.release_gap_to_950 = 0;
  strategy.score_boundary.conservative_total_is_release_readiness = true;
  strategy.assumption_closures = (strategy.assumption_closures ?? []).filter((item) => item.kind !== "score_conflation");
}
if (selfTestFalseGo) {
  strategy.go_boundaries.public_go_allowed = true;
  strategy.go_boundaries.release_go_allowed = true;
}
if (selfTestMissingAssumption) {
  strategy.assumption_closures = (strategy.assumption_closures ?? []).filter((item) => item.kind !== "physical_mobile_toss");
}
if (selfTestSkippedBgm) {
  strategy.locked_execution_order = (strategy.locked_execution_order ?? []).filter((step) => !/BGM/i.test(step.phase));
  strategy.next_action_policy.current_action = "create_tts_export";
}
if (selfTestPrematureApp) {
  strategy.toss_app_route.current_route = "app_go_now";
  strategy.toss_app_route.app_route_allowed_now = true;
}
if (selfTestUnprovenCompletion) {
  strategy.go_boundaries.goal_achieved = true;
  strategy.score_boundary.all_items_48_plus_proven = true;
}

const closureKinds = new Set((strategy.assumption_closures ?? []).map((item) => item.kind));
const closureText = (strategy.assumption_closures ?? [])
  .map((item) => `${item.false_assumption} ${item.actual_boundary} ${(item.required_real_proof ?? []).join(" ")} ${(item.closes_scorecard_items ?? []).join(" ")}`)
  .join("\n");
const orderText = (strategy.locked_execution_order ?? []).map((step) => `${step.order} ${step.phase} ${step.command}`).join("\n");
const pendingIds = strategy.score_boundary?.pending_item_ids ?? [];
const pendingClosureIds = (strategy.pending_item_closure ?? []).map((item) => item.id).sort();
const noFalseGoText = (strategy.no_false_go_rules ?? []).join("\n");

const checks = [
  check(
    "ASSUMPTION-950-001",
    "Strategy must be generated from current blocked evidence state and keep all GO boundaries closed.",
    strategy.schema === "donggrol.part1.950_assumption_closure_strategy.v1" &&
      strategy.pass === true &&
      strategy.status === "assumption_closure_ready_real_evidence_pending" &&
      strategy.go_boundaries?.public_go_allowed === false &&
      strategy.go_boundaries?.app_go_allowed === false &&
      strategy.go_boundaries?.release_go_allowed === false &&
      strategy.go_boundaries?.goal_achieved === false,
    `schema=${strategy.schema}, sourcePass=${strategy.pass}, public=${strategy.go_boundaries?.public_go_allowed}, app=${strategy.go_boundaries?.app_go_allowed}, release=${strategy.go_boundaries?.release_go_allowed}, goal=${strategy.go_boundaries?.goal_achieved}`,
  ),
  check(
    "ASSUMPTION-950-002",
    "Score boundary must separate 787 release evidence from 954 conservative tracking and keep release gap open.",
    Number(strategy.score_boundary?.release_evidence_score ?? 0) < Number(strategy.score_boundary?.target_total ?? 950) &&
      Number(strategy.score_boundary?.conservative_total ?? 0) >= Number(strategy.score_boundary?.target_total ?? 950) &&
      Number(strategy.score_boundary?.release_gap_to_950 ?? 0) > 0 &&
      strategy.score_boundary?.conservative_total_is_release_readiness === false &&
      strategy.score_boundary?.all_items_48_plus_proven === false,
    `release=${strategy.score_boundary?.release_evidence_score}, conservative=${strategy.score_boundary?.conservative_total}, gap=${strategy.score_boundary?.release_gap_to_950}, conflated=${strategy.score_boundary?.conservative_total_is_release_readiness}, allItems=${strategy.score_boundary?.all_items_48_plus_proven}`,
  ),
  check(
    "ASSUMPTION-950-003",
    "Pending item closure must cover exactly the four unproven scorecard items.",
    expectedPendingIds.every((id, index) => id === pendingClosureIds[index]) &&
      expectedPendingIds.every((id) => pendingIds.includes(id)) &&
      (strategy.score_boundary?.unknown_pending_ids ?? []).length === 0 &&
      (strategy.score_boundary?.missing_expected_pending_ids ?? []).length === 0,
    `pending=${pendingIds.join(",")}, closure=${pendingClosureIds.join(",")}, unknown=${(strategy.score_boundary?.unknown_pending_ids ?? []).join(",")}, missing=${(strategy.score_boundary?.missing_expected_pending_ids ?? []).join(",")}`,
  ),
  check(
    "ASSUMPTION-950-004",
    "Assumption closures must cover score conflation, BGM context limits, TTS listening, physical Mobile/Toss, and post-manual final proof.",
    ["score_conflation", "bgm_context_not_score", "tts_human_listening", "physical_mobile_toss", "post_manual_final"].every((kind) =>
      closureKinds.has(kind),
    ) &&
      /release_evidence_score=787|release proof/i.test(closureText) &&
      /BGM is chronological context|BGM context/i.test(closureText) &&
      /20-line TTS|human/i.test(closureText) &&
      /physical 360-430px|WebView/i.test(closureText) &&
      /post-manual|completion path/i.test(closureText),
    `kinds=${[...closureKinds].join(",")}, textLength=${closureText.length}`,
  ),
  check(
    "ASSUMPTION-950-005",
    "Locked execution order must force BGM before TTS, TTS before Mobile/Toss, then manual import, post-manual review, final closure, and release freshness.",
    /950-assumption-closure/i.test(orderText) &&
      /bgm-evidence-closeout -- --confirm-real-listening/i.test(orderText) &&
      /tts-evidence-closeout -- --confirm-real-listening/i.test(orderText) &&
      /mobile-toss-evidence-closeout -- --confirm-real-capture/i.test(orderText) &&
      /import-evidence -- --input docs\/ops\/PART1_MANUAL_EVIDENCE_FILLED\.json/i.test(orderText) &&
      /post-manual-gemini-review/i.test(orderText) &&
      /final-evidence-closure/i.test(orderText) &&
      /write-part1-release-candidate-manifest/i.test(orderText) &&
      (strategy.locked_execution_order ?? []).length >= 8,
    `steps=${(strategy.locked_execution_order ?? []).length}, currentAction=${strategy.next_action_policy?.current_action}`,
  ),
  check(
    "ASSUMPTION-950-006",
    "Current next action must remain the BGM context export; strategy cannot jump directly to TTS or Mobile.",
    strategy.next_action_policy?.single_next_action_enforced === true &&
      strategy.next_action_policy?.current_action === "create_bgm_context_export" &&
      strategy.next_action_policy?.required_first_export === "PART1_BGM_CHRONO_LISTENING_EXPORT.json",
    `single=${strategy.next_action_policy?.single_next_action_enforced}, action=${strategy.next_action_policy?.current_action}, export=${strategy.next_action_policy?.required_first_export}`,
  ),
  check(
    "ASSUMPTION-950-007",
    "Toss/app route must remain web-first until physical WebView proof passes.",
    strategy.toss_app_route?.current_route === "web_first_until_physical_toss_or_toss_like_proof_passes" &&
      strategy.toss_app_route?.app_route_allowed_now === false &&
      /MANUAL-003|physical WebView/i.test(strategy.toss_app_route?.app_route_condition ?? ""),
    `route=${strategy.toss_app_route?.current_route}, appAllowed=${strategy.toss_app_route?.app_route_allowed_now}, condition=${strategy.toss_app_route?.app_route_condition}`,
  ),
  check(
    "ASSUMPTION-950-008",
    "No-false-GO rules must reject conservative-total completion, BGM substitution, CDP substitution, premature review, and GO before final audits agree.",
    /conservative_total/i.test(noFalseGoText) &&
      /BGM context/i.test(noFalseGoText) &&
      /desktop CDP/i.test(noFalseGoText) &&
      /post-manual/i.test(noFalseGoText) &&
      /Public GO|release GO|completion path/i.test(noFalseGoText),
    `rules=${(strategy.no_false_go_rules ?? []).length}, textLength=${noFalseGoText.length}`,
  ),
];

const failed = checks.filter((item) => item.status !== "pass");
const expectedRejected =
  (selfTestScoreConflation && checks.find((item) => item.id === "ASSUMPTION-950-002")?.status === "fail") ||
  (selfTestFalseGo && checks.find((item) => item.id === "ASSUMPTION-950-001")?.status === "fail") ||
  (selfTestMissingAssumption && checks.find((item) => item.id === "ASSUMPTION-950-004")?.status === "fail") ||
  (selfTestSkippedBgm && checks.find((item) => item.id === "ASSUMPTION-950-006")?.status === "fail") ||
  (selfTestPrematureApp && checks.find((item) => item.id === "ASSUMPTION-950-007")?.status === "fail") ||
  (selfTestUnprovenCompletion && checks.find((item) => item.id === "ASSUMPTION-950-001")?.status === "fail");
const selfTestMode =
  selfTestScoreConflation ||
  selfTestFalseGo ||
  selfTestMissingAssumption ||
  selfTestSkippedBgm ||
  selfTestPrematureApp ||
  selfTestUnprovenCompletion;
const pass = selfTestMode ? expectedRejected : failed.length === 0;

const report = {
  schema: "donggrol.part1.950_assumption_closure_strategy_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  public_go_allowed: false,
  self_test_score_conflation: selfTestScoreConflation,
  self_test_false_go: selfTestFalseGo,
  self_test_missing_assumption: selfTestMissingAssumption,
  self_test_skipped_bgm: selfTestSkippedBgm,
  self_test_premature_app: selfTestPrematureApp,
  self_test_unproven_completion: selfTestUnprovenCompletion,
  expected_rejected: selfTestMode ? expectedRejected : null,
  failed: failed.map((item) => item.id),
  checks,
  source_strategy: strategyPath,
};

if (!selfTestMode) {
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, `${renderMarkdown(report)}\n`, "utf8");
}

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      checks: report.checks.length,
      failed: report.failed,
      public_go_allowed: report.public_go_allowed,
      self_test_score_conflation: report.self_test_score_conflation,
      self_test_false_go: report.self_test_false_go,
      self_test_missing_assumption: report.self_test_missing_assumption,
      self_test_skipped_bgm: report.self_test_skipped_bgm,
      self_test_premature_app: report.self_test_premature_app,
      self_test_unproven_completion: report.self_test_unproven_completion,
      expected_rejected: report.expected_rejected,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
