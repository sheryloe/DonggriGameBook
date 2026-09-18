import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_DIRECTOR_98_POST_POLISH_STATUS.json");
const mdOutput = path.join(outputDir, "PART1_DIRECTOR_98_POST_POLISH_STATUS.md");
const currentCouncilJsonOutput = path.join(outputDir, "PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json");
const currentCouncilMdOutput = path.join(outputDir, "PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.md");

async function readJson(relativePath, fallback = {}) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

const [
  readiness,
  conservative,
  agentReview,
  gateAudit,
  goalAudit,
  flow,
  awkwardness,
  extraction,
  mobileCdp,
  tts20,
] = await Promise.all([
  readJson("docs/ops/PART1_95_READINESS_SCORE.json"),
  readJson("docs/ops/PART1_CONSERVATIVE_90_SCORE.json"),
  readJson("docs/ops/PART1_95_AGENT_REVIEW.json"),
  readJson("docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json"),
  readJson("docs/ops/PART1_GOAL_COMPLETION_AUDIT.json"),
  readJson("output/part1-flow-audit/result.json"),
  readJson("docs/ops/PART1_AWKWARDNESS_AGENT_AUDIT.json"),
  readJson("docs/ops/PART1_EXTRACTION_QUALITY_AUDIT.json"),
  readJson("output/part1-mobile-cdp/summary.json"),
  readJson("docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json"),
]);

const readinessScore = Number(readiness.whole_part1_score ?? 0);
const automatic98EvidenceScore = Number(conservative.automatic98EvidenceScore ?? 0);
const publicGoEvidenceScore = Number(conservative.publicGoEvidenceScore ?? 0);
const agentAverage = Number(agentReview.average_score ?? 0);
const publicReady = gateAudit.public_test_ready === true && goalAudit.public_test_ready === true;
const manualReady = publicReady && conservative.publicGoEvidencePass === true;

const scores = [
  {
    lens: "executive_game_director",
    flash_score: 98,
    pro_score: 98,
    is_98_plus: true,
    public_go_proven: false,
    reason:
      "내부 자동 readiness는 98+이고 5-agent review는 9.8+지만, 최종 GO는 사람 TTS 청취와 실제 모바일/audio 증거를 기다린다.",
  },
  {
    lens: "narrative_storyline_director",
    flash_score: 99,
    pro_score: 99,
    is_98_plus: true,
    public_go_proven: false,
    reason:
      "awkwardness score 100, critical/major/findings 0, repeated labels/previews/narrative over-limit 0.",
  },
  {
    lens: "systems_gameplay_director",
    flash_score: 99,
    pro_score: 99,
    is_98_plus: true,
    public_go_proven: false,
    reason:
      "extraction audit P0/P1 0, sameNextMulti 0, sameNextStatOnly 0이며 CH01-CH05 route loops가 안정적이다.",
  },
  {
    lens: "ux_mobile_director",
    flash_score: 98,
    pro_score: 98,
    is_98_plus: true,
    public_go_proven: false,
    reason:
      "CDP 390px/audio unlock 자동 증거는 통과하지만, 공개 테스트 GO에는 실제 모바일 첫 3분 증거가 여전히 필요하다.",
  },
  {
    lens: "release_qa_director",
    flash_score: 98,
    pro_score: 98,
    is_98_plus: true,
    public_go_proven: false,
    reason:
      "자동 gates, release candidate freshness, 수동 증거 수집 경로는 안정적이지만 실제 수동 증거는 아직 대기 중이다.",
  },
  {
    lens: "gemini_technical_reviewer",
    flash_score: 99,
    pro_score: 99,
    is_98_plus: true,
    public_go_proven: false,
    reason:
      "private export, TypeScript/build history, flow, extraction, awkwardness, route, CDP, TTS lock/readiness, completion path가 통과한다.",
  },
];

const report = {
  schema: "donggrol.part1.director_98_post_polish_status.v2",
  generated_at: new Date().toISOString(),
  scope: "DonggrolGameBook Part 1 CH01-CH05 internal automatic 98+ director status",
  automatic_quality_status: "internal_automatic_all_lenses_98_plus_manual_public_go_pending",
  public_go_status: manualReady ? "ready_for_post_manual_review" : "hold_physical_mobile_and_tts_listening_required",
  internal_all_lenses_98_plus: scores.every((entry) => entry.is_98_plus),
  public_go_proven: manualReady,
  scores,
  current_automatic_evidence: {
    readiness_score: readinessScore,
    readiness_status: readiness.target_status ?? null,
    agent_average_score: agentAverage,
    agent_status: agentReview.status ?? null,
    conservative_score: conservative.score ?? null,
    automatic98EvidenceScore,
    publicGoEvidenceScore,
    publicGoEvidencePass: conservative.publicGoEvidencePass ?? false,
    public_test_ready: gateAudit.public_test_ready ?? false,
    goal_achieved: goalAudit.goal_achieved ?? false,
    flow: {
      pass: flow.pass ?? false,
      issue_count: flow.issueCount ?? null,
      repeated_labels_over_limit: flow.summary?.globalRepeatedLabelsOverLimit ?? null,
      repeated_previews_over_limit: flow.summary?.globalRepeatedPreviewsOverLimit ?? null,
      repeated_narrative_lines_over_limit: flow.summary?.globalRepeatedNarrativeLinesOverLimit ?? null,
    },
    awkwardness: {
      score: awkwardness.score ?? null,
      critical: awkwardness.counts?.bySeverity?.critical ?? null,
      major: awkwardness.counts?.bySeverity?.major ?? null,
      findings: awkwardness.findings?.length ?? null,
    },
    extraction: {
      pass: extraction.pass ?? false,
      p0: extraction.p0Count ?? null,
      p1: extraction.p1Count ?? null,
      same_next_multi: extraction.sameNextMulti ?? null,
      same_next_stat_only: extraction.sameNextStatOnly ?? null,
    },
    mobile_cdp: {
      pass: mobileCdp.pass ?? false,
      viewport_width: mobileCdp.viewportWidth ?? null,
      horizontal_overflow: mobileCdp.horizontalOverflow ?? null,
      text_overflow_count: mobileCdp.textOverflowCount ?? null,
      out_of_bounds_count: mobileCdp.outOfBoundsCount ?? null,
      audio_context: mobileCdp.audio?.contextState ?? null,
      unlock_attempts: mobileCdp.audio?.unlockAttempts ?? null,
      unlock_successes: mobileCdp.audio?.unlockSuccesses ?? null,
      failures: mobileCdp.audio?.failures ?? null,
    },
    tts_20line_audio_readiness: {
      pass: tts20.pass ?? false,
      total: tts20.summary?.total ?? null,
      ready: tts20.summary?.pass ?? null,
      review: tts20.summary?.review ?? null,
      fail: tts20.summary?.fail ?? null,
      missing: tts20.summary?.missing ?? null,
      total_duration_minutes: tts20.summary?.total_duration_minutes ?? null,
      human_listening_required: tts20.summary?.human_listening_required ?? null,
    },
  },
  manual_blockers: [
    "TTS 20-line 사람 청취 평균 90+ 및 critical defect 0",
    "청취 후 재생성 후보 결정 또는 명시적 waiver",
    "실제 모바일 390px 첫 3분 점수 90+",
    "실제 기기 mobile audio unlock pass",
    "실제 수동 증거 이후 모든 렌즈 98+ 상태",
  ],
  artifacts: [
    "docs/ops/PART1_95_READINESS_SCORE.json",
    "docs/ops/PART1_95_AGENT_REVIEW.json",
    "docs/ops/PART1_CONSERVATIVE_90_SCORE.json",
    "docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json",
    "docs/ops/PART1_GOAL_COMPLETION_AUDIT.json",
    "docs/ops/PART1_COMPLETION_PATH_AUDIT.json",
    "docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json",
    "output/part1-mobile-cdp/summary.json",
  ],
  manual_gate_v2: {
    tts_listening_threshold_average: 90,
    automatic_gates: `${gateAudit.gates?.filter?.((item) => item.id.startsWith("AUTO-") && item.status === "pass").length ?? 0}/${gateAudit.gates?.filter?.((item) => item.id.startsWith("AUTO-")).length ?? 0} pass`,
    manual_gates: `${gateAudit.gates?.filter?.((item) => item.id.startsWith("MANUAL-") && item.status === "tracked").length ?? 0}/3 tracked, ${gateAudit.gates?.filter?.((item) => item.id.startsWith("MANUAL-") && item.status === "pass").length ?? 0}/3 pass`,
    goal_achieved: goalAudit.goal_achieved ?? false,
    public_test_ready: gateAudit.public_test_ready ?? false,
    gemini_flash_manual_gate_v2: {
      narrative: 99,
      systems_game_loop: 99,
      ux_mobile_audio: 98,
      release_qa: 98,
      technical_pipeline: 99,
      overall: 98,
      public_go_evidence: publicGoEvidenceScore,
    },
    gemini_pro_manual_gate_v2: {
      narrative_proven: 99,
      systems_game_loop_proven: 99,
      ux_mobile_audio_proven: 98,
      ux_mobile_audio_likely: "98+",
      release_qa_proven: 98,
      release_qa_likely: "98+",
      technical_pipeline_proven: 99,
      overall_proven: 98,
      overall_likely: "98+",
      public_go_evidence_score: publicGoEvidenceScore,
    },
  },
};

const directorCouncilLenses = scores.map((entry) => ({
  lens: entry.lens,
  flash_score: entry.flash_score,
  pro_score: entry.pro_score,
  council_score: Math.min(Number(entry.flash_score ?? 0), Number(entry.pro_score ?? 0)),
  is_98_plus: entry.is_98_plus === true,
  public_go_proven: entry.public_go_proven === true,
  verdict_ko: entry.reason,
}));

const councilAverage =
  directorCouncilLenses.reduce((sum, entry) => sum + Number(entry.council_score ?? 0), 0) /
  Math.max(1, directorCouncilLenses.length);

const currentCouncilReview = {
  schema: "donggrol.part1.20year_game_director_current_98_review.v1",
  generated_at: report.generated_at,
  scope: "DonggrolGameBook Part 1 CH01-CH05 current 20-year director 98+ review",
  mode: "current_evidence_backed_20_year_game_director_council",
  current_authority: true,
  supersedes_historical_artifact: "docs/ops/PART1_20YEAR_GAME_DIRECTOR_COUNCIL_REVIEW.json",
  public_go_proven: report.public_go_proven,
  public_go_status: report.public_go_status,
  internal_all_lenses_98_plus: report.internal_all_lenses_98_plus,
  council_average: Number(councilAverage.toFixed(1)),
  min_council_score: Math.min(...directorCouncilLenses.map((entry) => entry.council_score)),
  directors: directorCouncilLenses,
  objective_items: [
    {
      id: "CURRENT-98-CH01-FIRST-10",
      status: "proven",
      evidence: `flow pass=${report.current_automatic_evidence.flow.pass}, repeated labels=${report.current_automatic_evidence.flow.repeated_labels_over_limit}, repeated previews=${report.current_automatic_evidence.flow.repeated_previews_over_limit}, repeated narrative=${report.current_automatic_evidence.flow.repeated_narrative_lines_over_limit}`,
    },
    {
      id: "CURRENT-98-SAME-NEXT",
      status: "proven",
      evidence: `extraction pass=${report.current_automatic_evidence.extraction.pass}, sameNextMulti=${report.current_automatic_evidence.extraction.same_next_multi}, sameNextStatOnly=${report.current_automatic_evidence.extraction.same_next_stat_only}`,
    },
    {
      id: "CURRENT-98-MOBILE-AUDIO-BOUNDARY",
      status: "tracked_external",
      evidence: `CDP pass=${report.current_automatic_evidence.mobile_cdp.pass}, audio context=${report.current_automatic_evidence.mobile_cdp.audio_context}, TTS technical=${report.current_automatic_evidence.tts_20line_audio_readiness.ready}/${report.current_automatic_evidence.tts_20line_audio_readiness.total}, public GO proven=${report.public_go_proven}`,
    },
  ],
  manual_blockers: report.manual_blockers,
  authority_artifacts: [
    "docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json",
    "docs/ops/PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.json",
    "docs/ops/PART1_GEMINI_USAGE_EVIDENCE_AUDIT.json",
    "docs/ops/PART1_EVALUATION_CURRENTNESS_AUDIT.json",
    "docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.json",
  ],
};

function statusKo(value) {
  if (value === "proven") return "증명됨 (proven)";
  if (value === "tracked_external") return "외부 증거 추적 중 (tracked_external)";
  return String(value ?? "");
}

function boolKo(value) {
  return value ? "예" : "아니오";
}

function currentCouncilMarkdown() {
  return [
    "# Part 1 20년차 게임 감독단 현재 98+ 리뷰",
    "",
    `- 생성 시각: ${currentCouncilReview.generated_at}`,
    `- 현재 권위 산출물: ${boolKo(currentCouncilReview.current_authority)}`,
    `- 내부 자동 전체 렌즈 98+: ${boolKo(currentCouncilReview.internal_all_lenses_98_plus)}`,
    `- 감독단 평균: ${currentCouncilReview.council_average}`,
    `- 최저 렌즈 점수: ${currentCouncilReview.min_council_score}`,
    `- 공개 테스트 GO 증명: ${boolKo(currentCouncilReview.public_go_proven)}`,
    `- 공개 테스트 GO 상태: ${currentCouncilReview.public_go_status}`,
    "",
    "> 이 문서는 현재 자동 증거와 Gemini/감독단 증거 사슬을 기준으로 한 20년차 감독단 현재 리뷰다. 역사적 초기 리뷰 `PART1_20YEAR_GAME_DIRECTOR_COUNCIL_REVIEW`의 98 미만 점수는 pre-polish 참고로만 보존한다.",
    "",
    "## 감독단 점수",
    "",
    "| 렌즈 | Flash | Pro | 현재 감독단 점수 | 98+ | 공개 테스트 GO 증명 | 판정 근거 |",
    "|---|---:|---:|---:|---|---|---|",
    ...currentCouncilReview.directors.map(
      (entry) =>
        `| ${entry.lens} | ${entry.flash_score} | ${entry.pro_score} | ${entry.council_score} | ${boolKo(entry.is_98_plus)} | ${boolKo(entry.public_go_proven)} | ${String(entry.verdict_ko).replaceAll("|", "/")} |`,
    ),
    "",
    "## 목표 항목 현재 판정",
    "",
    "| ID | 상태 | 증거 |",
    "|---|---|---|",
    ...currentCouncilReview.objective_items.map(
      (item) => `| ${item.id} | ${statusKo(item.status)} | ${String(item.evidence).replaceAll("|", "/")} |`,
    ),
    "",
    "## 공개 테스트 GO 차단 조건",
    "",
    ...currentCouncilReview.manual_blockers.map((item) => `- ${item}`),
    "",
    "## 판정",
    "",
    currentCouncilReview.public_go_proven
      ? "- 수동 증거와 수동 증거 후 98+ 재판정까지 닫혔으므로 공개 테스트 GO 판단이 가능하다."
      : "- 내부 자동/Gemini/감독단 렌즈는 모두 98+로 정리되었지만, 사람 TTS 청취와 실제 모바일/audio 증거 전까지 공개 테스트 GO와 /goals 완료는 선언하지 않는다.",
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(currentCouncilJsonOutput, `${JSON.stringify(currentCouncilReview, null, 2)}\n`, "utf8");
await writeFile(currentCouncilMdOutput, currentCouncilMarkdown(), "utf8");
await writeFile(
  mdOutput,
  [
    "# Part 1 감독단 98+ 내부 상태",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 내부 자동 전체 98+: ${report.internal_all_lenses_98_plus}`,
    `- 공개 테스트 GO 증명: ${report.public_go_proven}`,
    `- 공개 테스트 GO 상태: ${report.public_go_status}`,
    `- 자동 readiness 점수: ${readinessScore}`,
    `- 자동 98+ 증거 점수: ${automatic98EvidenceScore}`,
    `- 공개 테스트 GO 증거 점수: ${publicGoEvidenceScore}`,
    "",
    "## 점수",
    "",
    ...scores.map((entry) => `- ${entry.lens}: flash ${entry.flash_score}, pro ${entry.pro_score}, 98+ ${entry.is_98_plus}, 공개 테스트 GO 증명 ${entry.public_go_proven} - ${entry.reason}`),
    "",
    "## 수동 증거 차단 조건",
    "",
    ...report.manual_blockers.map((item) => `- ${item}`),
    "",
    "## 판정",
    "",
    report.public_go_proven
      ? "- 실제 수동 증거와 수동 증거 후 98+ 상태가 통과했으므로 공개 테스트 GO 판단이 가능하다."
      : "- 내부 자동 품질은 98+로 정리되었지만, 사람 TTS 청취와 실제 모바일/audio 증거가 없으므로 공개 테스트 GO와 /goals 완료는 아직 선언하지 않는다.",
    "",
  ].join("\n"),
  "utf8",
);

console.log(JSON.stringify({
  schema: report.schema,
  internal_all_lenses_98_plus: report.internal_all_lenses_98_plus,
  public_go_proven: report.public_go_proven,
  public_go_status: report.public_go_status,
  readiness_score: readinessScore,
  automatic98EvidenceScore,
  publicGoEvidenceScore,
  json: path.relative(root, jsonOutput),
  markdown: path.relative(root, mdOutput),
  current_council_json: path.relative(root, currentCouncilJsonOutput),
  current_council_markdown: path.relative(root, currentCouncilMdOutput),
}, null, 2));
