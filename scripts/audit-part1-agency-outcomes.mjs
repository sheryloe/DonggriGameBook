import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_AGENCY_OUTCOME_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_AGENCY_OUTCOME_AUDIT.md");
const chapterIds = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const minSplitChoices = 50;
const minSplitSourceEvents = 25;
const minPerChapterSplitChoices = 3;
const selfTestSameNextRegression = process.argv.includes("--self-test-same-next-regression");
const selfTestMissingOutcome = process.argv.includes("--self-test-missing-outcome");
const selfTestThinOutcome = process.argv.includes("--self-test-thin-outcome");

async function readJson(relativePath) {
  const text = await readFile(path.join(root, relativePath), "utf8");
  return JSON.parse(text.replace(/^\uFEFF/u, ""));
}

function normalize(value) {
  return String(value ?? "").replace(/\s+/gu, " ").trim();
}

function cleanTable(value) {
  return normalize(value).replaceAll("|", "/");
}

function statusKo(value) {
  if (value === "pass") return "통과 (pass)";
  if (value === "fail") return "실패 (fail)";
  return String(value ?? "");
}

function chapterEvents(pack, chapterId) {
  const chapter = pack?.chapters?.[chapterId];
  if (!chapter) return [];
  if (Array.isArray(chapter.events)) return chapter.events;
  if (chapter.events && typeof chapter.events === "object") return Object.values(chapter.events);
  return [];
}

function outcomeBodyText(event) {
  return [
    event?.title,
    event?.text?.summary,
    ...(Array.isArray(event?.text?.body) ? event.text.body : []),
    ...(event?.choices ?? []).flatMap((choice) => [
      choice.label,
      choice.preview,
      choice.gain_label,
      choice.cost_label,
      choice.risk_label,
    ]),
  ]
    .map(normalize)
    .filter(Boolean)
    .join(" ");
}

function hasContinuation(event) {
  return Boolean(event?.next_event_id || (event?.choices ?? []).some((choice) => choice.next_event_id));
}

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

const pack = await readJson("public/runtime-content/game-content-pack.json");
const chapters = [];
const findings = [];
let totalSplitChoices = 0;
let totalSplitSourceEvents = 0;
let totalOutcomeEvents = 0;
let totalThinOutcomes = 0;
let totalMissingContinuations = 0;
let totalSameNextGroups = 0;
let totalResolvedSameNextGroups = 0;
let totalUnresolvedSameNextGroups = 0;

for (const chapterId of chapterIds) {
  const events = chapterEvents(pack, chapterId);
  const eventById = new Map(events.map((event) => [event.event_id, event]));

  if (selfTestSameNextRegression) {
    const source = events.find((event) => {
      const groups = new Map();
      for (const choice of event.choices ?? []) {
        if (!choice.next_event_id) continue;
        groups.set(choice.next_event_id, [...(groups.get(choice.next_event_id) ?? []), choice]);
      }
      return [...groups.values()].some((choices) => choices.length > 1);
    });
    if (source) {
      const groups = new Map();
      for (const choice of source.choices ?? []) {
        if (!choice.next_event_id) continue;
        groups.set(choice.next_event_id, [...(groups.get(choice.next_event_id) ?? []), choice]);
      }
      const choices = [...groups.values()].find((items) => items.length > 1);
      if (choices) choices[1].consequence_text = choices[0].consequence_text;
    }
  }

  if (selfTestMissingOutcome && chapterId === "CH01") {
    const source = events.find((event) => (event.choices ?? []).some((choice) => String(choice.next_event_id ?? "").includes("AGENCY_OUTCOME")));
    const choice = source?.choices?.find((item) => String(item.next_event_id ?? "").includes("AGENCY_OUTCOME"));
    if (choice) choice.next_event_id = "EV_CH01_AGENCY_OUTCOME_MISSING_SELF_TEST";
  }

  if (selfTestThinOutcome && chapterId === "CH01") {
    const outcome = events.find((event) => String(event.event_id ?? "").includes("AGENCY_OUTCOME"));
    if (outcome) {
      outcome.text = { summary: "", body: [] };
      outcome.choices = [];
    }
  }

  const outcomeEvents = events.filter((event) => event.event_type === "outcome");
  const splitChoices = [];
  const splitSourceEvents = [];
  const missingOutcomes = [];
  const thinOutcomes = [];
  const missingContinuations = [];
  const sameNextGroups = [];

  for (const event of events) {
    const choices = event.choices ?? [];
    const nextGroups = new Map();
    for (const choice of choices) {
      if (!choice.next_event_id) continue;
      const nextEvent = eventById.get(choice.next_event_id);
      if (nextEvent?.event_type === "outcome" || String(choice.next_event_id).includes("AGENCY_OUTCOME")) {
        splitChoices.push({
          source_event_id: event.event_id,
          choice_id: choice.choice_id,
          outcome_event_id: choice.next_event_id,
          gain_label: choice.gain_label,
          cost_label: choice.cost_label,
          risk_label: choice.risk_label,
        });
        if (!nextEvent) {
          missingOutcomes.push({ source_event_id: event.event_id, choice_id: choice.choice_id, outcome_event_id: choice.next_event_id });
        }
      }
      const group = nextGroups.get(choice.next_event_id) ?? [];
      group.push(choice);
      nextGroups.set(choice.next_event_id, group);
    }
    const splitEventChoices = splitChoices.filter((choice) => choice.source_event_id === event.event_id);
    if (splitEventChoices.length > 0) splitSourceEvents.push(event.event_id);
    for (const [nextEventId, groupedChoices] of nextGroups) {
      if (groupedChoices.length <= 1) continue;
      const consequenceTexts = groupedChoices.map((choice) => normalize(choice.consequence_text));
      const resolved = consequenceTexts.every((text) => text.length >= 12) && new Set(consequenceTexts).size === groupedChoices.length;
      sameNextGroups.push({
        source_event_id: event.event_id,
        next_event_id: nextEventId,
        choice_ids: groupedChoices.map((choice) => choice.choice_id),
        consequence_texts: consequenceTexts,
        resolved,
      });
    }
  }

  for (const outcome of outcomeEvents) {
    const textLength = outcomeBodyText(outcome).length;
    if (String(outcome.event_id ?? "").includes("AGENCY_OUTCOME") && textLength < 80) {
      thinOutcomes.push({ event_id: outcome.event_id, text_length: textLength });
    }
    if (!hasContinuation(outcome)) {
      missingContinuations.push({ event_id: outcome.event_id });
    }
  }

  const chapterReport = {
    chapterId,
    events: events.length,
    choices: events.reduce((sum, event) => sum + (event.choices?.length ?? 0), 0),
    outcomeEvents: outcomeEvents.length,
    splitChoices: splitChoices.length,
    splitSourceEvents: unique(splitSourceEvents).length,
    missingOutcomes,
    thinOutcomes,
    missingContinuations,
    sameNextGroups,
    resolvedSameNextGroups: sameNextGroups.filter((group) => group.resolved).length,
    unresolvedSameNextGroups: sameNextGroups.filter((group) => !group.resolved),
    sampleSplitChoices: splitChoices.slice(0, 8),
  };

  totalSplitChoices += chapterReport.splitChoices;
  totalSplitSourceEvents += chapterReport.splitSourceEvents;
  totalOutcomeEvents += chapterReport.outcomeEvents;
  totalThinOutcomes += chapterReport.thinOutcomes.length;
  totalMissingContinuations += chapterReport.missingContinuations.length;
  totalSameNextGroups += chapterReport.sameNextGroups.length;
  totalResolvedSameNextGroups += chapterReport.resolvedSameNextGroups;
  totalUnresolvedSameNextGroups += chapterReport.unresolvedSameNextGroups.length;

  if (chapterReport.splitChoices < minPerChapterSplitChoices) {
    findings.push({
      severity: "P1",
      rule: "chapter_split_choices_below_minimum",
      chapterId,
      count: chapterReport.splitChoices,
      minimum: minPerChapterSplitChoices,
    });
  }
  for (const missing of missingOutcomes) findings.push({ severity: "P0", rule: "choice_points_to_missing_outcome", chapterId, ...missing });
  for (const thin of thinOutcomes) findings.push({ severity: "P1", rule: "agency_outcome_text_too_thin", chapterId, ...thin });
  for (const missing of missingContinuations) findings.push({ severity: "P0", rule: "outcome_missing_continuation", chapterId, ...missing });
  for (const group of sameNextGroups.filter((entry) => !entry.resolved)) findings.push({ severity: "P1", rule: "same_next_group_missing_distinct_readback", chapterId, ...group });

  chapters.push(chapterReport);
}

if (totalSplitChoices < minSplitChoices) {
  findings.push({ severity: "P1", rule: "total_split_choices_below_minimum", count: totalSplitChoices, minimum: minSplitChoices });
}

if (totalSplitSourceEvents < minSplitSourceEvents) {
  findings.push({ severity: "P1", rule: "total_split_source_events_below_minimum", count: totalSplitSourceEvents, minimum: minSplitSourceEvents });
}

const checks = [
  {
    id: "AGENCY-OUTCOME-001",
    requirement: "CH01~CH05에는 선택지를 짧은 결과 이벤트로 분리한 split choice가 충분해야 한다.",
    status: totalSplitChoices >= minSplitChoices && totalSplitSourceEvents >= minSplitSourceEvents ? "pass" : "fail",
    evidence: `splitChoices=${totalSplitChoices}, splitSourceEvents=${totalSplitSourceEvents}, minimum=${minSplitChoices}/${minSplitSourceEvents}`,
  },
  {
    id: "AGENCY-OUTCOME-002",
    requirement: "각 챕터는 최소 split choice 수를 가져야 한다.",
    status: chapters.every((chapter) => chapter.splitChoices >= minPerChapterSplitChoices) ? "pass" : "fail",
    evidence: chapters.map((chapter) => `${chapter.chapterId}:${chapter.splitChoices}`).join(", "),
  },
  {
    id: "AGENCY-OUTCOME-003",
    requirement: "split choice가 가리키는 결과 이벤트는 runtime pack에 존재해야 한다.",
    status: findings.some((finding) => finding.rule === "choice_points_to_missing_outcome") ? "fail" : "pass",
    evidence: `missingOutcomes=${findings.filter((finding) => finding.rule === "choice_points_to_missing_outcome").length}`,
  },
  {
    id: "AGENCY-OUTCOME-004",
    requirement: "결과 이벤트는 다시 본 루트로 이어지는 continuation을 가져야 한다.",
    status: totalMissingContinuations === 0 ? "pass" : "fail",
    evidence: `missingContinuations=${totalMissingContinuations}`,
  },
  {
    id: "AGENCY-OUTCOME-005",
    requirement: "AGENCY_OUTCOME 결과 이벤트는 플레이어가 읽을 수 있는 충분한 결과 텍스트를 가져야 한다.",
    status: totalThinOutcomes === 0 ? "pass" : "fail",
    evidence: `thinOutcomes=${totalThinOutcomes}`,
  },
  {
    id: "AGENCY-OUTCOME-006",
    requirement: "같은 next_event_id로 합류하는 선택지는 모두 서로 다른 정직한 consequence_text로 즉시 결과를 되읽어야 한다.",
    status: totalUnresolvedSameNextGroups === 0 ? "pass" : "fail",
    evidence: `sameNextGroups=${totalSameNextGroups}, resolved=${totalResolvedSameNextGroups}, unresolved=${totalUnresolvedSameNextGroups}`,
  },
];

const failed = checks.filter((check) => check.status === "fail");
const expectedRejected =
  (selfTestSameNextRegression && failed.some((check) => check.id === "AGENCY-OUTCOME-006")) ||
  (selfTestMissingOutcome && failed.some((check) => check.id === "AGENCY-OUTCOME-003")) ||
  (selfTestThinOutcome && failed.some((check) => check.id === "AGENCY-OUTCOME-005"));

if (selfTestSameNextRegression || selfTestMissingOutcome || selfTestThinOutcome) {
  console.log(
    JSON.stringify(
      {
        expected_rejected: expectedRejected,
        pass: expectedRejected,
        self_test_same_next_regression: selfTestSameNextRegression,
        self_test_missing_outcome: selfTestMissingOutcome,
        self_test_thin_outcome: selfTestThinOutcome,
        failed_checks: failed.map((check) => check.id),
        public_go_allowed: false,
        json: null,
        markdown: null,
      },
      null,
      2,
    ),
  );
  process.exitCode = expectedRejected ? 0 : 1;
  process.exit();
}

const report = {
  schema: "donggrol.part1.agency_outcome_audit.v1",
  generated_at: new Date().toISOString(),
  pass: failed.length === 0,
  public_go_allowed: false,
  thresholds: {
    minSplitChoices,
    minSplitSourceEvents,
    minPerChapterSplitChoices,
  },
  totals: {
    outcomeEvents: totalOutcomeEvents,
    splitChoices: totalSplitChoices,
    splitSourceEvents: totalSplitSourceEvents,
    thinOutcomes: totalThinOutcomes,
    missingContinuations: totalMissingContinuations,
    sameNextGroups: totalSameNextGroups,
    resolvedSameNextGroups: totalResolvedSameNextGroups,
    unresolvedSameNextGroups: totalUnresolvedSameNextGroups,
  },
  checks,
  findings,
  chapters,
};

function markdown() {
  return [
    "# Part 1 Agency Outcome Audit",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 통과: ${report.pass}`,
    `- 공개 테스트 GO 허용: ${report.public_go_allowed}`,
    `- split choices: ${report.totals.splitChoices}`,
    `- split source events: ${report.totals.splitSourceEvents}`,
    `- outcome events: ${report.totals.outcomeEvents}`,
    `- same-next readback: ${report.totals.resolvedSameNextGroups}/${report.totals.sameNextGroups} resolved`,
    "",
    "## Checks",
    "",
    "| ID | 상태 | 요구사항 | 증거 |",
    "|---|---|---|---|",
    ...checks.map((check) => `| ${check.id} | ${statusKo(check.status)} | ${cleanTable(check.requirement)} | ${cleanTable(check.evidence)} |`),
    "",
    "## Chapters",
    "",
    "| Chapter | choices | outcome events | split choices | split source events | same-next groups | thin outcomes |",
    "|---|---:|---:|---:|---:|---:|---:|",
    ...chapters.map(
      (chapter) =>
        `| ${chapter.chapterId} | ${chapter.choices} | ${chapter.outcomeEvents} | ${chapter.splitChoices} | ${chapter.splitSourceEvents} | ${chapter.sameNextGroups.length} | ${chapter.thinOutcomes.length} |`,
    ),
    "",
    "## Findings",
    "",
    ...(findings.length
      ? findings.map((finding) => `- [${finding.severity}] ${finding.chapterId ?? "GLOBAL"} ${finding.rule}`)
      : ["- none"]),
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
      checks: checks.length,
      failed: failed.length,
      split_choices: totalSplitChoices,
      split_source_events: totalSplitSourceEvents,
      outcome_events: totalOutcomeEvents,
      same_next_groups: totalSameNextGroups,
      resolved_same_next_groups: totalResolvedSameNextGroups,
      unresolved_same_next_groups: totalUnresolvedSameNextGroups,
      findings: findings.length,
      public_go_allowed: report.public_go_allowed,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

process.exitCode = report.pass ? 0 : 1;
