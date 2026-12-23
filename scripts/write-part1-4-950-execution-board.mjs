import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OPS = path.join(ROOT, "docs", "ops");
const OUT_JSON = path.join(OPS, "PART1_4_950_EXECUTION_BOARD.json");
const OUT_MD = path.join(OPS, "PART1_4_950_EXECUTION_BOARD.md");
const SELF_TEST = process.argv.includes("--self-test-false-go");

function readJson(name, fallback = null) {
  const file = path.join(OPS, name);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/u, "")) : fallback;
}

const scorecard = readJson("PART1_4_950_SCORECARD_AUDIT.json", { parts: [] });
const spine = readJson("PART1_4_QA_SPINE_AUDIT.json", { pass: false });
const p2Identity = readJson("PART2_GAME_IDENTITY_AUDIT.json", { pass: false });
const scoreByPart = Object.fromEntries(scorecard.parts.map((part) => [part.part_id, part]));

const plans = {
  P1: {
    identity: "CH01~05의 훅, 선택 결과, 보스 잠금, 5개 엔딩을 유지한다.",
    gameplayStatus: "complete",
    audioStatus: "waiting_human",
    audioAction: "8개 BGM을 시간순 실제 청취하고 PART1_BGM_CHRONO_LISTENING_EXPORT.json을 닫는다.",
    deviceAction: "BGM과 20라인 TTS 청취 뒤 360~430px 실기기, Back, 생명주기, 저장 복원을 검증한다."
  },
  P2: {
    identity: "검문, 침수, 대기열과 항만 계약의 상태 결과를 서로 다르게 만든다.",
    gameplayStatus: p2Identity.pass ? "automatic_checks_passed_manual_pending" : "in_progress",
    audioStatus: "not_started",
    audioAction: "침수 검문, 추격, 연기 창고, 침하 항만용 BGM/SFX/TTS 자산과 청취 계약을 만든다.",
    deviceAction: "P2 전용 첫 10분, 저장 복원, 모바일 및 Toss Back 증거를 수집한다."
  },
  P3: {
    identity: "감사 차선, 증거 보존, 전력 희생을 P2와 다른 조사 리듬으로 구현한다.",
    gameplayStatus: "queued",
    audioStatus: "not_started",
    audioAction: "동결 릴레이, 백색 기록고, 검역 감시의 정적과 전력 긴장을 전용 오디오로 설계한다.",
    deviceAction: "P3 전용 경로 회귀, 저장 복원, 모바일 및 Toss Back 증거를 수집한다."
  },
  P4: {
    identity: "CH19 결정이 CH20 판결과 3개 이상 피날레 상태를 잠그도록 가시화한다.",
    gameplayStatus: "queued",
    audioStatus: "not_started",
    audioAction: "동해 전초와 독도 게이트 판결용 피날레 BGM/SFX/TTS를 설계하고 실제 청취한다.",
    deviceAction: "CH19~20 피날레, 엔딩, 메모리, 모바일 및 Toss Back 실기기 증거를 수집한다."
  }
};

const parts = Object.entries(plans).map(([partId, plan]) => {
  const score = scoreByPart[partId] ?? {};
  const phases = [
    { step: 1, gate: "foundation", status: spine.pass ? "complete" : "blocked", action: "20항목 계약, 빌드, 한국어 무결성, no-false-GO QA Spine을 유지한다." },
    { step: 2, gate: "game_identity", status: plan.gameplayStatus, action: plan.identity },
    { step: 3, gate: "audio", status: plan.audioStatus, action: plan.audioAction },
    { step: 4, gate: "physical_mobile_toss", status: "parallel_technical_ready", action: `${plan.deviceAction} 오디오 잠금 캡처를 제외한 Back, 생명주기, 레이아웃, 저장 복원 기술 QA는 병렬 진행한다.` },
    { step: 5, gate: "release_950", status: "blocked_by_evidence", action: "20개 항목 모두 48/50 이상과 출시 증거 950/1000 이상을 증명한 뒤에만 GO를 검토한다." }
  ];
  return {
    part_id: partId,
    candidate_product_score: score.candidate_product_score ?? 0,
    release_evidence_score: score.release_evidence_score ?? 0,
    release_gap_to_950: Math.max(0, 950 - Number(score.release_evidence_score ?? 0)),
    current_gate: phases.find((phase) => !["complete", "parallel_technical_ready"].includes(phase.status))?.gate ?? "release_950",
    release_go_allowed: false,
    phases
  };
});

if (SELF_TEST) parts[1].release_go_allowed = true;
const falseGo = parts.some((part) => part.release_go_allowed && (part.release_evidence_score < 950 || part.phases.some((phase) => !["complete", "automatic_gate_ready"].includes(phase.status))));
if (SELF_TEST) {
  if (!falseGo) process.exit(1);
  console.log("[part1-4-execution-board] negative false GO detected");
  process.exit(0);
}
if (falseGo) throw new Error("Execution board attempted a false GO state.");

const report = {
  schema: "donggrol.part1_4.execution_board.v1",
  generated_at: new Date().toISOString(),
  status: "execution_in_progress_release_blocked",
  release_go_allowed: false,
  ordering_rule: "게임성, 오디오, 모바일 기술 QA는 병렬 트랙이다. 각 Part의 950 출시 게이트에서만 모든 증거가 합류한다.",
  campaign_boundary_blocker: "Part별 저장 namespace가 분리되어 CH10 carryover가 CH11에서 자동 소비되지 않는다. Web/PWA 통합 셸 또는 서버 기반 공용 campaign handoff 계약이 필요하다.",
  current_actions: [
    "P1: 실제 사람의 8개 BGM 시간순 청취 증거를 닫는다.",
    `P2: ${p2Identity.pass ? "자동 검사는 통과했지만 첫 10분 사람 플레이로 체감 주도권을 검증하고 CH10→CH11 인계 계약을 설계한다" : "게임 정체성 자동 검사 실패 항목을 수정한다"}.`
  ],
  parts
};

fs.writeFileSync(OUT_JSON, `${JSON.stringify(report, null, 2)}\n`, "utf8");
const lines = [
  "# P1~P4 950+ 실행 보드",
  "",
  `- 상태: ${report.status}`,
  `- 캠페인 경계 blocker: ${report.campaign_boundary_blocker}`,
  "",
  "| Part | 후보 제품 점수 | 출시 증거 | 950 격차 | 현재 Gate | GO |",
  "| --- | ---: | ---: | ---: | --- | --- |",
  ...parts.map((part) => `| ${part.part_id} | ${part.candidate_product_score} | ${part.release_evidence_score} | ${part.release_gap_to_950} | ${part.current_gate} | ${part.release_go_allowed ? "GO" : "NO-GO"} |`),
  "",
  ...parts.flatMap((part) => [
    `## ${part.part_id}`,
    "",
    ...part.phases.map((phase) => `${phase.step}. **${phase.gate}** [${phase.status}] ${phase.action}`),
    ""
  ])
];
fs.writeFileSync(OUT_MD, `${lines.join("\n")}\n`, "utf8");
console.log(`[part1-4-execution-board] wrote ${parts.length} Part plans; release=NO-GO`);
