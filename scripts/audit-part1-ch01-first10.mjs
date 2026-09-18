import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_CH01_FIRST10_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_CH01_FIRST10_AUDIT.md");
const selfTestRepeatPreview = process.argv.includes("--self-test-repeat-preview");
const selfTestLowSignal = process.argv.includes("--self-test-low-signal");
const selfTestTruncatedLabel = process.argv.includes("--self-test-truncated-label");

const focusedEventIds = [
  "EV_CH01_BRIEFING",
  "EV_CH01_APPROACH",
  "EV_CH01_LOBBY_SEARCH",
  "EV_CH01_ARCHIVE_DECISION",
  "EV_CH01_WRITER_RESCUE",
  "EV_CH01_ROOFTOP_SIGNAL",
  "EV_CH01_BOSS_BROADCAST",
  "EV_CH01_EXTRACTION",
  "EV_CH01_SECURITY_OFFICE",
  "EV_CH01_SIGNAL_CALIBRATION",
];

const signalGroups = {
  reward: [
    "생존자",
    "정보",
    "보상",
    "우회로",
    "기록",
    "구조 신호",
    "시야",
    "보급",
    "단서",
    "회수품",
    "장비 보호",
    "안전거리",
    "퇴로 표시",
    "지도 갱신",
    "소음 감소",
  ],
  cost: ["기력", "소모", "지연", "노출", "마모", "압박", "손실", "우회 비용", "동선 증가", "시간", "주의 분산", "부담"],
  risk: ["부상", "감염", "퇴로 축소", "봉쇄", "소음", "전투", "경보", "추격", "잠김", "붕괴", "초과", "훼손", "다음 레이드"],
  extraction: ["철수", "탈출", "퇴로", "귀환", "이탈", "빠진다", "다음 레이드"],
  intel: ["생존자", "정보", "단서", "기록", "지도", "신호", "위치", "교신"],
};

const truncationPatterns = [
  /퇴로를 먼저 표/u,
  /동행자의 위치를$/u,
  /손을 덜 쓰는$/u,
  /(?:을|를|은|는|이|가|의|와|과|로|으로)$/u,
];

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

function getCh01Events(pack) {
  const chapter = pack?.chapters?.CH01;
  if (!chapter) return [];
  if (Array.isArray(chapter.events)) return chapter.events;
  if (chapter.events && typeof chapter.events === "object") return Object.values(chapter.events);
  return [];
}

function choiceText(choice) {
  return [
    choice.label,
    choice.preview,
    choice.gain_label,
    choice.cost_label,
    choice.risk_label,
    choice.condition_label,
    choice.current_label,
  ]
    .map(normalize)
    .filter(Boolean)
    .join(" ");
}

function matchedGroups(choice) {
  const groups = new Set();
  if (normalize(choice.gain_label)) groups.add("reward");
  if (normalize(choice.cost_label)) groups.add("cost");
  if (normalize(choice.risk_label)) groups.add("risk");
  if (String(choice.next_event_id ?? "").includes("OUTCOME")) groups.add("extraction");
  for (const effect of choice.effects ?? []) {
    const op = String(effect.op ?? "");
    const target = String(effect.target ?? "");
    const value = Number(effect.value ?? 0);
    if (op === "grant_item" || op === "grant_loot_table" || op === "add_trust" || op === "add_reputation" || op === "sub_stat") groups.add("reward");
    if (op === "remove_item" || (op === "add_stat" && value > 0 && /injury|contamination|infection|noise|route\.strain/u.test(target))) groups.add("cost");
    if (op === "set_flag" || op === "set_route" || op === "set_value") groups.add("intel");
  }
  return [...groups];
}

function hasBrokenText(value) {
  const text = normalize(value);
  return /\uFFFD|undefined|null|\{\{|\}\}/u.test(text);
}

function isTruncatedLabel(label) {
  const text = normalize(label);
  if (!text) return true;
  if (text.length < 8) return true;
  return truncationPatterns.some((pattern) => pattern.test(text));
}

const pack = await readJson("public/runtime-content/game-content-pack.json");
const allEvents = getCh01Events(pack);
const eventById = new Map(allEvents.map((event) => [event.event_id, event]));
const focusedEvents = focusedEventIds.map((id) => eventById.get(id)).filter(Boolean);

if (selfTestRepeatPreview) {
  const choices = focusedEvents.flatMap((event) => event.choices ?? []);
  if (choices.length >= 2) choices[1].preview = choices[0].preview;
}

if (selfTestLowSignal) {
  const choice = focusedEvents.flatMap((event) => event.choices ?? [])[0];
  if (choice) {
    choice.preview = "앞으로 간다.";
    choice.gain_label = "";
    choice.cost_label = "";
    choice.risk_label = "";
    choice.effects = [];
    choice.next_event_id = null;
    choice.consequence_text = "";
  }
}

if (selfTestTruncatedLabel) {
  const choice = focusedEvents.flatMap((event) => event.choices ?? [])[0];
  if (choice) choice.label = "동행자의 위치를";
}

const missingEvents = focusedEventIds.filter((id) => !eventById.has(id));
const choices = focusedEvents.flatMap((event) =>
  (event.choices ?? []).map((choice) => ({
    event_id: event.event_id,
    choice_id: choice.choice_id,
    label: normalize(choice.label),
    preview: normalize(choice.preview),
    next_event_id: choice.next_event_id,
    groups: matchedGroups(choice),
    gain_label: normalize(choice.gain_label),
    cost_label: normalize(choice.cost_label),
    risk_label: normalize(choice.risk_label),
    consequence_text: normalize(choice.consequence_text),
    effects: choice.effects ?? [],
  })),
);

const duplicateLabels = Object.entries(
  choices.reduce((acc, choice) => {
    acc[choice.label] = (acc[choice.label] ?? 0) + 1;
    return acc;
  }, {}),
)
  .filter(([label, count]) => label && count > 1)
  .map(([label, count]) => ({ label, count }));

const duplicatePreviews = Object.entries(
  choices.reduce((acc, choice) => {
    acc[choice.preview] = (acc[choice.preview] ?? 0) + 1;
    return acc;
  }, {}),
)
  .filter(([preview, count]) => preview && count > 1)
  .map(([preview, count]) => ({ preview, count }));

const lowSignalChoices = choices.filter(
  (choice) =>
    choice.groups.length < 2 ||
    ![choice.gain_label, choice.cost_label, choice.risk_label, choice.consequence_text].some(Boolean) ||
    choice.preview.length < 20,
);

const truncatedLabels = choices.filter((choice) => isTruncatedLabel(choice.label));
const brokenTextChoices = choices.filter((choice) => [choice.label, choice.preview, choice.gain_label, choice.cost_label, choice.risk_label].some(hasBrokenText));
const sameNextWithinEvent = focusedEvents
  .map((event) => {
    const nextGroups = new Map();
    for (const choice of event.choices ?? []) {
      if (!choice.next_event_id) continue;
      nextGroups.set(choice.next_event_id, [...(nextGroups.get(choice.next_event_id) ?? []), choice]);
    }
    const unresolved = [...nextGroups.entries()]
      .filter(([, grouped]) => grouped.length > 1)
      .map(([next_event_id, grouped]) => {
        const readbacks = grouped.map((choice) => normalize(choice.consequence_text));
        const resolved = readbacks.every((text) => text.length >= 12) && new Set(readbacks).size === grouped.length;
        return { next_event_id, count: grouped.length, readbacks, resolved };
      })
      .filter((group) => !group.resolved);
    return { event_id: event.event_id, repeated_next: unresolved };
  })
  .filter((item) => item.repeated_next.length > 0);

const distinctSignals = [...new Set(choices.flatMap((choice) => choice.groups))];
const checks = [
  {
    id: "CH01-FIRST10-001",
    requirement: "CH01 첫 10분 핵심 이벤트 10개가 runtime pack에 존재해야 한다.",
    status: missingEvents.length === 0 && focusedEvents.length === focusedEventIds.length ? "pass" : "fail",
    evidence: `focusedEvents=${focusedEvents.length}/${focusedEventIds.length}, missing=${missingEvents.join(",") || "none"}`,
  },
  {
    id: "CH01-FIRST10-002",
    requirement: "초반 선택지 라벨과 preview가 서로 복붙처럼 반복되지 않아야 한다.",
    status: duplicateLabels.length === 0 && duplicatePreviews.length === 0 ? "pass" : "fail",
    evidence: `choices=${choices.length}, duplicateLabels=${duplicateLabels.length}, duplicatePreviews=${duplicatePreviews.length}`,
  },
  {
    id: "CH01-FIRST10-003",
    requirement: "각 선택지는 실제 effects/next/readback에서 보상·비용·위험·정보·결과 신호 중 최소 2개를 보여야 한다.",
    status: lowSignalChoices.length === 0 && distinctSignals.length >= 5 ? "pass" : "fail",
    evidence: `lowSignalChoices=${lowSignalChoices.length}, distinctSignalGroups=${distinctSignals.join(",")}`,
  },
  {
    id: "CH01-FIRST10-004",
    requirement: "초반 같은-next 합류 선택지는 서로 다른 consequence_text를 가져야 한다.",
    status: sameNextWithinEvent.length === 0 ? "pass" : "fail",
    evidence: `sameNextWithinEvent=${sameNextWithinEvent.length}`,
  },
  {
    id: "CH01-FIRST10-005",
    requirement: "선택지 라벨은 조각난 조사/미완성 어절로 끝나지 않아야 한다.",
    status: truncatedLabels.length === 0 ? "pass" : "fail",
    evidence: `truncatedLabels=${truncatedLabels.length}`,
  },
  {
    id: "CH01-FIRST10-006",
    requirement: "초반 선택지에는 replacement 문자, placeholder, undefined/null 같은 깨진 문구가 없어야 한다.",
    status: brokenTextChoices.length === 0 ? "pass" : "fail",
    evidence: `brokenTextChoices=${brokenTextChoices.length}`,
  },
];

const failed = checks.filter((check) => check.status === "fail");

if (selfTestRepeatPreview || selfTestLowSignal || selfTestTruncatedLabel) {
  const expectedRejected =
    (selfTestRepeatPreview && failed.some((check) => check.id === "CH01-FIRST10-002")) ||
    (selfTestLowSignal && failed.some((check) => check.id === "CH01-FIRST10-003")) ||
    (selfTestTruncatedLabel && failed.some((check) => check.id === "CH01-FIRST10-005"));
  console.log(
    JSON.stringify(
      {
        expected_rejected: expectedRejected,
        pass: expectedRejected,
        self_test_repeat_preview: selfTestRepeatPreview,
        self_test_low_signal: selfTestLowSignal,
        self_test_truncated_label: selfTestTruncatedLabel,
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
  schema: "donggrol.part1.ch01_first10_audit.v1",
  generated_at: new Date().toISOString(),
  scope: "CH01 first 10 minute runtime choice quality",
  pass: failed.length === 0,
  public_go_allowed: false,
  focused_event_ids: focusedEventIds,
  focused_events_found: focusedEvents.length,
  choice_count: choices.length,
  duplicate_labels: duplicateLabels,
  duplicate_previews: duplicatePreviews,
  low_signal_choices: lowSignalChoices,
  truncated_labels: truncatedLabels,
  broken_text_choices: brokenTextChoices,
  same_next_within_event: sameNextWithinEvent,
  distinct_signal_groups: distinctSignals,
  checks,
};

function markdown() {
  return [
    "# Part 1 CH01 First 10 Audit",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 범위: ${report.scope}`,
    `- 통과: ${report.pass}`,
    `- 공개 테스트 GO 허용: ${report.public_go_allowed}`,
    `- 집중 이벤트: ${report.focused_events_found}/${focusedEventIds.length}`,
    `- 선택지 수: ${report.choice_count}`,
    `- 신호 그룹: ${report.distinct_signal_groups.join(", ")}`,
    "",
    "## Checks",
    "",
    "| ID | 상태 | 요구사항 | 증거 |",
    "|---|---|---|---|",
    ...checks.map((check) => `| ${check.id} | ${statusKo(check.status)} | ${cleanTable(check.requirement)} | ${cleanTable(check.evidence)} |`),
    "",
    "## 판정",
    "",
    report.pass
      ? "- CH01 첫 10분 선택지의 반복 preview, 조각난 라벨, 낮은 consequence 신호, same-next 합류 문제가 자동 기준에서 감지되지 않았다."
      : "- CH01 첫 10분 자동 기준에서 실패 항목이 남아 있다. 실패 checks를 먼저 보강해야 한다.",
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
      focused_events: focusedEvents.length,
      choices: choices.length,
      duplicate_labels: duplicateLabels.length,
      duplicate_previews: duplicatePreviews.length,
      low_signal_choices: lowSignalChoices.length,
      truncated_labels: truncatedLabels.length,
      public_go_allowed: report.public_go_allowed,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

process.exitCode = report.pass ? 0 : 1;
