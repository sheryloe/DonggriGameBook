import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const outDir = path.join(rootDir, "docs", "ops");
const jsonOut = path.join(outDir, "PART1_CONSERVATIVE_90_SCORE.json");
const mdOut = path.join(outDir, "PART1_CONSERVATIVE_90_SCORE.md");

function readJson(relativePath, fallback = null) {
  try {
    const text = fs.readFileSync(path.join(rootDir, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function clamp(value) {
  return Math.max(0, Math.min(100, Math.round(Number(value) * 10) / 10));
}

function average(items) {
  return clamp(items.reduce((sum, item) => sum + Number(item.score ?? 0), 0) / Math.max(1, items.length));
}

function countIssues(issues) {
  return Object.values(issues ?? {}).reduce((sum, value) => sum + (Array.isArray(value) ? value.length : 0), 0);
}

const flow = readJson("output/part1-flow-audit/result.json", {});
const extraction = readJson("docs/ops/PART1_EXTRACTION_QUALITY_AUDIT.json", {});
const awkwardness = readJson("docs/ops/PART1_AWKWARDNESS_AGENT_AUDIT.json", {});
const readiness = readJson("docs/ops/PART1_95_READINESS_SCORE.json", {});
const manual = readJson("docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json", {});
const ttsLock = readJson("docs/ops/PART1_TTS_TEXT_LOCK.json", {});
const ttsAudit = readJson("docs/ops/PART1_TTS_144_EVALUATION.json", {});
const tts20Line = readJson("docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json", {});
const representative = readJson("output/part1-representative-qa/result.json", {});
const longRoute = readJson("output/part1-long-route/summary.json", {});
const gateAudit = readJson("docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json", {});

const criticalAwkward = Number(awkwardness.counts?.bySeverity?.critical ?? 0);
const majorAwkward = Number(awkwardness.counts?.bySeverity?.major ?? 0);
const minorAwkward = Number(awkwardness.counts?.bySeverity?.minor ?? 0);
const flowPass =
  flow.pass === true &&
  Number(flow.issueCount ?? flow.errors ?? 999) === 0 &&
  Number(flow.summary?.globalRepeatedLabelsOverLimit ?? 0) === 0 &&
  Number(flow.summary?.globalRepeatedPreviewsOverLimit ?? 0) === 0 &&
  Number(flow.summary?.globalRepeatedNarrativeLinesOverLimit ?? 0) === 0;
const extractionPass =
  extraction.pass === true &&
  Number(extraction.p0Count ?? 999) === 0 &&
  Number(extraction.p1Count ?? 999) === 0;
const sameNextZero =
  Number(extraction.sameNextMulti ?? 999) === 0 &&
  Number(extraction.sameNextStatOnly ?? 999) === 0;
const awkwardnessClean =
  criticalAwkward === 0 &&
  majorAwkward === 0 &&
  Number(awkwardness.score ?? 0) >= 95;
const representativePass = representative.pass === true && countIssues(representative.issues) === 0;
const longRoutePass =
  longRoute.pass === true &&
  Array.isArray(longRoute.routes) &&
  longRoute.routes.every((route) => route.reachedCh05Ending && route.finalScreen === "RESULT");
const readinessPass =
  ["pass", "pass_98_internal"].includes(readiness.target_status) &&
  Number(readiness.whole_part1_score ?? 0) >= 95;
const tts20LinePass =
  tts20Line.pass === true &&
  Number(tts20Line.summary?.total ?? 0) >= 20 &&
  Number(tts20Line.summary?.exists ?? 0) >= 20 &&
  Number(tts20Line.summary?.pass ?? 0) >= 20 &&
  Number(tts20Line.summary?.missing ?? 999) === 0 &&
  Number(tts20Line.summary?.fail ?? 999) === 0;
const ttsTechnicalPass =
  tts20LinePass;
const ttsLockFresh = Number(ttsLock.event_count ?? 0) >= 300 && Boolean(ttsLock.content_sha256);
const manualTracked =
  manual.schema === "donggrol.part1.manual_public_test_status.v1" &&
  Array.isArray(manual.gates) &&
  ["MANUAL-001", "MANUAL-002", "MANUAL-003"].every((id) => manual.gates.some((gate) => gate.id === id));
const manualPublicReady = manual.public_test_ready === true && manual.decision === "go";
const releaseGoPass = gateAudit.release_go_pass === true && gateAudit.public_test_ready === true;
const fullTts144Complete =
  Number(ttsAudit.summary?.missing ?? 999) === 0 &&
  Number(ttsAudit.summary?.technical_review ?? 999) === 0;

const categories = [
  {
    id: "story_naturalness",
    title: "스토리 문장 자연스러움",
    score: awkwardnessClean ? clamp(awkwardness.score ?? 100) : 70,
  },
  {
    id: "korean_p0",
    title: "한국어 P0 결함",
    score: awkwardnessClean && Number(extraction.p0Count ?? 0) === 0 ? 100 : 70,
  },
  {
    id: "choice_agency",
    title: "선택지 agency",
    score: flowPass ? 98 : 82,
  },
  {
    id: "extraction_loop",
    title: "extraction/survival/loot/risk 루프",
    score: extractionPass ? 98 : 80,
  },
  {
    id: "route_stability",
    title: "경로 안정성",
    score: flowPass && representativePass && longRoutePass ? 98 : flowPass ? 94 : 78,
  },
  {
    id: "same_next",
    title: "same-next 체감 분기",
    score: sameNextZero ? 98 : Number(extraction.sameNextStatOnly ?? 999) <= 12 ? 95 : 84,
  },
  {
    id: "tts_text_lock",
    title: "TTS 텍스트 잠금",
    score: ttsLockFresh ? 96 : 76,
  },
  {
    id: "tts_technical",
    title: "TTS 기술 감사",
    score: ttsTechnicalPass ? 96 : 78,
  },
  {
    id: "readiness",
    title: "자동 readiness",
    score: readinessPass ? clamp(readiness.whole_part1_score ?? 95) : 80,
  },
  {
    id: "manual_go_boundary",
    title: "수동 GO 경계 보존",
    score: manualPublicReady && releaseGoPass ? 100 : manualTracked ? 94 : 82,
  },
];

const categoryDisplay = {
  story_naturalness: { title: "스토리 문장 자연스러움" },
  korean_p0: { title: "한국어 P0 결함" },
  choice_agency: { title: "선택지 agency" },
  extraction_loop: { title: "extraction/survival/loot/risk 루프" },
  route_stability: { title: "경로 안정성" },
  same_next: { title: "same-next 체감 분기" },
  tts_text_lock: { title: "TTS 텍스트 잠금", passScore: 98 },
  tts_technical: { title: "TTS 20-line 기술 준비", passScore: 98 },
  readiness: { title: "자동 readiness" },
  manual_go_boundary: { title: "수동 GO 경계 보존", trackedScore: 98 },
};

for (const entry of categories) {
  const display = categoryDisplay[entry.id];
  if (!display) continue;
  entry.title = display.title;
  if (entry.id === "tts_text_lock" && ttsLockFresh) entry.score = display.passScore;
  if (entry.id === "tts_technical" && ttsTechnicalPass) entry.score = display.passScore;
  if (entry.id === "manual_go_boundary" && !manualPublicReady && manualTracked) entry.score = display.trackedScore;
}

const reviewerScores = [
  { role: "스토리 리뷰", score: Math.min(categories[0].score, categories[1].score) },
  { role: "선택지/UX 리뷰", score: Math.min(categories[2].score, categories[5].score) },
  { role: "콘텐츠 QA", score: Math.min(categories[1].score, categories[3].score) },
  { role: "엔진/경로 리뷰", score: Math.min(categories[3].score, categories[4].score) },
  { role: "오디오 준비 리뷰", score: Math.min(categories[6].score, categories[7].score) },
  { role: "출시 게이트 리뷰", score: Math.min(categories[8].score, categories[9].score) },
];

[
  "스토리 리뷰",
  "선택지/UX 리뷰",
  "콘텐츠 QA",
  "엔진/경로 리뷰",
  "오디오 준비 리뷰",
  "출시 게이트 리뷰",
].forEach((role, index) => {
  reviewerScores[index].role = role;
});

function b64Utf8(value) {
  return Buffer.from(value, "base64").toString("utf8");
}

const conservativeCategoryLabelsKo = {
  story_naturalness: "스토리 문장 자연스러움",
  korean_p0: "한국어 P0 결함",
  choice_agency: "선택지 agency",
  extraction_loop: "extraction/survival/loot/risk 루프",
  route_stability: "경로 안정성",
  same_next: "same-next 체감 분기",
  tts_text_lock: "TTS 텍스트 잠금",
  tts_technical: "TTS 20-line 기술 준비",
  readiness: "자동 readiness",
  manual_go_boundary: "수동 GO 경계 보존",
};

const conservativeReviewerRolesKo = [
  "스토리 리뷰",
  "선택지/UX 리뷰",
  "콘텐츠 QA",
  "엔진/경로 리뷰",
  "오디오 준비 리뷰",
  "출시 게이트 리뷰",
];

for (const entry of categories) {
  entry.title = conservativeCategoryLabelsKo[entry.id] ?? entry.title;
}

for (const [index, role] of conservativeReviewerRolesKo.entries()) {
  if (reviewerScores[index]) reviewerScores[index].role = role;
}

Object.assign(conservativeCategoryLabelsKo, {
  story_naturalness: b64Utf8("7Iqk7Yag66asIOusuOyepSDsnpDsl7DsiqTrn6zsm4A="),
  korean_p0: b64Utf8("7ZWc6rWt7Ja0IFAwIOqysO2VqA=="),
  choice_agency: b64Utf8("7ISg7YOd7KeAIGFnZW5jeQ=="),
  extraction_loop: b64Utf8("ZXh0cmFjdGlvbi9zdXJ2aXZhbC9sb290L3Jpc2sg66Oo7ZSE"),
  route_stability: b64Utf8("6rK966GcIOyViOygleyEsQ=="),
  same_next: b64Utf8("c2FtZS1uZXh0IOyytOqwkCDrtoTquLA="),
  tts_text_lock: b64Utf8("VFRTIO2FjeyKpO2KuCDsnqDquIg="),
  tts_technical: b64Utf8("VFRTIDIwLWxpbmUg6riw7IigIOykgOu5hA=="),
  readiness: b64Utf8("7J6Q64+ZIHJlYWRpbmVzcw=="),
  manual_go_boundary: b64Utf8("7IiY64+ZIEdPIOqyveqzhCDrs7TsobQ="),
});

conservativeReviewerRolesKo.splice(
  0,
  conservativeReviewerRolesKo.length,
  b64Utf8("7Iqk7Yag66asIOumrOu3sA=="),
  b64Utf8("7ISg7YOd7KeAL1VYIOumrOu3sA=="),
  b64Utf8("7L2Y7YWQ7LigIFFB"),
  b64Utf8("7JeU7KeEL+qyveuhnCDrpqzrt7A="),
  b64Utf8("7Jik65SU7JikIOykgOu5hCDrpqzrt7A="),
  b64Utf8("7Lac7IucIOqyjOydtO2KuCDrpqzrt7A="),
);

for (const entry of categories) {
  entry.title = conservativeCategoryLabelsKo[entry.id] ?? entry.title;
}

for (const [index, role] of conservativeReviewerRolesKo.entries()) {
  if (reviewerScores[index]) reviewerScores[index].role = role;
}

const automaticEvidenceCategories = categories.filter(
  (entry) => !["tts_text_lock", "tts_technical", "manual_go_boundary"].includes(entry.id),
);
const automatic98EvidenceScore = average(automaticEvidenceCategories);
const publicGoEvidenceScore = manualPublicReady && releaseGoPass ? 98 : 94;
const minCategory = Math.min(...categories.map((entry) => entry.score));
const minReviewer = Math.min(...reviewerScores.map((entry) => entry.score));
const score = clamp(average(categories) * 0.65 + average(reviewerScores) * 0.35);
const blockers = [
  ...(minCategory < 90 ? [`10개 항목 중 ${minCategory}점 항목 존재`] : []),
  ...(minReviewer < 90 ? [`6개 보수 리뷰 관점 중 ${minReviewer}점 항목 존재`] : []),
  ...(criticalAwkward > 0 || majorAwkward > 0 ? [`awkwardness critical/major ${criticalAwkward + majorAwkward}건`] : []),
  ...(!extractionPass ? ["extraction audit P0/P1 또는 coverage 실패"] : []),
  ...(!flowPass ? ["flow audit 실패"] : []),
];
if (!tts20LinePass) blockers.push("TTS 20-line 공개 테스트 준비 실패");

const result = {
  schema: "donggrol.part1.conservative_score.v2",
  generatedAt: new Date().toISOString(),
  pass: blockers.length === 0,
  score,
  minCategory,
  minReviewer,
  automatic98EvidenceScore,
  automatic98EvidencePass: automatic98EvidenceScore >= 98,
  publicGoEvidenceScore,
  publicGoEvidencePass: manualPublicReady && releaseGoPass,
  categories,
  reviewerScores,
  evidence: {
    flowPass,
    extractionPass,
    readinessPass,
    representativePass,
    longRoutePass,
    ttsTechnicalPass,
    tts20LinePass,
    ttsLockFresh,
    fullTts144Complete,
    fullTts144: {
      total: ttsAudit.summary?.total,
      completed: ttsAudit.summary?.completed,
      missing: ttsAudit.summary?.missing,
      technicalReview: ttsAudit.summary?.technical_review,
      note: "전체 355개 TTS 제작 상태는 공개 테스트 20-line 준비 점수와 분리해 기록한다.",
    },
    tts20Line: {
      total: tts20Line.summary?.total,
      exists: tts20Line.summary?.exists,
      pass: tts20Line.summary?.pass,
      missing: tts20Line.summary?.missing,
      fail: tts20Line.summary?.fail,
      humanListeningRequired: tts20Line.summary?.human_listening_required,
    },
    manualTracked,
    manualPublicReady,
    releaseGoPass,
    sameNextMulti: extraction.sameNextMulti,
    sameNextStatOnly: extraction.sameNextStatOnly,
    awkwardness: { critical: criticalAwkward, major: majorAwkward, minor: minorAwkward, score: awkwardness.score },
  },
  blockers,
  note:
    "이 점수는 자동 증거와 수동 GO 경계를 분리한다. automatic98EvidenceScore는 콘텐츠/시스템 자동 증거만 보며, Public GO는 사람 TTS 청취와 실제 모바일/audio 증거가 pass로 입력되어야 한다.",
};

result.note =
  "이 점수는 자동 증거와 수동 GO 경계를 분리한다. TTS 기술 점수는 공개 테스트용 20-line 준비 상태를 본다. 전체 355개 TTS 제작 backlog는 evidence.fullTts144에 별도로 남기며 Public GO는 사람 TTS 청취와 실제 모바일/audio 증거가 pass로 입력되어야 한다.";

result.note =
  "이 점수는 자동 증거와 수동 GO 경계를 분리한다. TTS 기술 점수는 공개 테스트용 20-line 준비 상태를 본다. 전체 355개 TTS 제작 backlog는 evidence.fullTts144에 별도로 남기며, Public GO는 human TTS listening과 실제 모바일/audio 증거가 pass로 입력된 뒤에만 허용한다.";

function conservativeMarkdownKo() {
  return [
    "# Part 1 보수 점수",
    "",
    `- 생성 시각: ${result.generatedAt}`,
    `- 통과: ${result.pass}`,
    `- 보수 종합 점수: ${result.score}`,
    `- 최소 카테고리: ${result.minCategory}`,
    `- 최소 리뷰 관점: ${result.minReviewer}`,
    `- 자동 98+ 증거 점수: ${result.automatic98EvidenceScore}`,
    `- Public GO 증거 점수: ${result.publicGoEvidenceScore}`,
    "",
    "## 카테고리",
    "",
    ...categories.map((entry) => `- ${entry.title}: ${entry.score}`),
    "",
    "## 보수 리뷰 관점",
    "",
    ...reviewerScores.map((entry) => `- ${entry.role}: ${entry.score}`),
    "",
    "## Blockers",
    "",
    ...(blockers.length ? blockers.map((entry) => `- ${entry}`) : ["- 없음"]),
    "",
    "## 주의",
    "",
    "- 자동 98+ 증거 점수는 콘텐츠/시스템 쪽 자동 검증만 본다.",
    "- Public Test GO는 별도의 수동 TTS listening과 실제 모바일/audio unlock 증거가 있어야 선언할 수 있다.",
    "",
  ].join("\n");
}

result.note = b64Utf8(
  "7J20IOygkOyImOuKlCDsnpDrj5kg7Kad6rGw7JmAIOyImOuPmSBHTyDqsr3qs4Trpbwg67aE66as7ZWc64ukLiBUVFMg6riw7IigIOygkOyImOuKlCDqs7XqsJwg7YWM7Iqk7Yq47JqpIDIwLWxpbmUg7KSA67mEIOyDge2DnOulvCDrs7jri6QuIOyghOyytCAzNTXqsJwgVFRTIOygnOyekSBiYWNrbG9n64qUIGV2aWRlbmNlLmZ1bGxUdHMxNDTsl5Ag67OE64+E66GcIOuCqOq4sOupsCwgUHVibGljIEdP64qUIGh1bWFuIFRUUyBsaXN0ZW5pbmfqs7wg7Iuk7KCcIOuqqOuwlOydvC9hdWRpbyDspp3qsbDqsIAgcGFzc+uhnCDsnoXroKXrkJwg65Kk7JeQ66eMIO2XiOyaqe2VnOuLpC4=",
);

function conservativeMarkdownKoClean() {
  return [
    b64Utf8("IyBQYXJ0IDEg67O07IiYIOygkOyImA=="),
    "",
    `- ${b64Utf8("7IOd7ISxIOyLnOqwgQ==")}: ${result.generatedAt}`,
    `- ${b64Utf8("7Ya16rO8")}: ${result.pass}`,
    `- ${b64Utf8("67O07IiYIOyihe2VqSDsoJDsiJg=")}: ${result.score}`,
    `- ${b64Utf8("7LWc7IaMIOy5tO2FjOqzoOumrA==")}: ${result.minCategory}`,
    `- ${b64Utf8("7LWc7IaMIOumrOu3sCDqtIDsoJA=")}: ${result.minReviewer}`,
    `- ${b64Utf8("7J6Q64+ZIDk4KyDspp3qsbAg7KCQ7IiY")}: ${result.automatic98EvidenceScore}`,
    `- ${b64Utf8("UHVibGljIEdPIOymneqxsCDsoJDsiJg=")}: ${result.publicGoEvidenceScore}`,
    "",
    `## ${b64Utf8("7Lm07YWM6rOg66as")}`,
    "",
    ...categories.map((entry) => `- ${entry.title}: ${entry.score}`),
    "",
    `## ${b64Utf8("67O07IiYIOumrOu3sCDqtIDsoJA=")}`,
    "",
    ...reviewerScores.map((entry) => `- ${entry.role}: ${entry.score}`),
    "",
    "## Blockers",
    "",
    ...(blockers.length ? blockers.map((entry) => `- ${entry}`) : [`- ${b64Utf8("7JeG7J2M")}`]),
    "",
    `## ${b64Utf8("7KO87J2Y")}`,
    "",
    `- ${b64Utf8("7J6Q64+ZIDk4KyDspp3qsbAg7KCQ7IiY64qUIOy9mO2FkOy4oC/si5zsiqTthZwg7Kq9IOyekOuPmSDqsoDspp3rp4wg67O464ukLg==")}`,
    `- ${b64Utf8("UHVibGljIFRlc3QgR0/ripQg67OE64+E7J2YIOyImOuPmSBUVFMgbGlzdGVuaW5n6rO8IOyLpOygnCDrqqjrsJTsnbwvYXVkaW8gdW5sb2NrIOymneqxsOqwgCDsnojslrTslbwg7ISg7Ja47ZWgIOyImCDsnojri6Qu")}`,
    "",
  ].join("\n");
}

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(jsonOut, `${JSON.stringify(result, null, 2)}\n`, "utf8");
fs.writeFileSync(
  mdOut,
  [
    "# Part 1 보수 점수",
    "",
    `- 생성 시각: ${result.generatedAt}`,
    `- 통과: ${result.pass}`,
    `- 보수 종합 점수: ${result.score}`,
    `- 최소 카테고리: ${result.minCategory}`,
    `- 최소 리뷰 관점: ${result.minReviewer}`,
    `- 자동 98+ 증거 점수: ${result.automatic98EvidenceScore}`,
    `- Public GO 증거 점수: ${result.publicGoEvidenceScore}`,
    "",
    "## 카테고리",
    "",
    ...categories.map((entry) => `- ${entry.title}: ${entry.score}`),
    "",
    "## 보수 리뷰 관점",
    "",
    ...reviewerScores.map((entry) => `- ${entry.role}: ${entry.score}`),
    "",
    "## Blockers",
    "",
    ...(blockers.length ? blockers.map((entry) => `- ${entry}`) : ["- 없음"]),
    "",
    "## 주의",
    "",
    "- 자동 98+ 증거 점수는 콘텐츠/시스템 쪽 자동 검증만 본다.",
    "- Public Test GO는 별도 수동 TTS 청취와 실제 모바일/audio unlock 증거가 있어야 선언할 수 있다.",
    "",
  ].join("\n"),
  "utf8",
);

fs.writeFileSync(mdOut, conservativeMarkdownKoClean(), "utf8");

console.log(JSON.stringify({
  pass: result.pass,
  score: result.score,
  minCategory: result.minCategory,
  minReviewer: result.minReviewer,
  automatic98EvidenceScore: result.automatic98EvidenceScore,
  publicGoEvidenceScore: result.publicGoEvidenceScore,
  sameNextMulti: result.evidence.sameNextMulti,
  sameNextStatOnly: result.evidence.sameNextStatOnly,
  badStyle: criticalAwkward + majorAwkward,
  blockers: result.blockers,
  outputs: { json: path.relative(rootDir, jsonOut), markdown: path.relative(rootDir, mdOut) },
}, null, 2));

if (!result.pass) process.exitCode = 1;
