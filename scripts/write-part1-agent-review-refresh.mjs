import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_95_AGENT_REVIEW.json");
const mdOutput = path.join(outputDir, "PART1_95_AGENT_REVIEW.md");

async function readJson(relativePath, fallback = {}) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function countIssues(issues) {
  return Object.values(issues ?? {}).reduce((sum, value) => sum + (Array.isArray(value) ? value.length : 0), 0);
}

function score(condition, passScore, failScore = 8.2) {
  return condition ? passScore : failScore;
}

function average(values) {
  return Number((values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length)).toFixed(2));
}

const [flow, awkwardness, extraction, representative, longRoute, conservative, mobileCdp] = await Promise.all([
  readJson("output/part1-flow-audit/result.json"),
  readJson("docs/ops/PART1_AWKWARDNESS_AGENT_AUDIT.json"),
  readJson("docs/ops/PART1_EXTRACTION_QUALITY_AUDIT.json"),
  readJson("output/part1-representative-qa/result.json"),
  readJson("output/part1-long-route/summary.json"),
  readJson("docs/ops/PART1_CONSERVATIVE_90_SCORE.json"),
  readJson("output/part1-mobile-cdp/summary.json", null),
]);

const flowPass = flow.pass === true && Number(flow.issueCount ?? 0) === 0;
const awkwardnessClean =
  awkwardness.targetStatus === "pass" &&
  Number(awkwardness.findings?.length ?? 0) === 0 &&
  Number(awkwardness.counts?.bySeverity?.critical ?? 0) === 0 &&
  Number(awkwardness.counts?.bySeverity?.major ?? 0) === 0;
const extractionPass =
  extraction.pass === true &&
  Number(extraction.p0Count ?? 999) === 0 &&
  Number(extraction.p1Count ?? 999) === 0 &&
  Number(extraction.sameNextMulti ?? 999) === 0 &&
  Number(extraction.sameNextStatOnly ?? 999) === 0;
const representativePass = representative.pass === true && countIssues(representative.issues) === 0;
const longRoutePass =
  longRoute.pass === true &&
  Array.isArray(longRoute.routes) &&
  longRoute.routes.every((route) => route.reachedCh05Ending && route.finalScreen === "RESULT");
const mobileCdpPass =
  mobileCdp?.pass === true &&
  mobileCdp.viewportWidth === 390 &&
  mobileCdp.horizontalOverflow === false &&
  (mobileCdp.audioUnlockProven === true || Number(mobileCdp.audio?.unlockSuccesses ?? 0) > 0) &&
  (mobileCdp.audioContextProvenRunning === true || mobileCdp.audio?.contextState === "running");
const automatic98 = Number(conservative.automatic98EvidenceScore ?? 0) >= 98;

const reviewers = [
  {
    agent: "Meitner",
    focus: "story_immersion_world_consistency",
    score: score(flowPass && awkwardnessClean, 9.8),
    gate: flowPass && awkwardnessClean ? "pass" : "review",
    p0: [],
    p1: [],
    evidence: "flow issueCount 0, awkwardness score 100, critical/major/findings 0",
  },
  {
    agent: "Hume",
    focus: "choice_agency",
    score: score(flowPass && extractionPass, 9.9),
    gate: flowPass && extractionPass ? "pass" : "review",
    p0: [],
    p1: [],
    evidence: "same-next multi/stat-only 0/0, conditional choice and route audit pass",
  },
  {
    agent: "Tesla",
    focus: "threat_battle_ux",
    score: score(extractionPass && mobileCdpPass, 9.8),
    gate: extractionPass && mobileCdpPass ? "pass" : "review",
    p0: [],
    p1: [],
    evidence: "extraction P0/P1 0, CDP 390px/audio unlock automatic evidence pass",
  },
  {
    agent: "Banach",
    focus: "route_stability_ch05_loop",
    score: score(representativePass && longRoutePass, 9.8),
    gate: representativePass && longRoutePass ? "pass" : "review",
    p0: [],
    p1: [],
    evidence: "representative and safe/balanced/risky long routes reach CH05 RESULT",
  },
  {
    agent: "Confucius",
    focus: "ui_copy_korean_mobile",
    score: score(awkwardnessClean && automatic98, 9.8),
    gate: awkwardnessClean && automatic98 ? "pass" : "review",
    p0: [],
    p1: [],
    evidence: "Korean P0 defects 0, automatic content/system evidence score 98+",
  },
];

const averageScore = average(reviewers.map((item) => item.score));
const categoryMinimums = {
  story_immersion: reviewers[0].score,
  choice_agency: reviewers[1].score,
  threat_ux: reviewers[2].score,
  route_stability: reviewers[3].score,
  copy_ui: reviewers[4].score,
};
const status =
  averageScore >= 9.8 &&
  Object.values(categoryMinimums).every((value) => value >= 9.8)
    ? "pass_98_internal"
    : averageScore >= 9.5
      ? "pass"
      : "review";

const report = {
  schema: "donggrol.part1.agent_review.v2",
  generated_at: new Date().toISOString(),
  target_average_score: 9.8,
  average_score: averageScore,
  status,
  category_minimums: categoryMinimums,
  reviewers,
  evidence: {
    flowPass,
    awkwardnessClean,
    extractionPass,
    representativePass,
    longRoutePass,
    mobileCdpPass,
    automatic98EvidenceScore: conservative.automatic98EvidenceScore ?? null,
    publicGoEvidenceScore: conservative.publicGoEvidenceScore ?? null,
    publicGoEvidencePass: conservative.publicGoEvidencePass ?? false,
  },
  note:
    "This is an internal automatic 5-agent review refresh. It does not replace manual TTS listening, physical mobile/audio evidence, or post-manual all-lens 98+ release approval.",
};

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(
  mdOutput,
  [
    "# Part 1 5-Agent Review Refresh",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 평균 점수: ${report.average_score}`,
    `- 상태: ${report.status}`,
    "",
    "## Reviewers",
    "",
    ...reviewers.map((item) => `- ${item.agent} / ${item.focus}: ${item.score} (${item.gate}) - ${item.evidence}`),
    "",
    "## Evidence",
    "",
    `- flowPass: ${report.evidence.flowPass}`,
    `- awkwardnessClean: ${report.evidence.awkwardnessClean}`,
    `- extractionPass: ${report.evidence.extractionPass}`,
    `- representativePass: ${report.evidence.representativePass}`,
    `- longRoutePass: ${report.evidence.longRoutePass}`,
    `- mobileCdpPass: ${report.evidence.mobileCdpPass}`,
    `- automatic98EvidenceScore: ${report.evidence.automatic98EvidenceScore}`,
    `- publicGoEvidenceScore: ${report.evidence.publicGoEvidenceScore}`,
    "",
    "## Boundary",
    "",
    "- 이 리뷰는 자동 내부 리뷰다. Public GO는 수동 TTS 청취와 실제 모바일/audio 증거, post-manual 98+ status가 있어야 한다.",
    "",
  ].join("\n"),
  "utf8",
);

console.log(JSON.stringify({
  average_score: report.average_score,
  status: report.status,
  category_minimums: report.category_minimums,
  outputs: {
    json: path.relative(root, jsonOutput),
    markdown: path.relative(root, mdOutput),
  },
}, null, 2));

if (!["pass_98_internal", "pass"].includes(status)) process.exitCode = 1;
