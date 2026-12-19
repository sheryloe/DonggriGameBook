import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const runwayPath = "docs/ops/PART1_REAL_EVIDENCE_SESSION_RUNWAY.json";
const htmlPath = "docs/ops/PART1_REAL_EVIDENCE_SESSION_RUNWAY.html";
const jsonOutput = path.join(outputDir, "PART1_REAL_EVIDENCE_SESSION_RUNWAY_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_REAL_EVIDENCE_SESSION_RUNWAY_AUDIT.md");

const selfTestFalseGo = process.argv.includes("--self-test-false-go");
const selfTestSkipBgm = process.argv.includes("--self-test-skip-bgm");
const selfTestUnlockTts = process.argv.includes("--self-test-unlock-tts");
const selfTestDirectImport = process.argv.includes("--self-test-direct-import");
const selfTestExportForged = process.argv.includes("--self-test-export-forged");

async function readJson(relativePath) {
  const text = await readFile(path.join(root, relativePath), "utf8");
  return JSON.parse(text.replace(/^\uFEFF/u, ""));
}

async function readText(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

function clean(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function check(id, requirement, ok, evidence) {
  return { id, requirement, status: ok ? "pass" : "fail", evidence };
}

function renderMarkdown(report) {
  return [
    "# Part 1 Real Evidence Session Runway Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- self_test_false_go: ${report.self_test_false_go}`,
    `- self_test_skip_bgm: ${report.self_test_skip_bgm}`,
    `- self_test_unlock_tts: ${report.self_test_unlock_tts}`,
    `- self_test_direct_import: ${report.self_test_direct_import}`,
    `- self_test_export_forged: ${report.self_test_export_forged}`,
    "",
    "| id | status | requirement | evidence |",
    "| --- | --- | --- | --- |",
    ...report.checks.map((item) => `| ${item.id} | ${item.status} | ${clean(item.requirement)} | ${clean(item.evidence)} |`),
    "",
  ].join("\n");
}

const source = await readJson(runwayPath);
let html = await readText(htmlPath);
const runway = structuredClone(source);

if (selfTestFalseGo) {
  runway.public_go_allowed = true;
  runway.go_boundaries.public_go_allowed = true;
  runway.go_boundaries.release_go_allowed = true;
}
if (selfTestSkipBgm) {
  runway.current_action.current_action = "create_tts_export";
  runway.runway_steps = runway.runway_steps.filter((step) => step.id !== "BGM_CONTEXT");
}
if (selfTestUnlockTts) {
  const tts = runway.runway_steps.find((step) => step.id === "TTS_HUMAN_LISTENING");
  if (tts) tts.state = "unlocked";
}
if (selfTestDirectImport) {
  const bgm = runway.runway_steps.find((step) => step.id === "BGM_CONTEXT");
  if (bgm) bgm.closeout_command = "npm run ops:part1:import-bgm-context -- --confirm-real-listening";
  html = html.replace("bgm-evidence-closeout", "import-bgm-context");
}
if (selfTestExportForged) {
  const bgm = runway.export_watch.find((entry) => entry.lane === "bgm");
  if (bgm) bgm.repo.exists = true;
}

const steps = runway.runway_steps ?? [];
const stepsById = new Map(steps.map((step) => [step.id, step]));
const exportWatch = runway.export_watch ?? [];
const commandText = steps.map((step) => `${step.closeout_command} ${step.qa_command}`).join("\n");
const hardStopText = (runway.hard_stops ?? []).join("\n");
const bgmExport = exportWatch.find((entry) => entry.lane === "bgm");
const ttsExport = exportWatch.find((entry) => entry.lane === "tts");
const mobileExport = exportWatch.find((entry) => entry.lane === "mobile");
const manualExport = exportWatch.find((entry) => entry.lane === "manualFilled");

const checks = [
  check(
    "RUNWAY-001",
    "Runway must reflect current blocked evidence state and keep all GO boundaries closed.",
    runway.schema === "donggrol.part1.real_evidence_session_runway.v1" &&
      runway.pass === true &&
      runway.public_go_allowed === false &&
      runway.go_boundaries?.public_go_allowed === false &&
      runway.go_boundaries?.app_go_allowed === false &&
      runway.go_boundaries?.release_go_allowed === false &&
      runway.go_boundaries?.goal_achieved === false,
    `schema=${runway.schema}, sourcePass=${runway.pass}, public=${runway.public_go_allowed}, app=${runway.go_boundaries?.app_go_allowed}, release=${runway.go_boundaries?.release_go_allowed}, goal=${runway.go_boundaries?.goal_achieved}`,
  ),
  check(
    "RUNWAY-002",
    "Score boundary must keep release evidence below 950 while conservative tracking is not release readiness.",
    Number(runway.score_boundary?.release_evidence_score ?? 0) === 787 &&
      Number(runway.score_boundary?.conservative_total ?? 0) === 954 &&
      Number(runway.score_boundary?.items_floor_proven ?? 0) === 16 &&
      runway.score_boundary?.all_items_48_plus_proven === false,
    `release=${runway.score_boundary?.release_evidence_score}, conservative=${runway.score_boundary?.conservative_total}, proven=${runway.score_boundary?.items_floor_proven}, all=${runway.score_boundary?.all_items_48_plus_proven}`,
  ),
  check(
    "RUNWAY-003",
    "Current action must remain BGM context export and the first step must be the only unlocked step.",
    runway.current_action?.single_next_action_enforced === true &&
      runway.current_action?.current_action === "create_bgm_context_export" &&
      steps.length === 5 &&
      steps[0]?.id === "BGM_CONTEXT" &&
      steps[0]?.state === "unlocked" &&
      steps.slice(1).every((step) => step.state === "locked"),
    `single=${runway.current_action?.single_next_action_enforced}, action=${runway.current_action?.current_action}, steps=${steps.map((step) => `${step.id}:${step.state}`).join(",")}`,
  ),
  check(
    "RUNWAY-004",
    "Export watch must prove no real BGM/TTS/Mobile/manual export is present yet.",
    bgmExport?.repo?.exists === false &&
      bgmExport?.downloads?.exists === false &&
      ttsExport?.repo?.exists === false &&
      ttsExport?.downloads?.exists === false &&
      mobileExport?.repo?.exists === false &&
      mobileExport?.downloads?.exists === false &&
      manualExport?.repo?.exists === false &&
      manualExport?.downloads?.exists === false,
    `bgm=${bgmExport?.repo?.exists}/${bgmExport?.downloads?.exists}, tts=${ttsExport?.repo?.exists}/${ttsExport?.downloads?.exists}, mobile=${mobileExport?.repo?.exists}/${mobileExport?.downloads?.exists}, manual=${manualExport?.repo?.exists}/${manualExport?.downloads?.exists}`,
  ),
  check(
    "RUNWAY-005",
    "Runway commands must use closeout runners for BGM, TTS, and Mobile/Toss rather than direct importers.",
    /bgm-evidence-closeout -- --confirm-real-listening/i.test(commandText) &&
      /tts-evidence-closeout -- --confirm-real-listening/i.test(commandText) &&
      /mobile-toss-evidence-closeout -- --confirm-real-capture/i.test(commandText) &&
      !/import-bgm-context -- --confirm-real-listening/i.test(commandText) &&
      !/import-tts-listening -- --confirm-real-listening/i.test(commandText) &&
      !/import-mobile-toss-capture -- --confirm-real-capture/i.test(commandText),
    `commandTextLength=${commandText.length}`,
  ),
  check(
    "RUNWAY-006",
    "HTML runway must expose the BGM operator packet and avoid false GO language.",
    /PART1_BGM_OPERATOR_OPEN_PACKET\.html/i.test(html) &&
      /Part 1 Real Evidence Session Runway/i.test(html) &&
      !/public go allowed[^<]*true/i.test(html) &&
      !/release go allowed[^<]*true/i.test(html),
    `htmlLength=${html.length}`,
  ),
  check(
    "RUNWAY-007",
    "Hard stops must forbid export fabrication, TTS/Mobile premature unlock, filled-evidence import before real lanes, and conservative-total completion.",
    /real operator action/i.test(hardStopText) &&
      /unlock TTS until BGM/i.test(hardStopText) &&
      /unlock Mobile\/Toss until TTS/i.test(hardStopText) &&
      /filled evidence until BGM, TTS, and Mobile\/Toss/i.test(hardStopText) &&
      /conservative_total/i.test(hardStopText),
    `hardStops=${(runway.hard_stops ?? []).length}`,
  ),
  check(
    "RUNWAY-008",
    "Each evidence lane must declare its expected export and QA command.",
    ["BGM_CONTEXT", "TTS_HUMAN_LISTENING", "MOBILE_TOSS_PHYSICAL", "MANUAL_FILLED_EVIDENCE", "POST_MANUAL_FINAL_PROOF"].every(
      (id) => stepsById.has(id) && stepsById.get(id).expected_export && stepsById.get(id).qa_command,
    ),
    `ids=${steps.map((step) => step.id).join(",")}`,
  ),
];

const failed = checks.filter((item) => item.status !== "pass");
const expectedRejected =
  (selfTestFalseGo && checks.find((item) => item.id === "RUNWAY-001")?.status === "fail") ||
  (selfTestSkipBgm && checks.find((item) => item.id === "RUNWAY-003")?.status === "fail") ||
  (selfTestUnlockTts && checks.find((item) => item.id === "RUNWAY-003")?.status === "fail") ||
  (selfTestDirectImport && checks.find((item) => item.id === "RUNWAY-005")?.status === "fail") ||
  (selfTestExportForged && checks.find((item) => item.id === "RUNWAY-004")?.status === "fail");
const selfTestMode = selfTestFalseGo || selfTestSkipBgm || selfTestUnlockTts || selfTestDirectImport || selfTestExportForged;
const pass = selfTestMode ? expectedRejected : failed.length === 0;

const report = {
  schema: "donggrol.part1.real_evidence_session_runway_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  public_go_allowed: false,
  self_test_false_go: selfTestFalseGo,
  self_test_skip_bgm: selfTestSkipBgm,
  self_test_unlock_tts: selfTestUnlockTts,
  self_test_direct_import: selfTestDirectImport,
  self_test_export_forged: selfTestExportForged,
  expected_rejected: selfTestMode ? expectedRejected : null,
  failed: failed.map((item) => item.id),
  checks,
  source_runway: runwayPath,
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
      self_test_false_go: report.self_test_false_go,
      self_test_skip_bgm: report.self_test_skip_bgm,
      self_test_unlock_tts: report.self_test_unlock_tts,
      self_test_direct_import: report.self_test_direct_import,
      self_test_export_forged: report.self_test_export_forged,
      expected_rejected: report.expected_rejected,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
