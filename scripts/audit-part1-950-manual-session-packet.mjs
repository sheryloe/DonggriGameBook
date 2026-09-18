import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_950_MANUAL_SESSION_PACKET_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_950_MANUAL_SESSION_PACKET_AUDIT.md");
const selfTestFalseGo = process.argv.includes("--self-test-false-go");
const selfTestMissingPhase = process.argv.includes("--self-test-missing-phase");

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

function commandAvailable(packageJson, command) {
  const match = String(command ?? "").match(/^npm run ([^ ]+)/u);
  if (!match) return true;
  return Boolean(packageJson?.scripts?.[match[1]]);
}

function renderMarkdown(report) {
  return [
    "# Part 1 950 Manual Session Packet Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- self_test_false_go: ${report.self_test_false_go}`,
    `- self_test_missing_phase: ${report.self_test_missing_phase}`,
    "",
    "| id | status | requirement | evidence |",
    "| --- | --- | --- | --- |",
    ...report.checks.map((item) => `| ${item.id} | ${item.status} | ${clean(item.requirement)} | ${clean(item.evidence)} |`),
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });

const [
  sourcePacket,
  scorecard,
  closeoutBoard,
  manualGoKit,
  manualEvidencePacket,
  manualFilledTemplate,
  manualFilledTemplateAudit,
  ttsReadiness,
  ttsComparisonPacket,
  ttsComparisonPacketAudit,
  ttsListeningConsole,
  ttsListeningConsoleAudit,
  mobileTossCaptureConsole,
  mobileTossCaptureConsoleAudit,
  mobileTossCaptureExportAudit,
  mobileTossCaptureApplyAudit,
  packageJson,
] =
  await Promise.all([
  readJson("docs/ops/PART1_950_MANUAL_SESSION_PACKET.json"),
  readJson("docs/ops/PART1_950_SCORECARD_AUDIT.json"),
  readJson("docs/ops/PART1_950_CLOSEOUT_BOARD.json"),
  readJson("docs/ops/PART1_MANUAL_GO_KIT.json"),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json"),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_FILLED.template.json"),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_FILLED_TEMPLATE_AUDIT.json"),
  readJson("docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json"),
  readJson("docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json"),
  readJson("docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET_AUDIT.json"),
  readJson("docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.json"),
  readJson("docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE_AUDIT.json"),
  readJson("docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.json"),
  readJson("docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE_AUDIT.json"),
  readJson("docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.json"),
  readJson("docs/ops/PART1_MOBILE_TOSS_CAPTURE_APPLY_AUDIT.json"),
  readJson("package.json"),
]);

const packet = {
  ...sourcePacket,
  public_go_allowed: selfTestFalseGo ? true : sourcePacket.public_go_allowed,
  ready_for_public_go: selfTestFalseGo ? true : sourcePacket.ready_for_public_go,
  operator_phases: selfTestMissingPhase
    ? (sourcePacket.operator_phases ?? []).filter((phase) => !phase.scorecard_item_ids?.includes("950-20"))
    : sourcePacket.operator_phases,
};

const scorecardPendingIds = (scorecard.items ?? []).filter((item) => item.floor_proven !== true).map((item) => item.id).sort();
const packetItemIds = (packet.operator_phases ?? []).flatMap((phase) => phase.scorecard_item_ids ?? []).sort();
const knownPendingIds = ["950-05", "950-14", "950-17", "950-20"];
const gateIds = [...new Set((packet.operator_phases ?? []).flatMap((phase) => phase.gates ?? []))].sort();
const requiredGates = ["GOAL-001", "MANUAL-001", "MANUAL-002", "MANUAL-003", "RELEASE-001"].sort();
const phaseCommands = (packet.operator_phases ?? []).flatMap((phase) => phase.commands ?? []);
const runOrderCommands = (packet.exact_run_order ?? []).map((step) => step.command);
const allCommands = [...phaseCommands, ...runOrderCommands];
const guardText = [
  ...(packet.no_fabrication_policy ?? []),
  ...(packet.operator_phases ?? []).flatMap((phase) => phase.no_fabrication_guards ?? []),
  ...(packet.operator_phases ?? []).flatMap((phase) => phase.fail_stop ?? []),
].join("\n");
const requiredFragments = [
  "tts-comparison",
  "tts-export-template",
  "tts-listening-console",
  "mobile-toss-capture-console",
  "mobile-toss-capture-export",
  "apply-mobile-toss-capture",
  "tts-human-listening-export",
  "manual-go-kit",
  "evidence-packet",
  "manual-filled-template",
  "manual-workbench",
  "dev:part1",
  "evidence-assets",
  "manual-evidence-doctor",
  "import-evidence",
  "post-manual-gemini-review",
  "post-manual-98",
  "950-scorecard",
  "final-evidence-closure",
  "completion-path",
];
const missingCommands = [...new Set(allCommands.filter((command) => !commandAvailable(packageJson, command)))];
const missingCommandFragments = requiredFragments.filter(
  (fragment) => !allCommands.some((command) => String(command).includes(fragment)),
);
const runOrderIndex = (fragment) => runOrderCommands.findIndex((command) => String(command).includes(fragment));
const ttsRefreshIndex = runOrderIndex("ops:part1:tts-comparison");
const ttsAuditIndex = runOrderIndex("qa:part1:tts-comparison");
const ttsExportTemplateIndex = runOrderIndex("ops:part1:tts-export-template");
const mobileTossConsoleIndex = runOrderIndex("ops:part1:mobile-toss-capture-console");
const mobileTossConsoleAuditIndex = runOrderIndex("qa:part1:mobile-toss-capture-console");
const mobileTossExportAuditIndex = runOrderIndex("qa:part1:mobile-toss-capture-export");
const mobileTossExportNegativeIndex = runOrderIndex("qa:part1:mobile-toss-capture-export-negative");
const ttsHumanListeningExportIndex = runOrderIndex("qa:part1:tts-human-listening-export");
const mobileTossApplyIndex = runOrderIndex("ops:part1:apply-mobile-toss-capture");
const mobileTossApplyAuditIndex = runOrderIndex("qa:part1:mobile-toss-capture-apply");
const mobileTossApplyNegativeIndex = runOrderIndex("qa:part1:mobile-toss-capture-apply-negative");
const ttsListeningConsoleIndex = runOrderIndex("ops:part1:tts-listening-console");
const ttsListeningConsoleAuditIndex = runOrderIndex("qa:part1:tts-listening-console");
const evidencePacketIndex = runOrderIndex("ops:part1:evidence-packet");
const filledTemplateIndex = runOrderIndex("ops:part1:manual-filled-template");
const evidenceAssetsIndex = runOrderIndex("ops:part1:evidence-assets");
const doctorOpsIndex = runOrderIndex("ops:part1:manual-evidence-doctor");
const doctorQaIndex = runOrderIndex("qa:part1:manual-evidence-doctor");
const importIndex = runOrderIndex("ops:part1:import-evidence");
const ttsComparisonFresh =
  ttsComparisonPacket.schema === "donggrol.part1.tts_20line_comparison_packet.v1" &&
  ttsComparisonPacketAudit.pass === true &&
  ttsComparisonPacket.runtime_audio_set_fingerprint === ttsReadiness.audio_set_fingerprint &&
  /^[a-f0-9]{64}$/u.test(String(ttsComparisonPacket.runtime_audio_set_fingerprint ?? ""));
const ttsComparisonTemplateCurrent =
  manualFilledTemplate.regeneration?.comparison_packet_generated_at === ttsComparisonPacket.generated_at &&
  packet.tts_comparison_packet?.current_with_filled_template === true;
const ttsListeningConsoleFresh =
  ttsListeningConsole.schema === "donggrol.part1.tts_20line_listening_console.v1" &&
  ttsListeningConsoleAudit.pass === true &&
  ttsListeningConsole.source_packet_generated_at === ttsComparisonPacket.generated_at &&
  ttsListeningConsole.runtime_audio_set_fingerprint === ttsComparisonPacket.runtime_audio_set_fingerprint &&
  ttsListeningConsole.public_go_allowed === false &&
  ttsListeningConsole.manual_score_autofill_allowed === false;
const mobileTossCaptureConsoleFresh =
  mobileTossCaptureConsole.schema === "donggrol.part1.mobile_toss_capture_console.v1" &&
  mobileTossCaptureConsoleAudit.pass === true &&
  mobileTossCaptureConsole.challenge_phrase === packet.manual_session_challenge?.challenge_phrase &&
  String(mobileTossCaptureConsole.primary_capture_url ?? "").includes("manualCapture=1") &&
  mobileTossCaptureConsole.ready_for_manual_import === false &&
  mobileTossCaptureConsole.physical_toss_proven === false &&
  mobileTossCaptureConsole.public_go_allowed === false &&
  mobileTossCaptureConsole.manual_score_autofill_allowed === false &&
  mobileTossCaptureConsole.writes_filled_evidence === false &&
  mobileTossCaptureConsole.writes_asset_sidecar === false;
const mobileTossCaptureExportReady =
  mobileTossCaptureExportAudit.pass === true &&
  ["waiting_for_operator_export", "export_valid_ready_for_filled_evidence"].includes(mobileTossCaptureExportAudit.status) &&
  mobileTossCaptureExportAudit.public_go_allowed === false &&
  mobileTossCaptureExportAudit.manual_score_autofill_allowed === false &&
  mobileTossCaptureExportAudit.physical_toss_proven === false;
const mobileTossCaptureApplyReady =
  mobileTossCaptureApplyAudit.pass === true &&
  ["waiting_for_operator_export", "waiting_for_tts_filled_evidence", "filled_evidence_ready_for_import"].includes(
    mobileTossCaptureApplyAudit.status,
  ) &&
  mobileTossCaptureApplyAudit.public_go_allowed === false &&
  mobileTossCaptureApplyAudit.manual_score_autofill_allowed === false &&
  mobileTossCaptureApplyAudit.physical_toss_proven === false;

const checks = [
  check(
    "PACKET-950-001",
    "Packet must be generated from the current scorecard and keep Public GO closed.",
    packet.pass === true && packet.public_go_allowed === false && packet.ready_for_public_go === false,
    `packetPass=${packet.pass}, publicGo=${packet.public_go_allowed}, readyPublic=${packet.ready_for_public_go}`,
  ),
  check(
    "PACKET-950-002",
    "Packet must cover every current unproven scorecard item.",
    scorecardPendingIds.length === packetItemIds.length && scorecardPendingIds.every((id, index) => id === packetItemIds[index]),
    `scorecardPending=${scorecardPendingIds.join(",")}, packetItems=${packetItemIds.join(",")}`,
  ),
  check(
    "PACKET-950-003",
    "Current pending items must be the four known manual-only gaps.",
    knownPendingIds.every((id) => scorecardPendingIds.includes(id)) &&
      scorecardPendingIds.every((id) => knownPendingIds.includes(id)),
    `known=${knownPendingIds.join(",")}, pending=${scorecardPendingIds.join(",")}`,
  ),
  check(
    "PACKET-950-004",
    "Operator phases must include MANUAL-001/002/003, RELEASE-001, and GOAL-001.",
    requiredGates.length === gateIds.length && requiredGates.every((id, index) => id === gateIds[index]),
    `gates=${gateIds.join(",")}`,
  ),
  check(
    "PACKET-950-005",
    "Every operator phase must include artifacts, commands, checklist, fail-stop rules, and owner input fields.",
    (packet.operator_phases ?? []).length === 4 &&
      (packet.operator_phases ?? []).every(
        (phase) =>
          (phase.open_artifacts ?? []).length >= 1 &&
          (phase.commands ?? []).length >= 1 &&
          (phase.checklist ?? []).length >= 1 &&
          (phase.fail_stop ?? []).length >= 1 &&
          (phase.owner_input_fields ?? []).length >= 1,
      ),
    `phases=${(packet.operator_phases ?? []).length}`,
  ),
  check(
    "PACKET-950-006",
    "Run order and phase commands must include TTS comparison refresh, manual TTS, physical mobile, import, post-manual review, scorecard, final closure, and completion path.",
    missingCommandFragments.length === 0,
    `missingFragments=${missingCommandFragments.join(",") || "none"}`,
  ),
  check(
    "PACKET-950-007",
    "All npm commands referenced by the packet must exist in package.json.",
    missingCommands.length === 0,
    `missingCommands=${missingCommands.join(",") || "none"}`,
  ),
  check(
    "PACKET-950-008",
    "No-fabrication guards must block auto-filled scores, desktop-only mobile proof, premature review, premature GO, and goal closure from total alone.",
    /auto-fill/i.test(guardText) &&
      /desktop Chrome|desktop-only|CDP/i.test(guardText) &&
      /before MANUAL-001/i.test(guardText) &&
      /Public GO/i.test(guardText) &&
      /conservative total alone/i.test(guardText),
    `guardTextLength=${guardText.length}`,
  ),
  check(
    "PACKET-950-009",
    "Packet must align with closeout board readiness and Manual GO Kit no-autofill boundary.",
    closeoutBoard.pass === true &&
      closeoutBoard.ready_to_execute_manual_session === true &&
      closeoutBoard.ready_for_public_go === false &&
      manualGoKit.public_go_allowed === false &&
      manualGoKit.manual_score_autofill_allowed === false,
    `boardPass=${closeoutBoard.pass}, boardReadyManual=${closeoutBoard.ready_to_execute_manual_session}, goKitPublic=${manualGoKit.public_go_allowed}, autofill=${manualGoKit.manual_score_autofill_allowed}`,
  ),
  check(
    "PACKET-950-010",
    "Scorecard must have no automatic item below floor but still require manual proof before completion.",
    Number(scorecard.automatic_items_below_floor ?? 1) === 0 &&
      Number(scorecard.manual_only_items_below_floor ?? 0) === 4 &&
      scorecard.all_items_48_plus_proven !== true,
    `automaticBelow=${scorecard.automatic_items_below_floor}, manualOnly=${scorecard.manual_only_items_below_floor}, allProven=${scorecard.all_items_48_plus_proven}`,
  ),
  check(
    "PACKET-950-011",
    "Filled manual evidence template must be current with the manual evidence packet and audited before the manual session packet can be trusted.",
    manualFilledTemplate.template_only === true &&
      manualFilledTemplate.public_test_ready === false &&
      manualFilledTemplate.generated_at === manualEvidencePacket.generated_at &&
      manualFilledTemplateAudit.pass === true &&
      packet.manual_evidence_template?.current_with_packet === true,
    `packetGenerated=${manualEvidencePacket.generated_at}, templateGenerated=${manualFilledTemplate.generated_at}, templateAudit=${manualFilledTemplateAudit.pass}, packetCurrent=${packet.manual_evidence_template?.current_with_packet}`,
  ),
  check(
    "PACKET-950-012",
    "TTS comparison packet, export template, and listening console must be refreshed/audited before manual evidence import, and the filled template must reference the same comparison packet.",
    ttsComparisonFresh &&
      ttsComparisonTemplateCurrent &&
      ttsListeningConsoleFresh &&
      packet.tts_comparison_packet?.current_with_runtime_readiness === true &&
      packet.tts_comparison_packet?.listening_console_audit_pass === true &&
      ttsRefreshIndex >= 0 &&
      ttsAuditIndex >= 0 &&
      ttsExportTemplateIndex >= 0 &&
      ttsListeningConsoleIndex >= 0 &&
      ttsListeningConsoleAuditIndex >= 0 &&
      evidencePacketIndex >= 0 &&
      filledTemplateIndex >= 0 &&
      ttsRefreshIndex < ttsAuditIndex &&
      ttsAuditIndex < evidencePacketIndex &&
      evidencePacketIndex < filledTemplateIndex &&
      filledTemplateIndex < ttsExportTemplateIndex &&
      ttsExportTemplateIndex < ttsListeningConsoleIndex &&
      ttsListeningConsoleIndex < ttsListeningConsoleAuditIndex,
    `ttsFresh=${ttsComparisonFresh}, templateCurrent=${ttsComparisonTemplateCurrent}, consoleFresh=${ttsListeningConsoleFresh}, packetAt=${ttsComparisonPacket.generated_at}, consoleAt=${ttsListeningConsole.source_packet_generated_at}, templateComparisonAt=${manualFilledTemplate.regeneration?.comparison_packet_generated_at}, order=${ttsRefreshIndex}/${ttsAuditIndex}/${evidencePacketIndex}/${filledTemplateIndex}/${ttsExportTemplateIndex}/${ttsListeningConsoleIndex}/${ttsListeningConsoleAuditIndex}`,
  ),
  check(
    "PACKET-950-012A",
    "Mobile/Toss capture console must be refreshed/audited with the current challenge before manual evidence import.",
    mobileTossCaptureConsoleFresh &&
      packet.mobile_toss_capture_console?.current_with_challenge === true &&
      packet.mobile_toss_capture_console?.ready_for_manual_import === false &&
      packet.mobile_toss_capture_console?.physical_toss_proven === false &&
      packet.mobile_toss_capture_console?.public_go_allowed === false &&
      mobileTossConsoleIndex >= 0 &&
      mobileTossConsoleAuditIndex >= 0 &&
      mobileTossConsoleIndex < mobileTossConsoleAuditIndex &&
      mobileTossConsoleAuditIndex < filledTemplateIndex,
    `consoleFresh=${mobileTossCaptureConsoleFresh}, current=${packet.mobile_toss_capture_console?.current_with_challenge}, primary=${mobileTossCaptureConsole.primary_capture_url}, order=${mobileTossConsoleIndex}/${mobileTossConsoleAuditIndex}/${filledTemplateIndex}`,
  ),
  check(
    "PACKET-950-012B",
    "Mobile/Toss capture export audit must run after the capture console and before filled manual evidence import.",
    mobileTossCaptureExportReady &&
      packet.mobile_toss_capture_export?.audit_pass === true &&
      ["waiting_for_operator_export", "export_valid_ready_for_filled_evidence"].includes(
        packet.mobile_toss_capture_export?.status,
      ) &&
      packet.mobile_toss_capture_export?.public_go_allowed === false &&
      packet.mobile_toss_capture_export?.physical_toss_proven === false &&
      mobileTossConsoleAuditIndex >= 0 &&
      mobileTossExportAuditIndex >= 0 &&
      mobileTossExportNegativeIndex >= 0 &&
      mobileTossConsoleAuditIndex < mobileTossExportAuditIndex &&
      mobileTossExportAuditIndex < mobileTossExportNegativeIndex &&
      mobileTossExportNegativeIndex < filledTemplateIndex,
    `exportReady=${mobileTossCaptureExportReady}, packetStatus=${packet.mobile_toss_capture_export?.status}, present=${packet.mobile_toss_capture_export?.export_present}, order=${mobileTossConsoleAuditIndex}/${mobileTossExportAuditIndex}/${mobileTossExportNegativeIndex}/${filledTemplateIndex}`,
  ),
  check(
    "PACKET-950-012C",
    "Mobile/Toss capture apply guard must run after TTS human export audit and before manual evidence import.",
    mobileTossCaptureApplyReady &&
      packet.mobile_toss_capture_apply?.audit_pass === true &&
      ["waiting_for_operator_export", "waiting_for_tts_filled_evidence", "filled_evidence_ready_for_import"].includes(
        packet.mobile_toss_capture_apply?.status,
      ) &&
      packet.mobile_toss_capture_apply?.public_go_allowed === false &&
      packet.mobile_toss_capture_apply?.physical_toss_proven === false &&
      ttsHumanListeningExportIndex >= 0 &&
      mobileTossApplyIndex >= 0 &&
      mobileTossApplyAuditIndex >= 0 &&
      mobileTossApplyNegativeIndex >= 0 &&
      importIndex >= 0 &&
      ttsHumanListeningExportIndex < mobileTossApplyIndex &&
      mobileTossApplyIndex < mobileTossApplyAuditIndex &&
      mobileTossApplyAuditIndex < mobileTossApplyNegativeIndex &&
      mobileTossApplyNegativeIndex < importIndex,
    `applyReady=${mobileTossCaptureApplyReady}, packetStatus=${packet.mobile_toss_capture_apply?.status}, export=${packet.mobile_toss_capture_apply?.export_present}, writes=${packet.mobile_toss_capture_apply?.writes_filled_evidence}, order=${ttsHumanListeningExportIndex}/${mobileTossApplyIndex}/${mobileTossApplyAuditIndex}/${mobileTossApplyNegativeIndex}/${importIndex}`,
  ),
  check(
    "PACKET-950-013",
    "Manual evidence doctor must run after asset hashing and before manual evidence import.",
    evidenceAssetsIndex >= 0 &&
      doctorOpsIndex >= 0 &&
      doctorQaIndex >= 0 &&
      importIndex >= 0 &&
      evidenceAssetsIndex < doctorOpsIndex &&
      doctorOpsIndex < doctorQaIndex &&
      doctorQaIndex < importIndex,
    `order=${evidenceAssetsIndex}/${doctorOpsIndex}/${doctorQaIndex}/${importIndex}`,
  ),
];

const failed = checks.filter((item) => item.status !== "pass");
const expectedSelfTestRejected =
  (selfTestFalseGo && checks.find((item) => item.id === "PACKET-950-001")?.status === "fail") ||
  (selfTestMissingPhase && checks.find((item) => item.id === "PACKET-950-002")?.status === "fail");
const pass = selfTestFalseGo || selfTestMissingPhase ? expectedSelfTestRejected : failed.length === 0;

const report = {
  schema: "donggrol.part1.950_manual_session_packet_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  public_go_allowed: false,
  self_test_false_go: selfTestFalseGo,
  self_test_missing_phase: selfTestMissingPhase,
  expected_self_test_rejected: selfTestFalseGo || selfTestMissingPhase ? expectedSelfTestRejected : null,
  failed: failed.map((item) => item.id),
  checks,
  source_packet: "docs/ops/PART1_950_MANUAL_SESSION_PACKET.json",
  source_scorecard: "docs/ops/PART1_950_SCORECARD_AUDIT.json",
  source_closeout_board: "docs/ops/PART1_950_CLOSEOUT_BOARD.json",
};

if (!selfTestFalseGo && !selfTestMissingPhase) {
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
      self_test_missing_phase: report.self_test_missing_phase,
      expected_self_test_rejected: report.expected_self_test_rejected,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
