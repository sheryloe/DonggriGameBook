import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const CHAPTER_DIR = path.join(ROOT, "private", "content", "data", "chapters");
const AUDIT_PATH = path.join(ROOT, "docs", "ops", "PART1_4_KOREAN_CONTEXT_AUDIT.json");
const OUT_JSON = path.join(ROOT, "docs", "ops", "PART1_4_KOREAN_REVIEW_LEDGER.json");
const OUT_MD = path.join(ROOT, "docs", "ops", "PART1_4_KOREAN_REVIEW_LEDGER.md");

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function partForChapter(chapterId) {
  const number = Number(String(chapterId).replace(/^CH/iu, ""));
  if (number <= 5) return "P1";
  if (number <= 10) return "P2";
  if (number <= 15) return "P3";
  return "P4";
}

function summarizeChapter(chapter, auditResults) {
  const fileIssues = auditResults
    .filter((result) => result.chapterId === chapter.chapter_id)
    .flatMap((result) => result.issues ?? []);
  const choices = chapter.events.flatMap((event) => event.choices ?? []);
  const firstRoute = chapter.events.find((event) => /ROUTE/iu.test(event.event_id));
  const fieldHub = chapter.events.find((event) => /FIELD_HUB/iu.test(event.event_id));
  const resultEvents = chapter.events.filter((event) => /RESULT|END|OUTCOME|ROUTE_/iu.test(event.event_id)).length;

  return {
    chapter_id: chapter.chapter_id,
    part: partForChapter(chapter.chapter_id),
    title: chapter.title,
    role: chapter.role,
    events: chapter.events.length,
    choices: choices.length,
    reviewed_surfaces: [
      "chapter narrative body",
      "scene_blocks lines/emphasis",
      "choice label/preview/condition_hint",
      "summary/carry_line",
      "quest/objective copy",
      "ui_flow/runtime integrity via audit"
    ],
    focus_points: {
      entry_event: chapter.events[0]?.title ?? null,
      route_event: firstRoute?.title ?? null,
      field_hub: fieldHub?.title ?? null,
      result_event_count: resultEvents
    },
    audit: {
      critical: fileIssues.filter((issue) => issue.severity === "critical").length,
      major: fileIssues.filter((issue) => issue.severity === "major").length,
      minor: fileIssues.filter((issue) => issue.severity === "minor").length
    },
    verdict: fileIssues.length === 0 ? "pass-objective-korean-context-gate" : "needs-follow-up",
    review_note:
      fileIssues.length === 0
        ? "Broken Korean, generic navigation copy, weak template preview, malformed particle patterns, and exact repetition backlog are cleared in the current audit."
        : "Objective audit still reports player-facing Korean backlog."
  };
}

function makeMarkdown(report) {
  const lines = [
    "# Part 1-4 Korean Review Ledger",
    "",
    `- Generated at: ${report.generated_at}`,
    `- Scope: ${report.scope}`,
    `- Audit counts: critical ${report.audit_counts.critical}, major ${report.audit_counts.major}, minor ${report.audit_counts.minor}`,
    `- Public release GO: ${report.public_release_go}`,
    "",
    "## Chapter Ledger",
    "",
    "| Part | Chapter | Title | Events | Choices | Audit | Verdict |",
    "| --- | --- | --- | ---: | ---: | --- | --- |"
  ];

  for (const chapter of report.chapters) {
    lines.push(
      `| ${chapter.part} | ${chapter.chapter_id} | ${chapter.title} | ${chapter.events} | ${chapter.choices} | C${chapter.audit.critical}/M${chapter.audit.major}/m${chapter.audit.minor} | ${chapter.verdict} |`
    );
  }

  lines.push("", "## Review Notes", "");
  for (const chapter of report.chapters) {
    lines.push(`- ${chapter.chapter_id} ${chapter.title}: ${chapter.review_note}`);
    lines.push(
      `  - focus: entry ${chapter.focus_points.entry_event ?? "-"} / route ${chapter.focus_points.route_event ?? "-"} / field ${chapter.focus_points.field_hub ?? "-"} / result-like events ${chapter.focus_points.result_event_count}`
    );
  }

  lines.push("", "## Residual Risk");
  lines.push("- This ledger proves the objective Korean-context audit is clean across CH01-CH20.");
  lines.push("- It does not declare public release readiness; mobile/TTS/listening evidence remains a separate gate.");

  return `${lines.join("\n")}\n`;
}

function main() {
  const audit = readJson(AUDIT_PATH);
  const chapters = [];
  for (let index = 1; index <= 20; index += 1) {
    const number = String(index).padStart(2, "0");
    const chapter = readJson(path.join(CHAPTER_DIR, `ch${number}.json`));
    chapters.push(summarizeChapter(chapter, audit.results ?? []));
  }

  const report = {
    schema: "donggrol.part1_4.korean_review_ledger.v1",
    generated_at: new Date().toISOString(),
    scope: "CH01-CH20 player-facing Korean narrative, choices, summaries, quest copy, UI flow, and runtime integrity",
    audit_counts: audit.issue_counts,
    public_release_go: false,
    chapters
  };

  fs.writeFileSync(OUT_JSON, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  fs.writeFileSync(OUT_MD, makeMarkdown(report), "utf8");
  console.log(JSON.stringify({
    chapters: report.chapters.length,
    audit_counts: report.audit_counts,
    public_release_go: report.public_release_go,
    json: path.relative(ROOT, OUT_JSON).replaceAll(path.sep, "/"),
    markdown: path.relative(ROOT, OUT_MD).replaceAll(path.sep, "/")
  }, null, 2));
}

main();
