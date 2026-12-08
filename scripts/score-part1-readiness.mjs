import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "docs", "ops");
const outPath = path.join(outDir, "PART1_95_READINESS_SCORE.json");

function readText(relativePath) {
  const fullPath = path.join(root, relativePath);
  return fs.existsSync(fullPath) ? fs.readFileSync(fullPath, "utf8") : "";
}

function readJson(relativePath) {
  const text = readText(relativePath);
  if (!text) return null;
  try {
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return null;
  }
}

function weightedScore(items) {
  const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
  const total = items.reduce((sum, item) => sum + item.score * item.weight, 0);
  return Number((total / totalWeight).toFixed(1));
}

function countIssues(issues) {
  return Object.values(issues ?? {}).reduce((sum, value) => sum + (Array.isArray(value) ? value.length : 0), 0);
}

function representativePass(json) {
  if (!json) return false;
  if (json.pass === true && countIssues(json.issues) === 0) return true;
  if (json.issues) {
    const issueFree = countIssues(json.issues) === 0;
    const noBrokenText = Array.isArray(json.snapshots) ? json.snapshots.every((item) => item.hasBrokenText !== true) : true;
    return issueFree && noBrokenText && json.resultScreen?.screen === "RESULT";
  }
  return false;
}

function longRoutePass(json) {
  if (!json) return false;
  return json.pass === true &&
    Array.isArray(json.routes) &&
    json.routes.every((route) => route.reachedCh05Ending && route.finalScreen === "RESULT" && route.softLocks === 0);
}

function browserUsePass(json) {
  if (!json) return false;
  const reason = json.final?.reason ?? json.final?.summary?.reason;
  const currentChapter = json.final?.currentChapterId ?? json.final?.summary?.chapterHint ?? "5";
  const noConsoleErrors = (json.console_errors?.length ?? json.issues?.consoleErrors?.length ?? 0) === 0;
  return json.mode === "browser-use-iab" &&
    json.pass === true &&
    reason === "ch05-result" &&
    noConsoleErrors &&
    String(currentChapter).includes("5");
}

const flowAudit = readJson("output/part1-flow-audit/result.json");
const representativeQa = readJson("output/part1-representative-qa/result.json");
const longRoute = readJson("output/part1-long-route/summary.json");
const browserUseQa = readJson("docs/ops/PART1_BROWSER_USE_QA.json");
const agentReview = readJson("docs/ops/PART1_95_AGENT_REVIEW.json");
const extraction = readJson("docs/ops/PART1_EXTRACTION_QUALITY_AUDIT.json");
const awkwardness = readJson("docs/ops/PART1_AWKWARDNESS_AGENT_AUDIT.json");
const conservative = readJson("docs/ops/PART1_CONSERVATIVE_90_SCORE.json");
const mobileCdp = readJson("output/part1-mobile-cdp/summary.json");

const flowSummary = flowAudit?.summary ?? {};
const flowPass = flowAudit?.pass === true && Number(flowAudit?.issueCount ?? 0) === 0;
const repeatedClean =
  Number(flowSummary.globalRepeatedLabelsOverLimit ?? 99) === 0 &&
  Number(flowSummary.globalRepeatedPreviewsOverLimit ?? 99) === 0 &&
  Number(flowSummary.globalRepeatedNarrativeLinesOverLimit ?? 99) === 0 &&
  Number(flowSummary.selfLoopChoices ?? 99) === 0;
const extractionPass =
  extraction?.pass === true &&
  Number(extraction.p0Count ?? 999) === 0 &&
  Number(extraction.p1Count ?? 999) === 0 &&
  Number(extraction.sameNextMulti ?? 999) === 0 &&
  Number(extraction.sameNextStatOnly ?? 999) === 0;
const awkwardnessClean =
  awkwardness?.targetStatus === "pass" &&
  Number(awkwardness.findings?.length ?? 0) === 0 &&
  Number(awkwardness.counts?.bySeverity?.critical ?? 0) === 0 &&
  Number(awkwardness.counts?.bySeverity?.major ?? 0) === 0;
const mobileCdpPass =
  mobileCdp?.pass === true &&
  mobileCdp.viewportWidth === 390 &&
  mobileCdp.horizontalOverflow === false &&
  (mobileCdp.audioUnlockProven === true || Number(mobileCdp.audio?.unlockSuccesses ?? 0) > 0) &&
  (mobileCdp.audioContextProvenRunning === true || mobileCdp.audio?.contextState === "running");
const automatic98 = Number(conservative?.automatic98EvidenceScore ?? 0) >= 98;

const contentFlowScore = flowPass && repeatedClean && awkwardnessClean ? 99 : flowPass ? 94 : 72;
const choiceAgencyScore = flowPass &&
  repeatedClean &&
  extractionPass &&
  Number(flowSummary.conditionalChoices ?? 0) >= 35
    ? 99
    : flowPass
      ? 92
      : 74;
const threatUxScore = extractionPass && mobileCdpPass ? 98 : extractionPass ? 94 : 76;
const uiCopyScore = awkwardnessClean && mobileCdpPass ? 98 : awkwardnessClean ? 96 : 78;
const routeCompletionScore = browserUsePass(browserUseQa)
  ? 99
  : longRoutePass(longRoute) && representativePass(representativeQa)
    ? 98
    : representativePass(representativeQa)
      ? 88
      : 72;

const averageAgentScore = Number(agentReview?.average_score ?? 0);
const agentReviewPass = averageAgentScore >= 9.8 &&
  Number(agentReview?.category_minimums?.choice_agency ?? 0) >= 9.8 &&
  Number(agentReview?.category_minimums?.threat_ux ?? 0) >= 9.8 &&
  Number(agentReview?.category_minimums?.copy_ui ?? 0) >= 9.8;
const agentReviewScore = agentReviewPass ? Math.round(averageAgentScore * 10) : Math.max(70, Math.round(averageAgentScore * 10));

const categories = [
  { id: "content_flow", title: "Content / Flow Audit", score: contentFlowScore, weight: 22 },
  { id: "choice_agency", title: "Choice Agency", score: choiceAgencyScore, weight: 21 },
  { id: "threat_ux", title: "Threat UX / Boss Profiles", score: threatUxScore, weight: 17 },
  { id: "event_ui_copy", title: "Event UI / Korean Copy", score: uiCopyScore, weight: 14 },
  { id: "route_completion", title: "Representative Route Completion", score: routeCompletionScore, weight: 14 },
  { id: "agent_review", title: "5-Agent Immersion Review", score: agentReviewScore, weight: 12 },
];

const blockers = [
  flowPass ? null : "FLOW-001 npm run qa:part1:flow did not pass.",
  Number(flowSummary.conditionalChoices ?? 0) >= 35 ? null : "FLOW-002 conditional choices are below 35.",
  repeatedClean ? null : "FLOW-003 repeated labels/previews/narrative lines remain.",
  extractionPass ? null : "EXTRACTION-001 extraction or same-next audit is not clean.",
  browserUsePass(browserUseQa) || (longRoutePass(longRoute) && representativePass(representativeQa))
    ? null
    : "ROUTE-001 route completion has not proven CH05 RESULT completion.",
  agentReviewPass ? null : "REVIEW-001 5-agent average score is below 9.8 or a key category is below 9.8.",
].filter(Boolean);

const wholePart1Score = weightedScore(categories);
const report = {
  schema: "donggrol.part1.readiness_score.v2",
  generated_at: new Date().toISOString(),
  whole_part1_score: wholePart1Score,
  target_score: 98,
  target_status: blockers.length === 0 && wholePart1Score >= 98 ? "pass_98_internal" : wholePart1Score >= 95 ? "pass" : "blocked",
  categories,
  gates: {
    flow_audit_pass: flowPass,
    repeated_copy_clean: repeatedClean,
    extraction_pass: extractionPass,
    awkwardness_clean: awkwardnessClean,
    browser_use_qa_pass: browserUsePass(browserUseQa),
    representative_qa_pass: representativePass(representativeQa),
    long_route_pass: longRoutePass(longRoute),
    mobile_cdp_pass: mobileCdpPass,
    agent_review_pass: agentReviewPass,
    average_agent_score: averageAgentScore,
    automatic98EvidenceScore: conservative?.automatic98EvidenceScore ?? null,
    publicGoEvidencePass: conservative?.publicGoEvidencePass ?? false,
  },
  blockers,
  note:
    "Part 1 readiness v2 measures internal automatic content/system readiness. Public GO remains outside this score until manual TTS listening and physical mobile/audio evidence pass.",
};

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(outPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");

console.log(JSON.stringify({
  whole_part1_score: report.whole_part1_score,
  target_status: report.target_status,
  gates: report.gates,
  blockers: report.blockers,
  output: path.relative(root, outPath),
}, null, 2));

if (report.whole_part1_score < 95 || report.blockers.length > 0) {
  process.exitCode = 1;
}
