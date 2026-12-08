import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const statusPath = path.join(outputDir, "PART1_MANUAL_PUBLIC_TEST_STATUS.json");
const forceTemplate = process.argv.includes("--force-template");

const listeningRows = [
  ["P1-CH01-EV_CH01_BRIEFING", "CH01", "출격 브리핑"],
  ["P1-CH01-EV_CH01_BOSS_BROADCAST", "CH01", "보스 방송"],
  ["P1-CH01-EV_CH01_EXTRACTION", "CH01", "철수 판단"],
  ["P1-CH01-EV_CH01_EXTRACTION_PREP", "CH01", "철수 준비"],
  ["P1-CH02-EV_CH02_ENTRY", "CH02", "수문 진입"],
  ["P1-CH02-EV_CH02_SLUICE_BOSS", "CH02", "수문 보스"],
  ["P1-CH02-EV_CH02_EXTRACTION", "CH02", "철수"],
  ["P1-CH02-EV_CH02_EXTRACTION_PREP", "CH02", "철수 준비"],
  ["P1-CH03-EV_CH03_ENTRY", "CH03", "정원 진입"],
  ["P1-CH03-EV_CH03_BOSS_GARDEN", "CH03", "정원 보스"],
  ["P1-CH03-EV_CH03_EXTRACTION", "CH03", "철수"],
  ["P1-CH03-EV_CH03_EXTRACTION_PRESSURE", "CH03", "철수 압박"],
  ["P1-CH04-EV_CH04_ENTRY", "CH04", "분류장 진입"],
  ["P1-CH04-EV_CH04_BOSS_PICKER", "CH04", "분류기 보스"],
  ["P1-CH04-EV_CH04_EXTRACTION", "CH04", "철수"],
  ["P1-CH04-EV_CH04_PRE_BOSS_CHECK", "CH04", "보스 전 점검"],
  ["P1-CH04-EV_CH04_EXTRACTION_PREP", "CH04", "철수 준비"],
  ["P1-CH05-EV_CH05_ENTRY", "CH05", "종착역 진입"],
  ["P1-CH05-EV_CH05_BOSS_LINES", "CH05", "보스 대사"],
  ["P1-CH05-EV_CH05_EXTRACTION", "CH05", "철수 엔딩"],
];

function todayKst() {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function nowIso() {
  return new Date().toISOString();
}

async function readExistingStatus() {
  try {
    return JSON.parse(await readFile(statusPath, "utf8"));
  } catch {
    return null;
  }
}

function hasRealManualEvidence(status) {
  if (!status || typeof status !== "object") return false;
  if (status.decision && status.decision !== "pending") return true;
  if (status.public_test_ready === true) return true;
  const gates = Array.isArray(status.gates) ? status.gates : [];
  return gates.some((gate) => {
    if (gate?.status && gate.status !== "pending") return true;
    const evidence = gate?.evidence ?? {};
    return Number(evidence.scored_rows ?? 0) > 0 || Number(evidence.score_average ?? 0) > 0;
  });
}

const overwritePolicy = "실제 수동 증거가 들어간 상태 파일은 --force-template 없이는 pending 템플릿으로 덮어쓰지 않는다.";

if (process.argv.includes("--self-test-preserve-status")) {
  const checks = [
    {
      id: "pending-template-is-writable",
      pass: !hasRealManualEvidence({
        decision: "pending",
        public_test_ready: false,
        gates: [{ id: "MANUAL-001", status: "pending", evidence: { scored_rows: 0 } }],
      }),
    },
    {
      id: "go-decision-is-preserved",
      pass: hasRealManualEvidence({
        decision: "go",
        public_test_ready: true,
        gates: [{ id: "MANUAL-001", status: "pass", evidence: { scored_rows: 20, score_average: 94 } }],
      }),
    },
    {
      id: "scored-manual-rows-are-preserved",
      pass: hasRealManualEvidence({
        decision: "pending",
        public_test_ready: false,
        gates: [{ id: "MANUAL-001", status: "pending", evidence: { scored_rows: 1 } }],
      }),
    },
  ];
  const failed = checks.filter((check) => !check.pass);
  console.log(JSON.stringify({ pass: failed.length === 0, checks, failed: failed.length, overwrite_policy: overwritePolicy }, null, 2));
  if (failed.length > 0) process.exitCode = 1;
  process.exit();
}

function ttsTemplate() {
  const selected = listeningRows.map(
    ([eventId, chapter, label], index) => `- [x] ${index + 1}. ${eventId} / ${chapter} / ${label}`,
  );
  const rows = listeningRows.map(
    ([eventId, chapter, label], index) => `| ${index + 1} | P0 | ${eventId} | ${chapter} ${label} |  |  |  |  |  |  |  |`,
  );

  return [
    "# Part 1 TTS 20-line 사람 청취 템플릿",
    "",
    `- 작성일: ${todayKst()}`,
    "- 상태: 사람 청취 점수 입력 대기",
    "- 기준: 평균 90/100 이상, critical defect 0, 20/20 라인 모두 채점",
    "",
    "## 사용 원칙",
    "",
    "- 이 문서는 공개 테스트 GO 직전의 수동 청취 증거를 기록하기 위한 템플릿이다.",
    "- 자동 QA 점수만으로는 공개 테스트 GO를 선언하지 않는다.",
    "- `critical`, `fatal`, `p0_fail`, `fail`, `치명`, `실패`, `재생성` 신호가 메모에 있으면 해당 라인은 통과로 보지 않는다.",
    "- 재생성 후보를 고르지 않는 경우에도 명시적인 waiver 사유를 적는다.",
    "- runtime 음성과 Chatterbox 후보 비교는 `docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html`에서 수행한다.",
    "",
    "## 청취 대상 20개 라인",
    "",
    ...selected,
    "",
    "## 채점표",
    "",
    "| No | 우선순위 | Event ID | 설명 | 총점(100) | 연기(10) | 한국어(10) | 음량감(10) | 기술 노이즈(10) | 후속조치(10) | 메모 |",
    "|---:|---|---|---|---:|---:|---:|---:|---:|---:|---|",
    ...rows,
    "",
    "## 판정",
    "",
    "| 항목 | 기준 | 결과 |",
    "|---|---|---|",
    "| 채점 완료 | 20/20 |  |",
    "| 평균 점수 | 90/100 이상 |  |",
    "| Critical defect | 0 |  |",
    "| 재생성 후보 또는 waiver | 기록 필요 |  |",
    "",
    "재생성 후보 또는 waiver 메모:",
    "",
    "```text",
    "",
    "```",
    "",
  ].join("\n");
}

function manualChecklist() {
  return [
    "# Part 1 수동 공개 테스트 체크리스트",
    "",
    `- 작성일: ${todayKst()}`,
    "- 상태: 사람 청취와 실제 기기 평가 대기",
    "- 목적: 자동 QA가 대체할 수 없는 공개 테스트 직전 감각 증거를 기록한다.",
    "",
    "## 기준 산출물",
    "",
    "- `docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html`",
    "- `docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html`",
    "- `docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json`",
    "- `docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.md`",
    "- `docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json`",
    "- `docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.md`",
    "",
    "## 1. 테스트 환경",
    "",
    "| 항목 | 값 |",
    "|---|---|",
    "| 테스트 날짜 |  |",
    "| 담당자 |  |",
    "| 기기 모델 |  |",
    "| OS / 브라우저 |  |",
    "| 화면 폭 | 360-430px, 목표 390px |",
    "| 네트워크 |  |",
    "| 빌드/URL |  |",
    "| 실제 기기 테스트 시작 시각 |  |",
    "| Audio unlock 관찰 시각 |  |",
    "| 스크린샷 SHA-256 |  |",
    "| 영상 SHA-256 |  |",
    "",
    "## 2. TTS 20-line 사람 청취 평가",
    "",
    "<!-- gate:manual-tts -->",
    "",
    "- 원본 템플릿: `docs/ops/PART1_TTS_20LINE_LISTENING_TEMPLATE.md`",
    "- runtime/Chatterbox 비교 청취: `docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html`",
    "",
    "| 항목 | 기준 | 결과 |",
    "|---|---|---|",
    "| 20개 전체 청취 | 20/20 |  |",
    "| 평균 점수 | 90/100 이상 |  |",
    "| P0 치명 결함 | 0건 |  |",
    "| 재생성 후보 결정 | 후보 선택 또는 명시적 waiver |  |",
    "",
    "<!-- gate:regen-candidates -->",
    "",
    "재생성 후보 또는 waiver 메모:",
    "",
    "```text",
    "",
    "```",
    "",
    "## 3. 첫 3분 몰입 평가",
    "",
    "<!-- gate:first-3-min -->",
    "",
    "| 시간대 | 확인 항목 | 결과 |",
    "|---|---|---|",
    "| 0:00-1:00 | 시작 버튼, audio unlock, 첫 화면 이해 |  |",
    "| 1:00-2:00 | TTS/텍스트/이미지 조합, 몰입 유지 |  |",
    "| 2:00-3:00 | 첫 선택지 반응, 전투/위험 진입 이해 |  |",
    "",
    "체감 평점과 근거:",
    "",
    "```text",
    "",
    "```",
    "",
    "## 4. 390px 실제 모바일 UX 평가",
    "",
    "<!-- gate:mobile-390 -->",
    "",
    "| 항목 | 기준 | 결과 |",
    "|---|---|---|",
    "| 가로 오버플로 | 없음 |  |",
    "| 선택지 위치 | 하단 UI와 겹치지 않음 |  |",
    "| 스크롤 | 주요 버튼이 가려지지 않음 |  |",
    "| Audio unlock | 첫 사용자 제스처 뒤 BGM/SFX/TTS 정상 |  |",
    "| 반복 체감 | 프리뷰 중복과 불쾌한 반복 없음 |  |",
    "| 증거 해시 | 스크린샷 또는 영상 SHA-256 하나 이상 기록 |  |",
    "",
    "문제 기록:",
    "",
    "```text",
    "",
    "```",
    "",
    "## 5. 공개 테스트 전환 판정",
    "",
    "<!-- gate:public-decision -->",
    "",
    "| 조건 | 상태 |",
    "|---|---|",
    "| TTS 20-line 점수 입력 완료 | Pending |",
    "| 재생성 후보 결정 또는 waiver | Pending |",
    "| 첫 3분 몰입 90+ 확인 | Pending |",
    "| 390px 실제 기기 확인 | Pending |",
    "| Mobile audio unlock 확인 | Pending |",
    "| 실제 기기 screenshot/video hash 기록 | Pending |",
    "| Post-manual 98+ 감독단 status 생성 | Pending |",
    "",
    "최종 판정:",
    "",
    "- [ ] 공개 테스트 GO",
    "- [ ] Public Test NO-GO",
    "",
    "판정 근거:",
    "",
    "```text",
    "",
    "```",
    "",
  ].join("\n");
}

function manualStatus() {
  return {
    schema: "donggrol.part1.manual_public_test_status.v1",
    updated_at: nowIso(),
    decision: "pending",
    public_test_ready: false,
    notes: "자동 게이트가 통과해도 사람 TTS 청취와 실제 기기 감각 평가가 기록되기 전에는 공개 테스트 GO를 선언하지 않는다.",
    gates: [
      {
        id: "MANUAL-001",
        title: "TTS 20-line 사람 청취 점수",
        status: "pending",
        artifact: "docs/ops/PART1_TTS_20LINE_LISTENING_TEMPLATE.md",
        pass_criteria: [
          "선정된 P0 20개 라인 모두 사람 점수가 있다.",
          "평균 점수가 90/100 이상이다.",
          "해결되지 않은 P0 critical defect가 0건이다.",
        ],
        evidence_fields: [
          "listener",
          "device_or_headphones",
          "score_total",
          "score_average",
          "critical_defect_count",
          "regeneration_notes",
        ],
        evidence: {
          rows: 20,
          scored_rows: 0,
          unscored_rows: 20,
          score_total: null,
          score_average: null,
          critical_defect_count: 0,
          source: "docs/ops/PART1_TTS_20LINE_LISTENING_TEMPLATE.md",
        },
      },
      {
        id: "MANUAL-002",
        title: "TTS 재생성 후보 결정",
        status: "pending",
        artifact: "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html; docs/ops/PART1_MANUAL_PUBLIC_TEST_CHECKLIST.md",
        pass_criteria: [
          "P0 20-line 청취 리뷰가 완료되어 있다.",
          "상위 재생성 후보를 선택했거나 명시적으로 waiver를 기록했다.",
          "재생성 결정이 공개 테스트 게이트 보고서에 반영되어 있다.",
        ],
        evidence_fields: ["candidate_count", "selected_line_ids", "waiver_reason", "decision_owner"],
      },
      {
        id: "MANUAL-003",
        title: "실제 기기 390px 모바일 및 첫 3분 감각 확인",
        status: "pending",
        artifact: "docs/ops/PART1_MANUAL_PUBLIC_TEST_CHECKLIST.md",
        pass_criteria: [
          "360-430px 폭의 실제 모바일 기기 확인이 기록되어 있다.",
          "첫 3분 체감 평가가 90/100 이상이다.",
          "터치 반응, 스크롤 가림, audio unlock, 반복 피로가 기록되어 있다.",
          "최종 판정이 공개 테스트 GO로 표시되어 있다.",
          "스크린샷 또는 영상 SHA-256 해시가 하나 이상 기록되어 있다.",
        ],
        evidence_fields: [
          "device_model",
          "os_browser",
          "viewport_width",
          "first_three_minute_score",
          "test_started_at",
          "audio_unlock_observed_at",
          "screenshot_sha256",
          "video_sha256",
          "audio_unlock_result",
          "public_test_decision",
          "notes",
        ],
      },
    ],
  };
}

await mkdir(outputDir, { recursive: true });

const existingStatus = await readExistingStatus();
const skipStatusWrite = hasRealManualEvidence(existingStatus) && !forceTemplate;

await Promise.all([
  writeFile(path.join(outputDir, "PART1_TTS_20LINE_LISTENING_TEMPLATE.md"), ttsTemplate(), "utf8"),
  writeFile(path.join(outputDir, "PART1_MANUAL_PUBLIC_TEST_CHECKLIST.md"), manualChecklist(), "utf8"),
  skipStatusWrite ? Promise.resolve() : writeFile(statusPath, `${JSON.stringify(manualStatus(), null, 2)}\n`, "utf8"),
]);

console.log(
  JSON.stringify(
    {
      written: [
        "docs/ops/PART1_TTS_20LINE_LISTENING_TEMPLATE.md",
        "docs/ops/PART1_MANUAL_PUBLIC_TEST_CHECKLIST.md",
        ...(skipStatusWrite ? [] : ["docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json"]),
      ],
      status_write_skipped: skipStatusWrite,
      force_template: forceTemplate,
      tts_threshold: 90,
      mobile_threshold: 90,
      manual_go_requires_real_evidence: true,
      status_overwrite_policy: overwritePolicy,
    },
    null,
    2,
  ),
);
