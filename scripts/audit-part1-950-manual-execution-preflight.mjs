import { access, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_950_MANUAL_EXECUTION_PREFLIGHT.json");
const mdOutput = path.join(outputDir, "PART1_950_MANUAL_EXECUTION_PREFLIGHT.md");
const selfTestFalseGo = process.argv.includes("--self-test-false-go");
const selfTestMissingCommand = process.argv.includes("--self-test-missing-command");
const selfTestCdpSubstitution = process.argv.includes("--self-test-cdp-substitution");
const selfTestStaleTtsComparison = process.argv.includes("--self-test-stale-tts-comparison");

const expectedPendingIds = ["950-05", "950-14", "950-17", "950-20"];
const expectedManualGates = ["MANUAL-001", "MANUAL-002", "MANUAL-003"];
const requiredOpenFirst = [
  "docs/ops/PART1_950_MANUAL_SESSION_PACKET.html",
  "docs/ops/PART1_MANUAL_GO_KIT.html",
  "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.md",
  "docs/ops/PART1_MANUAL_CAPTURE_OVERLAY_DATA.md",
  "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html",
  "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.md",
  "docs/ops/PART1_MOBILE_TOSS_CAPTURE_APPLY_AUDIT.md",
  "docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html",
  "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html",
  "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html",
  "docs/ops/PART1_MANUAL_PUBLIC_TEST_CHECKLIST.md",
];
const requiredRunOrderFragments = [
  "ops:part1:tts-comparison",
  "qa:part1:tts-comparison",
  "ops:part1:evidence-packet",
  "qa:part1:evidence-packet",
  "ops:part1:manual-filled-template",
  "qa:part1:manual-filled-template",
  "ops:part1:tts-export-template",
  "qa:part1:tts-export-template",
  "ops:part1:tts-listening-console",
  "qa:part1:tts-listening-console",
  "qa:part1:tts-listening-console-negative",
  "qa:part1:tts-human-listening-export",
  "ops:part1:manual-session-challenge",
  "qa:part1:manual-session-challenge",
  "ops:part1:manual-capture-overlay",
  "qa:part1:manual-capture-overlay",
  "ops:part1:mobile-toss-capture-console",
  "qa:part1:mobile-toss-capture-console",
  "qa:part1:mobile-toss-capture-console-negative",
  "qa:part1:mobile-toss-capture-export",
  "qa:part1:mobile-toss-capture-export-negative",
  "ops:part1:apply-mobile-toss-capture",
  "qa:part1:mobile-toss-capture-apply",
  "qa:part1:mobile-toss-capture-apply-negative",
  "ops:part1:manual-go-kit",
  "qa:part1:manual-go-kit",
  "PART1_MANUAL_EVIDENCE_WORKBENCH.html",
  "dev:part1",
  "ops:part1:evidence-assets",
  "ops:part1:manual-evidence-doctor",
  "qa:part1:manual-evidence-doctor",
  "ops:part1:import-evidence",
  "qa:part1:gates",
  "post-manual-gemini-review",
  "post-manual-98",
  "950-scorecard",
  "final-evidence-closure",
  "completion-path",
];

async function readJson(relativePath, fallback = null) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

async function fileInfo(relativePath) {
  const fullPath = path.join(root, relativePath);
  try {
    const info = await stat(fullPath);
    return { file: relativePath, exists: true, bytes: info.size };
  } catch {
    return { file: relativePath, exists: false, bytes: 0 };
  }
}

async function pathExists(relativePath) {
  try {
    await access(path.join(root, relativePath));
    return true;
  } catch {
    return false;
  }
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

function commandAvailable(packageJson, command) {
  const text = String(command ?? "");
  const npmMatch = /^npm run ([^\s]+)(?:\s|$)/u.exec(text);
  if (npmMatch) return Boolean(packageJson?.scripts?.[npmMatch[1]]);

  const nodeMatch = /^node\s+([^\s]+)(?:\s|$)/u.exec(text);
  if (nodeMatch) return pathExists(nodeMatch[1]);

  if (text.startsWith("docs/")) return pathExists(text);
  if (text.startsWith("create ")) return true;
  return true;
}

function renderMarkdown(report) {
  return [
    "# Part 1 950 Manual Execution Preflight",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- manual_execution_ready: ${report.manual_execution_ready}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- ready_for_public_go: ${report.ready_for_public_go}`,
    `- scorecard: ${report.scorecard_conservative_total}/1000`,
    `- floor_proven: ${report.scorecard_items_floor_proven}/${report.scorecard_item_count}`,
    `- pending_scorecard_items: ${report.pending_scorecard_items.join(", ")}`,
    `- physical_device_required: ${report.physical_device_required}`,
    `- manual_evidence_doctor_status: ${report.manual_evidence_doctor_status}`,
    `- manual_evidence_import_ready: ${report.manual_evidence_import_ready}`,
    `- manual_evidence_real_ready: ${report.manual_evidence_real_ready}`,
    `- manual_evidence_field_checklist: ${report.manual_evidence_field_checklist_pending}/${report.manual_evidence_field_checklist_total} pending`,
    `- manual_evidence_substance_guard: ${report.manual_evidence_substance_guard_pass} (${report.manual_evidence_substance_guard_blockers} blockers)`,
    `- manual_session_challenge_phrase: ${report.manual_session_challenge_phrase}`,
    `- manual_session_challenge_audit_pass: ${report.manual_session_challenge_audit_pass}`,
    `- mobile_toss_capture_console_status: ${report.mobile_toss_capture_console_status}`,
    `- mobile_toss_capture_console_primary_capture_url: ${report.mobile_toss_capture_console_primary_capture_url}`,
    `- mobile_toss_capture_console_ready_for_manual_import: ${report.mobile_toss_capture_console_ready_for_manual_import}`,
    `- mobile_toss_capture_console_physical_toss_proven: ${report.mobile_toss_capture_console_physical_toss_proven}`,
    `- mobile_toss_capture_export_status: ${report.mobile_toss_capture_export_status}`,
    `- mobile_toss_capture_export_present: ${report.mobile_toss_capture_export_present}`,
    `- mobile_toss_capture_export_ready_for_filled_evidence: ${report.mobile_toss_capture_export_ready_for_filled_evidence}`,
    `- mobile_toss_capture_export_physical_toss_proven: ${report.mobile_toss_capture_export_physical_toss_proven}`,
    `- final_closure_real_evidence_pending_tolerated: ${report.final_closure_real_evidence_pending_tolerated}`,
    `- missing_open_first_artifacts: ${report.missing_open_first_artifacts.join(", ") || "none"}`,
    `- missing_commands: ${report.missing_commands.join(", ") || "none"}`,
    "",
    "## Checks",
    "",
    "| id | status | requirement | evidence |",
    "| --- | --- | --- | --- |",
    ...report.checks.map((item) => `| ${item.id} | ${item.status} | ${clean(item.requirement)} | ${clean(item.evidence)} |`),
    "",
    "## Reading",
    "",
    report.pass
      ? "- The manual session can be executed now, but Public GO remains blocked until real human TTS, physical mobile/Toss-like WebView, post-manual review, and final scorecard proof are imported."
      : "- The manual session path is not ready. Fix failed preflight checks before collecting or importing manual evidence.",
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });

const [
  packageJson,
  finalClosureSource,
  sessionPacketSource,
  sessionPacketAudit,
  scorecard,
  closeoutBoard,
  manualEvidencePacket,
  manualEvidencePacketAudit,
  manualFilledTemplate,
  manualFilledTemplateAudit,
  manualSessionChallenge,
  manualSessionChallengeAudit,
  manualCaptureOverlayData,
  manualCaptureOverlayAudit,
  mobileTossCaptureConsole,
  mobileTossCaptureConsoleAudit,
  mobileTossCaptureExportAudit,
  mobileTossCaptureApplyAudit,
  manualProofReadiness,
  assetManifest,
  manualEvidenceDoctor,
  manualStatus,
  publicGateAudit,
  postManualAudit,
  ttsReadiness,
  ttsComparisonPacket,
  ttsComparisonPacketAudit,
  ttsListeningConsole,
  ttsListeningConsoleAudit,
  postManualReviewPacket,
] = await Promise.all([
  readJson("package.json", { scripts: {} }),
  readJson("docs/ops/PART1_FINAL_EVIDENCE_CLOSURE_AUDIT.json", {}),
  readJson("docs/ops/PART1_950_MANUAL_SESSION_PACKET.json", {}),
  readJson("docs/ops/PART1_950_MANUAL_SESSION_PACKET_AUDIT.json", {}),
  readJson("docs/ops/PART1_950_SCORECARD_AUDIT.json", {}),
  readJson("docs/ops/PART1_950_CLOSEOUT_BOARD.json", {}),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json", {}),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_PACKET_AUDIT.json", {}),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_FILLED.template.json", {}),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_FILLED_TEMPLATE_AUDIT.json", {}),
  readJson("docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json", {}),
  readJson("docs/ops/PART1_MANUAL_SESSION_CHALLENGE_AUDIT.json", {}),
  readJson("docs/ops/PART1_MANUAL_CAPTURE_OVERLAY_DATA.json", {}),
  readJson("docs/ops/PART1_MANUAL_CAPTURE_OVERLAY_AUDIT.json", {}),
  readJson("docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.json", {}),
  readJson("docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE_AUDIT.json", {}),
  readJson("docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.json", {}),
  readJson("docs/ops/PART1_MOBILE_TOSS_CAPTURE_APPLY_AUDIT.json", {}),
  readJson("docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.json", {}),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json", {}),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_DOCTOR.json", {}),
  readJson("docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json", {}),
  readJson("docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json", {}),
  readJson("docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json", {}),
  readJson("docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json", {}),
  readJson("docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json", {}),
  readJson("docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET_AUDIT.json", {}),
  readJson("docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.json", {}),
  readJson("docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE_AUDIT.json", {}),
  readJson("docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.json", {}),
]);

const finalClosure = {
  ...finalClosureSource,
  public_go_allowed: selfTestFalseGo ? true : finalClosureSource.public_go_allowed,
  completion_proven: selfTestFalseGo ? true : finalClosureSource.completion_proven,
  goal_achieved: selfTestFalseGo ? true : finalClosureSource.goal_achieved,
};
const finalClosureFailedStepIds = (finalClosure.steps ?? [])
  .filter((step) => step.status !== "pass")
  .map((step) => step.id);
const finalClosureSelfPreflightCycle =
  finalClosure.pass === false &&
  finalClosure.public_go_allowed === false &&
  finalClosure.completion_proven === false &&
  finalClosure.goal_achieved === false &&
  finalClosureFailedStepIds.length === 1 &&
  finalClosureFailedStepIds[0] === "manual-execution-preflight-950";
const finalClosureRealEvidencePending =
  finalClosure.pass === false &&
  finalClosure.public_go_allowed === false &&
  finalClosure.completion_proven === false &&
  finalClosure.goal_achieved === false &&
  finalClosure.steps?.length >= 50 &&
  finalClosureFailedStepIds.length === 0 &&
  Number(finalClosure.scorecard_conservative_total ?? 0) >= 950 &&
  Number(finalClosure.scorecard_items_floor_proven ?? 0) === 16 &&
  Number(finalClosure.scorecard_manual_only_items_below_floor ?? 0) === 4 &&
  Number(finalClosure.pending_blockers ?? 0) > 0 &&
  finalClosure.release_candidate_fresh === true &&
  finalClosure.evidence_order_pass === true;
const finalClosureOrderingSafe =
  (finalClosure.pass === true || finalClosureSelfPreflightCycle || finalClosureRealEvidencePending) &&
  finalClosure.public_go_allowed === false &&
  finalClosure.completion_proven === false &&
  finalClosure.goal_achieved === false;
const sessionPacket = {
  ...sessionPacketSource,
  public_go_allowed: selfTestFalseGo ? true : sessionPacketSource.public_go_allowed,
  ready_for_public_go: selfTestFalseGo ? true : sessionPacketSource.ready_for_public_go,
  mobile_session: {
    ...(sessionPacketSource.mobile_session ?? {}),
    physical_device_required: selfTestCdpSubstitution
      ? false
      : sessionPacketSource.mobile_session?.physical_device_required,
  },
  no_fabrication_policy: selfTestCdpSubstitution
    ? (sessionPacketSource.no_fabrication_policy ?? []).filter((item) => !/CDP|desktop|physical/i.test(item))
    : sessionPacketSource.no_fabrication_policy,
};
const effectiveTtsComparisonPacket = selfTestStaleTtsComparison
  ? {
      ...ttsComparisonPacket,
      generated_at: "2000-01-01T00:00:00.000Z",
      runtime_audio_set_fingerprint: "0".repeat(64),
    }
  : ttsComparisonPacket;

const exactRunOrderCommands = (sessionPacket.exact_run_order ?? []).map((item) => item.command);
const phaseCommands = (sessionPacket.operator_phases ?? []).flatMap((phase) => phase.commands ?? []);
const allCommands = [...exactRunOrderCommands, ...phaseCommands];
if (selfTestMissingCommand) allCommands.push("npm run qa:part1:missing-manual-execution-preflight-fixture");

const openFirstPaths = [
  ...requiredOpenFirst,
  ...((sessionPacket.open_first ?? []).map((item) => item.path).filter(Boolean)),
  ...((sessionPacket.operator_phases ?? []).flatMap((phase) => phase.open_artifacts ?? [])),
];
const uniqueOpenFirstPaths = [...new Set(openFirstPaths)];
const openFirstInfos = await Promise.all(uniqueOpenFirstPaths.map(fileInfo));
const missingOpenFirst = openFirstInfos.filter((item) => !item.exists).map((item) => item.file);
const missingRequiredOpenFirst = (await Promise.all(requiredOpenFirst.map(fileInfo)))
  .filter((item) => !item.exists)
  .map((item) => item.file);

const commandAudit = await Promise.all(
  allCommands.map(async (command) => ({
    command,
    exists: await commandAvailable(packageJson, command),
  })),
);
const missingCommands = commandAudit.filter((item) => !item.exists).map((item) => item.command);
const missingRunOrderFragments = requiredRunOrderFragments.filter(
  (fragment) => !exactRunOrderCommands.some((command) => String(command).includes(fragment)),
);

const scorecardPendingIds = (scorecard.items ?? [])
  .filter((item) => item.floor_proven !== true)
  .map((item) => item.id)
  .sort();
const packetPhaseIds = (sessionPacket.operator_phases ?? [])
  .flatMap((phase) => phase.scorecard_item_ids ?? [])
  .sort();
const manualGateStatuses = expectedManualGates.map((id) => ({
  id,
  status: manualStatus?.gates?.find((gate) => gate.id === id)?.status ?? "missing",
}));
const guardText = [
  ...(sessionPacket.no_fabrication_policy ?? []),
  ...(sessionPacket.operator_phases ?? []).flatMap((phase) => phase.no_fabrication_guards ?? []),
  ...(sessionPacket.operator_phases ?? []).flatMap((phase) => phase.fail_stop ?? []),
].join("\n");
const ttsComparisonCurrentWithReadiness =
  effectiveTtsComparisonPacket.schema === "donggrol.part1.tts_20line_comparison_packet.v1" &&
  ttsComparisonPacketAudit.pass === true &&
  effectiveTtsComparisonPacket.runtime_audio_set_fingerprint === ttsReadiness.audio_set_fingerprint &&
  /^[a-f0-9]{64}$/u.test(String(effectiveTtsComparisonPacket.runtime_audio_set_fingerprint ?? ""));
const ttsComparisonCurrentWithTemplate =
  manualFilledTemplate.regeneration?.comparison_packet_generated_at === effectiveTtsComparisonPacket.generated_at &&
  sessionPacket.tts_comparison_packet?.current_with_filled_template === true;
const ttsListeningConsoleCurrentWithPacket =
  ttsListeningConsole.schema === "donggrol.part1.tts_20line_listening_console.v1" &&
  ttsListeningConsoleAudit.pass === true &&
  ttsListeningConsole.source_packet_generated_at === effectiveTtsComparisonPacket.generated_at &&
  ttsListeningConsole.runtime_audio_set_fingerprint === effectiveTtsComparisonPacket.runtime_audio_set_fingerprint &&
  ttsListeningConsole.public_go_allowed === false &&
  ttsListeningConsole.manual_score_autofill_allowed === false &&
  Number(ttsListeningConsole.row_count ?? (Array.isArray(ttsListeningConsole.rows) ? ttsListeningConsole.rows.length : 0)) === 20;
const allowedDoctorStatuses = ["missing_input", "manual_evidence_pending", "import_ready"];
const manualEvidenceDoctorSafe =
  manualEvidenceDoctor.schema === "donggrol.part1.manual_evidence_doctor.v1" &&
  manualEvidenceDoctor.pass === true &&
  manualEvidenceDoctor.public_go_allowed === false &&
  manualEvidenceDoctor.unsafe_false_ready_detected === false &&
  allowedDoctorStatuses.includes(manualEvidenceDoctor.status) &&
  typeof manualEvidenceDoctor.import_ready === "boolean" &&
  typeof manualEvidenceDoctor.real_evidence_ready === "boolean";
const allowedMobileTossCaptureExportStatuses = [
  "waiting_for_operator_export",
  "export_valid_ready_for_filled_evidence",
];
const allowedMobileTossCaptureApplyStatuses = [
  "waiting_for_operator_export",
  "waiting_for_tts_filled_evidence",
  "filled_evidence_ready_for_import",
];
const sessionPacketMobileTossCaptureExport = sessionPacket.mobile_toss_capture_export ?? {};
const sessionPacketMobileTossCaptureApply = sessionPacket.mobile_toss_capture_apply ?? {};
const mobileTossCaptureExportSafe =
  mobileTossCaptureExportAudit.schema === "donggrol.part1.mobile_toss_capture_export_audit.v1" &&
  mobileTossCaptureExportAudit.pass === true &&
  allowedMobileTossCaptureExportStatuses.includes(mobileTossCaptureExportAudit.status) &&
  mobileTossCaptureExportAudit.public_go_allowed === false &&
  mobileTossCaptureExportAudit.manual_score_autofill_allowed === false &&
  mobileTossCaptureExportAudit.physical_toss_proven === false;
const mobileTossCaptureApplySafe =
  mobileTossCaptureApplyAudit.schema === "donggrol.part1.mobile_toss_capture_apply_audit.v1" &&
  mobileTossCaptureApplyAudit.pass === true &&
  allowedMobileTossCaptureApplyStatuses.includes(mobileTossCaptureApplyAudit.status) &&
  mobileTossCaptureApplyAudit.public_go_allowed === false &&
  mobileTossCaptureApplyAudit.manual_score_autofill_allowed === false &&
  mobileTossCaptureApplyAudit.physical_toss_proven === false &&
  (mobileTossCaptureApplyAudit.status === "filled_evidence_ready_for_import"
    ? mobileTossCaptureApplyAudit.writes_filled_evidence === true
    : mobileTossCaptureApplyAudit.writes_filled_evidence === false);

const checks = [
  check(
    "PREFLIGHT-950-001",
    "Final closure must pass current automatic ordering while keeping Public GO, completion, and goal closed.",
    finalClosureOrderingSafe,
    `closurePass=${finalClosure.pass}, publicGo=${finalClosure.public_go_allowed}, completion=${finalClosure.completion_proven}, goal=${finalClosure.goal_achieved}, selfPreflightCycle=${finalClosureSelfPreflightCycle}, realEvidencePending=${finalClosureRealEvidencePending}`,
  ),
  check(
    "PREFLIGHT-950-002",
    "Scorecard must be above 950 total with no automatic below-floor item, while the four manual-only gaps remain explicit.",
    Number(scorecard.conservative_total ?? 0) >= 950 &&
      Number(scorecard.automatic_items_below_floor ?? 1) === 0 &&
      expectedPendingIds.length === scorecardPendingIds.length &&
      expectedPendingIds.every((id, index) => scorecardPendingIds[index] === id),
    `total=${scorecard.conservative_total}, automaticBelow=${scorecard.automatic_items_below_floor}, pending=${scorecardPendingIds.join(",")}`,
  ),
  check(
    "PREFLIGHT-950-003",
    "Closeout board and manual session packet must both be ready to execute but not ready for Public GO.",
    closeoutBoard.pass === true &&
      closeoutBoard.ready_to_execute_manual_session === true &&
      closeoutBoard.ready_for_public_go === false &&
      sessionPacket.pass === true &&
      sessionPacket.ready_to_execute_manual_session === true &&
      sessionPacket.ready_for_public_go === false &&
      sessionPacket.public_go_allowed === false,
    `board=${closeoutBoard.pass}/${closeoutBoard.ready_to_execute_manual_session}/${closeoutBoard.ready_for_public_go}, packet=${sessionPacket.pass}/${sessionPacket.ready_to_execute_manual_session}/${sessionPacket.ready_for_public_go}/${sessionPacket.public_go_allowed}`,
  ),
  check(
    "PREFLIGHT-950-004",
    "Manual evidence packet, filled template, and session packet audit must be current together.",
    manualEvidencePacket.schema === "donggrol.part1.manual_evidence_packet.v1" &&
      manualEvidencePacketAudit.pass === true &&
      manualFilledTemplate.template_only === true &&
      manualFilledTemplate.public_test_ready === false &&
      manualFilledTemplate.generated_at === manualEvidencePacket.generated_at &&
      manualFilledTemplateAudit.pass === true &&
      sessionPacketAudit.pass === true &&
      sessionPacket.manual_evidence_template?.current_with_packet === true,
    `packetAt=${manualEvidencePacket.generated_at}, templateAt=${manualFilledTemplate.generated_at}, packetAudit=${manualEvidencePacketAudit.pass}, templateAudit=${manualFilledTemplateAudit.pass}, sessionAudit=${sessionPacketAudit.pass}`,
  ),
  check(
    "PREFLIGHT-950-004A",
    "Manual session challenge must be current and copied into the filled evidence template before execution.",
    manualSessionChallenge.schema === "donggrol.part1.manual_session_challenge.v1" &&
      manualSessionChallengeAudit.pass === true &&
      manualFilledTemplate.manual_session_challenge?.challenge_nonce === manualSessionChallenge.challenge_nonce &&
      manualFilledTemplate.manual_session_challenge?.challenge_phrase === manualSessionChallenge.challenge_phrase &&
      manualFilledTemplate.manual_session_challenge?.challenge_source_hash === manualSessionChallenge.challenge_source_hash &&
      manualFilledTemplate.manual_session_challenge?.operator_ack === false &&
      manualFilledTemplate.manual_session_challenge?.visible_in_screenshot_or_video === false,
    `challenge=${manualSessionChallenge.challenge_phrase}, audit=${manualSessionChallengeAudit.pass}, template=${manualFilledTemplate.manual_session_challenge?.challenge_phrase}`,
  ),
  check(
    "PREFLIGHT-950-004B",
    "In-game manual capture overlay must display the same current challenge phrase while remaining disabled by default.",
    manualCaptureOverlayData.schema === "donggrol.part1.manual_capture_overlay_data.v1" &&
      manualCaptureOverlayAudit.pass === true &&
      manualCaptureOverlayData.challenge_phrase === manualSessionChallenge.challenge_phrase &&
      manualCaptureOverlayData.challenge_source_hash === manualSessionChallenge.challenge_source_hash &&
      manualCaptureOverlayData.enabled_by_default === false &&
      manualCaptureOverlayData.public_go_allowed === false &&
      manualCaptureOverlayData.manual_score_autofill_allowed === false,
    `overlay=${manualCaptureOverlayData.challenge_phrase}, challenge=${manualSessionChallenge.challenge_phrase}, audit=${manualCaptureOverlayAudit.pass}, enabled=${manualCaptureOverlayData.enabled_by_default}`,
  ),
  check(
    "PREFLIGHT-950-004C",
    "Mobile/Toss capture console must launch the current challenge with manualCapture=1 without claiming physical proof.",
    mobileTossCaptureConsole.schema === "donggrol.part1.mobile_toss_capture_console.v1" &&
      mobileTossCaptureConsoleAudit.pass === true &&
      mobileTossCaptureConsole.challenge_phrase === manualSessionChallenge.challenge_phrase &&
      mobileTossCaptureConsole.challenge_source_hash === manualSessionChallenge.challenge_source_hash &&
      String(mobileTossCaptureConsole.primary_capture_url ?? "").includes("manualCapture=1") &&
      mobileTossCaptureConsole.ready_for_manual_import === false &&
      mobileTossCaptureConsole.physical_toss_proven === false &&
      mobileTossCaptureConsole.public_go_allowed === false &&
      mobileTossCaptureConsole.manual_score_autofill_allowed === false &&
      mobileTossCaptureConsole.writes_filled_evidence === false &&
      mobileTossCaptureConsole.writes_asset_sidecar === false,
    `console=${mobileTossCaptureConsole.challenge_phrase}, challenge=${manualSessionChallenge.challenge_phrase}, audit=${mobileTossCaptureConsoleAudit.pass}, primary=${mobileTossCaptureConsole.primary_capture_url}, ready=${mobileTossCaptureConsole.ready_for_manual_import}, physical=${mobileTossCaptureConsole.physical_toss_proven}`,
  ),
  check(
    "PREFLIGHT-950-004D",
    "Mobile/Toss capture export audit must be safe to run before filled evidence import without writing proof or unlocking Public GO.",
    mobileTossCaptureExportSafe &&
      sessionPacketMobileTossCaptureExport.audit_pass === true &&
      allowedMobileTossCaptureExportStatuses.includes(sessionPacketMobileTossCaptureExport.status) &&
      sessionPacketMobileTossCaptureExport.public_go_allowed === false &&
      sessionPacketMobileTossCaptureExport.manual_score_autofill_allowed === false &&
      sessionPacketMobileTossCaptureExport.physical_toss_proven === false,
    `status=${mobileTossCaptureExportAudit.status}, present=${mobileTossCaptureExportAudit.export_present}, ready=${mobileTossCaptureExportAudit.export_ready_for_filled_evidence}, packetStatus=${sessionPacketMobileTossCaptureExport.status}, publicGo=${mobileTossCaptureExportAudit.public_go_allowed}, autofill=${mobileTossCaptureExportAudit.manual_score_autofill_allowed}, physical=${mobileTossCaptureExportAudit.physical_toss_proven}`,
  ),
  check(
    "PREFLIGHT-950-004E",
    "Mobile/Toss capture apply guard must be safe before import and may write filled evidence only after TTS filled evidence is ready.",
    mobileTossCaptureApplySafe &&
      sessionPacketMobileTossCaptureApply.audit_pass === true &&
      allowedMobileTossCaptureApplyStatuses.includes(sessionPacketMobileTossCaptureApply.status) &&
      sessionPacketMobileTossCaptureApply.public_go_allowed === false &&
      sessionPacketMobileTossCaptureApply.manual_score_autofill_allowed === false &&
      sessionPacketMobileTossCaptureApply.physical_toss_proven === false &&
      (sessionPacketMobileTossCaptureApply.status === "filled_evidence_ready_for_import"
        ? sessionPacketMobileTossCaptureApply.writes_filled_evidence === true
        : sessionPacketMobileTossCaptureApply.writes_filled_evidence === false),
    `status=${mobileTossCaptureApplyAudit.status}, export=${mobileTossCaptureApplyAudit.export_present}, ttsReady=${mobileTossCaptureApplyAudit.tts_filled_evidence_ready}, writes=${mobileTossCaptureApplyAudit.writes_filled_evidence}, packetStatus=${sessionPacketMobileTossCaptureApply.status}, publicGo=${mobileTossCaptureApplyAudit.public_go_allowed}, autofill=${mobileTossCaptureApplyAudit.manual_score_autofill_allowed}, physical=${mobileTossCaptureApplyAudit.physical_toss_proven}`,
  ),
  check(
    "PREFLIGHT-950-005",
    "Open-first artifacts required for TTS, mobile, and final evidence entry must exist.",
    missingRequiredOpenFirst.length === 0 && missingOpenFirst.length === 0,
    `missingRequired=${missingRequiredOpenFirst.join(",") || "none"}, missingAll=${missingOpenFirst.join(",") || "none"}`,
  ),
  check(
    "PREFLIGHT-950-006",
    "Exact run order must include TTS comparison refresh/audit, packet refresh, template refresh, manual kit, physical mobile, evidence hash, import, post-manual review, scorecard, final closure, and completion path.",
    missingRunOrderFragments.length === 0,
    `missingFragments=${missingRunOrderFragments.join(",") || "none"}`,
  ),
  check(
    "PREFLIGHT-950-007",
    "All npm/node/file commands referenced by the manual execution path must resolve.",
    missingCommands.length === 0,
    `missingCommands=${missingCommands.join(",") || "none"}`,
  ),
  check(
    "PREFLIGHT-950-008",
    "TTS manual input path and listening console must be technically ready and current without treating readiness as human listening proof.",
    Number(manualEvidencePacketAudit.metrics?.tts_lines ?? 0) === 20 &&
      Number(manualEvidencePacketAudit.metrics?.existing_audio_files ?? 0) === 20 &&
      Number(ttsReadiness.ready_files ?? ttsReadiness.files_ready ?? ttsReadiness.ready_count ?? 20) >= 20 &&
      ttsComparisonCurrentWithReadiness &&
      ttsComparisonCurrentWithTemplate &&
      ttsListeningConsoleCurrentWithPacket &&
      sessionPacket.tts_comparison_packet?.current_with_runtime_readiness === true,
    `packetTts=${manualEvidencePacketAudit.metrics?.tts_lines}, audio=${manualEvidencePacketAudit.metrics?.existing_audio_files}, ttsAudit=${ttsComparisonPacketAudit.pass}, fingerprintCurrent=${ttsComparisonCurrentWithReadiness}, templateCurrent=${ttsComparisonCurrentWithTemplate}, consoleCurrent=${ttsListeningConsoleCurrentWithPacket}, packetAt=${effectiveTtsComparisonPacket.generated_at}, consoleAt=${ttsListeningConsole.source_packet_generated_at}, templateComparisonAt=${manualFilledTemplate.regeneration?.comparison_packet_generated_at}`,
  ),
  check(
    "PREFLIGHT-950-009",
    "Physical mobile or Toss-like WebView proof must remain required; desktop Chrome/CDP cannot substitute for MANUAL-003.",
    sessionPacket.mobile_session?.physical_device_required === true &&
      Number(sessionPacket.mobile_session?.viewport_min ?? 0) <= 360 &&
      Number(sessionPacket.mobile_session?.viewport_max ?? 0) >= 430 &&
      Boolean(sessionPacket.mobile_session?.primary_mobile_url || sessionPacket.mobile_session?.dev_server_urls?.length) &&
      /CDP|desktop Chrome|desktop-only/i.test(guardText),
    `physical=${sessionPacket.mobile_session?.physical_device_required}, min=${sessionPacket.mobile_session?.viewport_min}, max=${sessionPacket.mobile_session?.viewport_max}, url=${sessionPacket.mobile_session?.primary_mobile_url ?? "none"}, guardLength=${guardText.length}`,
  ),
  check(
    "PREFLIGHT-950-010",
    "Manual asset hashing must be available while not pretending that an empty manifest proves MANUAL-003.",
    assetManifest.schema === "donggrol.part1.manual_evidence_asset_manifest.v1" &&
      assetManifest.public_go_allowed === false &&
      typeof assetManifest.ready_for_manual_003_hash_entry === "boolean" &&
      Number.isFinite(Number(assetManifest.screenshot_count ?? 0)) &&
      Number.isFinite(Number(assetManifest.video_count ?? 0)),
    `schema=${assetManifest.schema}, publicGo=${assetManifest.public_go_allowed}, readyForHashEntry=${assetManifest.ready_for_manual_003_hash_entry}, screenshots=${assetManifest.screenshot_count}, videos=${assetManifest.video_count}`,
  ),
  check(
    "PREFLIGHT-950-010A",
    "Manual evidence doctor must be safe and current before import, even when real filled evidence is still missing.",
    manualEvidenceDoctorSafe,
    `status=${manualEvidenceDoctor.status}, pass=${manualEvidenceDoctor.pass}, importReady=${manualEvidenceDoctor.import_ready}, realReady=${manualEvidenceDoctor.real_evidence_ready}, publicGo=${manualEvidenceDoctor.public_go_allowed}, unsafe=${manualEvidenceDoctor.unsafe_false_ready_detected}, missing=${(manualEvidenceDoctor.missing ?? []).length}, errors=${(manualEvidenceDoctor.errors ?? []).length}`,
  ),
  check(
    "PREFLIGHT-950-011",
    "Manual status, public gates, and post-manual review must still be pending/closed before real evidence is imported.",
    manualStatus.public_test_ready === false &&
      manualStatus.decision === "pending" &&
      manualGateStatuses.every((item) => item.status === "pending") &&
      publicGateAudit.public_test_ready === false &&
      postManualAudit.pass === false,
    `decision=${manualStatus.decision}, publicReady=${manualStatus.public_test_ready}, gates=${manualGateStatuses.map((item) => `${item.id}:${item.status}`).join(",")}, postManual=${postManualAudit.pass}`,
  ),
  check(
    "PREFLIGHT-950-012",
    "Post-manual review packet must be structurally available but not executable as proof before real manual gates pass.",
    postManualReviewPacket.schema === "donggrol.part1.post_manual_98_review_packet.v2" &&
      postManualReviewPacket.ready_for_post_manual_review === false &&
      manualProofReadiness.pass === true &&
      manualProofReadiness.ready_for_filled_evidence === true &&
      manualProofReadiness.public_go_proven === false,
    `reviewSchema=${postManualReviewPacket.schema}, reviewReady=${postManualReviewPacket.ready_for_post_manual_review}, proofReady=${manualProofReadiness.pass}/${manualProofReadiness.ready_for_filled_evidence}/${manualProofReadiness.public_go_proven}`,
  ),
  check(
    "PREFLIGHT-950-013",
    "Operator phases must map exactly to the four scorecard gaps and final proof lanes.",
    expectedPendingIds.length === packetPhaseIds.length &&
      expectedPendingIds.every((id, index) => packetPhaseIds[index] === id),
    `packetPhaseIds=${packetPhaseIds.join(",")}`,
  ),
  check(
    "PREFLIGHT-950-014",
    "No-fabrication policy must block autofilled scores, CDP substitution, premature review, premature Public GO, and goal closure from total alone.",
    sessionPacket.manual_score_autofill_allowed === false &&
      /auto-fill/i.test(guardText) &&
      /CDP|desktop Chrome|desktop-only/i.test(guardText) &&
      /before MANUAL-001/i.test(guardText) &&
      /Public GO/i.test(guardText) &&
      /conservative total alone/i.test(guardText),
    `autofill=${sessionPacket.manual_score_autofill_allowed}, guardLength=${guardText.length}`,
  ),
];

const failed = checks.filter((item) => item.status !== "pass");
const expectedRejected =
  (selfTestFalseGo && failed.some((item) => item.id === "PREFLIGHT-950-001" || item.id === "PREFLIGHT-950-003")) ||
  (selfTestMissingCommand && failed.some((item) => item.id === "PREFLIGHT-950-007")) ||
  (selfTestCdpSubstitution && failed.some((item) => item.id === "PREFLIGHT-950-009" || item.id === "PREFLIGHT-950-014")) ||
  (selfTestStaleTtsComparison && failed.some((item) => item.id === "PREFLIGHT-950-008"));
const isSelfTest = selfTestFalseGo || selfTestMissingCommand || selfTestCdpSubstitution || selfTestStaleTtsComparison;
const pass = isSelfTest ? expectedRejected : failed.length === 0;

const report = {
  schema: "donggrol.part1.950_manual_execution_preflight.v1",
  generated_at: new Date().toISOString(),
  pass,
  manual_execution_ready: !isSelfTest && failed.length === 0,
  public_go_allowed: false,
  ready_for_public_go: false,
  self_test_false_go: selfTestFalseGo,
  self_test_missing_command: selfTestMissingCommand,
  self_test_cdp_substitution: selfTestCdpSubstitution,
  self_test_stale_tts_comparison: selfTestStaleTtsComparison,
  expected_rejected: isSelfTest ? expectedRejected : null,
  scorecard_conservative_total: Number(scorecard.conservative_total ?? 0),
  scorecard_items_floor_proven: Number(scorecard.items_floor_proven ?? 0),
  scorecard_item_count: Number(scorecard.item_count ?? 0),
  scorecard_manual_only_items_below_floor: Number(scorecard.manual_only_items_below_floor ?? 0),
  pending_scorecard_items: scorecardPendingIds,
  expected_pending_items: expectedPendingIds,
  physical_device_required: sessionPacket.mobile_session?.physical_device_required === true,
  primary_mobile_url: sessionPacket.mobile_session?.primary_mobile_url ?? null,
  asset_hash_capture_ready:
    assetManifest.schema === "donggrol.part1.manual_evidence_asset_manifest.v1" &&
    assetManifest.public_go_allowed === false,
  asset_manifest_ready_for_manual_003_hash_entry: assetManifest.ready_for_manual_003_hash_entry === true,
  manual_evidence_doctor_status: manualEvidenceDoctor.status ?? "unknown",
  manual_evidence_doctor_pass: manualEvidenceDoctor.pass === true,
  manual_evidence_import_ready: manualEvidenceDoctor.import_ready === true,
  manual_evidence_real_ready: manualEvidenceDoctor.real_evidence_ready === true,
  manual_evidence_unsafe_false_ready_detected: manualEvidenceDoctor.unsafe_false_ready_detected === true,
  manual_evidence_missing: (manualEvidenceDoctor.missing ?? []).length,
  manual_evidence_errors: (manualEvidenceDoctor.errors ?? []).length,
  manual_evidence_field_checklist_total: Number(manualEvidenceDoctor.field_checklist_total ?? (manualEvidenceDoctor.field_checklist ?? []).length),
  manual_evidence_field_checklist_pending: Number(
    manualEvidenceDoctor.field_checklist_pending ??
      (manualEvidenceDoctor.field_checklist ?? []).filter((item) => item.status !== "pass").length,
  ),
  manual_evidence_substance_guard_pass: manualEvidenceDoctor.substance_guard_pass === true,
  manual_evidence_substance_guard_blockers: Number(
    manualEvidenceDoctor.substance_guard_blocker_count ?? manualEvidenceDoctor.substance_guard?.blockers?.length ?? 0,
  ),
  manual_evidence_substance_guard_status: manualEvidenceDoctor.substance_guard?.status ?? "waiting_for_filled_evidence",
  manual_session_challenge_phrase: manualSessionChallenge.challenge_phrase ?? null,
  manual_session_challenge_audit_pass: manualSessionChallengeAudit.pass === true,
  manual_session_challenge_template_match:
    manualFilledTemplate.manual_session_challenge?.challenge_phrase === manualSessionChallenge.challenge_phrase,
  mobile_toss_capture_console_status: mobileTossCaptureConsoleAudit.status ?? "missing",
  mobile_toss_capture_console_audit_pass: mobileTossCaptureConsoleAudit.pass === true,
  mobile_toss_capture_console_primary_capture_url: mobileTossCaptureConsole.primary_capture_url ?? null,
  mobile_toss_capture_console_ready_for_manual_import:
    mobileTossCaptureConsole.ready_for_manual_import === true,
  mobile_toss_capture_console_physical_toss_proven:
    mobileTossCaptureConsole.physical_toss_proven === true,
  mobile_toss_capture_console_public_go_allowed:
    mobileTossCaptureConsole.public_go_allowed === true,
  mobile_toss_capture_console_autofill_allowed:
    mobileTossCaptureConsole.manual_score_autofill_allowed === true,
  mobile_toss_capture_export_status: mobileTossCaptureExportAudit.status ?? "missing",
  mobile_toss_capture_export_audit_pass: mobileTossCaptureExportAudit.pass === true,
  mobile_toss_capture_export_present: mobileTossCaptureExportAudit.export_present === true,
  mobile_toss_capture_export_ready_for_filled_evidence:
    mobileTossCaptureExportAudit.export_ready_for_filled_evidence === true,
  mobile_toss_capture_export_public_go_allowed:
    mobileTossCaptureExportAudit.public_go_allowed === true,
  mobile_toss_capture_export_autofill_allowed:
    mobileTossCaptureExportAudit.manual_score_autofill_allowed === true,
  mobile_toss_capture_export_physical_toss_proven:
    mobileTossCaptureExportAudit.physical_toss_proven === true,
  mobile_toss_capture_export_phrase_bound_file_count:
    Number(mobileTossCaptureExportAudit.phrase_bound_file_count ?? 0),
  open_first_artifacts: openFirstInfos,
  missing_open_first_artifacts: missingOpenFirst,
  command_audit: commandAudit,
  missing_commands: missingCommands,
  exact_run_order_ready: missingRunOrderFragments.length === 0,
  missing_run_order_fragments: missingRunOrderFragments,
  final_closure_self_preflight_cycle_tolerated: finalClosureSelfPreflightCycle,
  final_closure_real_evidence_pending_tolerated: finalClosureRealEvidencePending,
  tts_comparison_packet_generated_at: effectiveTtsComparisonPacket.generated_at ?? null,
  tts_comparison_packet_audit_pass: ttsComparisonPacketAudit.pass === true,
  tts_comparison_current_with_runtime_readiness: ttsComparisonCurrentWithReadiness,
  tts_comparison_current_with_filled_template: ttsComparisonCurrentWithTemplate,
  tts_listening_console_audit_pass: ttsListeningConsoleAudit.pass === true,
  tts_listening_console_current_with_packet: ttsListeningConsoleCurrentWithPacket,
  tts_listening_console_status: ttsListeningConsoleAudit.status ?? "missing",
  manual_gate_statuses: manualGateStatuses,
  checks,
  failed: failed.map((item) => item.id),
  artifacts: {
    json: "docs/ops/PART1_950_MANUAL_EXECUTION_PREFLIGHT.json",
    markdown: "docs/ops/PART1_950_MANUAL_EXECUTION_PREFLIGHT.md",
  },
};

if (!isSelfTest) {
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, renderMarkdown(report), "utf8");
}

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      manual_execution_ready: report.manual_execution_ready,
      public_go_allowed: report.public_go_allowed,
      ready_for_public_go: report.ready_for_public_go,
      expected_rejected: report.expected_rejected,
      self_test_stale_tts_comparison: report.self_test_stale_tts_comparison,
      checks: report.checks.length,
      failed: report.failed,
      scorecard_conservative_total: report.scorecard_conservative_total,
      scorecard_items_floor_proven: report.scorecard_items_floor_proven,
      scorecard_item_count: report.scorecard_item_count,
      pending_scorecard_items: report.pending_scorecard_items,
      manual_evidence_doctor_status: report.manual_evidence_doctor_status,
      manual_evidence_doctor_pass: report.manual_evidence_doctor_pass,
      manual_evidence_import_ready: report.manual_evidence_import_ready,
      manual_evidence_real_ready: report.manual_evidence_real_ready,
      manual_evidence_unsafe_false_ready_detected: report.manual_evidence_unsafe_false_ready_detected,
      manual_evidence_missing: report.manual_evidence_missing,
      manual_evidence_errors: report.manual_evidence_errors,
      manual_evidence_field_checklist_total: report.manual_evidence_field_checklist_total,
      manual_evidence_field_checklist_pending: report.manual_evidence_field_checklist_pending,
      manual_evidence_substance_guard_pass: report.manual_evidence_substance_guard_pass,
      manual_evidence_substance_guard_blockers: report.manual_evidence_substance_guard_blockers,
      manual_session_challenge_phrase: report.manual_session_challenge_phrase,
      manual_session_challenge_audit_pass: report.manual_session_challenge_audit_pass,
      manual_session_challenge_template_match: report.manual_session_challenge_template_match,
      mobile_toss_capture_console_status: report.mobile_toss_capture_console_status,
      mobile_toss_capture_console_audit_pass: report.mobile_toss_capture_console_audit_pass,
      mobile_toss_capture_console_primary_capture_url:
        report.mobile_toss_capture_console_primary_capture_url,
      mobile_toss_capture_console_ready_for_manual_import:
        report.mobile_toss_capture_console_ready_for_manual_import,
      mobile_toss_capture_console_physical_toss_proven:
        report.mobile_toss_capture_console_physical_toss_proven,
      mobile_toss_capture_export_status: report.mobile_toss_capture_export_status,
      mobile_toss_capture_export_audit_pass: report.mobile_toss_capture_export_audit_pass,
      mobile_toss_capture_export_present: report.mobile_toss_capture_export_present,
      mobile_toss_capture_export_ready_for_filled_evidence:
        report.mobile_toss_capture_export_ready_for_filled_evidence,
      mobile_toss_capture_export_physical_toss_proven:
        report.mobile_toss_capture_export_physical_toss_proven,
      final_closure_self_preflight_cycle_tolerated: report.final_closure_self_preflight_cycle_tolerated,
      final_closure_real_evidence_pending_tolerated:
        report.final_closure_real_evidence_pending_tolerated,
      tts_comparison_packet_audit_pass: report.tts_comparison_packet_audit_pass,
      tts_comparison_current_with_runtime_readiness: report.tts_comparison_current_with_runtime_readiness,
      tts_comparison_current_with_filled_template: report.tts_comparison_current_with_filled_template,
      tts_listening_console_audit_pass: report.tts_listening_console_audit_pass,
      tts_listening_console_current_with_packet: report.tts_listening_console_current_with_packet,
      tts_listening_console_status: report.tts_listening_console_status,
      physical_device_required: report.physical_device_required,
      missing_open_first_artifacts: report.missing_open_first_artifacts,
      missing_commands: report.missing_commands,
      json: isSelfTest ? null : report.artifacts.json,
      markdown: isSelfTest ? null : report.artifacts.markdown,
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
