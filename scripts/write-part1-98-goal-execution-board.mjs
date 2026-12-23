import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_98_GOAL_EXECUTION_BOARD.json");
const mdOutput = path.join(outputDir, "PART1_98_GOAL_EXECUTION_BOARD.md");

async function readJson(relativePath) {
  const text = await readFile(path.join(root, relativePath), "utf8");
  return JSON.parse(text.replace(/^\uFEFF/u, ""));
}

async function readJsonOrNull(relativePath) {
  try {
    return await readJson(relativePath);
  } catch {
    return null;
  }
}

function passFail(value) {
  return value ? "pass" : "fail";
}

function koStatus(value) {
  if (value === "done") return "완료";
  if (value === "pending") return "대기";
  if (value === "blocked_external") return "외부 증거 필요";
  return value;
}

function normalizeBlocker(blocker) {
  if (!blocker || typeof blocker !== "object") return blocker;
  const overrides = {
    "MANUAL-001": {
      title: "TTS 20-line 사람 청취 평균 90+ 및 critical defect 0",
      required_action: "20개 라인 사람 청취 점수, 평균 90+, critical defect 0을 기록한다.",
    },
    "MANUAL-002": {
      title: "TTS 재생성 후보 확정 또는 명시적 waiver",
      required_action: "청취 결과에 따른 재생성 후보를 확정하거나 waiver와 결정권자를 기록한다.",
    },
    "MANUAL-003": {
      title: "실제 모바일 390px 및 360-430px 첫 3분 체감/audio unlock 증거",
      required_action: "실제 기기 360-430px에서 첫 3분 90+, audio unlock pass, timestamp, screenshot/video SHA-256을 기록한다.",
    },
    "RELEASE-001": {
      title: "수동 증거 이후 98+ 감독단/Gemini 상태",
      required_action: "실제 수동 증거 입력 후 모든 렌즈 98+ 상태를 생성하고 qa:part1:post-manual-98로 검증한다.",
    },
    "GOAL-001": {
      title: "최종 completion evidence와 goal audit 완료",
      required_action: "MANUAL-001/002/003과 RELEASE-001이 닫힌 뒤 qa:part1:98-chain 및 qa:part1:completion-path를 재실행한다.",
    },
  };
  return { ...blocker, ...(overrides[blocker.id] ?? {}) };
}

function blockerList(source) {
  const list = Array.isArray(source?.pending_blockers)
    ? source.pending_blockers
    : Array.isArray(source?.blockers)
      ? source.blockers
      : [];
  return list.map(normalizeBlocker);
}

function blockerCount(source, fallback) {
  const list = blockerList(source);
  if (list.length > 0) return list.length;
  const value = Number(source?.pending_blockers ?? fallback ?? 0);
  return Number.isFinite(value) ? value : 0;
}

const [
  completionPath,
  goalBlockers,
  releaseCandidate,
  conservativeScore,
  directorStatus,
  mobileCdp,
  tts20,
  publicGate,
  postManual,
] = await Promise.all([
  readJsonOrNull("docs/ops/PART1_COMPLETION_PATH_AUDIT.json"),
  readJsonOrNull("docs/ops/PART1_GOAL_BLOCKER_AUDIT.json"),
  readJsonOrNull("docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json"),
  readJsonOrNull("docs/ops/PART1_CONSERVATIVE_SCORE_KOREAN_AUDIT.json"),
  readJsonOrNull("docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json"),
  readJsonOrNull("output/part1-mobile-cdp/summary.json"),
  readJsonOrNull("docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json"),
  readJsonOrNull("docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json"),
  readJsonOrNull("docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json"),
]);

const automaticDone = Boolean(
  completionPath?.automatic_path_pass === true &&
    conservativeScore?.pass === true &&
    Number(conservativeScore?.score ?? 0) >= 98 &&
    directorStatus?.internal_all_lenses_98_plus === true &&
    releaseCandidate?.candidate_fresh === true,
);

const mobileAutomationDone = Boolean(
  mobileCdp?.pass === true &&
    mobileCdp?.viewportWidth === 390 &&
    mobileCdp?.horizontalOverflow === false &&
    mobileCdp?.audioUnlockProven === true &&
    mobileCdp?.audioContextProvenRunning === true &&
    typeof mobileCdp?.appServerStarted === "boolean" &&
    typeof mobileCdp?.chromeStarted === "boolean",
);

const publicGoDone = Boolean(completionPath?.release_go_pass === true && completionPath?.public_test_ready === true);

const steps = [
  {
    id: "STEP-01",
    title: "자동 98+ 품질 경로",
    status: automaticDone ? "done" : "pending",
    evidence: {
      automatic_path_pass: completionPath?.automatic_path_pass ?? null,
      conservative_score: conservativeScore?.score ?? null,
      min_category: conservativeScore?.minCategory ?? null,
      director_internal_all_lenses_98_plus: directorStatus?.internal_all_lenses_98_plus ?? null,
      release_candidate_fresh: releaseCandidate?.candidate_fresh ?? null,
    },
    next_action: automaticDone ? "유지: 콘텐츠나 코드 변경 뒤 98-chain과 completion-path를 재실행한다." : "98-chain 실패 항목부터 수정한다.",
  },
  {
    id: "STEP-02",
    title: "CH01 반복, same-next, 보스 aftermath, 잠금 조건 안내",
    status: completionPath?.goal_scope_coverage_pass ? "done" : "pending",
    evidence: {
      ch01_first10_pass: completionPath?.ch01_first10_pass ?? null,
      agency_outcome_pass: completionPath?.agency_outcome_pass ?? null,
      boss_lock_teaching_pass: completionPath?.boss_lock_teaching_pass ?? null,
      condition_safety_pass: completionPath?.condition_safety_pass ?? null,
      goal_scope_coverage_pass: completionPath?.goal_scope_coverage_pass ?? null,
    },
    next_action: completionPath?.goal_scope_coverage_pass ? "유지: scope negative self-test를 보존한다." : "scope 실패 항목을 콘텐츠/엔진에서 수정한다.",
  },
  {
    id: "STEP-03",
    title: "자동 모바일 CDP/audio 증거 경계",
    status: mobileAutomationDone && releaseCandidate?.mobile_cdp_semantic_fresh ? "done" : "pending",
    evidence: {
      mobile_cdp_pass: mobileCdp?.pass ?? null,
      app_server_started_field: typeof mobileCdp?.appServerStarted,
      chrome_started_field: typeof mobileCdp?.chromeStarted,
      viewport_width: mobileCdp?.viewportWidth ?? null,
      audio_unlock_proven: mobileCdp?.audioUnlockProven ?? null,
      audio_context_proven_running: mobileCdp?.audioContextProvenRunning ?? null,
      release_mobile_cdp_semantic_fresh: releaseCandidate?.mobile_cdp_semantic_fresh ?? null,
    },
    next_action: mobileAutomationDone ? "자동 증거는 통과했다. 실제 기기 증거는 STEP-05에서 별도로 필요하다." : "mobile-CDP 실패 항목을 수정한다.",
  },
  {
    id: "STEP-04",
    title: "Gemini/20년 감독단 98+ 내부 판정",
    status: directorStatus?.internal_all_lenses_98_plus === true ? "done" : "pending",
    evidence: {
      internal_all_lenses_98_plus: directorStatus?.internal_all_lenses_98_plus ?? null,
      readiness_score: directorStatus?.readiness_score ?? null,
      automatic98EvidenceScore: directorStatus?.automatic98EvidenceScore ?? null,
      publicGoEvidenceScore: directorStatus?.publicGoEvidenceScore ?? null,
      public_go_proven: directorStatus?.public_go_proven ?? null,
    },
    next_action: directorStatus?.internal_all_lenses_98_plus
      ? "수동 증거 입력 뒤 post-manual 98+ 재평가가 필요하다."
      : "감독단/Gemini finding을 콘텐츠와 UX에 반영한다.",
  },
  {
    id: "STEP-05",
    title: "공개 GO 수동 증거",
    status: publicGoDone ? "done" : "blocked_external",
    evidence: {
      release_go_pass: completionPath?.release_go_pass ?? null,
      public_test_ready: completionPath?.public_test_ready ?? null,
      pending_blockers: goalBlockers?.pending_blockers ?? null,
      tts_20line_template_ready: tts20?.pass ?? tts20?.summary?.pass ?? null,
      public_gate_ready: publicGate?.public_gate_ready ?? null,
      post_manual_98_pass: postManual?.pass ?? null,
    },
    next_action:
      "필수 외부 증거: TTS 20-line human listening 평균 90 이상/critical 0, 실제 모바일 360-430px 첫 3분 audio unlock, post-manual Gemini/감독단 98+ 재평가.",
  },
  {
    id: "STEP-06",
    title: "최종 목표 완료 판정",
    status: completionPath?.real_goal_achieved === true ? "done" : "blocked_external",
    evidence: {
      real_goal_achieved: completionPath?.real_goal_achieved ?? null,
      completion_proven: completionPath?.completion_evidence_proven ?? null,
      public_go_allowed: goalBlockers?.public_go_allowed ?? null,
      remaining: completionPath?.remaining ?? null,
    },
    next_action: "STEP-05의 실제 증거가 들어오면 98-chain과 completion-path를 최종 재실행한다.",
  },
];

const board = {
  schema: "donggrol.part1.98_goal_execution_board.v1",
  generated_at: new Date().toISOString(),
  objective: "DonggrolGameBook Part 1 CH01-CH05 Gemini/20-year director 98+ hardening and public-test pre-GO boundary",
  verdict: publicGoDone ? "goal_complete" : automaticDone ? "automatic_98_done_public_go_external_evidence_pending" : "automatic_work_pending",
  automatic_done: automaticDone,
  public_go_done: publicGoDone,
  pending_blocker_count: blockerCount(goalBlockers, completionPath?.remaining),
  pending_blockers: blockerList(goalBlockers),
  steps,
  rule: "자동 98+ green과 공개 테스트 GO는 분리한다. 실제 사람 TTS 청취와 실제 모바일/audio 증거 없이 GO를 선언하지 않는다.",
};

function markdown(report) {
  return [
    "# Part 1 98+ 목표 실행판",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 판정: ${report.verdict}`,
    `- 자동 98+ 완료: ${passFail(report.automatic_done)}`,
    `- 공개 GO 완료: ${passFail(report.public_go_done)}`,
    `- 남은 blocker: ${report.pending_blocker_count}`,
    "",
    "| Step | 상태 | 다음 행동 |",
    "| --- | --- | --- |",
    ...report.steps.map((step) => `| ${step.id} ${step.title} | ${koStatus(step.status)} | ${String(step.next_action).replaceAll("|", "/")} |`),
    "",
    "## 원칙",
    "",
    "- 자동 점수와 공개 GO를 분리한다.",
    "- 실제 사람 TTS 청취와 실제 모바일/audio 증거 없이 GO를 선언하지 않는다.",
    "- 수동 증거가 들어오면 post-manual 98+ 재평가와 completion-path를 다시 실행한다.",
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(board, null, 2)}\n`, "utf8");
await writeFile(mdOutput, markdown(board), "utf8");

console.log(
  JSON.stringify(
    {
      verdict: board.verdict,
      automatic_done: board.automatic_done,
      public_go_done: board.public_go_done,
      pending_blocker_count: board.pending_blocker_count,
      pending_blockers: board.pending_blockers,
      steps: board.steps.map((step) => ({ id: step.id, status: step.status })),
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);
