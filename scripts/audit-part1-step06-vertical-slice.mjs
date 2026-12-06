import { readFileSync } from "node:fs";

const eventPath = "apps/part1/src/screens/EventScreen.tsx";
const resultPath = "apps/part1/src/screens/ResultScreen.tsx";
const cssPath = "apps/part1/src/index.css";
// 2026-10-03: the event screen's own polish sheet now sets the desktop split (gamer review 53/65).
const eventPolishCssPath = "apps/part1/src/styles/event-polish.css";

function audit({ eventSource, resultSource, cssSource, eventPolishCssSource }) {
  const checks = {
    ch01_scope: eventSource.includes('currentChapterId === "CH01" && !isOutcome'),
    key_scene_two_to_three: eventSource.includes(".slice(0, 3)"),
    active_speaker: eventSource.includes('className="ch01-active-speaker"'),
    full_record_disclosure: eventSource.includes("현장 기록 전체 보기") && eventSource.includes("<details"),
    decision_launcher: eventSource.includes("선택지 열기") && eventSource.includes('aria-controls="ch01-choice-list"'),
    launcher_removed_after_reveal: eventSource.includes("isCh01VerticalSlice && !choicesRevealed"),
    semantic_choice_receipts: eventSource.includes("chipList(choice, event)") && eventSource.includes("choice.intent_tags"),
    // 2026-10-03 re-pin (owner-approved): 44:56 left the story column 25-28 Korean letters a line at 1280/1440 with the
    // choice rail two-thirds empty; 56:44 (story:choices) measures 32-36 letters a line with choice cards unchanged.
    desktop_ratio: eventPolishCssSource.includes('grid-template-columns: minmax(0, 56fr) minmax(0, 44fr)'),
    mobile_choice_concealment: cssSource.includes(".ch01-choice-list.is-concealed") && cssSource.includes("display: none"),
    safe_area: cssSource.includes("env(safe-area-inset-bottom)"),
    human_first_result: resultSource.includes("사람에게 남은 결과") && resultSource.includes("지금 할 일"),
    // r206: the no-receipt ending uses the same merged fold (two merged folds in source, no separate verdict fold).
    // r205: on the ending the three audits are one fold (선택·판정 기록 전체 보기) with three titled parts; the chapter-result folds keep their own titles.
    collapsed_audit: resultSource.includes("선택·판정 기록 전체 보기") && resultSource.includes("실제 선택으로 만든 결말 영수증") && resultSource.includes("결말 판정 근거") && resultSource.includes("선택 계보 · 비용 영수증 전체 보기") && resultSource.split('data-result-audit-fold="merged"').length - 1 === 2 && !resultSource.includes("결말 판정 근거 전체 보기"),
  };
  return { checks, failures: Object.entries(checks).filter(([, pass]) => !pass).map(([id]) => id) };
}

const sources = {
  eventSource: readFileSync(eventPath, "utf8"),
  resultSource: readFileSync(resultPath, "utf8"),
  cssSource: readFileSync(cssPath, "utf8"),
  eventPolishCssSource: readFileSync(eventPolishCssPath, "utf8"),
};

if (process.argv.includes("--self-test-false-pass")) {
  const fixture = {
    ...sources,
    eventSource: sources.eventSource.replace("현장 기록 전체 보기", "fixture removed"),
    eventPolishCssSource: sources.eventPolishCssSource.replace("minmax(0, 56fr) minmax(0, 44fr)", "1fr 1fr"),
  };
  const result = audit(fixture);
  const pass = result.failures.includes("full_record_disclosure") && result.failures.includes("desktop_ratio");
  console.log(JSON.stringify({ schema: "donggrol.p1_step06_vertical_slice_negative.v1", pass, rejected: result.failures }, null, 2));
  if (!pass) process.exitCode = 1;
} else {
  const result = audit(sources);
  const report = { schema: "donggrol.p1_step06_vertical_slice_static.v1", pass: result.failures.length === 0, ...result };
  console.log(JSON.stringify(report, null, 2));
  if (!report.pass) process.exitCode = 1;
}
