import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const jsonPath = "docs/ops/PART1_970_MANUAL_EVIDENCE_KICKOFF.json";
const htmlPath = "docs/ops/PART1_970_MANUAL_EVIDENCE_KICKOFF.html";
const strategyPath = "docs/ops/PART1_970_EVIDENCE_STRATEGY.json";
const jsonOut = path.join(root, "docs", "ops", "PART1_970_MANUAL_EVIDENCE_KICKOFF_AUDIT.json");
const mdOut = path.join(root, "docs", "ops", "PART1_970_MANUAL_EVIDENCE_KICKOFF_AUDIT.md");

const selfTestFalseGo = process.argv.includes("--self-test-false-go");
const selfTestAutofill = process.argv.includes("--self-test-autofill");
const selfTestMissingArtifact = process.argv.includes("--self-test-missing-artifact");
const selfTestMissingLane = process.argv.includes("--self-test-missing-lane");
const selfTestStaleStrategy = process.argv.includes("--self-test-stale-strategy");
const selfTest = selfTestFalseGo || selfTestAutofill || selfTestMissingArtifact || selfTestMissingLane || selfTestStaleStrategy;

const expectedLaneIds = ["950-05", "950-14", "950-17", "950-20"];
const requiredExportIds = ["BGM", "TTS", "MOBILE_TOSS"];
const requiredCommands = [
  "qa:part1:bgm-listening-console",
  "qa:part1:tts-human-listening-export",
  "ops:part1:apply-tts-comparison",
  "qa:part1:mobile-toss-capture-export",
  "ops:part1:evidence-assets",
  "ops:part1:evidence-asset-proof-bind",
  "ops:part1:apply-mobile-toss-capture",
  "ops:part1:import-evidence",
  "qa:part1:post-manual-98",
  "qa:part1:950-scorecard",
  "qa:part1:release-candidate",
  "qa:part1:completion-path",
];

async function readJson(relativePath) {
  return JSON.parse(await fs.readFile(path.join(root, relativePath), "utf8"));
}

function markdownTable(rows) {
  return [
    "| id | status | evidence |",
    "| --- | --- | --- |",
    ...rows.map((row) => `| ${row.id} | ${row.status} | ${String(row.evidence).replaceAll("|", "/")} |`),
  ].join("\n");
}

function check(checks, id, title, condition, evidence) {
  checks.push({ id, title, pass: Boolean(condition), status: condition ? "pass" : "fail", evidence });
}

const source = await readJson(jsonPath);
const strategy = await readJson(strategyPath);
const html = await fs.readFile(path.join(root, htmlPath), "utf8");
const pack = structuredClone(source);

if (selfTestFalseGo) {
  pack.public_go_allowed = true;
  pack.app_go_allowed = true;
  pack.real_goal_achieved = true;
}
if (selfTestAutofill) {
  pack.manual_score_autofill_allowed = true;
  pack.proof_generated = true;
  pack.operator_exports[1].ready_for_apply = true;
}
if (selfTestMissingArtifact) {
  pack.staged_artifacts[0].exists = false;
  pack.missing_artifacts = [pack.staged_artifacts[0].file];
}
if (selfTestMissingLane) {
  pack.remaining_manual_lanes = pack.remaining_manual_lanes.filter((lane) => lane.scorecard_item_id !== "950-20");
}
if (selfTestStaleStrategy) {
  pack.source_strategy_generated_at = "2000-01-01T00:00:00.000Z";
}

const checks = [];
const laneIds = (pack.remaining_manual_lanes ?? []).map((lane) => lane.scorecard_item_id).sort();
const exportIds = (pack.operator_exports ?? []).map((item) => item.id).sort();
const commandText = (pack.execution_commands ?? []).map((item) => item.command).join("\n");
const policyText = (pack.no_fabrication_policy ?? []).join("\n");
const htmlNetworkWriteSurface = /\b(fetch|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|postMessage)\b/i.test(html);

check(
  checks,
  "KICKOFF-001",
  "Kickoff pack is a safe waiting artifact, not proof.",
  pack.schema === "donggrol.part1.970_manual_evidence_kickoff.v1" &&
    pack.pass === true &&
    pack.template_only === true &&
    pack.proof_generated === false &&
    pack.public_go_allowed === false &&
    pack.app_go_allowed === false &&
    pack.real_goal_achieved === false &&
    pack.manual_score_autofill_allowed === false,
  `schema=${pack.schema}, proof=${pack.proof_generated}, public=${pack.public_go_allowed}, app=${pack.app_go_allowed}, autofill=${pack.manual_score_autofill_allowed}`,
);

check(
  checks,
  "KICKOFF-002",
  "Score math remains 954 now and projected 979 only after manual floors.",
  Number(pack.score_math?.current_total ?? 0) === 954 &&
    Number(pack.score_math?.projected_total_at_manual_floor ?? 0) === 979 &&
    pack.score_math?.all_items_48_plus_proven === false,
  `current=${pack.score_math?.current_total}, projected=${pack.score_math?.projected_total_at_manual_floor}, all=${pack.score_math?.all_items_48_plus_proven}`,
);

check(
  checks,
  "KICKOFF-003",
  "All four remaining manual lanes are present.",
  JSON.stringify(laneIds) === JSON.stringify([...expectedLaneIds].sort()),
  `lanes=${laneIds.join(",")}`,
);

check(
  checks,
  "KICKOFF-004",
  "BGM, TTS, and Mobile/Toss export surfaces are all present.",
  requiredExportIds.every((id) => exportIds.includes(id)) &&
    /PART1_BGM_CHRONO_LISTENING_CONSOLE\.html/.test(JSON.stringify(pack.operator_exports)) &&
    /PART1_TTS_20LINE_LISTENING_CONSOLE\.html/.test(JSON.stringify(pack.operator_exports)) &&
    /PART1_MOBILE_TOSS_CAPTURE_CONSOLE\.html/.test(JSON.stringify(pack.operator_exports)),
  `exports=${exportIds.join(",")}`,
);

check(
  checks,
  "KICKOFF-005",
  "Required validation, apply, import, review, scorecard, and closure commands are listed.",
  requiredCommands.every((needle) => commandText.includes(needle)),
  `commands=${requiredCommands.filter((needle) => commandText.includes(needle)).length}/${requiredCommands.length}`,
);

const stagedCount = (pack.staged_artifacts ?? []).length;
const missingCount = (pack.staged_artifacts ?? []).filter((item) => item.exists !== true).length + (pack.missing_artifacts ?? []).length;
check(
  checks,
  "KICKOFF-006",
  "All staged artifacts exist and staging commands passed.",
  stagedCount >= 20 && missingCount === 0 && Number(pack.stage_failed_count ?? 1) === 0,
  `staged=${stagedCount}, missing=${missingCount}, stageFailed=${pack.stage_failed_count}`,
);

check(
  checks,
  "KICKOFF-007",
  "HTML is local operator guidance with no network/storage write surface.",
  /PART1_BGM_CHRONO_LISTENING_CONSOLE\.html/.test(html) &&
    /PART1_TTS_20LINE_LISTENING_CONSOLE\.html/.test(html) &&
    /PART1_MOBILE_TOSS_CAPTURE_CONSOLE\.html/.test(html) &&
    !htmlNetworkWriteSurface,
  `htmlNetwork=${htmlNetworkWriteSurface}`,
);

check(
  checks,
  "KICKOFF-008",
  "Strategy timestamp is current and no-fabrication policy blocks substitutions.",
  pack.source_strategy_generated_at === strategy.generated_at &&
    /Do not score/i.test(policyText) &&
    /BGM context/i.test(policyText) &&
    /Public GO/i.test(policyText) &&
    /post-manual/i.test(policyText),
  `packStrategy=${pack.source_strategy_generated_at}, strategy=${strategy.generated_at}`,
);

const failed = checks.filter((item) => !item.pass);
const reportPass = failed.length === 0;
const expectedRejected = selfTest ? !reportPass : null;
const pass = selfTest ? expectedRejected === true : reportPass;

const report = {
  schema: "donggrol.part1.970_manual_evidence_kickoff_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  report_pass: reportPass,
  status: reportPass ? "kickoff_ready_real_evidence_pending" : "kickoff_invalid",
  expected_rejected: expectedRejected,
  self_test: selfTest
    ? {
        false_go: selfTestFalseGo,
        autofill: selfTestAutofill,
        missing_artifact: selfTestMissingArtifact,
        missing_lane: selfTestMissingLane,
        stale_strategy: selfTestStaleStrategy,
      }
    : null,
  public_go_allowed: false,
  manual_score_autofill_allowed: false,
  real_goal_achieved: false,
  failed: failed.map((item) => item.id),
  checks,
  artifacts: {
    source_json: jsonPath,
    source_html: htmlPath,
    json: "docs/ops/PART1_970_MANUAL_EVIDENCE_KICKOFF_AUDIT.json",
    markdown: "docs/ops/PART1_970_MANUAL_EVIDENCE_KICKOFF_AUDIT.md",
  },
};

if (!selfTest) {
  await fs.writeFile(jsonOut, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await fs.writeFile(
    mdOut,
    [
      "# Part 1 970 Manual Evidence Kickoff Audit",
      "",
      `- generated_at: ${report.generated_at}`,
      `- pass: ${report.pass}`,
      `- status: ${report.status}`,
      `- public_go_allowed: ${report.public_go_allowed}`,
      `- manual_score_autofill_allowed: ${report.manual_score_autofill_allowed}`,
      "",
      markdownTable(checks),
      "",
    ].join("\n"),
    "utf8",
  );
}

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      status: report.status,
      failed: report.failed,
      expected_rejected: report.expected_rejected,
      public_go_allowed: report.public_go_allowed,
      manual_score_autofill_allowed: report.manual_score_autofill_allowed,
      json: report.artifacts.json,
      markdown: report.artifacts.markdown,
    },
    null,
    2,
  ),
);

if (!pass) process.exitCode = 1;
