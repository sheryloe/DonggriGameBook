import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const packetPath = "docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.json";
const mdPacketPath = "docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.md";
const jsonOutput = path.join(outputDir, "PART1_POST_MANUAL_98_REVIEW_PACKET_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_POST_MANUAL_98_REVIEW_PACKET_AUDIT.md");
const selfTestStaleFingerprint = process.argv.includes("--self-test-stale-fingerprint");
const selfTestMissingExtraLensPolicy = process.argv.includes("--self-test-missing-extra-lens-policy");
const requiredLenses = [
  "executive_game_director",
  "narrative_storyline_director",
  "systems_gameplay_director",
  "ux_mobile_director",
  "release_qa_director",
  "gemini_technical_reviewer",
];

async function readJson(relativePath) {
  const text = await readFile(path.join(root, relativePath), "utf8");
  return JSON.parse(text.replace(/^\uFEFF/u, ""));
}

async function readText(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

function hasSignal(text, pattern) {
  return pattern.test(String(text ?? ""));
}

function check(id, requirement, passed, evidence, artifact, errors = []) {
  return {
    id,
    status: passed ? "pass" : "fail",
    requirement,
    evidence,
    artifact,
    errors,
  };
}

function stableJson(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
}

function sha256Json(value) {
  return createHash("sha256").update(stableJson(value)).digest("hex");
}

function reviewSourceFingerprint({ manualStatus, gateAudit, assetManifest, releaseAudit, currentCouncil }) {
  return {
    manual_public_test_status_sha256: sha256Json(manualStatus ?? null),
    manual_public_test_status_updated_at: manualStatus?.updated_at ?? null,
    public_gate_audit_sha256: sha256Json(gateAudit ?? null),
    public_gate_audit_generated_at: gateAudit?.generated_at ?? null,
    manual_asset_manifest_sha256: sha256Json(assetManifest ?? null),
    manual_asset_manifest_generated_at: assetManifest?.generated_at ?? null,
    release_candidate_audit_sha256: sha256Json(releaseAudit ?? null),
    release_candidate_audit_generated_at: releaseAudit?.generated_at ?? null,
    current_20year_council_sha256: sha256Json(currentCouncil ?? null),
    current_20year_council_generated_at: currentCouncil?.generated_at ?? null,
  };
}

const packet = await readJson(packetPath);
let markdownText = await readText(mdPacketPath);
const [manualStatus, gateAudit, assetManifest, releaseAudit, currentCouncil] = await Promise.all([
  readJson("docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json"),
  readJson("docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json"),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json"),
  readJson("docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json"),
  readJson("docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json"),
]);
const expectedFingerprint = reviewSourceFingerprint({ manualStatus, gateAudit, assetManifest, releaseAudit, currentCouncil });
if (selfTestStaleFingerprint) {
  packet.review_source_fingerprint = {
    ...(packet.review_source_fingerprint ?? {}),
    manual_public_test_status_sha256: "0".repeat(64),
  };
}
if (selfTestMissingExtraLensPolicy) {
  delete packet.expected_status_schema?.required_lenses;
  delete packet.expected_status_schema?.scores_exactly_required_lenses;
  packet.expected_status_schema.no_additional_lenses = false;
  packet.review_prompt = String(packet.review_prompt ?? "")
    .replace(/- `scores`는 위 6개 평가 렌즈를 각각 한 번씩만 포함해야 하며, 추가 렌즈나 별도 점수 섹션은 허용하지 않는다\.\n/u, "")
    .replace(/- 추가 렌즈가 있거나 6개 렌즈 외부에 P1\/critical\/blocker가 있으면 `all_lenses_98_plus=false`와 `public_go_status=hold_with_findings`로 둔다\.\n/u, "");
  markdownText = markdownText.replace(/- `scores`: 정확히 6개 필수 렌즈만 포함, 추가 렌즈 금지\n/u, "");
}
const evidenceExamples = packet.expected_status_schema?.scores?.[0]?.evidence ?? [];
const evidenceText = Array.isArray(evidenceExamples) ? evidenceExamples.join("\n") : String(evidenceExamples ?? "");
const promptText = packet.review_prompt ?? "";
const inputArtifacts = Array.isArray(packet.input_artifacts) ? packet.input_artifacts : [];
const fingerprint = packet.review_source_fingerprint ?? {};
const fingerprintMatchesCurrentSources = stableJson(fingerprint) === stableJson(expectedFingerprint);
const schemaRequiredLenses = packet.expected_status_schema?.required_lenses ?? [];
const exactLensPolicyPresent =
  Array.isArray(schemaRequiredLenses) &&
  stableJson(schemaRequiredLenses) === stableJson(requiredLenses) &&
  packet.expected_status_schema?.scores_exactly_required_lenses === "scores must contain exactly these 6 lenses once each" &&
  packet.expected_status_schema?.no_additional_lenses === true &&
  hasSignal(promptText, /scores.*6개 평가 렌즈.*각각 한 번씩만|추가 렌즈.*허용하지 않는다/) &&
  hasSignal(promptText, /추가 렌즈.*P1\/critical\/blocker/) &&
  hasSignal(markdownText, /정확히 6개 필수 렌즈만 포함, 추가 렌즈 금지/);

const automaticArtifactSignal = /PART1_(PUBLIC_TEST_GATE_AUDIT|RELEASE_CANDIDATE_FRESHNESS_AUDIT|GEMINI_DIRECTOR_EVIDENCE_AUDIT|COMPLETION_PATH_AUDIT|DIRECTOR_98_POST_POLISH_STATUS|GOAL_COMPLETION_AUDIT|98_COMPLETION_EVIDENCE_AUDIT)|AUTO-001/i;
const currentCouncilArtifactSignal =
  /PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW|current 20-year|20-year council|20년차.*현재.*98|감독단.*현재.*98/i;
const ttsArtifactSignal = /PART1_(MANUAL_PUBLIC_TEST_STATUS|TTS_20LINE_AUDIO_READINESS|MANUAL_EVIDENCE_PACKET)|MANUAL-001|TTS_20LINE/i;
const mobileArtifactSignal = /PART1_(MANUAL_EVIDENCE_ASSET_MANIFEST|MANUAL_EVIDENCE_ASSET_AUDIT|MANUAL_PUBLIC_TEST_STATUS|PUBLIC_TEST_GATE_AUDIT)|MANUAL-003|SHA-?256|docs\/ops\/manual-evidence-assets\//i;

const readyPreconditionsAgree =
  packet.ready_for_post_manual_review ===
  Boolean(
    packet.gate_status?.public_test_ready === true &&
      packet.release_status?.candidate_fresh === true &&
      packet.release_status?.release_go_allowed === true &&
      /decision=go/.test(packet.manual_status_summary),
  );

const requiredArtifacts = [
  "docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json",
  "docs/ops/PART1_GOAL_COMPLETION_AUDIT.json",
  "docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json",
  "docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json",
  "docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json",
  "docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS_TEMPLATE.json",
  "docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json",
  "docs/ops/PART1_RELEASE_CANDIDATE_MANIFEST.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
];

const checks = [
  check(
    "REVIEW-PACKET-001",
    "리뷰 패킷 schema와 출력 대상이 안정적이다.",
    packet.schema === "donggrol.part1.post_manual_98_review_packet.v2" &&
      packet.output_artifact === "docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json" &&
      packet.status_template_artifact === "docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS_TEMPLATE.json",
    `schema=${packet.schema}, output=${packet.output_artifact}, template=${packet.status_template_artifact}`,
    packetPath,
  ),
  check(
    "REVIEW-PACKET-002",
    "기대 상태 schema가 산출물 기반 자동, TTS, 모바일 증거 예시를 요구한다.",
    hasSignal(evidenceText, automaticArtifactSignal) &&
      hasSignal(evidenceText, currentCouncilArtifactSignal) &&
      hasSignal(evidenceText, ttsArtifactSignal) &&
      hasSignal(evidenceText, mobileArtifactSignal),
    evidenceText.replaceAll("\n", " / "),
    packetPath,
  ),
  check(
    "REVIEW-PACKET-003",
    "리뷰 프롬프트가 구체 산출물 없는 점수 주장만으로 통과하지 말라고 요구한다.",
    hasSignal(promptText, /점수 주장|좋은 말|구체 참조/) &&
      hasSignal(promptText, automaticArtifactSignal) &&
      hasSignal(promptText, currentCouncilArtifactSignal) &&
      hasSignal(promptText, ttsArtifactSignal) &&
      hasSignal(promptText, mobileArtifactSignal),
    `promptLength=${promptText.length}, concreteSignals=${[
      hasSignal(promptText, automaticArtifactSignal),
      hasSignal(promptText, currentCouncilArtifactSignal),
      hasSignal(promptText, ttsArtifactSignal),
      hasSignal(promptText, mobileArtifactSignal),
    ].join("/")}`,
    packetPath,
  ),
  check(
    "REVIEW-PACKET-004",
    "입력 산출물이 수동 증거 후 리뷰에 필요한 게이트, 수동 상태, 템플릿, release freshness, 자산 manifest를 포함한다.",
    requiredArtifacts.every((artifact) => inputArtifacts.includes(artifact)),
    `required=${requiredArtifacts.length}, present=${requiredArtifacts.filter((artifact) => inputArtifacts.includes(artifact)).length}`,
    packetPath,
    requiredArtifacts.filter((artifact) => !inputArtifacts.includes(artifact)),
  ),
  check(
    "REVIEW-PACKET-005",
    "ready_for_post_manual_review가 수동 상태, 공개 테스트 게이트, release readiness 상태와 일치한다.",
    readyPreconditionsAgree,
    `ready=${packet.ready_for_post_manual_review}, manual=${packet.manual_status_summary}, publicGate=${packet.gate_status?.public_test_ready}, releaseFresh=${packet.release_status?.candidate_fresh}, releaseGo=${packet.release_status?.release_go_allowed}`,
    packetPath,
  ),
  check(
    "REVIEW-PACKET-006",
    "markdown 패킷이 사람/Gemini 리뷰어에게 같은 구체 증거 기대치를 전달한다.",
    hasSignal(markdownText, /PART1_PUBLIC_TEST_GATE_AUDIT|AUTO-001/) &&
      hasSignal(markdownText, currentCouncilArtifactSignal) &&
      hasSignal(markdownText, /PART1_MANUAL_PUBLIC_TEST_STATUS|MANUAL-001/) &&
      hasSignal(markdownText, /PART1_MANUAL_EVIDENCE_ASSET_MANIFEST|MANUAL-003|SHA-?256/),
    `markdownLength=${markdownText.length}`,
    mdPacketPath,
  ),
  check(
    "REVIEW-PACKET-007",
    "리뷰 패킷이 최종 수동 증거 후 리뷰를 현재 수동 상태, 공개 게이트, 자산 manifest, release audit 지문에 묶는다.",
    typeof fingerprint.manual_public_test_status_sha256 === "string" &&
      /^[a-f0-9]{64}$/iu.test(fingerprint.manual_public_test_status_sha256) &&
      typeof fingerprint.public_gate_audit_sha256 === "string" &&
      /^[a-f0-9]{64}$/iu.test(fingerprint.public_gate_audit_sha256) &&
      typeof fingerprint.manual_asset_manifest_sha256 === "string" &&
      /^[a-f0-9]{64}$/iu.test(fingerprint.manual_asset_manifest_sha256) &&
      typeof fingerprint.release_candidate_audit_sha256 === "string" &&
      /^[a-f0-9]{64}$/iu.test(fingerprint.release_candidate_audit_sha256) &&
      typeof fingerprint.current_20year_council_sha256 === "string" &&
      /^[a-f0-9]{64}$/iu.test(fingerprint.current_20year_council_sha256) &&
      packet.expected_status_schema?.review_source_fingerprint === "copy exactly from this packet's review_source_fingerprint" &&
      hasSignal(promptText, /review_source_fingerprint/) &&
      hasSignal(markdownText, /리뷰 증거 지문|review_source_fingerprint/),
    `manual=${fingerprint.manual_public_test_status_sha256 ? "sha256" : "missing"}, gate=${fingerprint.public_gate_audit_sha256 ? "sha256" : "missing"}, asset=${fingerprint.manual_asset_manifest_sha256 ? "sha256" : "missing"}, release=${fingerprint.release_candidate_audit_sha256 ? "sha256" : "missing"}, council=${fingerprint.current_20year_council_sha256 ? "sha256" : "missing"}`,
    packetPath,
  ),
  check(
    "REVIEW-PACKET-008",
    "review_source_fingerprint는 현재 수동 상태, 공개 테스트 게이트, 자산 manifest, release audit, 20년차 감독단 산출물을 다시 계산한 값과 정확히 일치해야 한다.",
    fingerprintMatchesCurrentSources,
    `matches_current_sources=${fingerprintMatchesCurrentSources}, expectedManual=${expectedFingerprint.manual_public_test_status_sha256.slice(0, 12)}, packetManual=${String(fingerprint.manual_public_test_status_sha256 ?? "missing").slice(0, 12)}`,
    packetPath,
    fingerprintMatchesCurrentSources ? [] : ["review_source_fingerprint does not match current source artifacts"],
  ),
  check(
    "REVIEW-PACKET-009",
    "리뷰 패킷은 사후 98+ 상태가 정확히 6개 필수 렌즈만 포함하고 추가 렌즈/P1 은폐를 허용하지 않도록 요구한다.",
    exactLensPolicyPresent,
    `schemaRequired=${Array.isArray(schemaRequiredLenses) ? schemaRequiredLenses.length : "missing"}, noAdditional=${packet.expected_status_schema?.no_additional_lenses}, promptPolicy=${hasSignal(promptText, /추가 렌즈/)}, markdownPolicy=${hasSignal(markdownText, /추가 렌즈 금지/)}`,
    packetPath,
    exactLensPolicyPresent ? [] : ["exact six-lens/no-additional-lens policy is missing from packet schema, prompt, or markdown"],
  ),
];

const report = {
  schema: "donggrol.part1.post_manual_98_review_packet_audit.v1",
  generated_at: new Date().toISOString(),
  pass: checks.every((item) => item.status === "pass"),
  ready_for_post_manual_review: packet.ready_for_post_manual_review === true,
  packet: packetPath,
  markdown_packet: mdPacketPath,
  checks,
};

function markdown() {
  return [
    "# Part 1 수동 증거 후 98+ 리뷰 패킷 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 통과: ${report.pass}`,
    `- 수동 증거 후 리뷰 가능: ${report.ready_for_post_manual_review}`,
    `- 패킷: \`${report.packet}\``,
    "",
    "## 검사 항목",
    "",
    "| ID | 상태 | 요구사항 | 증거 |",
    "|---|---|---|---|",
    ...checks.map((item) => `| ${item.id} | ${item.status === "pass" ? "통과 (pass)" : "실패 (fail)"} | ${item.requirement} | ${item.evidence.replaceAll("|", "/")} |`),
    "",
    "## 판정",
    "",
    report.pass
      ? "- 리뷰 패킷은 verifier 계약과 같은 증거 강도를 요구한다. 아직 실제 수동 증거가 없으면 리뷰 가능 상태는 false로 유지된다."
      : "- 리뷰 패킷이 verifier 계약보다 느슨하다. 수동 증거 후 98+ 재평가 전에 수정이 필요하다.",
    "",
  ].join("\n");
}

if (selfTestStaleFingerprint || selfTestMissingExtraLensPolicy) {
  const staleFingerprintRejected = checks.some((item) => item.id === "REVIEW-PACKET-008" && item.status === "fail");
  const missingExtraLensPolicyRejected = checks.some((item) => item.id === "REVIEW-PACKET-009" && item.status === "fail");
  const expectedRejected = selfTestStaleFingerprint ? staleFingerprintRejected : missingExtraLensPolicyRejected;
  console.log(
    JSON.stringify(
      {
        expected_rejected: expectedRejected,
        pass: expectedRejected,
        rejected_check: selfTestStaleFingerprint ? "REVIEW-PACKET-008" : "REVIEW-PACKET-009",
        json: null,
        markdown: null,
      },
      null,
      2,
    ),
  );
  process.exitCode = expectedRejected ? 0 : 1;
} else {
await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, markdown(), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      checks: checks.length,
      failed: checks.filter((item) => item.status !== "pass").length,
      ready_for_post_manual_review: report.ready_for_post_manual_review,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
}
