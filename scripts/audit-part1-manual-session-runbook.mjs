import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const runbookPath = "docs/ops/PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK.json";
const markdownPath = "docs/ops/PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK.md";
const auditJsonPath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK_AUDIT.json");
const auditMdPath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK_AUDIT.md");

const requiredArtifacts = [
  "docs/ops/PART1_950_SCORECARD_AUDIT.json",
  "docs/ops/PART1_950_MANUAL_EXECUTION_PREFLIGHT.json",
  "docs/ops/PART1_950_MANUAL_SESSION_PACKET.json",
  "docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json",
  "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_DOCTOR.json",
  "docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.json",
  "docs/ops/PART1_MANUAL_GO_KIT.json",
  "docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.json",
  "docs/ops/PART1_GOAL_BLOCKER_AUDIT.json",
];

const requiredFollowUpCommands = [
  "npm run ops:part1:manual-workbench",
  "npm run qa:part1:manual-workbench",
  "npm run qa:part1:manual-workbench-session",
  "npm run ops:part1:manual-session",
  "npm run qa:part1:manual-session",
  "npm run ops:part1:manual-go-kit",
  "npm run qa:part1:manual-go-kit",
  "npm run ops:part1:evidence-assets",
  "npm run qa:part1:evidence-assets",
  "npm run ops:part1:manual-evidence-doctor",
  "npm run qa:part1:manual-evidence-doctor",
  "npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
  "npm run qa:part1:gates",
  "npm run ops:part1:post-manual-template",
  "npm run qa:part1:post-manual-template",
  "node scripts/write-part1-release-candidate-manifest.mjs",
  "npm run qa:part1:release-candidate",
  "npm run qa:part1:post-manual-contract",
  "npm run ops:part1:post-manual-review-packet",
  "npm run qa:part1:post-manual-review-packet",
  "npm run ops:part1:post-manual-gemini-prompt",
  "npm run qa:part1:post-manual-gemini-prompt",
  "create docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json from the template using real reviewer evidence",
  "node scripts/verify-part1-post-manual-98-status.mjs --self-test-stale-review-fingerprint",
  "npm run qa:part1:post-manual-98 -- --require-ready",
  "npm run qa:part1:950-scorecard",
  "npm run qa:part1:98-evidence",
  "npm run qa:part1:goal",
  "npm run qa:part1:final-evidence-closure",
  "npm run qa:part1:completion-path",
];

async function readText(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

async function readJson(relativePath, fallback = null) {
  try {
    const text = await readText(relativePath);
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

async function exists(relativePath) {
  try {
    await stat(path.join(root, relativePath));
    return true;
  } catch {
    return false;
  }
}

function check(id, requirement, passed, evidence, artifact) {
  return { id, status: passed ? "pass" : "fail", requirement, evidence, artifact };
}

function hasCommandsInOrder(commands) {
  let cursor = -1;
  const failures = [];
  for (const required of requiredFollowUpCommands) {
    const index = commands.findIndex((command, commandIndex) => commandIndex > cursor && command === required);
    if (index < 0) failures.push(required);
    else cursor = index;
  }
  return { pass: failures.length === 0, failures };
}

function markdown(report) {
  return [
    "# Part 1 950+ 수동 증거 세션 Runbook Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- pending_blocker_count: ${report.pending_blocker_count}`,
    "",
    "| ID | status | requirement | evidence |",
    "| --- | --- | --- | --- |",
    ...report.checks.map((item) => `| ${item.id} | ${item.status} | ${item.requirement} | ${String(item.evidence).replaceAll("|", "/")} |`),
    "",
    report.pass
      ? "수동 증거 세션 runbook은 실제 인간 청취와 모바일 증거를 대체하지 않고, 10단계 실행 순서와 12개 필드 체크리스트를 고정한다."
      : "수동 증거 세션 runbook에 누락이 있다. 실제 수동 GO 세션 전에 writer/audit를 다시 통과시켜야 한다.",
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });

const [runbook, mdText, comparison, workbench, goalBlockers, manualProof, doctor, scorecard] = await Promise.all([
  readJson(runbookPath, {}),
  readText(markdownPath).catch(() => ""),
  readJson("docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json", {}),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.json", {}),
  readJson("docs/ops/PART1_GOAL_BLOCKER_AUDIT.json", {}),
  readJson("docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.json", {}),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_DOCTOR.json", {}),
  readJson("docs/ops/PART1_950_SCORECARD_AUDIT.json", {}),
]);

const artifactSet = new Set((runbook.source_artifacts ?? []).map((item) => item.file));
const commandOrder = hasCommandsInOrder(runbook.follow_up_commands ?? []);
const allArtifactsExist = (await Promise.all(requiredArtifacts.map(exists))).every(Boolean);
const comparisonRuntimeReady = (comparison.lines ?? []).filter((line) => line.runtime?.exists === true).length;
const comparisonChatterboxReady = (comparison.lines ?? []).filter((line) => line.chatterbox?.exists === true).length;
const workbenchFingerprint = workbench.runtime_audio_set_fingerprint ?? "";
const comparisonFingerprint = comparison.runtime_audio_set_fingerprint ?? "";
const manualProofCommands = new Set(
  (manualProof.next_commands_after_real_evidence ?? manualProof.commands_to_audit?.map((row) => row.command) ?? []).filter(Boolean),
);
const manualProofHasSessionCommands = [
  "npm run ops:part1:manual-session",
  "npm run qa:part1:manual-session",
  "npm run ops:part1:manual-go-kit",
  "npm run qa:part1:manual-go-kit",
].every((command) => manualProofCommands.has(command));
const pendingScorecardItems = runbook.scorecard?.pending_items ?? [];
const fieldChecklist = runbook.manual_evidence_doctor?.field_checklist ?? [];

const checks = [
  check(
    "MANUAL-SESSION-001",
    "runbook schema and public-go lock are explicit.",
    runbook.schema === "donggrol.part1.manual_evidence_session_runbook.v1" && runbook.public_go_allowed === false,
    `schema=${runbook.schema}, public_go_allowed=${runbook.public_go_allowed}`,
    runbookPath,
  ),
  check(
    "MANUAL-SESSION-002",
    "all source artifacts are listed and present on disk.",
    requiredArtifacts.every((artifact) => artifactSet.has(artifact)) && allArtifactsExist,
    `listed=${requiredArtifacts.filter((artifact) => artifactSet.has(artifact)).length}/${requiredArtifacts.length}, exists=${allArtifactsExist}`,
    runbookPath,
  ),
  check(
    "MANUAL-SESSION-003",
    "TTS comparison and workbench both expose 20 runtime and 20 Chatterbox lines.",
    (comparison.lines ?? []).length === 20 &&
      comparisonRuntimeReady === 20 &&
      comparisonChatterboxReady === 20 &&
      runbook.readiness?.workbench_lines === 20 &&
      runbook.readiness?.workbench_runtime_ready === 20 &&
      runbook.readiness?.workbench_chatterbox_ready === 20,
    `comparison=${(comparison.lines ?? []).length}, runtime=${comparisonRuntimeReady}, chatterbox=${comparisonChatterboxReady}, workbench=${runbook.readiness?.workbench_lines}`,
    "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json; docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.json",
  ),
  check(
    "MANUAL-SESSION-004",
    "runtime audio fingerprint is stable across comparison and workbench artifacts.",
    /^[a-f0-9]{64}$/iu.test(comparisonFingerprint) &&
      comparisonFingerprint === workbenchFingerprint &&
      runbook.fingerprints?.runtime_audio_set_fingerprint === comparisonFingerprint,
    `comparison=${comparisonFingerprint}, workbench=${workbenchFingerprint}, runbook=${runbook.fingerprints?.runtime_audio_set_fingerprint}`,
    runbookPath,
  ),
  check(
    "MANUAL-SESSION-005",
    "thresholds match public GO manual evidence policy.",
    runbook.thresholds?.tts_selected_average_min === 90 &&
      runbook.thresholds?.tts_critical_defect_max === 0 &&
      runbook.thresholds?.mobile_viewport_min === 360 &&
      runbook.thresholds?.mobile_viewport_max === 430 &&
      runbook.thresholds?.mobile_first_three_minute_min === 90 &&
      runbook.thresholds?.audio_unlock_required === true,
    JSON.stringify(runbook.thresholds ?? {}),
    runbookPath,
  ),
  check(
    "MANUAL-SESSION-006",
    "session steps must be exactly 10 and cover scorecard, TTS, regen/waiver, physical mobile, audio unlock, asset hash, doctor, import, post-manual Gemini, and final closure.",
    (runbook.session_steps ?? []).length === 10 &&
      ["950 scorecard", "TTS", "regen", "waiver", "physical mobile", "audio unlock", "SHA-256", "doctor", "import", "Gemini", "final closure", "completion path"].every((needle) =>
        JSON.stringify(runbook.session_steps ?? []).includes(needle),
      ),
    `steps=${(runbook.session_steps ?? []).length}`,
    runbookPath,
  ),
  check(
    "MANUAL-SESSION-007",
    "follow-up commands retain the manual evidence to post-manual Gemini to final completion-path order.",
    commandOrder.pass,
    commandOrder.pass ? `commands=${(runbook.follow_up_commands ?? []).length}` : `missing=${commandOrder.failures.join(", ")}`,
    runbookPath,
  ),
  check(
    "MANUAL-SESSION-008",
    "goal blocker audit still reports five pending external/manual blockers before real evidence.",
    Number(runbook.pending_blocker_count ?? 0) === 5 &&
      Number(goalBlockers.pending_blocker_count ?? goalBlockers.pending_blockers ?? 0) === 5,
    `runbook=${runbook.pending_blocker_count}, goalBlockers=${goalBlockers.pending_blocker_count ?? goalBlockers.pending_blockers}`,
    "docs/ops/PART1_GOAL_BLOCKER_AUDIT.json",
  ),
  check(
    "MANUAL-SESSION-009",
    "manual proof readiness includes the manual-session refresh and audit commands in the real-evidence follow-up spine.",
    manualProofHasSessionCommands,
    `manualSessionCommands=${manualProofHasSessionCommands}`,
    "docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.json",
  ),
  check(
    "MANUAL-SESSION-010",
    "runbook must preserve the 950 scorecard state without claiming all 20 items are proven.",
    runbook.scorecard?.conservative_total >= 950 &&
      runbook.scorecard?.items_floor_proven === scorecard.items_floor_proven &&
      runbook.scorecard?.item_count === 20 &&
      runbook.scorecard?.all_items_48_plus_proven === false &&
      pendingScorecardItems.length === 4 &&
      ["950-05", "950-14", "950-17", "950-20"].every((id) => pendingScorecardItems.some((item) => item.id === id)),
    `total=${runbook.scorecard?.conservative_total}, floor=${runbook.scorecard?.items_floor_proven}/${runbook.scorecard?.item_count}, pending=${pendingScorecardItems.map((item) => item.id).join(",")}`,
    runbookPath,
  ),
  check(
    "MANUAL-SESSION-011",
    "runbook must carry the manual evidence doctor 12-field checklist and keep import/Public GO closed while it is pending.",
    doctor.pass === true &&
      runbook.manual_evidence_doctor?.public_go_allowed === false &&
      runbook.manual_evidence_doctor?.import_ready === false &&
      runbook.manual_evidence_doctor?.field_checklist_total >= 12 &&
      runbook.manual_evidence_doctor?.field_checklist_pending === doctor.field_checklist_pending &&
      fieldChecklist.length >= 12,
    `doctor=${runbook.manual_evidence_doctor?.status}, importReady=${runbook.manual_evidence_doctor?.import_ready}, checklist=${runbook.manual_evidence_doctor?.field_checklist_pending}/${runbook.manual_evidence_doctor?.field_checklist_total}`,
    runbookPath,
  ),
  check(
    "MANUAL-SESSION-012",
    "markdown is Korean-first and does not claim Public GO.",
    mdText.includes("Part 1 950+ 수동 증거 세션 Runbook") &&
      mdText.includes("10단계 해결 순서") &&
      mdText.includes("Public GO를 증명하지 않는다") &&
      !/public_go_allowed:\s*true/iu.test(mdText),
    `bytes=${mdText.length}`,
    markdownPath,
  ),
];

const report = {
  schema: "donggrol.part1.manual_evidence_session_runbook_audit.v1",
  generated_at: new Date().toISOString(),
  pass: checks.every((item) => item.status === "pass"),
  public_go_allowed: runbook.public_go_allowed === true,
  pending_blocker_count: Number(runbook.pending_blocker_count ?? 0),
  checks,
};

await writeFile(auditJsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(auditMdPath, markdown(report), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      checks: checks.length,
      failed: checks.filter((item) => item.status !== "pass").map((item) => item.id),
      public_go_allowed: report.public_go_allowed,
      pending_blocker_count: report.pending_blocker_count,
      json: path.relative(root, auditJsonPath),
      markdown: path.relative(root, auditMdPath),
    },
    null,
    2,
  ),
);

if (!report.pass) {
  process.exitCode = 1;
}
