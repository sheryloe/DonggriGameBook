import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_POST_MANUAL_98_REVIEW_PACKET.json");
const mdOutput = path.join(outputDir, "PART1_POST_MANUAL_98_REVIEW_PACKET.md");
const templateArtifact = "docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS_TEMPLATE.json";
const requiredLenses = [
  "executive_game_director",
  "narrative_storyline_director",
  "systems_gameplay_director",
  "ux_mobile_director",
  "release_qa_director",
  "gemini_technical_reviewer",
];

async function readJson(relativePath, fallback = null) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function gate(status, id) {
  return status?.gates?.find((item) => item.id === id) ?? null;
}

function gateSummary(status) {
  if (!status) return "missing";
  const gates = Array.isArray(status.gates) ? status.gates.map((item) => `${item.id}:${item.status}`).join(", ") : "no gates";
  return `decision=${status.decision}, public_test_ready=${status.public_test_ready}, manual=${gates}`;
}

function releaseSummary(audit) {
  if (!audit) return "missing";
  return [
    `candidate_fresh=${audit.candidate_fresh}`,
    `core_files_fresh=${audit.core_files_fresh}`,
    `head_fresh=${audit.head_fresh}`,
    `git_status_fresh=${audit.git_status_fresh}`,
    `release_go_allowed=${audit.release_go_allowed}`,
  ].join(", ");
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

function expectedStatusSchema() {
  return {
    schema: "donggrol.part1.director_98_post_manual_status.v1",
    generated_at: "ISO-8601 timestamp",
    review_source_fingerprint: "copy exactly from this packet's review_source_fingerprint",
    public_go_status: "all_lenses_98_plus_confirmed | hold_with_findings",
    all_lenses_98_plus: true,
    release_go_allowed: true,
    required_lenses: requiredLenses,
    scores_exactly_required_lenses: "scores must contain exactly these 6 lenses once each",
    no_additional_lenses: true,
    scores: [
      {
        lens: "executive_game_director",
        flash_score: 98,
        pro_score: 98,
        is_98_plus: true,
        evidence: [
          "현재 20년차 감독단 산출물 docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json",
          "자동 QA/게이트 산출물: docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json 또는 AUTO-001",
          "사람 TTS 청취 산출물: docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json 또는 MANUAL-001",
          "실제 모바일/audio 산출물: docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json, MANUAL-003, screenshot/video SHA-256",
        ],
        findings: [],
      },
    ],
    p1_findings: [],
    p2_findings: [],
    required_follow_up: [],
  };
}

function reviewPrompt(packet) {
  return [
    "각 렌즈 evidence는 현재 20년차 감독단 98+ 산출물 `PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json`을 구체 참조로 포함해야 한다.",
    "DonggrolGameBook Part 1 CH01~CH05를 수동 증거 후 공개 테스트 GO 직전 관점으로 재평가한다.",
    "목표는 모든 렌즈 98점 이상이다. 자동 점수만으로 GO를 선언하지 않는다.",
    "",
    "평가 렌즈:",
    "- executive_game_director",
    "- narrative_storyline_director",
    "- systems_gameplay_director",
    "- ux_mobile_director",
    "- release_qa_director",
    "- gemini_technical_reviewer",
    "",
    "필수 전제:",
    "- `scores`는 위 6개 평가 렌즈를 각각 한 번씩만 포함해야 하며, 추가 렌즈나 별도 점수 섹션은 허용하지 않는다.",
    "- MANUAL-001은 TTS 20-line 사람 청취 20/20 채점, 평균 90/100 이상, critical defect 0이어야 한다.",
    "- MANUAL-002는 TTS 재생성 후보 선택 또는 명시적 waiver가 있어야 한다.",
    "- MANUAL-003은 실제 모바일 360-430px, 첫 3분 90/100 이상, audio unlock pass, GO 판정, test_started_at, audio_unlock_observed_at, screenshot/video SHA-256 중 1개 이상이 있어야 한다.",
    "- RELEASE-002는 release candidate freshness가 최신이어야 한다.",
    "- `npm run qa:part1:gates` 결과가 `public_test_ready=true`여야 한다.",
    "- 수동 증거 후 상태의 `generated_at`은 현재 수동 상태와 공개 테스트 게이트 감사보다 늦어야 한다.",
    "- 수동 증거 후 상태의 `review_source_fingerprint`는 이 패킷의 `review_source_fingerprint`와 정확히 같아야 한다.",
    "- 수동 증거 후 상태는 `release_go_allowed=true`를 명시해야 한다.",
    "- 각 렌즈의 evidence는 자동 QA/게이트 근거, 사람 TTS 청취 근거, 실제 모바일/audio 근거를 모두 포함해야 한다.",
    "- 각 evidence는 좋은 말이나 점수 주장만 적으면 안 되며, `PART1_*` 산출물, `AUTO-001`, `MANUAL-001`, `MANUAL-003`, 또는 SHA-256 파일 해시처럼 verifier가 확인할 수 있는 구체 참조를 포함해야 한다.",
    "",
    "판정 규칙:",
    "- 위 전제 중 하나라도 빠지면 UX/mobile/audio와 release/QA 렌즈를 98+로 확정하지 않는다.",
    "- P1 finding이 하나라도 있거나 어떤 렌즈가 98 미만이면 `all_lenses_98_plus=false`와 `public_go_status=hold_with_findings`로 둔다.",
    "- 추가 렌즈가 있거나 6개 렌즈 외부에 P1/critical/blocker가 있으면 `all_lenses_98_plus=false`와 `public_go_status=hold_with_findings`로 둔다.",
    "- 모든 렌즈가 98+이고 P1 0이며 수동 증거가 모두 통과한 경우에만 `public_go_status=all_lenses_98_plus_confirmed`를 허용한다.",
    "",
    "참조 상태:",
    `- 수동 상태: ${packet.manual_status_summary}`,
    `- 공개 테스트 게이트 상태: ${packet.gate_status.overall_status}, public_test_ready=${packet.gate_status.public_test_ready}`,
    `- 목표 상태: goal_achieved=${packet.goal_status.goal_achieved}, public_test_ready=${packet.goal_status.public_test_ready}`,
    `- 릴리스 상태: ${packet.release_status.summary}`,
    `- 현재 20년차 감독단: average=${packet.current_council_status.average}, min=${packet.current_council_status.min}, all_lenses_98_plus=${packet.current_council_status.all_lenses_98_plus}`,
    `- review_source_fingerprint: ${JSON.stringify(packet.review_source_fingerprint)}`,
    "",
    `출력은 \`docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json\`에 저장 가능한 JSON 구조와 짧은 한국어 판정 요약으로 작성한다. 작성 시작점은 \`${templateArtifact}\`이다.`,
  ].join("\n");
}

function markdown(packet) {
  return [
    "# Part 1 수동 증거 후 98+ 리뷰 패킷",
    "",
    `- 생성 시각: ${packet.generated_at}`,
    `- 수동 상태: ${packet.manual_status_summary}`,
    `- 릴리스 후보 상태: ${packet.release_status.summary}`,
    `- 수동 증거 후 리뷰 가능: ${packet.ready_for_post_manual_review ? "예" : "아니오"}`,
    `- 리뷰 증거 지문: \`${packet.review_source_fingerprint.manual_public_test_status_sha256.slice(0, 12)}...\` / \`${packet.review_source_fingerprint.public_gate_audit_sha256.slice(0, 12)}...\` / \`${packet.review_source_fingerprint.manual_asset_manifest_sha256.slice(0, 12)}...\``,
    "",
    "## 목적",
    "",
    "사람 TTS 청취와 실제 모바일/audio 증거가 입력된 뒤 Gemini Flash/Pro 또는 20년차 게임 감독의 재평가를 실행하기 위한 입력 패킷이다.",
    "이 파일 자체는 리뷰 입력물이며 98+ 달성이나 공개 테스트 GO를 선언하지 않는다.",
    "",
    "## 실행 조건",
    "",
    "- `MANUAL-001`: TTS 20-line 사람 청취 평균 90+ 및 critical defect 0",
    "- `MANUAL-002`: 재생성 후보 선택 또는 명시적 waiver",
    "- `MANUAL-003`: 실제 모바일 360-430px, 첫 3분 90+, audio unlock pass, 실제 기기 시각과 screenshot/video SHA-256 증거",
    "- `RELEASE-002`: release candidate freshness 최신",
    "- `review_source_fingerprint`: 수동 상태, 공개 테스트 게이트, 자산 manifest, release audit의 현재 해시와 일치",
    "- `npm run qa:part1:gates`: `public_test_ready=true`",
    "- `scores`: 정확히 6개 필수 렌즈만 포함, 추가 렌즈 금지",
    "- 각 렌즈 evidence: `PART1_*` 산출물, `AUTO-001`, `MANUAL-001`, `MANUAL-003`, 또는 SHA-256 해시 참조 포함",
    "",
    "## Gemini/감독단 요청 프롬프트",
    "",
    "```text",
    packet.review_prompt,
    "```",
    "",
    "## 기대 출력 JSON",
    "",
    "```json",
    JSON.stringify(packet.expected_status_schema, null, 2),
    "```",
    "",
    "## 상태 템플릿",
    "",
    `- \`${packet.status_template_artifact}\``,
    "",
    "## 참조 산출물",
    "",
    ...packet.input_artifacts.map((item) => `- ${item}`),
    "",
  ].join("\n");
}

const [
  manualStatus,
  gateAudit,
  goalAudit,
  directorStatus,
  importAudit,
  releaseAudit,
  releaseManifest,
  assetManifest,
  currentCouncil,
] = await Promise.all([
  readJson("docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json"),
  readJson("docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json"),
  readJson("docs/ops/PART1_GOAL_COMPLETION_AUDIT.json"),
  readJson("docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json"),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_IMPORT_AUDIT.json", null),
  readJson("docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json", null),
  readJson("docs/ops/PART1_RELEASE_CANDIDATE_MANIFEST.json", null),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json", null),
  readJson("docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json", null),
]);

const manualReady = Boolean(
  manualStatus?.decision === "go" &&
    manualStatus?.public_test_ready === true &&
    ["MANUAL-001", "MANUAL-002", "MANUAL-003"].every((id) => gate(manualStatus, id)?.status === "pass"),
);
const publicGateReady = gateAudit?.public_test_ready === true;
const releaseFresh = releaseAudit?.candidate_fresh === true && releaseAudit?.release_go_allowed === true;
const readyForPostManualReview = manualReady && publicGateReady && releaseFresh;

const packet = {
  schema: "donggrol.part1.post_manual_98_review_packet.v2",
  generated_at: new Date().toISOString(),
  ready_for_post_manual_review: readyForPostManualReview,
  manual_status_summary: gateSummary(manualStatus),
  review_source_fingerprint: reviewSourceFingerprint({ manualStatus, gateAudit, assetManifest, releaseAudit, currentCouncil }),
  gate_status: {
    overall_status: gateAudit?.overall_status ?? "missing",
    public_test_ready: gateAudit?.public_test_ready ?? false,
    release_go_pass: gateAudit?.release_go_pass ?? false,
  },
  goal_status: {
    goal_achieved: goalAudit?.goal_achieved ?? false,
    public_test_ready: goalAudit?.public_test_ready ?? false,
    automation_valid: goalAudit?.automation_valid ?? false,
  },
  release_status: {
    summary: releaseSummary(releaseAudit),
    candidate_fresh: releaseAudit?.candidate_fresh ?? false,
    release_go_allowed: releaseAudit?.release_go_allowed ?? false,
    manifest_generated_at: releaseManifest?.generated_at ?? null,
  },
  existing_director_status: {
    public_go_status: directorStatus?.public_go_status ?? "missing",
    manual_likely_98_path: directorStatus?.manual_gate_v2?.gemini_pro_manual_gate_v2 ?? null,
  },
  current_council_status: {
    average: currentCouncil?.council_average ?? null,
    min: currentCouncil?.min_council_score ?? null,
    all_lenses_98_plus: currentCouncil?.internal_all_lenses_98_plus ?? false,
    public_go_proven: currentCouncil?.public_go_proven ?? null,
  },
  import_audit_status: importAudit
    ? {
        public_test_ready: importAudit.validation?.public_test_ready ?? false,
        errors: importAudit.validation?.errors?.length ?? 0,
        warnings: importAudit.validation?.warnings?.length ?? 0,
      }
    : null,
  expected_status_schema: expectedStatusSchema(),
  output_artifact: "docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json",
  status_template_artifact: templateArtifact,
  input_artifacts: [
    "docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json",
    "docs/ops/PART1_GOAL_COMPLETION_AUDIT.json",
    "docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json",
    "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json",
    "docs/ops/PART1_MANUAL_EVIDENCE_IMPORT_AUDIT.json",
    "docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json",
    "docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json",
    templateArtifact,
    "docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json",
    "docs/ops/PART1_RELEASE_CANDIDATE_MANIFEST.json",
    "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
  ],
};

packet.review_prompt = reviewPrompt(packet);

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(packet, null, 2)}\n`, "utf8");
await writeFile(mdOutput, markdown(packet), "utf8");

console.log(
  JSON.stringify(
    {
      schema: packet.schema,
      ready_for_post_manual_review: packet.ready_for_post_manual_review,
      output_artifact: packet.output_artifact,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);
