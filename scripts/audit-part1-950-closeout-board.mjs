import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_950_CLOSEOUT_BOARD_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_950_CLOSEOUT_BOARD_AUDIT.md");
const selfTestFalseGo = process.argv.includes("--self-test-false-go");
const selfTestMissingLane = process.argv.includes("--self-test-missing-lane");

async function readJson(relativePath) {
  const text = await readFile(path.join(root, relativePath), "utf8");
  return JSON.parse(text.replace(/^\uFEFF/u, ""));
}

function check(id, requirement, ok, evidence) {
  return {
    id,
    requirement,
    status: ok ? "pass" : "fail",
    evidence,
  };
}

function clean(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function renderMarkdown(report) {
  return [
    "# Part 1 950 Closeout Board Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- self_test_false_go: ${report.self_test_false_go}`,
    `- self_test_missing_lane: ${report.self_test_missing_lane}`,
    "",
    "| id | status | requirement | evidence |",
    "| --- | --- | --- | --- |",
    ...report.checks.map((item) => `| ${item.id} | ${item.status} | ${clean(item.requirement)} | ${clean(item.evidence)} |`),
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });

const [sourceBoard, scorecard, manualGoKit, closeoutChain] = await Promise.all([
  readJson("docs/ops/PART1_950_CLOSEOUT_BOARD.json"),
  readJson("docs/ops/PART1_950_SCORECARD_AUDIT.json"),
  readJson("docs/ops/PART1_MANUAL_GO_KIT.json"),
  readJson("docs/ops/PART1_POST_MANUAL_CLOSEOUT_CHAIN.json"),
]);

const board = {
  ...sourceBoard,
  public_go_allowed: selfTestFalseGo ? true : sourceBoard.public_go_allowed,
  closeout_lanes: selfTestMissingLane ? (sourceBoard.closeout_lanes ?? []).filter((lane) => lane.scorecard_item_id !== "950-20") : sourceBoard.closeout_lanes,
};
const pendingIds = (scorecard.items ?? []).filter((item) => item.floor_proven !== true).map((item) => item.id).sort();
const laneIds = (board.closeout_lanes ?? []).map((lane) => lane.scorecard_item_id).sort();
const pendingLaneIds = laneIds.filter((id) => pendingIds.includes(id)).sort();
const commands = (board.closeout_lanes ?? []).flatMap((lane) => lane.commands ?? []);
const exactRunCommands = (board.exact_run_order ?? []).map((step) => step.command);
const allCommands = [...commands, ...exactRunCommands];
const requiredCommandFragments = [
  "manual-workbench",
  "dev:part1",
  "evidence-assets",
  "import-evidence",
  "post-manual-gemini-review",
  "post-manual-98",
  "950-scorecard",
  "final-evidence-closure",
  "completion-path",
];
const allGuardText = [
  ...(board.no_fabrication_policy ?? []),
  ...(board.closeout_lanes ?? []).flatMap((lane) => lane.no_fabrication_guards ?? []),
].join("\n");

const checks = [
  check(
    "CLOSEOUT-001",
    "Board must be generated from the current 950 scorecard and keep Public GO closed.",
    board.pass === true && board.public_go_allowed === false && board.ready_for_public_go === false,
    `boardPass=${board.pass}, publicGo=${board.public_go_allowed}, readyForPublicGo=${board.ready_for_public_go}`,
  ),
  check(
    "CLOSEOUT-002",
    "Board pending lanes must cover every current unproven scorecard item.",
    pendingIds.length === pendingLaneIds.length && pendingIds.every((id, index) => id === pendingLaneIds[index]),
    `pending=${pendingIds.join(",")}, covered=${pendingLaneIds.join(",")}`,
  ),
  check(
    "CLOSEOUT-003",
    "Board must not hide automatic scorecard failures.",
    Number(scorecard.automatic_items_below_floor ?? 1) === 0 && (board.unknown_pending_ids ?? []).length === 0,
    `automaticBelow=${scorecard.automatic_items_below_floor}, unknown=${(board.unknown_pending_ids ?? []).join(",")}`,
  ),
  check(
    "CLOSEOUT-004",
    "Every lane must include gates, artifacts, commands, pass criteria, and no-fabrication guards.",
    (board.closeout_lanes ?? []).every(
      (lane) =>
        (lane.required_gates ?? []).length >= 1 &&
        (lane.required_artifacts ?? []).length >= 1 &&
        (lane.commands ?? []).length >= 1 &&
        (lane.pass_criteria ?? []).length >= 1 &&
        (lane.no_fabrication_guards ?? []).length >= 1,
    ),
    `lanes=${(board.closeout_lanes ?? []).length}`,
  ),
  check(
    "CLOSEOUT-005",
    "Exact run order must include manual TTS, physical mobile, import, post-manual review, scorecard, final closure, and completion path.",
    requiredCommandFragments.every((fragment) => allCommands.some((command) => command.includes(fragment))),
    `commands=${allCommands.length}`,
  ),
  check(
    "CLOSEOUT-006",
    "No-fabrication policy must explicitly block auto-filled human scores, desktop-only mobile proof, premature review, and premature GO.",
    /Human TTS scores/i.test(allGuardText) &&
      /desktop Chrome alone|desktop-only/i.test(allGuardText) &&
      /Post-manual review/i.test(allGuardText) &&
      /Public GO/i.test(allGuardText),
    `guardTextLength=${allGuardText.length}`,
  ),
  check(
    "CLOSEOUT-007",
    "Board must align with existing Manual GO Kit and closeout chain readiness.",
    manualGoKit.public_go_allowed === false &&
      manualGoKit.manual_score_autofill_allowed === false &&
      closeoutChain.pass === true &&
      closeoutChain.public_go_allowed === false,
    `goKitPublic=${manualGoKit.public_go_allowed}, autofill=${manualGoKit.manual_score_autofill_allowed}, chainPass=${closeoutChain.pass}, chainPublic=${closeoutChain.public_go_allowed}`,
  ),
  check(
    "CLOSEOUT-008",
    "Current board should be ready for manual session execution, not ready for public GO.",
    board.ready_to_execute_manual_session === true && board.ready_for_public_go === false,
    `readyManual=${board.ready_to_execute_manual_session}, readyPublic=${board.ready_for_public_go}`,
  ),
];

const failed = checks.filter((item) => item.status !== "pass");
const expectedSelfTestRejected =
  (selfTestFalseGo && checks.find((item) => item.id === "CLOSEOUT-001")?.status === "fail") ||
  (selfTestMissingLane && checks.find((item) => item.id === "CLOSEOUT-002")?.status === "fail");
const pass = selfTestFalseGo || selfTestMissingLane ? expectedSelfTestRejected : failed.length === 0;
const report = {
  schema: "donggrol.part1.950_closeout_board_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  public_go_allowed: false,
  self_test_false_go: selfTestFalseGo,
  self_test_missing_lane: selfTestMissingLane,
  expected_self_test_rejected: selfTestFalseGo || selfTestMissingLane ? expectedSelfTestRejected : null,
  failed: failed.map((item) => item.id),
  checks,
  source_board: "docs/ops/PART1_950_CLOSEOUT_BOARD.json",
  source_scorecard: "docs/ops/PART1_950_SCORECARD_AUDIT.json",
};

if (!selfTestFalseGo && !selfTestMissingLane) {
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
      self_test_missing_lane: report.self_test_missing_lane,
      expected_self_test_rejected: report.expected_self_test_rejected,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
