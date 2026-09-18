import { mkdir, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_FINAL_EVIDENCE_CLOSURE_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_FINAL_EVIDENCE_CLOSURE_AUDIT.md");

const steps = [
  ["scorecard-950", "node", ["scripts/audit-part1-950-scorecard.mjs"]],
  ["closeout-board-950", "node", ["scripts/write-part1-950-closeout-board.mjs"]],
  ["closeout-board-950-audit", "node", ["scripts/audit-part1-950-closeout-board.mjs"]],
  ["tts-comparison-packet", "node", ["scripts/write-part1-tts-comparison-packet.mjs"]],
  ["tts-comparison-packet-audit", "node", ["scripts/audit-part1-tts-comparison-packet.mjs"]],
  ["manual-evidence-packet", "node", ["scripts/write-part1-manual-evidence-packet.mjs"]],
  ["manual-evidence-packet-audit", "node", ["scripts/audit-part1-manual-evidence-packet.mjs"]],
  ["manual-session-challenge", "node", ["scripts/write-part1-manual-session-challenge.mjs"]],
  ["manual-session-challenge-audit", "node", ["scripts/audit-part1-manual-session-challenge.mjs"]],
  ["manual-capture-overlay-data", "node", ["scripts/write-part1-manual-capture-overlay-data.mjs"]],
  ["manual-capture-overlay-audit", "node", ["scripts/audit-part1-manual-capture-overlay.mjs"]],
  ["mobile-toss-capture-console", "node", ["scripts/write-part1-mobile-toss-capture-console.mjs"]],
  ["mobile-toss-capture-console-audit", "node", ["scripts/audit-part1-mobile-toss-capture-console.mjs"]],
  ["mobile-toss-capture-export-audit", "node", ["scripts/audit-part1-mobile-toss-capture-export.mjs"]],
  ["mobile-toss-capture-apply-audit", "node", ["scripts/apply-part1-mobile-toss-capture-export.mjs"]],
  ["manual-filled-template-950", "node", ["scripts/write-part1-manual-filled-template.mjs"]],
  ["manual-filled-template-950-audit", "node", ["scripts/audit-part1-manual-filled-template.mjs"]],
  ["manual-evidence-workbench", "node", ["scripts/write-part1-manual-evidence-workbench.mjs"]],
  ["manual-evidence-workbench-audit", "node", ["scripts/audit-part1-manual-evidence-workbench.mjs"]],
  ["tts-export-template", "node", ["scripts/write-part1-tts-comparison-export-template.mjs"]],
  ["tts-export-template-audit", "node", ["scripts/audit-part1-tts-comparison-export-template.mjs"]],
  ["tts-listening-console", "node", ["scripts/write-part1-tts-listening-console.mjs"]],
  ["tts-listening-console-audit", "node", ["scripts/audit-part1-tts-listening-console.mjs"]],
  ["tts-human-listening-export", "node", ["scripts/audit-part1-tts-human-listening-export.mjs"]],
  ["manual-evidence-assets", "node", ["scripts/hash-part1-manual-evidence-assets.mjs"]],
  ["manual-evidence-assets-audit", "node", ["scripts/audit-part1-manual-evidence-assets.mjs"]],
  ["manual-evidence-asset-proof-templates", "node", ["scripts/write-part1-manual-evidence-asset-proof-templates.mjs"]],
  ["manual-evidence-asset-proof-templates-audit", "node", ["scripts/audit-part1-manual-evidence-asset-proof-templates.mjs"]],
  ["manual-evidence-asset-proof-binder", "node", ["scripts/bind-part1-manual-evidence-asset-proof.mjs"]],
  ["manual-evidence-asset-proof-binder-audit", "node", ["scripts/audit-part1-manual-evidence-asset-proof-binder.mjs"]],
  ["manual-proof-readiness", "node", ["scripts/audit-part1-manual-proof-readiness.mjs"]],
  ["manual-evidence-doctor", "node", ["scripts/audit-part1-manual-evidence-doctor.mjs"]],
  ["manual-evidence-intake-status", "node", ["scripts/write-part1-manual-evidence-intake-status.mjs"]],
  ["manual-evidence-intake-status-audit", "node", ["scripts/audit-part1-manual-evidence-intake-status.mjs"]],
  ["manual-evidence-intake-board", "node", ["scripts/write-part1-manual-evidence-intake-board.mjs"]],
  ["manual-evidence-intake-board-audit", "node", ["scripts/audit-part1-manual-evidence-intake-board.mjs"]],
  ["mobile-lifecycle", "node", ["scripts/audit-part1-mobile-lifecycle.mjs"]],
  ["toss-inapp-feasibility", "node", ["scripts/audit-part1-toss-inapp-feasibility.mjs"]],
  ["manual-session-packet-950", "node", ["scripts/write-part1-950-manual-session-packet.mjs"]],
  ["manual-session-packet-950-audit", "node", ["scripts/audit-part1-950-manual-session-packet.mjs"]],
  ["manual-execution-preflight-950", "node", ["scripts/audit-part1-950-manual-execution-preflight.mjs"]],
  ["manual-session-runbook-950", "node", ["scripts/write-part1-manual-session-runbook.mjs"]],
  ["manual-session-runbook-950-audit", "node", ["scripts/audit-part1-manual-session-runbook.mjs"]],
  ["manual-go-kit-950", "node", ["scripts/write-part1-manual-go-kit.mjs"]],
  ["manual-go-kit-950-audit", "node", ["scripts/audit-part1-manual-go-kit.mjs"]],
  ["korean-ops-after-importer-contract", "node", ["scripts/audit-part1-korean-ops-text.mjs"]],
  ["release-manifest", "node", ["scripts/write-part1-release-candidate-manifest.mjs"]],
  ["release-freshness", "node", ["scripts/verify-part1-release-candidate-freshness.mjs"]],
  ["completion-evidence", "node", ["scripts/audit-part1-98-completion-evidence.mjs"]],
  ["goal", "node", ["scripts/verify-part1-goal-completion-v2.mjs"]],
  ["goal-blockers", "node", ["scripts/audit-part1-goal-blockers.mjs"]],
  ["objective", "node", ["scripts/audit-part1-objective-requirements.mjs"]],
  ["objective-korean-readback", "node", ["scripts/audit-part1-objective-korean-readback.mjs"]],
  ["evidence-order", "node", ["scripts/audit-part1-evidence-order.mjs"]],
];

function parseLastJson(text) {
  const trimmed = String(text ?? "").trim();
  if (!trimmed) return null;
  const start = trimmed.lastIndexOf("\n{");
  const jsonText = start >= 0 ? trimmed.slice(start + 1) : trimmed;
  try {
    return JSON.parse(jsonText);
  } catch {
    return null;
  }
}

function tail(text, max = 1200) {
  const value = String(text ?? "").trim();
  return value.length > max ? value.slice(-max) : value;
}

function timestampMs(value) {
  const time = Date.parse(String(value ?? ""));
  return Number.isFinite(time) ? time : 0;
}

function runStep([id, kind, args]) {
  const bin = kind === "node" ? process.execPath : kind;
  const result = spawnSync(bin, args, { cwd: root, encoding: "utf8", shell: false });
  const exitCode = typeof result.status === "number" ? result.status : 1;
  return {
    id,
    command: `${kind === "node" ? "node" : bin} ${args.join(" ")}`,
    status: exitCode === 0 ? "pass" : "fail",
    exit_code: exitCode,
    parsed: parseLastJson(result.stdout),
    stdout_tail: exitCode === 0 ? "" : tail(result.stdout),
    stderr_tail: exitCode === 0 ? "" : tail(result.stderr),
  };
}

function renderMarkdown(report) {
  return [
    "# Part 1 Final Evidence Closure Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- completion_proven: ${report.completion_proven}`,
    `- scorecard_conservative_total: ${report.scorecard_conservative_total}`,
    `- scorecard_all_items_48_plus_proven: ${report.scorecard_all_items_48_plus_proven}`,
    `- scorecard_items_floor_proven: ${report.scorecard_items_floor_proven}/${report.scorecard_item_count}`,
    `- closeout_board_pass: ${report.closeout_board_pass}`,
    `- closeout_ready_to_execute_manual_session: ${report.closeout_ready_to_execute_manual_session}`,
    `- tts_comparison_packet_pass: ${report.tts_comparison_packet_pass}`,
    `- tts_comparison_packet_audit_pass: ${report.tts_comparison_packet_audit_pass}`,
    `- manual_evidence_packet_pass: ${report.manual_evidence_packet_pass}`,
    `- manual_session_challenge_pass: ${report.manual_session_challenge_pass}`,
    `- manual_session_challenge_phrase: ${report.manual_session_challenge_phrase}`,
    `- manual_capture_overlay_pass: ${report.manual_capture_overlay_pass}`,
    `- manual_capture_overlay_challenge_phrase: ${report.manual_capture_overlay_challenge_phrase}`,
    `- manual_capture_overlay_enabled_by_default: ${report.manual_capture_overlay_enabled_by_default}`,
    `- mobile_toss_capture_console_pass: ${report.mobile_toss_capture_console_pass}`,
    `- mobile_toss_capture_console_audit_pass: ${report.mobile_toss_capture_console_audit_pass}`,
    `- mobile_toss_capture_console_status: ${report.mobile_toss_capture_console_status}`,
    `- mobile_toss_capture_console_primary_capture_url: ${report.mobile_toss_capture_console_primary_capture_url}`,
    `- mobile_toss_capture_console_ready_for_manual_import: ${report.mobile_toss_capture_console_ready_for_manual_import}`,
    `- mobile_toss_capture_console_physical_toss_proven: ${report.mobile_toss_capture_console_physical_toss_proven}`,
    `- mobile_toss_capture_export_audit_pass: ${report.mobile_toss_capture_export_audit_pass}`,
    `- mobile_toss_capture_export_status: ${report.mobile_toss_capture_export_status}`,
    `- mobile_toss_capture_export_present: ${report.mobile_toss_capture_export_present}`,
    `- mobile_toss_capture_export_ready_for_filled_evidence: ${report.mobile_toss_capture_export_ready_for_filled_evidence}`,
    `- mobile_toss_capture_export_physical_toss_proven: ${report.mobile_toss_capture_export_physical_toss_proven}`,
    `- mobile_toss_capture_apply_audit_pass: ${report.mobile_toss_capture_apply_audit_pass}`,
    `- mobile_toss_capture_apply_status: ${report.mobile_toss_capture_apply_status}`,
    `- mobile_toss_capture_apply_tts_ready: ${report.mobile_toss_capture_apply_tts_ready}`,
    `- mobile_toss_capture_apply_writes_filled_evidence: ${report.mobile_toss_capture_apply_writes_filled_evidence}`,
    `- manual_filled_template_pass: ${report.manual_filled_template_pass}`,
    `- manual_filled_template_current: ${report.manual_filled_template_current}`,
    `- manual_evidence_workbench_pass: ${report.manual_evidence_workbench_pass}`,
    `- manual_evidence_workbench_audit_pass: ${report.manual_evidence_workbench_audit_pass}`,
    `- tts_export_template_pass: ${report.tts_export_template_pass}`,
    `- tts_export_template_audit_pass: ${report.tts_export_template_audit_pass}`,
    `- tts_export_template_status: ${report.tts_export_template_status}`,
    `- tts_export_template_ready_for_manual_import: ${report.tts_export_template_ready_for_manual_import}`,
    `- tts_listening_console_pass: ${report.tts_listening_console_pass}`,
    `- tts_listening_console_audit_pass: ${report.tts_listening_console_audit_pass}`,
    `- tts_listening_console_status: ${report.tts_listening_console_status}`,
    `- tts_listening_console_rows: ${report.tts_listening_console_rows}`,
    `- tts_human_listening_export_pass: ${report.tts_human_listening_export_pass}`,
    `- tts_human_listening_export_status: ${report.tts_human_listening_export_status}`,
    `- tts_human_listening_export_ready_for_apply: ${report.tts_human_listening_export_ready_for_apply}`,
    `- manual_evidence_assets_pass: ${report.manual_evidence_assets_pass}`,
    `- manual_evidence_assets_files: ${report.manual_evidence_assets_files}`,
    `- manual_evidence_assets_audit_pass: ${report.manual_evidence_assets_audit_pass}`,
    `- manual_evidence_asset_proof_templates_pass: ${report.manual_evidence_asset_proof_templates_pass}`,
    `- manual_evidence_asset_proof_templates_status: ${report.manual_evidence_asset_proof_templates_status}`,
    `- manual_evidence_asset_proof_templates: ${report.manual_evidence_asset_proof_templates_count}/${report.manual_evidence_asset_proof_templates_asset_count}`,
    `- manual_evidence_asset_proof_templates_audit_pass: ${report.manual_evidence_asset_proof_templates_audit_pass}`,
    `- manual_evidence_asset_proof_binder_pass: ${report.manual_evidence_asset_proof_binder_pass}`,
    `- manual_evidence_asset_proof_binder_status: ${report.manual_evidence_asset_proof_binder_status}`,
    `- manual_evidence_asset_proof_binder_audit_pass: ${report.manual_evidence_asset_proof_binder_audit_pass}`,
    `- manual_evidence_asset_proof_binder_writes_sidecars: ${report.manual_evidence_asset_proof_binder_writes_sidecars}`,
    `- manual_proof_readiness_pass: ${report.manual_proof_readiness_pass}`,
    `- ready_for_filled_evidence: ${report.ready_for_filled_evidence}`,
    `- manual_evidence_doctor_pass: ${report.manual_evidence_doctor_pass}`,
    `- manual_evidence_doctor_status: ${report.manual_evidence_doctor_status}`,
    `- manual_evidence_import_ready: ${report.manual_evidence_import_ready}`,
    `- manual_evidence_real_ready: ${report.manual_evidence_real_ready}`,
    `- manual_evidence_doctor_missing: ${report.manual_evidence_doctor_missing}`,
    `- manual_evidence_doctor_errors: ${report.manual_evidence_doctor_errors}`,
    `- manual_evidence_field_checklist: ${report.manual_evidence_field_checklist_pending}/${report.manual_evidence_field_checklist_total} pending`,
    `- manual_evidence_substance_guard: ${report.manual_evidence_substance_guard_pass} (${report.manual_evidence_substance_guard_blockers} blockers)`,
    `- manual_evidence_intake_status_pass: ${report.manual_evidence_intake_status_pass}`,
    `- manual_evidence_intake_status_audit_pass: ${report.manual_evidence_intake_status_audit_pass}`,
    `- manual_evidence_intake_status: ${report.manual_evidence_intake_status}`,
    `- manual_evidence_intake_filled_exists: ${report.manual_evidence_intake_filled_exists}`,
    `- manual_evidence_intake_import_allowed_now: ${report.manual_evidence_intake_import_allowed_now}`,
    `- manual_evidence_intake_board_pass: ${report.manual_evidence_intake_board_pass}`,
    `- manual_evidence_intake_board_audit_pass: ${report.manual_evidence_intake_board_audit_pass}`,
    `- manual_evidence_intake_board_status: ${report.manual_evidence_intake_board_status}`,
    `- manual_evidence_intake_board_ready_for_operator_input: ${report.manual_evidence_intake_board_ready_for_operator_input}`,
    `- manual_evidence_intake_board_waiting_for_assets: ${report.manual_evidence_intake_board_waiting_for_assets}`,
    `- manual_evidence_intake_board_writes_filled_evidence: ${report.manual_evidence_intake_board_writes_filled_evidence}`,
    `- mobile_lifecycle_pass: ${report.mobile_lifecycle_pass}`,
    `- mobile_lifecycle_checks: ${report.mobile_lifecycle_checks}`,
    `- mobile_lifecycle_failed: ${report.mobile_lifecycle_failed}`,
    `- mobile_lifecycle_audio_pass: ${report.mobile_lifecycle_audio_pass}`,
    `- toss_inapp_feasibility_pass: ${report.toss_inapp_feasibility_pass}`,
    `- toss_inapp_candidate: ${report.toss_inapp_candidate}`,
    `- toss_physical_proven: ${report.toss_physical_proven}`,
    `- toss_scorecard_950_17_status: ${report.toss_scorecard_950_17_status}`,
    `- manual_session_packet_pass: ${report.manual_session_packet_pass}`,
    `- manual_session_ready_to_execute: ${report.manual_session_ready_to_execute}`,
    `- manual_execution_preflight_pass: ${report.manual_execution_preflight_pass}`,
    `- manual_execution_ready: ${report.manual_execution_ready}`,
    `- manual_session_runbook_pass: ${report.manual_session_runbook_pass}`,
    `- manual_session_runbook_audit_pass: ${report.manual_session_runbook_audit_pass}`,
    `- manual_session_runbook_steps: ${report.manual_session_runbook_steps}`,
    `- manual_session_runbook_field_checklist: ${report.manual_session_runbook_field_checklist_pending}/${report.manual_session_runbook_field_checklist_total} pending`,
    `- manual_go_kit_pass: ${report.manual_go_kit_pass}`,
    `- manual_go_kit_current_after_session: ${report.manual_go_kit_current_after_session}`,
    `- manual_go_kit_current_after_preflight: ${report.manual_go_kit_current_after_preflight}`,
    `- pending_blockers: ${report.pending_blockers}`,
    "",
    "| step | status | command |",
    "| --- | --- | --- |",
    ...report.steps.map((step) => `| ${step.id} | ${step.status} | \`${step.command}\` |`),
    "",
    "## Reading",
    "",
    report.pass
      ? "- Final evidence closure is ordered and current. Public GO remains closed until real human TTS and physical mobile/audio evidence are imported."
      : "- Final evidence closure failed. Regenerate the failing step before making any GO judgement.",
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });

const results = [];
for (const step of steps) {
  const result = runStep(step);
  results.push(result);
  if (result.status !== "pass") break;
}

const byId = Object.fromEntries(results.map((step) => [step.id, step]));
const scorecard950 = byId["scorecard-950"]?.parsed ?? {};
const closeoutBoard950 = byId["closeout-board-950"]?.parsed ?? {};
const closeoutBoard950Audit = byId["closeout-board-950-audit"]?.parsed ?? {};
const ttsComparisonPacket = byId["tts-comparison-packet"]?.parsed ?? {};
const ttsComparisonPacketAudit = byId["tts-comparison-packet-audit"]?.parsed ?? {};
const manualEvidencePacket = byId["manual-evidence-packet"]?.parsed ?? {};
const manualEvidencePacketAudit = byId["manual-evidence-packet-audit"]?.parsed ?? {};
const manualSessionChallenge = byId["manual-session-challenge"]?.parsed ?? {};
const manualSessionChallengeAudit = byId["manual-session-challenge-audit"]?.parsed ?? {};
const manualCaptureOverlayData = byId["manual-capture-overlay-data"]?.parsed ?? {};
const manualCaptureOverlayAudit = byId["manual-capture-overlay-audit"]?.parsed ?? {};
const mobileTossCaptureConsole = byId["mobile-toss-capture-console"]?.parsed ?? {};
const mobileTossCaptureConsoleAudit = byId["mobile-toss-capture-console-audit"]?.parsed ?? {};
const mobileTossCaptureExportAudit = byId["mobile-toss-capture-export-audit"]?.parsed ?? {};
const mobileTossCaptureApplyAudit = byId["mobile-toss-capture-apply-audit"]?.parsed ?? {};
const manualFilledTemplate = byId["manual-filled-template-950"]?.parsed ?? {};
const manualFilledTemplateAudit = byId["manual-filled-template-950-audit"]?.parsed ?? {};
const manualEvidenceWorkbench = byId["manual-evidence-workbench"]?.parsed ?? {};
const manualEvidenceWorkbenchAudit = byId["manual-evidence-workbench-audit"]?.parsed ?? {};
const ttsExportTemplate = byId["tts-export-template"]?.parsed ?? {};
const ttsExportTemplateAudit = byId["tts-export-template-audit"]?.parsed ?? {};
const ttsListeningConsole = byId["tts-listening-console"]?.parsed ?? {};
const ttsListeningConsoleAudit = byId["tts-listening-console-audit"]?.parsed ?? {};
const ttsHumanListeningExport = byId["tts-human-listening-export"]?.parsed ?? {};
const manualEvidenceAssets = byId["manual-evidence-assets"]?.parsed ?? {};
const manualEvidenceAssetsAudit = byId["manual-evidence-assets-audit"]?.parsed ?? {};
const manualEvidenceAssetProofTemplates = byId["manual-evidence-asset-proof-templates"]?.parsed ?? {};
const manualEvidenceAssetProofTemplatesAudit =
  byId["manual-evidence-asset-proof-templates-audit"]?.parsed ?? {};
const manualEvidenceAssetProofBinder = byId["manual-evidence-asset-proof-binder"]?.parsed ?? {};
const manualEvidenceAssetProofBinderAudit = byId["manual-evidence-asset-proof-binder-audit"]?.parsed ?? {};
const manualProofReadiness = byId["manual-proof-readiness"]?.parsed ?? {};
const manualEvidenceDoctor = byId["manual-evidence-doctor"]?.parsed ?? {};
const manualEvidenceIntakeStatus = byId["manual-evidence-intake-status"]?.parsed ?? {};
const manualEvidenceIntakeStatusAudit = byId["manual-evidence-intake-status-audit"]?.parsed ?? {};
const manualEvidenceIntakeBoard = byId["manual-evidence-intake-board"]?.parsed ?? {};
const manualEvidenceIntakeBoardAudit = byId["manual-evidence-intake-board-audit"]?.parsed ?? {};
const mobileLifecycle = byId["mobile-lifecycle"]?.parsed ?? {};
const tossInappFeasibility = byId["toss-inapp-feasibility"]?.parsed ?? {};
const manualSessionPacket950 = byId["manual-session-packet-950"]?.parsed ?? {};
const manualSessionPacket950Audit = byId["manual-session-packet-950-audit"]?.parsed ?? {};
const manualExecutionPreflight950 = byId["manual-execution-preflight-950"]?.parsed ?? {};
const manualSessionRunbook950 = byId["manual-session-runbook-950"]?.parsed ?? {};
const manualSessionRunbook950Audit = byId["manual-session-runbook-950-audit"]?.parsed ?? {};
const manualGoKit950 = byId["manual-go-kit-950"]?.parsed ?? {};
const manualGoKit950Audit = byId["manual-go-kit-950-audit"]?.parsed ?? {};
const releaseFreshness = byId["release-freshness"]?.parsed ?? {};
const completionEvidence = byId["completion-evidence"]?.parsed ?? {};
const goal = byId.goal?.parsed ?? {};
const blockers = byId["goal-blockers"]?.parsed ?? {};
const objective = byId.objective?.parsed ?? {};
const order = byId["evidence-order"]?.parsed ?? {};
const allowedMobileTossCaptureExportStatuses = [
  "waiting_for_operator_export",
  "export_valid_ready_for_filled_evidence",
];
const allowedMobileTossCaptureApplyStatuses = [
  "waiting_for_operator_export",
  "waiting_for_tts_filled_evidence",
  "filled_evidence_ready_for_import",
];
const pass =
  results.length === steps.length &&
  results.every((step) => step.status === "pass") &&
  scorecard950.scorecard_tracking_pass === true &&
  closeoutBoard950.pass === true &&
  closeoutBoard950Audit.pass === true &&
  ttsComparisonPacket.schema === "donggrol.part1.tts_20line_comparison_packet.v1" &&
  ttsComparisonPacketAudit.pass === true &&
  manualEvidencePacket.schema === "donggrol.part1.manual_evidence_packet.v1" &&
  manualEvidencePacketAudit.pass === true &&
  manualSessionChallenge.schema === "donggrol.part1.manual_session_challenge.v1" &&
  manualSessionChallengeAudit.pass === true &&
  manualCaptureOverlayData.schema === "donggrol.part1.manual_capture_overlay_data.v1" &&
  manualCaptureOverlayData.enabled_by_default === false &&
  manualCaptureOverlayData.public_go_allowed === false &&
  manualCaptureOverlayData.manual_score_autofill_allowed === false &&
  manualCaptureOverlayData.challenge_phrase === manualSessionChallenge.challenge_phrase &&
  manualCaptureOverlayAudit.pass === true &&
  manualCaptureOverlayAudit.public_go_allowed === false &&
  manualCaptureOverlayAudit.manual_score_autofill_allowed === false &&
  mobileTossCaptureConsole.schema === "donggrol.part1.mobile_toss_capture_console.v1" &&
  mobileTossCaptureConsole.challenge_phrase === manualSessionChallenge.challenge_phrase &&
  String(mobileTossCaptureConsole.primary_capture_url ?? "").includes("manualCapture=1") &&
  mobileTossCaptureConsole.template_only === true &&
  mobileTossCaptureConsole.ready_for_manual_import === false &&
  mobileTossCaptureConsole.physical_toss_proven === false &&
  mobileTossCaptureConsole.public_go_allowed === false &&
  mobileTossCaptureConsole.manual_score_autofill_allowed === false &&
  mobileTossCaptureConsole.writes_filled_evidence === false &&
  mobileTossCaptureConsole.writes_asset_sidecar === false &&
  mobileTossCaptureConsoleAudit.pass === true &&
  mobileTossCaptureConsoleAudit.public_go_allowed === false &&
  mobileTossCaptureConsoleAudit.manual_score_autofill_allowed === false &&
  mobileTossCaptureConsoleAudit.ready_for_manual_import === false &&
  mobileTossCaptureConsoleAudit.physical_toss_proven === false &&
  mobileTossCaptureExportAudit.schema === "donggrol.part1.mobile_toss_capture_export_audit.v1" &&
  mobileTossCaptureExportAudit.pass === true &&
  allowedMobileTossCaptureExportStatuses.includes(mobileTossCaptureExportAudit.status) &&
  mobileTossCaptureExportAudit.public_go_allowed === false &&
  mobileTossCaptureExportAudit.manual_score_autofill_allowed === false &&
  mobileTossCaptureExportAudit.physical_toss_proven === false &&
  mobileTossCaptureApplyAudit.schema === "donggrol.part1.mobile_toss_capture_apply_audit.v1" &&
  mobileTossCaptureApplyAudit.pass === true &&
  allowedMobileTossCaptureApplyStatuses.includes(mobileTossCaptureApplyAudit.status) &&
  mobileTossCaptureApplyAudit.public_go_allowed === false &&
  mobileTossCaptureApplyAudit.manual_score_autofill_allowed === false &&
  mobileTossCaptureApplyAudit.physical_toss_proven === false &&
  (mobileTossCaptureApplyAudit.status === "filled_evidence_ready_for_import"
    ? mobileTossCaptureApplyAudit.writes_filled_evidence === true
    : mobileTossCaptureApplyAudit.writes_filled_evidence === false) &&
  manualFilledTemplate.template_only === true &&
  manualFilledTemplate.public_test_ready === false &&
  manualFilledTemplateAudit.pass === true &&
  manualFilledTemplate.generated_at === manualEvidencePacket.generated_at &&
  manualEvidenceWorkbench.schema === "donggrol.part1.manual_evidence_workbench.v1" &&
  manualEvidenceWorkbench.public_go_allowed === false &&
  manualEvidenceWorkbenchAudit.pass === true &&
  ttsExportTemplate.schema === "donggrol.part1.tts_20line_comparison_export_template.v1" &&
  ttsExportTemplate.template_only === true &&
  ttsExportTemplate.ready_for_manual_import === false &&
  ttsExportTemplate.public_go_allowed === false &&
  ttsExportTemplate.manual_score_autofill_allowed === false &&
  ttsExportTemplateAudit.pass === true &&
  ttsExportTemplateAudit.public_go_allowed === false &&
  ttsExportTemplateAudit.manual_score_autofill_allowed === false &&
  ttsExportTemplateAudit.ready_for_manual_import === false &&
  ttsListeningConsole.schema === "donggrol.part1.tts_20line_listening_console.v1" &&
  ttsListeningConsole.rows === 20 &&
  ttsListeningConsole.ready_for_manual_import === false &&
  ttsListeningConsole.public_go_allowed === false &&
  ttsListeningConsole.manual_score_autofill_allowed === false &&
  ttsListeningConsoleAudit.pass === true &&
  ttsListeningConsoleAudit.public_go_allowed === false &&
  ttsListeningConsoleAudit.manual_score_autofill_allowed === false &&
  ttsListeningConsoleAudit.ready_for_manual_import === false &&
  ttsHumanListeningExport.pass === true &&
  ttsHumanListeningExport.public_go_allowed === false &&
  ttsHumanListeningExport.manual_score_autofill_allowed === false &&
  ttsHumanListeningExport.scorecard_950_14_status === "pending_manual" &&
  manualEvidenceAssets.schema === "donggrol.part1.manual_evidence_asset_manifest.v1" &&
  manualEvidenceAssets.public_go_allowed === false &&
  manualEvidenceAssetsAudit.pass === true &&
  manualEvidenceAssetsAudit.public_go_allowed === false &&
  manualEvidenceAssetProofTemplates.schema ===
    "donggrol.part1.manual_evidence_asset_proof_templates.v1" &&
  manualEvidenceAssetProofTemplates.public_go_allowed === false &&
  manualEvidenceAssetProofTemplates.manual_score_autofill_allowed === false &&
  manualEvidenceAssetProofTemplates.writes_completed_proof_sidecars === false &&
  manualEvidenceAssetProofTemplatesAudit.pass === true &&
  manualEvidenceAssetProofBinder.schema === "donggrol.part1.manual_evidence_asset_proof_binder.v1" &&
  manualEvidenceAssetProofBinder.public_go_allowed === false &&
  manualEvidenceAssetProofBinder.manual_score_autofill_allowed === false &&
  manualEvidenceAssetProofBinder.write_requested === false &&
  manualEvidenceAssetProofBinder.writes_completed_proof_sidecars === false &&
  manualEvidenceAssetProofBinderAudit.pass === true &&
  manualProofReadiness.pass === true &&
  manualProofReadiness.ready_for_filled_evidence === true &&
  manualProofReadiness.public_go_proven === false &&
  manualEvidenceDoctor.pass === true &&
  manualEvidenceDoctor.public_go_allowed === false &&
  manualEvidenceDoctor.unsafe_false_ready_detected === false &&
  manualEvidenceIntakeStatus.schema === "donggrol.part1.manual_evidence_intake_status.v1" &&
  manualEvidenceIntakeStatus.public_go_allowed === false &&
  manualEvidenceIntakeStatus.manual_score_autofill_allowed === false &&
  manualEvidenceIntakeStatusAudit.pass === true &&
  manualEvidenceIntakeBoard.schema === "donggrol.part1.manual_evidence_intake_board.v1" &&
  manualEvidenceIntakeBoard.public_go_allowed === false &&
  manualEvidenceIntakeBoard.manual_score_autofill_allowed === false &&
  manualEvidenceIntakeBoard.writes_filled_evidence === false &&
  manualEvidenceIntakeBoardAudit.pass === true &&
  mobileLifecycle.pass === true &&
  Number(mobileLifecycle.failed ?? 1) === 0 &&
  Number(mobileLifecycle.audio_fail ?? mobileLifecycle.by_area?.audio?.fail ?? 1) === 0 &&
  tossInappFeasibility.pass === true &&
  tossInappFeasibility.public_go_allowed === false &&
  tossInappFeasibility.manual_score_autofill_allowed === false &&
  tossInappFeasibility.physical_toss_proven === false &&
  tossInappFeasibility.scorecard_950_17_status === "pending_manual" &&
  manualSessionPacket950.pass === true &&
  manualSessionPacket950Audit.pass === true &&
  manualExecutionPreflight950.pass === true &&
  manualExecutionPreflight950.manual_execution_ready === true &&
  manualExecutionPreflight950.public_go_allowed === false &&
  manualExecutionPreflight950.ready_for_public_go === false &&
  manualSessionRunbook950.schema === "donggrol.part1.manual_evidence_session_runbook.v1" &&
  manualSessionRunbook950.public_go_allowed === false &&
  manualSessionRunbook950.session_steps === 10 &&
  manualSessionRunbook950Audit.pass === true &&
  manualGoKit950.schema === "donggrol.part1.manual_go_kit.v1" &&
  manualGoKit950Audit.pass === true &&
  timestampMs(manualGoKit950.generated_at) >= timestampMs(manualSessionRunbook950.generated_at) &&
  timestampMs(manualGoKit950.generated_at) >= timestampMs(manualSessionPacket950.generated_at) &&
  timestampMs(manualGoKit950.generated_at) >= timestampMs(manualExecutionPreflight950.generated_at) &&
  timestampMs(manualGoKit950.generated_at) >= timestampMs(manualEvidenceIntakeStatus.generated_at) &&
  releaseFreshness.candidate_fresh === true &&
  completionEvidence.audit_pass === true &&
  goal.automation_valid === true &&
  blockers.pass === true &&
  objective.pass === true &&
  order.pass === true;

const report = {
  schema: "donggrol.part1.final_evidence_closure_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  public_go_allowed: false,
  completion_proven: completionEvidence.completion_proven === true,
  goal_achieved: goal.goal_achieved === true,
  scorecard_tracking_pass: scorecard950.scorecard_tracking_pass === true,
  scorecard_conservative_total: Number(scorecard950.conservative_total ?? 0),
  scorecard_all_items_48_plus_proven: scorecard950.all_items_48_plus_proven === true,
  scorecard_items_floor_proven: Number(scorecard950.items_floor_proven ?? 0),
  scorecard_item_count: Number(scorecard950.item_count ?? 0),
  scorecard_manual_only_items_below_floor: Number(scorecard950.manual_only_items_below_floor ?? 0),
  closeout_board_pass: closeoutBoard950.pass === true,
  closeout_board_audit_pass: closeoutBoard950Audit.pass === true,
  closeout_ready_to_execute_manual_session: closeoutBoard950.ready_to_execute_manual_session === true,
  closeout_ready_for_public_go: closeoutBoard950.ready_for_public_go === true,
  tts_comparison_packet_pass: ttsComparisonPacket.schema === "donggrol.part1.tts_20line_comparison_packet.v1",
  tts_comparison_packet_audit_pass: ttsComparisonPacketAudit.pass === true,
  tts_comparison_packet_generated_at: ttsComparisonPacket.generated_at ?? null,
  tts_comparison_packet_runtime_fingerprint: ttsComparisonPacket.runtime_audio_set_fingerprint ?? null,
  manual_evidence_packet_pass: manualEvidencePacket.schema === "donggrol.part1.manual_evidence_packet.v1",
  manual_evidence_packet_audit_pass: manualEvidencePacketAudit.pass === true,
  manual_session_challenge_pass: manualSessionChallenge.schema === "donggrol.part1.manual_session_challenge.v1",
  manual_session_challenge_audit_pass: manualSessionChallengeAudit.pass === true,
  manual_session_challenge_phrase: manualSessionChallenge.challenge_phrase ?? null,
  manual_capture_overlay_pass:
    manualCaptureOverlayData.schema === "donggrol.part1.manual_capture_overlay_data.v1",
  manual_capture_overlay_audit_pass: manualCaptureOverlayAudit.pass === true,
  manual_capture_overlay_challenge_phrase: manualCaptureOverlayData.challenge_phrase ?? null,
  manual_capture_overlay_enabled_by_default: manualCaptureOverlayData.enabled_by_default === true,
  manual_capture_overlay_public_go_allowed: manualCaptureOverlayData.public_go_allowed === true,
  manual_capture_overlay_autofill_allowed:
    manualCaptureOverlayData.manual_score_autofill_allowed === true,
  mobile_toss_capture_console_pass:
    mobileTossCaptureConsole.schema === "donggrol.part1.mobile_toss_capture_console.v1",
  mobile_toss_capture_console_audit_pass: mobileTossCaptureConsoleAudit.pass === true,
  mobile_toss_capture_console_status: mobileTossCaptureConsoleAudit.status ?? "missing",
  mobile_toss_capture_console_challenge_phrase: mobileTossCaptureConsole.challenge_phrase ?? null,
  mobile_toss_capture_console_primary_capture_url: mobileTossCaptureConsole.primary_capture_url ?? null,
  mobile_toss_capture_console_ready_for_manual_import:
    mobileTossCaptureConsole.ready_for_manual_import === true,
  mobile_toss_capture_console_physical_toss_proven:
    mobileTossCaptureConsole.physical_toss_proven === true,
  mobile_toss_capture_console_public_go_allowed:
    mobileTossCaptureConsole.public_go_allowed === true,
  mobile_toss_capture_console_autofill_allowed:
    mobileTossCaptureConsole.manual_score_autofill_allowed === true,
  mobile_toss_capture_console_writes_filled_evidence:
    mobileTossCaptureConsole.writes_filled_evidence === true,
  mobile_toss_capture_console_writes_asset_sidecar:
    mobileTossCaptureConsole.writes_asset_sidecar === true,
  mobile_toss_capture_console_scorecard_950_17_status:
    mobileTossCaptureConsoleAudit.scorecard_950_17_status ?? "missing",
  mobile_toss_capture_export_audit_pass: mobileTossCaptureExportAudit.pass === true,
  mobile_toss_capture_export_status: mobileTossCaptureExportAudit.status ?? "missing",
  mobile_toss_capture_export_present: mobileTossCaptureExportAudit.export_present === true,
  mobile_toss_capture_export_ready_for_filled_evidence:
    mobileTossCaptureExportAudit.export_ready_for_filled_evidence === true,
  mobile_toss_capture_export_public_go_allowed:
    mobileTossCaptureExportAudit.public_go_allowed === true,
  mobile_toss_capture_export_autofill_allowed:
    mobileTossCaptureExportAudit.manual_score_autofill_allowed === true,
  mobile_toss_capture_export_physical_toss_proven:
    mobileTossCaptureExportAudit.physical_toss_proven === true,
  mobile_toss_capture_export_scorecard_950_17_status:
    mobileTossCaptureExportAudit.scorecard_950_17_status ?? "missing",
  mobile_toss_capture_export_scorecard_950_20_status:
    mobileTossCaptureExportAudit.scorecard_950_20_status ?? "missing",
  mobile_toss_capture_export_phrase_bound_file_count:
    Number(mobileTossCaptureExportAudit.phrase_bound_file_count ?? 0),
  mobile_toss_capture_apply_audit_pass: mobileTossCaptureApplyAudit.pass === true,
  mobile_toss_capture_apply_status: mobileTossCaptureApplyAudit.status ?? "missing",
  mobile_toss_capture_apply_export_present: mobileTossCaptureApplyAudit.export_present === true,
  mobile_toss_capture_apply_tts_ready: mobileTossCaptureApplyAudit.tts_filled_evidence_ready === true,
  mobile_toss_capture_apply_writes_filled_evidence:
    mobileTossCaptureApplyAudit.writes_filled_evidence === true,
  mobile_toss_capture_apply_public_go_allowed:
    mobileTossCaptureApplyAudit.public_go_allowed === true,
  mobile_toss_capture_apply_autofill_allowed:
    mobileTossCaptureApplyAudit.manual_score_autofill_allowed === true,
  mobile_toss_capture_apply_physical_toss_proven:
    mobileTossCaptureApplyAudit.physical_toss_proven === true,
  manual_filled_template_pass: manualFilledTemplateAudit.pass === true,
  manual_filled_template_current: manualFilledTemplate.generated_at === manualEvidencePacket.generated_at,
  manual_filled_template_public_go_allowed: false,
  manual_evidence_workbench_pass: manualEvidenceWorkbench.schema === "donggrol.part1.manual_evidence_workbench.v1",
  manual_evidence_workbench_audit_pass: manualEvidenceWorkbenchAudit.pass === true,
  tts_export_template_pass: ttsExportTemplate.schema === "donggrol.part1.tts_20line_comparison_export_template.v1",
  tts_export_template_rows: Number(ttsExportTemplate.rows ?? 0),
  tts_export_template_decided_rows: Number(ttsExportTemplate.decided_rows ?? 0),
  tts_export_template_template_only: ttsExportTemplate.template_only === true,
  tts_export_template_ready_for_manual_import: ttsExportTemplate.ready_for_manual_import === true,
  tts_export_template_public_go_allowed: ttsExportTemplate.public_go_allowed === true,
  tts_export_template_autofill_allowed: ttsExportTemplate.manual_score_autofill_allowed === true,
  tts_export_template_audit_pass: ttsExportTemplateAudit.pass === true,
  tts_export_template_status: ttsExportTemplateAudit.status ?? "missing",
  tts_export_template_scorecard_950_14_status: ttsExportTemplateAudit.scorecard_950_14_status ?? "missing",
  tts_listening_console_pass:
    ttsListeningConsole.schema === "donggrol.part1.tts_20line_listening_console.v1",
  tts_listening_console_rows: Number(ttsListeningConsole.rows ?? 0),
  tts_listening_console_ready_for_manual_import: ttsListeningConsole.ready_for_manual_import === true,
  tts_listening_console_public_go_allowed: ttsListeningConsole.public_go_allowed === true,
  tts_listening_console_autofill_allowed: ttsListeningConsole.manual_score_autofill_allowed === true,
  tts_listening_console_audit_pass: ttsListeningConsoleAudit.pass === true,
  tts_listening_console_status: ttsListeningConsoleAudit.status ?? "missing",
  tts_listening_console_scorecard_950_14_status:
    ttsListeningConsoleAudit.scorecard_950_14_status ?? "missing",
  tts_human_listening_export_pass: ttsHumanListeningExport.pass === true,
  tts_human_listening_export_status: ttsHumanListeningExport.status ?? "missing",
  tts_human_listening_export_present: ttsHumanListeningExport.export_present === true,
  tts_human_listening_export_ready_for_apply: ttsHumanListeningExport.export_ready_for_apply === true,
  tts_human_listening_export_public_go_allowed: ttsHumanListeningExport.public_go_allowed === true,
  tts_human_listening_export_scorecard_950_14_status:
    ttsHumanListeningExport.scorecard_950_14_status ?? "missing",
  manual_evidence_assets_pass: manualEvidenceAssets.schema === "donggrol.part1.manual_evidence_asset_manifest.v1",
  manual_evidence_assets_public_go_allowed: manualEvidenceAssets.public_go_allowed === true,
  manual_evidence_assets_files: Number(manualEvidenceAssets.files ?? 0),
  manual_evidence_assets_screenshots: Number(manualEvidenceAssets.screenshots ?? 0),
  manual_evidence_assets_videos: Number(manualEvidenceAssets.videos ?? 0),
  manual_evidence_assets_ready_for_manual_003_hash_entry:
    manualEvidenceAssets.ready_for_manual_003_hash_entry === true,
  manual_evidence_assets_audit_pass: manualEvidenceAssetsAudit.pass === true,
  manual_evidence_assets_audit_public_go_allowed: manualEvidenceAssetsAudit.public_go_allowed === true,
  manual_evidence_asset_proof_templates_pass:
    manualEvidenceAssetProofTemplates.schema ===
    "donggrol.part1.manual_evidence_asset_proof_templates.v1",
  manual_evidence_asset_proof_templates_status:
    manualEvidenceAssetProofTemplates.status ?? "unknown",
  manual_evidence_asset_proof_templates_count: Number(
    manualEvidenceAssetProofTemplates.template_count ?? 0,
  ),
  manual_evidence_asset_proof_templates_asset_count: Number(
    manualEvidenceAssetProofTemplates.asset_count ?? 0,
  ),
  manual_evidence_asset_proof_templates_public_go_allowed:
    manualEvidenceAssetProofTemplates.public_go_allowed === true,
  manual_evidence_asset_proof_templates_autofill_allowed:
    manualEvidenceAssetProofTemplates.manual_score_autofill_allowed === true,
  manual_evidence_asset_proof_templates_writes_completed_sidecars:
    manualEvidenceAssetProofTemplates.writes_completed_proof_sidecars === true,
  manual_evidence_asset_proof_templates_audit_pass:
    manualEvidenceAssetProofTemplatesAudit.pass === true,
  manual_evidence_asset_proof_binder_pass:
    manualEvidenceAssetProofBinder.schema === "donggrol.part1.manual_evidence_asset_proof_binder.v1",
  manual_evidence_asset_proof_binder_status: manualEvidenceAssetProofBinder.status ?? "unknown",
  manual_evidence_asset_proof_binder_public_go_allowed:
    manualEvidenceAssetProofBinder.public_go_allowed === true,
  manual_evidence_asset_proof_binder_autofill_allowed:
    manualEvidenceAssetProofBinder.manual_score_autofill_allowed === true,
  manual_evidence_asset_proof_binder_write_requested:
    manualEvidenceAssetProofBinder.write_requested === true,
  manual_evidence_asset_proof_binder_writes_sidecars:
    manualEvidenceAssetProofBinder.writes_completed_proof_sidecars === true,
  manual_evidence_asset_proof_binder_audit_pass:
    manualEvidenceAssetProofBinderAudit.pass === true,
  manual_proof_readiness_pass: manualProofReadiness.pass === true,
  ready_for_filled_evidence: manualProofReadiness.ready_for_filled_evidence === true,
  manual_proof_public_go_proven: manualProofReadiness.public_go_proven === true,
  manual_evidence_doctor_pass: manualEvidenceDoctor.pass === true,
  manual_evidence_doctor_status: manualEvidenceDoctor.status ?? "unknown",
  manual_evidence_import_ready: manualEvidenceDoctor.import_ready === true,
  manual_evidence_real_ready: manualEvidenceDoctor.real_evidence_ready === true,
  manual_evidence_doctor_public_go_allowed: manualEvidenceDoctor.public_go_allowed === true,
  manual_evidence_doctor_unsafe_false_ready_detected: manualEvidenceDoctor.unsafe_false_ready_detected === true,
  manual_evidence_doctor_missing: (manualEvidenceDoctor.missing ?? []).length,
  manual_evidence_doctor_errors: (manualEvidenceDoctor.errors ?? []).length,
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
  manual_evidence_intake_status_pass:
    manualEvidenceIntakeStatus.schema === "donggrol.part1.manual_evidence_intake_status.v1",
  manual_evidence_intake_status_audit_pass: manualEvidenceIntakeStatusAudit.pass === true,
  manual_evidence_intake_status: manualEvidenceIntakeStatus.status ?? "unknown",
  manual_evidence_intake_public_go_allowed: manualEvidenceIntakeStatus.public_go_allowed === true,
  manual_evidence_intake_manual_score_autofill_allowed:
    manualEvidenceIntakeStatus.manual_score_autofill_allowed === true,
  manual_evidence_intake_filled_exists: manualEvidenceIntakeStatus.filled_evidence?.exists === true,
  manual_evidence_intake_filled_parse_ok: manualEvidenceIntakeStatus.filled_evidence?.parse_ok === true,
  manual_evidence_intake_filled_template_only: manualEvidenceIntakeStatus.filled_evidence?.template_only ?? null,
  manual_evidence_intake_source_fingerprint_matches_template:
    manualEvidenceIntakeStatus.filled_evidence?.source_fingerprint_matches_template ?? null,
  manual_evidence_intake_import_allowed_now: manualEvidenceIntakeStatus.import_allowed_now === true,
  manual_evidence_intake_downloads_scanned: manualEvidenceIntakeStatus.file_policy?.downloads_scanned === true,
  manual_evidence_intake_board_pass:
    manualEvidenceIntakeBoard.schema === "donggrol.part1.manual_evidence_intake_board.v1",
  manual_evidence_intake_board_audit_pass: manualEvidenceIntakeBoardAudit.pass === true,
  manual_evidence_intake_board_status: manualEvidenceIntakeBoard.status ?? "unknown",
  manual_evidence_intake_board_public_go_allowed: manualEvidenceIntakeBoard.public_go_allowed === true,
  manual_evidence_intake_board_manual_score_autofill_allowed:
    manualEvidenceIntakeBoard.manual_score_autofill_allowed === true,
  manual_evidence_intake_board_writes_filled_evidence:
    manualEvidenceIntakeBoard.writes_filled_evidence === true,
  manual_evidence_intake_board_ready_for_operator_input: Number(
    manualEvidenceIntakeBoard.summary?.ready_for_operator_input_count ??
      manualEvidenceIntakeBoard.ready_for_operator_input_count ??
      0,
  ),
  manual_evidence_intake_board_waiting_for_assets: Number(
    manualEvidenceIntakeBoard.summary?.waiting_for_asset_count ?? manualEvidenceIntakeBoard.waiting_for_asset_count ?? 0,
  ),
  manual_evidence_intake_board_blocked_until_filled_evidence: Number(
    manualEvidenceIntakeBoard.summary?.blocked_until_filled_evidence_count ??
      manualEvidenceIntakeBoard.blocked_until_filled_evidence_count ??
      0,
  ),
  mobile_lifecycle_pass: mobileLifecycle.pass === true,
  mobile_lifecycle_checks: String(mobileLifecycle.checks ?? `${mobileLifecycle.total_checks ?? 0}`),
  mobile_lifecycle_failed: Number(mobileLifecycle.failed ?? 0),
  mobile_lifecycle_audio_pass: Number(mobileLifecycle.audio_pass ?? mobileLifecycle.by_area?.audio?.pass ?? 0),
  mobile_lifecycle_audio_fail: Number(mobileLifecycle.audio_fail ?? mobileLifecycle.by_area?.audio?.fail ?? 0),
  toss_inapp_feasibility_pass: tossInappFeasibility.pass === true,
  toss_inapp_candidate: tossInappFeasibility.toss_inapp_candidate === true,
  toss_physical_proven: tossInappFeasibility.physical_toss_proven === true,
  toss_public_go_allowed: tossInappFeasibility.public_go_allowed === true,
  toss_scorecard_950_17_status: tossInappFeasibility.scorecard_950_17_status ?? "unknown",
  manual_session_packet_pass: manualSessionPacket950.pass === true,
  manual_session_packet_audit_pass: manualSessionPacket950Audit.pass === true,
  manual_session_ready_to_execute: manualSessionPacket950.ready_to_execute_manual_session === true,
  manual_session_ready_for_public_go: manualSessionPacket950.ready_for_public_go === true,
  manual_execution_preflight_pass: manualExecutionPreflight950.pass === true,
  manual_execution_ready: manualExecutionPreflight950.manual_execution_ready === true,
  manual_execution_ready_for_public_go: manualExecutionPreflight950.ready_for_public_go === true,
  manual_execution_physical_device_required: manualExecutionPreflight950.physical_device_required === true,
  manual_session_runbook_pass: manualSessionRunbook950.schema === "donggrol.part1.manual_evidence_session_runbook.v1",
  manual_session_runbook_audit_pass: manualSessionRunbook950Audit.pass === true,
  manual_session_runbook_generated_at: manualSessionRunbook950.generated_at ?? null,
  manual_session_runbook_steps: Number(manualSessionRunbook950.session_steps ?? 0),
  manual_session_runbook_field_checklist_total: Number(manualSessionRunbook950.field_checklist_total ?? 0),
  manual_session_runbook_field_checklist_pending: Number(manualSessionRunbook950.field_checklist_pending ?? 0),
  manual_go_kit_pass: manualGoKit950.schema === "donggrol.part1.manual_go_kit.v1",
  manual_go_kit_audit_pass: manualGoKit950Audit.pass === true,
  manual_go_kit_generated_at: manualGoKit950.generated_at ?? null,
  manual_go_kit_current_after_session:
    timestampMs(manualGoKit950.generated_at) >= timestampMs(manualSessionPacket950.generated_at),
  manual_go_kit_current_after_preflight:
    timestampMs(manualGoKit950.generated_at) >= timestampMs(manualExecutionPreflight950.generated_at),
  manual_go_kit_current_after_runbook:
    timestampMs(manualGoKit950.generated_at) >= timestampMs(manualSessionRunbook950.generated_at),
  manual_go_kit_current_after_intake_status:
    timestampMs(manualGoKit950.generated_at) >= timestampMs(manualEvidenceIntakeStatus.generated_at),
  release_candidate_fresh: releaseFreshness.candidate_fresh === true,
  evidence_order_pass: order.pass === true,
  pending_blockers: Number(blockers.pending_blockers ?? blockers.pending_blocker_count ?? 0),
  steps: results,
  artifacts: {
    json: "docs/ops/PART1_FINAL_EVIDENCE_CLOSURE_AUDIT.json",
    markdown: "docs/ops/PART1_FINAL_EVIDENCE_CLOSURE_AUDIT.md",
  },
};

await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, renderMarkdown(report), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      public_go_allowed: report.public_go_allowed,
      completion_proven: report.completion_proven,
      goal_achieved: report.goal_achieved,
      scorecard_tracking_pass: report.scorecard_tracking_pass,
      scorecard_conservative_total: report.scorecard_conservative_total,
      scorecard_all_items_48_plus_proven: report.scorecard_all_items_48_plus_proven,
      scorecard_items_floor_proven: report.scorecard_items_floor_proven,
      scorecard_item_count: report.scorecard_item_count,
      scorecard_manual_only_items_below_floor: report.scorecard_manual_only_items_below_floor,
      closeout_board_pass: report.closeout_board_pass,
      closeout_board_audit_pass: report.closeout_board_audit_pass,
      closeout_ready_to_execute_manual_session: report.closeout_ready_to_execute_manual_session,
      closeout_ready_for_public_go: report.closeout_ready_for_public_go,
      tts_comparison_packet_pass: report.tts_comparison_packet_pass,
      tts_comparison_packet_audit_pass: report.tts_comparison_packet_audit_pass,
      tts_comparison_packet_generated_at: report.tts_comparison_packet_generated_at,
      manual_evidence_packet_pass: report.manual_evidence_packet_pass,
      manual_evidence_packet_audit_pass: report.manual_evidence_packet_audit_pass,
      manual_session_challenge_pass: report.manual_session_challenge_pass,
      manual_session_challenge_audit_pass: report.manual_session_challenge_audit_pass,
      manual_session_challenge_phrase: report.manual_session_challenge_phrase,
      manual_capture_overlay_pass: report.manual_capture_overlay_pass,
      manual_capture_overlay_audit_pass: report.manual_capture_overlay_audit_pass,
      manual_capture_overlay_challenge_phrase: report.manual_capture_overlay_challenge_phrase,
      manual_capture_overlay_enabled_by_default: report.manual_capture_overlay_enabled_by_default,
      mobile_toss_capture_console_pass: report.mobile_toss_capture_console_pass,
      mobile_toss_capture_console_audit_pass: report.mobile_toss_capture_console_audit_pass,
      mobile_toss_capture_console_status: report.mobile_toss_capture_console_status,
      mobile_toss_capture_console_primary_capture_url:
        report.mobile_toss_capture_console_primary_capture_url,
      mobile_toss_capture_console_ready_for_manual_import:
        report.mobile_toss_capture_console_ready_for_manual_import,
      mobile_toss_capture_console_physical_toss_proven:
        report.mobile_toss_capture_console_physical_toss_proven,
      mobile_toss_capture_export_audit_pass: report.mobile_toss_capture_export_audit_pass,
      mobile_toss_capture_export_status: report.mobile_toss_capture_export_status,
      mobile_toss_capture_export_present: report.mobile_toss_capture_export_present,
      mobile_toss_capture_export_ready_for_filled_evidence:
        report.mobile_toss_capture_export_ready_for_filled_evidence,
      mobile_toss_capture_export_physical_toss_proven:
        report.mobile_toss_capture_export_physical_toss_proven,
      mobile_toss_capture_apply_audit_pass: report.mobile_toss_capture_apply_audit_pass,
      mobile_toss_capture_apply_status: report.mobile_toss_capture_apply_status,
      mobile_toss_capture_apply_export_present: report.mobile_toss_capture_apply_export_present,
      mobile_toss_capture_apply_tts_ready: report.mobile_toss_capture_apply_tts_ready,
      mobile_toss_capture_apply_writes_filled_evidence:
        report.mobile_toss_capture_apply_writes_filled_evidence,
      manual_filled_template_pass: report.manual_filled_template_pass,
      manual_filled_template_current: report.manual_filled_template_current,
      manual_filled_template_public_go_allowed: report.manual_filled_template_public_go_allowed,
      manual_evidence_workbench_pass: report.manual_evidence_workbench_pass,
      manual_evidence_workbench_audit_pass: report.manual_evidence_workbench_audit_pass,
      tts_export_template_pass: report.tts_export_template_pass,
      tts_export_template_audit_pass: report.tts_export_template_audit_pass,
      tts_export_template_status: report.tts_export_template_status,
      tts_export_template_ready_for_manual_import: report.tts_export_template_ready_for_manual_import,
      tts_export_template_scorecard_950_14_status: report.tts_export_template_scorecard_950_14_status,
      tts_listening_console_pass: report.tts_listening_console_pass,
      tts_listening_console_audit_pass: report.tts_listening_console_audit_pass,
      tts_listening_console_status: report.tts_listening_console_status,
      tts_listening_console_rows: report.tts_listening_console_rows,
      tts_listening_console_ready_for_manual_import:
        report.tts_listening_console_ready_for_manual_import,
      tts_listening_console_scorecard_950_14_status:
        report.tts_listening_console_scorecard_950_14_status,
      tts_human_listening_export_pass: report.tts_human_listening_export_pass,
      tts_human_listening_export_status: report.tts_human_listening_export_status,
      tts_human_listening_export_present: report.tts_human_listening_export_present,
      tts_human_listening_export_ready_for_apply: report.tts_human_listening_export_ready_for_apply,
      tts_human_listening_export_scorecard_950_14_status:
        report.tts_human_listening_export_scorecard_950_14_status,
      manual_evidence_assets_pass: report.manual_evidence_assets_pass,
      manual_evidence_assets_files: report.manual_evidence_assets_files,
      manual_evidence_assets_screenshots: report.manual_evidence_assets_screenshots,
      manual_evidence_assets_videos: report.manual_evidence_assets_videos,
      manual_evidence_assets_ready_for_manual_003_hash_entry:
        report.manual_evidence_assets_ready_for_manual_003_hash_entry,
      manual_evidence_assets_audit_pass: report.manual_evidence_assets_audit_pass,
      manual_evidence_asset_proof_templates_pass:
        report.manual_evidence_asset_proof_templates_pass,
      manual_evidence_asset_proof_templates_status:
        report.manual_evidence_asset_proof_templates_status,
      manual_evidence_asset_proof_templates_count:
        report.manual_evidence_asset_proof_templates_count,
      manual_evidence_asset_proof_templates_audit_pass:
        report.manual_evidence_asset_proof_templates_audit_pass,
      manual_evidence_asset_proof_binder_pass:
        report.manual_evidence_asset_proof_binder_pass,
      manual_evidence_asset_proof_binder_status:
        report.manual_evidence_asset_proof_binder_status,
      manual_evidence_asset_proof_binder_audit_pass:
        report.manual_evidence_asset_proof_binder_audit_pass,
      manual_evidence_asset_proof_binder_writes_sidecars:
        report.manual_evidence_asset_proof_binder_writes_sidecars,
      manual_proof_readiness_pass: report.manual_proof_readiness_pass,
      ready_for_filled_evidence: report.ready_for_filled_evidence,
      manual_proof_public_go_proven: report.manual_proof_public_go_proven,
      manual_evidence_doctor_pass: report.manual_evidence_doctor_pass,
      manual_evidence_doctor_status: report.manual_evidence_doctor_status,
      manual_evidence_import_ready: report.manual_evidence_import_ready,
      manual_evidence_real_ready: report.manual_evidence_real_ready,
      manual_evidence_doctor_public_go_allowed: report.manual_evidence_doctor_public_go_allowed,
      manual_evidence_doctor_unsafe_false_ready_detected: report.manual_evidence_doctor_unsafe_false_ready_detected,
      manual_evidence_doctor_missing: report.manual_evidence_doctor_missing,
      manual_evidence_doctor_errors: report.manual_evidence_doctor_errors,
      manual_evidence_field_checklist_total: report.manual_evidence_field_checklist_total,
      manual_evidence_field_checklist_pending: report.manual_evidence_field_checklist_pending,
      manual_evidence_substance_guard_pass: report.manual_evidence_substance_guard_pass,
      manual_evidence_substance_guard_blockers: report.manual_evidence_substance_guard_blockers,
      manual_evidence_intake_status_pass: report.manual_evidence_intake_status_pass,
      manual_evidence_intake_status_audit_pass: report.manual_evidence_intake_status_audit_pass,
      manual_evidence_intake_status: report.manual_evidence_intake_status,
      manual_evidence_intake_filled_exists: report.manual_evidence_intake_filled_exists,
      manual_evidence_intake_import_allowed_now: report.manual_evidence_intake_import_allowed_now,
      manual_evidence_intake_board_pass: report.manual_evidence_intake_board_pass,
      manual_evidence_intake_board_audit_pass: report.manual_evidence_intake_board_audit_pass,
      manual_evidence_intake_board_status: report.manual_evidence_intake_board_status,
      manual_evidence_intake_board_ready_for_operator_input:
        report.manual_evidence_intake_board_ready_for_operator_input,
      manual_evidence_intake_board_waiting_for_assets: report.manual_evidence_intake_board_waiting_for_assets,
      manual_evidence_intake_board_writes_filled_evidence:
        report.manual_evidence_intake_board_writes_filled_evidence,
      mobile_lifecycle_pass: report.mobile_lifecycle_pass,
      mobile_lifecycle_checks: report.mobile_lifecycle_checks,
      mobile_lifecycle_failed: report.mobile_lifecycle_failed,
      mobile_lifecycle_audio_pass: report.mobile_lifecycle_audio_pass,
      mobile_lifecycle_audio_fail: report.mobile_lifecycle_audio_fail,
      toss_inapp_feasibility_pass: report.toss_inapp_feasibility_pass,
      toss_inapp_candidate: report.toss_inapp_candidate,
      toss_physical_proven: report.toss_physical_proven,
      toss_public_go_allowed: report.toss_public_go_allowed,
      toss_scorecard_950_17_status: report.toss_scorecard_950_17_status,
      manual_session_packet_pass: report.manual_session_packet_pass,
      manual_session_packet_audit_pass: report.manual_session_packet_audit_pass,
      manual_session_ready_to_execute: report.manual_session_ready_to_execute,
      manual_session_ready_for_public_go: report.manual_session_ready_for_public_go,
      manual_execution_preflight_pass: report.manual_execution_preflight_pass,
      manual_execution_ready: report.manual_execution_ready,
      manual_execution_ready_for_public_go: report.manual_execution_ready_for_public_go,
      manual_execution_physical_device_required: report.manual_execution_physical_device_required,
      manual_session_runbook_pass: report.manual_session_runbook_pass,
      manual_session_runbook_audit_pass: report.manual_session_runbook_audit_pass,
      manual_session_runbook_generated_at: report.manual_session_runbook_generated_at,
      manual_session_runbook_steps: report.manual_session_runbook_steps,
      manual_session_runbook_field_checklist_total: report.manual_session_runbook_field_checklist_total,
      manual_session_runbook_field_checklist_pending: report.manual_session_runbook_field_checklist_pending,
      manual_go_kit_pass: report.manual_go_kit_pass,
      manual_go_kit_audit_pass: report.manual_go_kit_audit_pass,
      manual_go_kit_generated_at: report.manual_go_kit_generated_at,
      manual_go_kit_current_after_session: report.manual_go_kit_current_after_session,
      manual_go_kit_current_after_preflight: report.manual_go_kit_current_after_preflight,
      manual_go_kit_current_after_runbook: report.manual_go_kit_current_after_runbook,
      manual_go_kit_current_after_intake_status: report.manual_go_kit_current_after_intake_status,
      release_candidate_fresh: report.release_candidate_fresh,
      evidence_order_pass: report.evidence_order_pass,
      pending_blockers: report.pending_blockers,
      steps: report.steps.length,
      json: report.artifacts.json,
      markdown: report.artifacts.markdown,
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
