import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const manifestPath = path.join(outputDir, "PART1_RELEASE_CANDIDATE_MANIFEST.json");
const jsonOutput = path.join(outputDir, "PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.md");
const requireFresh = process.argv.includes("--require-fresh");
const selfTestMissingGuardian = process.argv.includes("--self-test-missing-guardian");
const selfTestEvidenceDrift = process.argv.includes("--self-test-evidence-drift");
const selfTestImporterDrift = process.argv.includes("--self-test-importer-drift");
const selfTestKoreanOpsDrift = process.argv.includes("--self-test-korean-ops-drift");
const selfTestObjectiveReadbackDrift = process.argv.includes("--self-test-objective-readback-drift");
const selfTestSddEvidenceDrift = process.argv.includes("--self-test-sdd-evidence-drift");
const selfTestSddHandoffDrift = process.argv.includes("--self-test-sdd-handoff-drift");
const selfTestAssetManifestDrift = process.argv.includes("--self-test-asset-manifest-drift");
const selfTestMobileCdpSummaryDrift = process.argv.includes("--self-test-mobile-cdp-summary-drift");
const selfTestMobileCdpSemanticDrift = process.argv.includes("--self-test-mobile-cdp-semantic-drift");
const selfTestManualStatusDrift = process.argv.includes("--self-test-manual-status-drift");
const selfTestManualImportAuditDrift = process.argv.includes("--self-test-manual-import-audit-drift");
const selfTestPostManualReviewPacketDrift = process.argv.includes("--self-test-post-manual-review-packet-drift");
const selfTestManualEvidencePacketDrift = process.argv.includes("--self-test-manual-evidence-packet-drift");
const selfTestReleaseGoReady = process.argv.includes("--self-test-release-go-ready");

const coreCandidateFiles = new Set([
  "private/content/data/chapters/ch01.json",
  "private/content/data/chapters/ch02.json",
  "private/content/data/chapters/ch03.json",
  "private/content/data/chapters/ch04.json",
  "private/content/data/chapters/ch05.json",
  "public/runtime-content/game-content-pack.json",
  "apps/part1/part1-release-review.html",
  "dist/part1/index.html",
]);

const requiredGuardianFiles = [
  "package.json",
  "scripts/write-part1-release-candidate-manifest.mjs",
  "scripts/verify-part1-release-candidate-freshness.mjs",
  "scripts/verify-part1-public-gates-v2.mjs",
  "scripts/verify-part1-goal-completion-v2.mjs",
  "scripts/verify-part1-post-manual-98-status.mjs",
  "scripts/write-part1-manual-public-test-docs.mjs",
  "scripts/import-part1-manual-evidence.mjs",
  "scripts/part1-manual-evidence-substance.mjs",
  "scripts/part1-manual-session-challenge.mjs",
  "scripts/write-part1-manual-session-challenge.mjs",
  "scripts/audit-part1-manual-session-challenge.mjs",
  "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json",
  "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.md",
  "docs/ops/PART1_MANUAL_SESSION_CHALLENGE_AUDIT.json",
  "docs/ops/PART1_MANUAL_SESSION_CHALLENGE_AUDIT.md",
  "scripts/write-part1-manual-capture-overlay-data.mjs",
  "scripts/audit-part1-manual-capture-overlay.mjs",
  "apps/part1/src/App.tsx",
  "apps/part1/src/components/ManualCaptureOverlay.tsx",
  "apps/part1/src/generated/manualCaptureChallenge.ts",
  "apps/part1/src/index.css",
  "docs/ops/PART1_MANUAL_CAPTURE_OVERLAY_DATA.json",
  "docs/ops/PART1_MANUAL_CAPTURE_OVERLAY_DATA.md",
  "docs/ops/PART1_MANUAL_CAPTURE_OVERLAY_AUDIT.json",
  "docs/ops/PART1_MANUAL_CAPTURE_OVERLAY_AUDIT.md",
  "docs/ops/PART1_MANUAL_EVIDENCE_IMPORT_AUDIT.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_IMPORT_AUDIT.md",
  "scripts/sync-part1-manual-status-v2.mjs",
  "scripts/audit-part1-manual-proof-readiness.mjs",
  "scripts/run-part1-post-manual-closeout-chain.mjs",
  "docs/ops/PART1_POST_MANUAL_CLOSEOUT_CHAIN.json",
  "docs/ops/PART1_POST_MANUAL_CLOSEOUT_CHAIN.md",
  "scripts/write-part1-manual-evidence-packet.mjs",
  "scripts/audit-part1-manual-evidence-packet.mjs",
  "scripts/write-part1-manual-filled-template.mjs",
  "scripts/audit-part1-manual-filled-template.mjs",
  "scripts/hash-part1-manual-evidence-assets.mjs",
  "scripts/audit-part1-manual-evidence-assets.mjs",
  "scripts/write-part1-manual-evidence-asset-proof-templates.mjs",
  "scripts/audit-part1-manual-evidence-asset-proof-templates.mjs",
  "scripts/bind-part1-manual-evidence-asset-proof.mjs",
  "scripts/audit-part1-manual-evidence-asset-proof-binder.mjs",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.md",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_AUDIT.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_AUDIT.md",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES.md",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES_AUDIT.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES_AUDIT.md",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER.md",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER_AUDIT.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER_AUDIT.md",
  "scripts/write-part1-tts-comparison-packet.mjs",
  "scripts/audit-part1-tts-comparison-packet.mjs",
  "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html",
  "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json",
  "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.md",
  "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET_AUDIT.json",
  "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET_AUDIT.md",
  "scripts/write-part1-tts-comparison-export-template.mjs",
  "scripts/audit-part1-tts-comparison-export-template.mjs",
  "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.template.json",
  "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE.md",
  "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE_AUDIT.json",
  "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE_AUDIT.md",
  "scripts/write-part1-tts-listening-console.mjs",
  "scripts/audit-part1-tts-listening-console.mjs",
  "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html",
  "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.json",
  "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.md",
  "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE_AUDIT.json",
  "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE_AUDIT.md",
  "scripts/audit-part1-tts-human-listening-export.mjs",
  "scripts/import-part1-tts-listening-export.mjs",
  "docs/ops/PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.json",
  "docs/ops/PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.md",
  "docs/ops/PART1_TTS_LISTENING_EXPORT_IMPORTER_STATUS.json",
  "docs/ops/PART1_TTS_LISTENING_EXPORT_IMPORTER_STATUS.md",
  "scripts/run-part1-tts-evidence-closeout.mjs",
  "scripts/audit-part1-tts-evidence-closeout-runner.mjs",
  "docs/ops/PART1_TTS_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json",
  "docs/ops/PART1_TTS_EVIDENCE_CLOSEOUT_RUNNER_STATUS.md",
  "docs/ops/PART1_TTS_EVIDENCE_CLOSEOUT_RUNNER_AUDIT.json",
  "docs/ops/PART1_TTS_EVIDENCE_CLOSEOUT_RUNNER_AUDIT.md",
  "scripts/run-part1-mobile-toss-evidence-closeout.mjs",
  "scripts/audit-part1-mobile-toss-evidence-closeout-runner.mjs",
  "docs/ops/PART1_MOBILE_TOSS_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json",
  "docs/ops/PART1_MOBILE_TOSS_EVIDENCE_CLOSEOUT_RUNNER_STATUS.md",
  "docs/ops/PART1_MOBILE_TOSS_EVIDENCE_CLOSEOUT_RUNNER_AUDIT.json",
  "docs/ops/PART1_MOBILE_TOSS_EVIDENCE_CLOSEOUT_RUNNER_AUDIT.md",
  "scripts/write-part1-real-evidence-current-action.mjs",
  "scripts/audit-part1-real-evidence-current-action.mjs",
  "docs/ops/PART1_REAL_EVIDENCE_CURRENT_ACTION.json",
  "docs/ops/PART1_REAL_EVIDENCE_CURRENT_ACTION.md",
  "docs/ops/PART1_REAL_EVIDENCE_CURRENT_ACTION.html",
  "docs/ops/PART1_REAL_EVIDENCE_CURRENT_ACTION_AUDIT.json",
  "docs/ops/PART1_REAL_EVIDENCE_CURRENT_ACTION_AUDIT.md",
  "scripts/write-part1-real-evidence-session-runway.mjs",
  "scripts/audit-part1-real-evidence-session-runway.mjs",
  "docs/ops/PART1_REAL_EVIDENCE_SESSION_RUNWAY.json",
  "docs/ops/PART1_REAL_EVIDENCE_SESSION_RUNWAY.md",
  "docs/ops/PART1_REAL_EVIDENCE_SESSION_RUNWAY.html",
  "docs/ops/PART1_REAL_EVIDENCE_SESSION_RUNWAY_AUDIT.json",
  "docs/ops/PART1_REAL_EVIDENCE_SESSION_RUNWAY_AUDIT.md",
  "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.template.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_FILLED_TEMPLATE.md",
  "docs/ops/PART1_MANUAL_EVIDENCE_FILLED_TEMPLATE_AUDIT.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_FILLED_TEMPLATE_AUDIT.md",
  "scripts/write-part1-manual-session-runbook.mjs",
  "scripts/audit-part1-manual-session-runbook.mjs",
  "docs/ops/PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK.md",
  "docs/ops/PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK_AUDIT.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK_AUDIT.md",
  "scripts/write-part1-manual-go-kit.mjs",
  "scripts/audit-part1-manual-go-kit.mjs",
  "docs/ops/PART1_MANUAL_GO_KIT.html",
  "docs/ops/PART1_MANUAL_GO_KIT.json",
  "docs/ops/PART1_MANUAL_GO_KIT.md",
  "docs/ops/PART1_MANUAL_GO_KIT_AUDIT.json",
  "docs/ops/PART1_MANUAL_GO_KIT_AUDIT.md",
  "scripts/audit-part1-manual-evidence-doctor.mjs",
  "docs/ops/PART1_MANUAL_EVIDENCE_DOCTOR.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_DOCTOR.md",
  "scripts/write-part1-manual-evidence-intake-status.mjs",
  "scripts/audit-part1-manual-evidence-intake-status.mjs",
  "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_STATUS.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_STATUS.md",
  "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_STATUS_AUDIT.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_STATUS_AUDIT.md",
  "scripts/write-part1-manual-evidence-intake-board.mjs",
  "scripts/audit-part1-manual-evidence-intake-board.mjs",
  "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_BOARD.html",
  "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_BOARD.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_BOARD.md",
  "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_BOARD_AUDIT.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_BOARD_AUDIT.md",
  "scripts/audit-part1-toss-inapp-feasibility.mjs",
  "docs/ops/PART1_TOSS_INAPP_FEASIBILITY_AUDIT.json",
  "docs/ops/PART1_TOSS_INAPP_FEASIBILITY_AUDIT.md",
  "scripts/audit-part1-mobile-lifecycle.mjs",
  "docs/ops/PART1_MOBILE_LIFECYCLE_AUDIT.json",
  "docs/ops/PART1_MOBILE_LIFECYCLE_AUDIT.md",
  "scripts/audit-part1-manual-evidence-importer-contract.mjs",
  "scripts/write-part1-post-manual-review-packet.mjs",
  "scripts/audit-part1-post-manual-review-packet.mjs",
  "scripts/write-part1-post-manual-gemini-prompt.mjs",
  "scripts/audit-part1-post-manual-gemini-prompt.mjs",
  "scripts/run-part1-post-manual-gemini-review.mjs",
  "scripts/audit-part1-post-manual-gemini-review-runner.mjs",
  "docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.json",
  "docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.md",
  "docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT_AUDIT.json",
  "docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT_AUDIT.md",
  "docs/ops/PART1_POST_MANUAL_GEMINI_REVIEW_RUN_AUDIT.json",
  "docs/ops/PART1_POST_MANUAL_GEMINI_REVIEW_RUN_AUDIT.md",
  "docs/ops/PART1_POST_MANUAL_GEMINI_REVIEW_RUNNER_AUDIT.json",
  "docs/ops/PART1_POST_MANUAL_GEMINI_REVIEW_RUNNER_AUDIT.md",
  "scripts/audit-part1-extraction-quality.mjs",
  "scripts/audit-part1-condition-safety.mjs",
  "scripts/audit-part1-ch01-first10.mjs",
  "docs/ops/PART1_CH01_FIRST10_AUDIT.json",
  "docs/ops/PART1_CH01_FIRST10_AUDIT.md",
  "scripts/audit-part1-agency-outcomes.mjs",
  "docs/ops/PART1_AGENCY_OUTCOME_AUDIT.json",
  "docs/ops/PART1_AGENCY_OUTCOME_AUDIT.md",
  "scripts/audit-part1-boss-lock-teaching.mjs",
  "docs/ops/PART1_BOSS_LOCK_TEACHING_AUDIT.json",
  "docs/ops/PART1_BOSS_LOCK_TEACHING_AUDIT.md",
  "apps/part1/src/utils/bgm.ts",
  "scripts/audit-part1-bgm-system.mjs",
  "docs/ops/PART1_BGM_SYSTEM_AUDIT.json",
  "docs/ops/PART1_BGM_SYSTEM_AUDIT.md",
  "scripts/write-part1-bgm-listening-console.mjs",
  "scripts/audit-part1-bgm-listening-console.mjs",
  "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html",
  "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.json",
  "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.md",
  "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE_AUDIT.json",
  "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE_AUDIT.md",
  "scripts/write-part1-bgm-context-run-sheet.mjs",
  "scripts/audit-part1-bgm-context-run-sheet.mjs",
  "docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html",
  "docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.json",
  "docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.md",
  "docs/ops/PART1_BGM_CONTEXT_RUN_SHEET_AUDIT.json",
  "docs/ops/PART1_BGM_CONTEXT_RUN_SHEET_AUDIT.md",
  "scripts/write-part1-bgm-evidence-session-launcher.mjs",
  "scripts/audit-part1-bgm-evidence-session-launcher.mjs",
  "docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html",
  "docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.json",
  "docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.md",
  "docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER_AUDIT.json",
  "docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER_AUDIT.md",
  "scripts/write-part1-bgm-operator-open-packet.mjs",
  "scripts/audit-part1-bgm-operator-open-packet.mjs",
  "docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.html",
  "docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.json",
  "docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.md",
  "docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET_AUDIT.json",
  "docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET_AUDIT.md",
  "scripts/run-part1-bgm-evidence-closeout.mjs",
  "scripts/audit-part1-bgm-evidence-closeout-runner.mjs",
  "docs/ops/PART1_BGM_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json",
  "docs/ops/PART1_BGM_EVIDENCE_CLOSEOUT_RUNNER_STATUS.md",
  "docs/ops/PART1_BGM_EVIDENCE_CLOSEOUT_RUNNER_AUDIT.json",
  "docs/ops/PART1_BGM_EVIDENCE_CLOSEOUT_RUNNER_AUDIT.md",
  "scripts/import-part1-bgm-context-export.mjs",
  "docs/ops/PART1_BGM_CONTEXT_EXPORT_IMPORTER_STATUS.json",
  "docs/ops/PART1_BGM_CONTEXT_EXPORT_IMPORTER_STATUS.md",
  "scripts/write-part1-970-manual-kickoff-pack.mjs",
  "scripts/audit-part1-970-manual-kickoff-pack.mjs",
  "docs/ops/PART1_970_MANUAL_EVIDENCE_KICKOFF.html",
  "docs/ops/PART1_970_MANUAL_EVIDENCE_KICKOFF.json",
  "docs/ops/PART1_970_MANUAL_EVIDENCE_KICKOFF.md",
  "docs/ops/PART1_970_MANUAL_EVIDENCE_KICKOFF_AUDIT.json",
  "docs/ops/PART1_970_MANUAL_EVIDENCE_KICKOFF_AUDIT.md",
  "scripts/write-part1-970-real-evidence-doctor.mjs",
  "scripts/audit-part1-970-real-evidence-doctor.mjs",
  "docs/ops/PART1_970_REAL_EVIDENCE_DOCTOR.json",
  "docs/ops/PART1_970_REAL_EVIDENCE_DOCTOR.md",
  "docs/ops/PART1_970_REAL_EVIDENCE_DOCTOR_AUDIT.json",
  "docs/ops/PART1_970_REAL_EVIDENCE_DOCTOR_AUDIT.md",
  "scripts/audit-part1-950-scorecard.mjs",
  "docs/ops/PART1_950_SCORECARD_AUDIT.json",
  "docs/ops/PART1_950_SCORECARD_AUDIT.md",
  "scripts/write-part1-950-assumption-closure-strategy.mjs",
  "scripts/audit-part1-950-assumption-closure-strategy.mjs",
  "docs/ops/PART1_950_ASSUMPTION_CLOSURE_STRATEGY.json",
  "docs/ops/PART1_950_ASSUMPTION_CLOSURE_STRATEGY.md",
  "docs/ops/PART1_950_ASSUMPTION_CLOSURE_STRATEGY_AUDIT.json",
  "docs/ops/PART1_950_ASSUMPTION_CLOSURE_STRATEGY_AUDIT.md",
  "scripts/write-part1-950-closeout-board.mjs",
  "scripts/audit-part1-950-closeout-board.mjs",
  "docs/ops/PART1_950_CLOSEOUT_BOARD.json",
  "docs/ops/PART1_950_CLOSEOUT_BOARD.md",
  "docs/ops/PART1_950_CLOSEOUT_BOARD_AUDIT.json",
  "docs/ops/PART1_950_CLOSEOUT_BOARD_AUDIT.md",
  "scripts/write-part1-950-manual-session-packet.mjs",
  "scripts/audit-part1-950-manual-session-packet.mjs",
  "docs/ops/PART1_950_MANUAL_SESSION_PACKET.html",
  "docs/ops/PART1_950_MANUAL_SESSION_PACKET.json",
  "docs/ops/PART1_950_MANUAL_SESSION_PACKET.md",
  "docs/ops/PART1_950_MANUAL_SESSION_PACKET_AUDIT.json",
  "docs/ops/PART1_950_MANUAL_SESSION_PACKET_AUDIT.md",
  "scripts/audit-part1-950-manual-execution-preflight.mjs",
  "docs/ops/PART1_950_MANUAL_EXECUTION_PREFLIGHT.json",
  "docs/ops/PART1_950_MANUAL_EXECUTION_PREFLIGHT.md",
  "public/generated/audio/bgm/P1/system/P1_BGM_01_BENEATH_THE_CONCRETE.mp3",
  "public/generated/audio/bgm/P1/system/P1_BGM_02_TERMINAL_ROOM.mp3",
  "public/generated/audio/bgm/P1/system/P1_BGM_03_UNDER_OBSERVATION.mp3",
  "public/generated/audio/bgm/P1/system/P1_BGM_04_HYDRAULIC_STALKING.mp3",
  "public/generated/audio/bgm/P1/system/P1_BGM_05_QUIET_AT_THIRTY_STORIES.mp3",
  "public/generated/audio/bgm/P1/system/P1_BGM_06_BENEATH_THE_SURFACE.mp3",
  "public/generated/audio/bgm/P1/system/P1_BGM_07_ONE_QUIET_ROOM.mp3",
  "public/generated/audio/bgm/P1/system/P1_BGM_08_THE_MIDNIGHT_BROADCAST.mp3",
  "scripts/audit-part1-98-completion-evidence.mjs",
  "scripts/write-part1-98-goal-execution-board.mjs",
  "scripts/qa-part1-cdp-mobile-audio.mjs",
  "output/part1-mobile-cdp/summary.json",
  "scripts/audit-part1-objective-korean-readback.mjs",
  "scripts/audit-part1-evidence-order.mjs",
  "scripts/refresh-part1-final-evidence-closure.mjs",
  "scripts/audit-part1-sdd-approval-ledger.mjs",
  "scripts/verify-part1-completion-path.mjs",
  "../../storage/codex-control/specs/20260529-donggrolgamebook-part1-extraction-quality-v1/approvals.md",
  "../../storage/codex-control/specs/20260529-donggrolgamebook-part1-extraction-quality-v1/tasks.md",
  "../../storage/codex-control/specs/20260529-donggrolgamebook-part1-extraction-quality-v1/implement-start.md",
  "../../storage/codex-control/specs/20260529-donggrolgamebook-part1-extraction-quality-v1/repo-map.md",
  "../../storage/codex-control/specs/20260529-donggrolgamebook-part1-extraction-quality-v1/evidence.md",
  "../../storage/codex-control/specs/20260529-donggrolgamebook-part1-extraction-quality-v1/handoff.md",
  "docs/ops/PART1_AGY_T028_INTAKE_BOARD_REVIEW_PROMPT.md",
  "docs/ops/PART1_AGY_T028_INTAKE_BOARD_REVIEW.md",
  "docs/ops/PART1_AGY_T031_PROOF_BINDER_REVIEW_PROMPT.md",
  "docs/ops/PART1_AGY_T031_PROOF_BINDER_REVIEW.md",
  "docs/ops/PART1_AGY_T032_EVIDENCE_PERMISSION_STRATEGY_REVIEW_PROMPT.md",
  "docs/ops/PART1_AGY_T032_EVIDENCE_PERMISSION_STRATEGY_REVIEW.md",
  "docs/ops/PART1_AGY_T034_CAPTURE_OVERLAY_REVIEW_PROMPT.md",
  "docs/ops/PART1_AGY_T034_CAPTURE_OVERLAY_REVIEW.md",
  "docs/ops/PART1_AGY_T043_BGM_RUN_SHEET_REVIEW.md",
];

const postManifestGuardianFiles = [
  "docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.json",
  "docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.md",
];

function git(args) {
  try {
    return execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
  } catch (error) {
    return `unavailable: ${error.message}`;
  }
}

async function readJson(file) {
  const text = await readFile(file, "utf8");
  return JSON.parse(text.replace(/^\uFEFF/u, ""));
}

async function readJsonOrNull(relativePath) {
  try {
    return await readJson(path.join(root, relativePath));
  } catch {
    return null;
  }
}

async function fileSnapshot(relativePath) {
  const fullPath = path.join(root, relativePath);
  try {
    const info = await stat(fullPath);
    const buffer = await readFile(fullPath);
    return {
      file: relativePath,
      exists: true,
      bytes: info.size,
      sha256: crypto.createHash("sha256").update(buffer).digest("hex"),
    };
  } catch {
    return { file: relativePath, exists: false, bytes: 0, sha256: null };
  }
}

function timestampOf(source) {
  const value = source?.generated_at ?? source?.updated_at ?? source?.created_at ?? null;
  const time = Date.parse(value ?? "");
  return { value, time, valid: Number.isFinite(time) };
}

function normalizeStatus(lines) {
  return (lines ?? []).filter(Boolean).join("\n").trim();
}

function boolKo(value) {
  return value ? "통과 (true)" : "실패 (false)";
}

function markdown(report) {
  return [
    "# Part 1 릴리스 후보 최신성 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 후보 고정 상태: ${report.candidate_fresh ? "최신 (fresh)" : "오래됨 (stale)"}`,
    `- 핵심 후보 파일 최신성: ${boolKo(report.core_files_fresh)}`,
    `- 증거 파일 최신성: ${boolKo(report.evidence_files_fresh)}`,
    `- 필수 guardian 파일 포함: ${boolKo(report.manifest_coverage_fresh)}`,
    `- Git HEAD 최신성: ${boolKo(report.head_fresh)}`,
    `- Git status 최신성: ${boolKo(report.git_status_fresh)}`,
    `- 공개 테스트 GO 허용: ${report.release_go_allowed}`,
    "",
    "## 오래된 핵심 파일",
    "",
    ...(report.core_file_drift.length > 0
      ? report.core_file_drift.map((item) => `- ${item.file}: manifest=${item.manifest_sha256 ?? "missing"}, current=${item.current_sha256 ?? "missing"}`)
      : ["- 없음"]),
    "",
    "## 오래된 증거 파일",
    "",
    ...(report.evidence_file_drift.length > 0
      ? report.evidence_file_drift.map((item) => `- ${item.file}: manifest=${item.manifest_sha256 ?? "missing"}, current=${item.current_sha256 ?? "missing"}`)
      : ["- 없음"]),
    "",
    "## Manifest 누락 필수 파일",
    "",
    ...(report.missing_guardian_files.length > 0 ? report.missing_guardian_files.map((item) => `- ${item}`) : ["- 없음"]),
    "",
    "## 해석",
    "",
    report.candidate_fresh
      ? "- 현재 핵심 파일, 증거 파일, HEAD, Git status가 release candidate manifest와 일치한다."
      : "- 현재 repo 상태 또는 후보/증거 파일이 manifest와 다르다. 공개 테스트 GO 직전에는 최신 검증 산출물과 manifest를 다시 고정해야 한다.",
    "",
  ].join("\n");

}

const manifest = await readJson(manifestPath);
const selfTestOmittedGuardian = requiredGuardianFiles[0];
const selfTestEvidenceDriftFile = selfTestImporterDrift
  ? "docs/ops/PART1_MANUAL_EVIDENCE_IMPORTER_CONTRACT_AUDIT.json"
  : selfTestKoreanOpsDrift
    ? "docs/ops/PART1_KOREAN_OPS_TEXT_AUDIT.json"
  : selfTestObjectiveReadbackDrift
    ? "docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.json"
  : selfTestSddEvidenceDrift
    ? "../../storage/codex-control/specs/20260529-donggrolgamebook-part1-extraction-quality-v1/evidence.md"
  : selfTestSddHandoffDrift
    ? "../../storage/codex-control/specs/20260529-donggrolgamebook-part1-extraction-quality-v1/handoff.md"
  : selfTestAssetManifestDrift
    ? "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json"
    : selfTestMobileCdpSummaryDrift
      ? "output/part1-mobile-cdp/summary.json"
  : selfTestManualStatusDrift
      ? "docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json"
      : selfTestManualImportAuditDrift
        ? "docs/ops/PART1_MANUAL_EVIDENCE_IMPORT_AUDIT.json"
      : selfTestManualEvidencePacketDrift
        ? "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json"
        : selfTestPostManualReviewPacketDrift
          ? "docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.json"
          : "docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json";
const auditManifest = {
  ...manifest,
  files: (manifest.files ?? [])
    .filter((entry) => !selfTestMissingGuardian || entry.file !== selfTestOmittedGuardian)
    .map((entry) =>
      (selfTestEvidenceDrift ||
        selfTestImporterDrift ||
        selfTestKoreanOpsDrift ||
        selfTestObjectiveReadbackDrift ||
        selfTestSddEvidenceDrift ||
        selfTestSddHandoffDrift ||
        selfTestAssetManifestDrift ||
        selfTestMobileCdpSummaryDrift ||
        selfTestManualStatusDrift ||
        selfTestManualImportAuditDrift ||
        selfTestManualEvidencePacketDrift ||
        selfTestPostManualReviewPacketDrift) &&
      entry.file === selfTestEvidenceDriftFile
        ? { ...entry, sha256: "self-test-intentional-evidence-drift" }
        : entry,
    ),
};
const manifestFiles = Array.isArray(auditManifest.files) ? auditManifest.files : [];
const manifestFileSet = new Set(manifestFiles.map((entry) => entry.file));
const missingGuardianFiles = requiredGuardianFiles.filter((file) => !manifestFileSet.has(file));
const currentFiles = await Promise.all(manifestFiles.map((entry) => fileSnapshot(entry.file)));
const currentByFile = new Map(currentFiles.map((entry) => [entry.file, entry]));

const fileComparisons = manifestFiles.map((entry) => {
  const current = currentByFile.get(entry.file) ?? { exists: false, bytes: 0, sha256: null };
  return {
    file: entry.file,
    kind: coreCandidateFiles.has(entry.file) ? "core" : "evidence",
    exists: current.exists,
    bytes_match: entry.bytes === current.bytes,
    sha_match: entry.sha256 === current.sha256,
    manifest_sha256: entry.sha256 ?? null,
    current_sha256: current.sha256 ?? null,
  };
});

const currentHead = git(["rev-parse", "HEAD"]);
const currentStatusLines = git(["status", "--short", "--branch"]).split(/\r?\n/u);
const coreFileDrift = fileComparisons.filter((entry) => entry.kind === "core" && (!entry.exists || !entry.sha_match));
const evidenceFileDrift = fileComparisons.filter((entry) => entry.kind === "evidence" && (!entry.exists || !entry.sha_match));
const missingFiles = fileComparisons.filter((entry) => !entry.exists);
const headFresh = manifest.head === currentHead;
const gitStatusFresh = normalizeStatus(manifest.branch_status) === normalizeStatus(currentStatusLines);
const coreFilesFresh = coreFileDrift.length === 0 && missingFiles.filter((entry) => entry.kind === "core").length === 0;
const evidenceFilesFresh =
  evidenceFileDrift.length === 0 && missingFiles.filter((entry) => entry.kind === "evidence").length === 0;
const manifestCoverageFresh = missingGuardianFiles.length === 0;
const postManifestGuardianSnapshots = await Promise.all(postManifestGuardianFiles.map((entry) => fileSnapshot(entry)));
const missingPostManifestGuardianFiles = postManifestGuardianSnapshots
  .filter((entry) => !entry.exists)
  .map((entry) => entry.file);
let objectiveReadbackAudit = await readJsonOrNull("docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.json");
const objectiveRequirementsAudit = await readJsonOrNull("docs/ops/PART1_OBJECTIVE_REQUIREMENTS_AUDIT.json");
if (selfTestObjectiveReadbackDrift && objectiveReadbackAudit) {
  objectiveReadbackAudit = {
    ...objectiveReadbackAudit,
    pass: false,
    generated_at: "2000-01-01T00:00:00.000Z",
  };
}
const objectiveReadbackTimestamp = timestampOf(objectiveReadbackAudit);
const objectiveRequirementsTimestamp = timestampOf(objectiveRequirementsAudit);
const objectiveReadbackGuardianFresh = Boolean(
  missingPostManifestGuardianFiles.length === 0 &&
    objectiveReadbackAudit?.pass === true &&
    objectiveReadbackTimestamp.valid,
);
let mobileCdpSummary = await readJsonOrNull("output/part1-mobile-cdp/summary.json");
if (selfTestMobileCdpSemanticDrift && mobileCdpSummary) {
  mobileCdpSummary = {
    ...mobileCdpSummary,
    chromeStarted: undefined,
    audioUnlockProven: false,
  };
}
const mobileCdpSemanticFailures = [];
if (mobileCdpSummary?.schema !== "donggrol.part1.mobile_cdp_audio_summary.v1") {
  mobileCdpSemanticFailures.push("schema");
}
if (mobileCdpSummary?.pass !== true) {
  mobileCdpSemanticFailures.push("pass");
}
if (typeof mobileCdpSummary?.appServerStarted !== "boolean") {
  mobileCdpSemanticFailures.push("appServerStarted");
}
if (typeof mobileCdpSummary?.chromeStarted !== "boolean") {
  mobileCdpSemanticFailures.push("chromeStarted");
}
if (Number(mobileCdpSummary?.viewportWidth ?? 0) !== 390) {
  mobileCdpSemanticFailures.push("viewportWidth");
}
if (mobileCdpSummary?.horizontalOverflow !== false) {
  mobileCdpSemanticFailures.push("horizontalOverflow");
}
if (Number(mobileCdpSummary?.lockedHintCount ?? 0) < 1) {
  mobileCdpSemanticFailures.push("lockedHintCount");
}
if (mobileCdpSummary?.audioUnlockProven !== true) {
  mobileCdpSemanticFailures.push("audioUnlockProven");
}
if (mobileCdpSummary?.audioContextProvenRunning !== true) {
  mobileCdpSemanticFailures.push("audioContextProvenRunning");
}
if (mobileCdpSummary?.finalScreen !== "RESULT") {
  mobileCdpSemanticFailures.push("finalScreen");
}
const mobileCdpSemanticFresh = mobileCdpSemanticFailures.length === 0;
const candidateFresh = Boolean(
  coreFilesFresh &&
    evidenceFilesFresh &&
    manifestCoverageFresh &&
    objectiveReadbackGuardianFresh &&
    mobileCdpSemanticFresh &&
    headFresh &&
    gitStatusFresh,
);

function simulatedManualStatus() {
  return {
    decision: "go",
    public_test_ready: true,
    gates: ["MANUAL-001", "MANUAL-002", "MANUAL-003"].map((id) => ({ id, status: "pass" })),
  };
}

function simulatedPublicGateAudit() {
  return {
    public_test_ready: true,
    public_gate_ready: true,
    release_go_pass: true,
    gates: ["MANUAL-001", "MANUAL-002", "MANUAL-003"].map((id) => ({ id, status: "pass" })),
  };
}

function simulatedPostManualAudit() {
  return {
    pass: true,
    manual_pass: true,
    gate_ready: true,
    errors: [],
  };
}

function simulatedManualImportAudit() {
  return {
    validation: {
      valid_structure: true,
      public_test_ready: true,
      metrics: {
        source_fingerprint_match: true,
        tts_scored_rows: 20,
        tts_average: 94,
        tts_critical_defects: 0,
        mobile_asset_hash_match: true,
        manual_session_challenge_pass: true,
        manual_session_challenge_asset_binding_pass: true,
      },
    },
    wrote_status: true,
  };
}

function gatePass(source, id) {
  return source?.gates?.some((gate) => gate.id === id && gate.status === "pass") === true;
}

const [manualStatus, publicGateAudit, postManualAudit, manualImportAudit] = selfTestReleaseGoReady
  ? [simulatedManualStatus(), simulatedPublicGateAudit(), simulatedPostManualAudit(), simulatedManualImportAudit()]
  : await Promise.all([
      readJsonOrNull("docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json"),
      readJsonOrNull("docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json"),
      readJsonOrNull("docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json"),
      readJsonOrNull("docs/ops/PART1_MANUAL_EVIDENCE_IMPORT_AUDIT.json"),
    ]);

const manualGatesPass = ["MANUAL-001", "MANUAL-002", "MANUAL-003"].every((id) => gatePass(manualStatus, id));
const publicGateManualPass = ["MANUAL-001", "MANUAL-002", "MANUAL-003"].every((id) => gatePass(publicGateAudit, id));
const postManualErrors = Array.isArray(postManualAudit?.errors)
  ? postManualAudit.errors.length
  : Number(postManualAudit?.errors ?? 999);
const manualStatusClaimsGo = manualStatus?.decision === "go" || manualStatus?.public_test_ready === true;
const manualImportProvenanceReady =
  !manualStatusClaimsGo ||
  Boolean(
    manualImportAudit?.validation?.valid_structure === true &&
      manualImportAudit?.validation?.public_test_ready === true &&
      manualImportAudit?.wrote_status === true &&
      manualImportAudit?.validation?.metrics?.source_fingerprint_match === true &&
      Number(manualImportAudit?.validation?.metrics?.tts_scored_rows ?? 0) === 20 &&
      Number(manualImportAudit?.validation?.metrics?.tts_average ?? 0) >= 90 &&
      Number(manualImportAudit?.validation?.metrics?.tts_critical_defects ?? 999) === 0 &&
      manualImportAudit?.validation?.metrics?.mobile_asset_hash_match === true &&
      manualImportAudit?.validation?.metrics?.manual_session_challenge_pass === true &&
      manualImportAudit?.validation?.metrics?.manual_session_challenge_asset_binding_pass === true,
  );
const releaseGoRequirements = {
  candidate_fresh: candidateFresh,
  manual_import_provenance_ready: manualImportProvenanceReady,
  manual_decision_go: manualStatus?.decision === "go",
  manual_public_test_ready: manualStatus?.public_test_ready === true,
  manual_gates_pass: manualGatesPass,
  public_gate_ready: publicGateAudit?.public_gate_ready === true,
  public_gate_release_go_pass: publicGateAudit?.release_go_pass === true || publicGateAudit?.public_gate_ready === true,
  public_gate_manual_gates_pass: publicGateManualPass,
  post_manual_98_pass: postManualAudit?.pass === true,
  post_manual_manual_pass: postManualAudit?.manual_pass === true,
  post_manual_gate_ready: postManualAudit?.gate_ready === true,
  post_manual_errors_zero: postManualErrors === 0,
};
const releaseGoAllowed = Object.values(releaseGoRequirements).every(Boolean);

const report = {
  schema: "donggrol.part1.release_candidate_freshness_audit.v1",
  generated_at: new Date().toISOString(),
  manifest: "docs/ops/PART1_RELEASE_CANDIDATE_MANIFEST.json",
  manifest_generated_at: manifest.generated_at ?? null,
  candidate_fresh: candidateFresh,
  release_go_allowed: releaseGoAllowed,
  release_go_requirements: releaseGoRequirements,
  core_files_fresh: coreFilesFresh,
  evidence_files_fresh: evidenceFilesFresh,
  manifest_coverage_fresh: manifestCoverageFresh,
  post_manifest_guardian_fresh: missingPostManifestGuardianFiles.length === 0,
  objective_readback_guardian_fresh: objectiveReadbackGuardianFresh,
  objective_readback_generated_at: objectiveReadbackTimestamp.value,
  objective_requirements_generated_at: objectiveRequirementsTimestamp.value,
  mobile_cdp_semantic_fresh: mobileCdpSemanticFresh,
  mobile_cdp_semantic_failures: mobileCdpSemanticFailures,
  mobile_cdp_generated_at: mobileCdpSummary?.generated_at ?? null,
  mobile_cdp_app_server_started: mobileCdpSummary?.appServerStarted ?? null,
  mobile_cdp_chrome_started: mobileCdpSummary?.chromeStarted ?? null,
  head_fresh: headFresh,
  git_status_fresh: gitStatusFresh,
  current_head: currentHead,
  manifest_head: manifest.head ?? null,
  current_status_count: currentStatusLines.filter(Boolean).length,
  manifest_status_count: Array.isArray(manifest.branch_status) ? manifest.branch_status.filter(Boolean).length : 0,
  core_file_drift: coreFileDrift,
  evidence_file_drift: evidenceFileDrift,
  missing_files: missingFiles,
  required_guardian_files: requiredGuardianFiles,
  missing_guardian_files: missingGuardianFiles,
  post_manifest_guardian_files: postManifestGuardianFiles,
  missing_post_manifest_guardian_files: missingPostManifestGuardianFiles,
  self_test_missing_guardian: selfTestMissingGuardian
    ? {
        omitted: selfTestOmittedGuardian,
        expected_rejected: candidateFresh === false && missingGuardianFiles.includes(selfTestOmittedGuardian),
      }
    : null,
  self_test_evidence_drift: selfTestEvidenceDrift
    ? {
        drifted_file: selfTestEvidenceDriftFile,
        expected_rejected:
          candidateFresh === false &&
          evidenceFilesFresh === false &&
          evidenceFileDrift.some((entry) => entry.file === selfTestEvidenceDriftFile),
      }
    : null,
  self_test_importer_drift: selfTestImporterDrift
    ? {
        drifted_file: selfTestEvidenceDriftFile,
        expected_rejected:
          candidateFresh === false &&
          evidenceFilesFresh === false &&
          evidenceFileDrift.some((entry) => entry.file === selfTestEvidenceDriftFile),
      }
    : null,
  self_test_korean_ops_drift: selfTestKoreanOpsDrift
    ? {
        drifted_file: selfTestEvidenceDriftFile,
        expected_rejected:
          candidateFresh === false &&
          evidenceFilesFresh === false &&
          evidenceFileDrift.some((entry) => entry.file === selfTestEvidenceDriftFile),
      }
    : null,
  self_test_objective_readback_drift: selfTestObjectiveReadbackDrift
    ? {
        drifted_file: selfTestEvidenceDriftFile,
        expected_rejected: candidateFresh === false && objectiveReadbackGuardianFresh === false,
      }
    : null,
  self_test_sdd_evidence_drift: selfTestSddEvidenceDrift
    ? {
        drifted_file: selfTestEvidenceDriftFile,
        expected_rejected:
          candidateFresh === false &&
          evidenceFilesFresh === false &&
          evidenceFileDrift.some((entry) => entry.file === selfTestEvidenceDriftFile),
      }
    : null,
  self_test_sdd_handoff_drift: selfTestSddHandoffDrift
    ? {
        drifted_file: selfTestEvidenceDriftFile,
        expected_rejected:
          candidateFresh === false &&
          evidenceFilesFresh === false &&
          evidenceFileDrift.some((entry) => entry.file === selfTestEvidenceDriftFile),
      }
    : null,
  self_test_asset_manifest_drift: selfTestAssetManifestDrift
    ? {
        drifted_file: selfTestEvidenceDriftFile,
        expected_rejected:
          candidateFresh === false &&
          evidenceFilesFresh === false &&
          evidenceFileDrift.some((entry) => entry.file === selfTestEvidenceDriftFile),
      }
    : null,
  self_test_mobile_cdp_summary_drift: selfTestMobileCdpSummaryDrift
    ? {
        drifted_file: selfTestEvidenceDriftFile,
        expected_rejected:
          candidateFresh === false &&
          evidenceFilesFresh === false &&
          evidenceFileDrift.some((entry) => entry.file === selfTestEvidenceDriftFile),
      }
    : null,
  self_test_mobile_cdp_semantic_drift: selfTestMobileCdpSemanticDrift
    ? {
        expected_rejected: candidateFresh === false && mobileCdpSemanticFresh === false,
        mobile_cdp_semantic_failures: mobileCdpSemanticFailures,
      }
    : null,
  self_test_manual_status_drift: selfTestManualStatusDrift
    ? {
        drifted_file: selfTestEvidenceDriftFile,
        expected_rejected:
          candidateFresh === false &&
          evidenceFilesFresh === false &&
          evidenceFileDrift.some((entry) => entry.file === selfTestEvidenceDriftFile),
      }
    : null,
  self_test_manual_import_audit_drift: selfTestManualImportAuditDrift
    ? {
        drifted_file: selfTestEvidenceDriftFile,
        expected_rejected:
          candidateFresh === false &&
          evidenceFilesFresh === false &&
          evidenceFileDrift.some((entry) => entry.file === selfTestEvidenceDriftFile),
      }
    : null,
  self_test_post_manual_review_packet_drift: selfTestPostManualReviewPacketDrift
    ? {
        drifted_file: selfTestEvidenceDriftFile,
        expected_rejected:
          candidateFresh === false &&
          evidenceFilesFresh === false &&
          evidenceFileDrift.some((entry) => entry.file === selfTestEvidenceDriftFile),
      }
    : null,
  self_test_manual_evidence_packet_drift: selfTestManualEvidencePacketDrift
    ? {
        drifted_file: selfTestEvidenceDriftFile,
        expected_rejected:
          candidateFresh === false &&
          evidenceFilesFresh === false &&
          evidenceFileDrift.some((entry) => entry.file === selfTestEvidenceDriftFile),
      }
      : null,
  self_test_release_go_ready: selfTestReleaseGoReady
    ? {
        expected_allowed: candidateFresh === true && releaseGoAllowed === true,
        release_go_allowed: releaseGoAllowed,
      }
    : null,
  comparisons: fileComparisons,
  note:
    "이 감사는 release candidate fixation 증거다. Git commit/stash/clean 없이 현재 파일과 manifest의 일치 여부만 확인한다.",
};

report.note = "이 감사는 release candidate fixation 증거가 Git commit/stash/clean 없이 현재 파일과 manifest의 일치 여부만 확인한다.";

if (
  selfTestMissingGuardian ||
  selfTestEvidenceDrift ||
    selfTestImporterDrift ||
    selfTestKoreanOpsDrift ||
    selfTestObjectiveReadbackDrift ||
    selfTestSddEvidenceDrift ||
  selfTestSddHandoffDrift ||
  selfTestAssetManifestDrift ||
  selfTestMobileCdpSummaryDrift ||
  selfTestMobileCdpSemanticDrift ||
  selfTestManualStatusDrift ||
  selfTestManualImportAuditDrift ||
  selfTestManualEvidencePacketDrift ||
  selfTestPostManualReviewPacketDrift ||
  selfTestReleaseGoReady
) {
  const missingGuardianRejected = report.self_test_missing_guardian?.expected_rejected === true;
  const evidenceDriftRejected = report.self_test_evidence_drift?.expected_rejected === true;
  const importerDriftRejected = report.self_test_importer_drift?.expected_rejected === true;
  const koreanOpsDriftRejected = report.self_test_korean_ops_drift?.expected_rejected === true;
  const objectiveReadbackDriftRejected = report.self_test_objective_readback_drift?.expected_rejected === true;
  const sddEvidenceDriftRejected = report.self_test_sdd_evidence_drift?.expected_rejected === true;
  const sddHandoffDriftRejected = report.self_test_sdd_handoff_drift?.expected_rejected === true;
  const assetManifestDriftRejected = report.self_test_asset_manifest_drift?.expected_rejected === true;
  const mobileCdpSummaryDriftRejected = report.self_test_mobile_cdp_summary_drift?.expected_rejected === true;
  const mobileCdpSemanticDriftRejected = report.self_test_mobile_cdp_semantic_drift?.expected_rejected === true;
  const manualStatusDriftRejected = report.self_test_manual_status_drift?.expected_rejected === true;
  const manualImportAuditDriftRejected = report.self_test_manual_import_audit_drift?.expected_rejected === true;
  const manualEvidencePacketDriftRejected = report.self_test_manual_evidence_packet_drift?.expected_rejected === true;
  const postManualReviewPacketDriftRejected =
    report.self_test_post_manual_review_packet_drift?.expected_rejected === true;
  const releaseGoReadyAllowed = report.self_test_release_go_ready?.expected_allowed === true;
  const expectedRejected = selfTestReleaseGoReady
    ? releaseGoReadyAllowed
    : selfTestPostManualReviewPacketDrift
    ? postManualReviewPacketDriftRejected
    : selfTestManualEvidencePacketDrift
    ? manualEvidencePacketDriftRejected
    : selfTestManualStatusDrift
    ? manualStatusDriftRejected
    : selfTestManualImportAuditDrift
    ? manualImportAuditDriftRejected
    : selfTestMobileCdpSemanticDrift
    ? mobileCdpSemanticDriftRejected
    : selfTestMobileCdpSummaryDrift
    ? mobileCdpSummaryDriftRejected
    : selfTestAssetManifestDrift
    ? assetManifestDriftRejected
    : selfTestSddHandoffDrift
    ? sddHandoffDriftRejected
    : selfTestSddEvidenceDrift
    ? sddEvidenceDriftRejected
    : selfTestKoreanOpsDrift
    ? koreanOpsDriftRejected
    : selfTestObjectiveReadbackDrift
    ? objectiveReadbackDriftRejected
    : selfTestImporterDrift
    ? importerDriftRejected
    : selfTestEvidenceDrift
      ? evidenceDriftRejected
      : missingGuardianRejected;
  console.log(
    JSON.stringify(
      {
        expected_rejected: expectedRejected,
        omitted_guardian: selfTestMissingGuardian ? selfTestOmittedGuardian : null,
        drifted_file:
          selfTestEvidenceDrift ||
          selfTestImporterDrift ||
          selfTestKoreanOpsDrift ||
          selfTestObjectiveReadbackDrift ||
          selfTestSddEvidenceDrift ||
          selfTestSddHandoffDrift ||
          selfTestAssetManifestDrift ||
          selfTestMobileCdpSummaryDrift ||
          selfTestMobileCdpSemanticDrift ||
          selfTestManualStatusDrift ||
          selfTestManualImportAuditDrift ||
          selfTestManualEvidencePacketDrift ||
          selfTestPostManualReviewPacketDrift
            ? selfTestEvidenceDriftFile
            : null,
        importer_drift: selfTestImporterDrift,
        korean_ops_drift: selfTestKoreanOpsDrift,
        objective_readback_drift: selfTestObjectiveReadbackDrift,
        sdd_evidence_drift: selfTestSddEvidenceDrift,
        sdd_handoff_drift: selfTestSddHandoffDrift,
        asset_manifest_drift: selfTestAssetManifestDrift,
        mobile_cdp_summary_drift: selfTestMobileCdpSummaryDrift,
        mobile_cdp_semantic_drift: selfTestMobileCdpSemanticDrift,
        manual_status_drift: selfTestManualStatusDrift,
        manual_import_audit_drift: selfTestManualImportAuditDrift,
        manual_evidence_packet_drift: selfTestManualEvidencePacketDrift,
        post_manual_review_packet_drift: selfTestPostManualReviewPacketDrift,
        release_go_ready: selfTestReleaseGoReady,
        expected_allowed: selfTestReleaseGoReady ? releaseGoReadyAllowed : null,
        expected_rejected: selfTestReleaseGoReady ? null : expectedRejected,
        candidate_fresh: report.candidate_fresh,
        release_go_allowed: report.release_go_allowed,
        release_go_requirements: report.release_go_requirements,
        evidence_files_fresh: report.evidence_files_fresh,
        manifest_coverage_fresh: report.manifest_coverage_fresh,
        objective_readback_guardian_fresh: report.objective_readback_guardian_fresh,
        mobile_cdp_semantic_fresh: report.mobile_cdp_semantic_fresh,
        mobile_cdp_semantic_failures: report.mobile_cdp_semantic_failures,
        missing_guardian_files: report.missing_guardian_files,
        missing_post_manifest_guardian_files: report.missing_post_manifest_guardian_files,
        evidence_file_drift: report.evidence_file_drift.map((entry) => entry.file),
      },
      null,
      2,
    ),
  );
  if (!expectedRejected) process.exitCode = 1;
} else {
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, markdown(report), "utf8");

  console.log(
    JSON.stringify(
      {
        candidate_fresh: report.candidate_fresh,
        core_files_fresh: report.core_files_fresh,
        evidence_files_fresh: report.evidence_files_fresh,
        manifest_coverage_fresh: report.manifest_coverage_fresh,
        objective_readback_guardian_fresh: report.objective_readback_guardian_fresh,
        mobile_cdp_semantic_fresh: report.mobile_cdp_semantic_fresh,
        head_fresh: report.head_fresh,
        git_status_fresh: report.git_status_fresh,
        core_file_drift: report.core_file_drift.length,
        evidence_file_drift: report.evidence_file_drift.length,
        missing_guardian_files: report.missing_guardian_files.length,
        missing_post_manifest_guardian_files: report.missing_post_manifest_guardian_files.length,
        release_go_allowed: report.release_go_allowed,
        json: path.relative(root, jsonOutput),
        markdown: path.relative(root, mdOutput),
      },
      null,
      2,
    ),
  );

  if (requireFresh && !report.candidate_fresh) process.exitCode = 1;
}
