import { mkdir, readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_DIRECTOR_98_POST_MANUAL_STATUS_TEMPLATE.json");
const mdOutput = path.join(outputDir, "PART1_DIRECTOR_98_POST_MANUAL_STATUS_TEMPLATE.md");

async function readJson(relativePath, fallback = null) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function parseLastJson(text) {
  const trimmed = String(text ?? "").trim();
  if (!trimmed) return null;
  const start = trimmed.lastIndexOf("\n{");
  const jsonText = start >= 0 ? trimmed.slice(start + 1) : trimmed;
  return JSON.parse(jsonText);
}

function runContract() {
  const result = spawnSync(process.execPath, ["scripts/verify-part1-post-manual-98-status.mjs", "--contract"], {
    cwd: root,
    encoding: "utf8",
    shell: false,
  });
  return {
    exit_code: typeof result.status === "number" ? result.status : 1,
    parsed: result.status === 0 ? parseLastJson(result.stdout) : null,
  };
}

function gate(status, id) {
  return status?.gates?.find((item) => item.id === id) ?? null;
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

function evidencePlaceholders(lens) {
  return [
    `현재 20년차 감독단 근거: docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json, lens=${lens}`,
    `자동 QA/게이트 근거: docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.json, lens=${lens}`,
    "사람 TTS/audio 청취 근거: MANUAL-001 평균 점수, critical defect 0, 청취 담당자 기록",
    "실제 모바일/audio 근거: MANUAL-003 실제 기기 360-430px, 첫 3분 점수, audio unlock, screenshot/video SHA-256",
  ];
}

const contractRun = runContract();
if (contractRun.exit_code !== 0 || !contractRun.parsed) {
  throw new Error("post-manual status contract is unavailable");
}

const [manualStatus, gateAudit, releaseAudit, packet, assetManifest, currentCouncil] = await Promise.all([
  readJson("docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json"),
  readJson("docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json"),
  readJson("docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json"),
  readJson("docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.json"),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json"),
  readJson("docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json"),
]);

const manualReady = Boolean(
  manualStatus?.decision === "go" &&
    manualStatus?.public_test_ready === true &&
    ["MANUAL-001", "MANUAL-002", "MANUAL-003"].every((id) => gate(manualStatus, id)?.status === "pass"),
);
const publicGateReady = gateAudit?.public_test_ready === true;
const releaseReady = releaseAudit?.candidate_fresh === true && releaseAudit?.release_go_allowed === true;
const requiredLenses = contractRun.parsed.required_lenses ?? [];
const currentReviewSourceFingerprint = reviewSourceFingerprint({
  manualStatus,
  gateAudit,
  assetManifest,
  releaseAudit,
  currentCouncil,
});

const statusTemplate = {
  schema: "donggrol.part1.director_98_post_manual_status.v1",
  generated_at: "REPLACE_WITH_CURRENT_ISO_TIMESTAMP_AFTER_MANUAL_AND_GATE_AUDITS",
  review_source_fingerprint: currentReviewSourceFingerprint,
  public_go_status: "hold_with_findings",
  all_lenses_98_plus: false,
  release_go_allowed: false,
  required_lenses: requiredLenses,
  scores_exactly_required_lenses: "scores must contain exactly these 6 lenses once each",
  no_additional_lenses: true,
  scores: requiredLenses.map((lens) => ({
    lens,
    flash_score: null,
    pro_score: null,
    is_98_plus: false,
    evidence: evidencePlaceholders(lens),
    findings: ["REPLACE_OR_REMOVE: unresolved finding, if any"],
  })),
  p1_findings: ["REPLACE_OR_EMPTY_ARRAY"],
  p2_findings: [],
  required_follow_up: ["REPLACE_OR_EMPTY_ARRAY"],
};

const report = {
  schema: "donggrol.part1.director_98_post_manual_status_template.v1",
  generated_at: new Date().toISOString(),
  template_only: true,
  must_not_be_used_as_status: true,
  target_output_artifact: "docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json",
  current_readiness: {
    manual_ready: manualReady,
    public_gate_ready: publicGateReady,
    release_ready: releaseReady,
    review_packet_ready: packet?.ready_for_post_manual_review === true,
  },
  contract: {
    input_schema: contractRun.parsed.input_schema,
    audit_schema: contractRun.parsed.audit_schema,
    required_lenses: requiredLenses,
    score_contract: contractRun.parsed.score_contract,
    preconditions: contractRun.parsed.preconditions,
  },
  status_template: statusTemplate,
  fill_rules_ko: [
    "각 렌즈 evidence에는 현재 20년차 감독단 98+ 산출물 `PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json` 참조가 있어야 한다.",
    "이 파일은 템플릿이다. 그대로 status 파일로 복사해도 검증을 통과하지 않는다.",
    "실제 수동 증거 import, public gate, release freshness가 모두 최신인 뒤 generated_at을 새로 넣는다.",
    "review_source_fingerprint는 현재 manual status, public gate, asset manifest, release audit에 묶여 있으므로 증거를 다시 만들면 템플릿도 다시 만든다.",
    "모든 렌즈는 Flash/Pro 각각 98 이상이어야 하며 P1/critical/blocker finding이 없어야 한다.",
    "scores는 정확히 6개 필수 렌즈를 각각 한 번씩만 포함해야 하며 추가 렌즈나 별도 점수 섹션은 허용하지 않는다.",
    "각 렌즈 evidence에는 자동 QA/게이트, 사람 TTS/audio 청취, 실제 모바일/audio 증거가 모두 들어가야 한다.",
    "조금이라도 불확실하면 public_go_status는 hold_with_findings, all_lenses_98_plus는 false로 둔다.",
  ],
};

function markdown() {
  return [
    "# Part 1 Post-Manual 98+ Status Template",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 대상 출력: \`${report.target_output_artifact}\``,
    `- 템플릿 전용: ${report.template_only}`,
    `- 현재 수동 증거 준비: ${report.current_readiness.manual_ready}`,
    `- 현재 public gate 준비: ${report.current_readiness.public_gate_ready}`,
    `- 현재 release 준비: ${report.current_readiness.release_ready}`,
    "",
    "## 작성 규칙",
    "",
    ...report.fill_rules_ko.map((item) => `- ${item}`),
    "",
    "## 요구 렌즈",
    "",
    ...requiredLenses.map((lens) => `- ${lens}`),
    "",
    "## 템플릿 JSON",
    "",
    "```json",
    JSON.stringify(statusTemplate, null, 2),
    "```",
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, markdown(), "utf8");

console.log(
  JSON.stringify(
    {
      schema: report.schema,
      template_only: report.template_only,
      target_output_artifact: report.target_output_artifact,
      required_lenses: requiredLenses.length,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);
