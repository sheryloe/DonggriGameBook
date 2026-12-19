import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_MANUAL_PROOF_READINESS_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_MANUAL_PROOF_READINESS_AUDIT.md");
const selfTestMissingFollowUpCommand = process.argv.includes("--self-test-missing-follow-up-command");
const selfTestWrongFollowUpOrder = process.argv.includes("--self-test-wrong-follow-up-order");

async function readJson(relativePath, fallback = null) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function runNode(args) {
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    encoding: "utf8",
    shell: false,
  });
  const stdout = result.stdout ?? "";
  const stderr = result.stderr ?? "";
  const parsed = parseLastJson(stdout);
  return {
    command: `${process.execPath} ${args.join(" ")}`,
    exit_code: typeof result.status === "number" ? result.status : 1,
    parsed,
    stdout_tail: tail(stdout),
    stderr_tail: tail(stderr),
  };
}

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

function tail(text, max = 1000) {
  const value = String(text ?? "").trim();
  return value.length > max ? value.slice(-max) : value;
}

function gate(status, id) {
  return status?.gates?.find((item) => item.id === id) ?? null;
}

const [
  packageJson,
  packet,
  packetAudit,
  manualStatus,
  postManualStatus,
  publicGates,
  templateAudit,
] = await Promise.all([
  readJson("package.json", { scripts: {} }),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json"),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_PACKET_AUDIT.json"),
  readJson("docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json"),
  readJson("docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json"),
  readJson("docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json"),
  readJson("docs/ops/PART1_POST_MANUAL_STATUS_TEMPLATE_AUDIT.json"),
]);

const nextCommandsAfterRealEvidence = [
  "npm run ops:part1:manual-workbench",
  "npm run qa:part1:manual-workbench",
  "npm run qa:part1:manual-workbench-session",
  "npm run ops:part1:tts-export-template",
  "npm run qa:part1:tts-export-template",
  "npm run qa:part1:tts-export-template-negative",
  "npm run ops:part1:manual-session",
  "npm run qa:part1:manual-session",
  "npm run ops:part1:manual-go-kit",
  "npm run qa:part1:manual-go-kit",
  "npm run ops:part1:evidence-assets",
  "npm run qa:part1:evidence-assets",
  "npm run ops:part1:evidence-asset-proof-templates",
  "npm run qa:part1:evidence-asset-proof-templates",
  "npm run ops:part1:evidence-asset-proof-bind",
  "npm run qa:part1:evidence-asset-proof-bind",
  "npm run qa:part1:evidence-asset-proof-bind-negative",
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
  "npm run qa:part1:gates",
  "node scripts/write-part1-release-candidate-manifest.mjs",
  "npm run qa:part1:release-candidate",
  "npm run qa:part1:98-evidence",
  "npm run qa:part1:goal",
  "npm run qa:part1:completion-path",
];
const requiredFollowUpSequence = [...nextCommandsAfterRealEvidence];

function buildCommandsToAudit() {
  const commands = [...nextCommandsAfterRealEvidence];
  if (selfTestWrongFollowUpOrder) {
    const assetAuditIndex = commands.indexOf("npm run qa:part1:evidence-assets");
    const importIndex = commands.indexOf(
      "npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
    );
    if (assetAuditIndex >= 0 && importIndex >= 0) {
      [commands[assetAuditIndex], commands[importIndex]] = [commands[importIndex], commands[assetAuditIndex]];
    }
  }
  if (selfTestMissingFollowUpCommand) commands.push("npm run qa:part1:missing-manual-proof-fixture");
  return commands;
}

function auditRequiredFollowUpOrder(commands) {
  let cursor = -1;
  const steps = requiredFollowUpSequence.map((command, sequenceIndex) => {
    const commandIndex = commands.findIndex((item, index) => index > cursor && item === command);
    const status = commandIndex > cursor ? "pass" : "fail";
    const step = {
      sequence_index: sequenceIndex,
      command,
      command_index: commandIndex,
      previous_command_index: cursor,
      status,
    };
    if (status === "pass") cursor = commandIndex;
    return step;
  });
  return {
    ready: steps.every((item) => item.status === "pass"),
    expected_sequence_length: requiredFollowUpSequence.length,
    audited_command_count: commands.length,
    failures: steps.filter((item) => item.status !== "pass").map((item) => item.command),
    steps,
  };
}

const commandsToAudit = buildCommandsToAudit();

async function auditFollowUpCommand(command) {
  const text = String(command ?? "");
  const npmMatch = /^npm run ([^\s]+)(?:\s|$)/u.exec(text);
  if (npmMatch) {
    const scriptName = npmMatch[1];
    return {
      command: text,
      type: "npm",
      target: scriptName,
      exists: Boolean(packageJson?.scripts?.[scriptName]),
    };
  }

  const nodeMatch = /^node\s+([^\s]+)(?:\s|$)/u.exec(text);
  if (nodeMatch) {
    const scriptPath = nodeMatch[1];
    try {
      await access(path.join(root, scriptPath));
      return {
        command: text,
        type: "node",
        target: scriptPath,
        exists: true,
      };
    } catch {
      return {
        command: text,
        type: "node",
        target: scriptPath,
        exists: false,
      };
    }
  }

  return {
    command: text,
    type: "operator-action",
    target: null,
    exists: true,
  };
}

const followUpCommandAudit = await Promise.all(commandsToAudit.map(auditFollowUpCommand));
const followUpCommandsReady = followUpCommandAudit.every((item) => item.exists === true);
const followUpOrderAudit = auditRequiredFollowUpOrder(commandsToAudit);
const followUpOrderReady = followUpOrderAudit.ready === true;

const contractRun = runNode(["scripts/import-part1-manual-evidence.mjs", "--contract"]);
const validSelfTest = runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test"]);
const invalidSelfTest = runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-invalid"]);
const unlinkedAssetSelfTest = runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-unlinked-asset"]);
const linkedAssetSelfTest = runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-linked-asset"]);
const lowTtsAverageSelfTest = runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-low-tts-average"]);
const criticalTtsDefectSelfTest = runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-critical-tts-defect"]);
const regenerationNoNotesSelfTest = runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-regeneration-no-notes"]);
const regenerationUnknownDecisionSelfTest = runNode([
  "scripts/import-part1-manual-evidence.mjs",
  "--self-test-regeneration-unknown-decision",
]);
const mobileLowScoreSelfTest = runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-mobile-low-score"]);
const mobileAudioFailSelfTest = runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-mobile-audio-fail"]);
const mobileViewportOutOfRangeSelfTest = runNode([
  "scripts/import-part1-manual-evidence.mjs",
  "--self-test-mobile-viewport-out-of-range",
]);
const stalePacketSelfTest = runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-stale-packet"]);
const futureTimestampSelfTest = runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-future-timestamp"]);
const reverseTimestampSelfTest = runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-reverse-timestamp"]);
const assetAuditRun = runNode(["scripts/audit-part1-manual-evidence-assets.mjs"]);
const postManualContractRun = runNode(["scripts/verify-part1-post-manual-98-status.mjs", "--contract"]);
const postManualStaleReviewFingerprintSelfTest = runNode([
  "scripts/verify-part1-post-manual-98-status.mjs",
  "--self-test-stale-review-fingerprint",
]);
const postManualReviewPacketRun = runNode(["scripts/write-part1-post-manual-review-packet.mjs"]);
const postManualReviewPacketAuditRun = runNode(["scripts/audit-part1-post-manual-review-packet.mjs"]);
const releaseReviewContractRun = runNode(["scripts/apply-part1-release-review.mjs", "--contract"]);
const releaseReviewLinkedAssetSelfTest = runNode(["scripts/apply-part1-release-review.mjs", "--self-test-linked-asset"]);
const releaseReviewUnlinkedAssetSelfTest = runNode(["scripts/apply-part1-release-review.mjs", "--self-test-unlinked-asset"]);
const releaseReviewLegacyMobileSelfTest = runNode(["scripts/apply-part1-release-review.mjs", "--self-test-legacy-mobile"]);
const publicGateForgedManualStatusSelfTest = runNode([
  "scripts/verify-part1-public-gates-v2.mjs",
  "--self-test-forged-manual-status",
]);

const requiredManualGates = ["MANUAL-001", "MANUAL-002", "MANUAL-003"].map((id) => {
  const item = gate(manualStatus, id);
  return {
    id,
    title: item?.title ?? id,
    status: item?.status ?? "missing",
    artifact: item?.artifact ?? null,
    pass_criteria: item?.pass_criteria ?? [],
    evidence_fields: item?.evidence_fields ?? [],
    current_evidence: item?.evidence ?? null,
  };
});

const packetReady = Boolean(
  packet?.schema === "donggrol.part1.manual_evidence_packet.v1" &&
    packetAudit?.pass === true &&
    Number(packetAudit?.metrics?.tts_lines ?? 0) === 20 &&
    Number(packetAudit?.metrics?.existing_audio_files ?? 0) === 20 &&
    Number(packetAudit?.metrics?.complete_score_field_sets ?? 0) === 20,
);
const importerReady = Boolean(
  contractRun.exit_code === 0 &&
    contractRun.parsed?.input_schema === "donggrol.part1.manual_evidence_export.v1" &&
    String(contractRun.parsed?.pass_criteria?.mobile ?? "").includes("PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json") &&
    validSelfTest.exit_code === 0 &&
    validSelfTest.parsed?.public_test_ready === true &&
    linkedAssetSelfTest.exit_code === 0 &&
    linkedAssetSelfTest.parsed?.public_test_ready === true &&
    linkedAssetSelfTest.parsed?.gates?.["MANUAL-003"] === "pass" &&
    invalidSelfTest.exit_code === 0 &&
    invalidSelfTest.parsed?.expected_rejected === true &&
    lowTtsAverageSelfTest.exit_code === 0 &&
    lowTtsAverageSelfTest.parsed?.expected_rejected === true &&
    criticalTtsDefectSelfTest.exit_code === 0 &&
    criticalTtsDefectSelfTest.parsed?.expected_rejected === true &&
    regenerationNoNotesSelfTest.exit_code === 0 &&
    regenerationNoNotesSelfTest.parsed?.expected_rejected === true &&
    regenerationUnknownDecisionSelfTest.exit_code === 0 &&
    regenerationUnknownDecisionSelfTest.parsed?.expected_rejected === true &&
    mobileLowScoreSelfTest.exit_code === 0 &&
    mobileLowScoreSelfTest.parsed?.expected_rejected === true &&
    mobileAudioFailSelfTest.exit_code === 0 &&
    mobileAudioFailSelfTest.parsed?.expected_rejected === true &&
    mobileViewportOutOfRangeSelfTest.exit_code === 0 &&
    mobileViewportOutOfRangeSelfTest.parsed?.expected_rejected === true &&
    unlinkedAssetSelfTest.exit_code === 0 &&
    unlinkedAssetSelfTest.parsed?.expected_rejected === true &&
    stalePacketSelfTest.exit_code === 0 &&
    stalePacketSelfTest.parsed?.expected_rejected === true &&
    futureTimestampSelfTest.exit_code === 0 &&
    futureTimestampSelfTest.parsed?.expected_rejected === true &&
    reverseTimestampSelfTest.exit_code === 0 &&
    reverseTimestampSelfTest.parsed?.expected_rejected === true,
);
const postManualContractReady = Boolean(
  postManualContractRun.exit_code === 0 &&
    postManualContractRun.parsed?.input_schema === "donggrol.part1.director_98_post_manual_status.v1" &&
    postManualContractRun.parsed?.audit_schema === "donggrol.part1.post_manual_98_status_audit.v1" &&
    Array.isArray(postManualContractRun.parsed?.required_lenses) &&
    postManualContractRun.parsed.required_lenses.length === 6 &&
    postManualContractRun.parsed?.score_contract?.flash_score_minimum === 98 &&
    postManualContractRun.parsed?.score_contract?.pro_score_minimum === 98 &&
    postManualStaleReviewFingerprintSelfTest.exit_code === 0 &&
    postManualStaleReviewFingerprintSelfTest.parsed?.expected_rejected === true,
);
const postManualTemplateReady = Boolean(
  templateAudit?.pass === true &&
    templateAudit?.target_output_artifact === "docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json" &&
    templateAudit?.checks?.some((item) => item.id === "TEMPLATE-005" && item.status === "pass"),
);
const postManualReviewPacketReady = Boolean(
  postManualReviewPacketRun.exit_code === 0 &&
    postManualReviewPacketRun.parsed?.schema === "donggrol.part1.post_manual_98_review_packet.v2" &&
    postManualReviewPacketRun.parsed?.output_artifact === "docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json" &&
    postManualReviewPacketAuditRun.exit_code === 0 &&
    postManualReviewPacketAuditRun.parsed?.pass === true &&
    Number(postManualReviewPacketAuditRun.parsed?.checks ?? 0) >= 7,
);
const assetHashHelperReady = Boolean(
  assetAuditRun.exit_code === 0 &&
    assetAuditRun.parsed?.pass === true &&
    assetAuditRun.parsed?.public_go_allowed === false,
);
const releaseReviewImporterReady = Boolean(
  releaseReviewContractRun.exit_code === 0 &&
    releaseReviewContractRun.parsed?.input_schema === "donggrol.part1.release_review_results.v2" &&
    String(releaseReviewContractRun.parsed?.pass_criteria?.mobile ?? "").includes("PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json") &&
    String(releaseReviewContractRun.parsed?.safety ?? "").includes("manifest-linked") &&
    releaseReviewLinkedAssetSelfTest.exit_code === 0 &&
    releaseReviewLinkedAssetSelfTest.parsed?.public_test_ready === true &&
    releaseReviewLinkedAssetSelfTest.parsed?.gates?.["MANUAL-003"] === "pass" &&
    releaseReviewUnlinkedAssetSelfTest.exit_code === 0 &&
    releaseReviewUnlinkedAssetSelfTest.parsed?.expected_rejected === true &&
    releaseReviewUnlinkedAssetSelfTest.parsed?.public_test_ready === false &&
    releaseReviewLegacyMobileSelfTest.exit_code === 0 &&
    releaseReviewLegacyMobileSelfTest.parsed?.expected_rejected === true &&
    releaseReviewLegacyMobileSelfTest.parsed?.public_test_ready === false,
);
const manualStatusTracked = Boolean(
  manualStatus?.schema === "donggrol.part1.manual_public_test_status.v1" &&
    manualStatus?.public_test_ready === false &&
    manualStatus?.decision === "pending" &&
    requiredManualGates.every((item) => item.status === "pending"),
);
const noFalseGo = Boolean(
  publicGates?.public_test_ready === false &&
    postManualStatus?.pass === false &&
    publicGateForgedManualStatusSelfTest.exit_code === 0 &&
    publicGateForgedManualStatusSelfTest.parsed?.expected_rejected === true &&
    publicGateForgedManualStatusSelfTest.parsed?.public_test_ready === false,
);

const checks = [
  {
    id: "MANUAL-PROOF-001",
    status: packetReady ? "pass" : "fail",
    requirement: "수동 증거 입력 패킷이 구조적으로 사용 가능하다.",
    evidence: `packet=${packet?.schema}, packetAudit=${packetAudit?.pass}, tts=${packetAudit?.metrics?.tts_lines}, audio=${packetAudit?.metrics?.existing_audio_files}, scoreFields=${packetAudit?.metrics?.complete_score_field_sets}`,
    artifact: "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json; docs/ops/PART1_MANUAL_EVIDENCE_PACKET_AUDIT.json",
  },
  {
    id: "MANUAL-PROOF-002",
    status: importerReady ? "pass" : "fail",
    requirement: "수동 증거 importer가 manifest-linked fixture를 받고 invalid, low TTS average, critical TTS defect, regeneration no-notes, unknown regeneration decision, mobile low score, mobile audio fail, mobile viewport out-of-range, unlinked hash, stale packet, future/reverse timestamp fixture를 거부한다.",
    evidence: `contractExit=${contractRun.exit_code}, assetManifestRequired=${String(contractRun.parsed?.pass_criteria?.mobile ?? "").includes("PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json")}, validReady=${validSelfTest.parsed?.public_test_ready}, linkedAssetReady=${linkedAssetSelfTest.parsed?.public_test_ready}, linkedManual003=${linkedAssetSelfTest.parsed?.gates?.["MANUAL-003"]}, invalidRejected=${invalidSelfTest.parsed?.expected_rejected}, lowTtsAverageRejected=${lowTtsAverageSelfTest.parsed?.expected_rejected}, criticalTtsDefectRejected=${criticalTtsDefectSelfTest.parsed?.expected_rejected}, regenerationNoNotesRejected=${regenerationNoNotesSelfTest.parsed?.expected_rejected}, regenerationUnknownDecisionRejected=${regenerationUnknownDecisionSelfTest.parsed?.expected_rejected}, mobileLowScoreRejected=${mobileLowScoreSelfTest.parsed?.expected_rejected}, mobileAudioFailRejected=${mobileAudioFailSelfTest.parsed?.expected_rejected}, mobileViewportRejected=${mobileViewportOutOfRangeSelfTest.parsed?.expected_rejected}, unlinkedAssetRejected=${unlinkedAssetSelfTest.parsed?.expected_rejected}, stalePacketRejected=${stalePacketSelfTest.parsed?.expected_rejected}, futureTimestampRejected=${futureTimestampSelfTest.parsed?.expected_rejected}, reverseTimestampRejected=${reverseTimestampSelfTest.parsed?.expected_rejected}`,
    artifact: "scripts/import-part1-manual-evidence.mjs",
  },
  {
    id: "MANUAL-PROOF-003",
    status: manualStatusTracked ? "pass" : "fail",
    requirement: "현재 수동 상태는 MANUAL-001/002/003을 pending으로 추적하고 있다.",
    evidence: `decision=${manualStatus?.decision}, publicReady=${manualStatus?.public_test_ready}, gates=${requiredManualGates.map((item) => `${item.id}:${item.status}`).join(",")}`,
    artifact: "docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json",
  },
  {
    id: "MANUAL-PROOF-004",
    status: noFalseGo ? "pass" : "fail",
    requirement: "실제 수동 증거 전까지 Public GO가 열리지 않으며, forged manual pass 상태도 public gate verifier가 거부한다.",
    evidence: `publicReady=${publicGates?.public_test_ready}, postManual98=${postManualStatus?.pass}, forgedManualRejected=${publicGateForgedManualStatusSelfTest.parsed?.expected_rejected}, forgedPublicReady=${publicGateForgedManualStatusSelfTest.parsed?.public_test_ready}`,
    artifact: "docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json; docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json; scripts/verify-part1-public-gates-v2.mjs",
  },
  {
    id: "MANUAL-PROOF-005",
    status: postManualContractReady ? "pass" : "fail",
    requirement: "post-manual 98+ 감독단 status 계약이 점수, 렌즈, 수동 증거 필드를 명확히 요구한다.",
    evidence: `contractExit=${postManualContractRun.exit_code}, schema=${postManualContractRun.parsed?.input_schema}, lenses=${postManualContractRun.parsed?.required_lenses?.length}, minFlash=${postManualContractRun.parsed?.score_contract?.flash_score_minimum}, minPro=${postManualContractRun.parsed?.score_contract?.pro_score_minimum}, staleFingerprintRejected=${postManualStaleReviewFingerprintSelfTest.parsed?.expected_rejected}`,
    artifact: "scripts/verify-part1-post-manual-98-status.mjs",
  },
  {
    id: "MANUAL-PROOF-006",
    status: postManualTemplateReady ? "pass" : "fail",
    requirement: "post-manual status 템플릿은 실제 status로 오사용해도 verifier가 거부한다.",
    evidence: `templateAudit=${templateAudit?.pass}, target=${templateAudit?.target_output_artifact}, misuseRejected=${templateAudit?.checks?.find((item) => item.id === "TEMPLATE-005")?.status}`,
    artifact: "docs/ops/PART1_POST_MANUAL_STATUS_TEMPLATE_AUDIT.json",
  },
  {
    id: "MANUAL-PROOF-007",
    status: assetHashHelperReady ? "pass" : "fail",
    requirement: "실제 모바일 screenshot/video SHA-256 해시를 계산하는 manifest 도구가 준비되어 있다.",
    evidence: `assetAuditExit=${assetAuditRun.exit_code}, assetAudit=${assetAuditRun.parsed?.pass}, files=${assetAuditRun.parsed?.files}, readyForHashEntry=${assetAuditRun.parsed?.ready_for_manual_003_hash_entry}, publicGo=${assetAuditRun.parsed?.public_go_allowed}`,
    artifact: "scripts/hash-part1-manual-evidence-assets.mjs; docs/ops/PART1_MANUAL_EVIDENCE_ASSET_AUDIT.json",
  },
  {
    id: "MANUAL-PROOF-008",
    status: postManualReviewPacketReady ? "pass" : "fail",
    requirement: "post-manual review packet이 verifier와 같은 구체 산출물 증거 계약을 요구한다.",
    evidence: `packetExit=${postManualReviewPacketRun.exit_code}, packetSchema=${postManualReviewPacketRun.parsed?.schema}, packetReady=${postManualReviewPacketRun.parsed?.ready_for_post_manual_review}, auditExit=${postManualReviewPacketAuditRun.exit_code}, auditPass=${postManualReviewPacketAuditRun.parsed?.pass}, checks=${postManualReviewPacketAuditRun.parsed?.checks}, failed=${postManualReviewPacketAuditRun.parsed?.failed}`,
    artifact: "scripts/write-part1-post-manual-review-packet.mjs; scripts/audit-part1-post-manual-review-packet.mjs",
  },
  {
    id: "MANUAL-PROOF-009",
    status: followUpCommandsReady ? "pass" : "fail",
    requirement: "Real-evidence follow-up commands reference existing npm scripts or script files.",
    evidence: `commands=${followUpCommandAudit.length}, missing=${followUpCommandAudit.filter((item) => !item.exists).map((item) => item.target ?? item.command).join(",") || "none"}`,
    artifact: "package.json; scripts/",
  },
  {
    id: "MANUAL-PROOF-010",
    status: releaseReviewImporterReady ? "pass" : "fail",
    requirement: "Legacy release-review importer cannot open Public GO without manifest-linked mobile asset evidence.",
    evidence: `contractExit=${releaseReviewContractRun.exit_code}, schema=${releaseReviewContractRun.parsed?.input_schema}, assetManifestRequired=${String(releaseReviewContractRun.parsed?.pass_criteria?.mobile ?? "").includes("PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json")}, linkedReady=${releaseReviewLinkedAssetSelfTest.parsed?.public_test_ready}, linkedManual003=${releaseReviewLinkedAssetSelfTest.parsed?.gates?.["MANUAL-003"]}, unlinkedRejected=${releaseReviewUnlinkedAssetSelfTest.parsed?.expected_rejected}, legacyRejected=${releaseReviewLegacyMobileSelfTest.parsed?.expected_rejected}`,
    artifact: "scripts/apply-part1-release-review.mjs",
  },
  {
    id: "MANUAL-PROOF-011",
    status: followUpOrderReady ? "pass" : "fail",
    requirement:
      "실제 증거 후속 명령은 evidence-assets -> import -> gates -> post-manual review -> post-manual 98 -> final completion 순서를 유지한다.",
    evidence: `sequence=${followUpOrderAudit.expected_sequence_length}, audited=${followUpOrderAudit.audited_command_count}, failures=${followUpOrderAudit.failures.join(",") || "none"}`,
    artifact: "scripts/audit-part1-manual-proof-readiness.mjs; scripts/verify-part1-completion-path.mjs",
  },
];

const requirementKo = new Map([
  ["MANUAL-PROOF-001", "수동 증거 입력 패킷이 구조적으로 사용 가능하다."],
  [
    "MANUAL-PROOF-002",
    "수동 증거 importer가 manifest-linked fixture를 받고 invalid, low TTS average, critical TTS defect, regeneration no-notes, unknown regeneration decision, mobile low score, mobile audio fail, mobile viewport out-of-range, unlinked hash, stale packet, future/reverse timestamp fixture를 거부한다.",
  ],
  ["MANUAL-PROOF-003", "현재 수동 상태는 MANUAL-001/002/003을 pending으로 추적하고 있다."],
  [
    "MANUAL-PROOF-004",
    "실제 수동 증거 전까지 공개 테스트 GO가 열리지 않으며, forged manual pass 상태도 public gate verifier가 거부한다.",
  ],
  ["MANUAL-PROOF-005", "수동 증거 후 98+ 감독단 status 계약이 점수, 렌즈, 수동 증거 필드를 명확히 요구한다."],
  ["MANUAL-PROOF-006", "수동 증거 후 status 템플릿은 실제 status로 오사용해도 verifier가 거부한다."],
  ["MANUAL-PROOF-007", "실제 모바일 screenshot/video SHA-256 해시를 계산하는 manifest 도구가 준비되어 있다."],
  ["MANUAL-PROOF-008", "수동 증거 후 review packet이 verifier와 같은 구체 산출물 증거 계약을 요구한다."],
  ["MANUAL-PROOF-009", "실제 증거 후속 명령은 존재하는 npm script 또는 script 파일을 참조한다."],
  ["MANUAL-PROOF-010", "legacy release-review importer는 manifest-linked 모바일 asset 증거 없이는 공개 테스트 GO를 열 수 없다."],
]);
requirementKo.set(
  "MANUAL-PROOF-011",
  "실제 증거 후속 명령은 evidence-assets, import, gates, post-manual review, post-manual 98, final completion-path 순서를 유지한다.",
);
for (const item of checks) item.requirement = requirementKo.get(item.id) ?? item.requirement;

const pass = checks.every((item) => item.status === "pass");
const readyForFilledEvidence = packetReady && importerReady;
const publicGoProven = Boolean(
  manualStatus?.public_test_ready === true &&
    manualStatus?.decision === "go" &&
    postManualStatus?.pass === true &&
    publicGates?.public_test_ready === true,
);

const report = {
  schema: "donggrol.part1.manual_proof_readiness_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  self_test_missing_follow_up_command: selfTestMissingFollowUpCommand,
  self_test_wrong_follow_up_order: selfTestWrongFollowUpOrder,
  expected_rejected:
    selfTestMissingFollowUpCommand || selfTestWrongFollowUpOrder
      ? (selfTestMissingFollowUpCommand &&
          !pass &&
          checks.some((item) => item.id === "MANUAL-PROOF-009" && item.status === "fail") &&
          followUpCommandAudit.some((item) => item.exists !== true)) ||
        (selfTestWrongFollowUpOrder &&
          !pass &&
          checks.some((item) => item.id === "MANUAL-PROOF-011" && item.status === "fail") &&
          followUpOrderReady === false)
      : null,
  ready_for_filled_evidence: readyForFilledEvidence,
  public_go_proven: publicGoProven,
  manual_gates_pending: requiredManualGates.filter((item) => item.status !== "pass").map((item) => item.id),
  next_commands_after_real_evidence: commandsToAudit,
  next_command_audit: followUpCommandAudit,
  missing_follow_up_commands: followUpCommandAudit.filter((item) => !item.exists).map((item) => item.target ?? item.command),
  follow_up_order_ready: followUpOrderReady,
  follow_up_order_failures: followUpOrderAudit.failures,
  follow_up_order_audit: followUpOrderAudit,
  checks,
  required_manual_gates: requiredManualGates,
  command_audits: {
    contract: contractRun,
    valid_self_test: validSelfTest,
    linked_asset_self_test: linkedAssetSelfTest,
    low_tts_average_self_test: lowTtsAverageSelfTest,
    critical_tts_defect_self_test: criticalTtsDefectSelfTest,
    regeneration_no_notes_self_test: regenerationNoNotesSelfTest,
    regeneration_unknown_decision_self_test: regenerationUnknownDecisionSelfTest,
    mobile_low_score_self_test: mobileLowScoreSelfTest,
    mobile_audio_fail_self_test: mobileAudioFailSelfTest,
    mobile_viewport_out_of_range_self_test: mobileViewportOutOfRangeSelfTest,
    invalid_self_test: invalidSelfTest,
    unlinked_asset_self_test: unlinkedAssetSelfTest,
    stale_packet_self_test: stalePacketSelfTest,
    future_timestamp_self_test: futureTimestampSelfTest,
    reverse_timestamp_self_test: reverseTimestampSelfTest,
    asset_audit: assetAuditRun,
    post_manual_contract: postManualContractRun,
    post_manual_stale_review_fingerprint_self_test: postManualStaleReviewFingerprintSelfTest,
    post_manual_review_packet: postManualReviewPacketRun,
    post_manual_review_packet_audit: postManualReviewPacketAuditRun,
    release_review_contract: releaseReviewContractRun,
    release_review_linked_asset_self_test: releaseReviewLinkedAssetSelfTest,
    release_review_unlinked_asset_self_test: releaseReviewUnlinkedAssetSelfTest,
    release_review_legacy_mobile_self_test: releaseReviewLegacyMobileSelfTest,
    public_gate_forged_manual_status_self_test: publicGateForgedManualStatusSelfTest,
  },
};

function statusKo(value) {
  if (value === "pass") return "통과 (pass)";
  if (value === "fail") return "실패 (fail)";
  if (value === "pending") return "대기 (pending)";
  if (value === "missing") return "누락 (missing)";
  return String(value ?? "");
}

function boolKo(value) {
  return value ? "통과 (true)" : "실패 (false)";
}

function normalize(value) {
  return String(value ?? "")
    .replaceAll("|", "/")
    .replaceAll("Public GO", "공개 테스트 GO")
    .replaceAll("post-manual", "수동 증거 후")
    .replaceAll("Post-manual", "수동 증거 후")
    .replace(/\r?\n/gu, " ");
}

function markdown() {
  return [
    "# Part 1 수동 증거 준비도 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 감사 통과: ${report.pass}`,
    `- 채워진 수동 증거 수신 준비: ${report.ready_for_filled_evidence}`,
    `- 공개 테스트 GO 증명: ${report.public_go_proven}`,
    `- 아직 대기 중인 수동 게이트: ${report.manual_gates_pending.join(", ") || "없음"}`,
    "",
    "## 검사",
    "",
    "| ID | 상태 | 요구사항 | 증거 |",
    "|---|---|---|---|",
    ...checks.map((item) => `| ${item.id} | ${statusKo(item.status)} | ${normalize(item.requirement)} | ${normalize(item.evidence)} |`),
    "",
    "## 필수 수동 게이트",
    "",
    "| 게이트 | 상태 | 산출물 | 입력 필드 |",
    "|---|---|---|---|",
    ...requiredManualGates.map((item) =>
      `| ${item.id} | ${statusKo(item.status)} | ${normalize(item.artifact ?? "")} | ${normalize(item.evidence_fields.join(", "))} |`,
    ),
    "",
    "## 실제 증거 입력 후",
    "",
    ...report.next_commands_after_real_evidence.map((item) => `- \`${item}\``),
    "",
    "## 후속 명령 감사",
    "",
    "| 명령 | 유형 | 대상 | 존재 |",
    "|---|---|---|---|",
    ...report.next_command_audit.map((item) =>
      `| ${normalize(item.command)} | ${item.type} | ${normalize(item.target ?? "")} | ${boolKo(item.exists)} |`,
    ),
    "",
    report.public_go_proven
      ? "현재 수동 증거와 수동 증거 후 98+ 증거가 공개 테스트 GO를 증명한다."
      : "현재는 수동 증거를 받을 준비만 되어 있으며, 실제 사람 청취와 실기기 모바일/audio 증거가 들어오기 전까지 공개 테스트 GO는 열리지 않는다.",
    "",
  ].join("\n");

  return [
    "# Part 1 Manual Proof Readiness Audit",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 감사 통과: ${report.pass}`,
    `- 채워진 수동 증거 수신 준비: ${report.ready_for_filled_evidence}`,
    `- Public GO 증명: ${report.public_go_proven}`,
    `- 아직 pending인 수동 게이트: ${report.manual_gates_pending.join(", ") || "none"}`,
    "",
    "## Checks",
    "",
    "| id | status | requirement | evidence |",
    "|---|---|---|---|",
    ...checks.map((item) => `| ${item.id} | ${item.status} | ${item.requirement} | ${item.evidence.replaceAll("|", "/")} |`),
    "",
    "## Required Manual Gates",
    "",
    "| gate | status | artifact | fields |",
    "|---|---|---|---|",
    ...requiredManualGates.map((item) =>
      `| ${item.id} | ${item.status} | ${item.artifact ?? ""} | ${item.evidence_fields.join(", ").replaceAll("|", "/")} |`,
    ),
    "",
    "## After Real Evidence",
    "",
    ...report.next_commands_after_real_evidence.map((item) => `- \`${item}\``),
    "",
    "## Follow-up Command Audit",
    "",
    "| command | type | target | exists |",
    "|---|---|---|---|",
    ...report.next_command_audit.map((item) =>
      `| ${item.command.replaceAll("|", "/")} | ${item.type} | ${item.target ?? ""} | ${item.exists} |`,
    ),
    "",
    report.public_go_proven
      ? "현재 수동 증거와 post-manual 98+ 증거가 Public GO를 증명한다."
      : "현재는 수동 증거를 받을 준비만 되어 있으며, 실제 사람 청취와 실기기 모바일/audio 증거가 들어오기 전까지 Public GO는 열리지 않는다.",
    "",
  ].join("\n");
}

const summary = {
  pass: report.pass,
  ready_for_filled_evidence: report.ready_for_filled_evidence,
  public_go_proven: report.public_go_proven,
  pending: report.manual_gates_pending.length,
  self_test_missing_follow_up_command: report.self_test_missing_follow_up_command,
  self_test_wrong_follow_up_order: report.self_test_wrong_follow_up_order,
  expected_rejected: report.expected_rejected,
  missing_follow_up_commands: report.next_command_audit
    .filter((item) => item.exists !== true)
    .map((item) => item.target ?? item.command),
  follow_up_order_ready: report.follow_up_order_ready,
  follow_up_order_failures: report.follow_up_order_failures,
  json: selfTestMissingFollowUpCommand || selfTestWrongFollowUpOrder ? null : path.relative(root, jsonOutput),
  markdown: selfTestMissingFollowUpCommand || selfTestWrongFollowUpOrder ? null : path.relative(root, mdOutput),
};

if (selfTestMissingFollowUpCommand || selfTestWrongFollowUpOrder) {
  console.log(JSON.stringify(summary, null, 2));
  if (!report.expected_rejected) process.exitCode = 1;
} else {
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, markdown(), "utf8");

  console.log(JSON.stringify(summary, null, 2));

  if (!report.pass) process.exitCode = 1;
}
