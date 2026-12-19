import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const templatePath = path.join(root, "docs", "ops", "PART1_TTS_20LINE_LISTENING_TEMPLATE.md");
const statusPath = path.join(root, "docs", "ops", "PART1_MANUAL_PUBLIC_TEST_STATUS.json");
const TTS_PASS_AVERAGE = 90;

function parseScore(value, max) {
  const match = String(value ?? "").trim().match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+)$/u);
  if (!match || Number(match[2]) !== max) return null;
  const score = Number(match[1]);
  return Number.isFinite(score) ? score : null;
}

function parseTtsRows(markdown) {
  return markdown
    .split(/\r?\n/u)
    .filter((line) => /^\| \d+ \| P0 \| P1-CH/u.test(line))
    .map((line) => {
      const columns = line.split("|").map((item) => item.trim());
      return {
        no: Number(columns[1]),
        priority: columns[2],
        eventId: columns[3],
        label: columns[4],
        total: parseScore(columns[5], 100),
        acting: parseScore(columns[6], 10),
        korean: parseScore(columns[7], 10),
        scene: parseScore(columns[8], 10),
        technical: parseScore(columns[9], 10),
        runtime: parseScore(columns[10], 10),
        note: columns[11] ?? "",
      };
    });
}

function ensureGate(status, gate) {
  const existing = status.gates.find((item) => item.id === gate.id);
  if (existing) {
    Object.assign(existing, { ...gate, evidence: existing.evidence ?? gate.evidence, status: existing.status ?? gate.status });
    return existing;
  }
  status.gates.push(gate);
  return gate;
}

const [template, statusRaw] = await Promise.all([
  readFile(templatePath, "utf8"),
  readFile(statusPath, "utf8"),
]);

const status = JSON.parse(statusRaw);
status.schema = "donggrol.part1.manual_public_test_status.v1";
status.gates = Array.isArray(status.gates) ? status.gates : [];

const manual001 = ensureGate(status, {
  id: "MANUAL-001",
  title: "TTS 20-line 사람 청취 점수",
  status: "pending",
  artifact: "docs/ops/PART1_TTS_20LINE_LISTENING_TEMPLATE.md",
  pass_criteria: [
    "선정된 P0 20개 라인 모두 사람 청취 점수가 있다.",
    `평균 점수가 ${TTS_PASS_AVERAGE}/100 이상이다.`,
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
  evidence: {},
});

ensureGate(status, {
  id: "MANUAL-002",
  title: "TTS 재생성 후보 결정",
  status: "pending",
  artifact: "docs/ops/PART1_MANUAL_PUBLIC_TEST_CHECKLIST.md",
  pass_criteria: [
    "P0 20-line 청취 리뷰가 완료되었다.",
    "P1 상위 재생성 후보를 선택했거나 명시적으로 waiver 처리했다.",
    "재생성 결정이 공개 테스트 게이트 보고서에 반영되었다.",
  ],
  evidence_fields: ["candidate_count", "selected_line_ids", "waiver_reason", "decision_owner"],
});

ensureGate(status, {
  id: "MANUAL-003",
  title: "실제 기기 390px 모바일 및 첫 3분 체감 확인",
  status: "pending",
  artifact: "docs/ops/PART1_MANUAL_PUBLIC_TEST_CHECKLIST.md",
  pass_criteria: [
    "360-430px 폭의 실제 모바일 기기 확인이 기록되었다.",
    "첫 3분 체감 평가가 90/100 이상이다.",
    "터치 반응, 스크롤 가림, audio unlock, 반복 피로가 기록되었다.",
    "최종 결정이 공개 테스트 GO로 표시되어 있다.",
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
});

const rows = parseTtsRows(template);
const scoredRows = rows.filter((row) => row.total !== null);
const totalScore = scoredRows.reduce((sum, row) => sum + Number(row.total), 0);
const averageScore = scoredRows.length > 0 ? Number((totalScore / scoredRows.length).toFixed(2)) : null;
const criticalDefects = rows.filter((row) => /critical|fatal|p0_fail|fail|치명|실패/iu.test(row.note)).length;
const complete = rows.length === 20 && scoredRows.length === 20;
const passed = complete && averageScore !== null && averageScore >= TTS_PASS_AVERAGE && criticalDefects === 0;

manual001.pass_criteria = [
  "선정된 P0 20개 라인 모두 사람 청취 점수가 있다.",
  `평균 점수가 ${TTS_PASS_AVERAGE}/100 이상이다.`,
  "해결되지 않은 P0 critical defect가 0건이다.",
];
manual001.status = passed ? "pass" : complete ? "fail" : "pending";
manual001.evidence = {
  rows: rows.length,
  scored_rows: scoredRows.length,
  unscored_rows: rows.length - scoredRows.length,
  score_total: complete ? totalScore : null,
  score_average: complete ? averageScore : null,
  critical_defect_count: criticalDefects,
  pass_threshold_average: TTS_PASS_AVERAGE,
  source: "docs/ops/PART1_TTS_20LINE_LISTENING_TEMPLATE.md",
};

status.updated_at = new Date().toISOString();
status.public_test_ready =
  status.decision === "go" &&
  status.gates.every((gate) => gate.status === "pass");

await writeFile(statusPath, `${JSON.stringify(status, null, 2)}\n`, "utf8");

console.log(JSON.stringify({
  manual001: manual001.status,
  rows: rows.length,
  scoredRows: scoredRows.length,
  unscoredRows: rows.length - scoredRows.length,
  averageScore,
  passThresholdAverage: TTS_PASS_AVERAGE,
  criticalDefects,
  publicTestReady: status.public_test_ready,
}, null, 2));
