import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_KOREAN_OPS_TEXT_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_KOREAN_OPS_TEXT_AUDIT.md");
const selfTestMojibake = process.argv.includes("--self-test-mojibake");

const targetFiles = [
  "scripts/verify-part1-completion-path.mjs",
  "scripts/audit-part1-98-completion-evidence.mjs",
  "scripts/audit-part1-goal-blockers.mjs",
  "scripts/audit-part1-gemini-director-evidence.mjs",
  "scripts/audit-part1-gemini-usage-evidence.mjs",
  "scripts/audit-part1-evaluation-currentness.mjs",
  "scripts/audit-part1-goal-scope-coverage.mjs",
  "scripts/write-part1-98-goal-execution-board.mjs",
  "scripts/audit-part1-objective-requirements.mjs",
  "scripts/audit-part1-evidence-order.mjs",
  "scripts/audit-part1-manual-proof-readiness.mjs",
  "scripts/audit-part1-manual-evidence-assets.mjs",
  "scripts/audit-part1-manual-filled-template.mjs",
  "scripts/audit-part1-manual-evidence-importer-contract.mjs",
  "scripts/audit-part1-manual-evidence-packet.mjs",
  "scripts/audit-part1-tts-20line-readiness.mjs",
  "scripts/write-part1-manual-evidence-packet.mjs",
  "scripts/write-part1-manual-public-test-docs.mjs",
  "scripts/verify-part1-post-manual-98-status.mjs",
  "scripts/write-part1-post-manual-review-packet.mjs",
  "scripts/audit-part1-post-manual-review-packet.mjs",
  "scripts/verify-part1-release-candidate-freshness.mjs",
  "scripts/write-part1-director-98-internal-status.mjs",
  "scripts/audit-part1-korean-ops-text.mjs",
  "docs/ops/PART1_COMPLETION_PATH_AUDIT.json",
  "docs/ops/PART1_COMPLETION_PATH_AUDIT.md",
  "docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.json",
  "docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.md",
  "docs/ops/PART1_GOAL_BLOCKER_AUDIT.json",
  "docs/ops/PART1_GOAL_BLOCKER_AUDIT.md",
  "docs/ops/PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.json",
  "docs/ops/PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.md",
  "docs/ops/PART1_GEMINI_USAGE_EVIDENCE_AUDIT.json",
  "docs/ops/PART1_GEMINI_USAGE_EVIDENCE_AUDIT.md",
  "docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json",
  "docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.md",
  "docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json",
  "docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.md",
  "docs/ops/PART1_EVALUATION_CURRENTNESS_AUDIT.json",
  "docs/ops/PART1_EVALUATION_CURRENTNESS_AUDIT.md",
  "docs/ops/PART1_GOAL_SCOPE_COVERAGE_AUDIT.json",
  "docs/ops/PART1_GOAL_SCOPE_COVERAGE_AUDIT.md",
  "docs/ops/PART1_98_GOAL_EXECUTION_BOARD.json",
  "docs/ops/PART1_98_GOAL_EXECUTION_BOARD.md",
  "docs/ops/PART1_OBJECTIVE_REQUIREMENTS_AUDIT.json",
  "docs/ops/PART1_OBJECTIVE_REQUIREMENTS_AUDIT.md",
  "docs/ops/PART1_EVIDENCE_ORDER_AUDIT.json",
  "docs/ops/PART1_EVIDENCE_ORDER_AUDIT.md",
  "docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.json",
  "docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.md",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_AUDIT.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_AUDIT.md",
  "docs/ops/PART1_MANUAL_EVIDENCE_FILLED_TEMPLATE_AUDIT.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_FILLED_TEMPLATE_AUDIT.md",
  "docs/ops/PART1_MANUAL_EVIDENCE_IMPORTER_CONTRACT_AUDIT.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_IMPORTER_CONTRACT_AUDIT.md",
  "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html",
  "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.md",
  "docs/ops/PART1_MANUAL_EVIDENCE_PACKET_AUDIT.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_PACKET_AUDIT.md",
  "docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.md",
  "docs/ops/PART1_TTS_20LINE_LISTENING_TEMPLATE.md",
  "docs/ops/PART1_MANUAL_PUBLIC_TEST_CHECKLIST.md",
  "docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json",
  "docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json",
  "docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.md",
  "docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.json",
  "docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.md",
  "docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET_AUDIT.json",
  "docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET_AUDIT.md",
  "docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json",
  "docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.md",
  "docs/ops/PART1_KOREAN_OPS_TEXT_AUDIT.json",
  "docs/ops/PART1_KOREAN_OPS_TEXT_AUDIT.md",
];

const requiredSnippets = [
  ["docs/ops/PART1_COMPLETION_PATH_AUDIT.md", "Part 1 완료 경로 감사"],
  ["docs/ops/PART1_COMPLETION_PATH_AUDIT.md", "실제 목표 완료"],
  ["docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.md", "Part 1 98+ 완료 증거 감사"],
  ["docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.md", "공개 테스트 GO 허용"],
  ["docs/ops/PART1_GOAL_BLOCKER_AUDIT.md", "Part 1 목표 차단 조건 감사"],
  ["docs/ops/PART1_GOAL_BLOCKER_AUDIT.md", "남은 차단 조건"],
  ["docs/ops/PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.md", "Part 1 Gemini/감독단 증거 감사"],
  ["docs/ops/PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.md", "공개 테스트 GO 증명"],
  ["docs/ops/PART1_GEMINI_USAGE_EVIDENCE_AUDIT.md", "Part 1 Gemini 사용량 증거 감사"],
  ["docs/ops/PART1_GEMINI_USAGE_EVIDENCE_AUDIT.md", "공개 테스트 GO 허용"],
  ["docs/ops/PART1_GEMINI_USAGE_EVIDENCE_AUDIT.md", "공개 테스트 GO에는 실제 사람 TTS 청취"],
  ["docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.md", "Part 1 감독단 98+ 내부 상태"],
  ["docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.md", "공개 테스트 GO 증명"],
  ["docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.md", "Part 1 20년차 게임 감독단 현재 98+ 리뷰"],
  ["docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.md", "역사적 초기 리뷰"],
  ["docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.md", "공개 테스트 GO와 /goals 완료는 선언하지 않는다"],
  ["docs/ops/PART1_EVALUATION_CURRENTNESS_AUDIT.md", "Part 1 평가 최신성 감사"],
  ["docs/ops/PART1_EVALUATION_CURRENTNESS_AUDIT.md", "현재 권위 산출물"],
  ["docs/ops/PART1_EVALUATION_CURRENTNESS_AUDIT.md", "공개 테스트 GO 허용"],
  ["docs/ops/PART1_GOAL_SCOPE_COVERAGE_AUDIT.md", "Part 1 목표 범위 커버리지 감사"],
  ["docs/ops/PART1_GOAL_SCOPE_COVERAGE_AUDIT.md", "공개 테스트 GO 허용"],
  ["docs/ops/PART1_GOAL_SCOPE_COVERAGE_AUDIT.md", "same-next 체감 분기 문제"],
  ["docs/ops/PART1_98_GOAL_EXECUTION_BOARD.md", "Part 1 98+ 목표 실행판"],
  ["docs/ops/PART1_98_GOAL_EXECUTION_BOARD.md", "자동 98+ 완료"],
  ["docs/ops/PART1_98_GOAL_EXECUTION_BOARD.md", "공개 GO 완료"],
  ["docs/ops/PART1_98_GOAL_EXECUTION_BOARD.md", "외부 증거 필요"],
  ["docs/ops/PART1_98_GOAL_EXECUTION_BOARD.json", "automatic_done"],
  ["docs/ops/PART1_98_GOAL_EXECUTION_BOARD.json", "public_go_done"],
  ["docs/ops/PART1_98_GOAL_EXECUTION_BOARD.json", "TTS 20-line 사람 청취"],
  ["docs/ops/PART1_98_GOAL_EXECUTION_BOARD.json", "실제 모바일 390px"],
  ["docs/ops/PART1_OBJECTIVE_REQUIREMENTS_AUDIT.md", "Part 1 목표 요구사항 감사"],
  ["docs/ops/PART1_OBJECTIVE_REQUIREMENTS_AUDIT.md", "실제 완료 증명"],
  ["docs/ops/PART1_OBJECTIVE_REQUIREMENTS_AUDIT.md", "외부 증거 대기"],
  ["docs/ops/PART1_EVIDENCE_ORDER_AUDIT.md", "Part 1 증거 순서 감사"],
  ["docs/ops/PART1_EVIDENCE_ORDER_AUDIT.md", "평가"],
  ["docs/ops/PART1_EVIDENCE_ORDER_AUDIT.md", "실패"],
  ["docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.md", "Part 1 수동 증거 준비도 감사"],
  ["docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.md", "공개 테스트 GO 증명"],
  ["docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.md", "필수 수동 게이트"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_ASSET_AUDIT.md", "Part 1 수동 모바일 증거 파일 감사"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_ASSET_AUDIT.md", "공개 테스트 GO 허용"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_ASSET_AUDIT.md", "다음 단계"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_FILLED_TEMPLATE_AUDIT.md", "Part 1 수동 증거 입력 템플릿 감사"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_FILLED_TEMPLATE_AUDIT.md", "공개 테스트 GO 허용"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_IMPORTER_CONTRACT_AUDIT.md", "Part 1 수동 증거 Importer 계약 감사"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_IMPORTER_CONTRACT_AUDIT.md", "수동 증거를 만들지 않는다"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_IMPORTER_CONTRACT_AUDIT.md", "실제 GO는 여전히 사람이 채운 수동 증거와 asset hash가 들어온 뒤에만 가능하다"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_PACKET.md", "Part 1 수동 증거 패킷"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_PACKET.md", "공개 테스트 GO 증거가 아니다"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html", "Part 1 수동 증거 패킷"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html", "공개 테스트 GO 보류"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_PACKET_AUDIT.md", "Part 1 수동 증거 패킷 감사"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_PACKET_AUDIT.md", "입력 도구 준비 상태"],
  ["docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.md", "Part 1 TTS 20-line 오디오 준비도 감사"],
  ["docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.md", "사람 청취 점수로만 통과"],
  ["docs/ops/PART1_TTS_20LINE_LISTENING_TEMPLATE.md", "Part 1 TTS 20-line 사람 청취 템플릿"],
  ["docs/ops/PART1_TTS_20LINE_LISTENING_TEMPLATE.md", "공개 테스트 GO를 선언하지 않는다"],
  ["docs/ops/PART1_MANUAL_PUBLIC_TEST_CHECKLIST.md", "Part 1 수동 공개 테스트 체크리스트"],
  ["docs/ops/PART1_MANUAL_PUBLIC_TEST_CHECKLIST.md", "사람 청취와 실제 기기 평가 대기"],
  ["docs/ops/PART1_MANUAL_PUBLIC_TEST_CHECKLIST.md", "실제 기기 screenshot/video hash 기록"],
  ["docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json", "자동 게이트가 통과해도 사람 TTS 청취와 실제 기기 감각 평가가 기록되기 전에는 공개 테스트 GO를 선언하지 않는다"],
  ["docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json", "TTS 20-line 사람 청취 점수"],
  ["docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json", "실제 기기 390px 모바일 및 첫 3분 감각 확인"],
  ["docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.md", "Part 1 수동 증거 후 98+ 상태 감사"],
  ["docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.md", "아직 공개 테스트 GO가 아니다"],
  ["docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.md", "Part 1 수동 증거 후 98+ 리뷰 패킷"],
  ["docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.md", "이 파일 자체는 리뷰 입력물"],
  ["docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.md", "구체 참조를 포함해야 한다"],
  ["docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET_AUDIT.md", "Part 1 수동 증거 후 98+ 리뷰 패킷 감사"],
  ["docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET_AUDIT.md", "리뷰 프롬프트가 구체 산출물 없는 점수 주장만으로 통과하지 말라고 요구한다"],
  ["docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.md", "Part 1 릴리스 후보 최신성 감사"],
  ["docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.md", "공개 테스트 GO 허용"],
  ["docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.md", "오래된 증거 파일"],
];

const forbiddenSnippets = [
  ["docs/ops/PART1_COMPLETION_PATH_AUDIT.md", "Completion Path Audit"],
  ["docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.md", "Completion Evidence Audit"],
  ["docs/ops/PART1_GOAL_BLOCKER_AUDIT.md", "Blocker"],
  ["docs/ops/PART1_GEMINI_USAGE_EVIDENCE_AUDIT.md", "Gemini Usage Evidence Audit"],
  ["docs/ops/PART1_EVALUATION_CURRENTNESS_AUDIT.md", "Evaluation Currentness Audit"],
  ["docs/ops/PART1_GOAL_SCOPE_COVERAGE_AUDIT.md", "Goal Scope Coverage Audit"],
  ["docs/ops/PART1_OBJECTIVE_REQUIREMENTS_AUDIT.md", "Objective Requirements Audit"],
  ["docs/ops/PART1_EVIDENCE_ORDER_AUDIT.md", "Evidence Order Audit"],
  ["docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.md", "Manual Proof Readiness Audit"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_ASSET_AUDIT.md", "Manual Evidence Asset Audit"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_ASSET_AUDIT.md", "Checks"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_FILLED_TEMPLATE_AUDIT.md", "Manual Filled Template Audit"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_IMPORTER_CONTRACT_AUDIT.md", "Manual Evidence Importer Contract Audit"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_IMPORTER_CONTRACT_AUDIT.md", "Importer Contract Audit"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_IMPORTER_CONTRACT_AUDIT.md", "Checks"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_PACKET_AUDIT.md", "Manual Evidence Packet Audit"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_PACKET_AUDIT.md", "Checks"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_PACKET.md", "Manual Evidence Packet"],
  ["docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.md", "readiness 감사"],
  ["docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.md", "review required"],
  ["docs/ops/PART1_TTS_20LINE_LISTENING_TEMPLATE.md", "TTS 20-Line Human Listening Template"],
  ["docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json", "Automatic gates may pass"],
  ["docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json", "TTS 20-line human listening score"],
  ["docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json", "TTS regeneration candidate decision"],
  ["docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json", "Real-device 390px mobile and first-three-minute sensory check"],
  ["docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.md", "20-Year Game Director Current Review"],
  ["docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.md", "20-Year Game Director Council Review"],
  ["docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.md", "Post-manual 98 Status Audit"],
  ["docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.md", "Post Manual 98 Status Audit"],
  ["docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.md", "Post-manual Review Packet"],
  ["docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.md", "Post Manual Review Packet"],
  ["docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET_AUDIT.md", "Post-manual Review Packet Audit"],
  ["docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET_AUDIT.md", "Post Manual Review Packet Audit"],
  ["docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.md", "Release Candidate Freshness Audit"],
];

for (const file of [
  "docs/ops/PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.md",
  "docs/ops/PART1_GEMINI_USAGE_EVIDENCE_AUDIT.md",
  "docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.md",
  "docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.md",
  "docs/ops/PART1_EVALUATION_CURRENTNESS_AUDIT.md",
  "docs/ops/PART1_GOAL_SCOPE_COVERAGE_AUDIT.md",
  "docs/ops/PART1_OBJECTIVE_REQUIREMENTS_AUDIT.md",
  "docs/ops/PART1_EVIDENCE_ORDER_AUDIT.md",
  "docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.md",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_AUDIT.md",
  "docs/ops/PART1_MANUAL_EVIDENCE_FILLED_TEMPLATE_AUDIT.md",
  "docs/ops/PART1_MANUAL_EVIDENCE_IMPORTER_CONTRACT_AUDIT.md",
  "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.md",
  "docs/ops/PART1_MANUAL_EVIDENCE_PACKET_AUDIT.md",
  "docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.md",
  "docs/ops/PART1_TTS_20LINE_LISTENING_TEMPLATE.md",
  "docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.md",
  "docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.md",
  "docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET_AUDIT.md",
  "docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.md",
  "docs/ops/PART1_KOREAN_OPS_TEXT_AUDIT.md",
]) {
  forbiddenSnippets.push([file, "Release GO"]);
  forbiddenSnippets.push([file, "Public GO"]);
  forbiddenSnippets.push([file, "Public Test GO"]);
  forbiddenSnippets.push([file, "Post-manual"]);
  if (
    file !== "docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.md" &&
    file !== "docs/ops/PART1_KOREAN_OPS_TEXT_AUDIT.md"
  ) {
    forbiddenSnippets.push([file, "post-manual"]);
  }
  forbiddenSnippets.push([file, "hard gate"]);
}

const forbiddenPatterns = [
  ["docs/ops/PART1_COMPLETION_PATH_AUDIT.md", /\| (pass|tracked|fail) \|/u, "raw_table_status"],
  [
    "docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.md",
    /\| (pass|tracked|fail|proven|pending_external|missing_or_failed) \|/u,
    "raw_table_status",
  ],
  [
    "docs/ops/PART1_GOAL_BLOCKER_AUDIT.md",
    /\| (pass|tracked|fail|proven|pending_external|missing_or_failed) \|/u,
    "raw_table_status",
  ],
  ["docs/ops/PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.md", /\| (pass|tracked|fail) \|/u, "raw_table_status"],
  ["docs/ops/PART1_GEMINI_USAGE_EVIDENCE_AUDIT.md", /\| (pass|tracked|fail) \|/u, "raw_table_status"],
  ["docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.md", /\| (true|false|pass|tracked|fail) \|/u, "raw_table_status"],
  ["docs/ops/PART1_EVALUATION_CURRENTNESS_AUDIT.md", /\| (pass|tracked|fail) \|/u, "raw_table_status"],
  ["docs/ops/PART1_GOAL_SCOPE_COVERAGE_AUDIT.md", /\| (pass|tracked|fail) \|/u, "raw_table_status"],
  [
    "docs/ops/PART1_OBJECTIVE_REQUIREMENTS_AUDIT.md",
    /\| (proven|pending_external|missing_or_failed|missing) \|/u,
    "raw_table_status",
  ],
  ["docs/ops/PART1_EVIDENCE_ORDER_AUDIT.md", /\| (pass|tracked|fail) \|/u, "raw_table_status"],
  ["docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.md", /\| (pass|tracked|fail|pending|missing) \|/u, "raw_table_status"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_ASSET_AUDIT.md", /\| (pass|tracked|fail) \|/u, "raw_table_status"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_FILLED_TEMPLATE_AUDIT.md", /\| (true|false|pass|fail) \|/u, "raw_table_status"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_IMPORTER_CONTRACT_AUDIT.md", /\| (true|false|pass|fail|review|missing) \|/u, "raw_table_status"],
  ["docs/ops/PART1_MANUAL_EVIDENCE_PACKET_AUDIT.md", /\| (true|false|pass|fail|review|missing) \|/u, "raw_table_status"],
  ["docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.md", /\| (pass|review|fail|missing) \|/u, "raw_table_status"],
  ["docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.md", /\| (true|false|pass|fail|pending|missing) \|/u, "raw_table_status"],
  ["docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET_AUDIT.md", /\| (true|false|pass|fail|pending|missing) \|/u, "raw_table_status"],
];

const suspectLatin1Codes = new Set([0x00c2, 0x00c3, 0x00ea, 0x00eb, 0x00ec, 0x00ed, 0x00f0]);

function isSuspiciousKoreanMojibakeCodepoint(code) {
  return (
    code === 0xfffd ||
    suspectLatin1Codes.has(code) ||
    (code >= 0x4e00 && code <= 0x9fff) ||
    (code >= 0xf900 && code <= 0xfaff)
  );
}

async function readText(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

function lineAndColumn(text, index) {
  const prefix = text.slice(0, index);
  const lines = prefix.split(/\r?\n/u);
  return { line: lines.length, column: lines.at(-1).length + 1 };
}

function inspectText(relativePath, text) {
  const findings = [];
  for (let index = 0; index < text.length && findings.length < 30; index += 1) {
    const code = text.charCodeAt(index);
    if (isSuspiciousKoreanMojibakeCodepoint(code)) {
      findings.push({
        type: "suspect_mojibake_codepoint",
        code: `U+${code.toString(16).toUpperCase().padStart(4, "0")}`,
        ...lineAndColumn(text, index),
      });
    }
  }
  return { file: relativePath, bytes: Buffer.byteLength(text, "utf8"), findings };
}

function textStats(text) {
  const stats = {
    hangul: 0,
    cjk: 0,
    compatibility: 0,
    question_marks: 0,
    replacement: 0,
  };
  for (const char of String(text ?? "")) {
    const code = char.codePointAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) stats.hangul += 1;
    if (code >= 0x4e00 && code <= 0x9fff) stats.cjk += 1;
    if (code >= 0xf900 && code <= 0xfaff) stats.compatibility += 1;
    if (code === 0xfffd) stats.replacement += 1;
    if (char === "?") stats.question_marks += 1;
  }
  return stats;
}

function readableArtifactCheck(relativePath, text) {
  if (!relativePath.startsWith("docs/ops/") || !relativePath.endsWith(".md")) return null;
  const stats = textStats(text);
  const minHangul = 1;
  const pass =
    stats.hangul >= minHangul &&
    stats.cjk === 0 &&
    stats.compatibility === 0 &&
    stats.replacement === 0 &&
    stats.question_marks === 0;
  return {
    file: relativePath,
    pass,
    min_hangul: minHangul,
    ...stats,
  };
}

function markdownCell(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function passKo(value) {
  return value ? "통과 (pass)" : "실패 (fail)";
}

function displaySnippet(value) {
  return [...String(value ?? "")]
    .map((char) => `\\u${char.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}`)
    .join("");
}

if (selfTestMojibake) {
  const synthetic = String.fromCodePoint(
    0x50,
    0x61,
    0x72,
    0x74,
    0x20,
    0x31,
    0x20,
    0xf9dd,
    0x6028,
    0x20,
    0xac10,
    0xc0ac,
  );
  const inspected = inspectText("self-test-mojibake.md", synthetic);
  const expectedRejected = inspected.findings.length > 0;
  console.log(
    JSON.stringify(
      {
        expected_rejected: expectedRejected,
        pass: expectedRejected,
        findings: inspected.findings,
      },
      null,
      2,
    ),
  );
  if (!expectedRejected) process.exitCode = 1;
  process.exit();
}

const fileResults = [];
const fileText = new Map();
for (const file of targetFiles) {
  try {
    const text = await readText(file);
    fileText.set(file, text);
    fileResults.push(inspectText(file, text));
  } catch (error) {
    fileResults.push({ file, bytes: 0, findings: [{ type: "missing_file", message: error.message }] });
  }
}

const readabilityResults = [];
for (const [file, text] of fileText.entries()) {
  const result = readableArtifactCheck(file, text);
  if (result) readabilityResults.push(result);
}

const snippetResults = [];
for (const [file, snippet] of requiredSnippets) {
  const text = fileText.get(file) ?? (await readText(file).catch(() => ""));
  snippetResults.push({ file, snippet, pass: text.includes(snippet) });
}

const forbiddenResults = [];
for (const [file, snippet] of forbiddenSnippets) {
  const text = fileText.get(file) ?? (await readText(file).catch(() => ""));
  forbiddenResults.push({
    file,
    type: "forbidden_snippet",
    snippet: displaySnippet(snippet),
    pass: !text.includes(snippet),
  });
}
for (const [file, pattern, name] of forbiddenPatterns) {
  const text = fileText.get(file) ?? (await readText(file).catch(() => ""));
  const match = pattern.exec(text);
  forbiddenResults.push({
    file,
    type: name,
    pattern: displaySnippet(String(pattern)),
    pass: !match,
    sample: match ? displaySnippet(match[0]) : "",
  });
}

const failingFiles = fileResults.filter((item) => item.findings.length > 0);
const readabilityFailures = readabilityResults.filter((item) => !item.pass);
const missingSnippets = snippetResults.filter((item) => !item.pass);
const forbiddenHits = forbiddenResults.filter((item) => !item.pass);
const pass =
  failingFiles.length === 0 &&
  readabilityFailures.length === 0 &&
  missingSnippets.length === 0 &&
  forbiddenHits.length === 0;
const report = {
  schema: "donggrol.part1.korean_ops_text_audit.v4",
  generated_at: new Date().toISOString(),
  pass,
  summary_ko: pass
    ? "Part 1 운영 산출물은 한국어 우선 표기와 공개 테스트 GO 증거 경계 문구를 유지한다."
    : "Part 1 운영 산출물에 깨진 문자, 누락된 한국어 문구, 또는 영어 우선 표기가 있다.",
  summary: {
    files_checked: fileResults.length,
    files_with_findings: failingFiles.length,
    readable_markdown_files: readabilityResults.length,
    readability_failures: readabilityFailures.length,
    required_snippets: snippetResults.length,
    missing_snippets: missingSnippets.length,
    forbidden_checks: forbiddenResults.length,
    forbidden_hits: forbiddenHits.length,
  },
  file_results: fileResults,
  readability_results: readabilityResults,
  snippet_results: snippetResults,
  forbidden_results: forbiddenResults,
};

function markdown() {
  return [
    "# Part 1 한국어 운영 문구 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 통과: ${report.pass}`,
    `- 요약: ${report.summary_ko}`,
    `- 검사 파일: ${report.summary.files_checked}`,
    `- 문제 파일: ${report.summary.files_with_findings}`,
    `- 사람이 읽는 Markdown 품질 실패: ${report.summary.readability_failures}`,
    `- 필수 한국어 문구 누락: ${report.summary.missing_snippets}`,
    `- 영어 우선 표기 발견: ${report.summary.forbidden_hits}`,
    "",
    "## 파일 검사",
    "",
    "| 파일 | 발견 수 |",
    "|---|---:|",
    ...fileResults.map((item) => `| ${item.file} | ${item.findings.length} |`),
    "",
    "## Markdown 가독성",
    "",
    "| 파일 | 통과 | 한글 | 물음표 | 대체문자 | CJK | 호환문자 |",
    "|---|---|---:|---:|---:|---:|---:|",
    ...readabilityResults.map(
      (item) =>
        `| ${item.file} | ${passKo(item.pass)} | ${item.hangul} | ${item.question_marks} | ${item.replacement} | ${item.cjk} | ${item.compatibility} |`,
    ),
    "",
    "## 필수 문구",
    "",
    "| 파일 | 통과 | 문구 |",
    "|---|---|---|",
    ...snippetResults.map((item) => `| ${item.file} | ${passKo(item.pass)} | ${markdownCell(item.snippet)} |`),
    "",
    "## 금지 문구",
    "",
    "| 파일 | 통과 | 항목 |",
    "|---|---|---|",
    ...forbiddenResults.map((item) => `| ${item.file} | ${passKo(item.pass)} | ${markdownCell(item.snippet ?? item.pattern)} |`),
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, markdown(), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      files_checked: report.summary.files_checked,
      files_with_findings: report.summary.files_with_findings,
      readable_markdown_files: report.summary.readable_markdown_files,
      readability_failures: report.summary.readability_failures,
      missing_snippets: report.summary.missing_snippets,
      forbidden_hits: report.summary.forbidden_hits,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!pass) process.exitCode = 1;
