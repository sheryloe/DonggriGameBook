import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_MANUAL_GO_KIT_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_MANUAL_GO_KIT_AUDIT.md");
const selfTestAutofill = process.argv.includes("--self-test-autofill");
const selfTestStaleLaunchSurface = process.argv.includes("--self-test-stale-launch-surface");

async function readJson(relativePath, fallback = null) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

async function readText(relativePath, fallback = "") {
  try {
    return await readFile(path.join(root, relativePath), "utf8");
  } catch {
    return fallback;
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

function renderMarkdown(report) {
  return [
    "# Part 1 Manual GO Kit Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- self_test_autofill: ${report.self_test_autofill}`,
    `- self_test_stale_launch_surface: ${report.self_test_stale_launch_surface}`,
    `- expected_self_test_rejected: ${report.expected_self_test_rejected}`,
    "",
    "| id | status | requirement | evidence |",
    "| --- | --- | --- | --- |",
    ...report.checks.map((item) =>
      `| ${item.id} | ${item.status} | ${item.requirement.replaceAll("|", "/")} | ${String(item.evidence).replaceAll("|", "/")} |`,
    ),
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });

const [sourceKit, html] = await Promise.all([
  readJson("docs/ops/PART1_MANUAL_GO_KIT.json", {}),
  readText("docs/ops/PART1_MANUAL_GO_KIT.html"),
]);
const kit = selfTestStaleLaunchSurface
  ? {
      ...sourceKit,
      readiness: {
        ...(sourceKit.readiness ?? {}),
        manual_session_packet_pass: false,
        manual_session_packet_audit_pass: false,
      },
      manual_execution: {
        ...(sourceKit.manual_execution ?? {}),
        pass: false,
        ready: false,
        tts_comparison_current_with_runtime_readiness: false,
        tts_comparison_current_with_filled_template: false,
      },
    }
  : sourceKit;

const mutatedHtml = selfTestAutofill ? `${html}\n<script>document.getElementById("firstThreeScore").value = "100";</script>` : html;
const forbiddenAutofillPatterns = [
  /firstThreeScore["']?\)?\.value\s*=/iu,
  /querySelector\(["']#firstThreeScore["']\)\.value\s*=/iu,
  /selected_score["']?\s*:\s*100/iu,
  /critical_defect_count["']?\s*:\s*0[^,\n]*\/\/\s*auto/iu,
];
const hasAutofill = forbiddenAutofillPatterns.some((pattern) => pattern.test(mutatedHtml));
const sourceArtifacts = kit.source_artifacts ?? [];
const commands = kit.commands ?? [];
const evidenceRules = kit.evidence_rules ?? [];
const devServerUrls = kit.mobile?.dev_server_urls ?? [];
const launcher = kit.mobile?.session_launcher ?? {};
const launcherChecklist = launcher.checklist ?? [];
const doctor = kit.manual_evidence_doctor ?? {};
const intake = kit.manual_evidence_intake ?? {};
const challenge = kit.manual_session_challenge ?? {};
const proofTemplates = kit.manual_evidence_asset_proof_templates ?? {};
const proofBinder = kit.manual_evidence_asset_proof_binder ?? {};
const mobileConsole = kit.mobile_toss_capture_console ?? {};
const mobileExport = kit.mobile_toss_capture_export ?? {};
const mobileApply = kit.mobile_toss_capture_apply ?? {};
const intakeBoard = kit.manual_evidence_intake_board ?? {};
const ttsExportTemplate = kit.tts_export_template ?? {};
const ttsListeningConsole = kit.tts_listening_console ?? {};
const ttsHumanListeningExport = kit.tts_human_listening_export ?? {};
const allowedDoctorStatuses = ["missing_input", "manual_evidence_pending", "import_ready"];
const allowedIntakeStatuses = [
  "waiting_for_filled_file",
  "filled_file_parse_error",
  "filled_file_is_template",
  "filled_file_source_fingerprint_mismatch",
  "filled_file_needs_doctor_pass",
  "doctor_import_ready",
];
const allowedTtsHumanListeningStatuses = [
  "waiting_for_operator_export",
  "export_valid_ready_for_apply",
  "export_invalid",
];
const allowedMobileExportStatuses = [
  "waiting_for_operator_export",
  "export_valid_ready_for_filled_evidence",
  "export_invalid",
];
const allowedMobileApplyStatuses = [
  "waiting_for_operator_export",
  "waiting_for_tts_filled_evidence",
  "filled_evidence_ready_for_import",
];

const checks = [
  check(
    "GOKIT-001",
    "GO kit must keep Public GO closed.",
    kit.public_go_allowed === false,
    `public_go_allowed=${kit.public_go_allowed}`,
  ),
  check(
    "GOKIT-002",
    "GO kit must not permit automatic human/mobile score autofill.",
    kit.manual_score_autofill_allowed === false && !hasAutofill,
    `manual_score_autofill_allowed=${kit.manual_score_autofill_allowed}, hasAutofill=${hasAutofill}`,
  ),
  check(
    "GOKIT-003",
    "TTS comparison must expose 20 runtime and 20 Chatterbox candidates.",
    kit.readiness?.runtime_ready === 20 && kit.readiness?.chatterbox_ready === 20,
    `runtime=${kit.readiness?.runtime_ready}, chatterbox=${kit.readiness?.chatterbox_ready}`,
  ),
  check(
    "GOKIT-004",
    "Manual workbench must cover 20 evidence rows.",
    kit.readiness?.workbench_lines === 20,
    `workbench=${kit.readiness?.workbench_lines}`,
  ),
  check(
    "GOKIT-005",
    "Physical mobile lane must require 360-430px, score >=90, and audio unlock.",
    kit.mobile?.viewport_min === 360 &&
      kit.mobile?.viewport_max === 430 &&
      kit.mobile?.first_three_minute_score_min === 90 &&
      kit.mobile?.audio_unlock_required === true,
    JSON.stringify(kit.mobile ?? {}),
  ),
  check(
    "GOKIT-006",
    "Kit must include a LAN-capable dev server command.",
    commands.includes("npm run dev:part1 -- --host 0.0.0.0") && devServerUrls.length >= 1,
    `urls=${devServerUrls.join(",")}`,
  ),
  check(
    "GOKIT-007",
    "Kit must include manual evidence doctor, import, post-manual Gemini, post-manual 98, and final completion commands.",
    [
      "npm run ops:part1:manual-evidence-doctor",
      "npm run qa:part1:manual-evidence-doctor",
      "npm run ops:part1:manual-intake-status",
      "npm run qa:part1:manual-intake-status",
      "npm run ops:part1:manual-intake-board",
      "npm run qa:part1:manual-intake-board",
      "npm run ops:part1:tts-listening-console",
      "npm run qa:part1:tts-listening-console",
      "npm run qa:part1:tts-listening-console-negative",
      "npm run qa:part1:tts-human-listening-export",
      "npm run qa:part1:tts-human-listening-export-negative",
      "npm run ops:part1:manual-session",
      "npm run qa:part1:manual-session",
      "npm run ops:part1:manual-session-challenge",
      "npm run qa:part1:manual-session-challenge",
      "npm run ops:part1:mobile-toss-capture-console",
      "npm run qa:part1:mobile-toss-capture-console",
      "npm run qa:part1:mobile-toss-capture-console-negative",
      "npm run qa:part1:mobile-toss-capture-export",
      "npm run qa:part1:mobile-toss-capture-export-negative",
      "npm run ops:part1:apply-mobile-toss-capture",
      "npm run qa:part1:mobile-toss-capture-apply",
      "npm run qa:part1:mobile-toss-capture-apply-negative",
      "npm run ops:part1:evidence-asset-proof-templates",
      "npm run qa:part1:evidence-asset-proof-templates",
      "npm run ops:part1:evidence-asset-proof-bind",
      "npm run qa:part1:evidence-asset-proof-bind",
      "npm run qa:part1:evidence-asset-proof-bind-negative",
      "npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
      "npm run ops:part1:post-manual-gemini-review -- --execute",
      "npm run qa:part1:post-manual-98 -- --require-ready",
      "npm run qa:part1:completion-path",
    ].every((command) => commands.includes(command)),
    `commands=${commands.length}`,
  ),
  check(
    "GOKIT-008",
    "Kit must explicitly require SHA-256 asset evidence for physical mobile proof.",
    evidenceRules.some((rule) => /SHA-?256/iu.test(rule)) && kit.mobile?.asset_manifest === "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
    `rules=${evidenceRules.length}, asset=${kit.mobile?.asset_manifest}`,
  ),
  check(
    "GOKIT-008A",
    "Mobile session launcher must expose a primary physical-device URL and copy buttons.",
    launcher.launcher_artifact === "docs/ops/PART1_MANUAL_GO_KIT.html" &&
      launcher.copy_buttons === true &&
      typeof launcher.primary_mobile_url === "string" &&
      devServerUrls.includes(launcher.primary_mobile_url) &&
      html.includes("data-copy-url"),
    `primary=${launcher.primary_mobile_url}, copy=${launcher.copy_buttons}, hasCopyMarkup=${html.includes("data-copy-url")}`,
  ),
  check(
    "GOKIT-008B",
    "Mobile session launcher checklist must keep physical phone, viewport, audio unlock, and SHA-256 proof explicit.",
      launcherChecklist.some((item) => /physical phone/iu.test(item)) &&
      launcherChecklist.some((item) => /360.+430|430.+360/iu.test(item)) &&
      launcherChecklist.some((item) => /audio unlock/iu.test(item)) &&
      launcherChecklist.some((item) => /Mobile\/Toss capture console|mobile\/Toss capture draft|mobile\/toss capture console/iu.test(item)) &&
      launcherChecklist.some((item) => /SHA-?256/iu.test(item)),
    `checklist=${launcherChecklist.length}`,
  ),
  check(
    "GOKIT-008C",
    "Kit must require a proof sidecar transcript binding the current challenge phrase to the matched screenshot/video hash.",
    launcherChecklist.some((item) => /proof\.json/iu.test(item) && /visible_text_transcript/iu.test(item)) &&
      evidenceRules.some(
        (rule) =>
          /proof\.json/iu.test(rule) &&
          /challenge_phrase_visible=true/iu.test(rule) &&
          /operator_visual_ack=true/iu.test(rule) &&
          /visible_text_transcript/iu.test(rule),
      ) &&
      challenge.asset_manifest === "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json" &&
      challenge.asset_proof_sidecar_required === true,
    `checklist=${launcherChecklist.length}, rules=${evidenceRules.length}, asset=${challenge.asset_manifest}, sidecar=${challenge.asset_proof_sidecar_required}`,
  ),
  check(
    "GOKIT-008D",
    "Kit must expose proof-template assistance without treating templates as completed proof.",
    kit.mobile?.asset_proof_templates === "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES.json" &&
      proofTemplates.artifact === "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES.json" &&
      proofTemplates.audit === "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES_AUDIT.json" &&
      proofTemplates.audit_pass === true &&
      proofTemplates.public_go_allowed === false &&
      proofTemplates.manual_score_autofill_allowed === false &&
      proofTemplates.writes_completed_proof_sidecars === false &&
      evidenceRules.some((rule) => /Asset proof templates/iu.test(rule) && /false/iu.test(rule) && /blank/iu.test(rule)) &&
      launcherChecklist.some((item) => /evidence-asset-proof-templates/iu.test(item)),
    `artifact=${proofTemplates.artifact}, audit=${proofTemplates.audit}, pass=${proofTemplates.audit_pass}, publicGo=${proofTemplates.public_go_allowed}, autofill=${proofTemplates.manual_score_autofill_allowed}, writes=${proofTemplates.writes_completed_proof_sidecars}, mobile=${kit.mobile?.asset_proof_templates}`,
  ),
  check(
    "GOKIT-008E",
    "Kit must expose the asset proof binder without letting a default refresh write completed proof sidecars.",
    kit.mobile?.asset_proof_binder === "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER.json" &&
      proofBinder.artifact === "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER.json" &&
      proofBinder.markdown === "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER.md" &&
      proofBinder.audit === "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER_AUDIT.json" &&
      proofBinder.audit_pass === true &&
      ["waiting_for_assets", "waiting_for_asset_selection"].includes(proofBinder.status) &&
      proofBinder.public_go_allowed === false &&
      proofBinder.manual_score_autofill_allowed === false &&
      proofBinder.operator_input_required === true &&
      proofBinder.write_requested === false &&
      proofBinder.writes_completed_proof_sidecars === false &&
      commands.includes("npm run ops:part1:evidence-asset-proof-bind") &&
      commands.includes("npm run qa:part1:evidence-asset-proof-bind") &&
      commands.includes("npm run qa:part1:evidence-asset-proof-bind-negative") &&
      evidenceRules.some((rule) => /asset proof binder/iu.test(rule) && /default GO Kit refresh/iu.test(rule)) &&
      launcherChecklist.some((item) => /evidence-asset-proof-bind/iu.test(item)) &&
      sourceArtifacts.some((item) => item.file === "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER.json" && item.exists === true) &&
      sourceArtifacts.some((item) => item.file === "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER_AUDIT.json" && item.exists === true),
    `artifact=${proofBinder.artifact}, audit=${proofBinder.audit}, pass=${proofBinder.audit_pass}, status=${proofBinder.status}, publicGo=${proofBinder.public_go_allowed}, autofill=${proofBinder.manual_score_autofill_allowed}, write=${proofBinder.write_requested}, writes=${proofBinder.writes_completed_proof_sidecars}, mobile=${kit.mobile?.asset_proof_binder}`,
  ),
  check(
    "GOKIT-008F",
    "Kit must expose the Mobile/Toss capture console without treating the draft as physical proof.",
    kit.mobile?.mobile_toss_capture_console === "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html" &&
      mobileConsole.artifact === "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.json" &&
      mobileConsole.html === "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html" &&
      mobileConsole.audit === "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE_AUDIT.json" &&
      mobileConsole.audit_pass === true &&
      mobileConsole.status === "console_ready_for_operator_capture" &&
      String(mobileConsole.primary_capture_url ?? "").includes("manualCapture=1") &&
      mobileConsole.ready_for_manual_import === false &&
      mobileConsole.physical_toss_proven === false &&
      mobileConsole.public_go_allowed === false &&
      mobileConsole.manual_score_autofill_allowed === false &&
      mobileConsole.writes_filled_evidence === false &&
      mobileConsole.writes_asset_sidecar === false &&
      commands.includes("npm run ops:part1:mobile-toss-capture-console") &&
      commands.includes("npm run qa:part1:mobile-toss-capture-console") &&
      commands.includes("npm run qa:part1:mobile-toss-capture-console-negative") &&
      evidenceRules.some((rule) => /Mobile\/Toss capture console/iu.test(rule) && /must not prefill/iu.test(rule)) &&
      sourceArtifacts.some((item) => item.file === "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.json" && item.exists === true) &&
      sourceArtifacts.some((item) => item.file === "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE_AUDIT.json" && item.exists === true),
    `artifact=${mobileConsole.artifact}, audit=${mobileConsole.audit}, pass=${mobileConsole.audit_pass}, status=${mobileConsole.status}, primary=${mobileConsole.primary_capture_url}, ready=${mobileConsole.ready_for_manual_import}, physical=${mobileConsole.physical_toss_proven}, publicGo=${mobileConsole.public_go_allowed}, autofill=${mobileConsole.manual_score_autofill_allowed}`,
  ),
  check(
    "GOKIT-008G",
    "Kit must expose the Mobile/Toss capture export audit without letting it write proof or open Public GO.",
    mobileExport.audit === "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.json" &&
      mobileExport.audit_markdown === "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.md" &&
      mobileExport.audit_pass === true &&
      allowedMobileExportStatuses.includes(mobileExport.status) &&
      mobileExport.public_go_allowed === false &&
      mobileExport.manual_score_autofill_allowed === false &&
      mobileExport.physical_toss_proven === false &&
      commands.includes("npm run qa:part1:mobile-toss-capture-export") &&
      commands.includes("npm run qa:part1:mobile-toss-capture-export-negative") &&
      evidenceRules.some((rule) => /Mobile\/Toss capture export audit/iu.test(rule) && /must not write filled evidence/iu.test(rule)) &&
      sourceArtifacts.some((item) => item.file === "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.json" && item.exists === true),
    `audit=${mobileExport.audit}, pass=${mobileExport.audit_pass}, status=${mobileExport.status}, present=${mobileExport.export_present}, ready=${mobileExport.export_ready_for_filled_evidence}, publicGo=${mobileExport.public_go_allowed}, autofill=${mobileExport.manual_score_autofill_allowed}, physical=${mobileExport.physical_toss_proven}`,
  ),
  check(
    "GOKIT-008H",
    "Kit must expose the Mobile/Toss capture apply guard and keep writes gated behind valid mobile export plus TTS filled evidence readiness.",
    mobileApply.audit === "docs/ops/PART1_MOBILE_TOSS_CAPTURE_APPLY_AUDIT.json" &&
      mobileApply.audit_markdown === "docs/ops/PART1_MOBILE_TOSS_CAPTURE_APPLY_AUDIT.md" &&
      mobileApply.apply_command === "npm run ops:part1:apply-mobile-toss-capture" &&
      mobileApply.qa_command === "npm run qa:part1:mobile-toss-capture-apply" &&
      mobileApply.negative_command === "npm run qa:part1:mobile-toss-capture-apply-negative" &&
      mobileApply.audit_pass === true &&
      allowedMobileApplyStatuses.includes(mobileApply.status) &&
      mobileApply.public_go_allowed === false &&
      mobileApply.manual_score_autofill_allowed === false &&
      mobileApply.physical_toss_proven === false &&
      (mobileApply.status === "filled_evidence_ready_for_import"
        ? mobileApply.writes_filled_evidence === true
        : mobileApply.writes_filled_evidence === false) &&
      commands.includes("npm run ops:part1:apply-mobile-toss-capture") &&
      commands.includes("npm run qa:part1:mobile-toss-capture-apply") &&
      commands.includes("npm run qa:part1:mobile-toss-capture-apply-negative") &&
      evidenceRules.some((rule) => /Mobile\/Toss capture apply guard/iu.test(rule) && /TTS filled evidence/iu.test(rule)) &&
      sourceArtifacts.some((item) => item.file === "docs/ops/PART1_MOBILE_TOSS_CAPTURE_APPLY_AUDIT.json" && item.exists === true),
    `audit=${mobileApply.audit}, pass=${mobileApply.audit_pass}, status=${mobileApply.status}, export=${mobileApply.export_present}, ttsReady=${mobileApply.tts_filled_evidence_ready}, writes=${mobileApply.writes_filled_evidence}, publicGo=${mobileApply.public_go_allowed}, autofill=${mobileApply.manual_score_autofill_allowed}, physical=${mobileApply.physical_toss_proven}`,
  ),
  check(
    "GOKIT-009",
    "Kit source artifacts must all exist.",
    sourceArtifacts.length >= 17 && sourceArtifacts.every((item) => item.exists === true),
    `sourceArtifacts=${sourceArtifacts.length}, missing=${sourceArtifacts.filter((item) => item.exists !== true).map((item) => item.file).join(",")}`,
  ),
  check(
    "GOKIT-010",
    "Self-test must reject firstThreeScore autofill.",
    selfTestAutofill ? hasAutofill : true,
    `selfTestAutofill=${selfTestAutofill}, hasAutofill=${hasAutofill}`,
  ),
  check(
    "GOKIT-011",
    "Kit must expose the current 950 manual session packet, manual execution preflight, and scorecard as first-class launch links.",
    kit.open?.manual_session_packet === "docs/ops/PART1_950_MANUAL_SESSION_PACKET.html" &&
      kit.open?.manual_execution_preflight === "docs/ops/PART1_950_MANUAL_EXECUTION_PREFLIGHT.md" &&
      kit.open?.scorecard === "docs/ops/PART1_950_SCORECARD_AUDIT.md" &&
      kit.open?.manual_session_runbook === "docs/ops/PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK.md" &&
      kit.open?.manual_evidence_intake_status === "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_STATUS.md" &&
      kit.open?.manual_evidence_intake_board === "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_BOARD.html" &&
      kit.open?.manual_session_challenge === "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.md" &&
      kit.open?.mobile_toss_capture_console === "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html" &&
      kit.open?.mobile_toss_capture_console_audit === "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE_AUDIT.md" &&
      kit.open?.mobile_toss_capture_export_audit === "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.md" &&
      kit.open?.manual_evidence_asset_proof_templates === "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES.md" &&
      kit.open?.manual_evidence_asset_proof_binder === "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER.md" &&
      kit.open?.tts_export_template === "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE.md" &&
      kit.open?.tts_export_template_audit === "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE_AUDIT.md" &&
      kit.open?.tts_listening_console === "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html" &&
      kit.open?.tts_listening_console_audit === "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE_AUDIT.md" &&
      kit.open?.tts_human_listening_export_audit === "docs/ops/PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.md" &&
      html.includes("PART1_950_MANUAL_SESSION_PACKET.html") &&
      html.includes("PART1_950_MANUAL_EXECUTION_PREFLIGHT.md") &&
      html.includes("PART1_950_SCORECARD_AUDIT.md") &&
      html.includes("PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK.md") &&
      html.includes("PART1_MANUAL_EVIDENCE_INTAKE_STATUS.md") &&
      html.includes("PART1_MANUAL_EVIDENCE_INTAKE_BOARD.html") &&
      html.includes("PART1_MANUAL_SESSION_CHALLENGE.md") &&
      html.includes("PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html") &&
      html.includes("PART1_MOBILE_TOSS_CAPTURE_CONSOLE_AUDIT.md") &&
      html.includes("PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.md") &&
      html.includes("PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES.md") &&
      html.includes("PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER.md") &&
      html.includes("PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE.md") &&
      html.includes("PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE_AUDIT.md") &&
      html.includes("PART1_TTS_20LINE_LISTENING_CONSOLE.html") &&
      html.includes("PART1_TTS_20LINE_LISTENING_CONSOLE_AUDIT.md") &&
      html.includes("PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.md"),
    `session=${kit.open?.manual_session_packet}, preflight=${kit.open?.manual_execution_preflight}, scorecard=${kit.open?.scorecard}, runbook=${kit.open?.manual_session_runbook}, intake=${kit.open?.manual_evidence_intake_status}, board=${kit.open?.manual_evidence_intake_board}, challenge=${kit.open?.manual_session_challenge}, mobileConsole=${kit.open?.mobile_toss_capture_console}, mobileExport=${kit.open?.mobile_toss_capture_export_audit}, proofTemplates=${kit.open?.manual_evidence_asset_proof_templates}, proofBinder=${kit.open?.manual_evidence_asset_proof_binder}, ttsTemplate=${kit.open?.tts_export_template}, ttsTemplateAudit=${kit.open?.tts_export_template_audit}, ttsConsole=${kit.open?.tts_listening_console}, ttsConsoleAudit=${kit.open?.tts_listening_console_audit}, ttsExport=${kit.open?.tts_human_listening_export_audit}`,
  ),
  check(
    "GOKIT-012",
    "Kit launch surface must be current with the 950 session packet and manual execution preflight while keeping Public GO closed.",
    kit.readiness?.manual_session_packet_pass === true &&
      kit.readiness?.manual_session_packet_audit_pass === true &&
      kit.manual_execution?.pass === true &&
      kit.manual_execution?.ready === true &&
      kit.manual_execution?.public_go_allowed === false &&
      kit.manual_execution?.ready_for_public_go === false &&
      kit.manual_execution?.tts_comparison_current_with_runtime_readiness === true &&
      kit.manual_execution?.tts_comparison_current_with_filled_template === true &&
      kit.manual_execution?.physical_device_required === true &&
      (kit.manual_execution?.missing_open_first_artifacts ?? []).length === 0 &&
      (kit.manual_execution?.missing_commands ?? []).length === 0,
    `session=${kit.readiness?.manual_session_packet_pass}/${kit.readiness?.manual_session_packet_audit_pass}, preflight=${kit.manual_execution?.pass}/${kit.manual_execution?.ready}, publicGo=${kit.manual_execution?.public_go_allowed}, tts=${kit.manual_execution?.tts_comparison_current_with_runtime_readiness}/${kit.manual_execution?.tts_comparison_current_with_filled_template}, physical=${kit.manual_execution?.physical_device_required}`,
  ),
  check(
    "GOKIT-013",
    "Kit scorecard summary must preserve the 20-item 950 target without claiming all items are floor-proven before real evidence.",
    Number(kit.scorecard?.conservative_total ?? 0) >= 950 &&
      Number(kit.scorecard?.item_count ?? 0) === 20 &&
      Number(kit.scorecard?.items_floor_proven ?? 0) >= 16 &&
      Number(kit.scorecard?.items_floor_proven ?? 0) <= 20 &&
    Array.isArray(kit.scorecard?.pending_ids),
    `total=${kit.scorecard?.conservative_total}, floor=${kit.scorecard?.items_floor_proven}/${kit.scorecard?.item_count}, pending=${(kit.scorecard?.pending_ids ?? []).join(",")}`,
  ),
  check(
    "GOKIT-014",
    "Kit must expose the current manual evidence doctor intake state before import without opening Public GO.",
    doctor.pass === true &&
      doctor.public_go_allowed === false &&
      doctor.unsafe_false_ready_detected === false &&
      allowedDoctorStatuses.includes(doctor.status) &&
      typeof doctor.import_ready === "boolean" &&
      typeof doctor.real_evidence_ready === "boolean" &&
      Number.isFinite(Number(doctor.missing_count)) &&
      Number.isFinite(Number(doctor.errors_count)) &&
      Number(doctor.field_checklist_total ?? 0) >= 12 &&
      Number.isFinite(Number(doctor.field_checklist_pending)) &&
      typeof doctor.substance_guard_pass === "boolean" &&
      Number.isFinite(Number(doctor.substance_guard_blockers)),
    `status=${doctor.status}, pass=${doctor.pass}, importReady=${doctor.import_ready}, realReady=${doctor.real_evidence_ready}, publicGo=${doctor.public_go_allowed}, unsafe=${doctor.unsafe_false_ready_detected}, missing=${doctor.missing_count}, errors=${doctor.errors_count}, checklist=${doctor.field_checklist_pending}/${doctor.field_checklist_total}, substance=${doctor.substance_guard_pass}/${doctor.substance_guard_blockers}`,
  ),
  check(
    "GOKIT-015",
    "Kit must expose the manual evidence intake status without scanning external folders or unlocking import falsely.",
    intake.pass === true &&
      intake.public_go_allowed === false &&
      intake.manual_score_autofill_allowed === false &&
      allowedIntakeStatuses.includes(intake.status) &&
      typeof intake.import_allowed_now === "boolean" &&
      intake.downloads_scanned === false &&
      intake.target === "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json" &&
      typeof intake.filled_exists === "boolean" &&
      typeof intake.filled_parse_ok === "boolean" &&
      sourceArtifacts.some((item) => item.file === "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_STATUS.json" && item.exists === true),
    `status=${intake.status}, pass=${intake.pass}, filled=${intake.filled_exists}, import=${intake.import_allowed_now}, publicGo=${intake.public_go_allowed}, autofill=${intake.manual_score_autofill_allowed}, downloads=${intake.downloads_scanned}, target=${intake.target}`,
  ),
  check(
    "GOKIT-016",
    "Kit must expose the current manual session challenge without opening Public GO or autofill.",
    challenge.audit_pass === true &&
      /^[A-F0-9]{16}$/u.test(String(challenge.challenge_nonce ?? "")) &&
      challenge.challenge_phrase === `DGB-P1-${challenge.challenge_nonce}` &&
      /^[a-f0-9]{64}$/u.test(String(challenge.challenge_source_hash ?? "")) &&
      challenge.public_go_allowed === false &&
      challenge.manual_score_autofill_allowed === false &&
      sourceArtifacts.some((item) => item.file === "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json" && item.exists === true) &&
      sourceArtifacts.some((item) => item.file === "docs/ops/PART1_MANUAL_SESSION_CHALLENGE_AUDIT.json" && item.exists === true),
    `phrase=${challenge.challenge_phrase}, audit=${challenge.audit_pass}, publicGo=${challenge.public_go_allowed}, autofill=${challenge.manual_score_autofill_allowed}`,
  ),
  check(
    "GOKIT-017",
    "Kit must expose the manual evidence intake board as a non-writing operator routing surface.",
    intakeBoard.artifact === "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_BOARD.json" &&
      intakeBoard.html === "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_BOARD.html" &&
      intakeBoard.audit === "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_BOARD_AUDIT.json" &&
      intakeBoard.audit_pass === true &&
      intakeBoard.public_go_allowed === false &&
      intakeBoard.manual_score_autofill_allowed === false &&
      intakeBoard.writes_filled_evidence === false &&
      Number(intakeBoard.field_checklist_total ?? 0) >= 15 &&
      Number(intakeBoard.field_checklist_pending ?? 0) >= 0 &&
      Array.isArray(intakeBoard.pending_scorecard_items) &&
      ["950-05", "950-14", "950-17", "950-20"].every((id) =>
        (intakeBoard.pending_scorecard_items ?? []).includes(id),
      ) &&
      sourceArtifacts.some((item) => item.file === "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_BOARD.json" && item.exists === true) &&
      sourceArtifacts.some((item) => item.file === "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_BOARD_AUDIT.json" && item.exists === true),
    `artifact=${intakeBoard.artifact}, audit=${intakeBoard.audit}, auditPass=${intakeBoard.audit_pass}, publicGo=${intakeBoard.public_go_allowed}, autofill=${intakeBoard.manual_score_autofill_allowed}, writes=${intakeBoard.writes_filled_evidence}, checklist=${intakeBoard.field_checklist_pending}/${intakeBoard.field_checklist_total}, pending=${(intakeBoard.pending_scorecard_items ?? []).join(",")}`,
  ),
  check(
    "GOKIT-018",
    "Kit must expose the TTS human listening export audit without treating it as Public GO or automatic 950-14 proof.",
    ttsHumanListeningExport.artifact === "docs/ops/PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.json" &&
      ttsHumanListeningExport.markdown === "docs/ops/PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.md" &&
      ttsHumanListeningExport.export_artifact === "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.json" &&
      ttsHumanListeningExport.pass === true &&
      allowedTtsHumanListeningStatuses.includes(ttsHumanListeningExport.status) &&
      typeof ttsHumanListeningExport.export_present === "boolean" &&
      typeof ttsHumanListeningExport.export_ready_for_apply === "boolean" &&
      ttsHumanListeningExport.public_go_allowed === false &&
      ttsHumanListeningExport.manual_score_autofill_allowed === false &&
      ttsHumanListeningExport.scorecard_950_14_status === "pending_manual" &&
      Number(ttsHumanListeningExport.required_rows ?? 0) === 20 &&
      commands.includes("npm run qa:part1:tts-human-listening-export") &&
      commands.includes("npm run qa:part1:tts-human-listening-export-negative") &&
      evidenceRules.some((rule) => /TTS human listening export audit/iu.test(rule) && /Public GO/iu.test(rule)) &&
      sourceArtifacts.some((item) => item.file === "docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH_AUDIT.json" && item.exists === true) &&
      sourceArtifacts.some((item) => item.file === "docs/ops/PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.json" && item.exists === true) &&
      html.includes("PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.md"),
    `artifact=${ttsHumanListeningExport.artifact}, status=${ttsHumanListeningExport.status}, pass=${ttsHumanListeningExport.pass}, present=${ttsHumanListeningExport.export_present}, ready=${ttsHumanListeningExport.export_ready_for_apply}, publicGo=${ttsHumanListeningExport.public_go_allowed}, autofill=${ttsHumanListeningExport.manual_score_autofill_allowed}, scorecard95014=${ttsHumanListeningExport.scorecard_950_14_status}`,
  ),
  check(
    "GOKIT-018A",
    "Kit must expose the TTS export template as a blank operator-entry skeleton, not as completed proof.",
    ttsExportTemplate.artifact === "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.template.json" &&
      ttsExportTemplate.markdown === "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE.md" &&
      ttsExportTemplate.audit === "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE_AUDIT.json" &&
      ttsExportTemplate.audit_markdown === "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE_AUDIT.md" &&
      ttsExportTemplate.audit_pass === true &&
      ttsExportTemplate.status === "template_ready_for_operator_entry" &&
      ttsExportTemplate.target_export_path === "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.json" &&
      ttsExportTemplate.template_only === true &&
      ttsExportTemplate.use_as_proof === false &&
      Number(ttsExportTemplate.rows ?? 0) === 20 &&
      Number(ttsExportTemplate.pending_rows ?? 0) === 20 &&
      Number(ttsExportTemplate.scored_rows ?? -1) === 0 &&
      Number(ttsExportTemplate.decided_rows ?? -1) === 0 &&
      ttsExportTemplate.ready_for_manual_import === false &&
      ttsExportTemplate.public_go_allowed === false &&
      ttsExportTemplate.manual_score_autofill_allowed === false &&
      ttsExportTemplate.scorecard_950_14_status === "pending_manual" &&
      commands.includes("npm run ops:part1:tts-export-template") &&
      commands.includes("npm run qa:part1:tts-export-template") &&
      commands.includes("npm run qa:part1:tts-export-template-negative") &&
      evidenceRules.some((rule) => /TTS comparison export template/iu.test(rule) && /blank/iu.test(rule) && /Public GO/iu.test(rule)) &&
      sourceArtifacts.some((item) => item.file === "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.template.json" && item.exists === true) &&
      sourceArtifacts.some((item) => item.file === "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE_AUDIT.json" && item.exists === true) &&
      html.includes("PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE.md"),
    `artifact=${ttsExportTemplate.artifact}, status=${ttsExportTemplate.status}, pass=${ttsExportTemplate.audit_pass}, rows=${ttsExportTemplate.rows}, pending=${ttsExportTemplate.pending_rows}, scored=${ttsExportTemplate.scored_rows}, decided=${ttsExportTemplate.decided_rows}, ready=${ttsExportTemplate.ready_for_manual_import}, publicGo=${ttsExportTemplate.public_go_allowed}, autofill=${ttsExportTemplate.manual_score_autofill_allowed}, scorecard95014=${ttsExportTemplate.scorecard_950_14_status}`,
  ),
  check(
    "GOKIT-018B",
    "Kit must expose the TTS listening console as a blank browser-only export assistant, not as proof.",
    ttsListeningConsole.artifact === "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.json" &&
      ttsListeningConsole.html === "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html" &&
      ttsListeningConsole.markdown === "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.md" &&
      ttsListeningConsole.audit === "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE_AUDIT.json" &&
      ttsListeningConsole.audit_markdown === "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE_AUDIT.md" &&
      ttsListeningConsole.audit_pass === true &&
      ttsListeningConsole.status === "console_ready_for_operator_listening" &&
      ttsListeningConsole.target_export_path === "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.json" &&
      ttsListeningConsole.template_only === true &&
      ttsListeningConsole.use_as_proof === false &&
      Number(ttsListeningConsole.rows ?? 0) === 20 &&
      Number(ttsListeningConsole.pending_default_rows ?? 0) === 20 &&
      Number(ttsListeningConsole.scored_default_rows ?? -1) === 0 &&
      Number(ttsListeningConsole.html_audio_controls ?? 0) >= 40 &&
      ttsListeningConsole.ready_for_manual_import === false &&
      ttsListeningConsole.public_go_allowed === false &&
      ttsListeningConsole.manual_score_autofill_allowed === false &&
      ttsListeningConsole.scorecard_950_14_status === "pending_manual" &&
      commands.includes("npm run ops:part1:tts-listening-console") &&
      commands.includes("npm run qa:part1:tts-listening-console") &&
      commands.includes("npm run qa:part1:tts-listening-console-negative") &&
      evidenceRules.some((rule) => /TTS listening console/iu.test(rule) && /browser-only/iu.test(rule) && /Public GO/iu.test(rule)) &&
      sourceArtifacts.some((item) => item.file === "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.json" && item.exists === true) &&
      sourceArtifacts.some((item) => item.file === "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE_AUDIT.json" && item.exists === true) &&
      html.includes("PART1_TTS_20LINE_LISTENING_CONSOLE.html"),
    `artifact=${ttsListeningConsole.artifact}, status=${ttsListeningConsole.status}, pass=${ttsListeningConsole.audit_pass}, rows=${ttsListeningConsole.rows}, pending=${ttsListeningConsole.pending_default_rows}, scored=${ttsListeningConsole.scored_default_rows}, audio=${ttsListeningConsole.html_audio_controls}, ready=${ttsListeningConsole.ready_for_manual_import}, publicGo=${ttsListeningConsole.public_go_allowed}, autofill=${ttsListeningConsole.manual_score_autofill_allowed}, scorecard95014=${ttsListeningConsole.scorecard_950_14_status}`,
  ),
];

const failed = checks.filter((item) => item.status !== "pass");
const expectedSelfTestRejected =
  (selfTestAutofill && checks.find((item) => item.id === "GOKIT-010")?.status === "pass") ||
  (selfTestStaleLaunchSurface && failed.some((item) => item.id === "GOKIT-012"));
const isSelfTest = selfTestAutofill || selfTestStaleLaunchSurface;
const pass = isSelfTest ? expectedSelfTestRejected : failed.length === 0;
const report = {
  schema: "donggrol.part1.manual_go_kit_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  public_go_allowed: false,
  self_test_autofill: selfTestAutofill,
  self_test_stale_launch_surface: selfTestStaleLaunchSurface,
  expected_self_test_rejected: isSelfTest ? expectedSelfTestRejected : null,
  failed: failed.map((item) => item.id),
  checks,
  json: "docs/ops/PART1_MANUAL_GO_KIT_AUDIT.json",
  markdown: "docs/ops/PART1_MANUAL_GO_KIT_AUDIT.md",
};

await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, renderMarkdown(report), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      checks: report.checks.length,
      failed: report.failed,
      public_go_allowed: report.public_go_allowed,
      self_test_autofill: report.self_test_autofill,
      self_test_stale_launch_surface: report.self_test_stale_launch_surface,
      expected_self_test_rejected: report.expected_self_test_rejected,
      json: report.json,
      markdown: report.markdown,
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
