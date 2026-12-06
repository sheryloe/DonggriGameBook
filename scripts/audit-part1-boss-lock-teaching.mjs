import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_BOSS_LOCK_TEACHING_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_BOSS_LOCK_TEACHING_AUDIT.md");
const part1Chapters = ["CH01", "CH02", "CH03", "CH04", "CH05"];

const selfTestMissingBossAftermath = process.argv.includes("--self-test-missing-boss-aftermath");
const selfTestMissingLockTeaching = process.argv.includes("--self-test-missing-lock-teaching");
const selfTestRepeatedBossCarry = process.argv.includes("--self-test-repeated-boss-carry");

async function readJson(relativePath) {
  const text = await readFile(path.join(root, relativePath), "utf8");
  return JSON.parse(text.replace(/^\uFEFF/u, ""));
}

async function readText(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

function values(record) {
  if (Array.isArray(record)) return record;
  return Object.values(record ?? {});
}

function textOf(event) {
  const text = event?.text ?? {};
  const blockLines = values(text.scene_blocks)
    .flatMap((block) => block.lines ?? [])
    .join(" ");
  return [event?.title, text.summary, ...(Array.isArray(text.body) ? text.body : []), text.carry_line, blockLines].filter(Boolean).join(" ");
}

function normalizeLine(value) {
  return String(value ?? "")
    .replace(/\s+/gu, " ")
    .replace(/[“”"']/gu, "")
    .trim();
}

function hasMeaningfulConsequence(choice) {
  const effects = choice?.effects ?? [];
  return effects.some((effect) => {
    const op = String(effect.op ?? "");
    const target = String(effect.target ?? "");
    return (
      /stat|injury|contamination|noise|fatigue|infection|trust|reputation/iu.test(`${op}:${target}`) ||
      /route|flag|escape_ready|boss_down|chapter_|item|loot/iu.test(`${op}:${target}`)
    );
  });
}

function classifyCondition(value) {
  const token = String(value ?? "");
  if (/^item:/u.test(token)) return "item";
  if (/^!?flag:/u.test(token)) return "flag";
  if (/injury|contamination|noise|mental|trust|reputation|route\./iu.test(token)) return "state";
  return "other";
}

function check(id, requirement, condition, evidence, artifact) {
  return {
    id,
    requirement,
    status: condition ? "pass" : "fail",
    evidence,
    artifact,
  };
}

function statusKo(status) {
  if (status === "pass") return "통과 (pass)";
  if (status === "fail") return "실패 (fail)";
  return String(status ?? "");
}

function clean(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

const [pack, conditionSafety, mobileCdp, eventRunnerSource, chapterMapSource] = await Promise.all([
  readJson("public/runtime-content/game-content-pack.json"),
  readJson("docs/ops/PART1_CONDITION_SAFETY_AUDIT.json"),
  readJson("output/part1-mobile-cdp/summary.json"),
  readText("apps/part1/src/engine/eventRunner.ts"),
  readText("apps/part1/src/screens/ChapterMapScreen.tsx"),
]);

const chapters = part1Chapters.map((chapterId) => pack.chapters?.[chapterId]).filter(Boolean);
const allEventsById = new Map();
for (const chapter of chapters) {
  for (const event of values(chapter.events)) allEventsById.set(event.event_id, event);
}

const chapterReports = [];
const conditionalChoices = [];
const requiredConnections = [];
const aftermathLines = [];
const brokenTexts = [];

for (const chapter of chapters) {
  const events = values(chapter.events);
  const nodes = values(chapter.nodes);
  const mainBossEvents = events.filter(
    (event) =>
      event.event_type === "boss" &&
      (event.combat || event.presentation?.layout === "boss") &&
      !String(event.event_id ?? "").includes("_OUTCOME_"),
  );
  const bossChoices = mainBossEvents.flatMap((event) =>
    (event.choices ?? []).map((choice) => ({
      chapterId: chapter.chapter_id,
      event,
      choice,
      target: allEventsById.get(choice.next_event_id),
    })),
  );
  const aftermathTargets = bossChoices
    .map((entry) => entry.target)
    .filter(Boolean)
    .filter((event, index, list) => list.findIndex((item) => item.event_id === event.event_id) === index);

  for (const event of aftermathTargets) {
    const line = normalizeLine(event.text?.carry_line ?? event.text?.summary ?? event.title);
    aftermathLines.push({ chapterId: chapter.chapter_id, eventId: event.event_id, line });
  }

  for (const event of events) {
    const eventText = textOf(event);
    if (/의 여파|A A 앞의 표식|소란와|틈값와|망설임와/u.test(eventText)) {
      brokenTexts.push({ chapterId: chapter.chapter_id, eventId: event.event_id });
    }
    for (const choice of event.choices ?? []) {
      const conditions = [...(choice.conditions ?? []), ...(choice.requires ?? [])];
      if (conditions.length > 0) {
        conditionalChoices.push({
          chapterId: chapter.chapter_id,
          eventId: event.event_id,
          choiceId: choice.choice_id,
          conditions,
          conditionTypes: conditions.map(classifyCondition),
          hasLabel: Boolean(choice.condition_label),
          hasHint: Boolean(choice.condition_hint),
          hasCurrentLabel: Boolean(choice.current_label),
        });
      }
    }
  }

  for (const node of nodes) {
    for (const connection of node.connections ?? []) {
      if ((connection.requires ?? []).length > 0) {
        requiredConnections.push({
          chapterId: chapter.chapter_id,
          from: node.node_id,
          to: connection.to,
          requires: connection.requires,
          cost: connection.cost ?? null,
        });
      }
    }
  }

  chapterReports.push({
    chapterId: chapter.chapter_id,
    title: chapter.title,
    mainBossEvents: mainBossEvents.map((event) => event.event_id),
    bossChoices: bossChoices.length,
    bossChoicesWithConsequences: bossChoices.filter((entry) => hasMeaningfulConsequence(entry.choice)).length,
    aftermathTargets: aftermathTargets.map((event) => event.event_id),
    aftermathTargetsWithText: aftermathTargets.filter((event) => textOf(event).length >= 120).length,
    conditionalChoices: conditionalChoices.filter((choice) => choice.chapterId === chapter.chapter_id).length,
    requiredConnections: requiredConnections.filter((connection) => connection.chapterId === chapter.chapter_id).length,
  });
}

let mutatedChapterReports = chapterReports;
let mutatedAftermathLines = aftermathLines;
let mutatedConditionalChoices = conditionalChoices;
let mutatedConditionSafety = conditionSafety;
let mutatedMobileCdp = mobileCdp;

if (selfTestMissingBossAftermath) {
  mutatedChapterReports = chapterReports.map((chapter) => ({
    ...chapter,
    mainBossEvents: [],
    bossChoices: 0,
    bossChoicesWithConsequences: 0,
    aftermathTargets: [],
    aftermathTargetsWithText: 0,
  }));
  mutatedAftermathLines = [];
}

if (selfTestRepeatedBossCarry) {
  mutatedAftermathLines = aftermathLines.map((line) => ({ ...line, line: "same boss aftermath carry line" }));
}

if (selfTestMissingLockTeaching) {
  mutatedConditionalChoices = conditionalChoices.map((choice) => ({
    ...choice,
    hasLabel: false,
    hasHint: false,
    hasCurrentLabel: false,
  }));
  mutatedConditionSafety = { ...conditionSafety, pass: false, unknown_condition_count: 1 };
  mutatedMobileCdp = { ...mobileCdp, lockedHintCount: 0 };
}

const missingBossChapters = mutatedChapterReports.filter((chapter) => chapter.mainBossEvents.length < 1);
const weakBossConsequenceChapters = mutatedChapterReports.filter(
  (chapter) => chapter.bossChoices < 1 || chapter.bossChoicesWithConsequences < 1,
);
const weakAftermathChapters = mutatedChapterReports.filter(
  (chapter) => chapter.aftermathTargets.length < 1 || chapter.aftermathTargetsWithText < 1,
);
const repeatedAftermathLines = [...mutatedAftermathLines]
  .filter((item) => item.line.length > 0)
  .reduce((acc, item) => {
    const key = item.line;
    acc.set(key, [...(acc.get(key) ?? []), item]);
    return acc;
  }, new Map());
const repeatedCarryGroups = [...repeatedAftermathLines.entries()].filter(([, items]) => items.length > 1);
const conditionalMissingHints = mutatedConditionalChoices.filter((choice) => !choice.hasLabel || !choice.hasHint);
const conditionalMissingCurrentLabels = mutatedConditionalChoices.filter((choice) => !choice.hasCurrentLabel);
const conditionTypeSet = new Set(mutatedConditionalChoices.flatMap((choice) => choice.conditionTypes));

const checks = [
  check(
    "BOSS-LOCK-001",
    "CH01~CH05 각 챕터는 최소 1개 이상의 주요 boss/combat resolution 이벤트를 가져야 한다.",
    missingBossChapters.length === 0,
    `missing=${missingBossChapters.map((chapter) => chapter.chapterId).join(",") || "none"}, counts=${mutatedChapterReports.map((chapter) => `${chapter.chapterId}:${chapter.mainBossEvents.length}`).join(",")}`,
    "public/runtime-content/game-content-pack.json",
  ),
  check(
    "BOSS-LOCK-002",
    "주요 boss 선택지는 부상/감염/소음/route/flag/item/loot 중 하나 이상의 실제 결과를 남겨야 한다.",
    weakBossConsequenceChapters.length === 0,
    `weak=${weakBossConsequenceChapters.map((chapter) => chapter.chapterId).join(",") || "none"}, withConsequences=${mutatedChapterReports.map((chapter) => `${chapter.chapterId}:${chapter.bossChoicesWithConsequences}/${chapter.bossChoices}`).join(",")}`,
    "public/runtime-content/game-content-pack.json",
  ),
  check(
    "BOSS-LOCK-003",
    "주요 boss 선택지는 즉시 끝나지 않고 읽을 수 있는 aftermath/result/pressure 이벤트로 이어져야 한다.",
    weakAftermathChapters.length === 0,
    `weak=${weakAftermathChapters.map((chapter) => chapter.chapterId).join(",") || "none"}, aftermath=${mutatedChapterReports.map((chapter) => `${chapter.chapterId}:${chapter.aftermathTargetsWithText}/${chapter.aftermathTargets.length}`).join(",")}`,
    "public/runtime-content/game-content-pack.json",
  ),
  check(
    "BOSS-LOCK-004",
    "Boss aftermath carry/summary는 챕터별로 반복 문장을 재사용하지 않아야 한다.",
    repeatedCarryGroups.length === 0,
    `repeatedGroups=${repeatedCarryGroups.length}, lines=${mutatedAftermathLines.length}`,
    "public/runtime-content/game-content-pack.json",
  ),
  check(
    "BOSS-LOCK-005",
    "Boss/lock 관련 런타임 텍스트에 알려진 P0 템플릿 오류가 남아 있지 않아야 한다.",
    brokenTexts.length === 0,
    `brokenTexts=${brokenTexts.length}`,
    "public/runtime-content/game-content-pack.json",
  ),
  check(
    "BOSS-LOCK-006",
    "조건부 선택지는 모두 condition_label과 condition_hint를 제공해야 한다.",
    conditionalMissingHints.length === 0 && mutatedConditionalChoices.length >= 40,
    `conditionalChoices=${mutatedConditionalChoices.length}, missingHints=${conditionalMissingHints.length}`,
    "public/runtime-content/game-content-pack.json",
  ),
  check(
    "BOSS-LOCK-007",
    "조건부 선택지는 현재 상태 확인 문구와 다양한 조건 유형(item/flag/state)을 함께 가르쳐야 한다.",
    conditionalMissingCurrentLabels.length === 0 && ["item", "flag", "state"].every((type) => conditionTypeSet.has(type)),
    `missingCurrentLabels=${conditionalMissingCurrentLabels.length}, conditionTypes=${[...conditionTypeSet].sort().join(",")}`,
    "public/runtime-content/game-content-pack.json",
  ),
  check(
    "BOSS-LOCK-008",
    "Connection.requires는 런타임 안전 감사, map UI, eventRunner, 모바일 locked hint에서 동시에 검증되어야 한다.",
    requiredConnections.length >= 10 &&
      mutatedConditionSafety.pass === true &&
      Number(mutatedConditionSafety.unknown_condition_count ?? 999) === 0 &&
      eventRunnerSource.includes("connection?.requires?.length") &&
      eventRunnerSource.includes("describeConditions") &&
      chapterMapSource.includes("checkConditions(connection.requires") &&
      Number(mutatedMobileCdp.lockedHintCount ?? 0) >= 1,
    `requiresConnections=${requiredConnections.length}, conditionSafety=${mutatedConditionSafety.pass}, unknownConditions=${mutatedConditionSafety.unknown_condition_count}, eventRunnerRequires=${eventRunnerSource.includes("connection?.requires?.length")}, mapRequires=${chapterMapSource.includes("checkConditions(connection.requires")}, lockedHintCount=${mutatedMobileCdp.lockedHintCount}`,
    "docs/ops/PART1_CONDITION_SAFETY_AUDIT.json; apps/part1/src/engine/eventRunner.ts; apps/part1/src/screens/ChapterMapScreen.tsx; output/part1-mobile-cdp/summary.json",
  ),
];

const failed = checks.filter((item) => item.status === "fail");

if (selfTestMissingBossAftermath || selfTestMissingLockTeaching || selfTestRepeatedBossCarry) {
  const expectedRejected =
    (selfTestMissingBossAftermath && failed.some((item) => ["BOSS-LOCK-001", "BOSS-LOCK-003"].includes(item.id))) ||
    (selfTestMissingLockTeaching && failed.some((item) => ["BOSS-LOCK-006", "BOSS-LOCK-008"].includes(item.id))) ||
    (selfTestRepeatedBossCarry && failed.some((item) => item.id === "BOSS-LOCK-004"));
  console.log(
    JSON.stringify(
      {
        expected_rejected: expectedRejected,
        pass: expectedRejected,
        self_test_missing_boss_aftermath: selfTestMissingBossAftermath,
        self_test_missing_lock_teaching: selfTestMissingLockTeaching,
        self_test_repeated_boss_carry: selfTestRepeatedBossCarry,
        failed_checks: failed.map((item) => item.id),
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
  schema: "donggrol.part1.boss_lock_teaching_audit.v1",
  generated_at: new Date().toISOString(),
  pass: failed.length === 0,
  public_go_allowed: false,
  totals: {
    chapters: chapterReports.length,
    mainBossEvents: chapterReports.reduce((sum, chapter) => sum + chapter.mainBossEvents.length, 0),
    bossChoices: chapterReports.reduce((sum, chapter) => sum + chapter.bossChoices, 0),
    aftermathTargets: chapterReports.reduce((sum, chapter) => sum + chapter.aftermathTargets.length, 0),
    conditionalChoices: conditionalChoices.length,
    requiredConnections: requiredConnections.length,
    lockedHintCount: Number(mobileCdp.lockedHintCount ?? 0),
    brokenTexts: brokenTexts.length,
  },
  checks,
  chapters: chapterReports,
  repeatedCarryGroups: repeatedCarryGroups.map(([line, items]) => ({ line, items })),
  conditionalMissingHints,
  conditionalMissingCurrentLabels,
  brokenTexts,
};

function markdown() {
  return [
    "# Part 1 Boss Aftermath / Locked Route Teaching Audit",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 통과: ${report.pass}`,
    `- 공개 테스트 GO 허용: ${report.public_go_allowed}`,
    `- 주요 보스 이벤트: ${report.totals.mainBossEvents}`,
    `- 보스 선택지: ${report.totals.bossChoices}`,
    `- aftermath 대상: ${report.totals.aftermathTargets}`,
    `- 조건부 선택지: ${report.totals.conditionalChoices}`,
    `- requires connection: ${report.totals.requiredConnections}`,
    `- mobile locked hint: ${report.totals.lockedHintCount}`,
    "",
    "## Checks",
    "",
    "| ID | 상태 | 요구사항 | 증거 |",
    "|---|---|---|---|",
    ...checks.map((item) => `| ${item.id} | ${statusKo(item.status)} | ${clean(item.requirement)} | ${clean(item.evidence)} |`),
    "",
    "## Chapters",
    "",
    "| Chapter | Boss | Choices | Consequence Choices | Aftermath | Conditional Choices | Requires Connections |",
    "|---|---:|---:|---:|---:|---:|---:|",
    ...chapterReports.map(
      (chapter) =>
        `| ${chapter.chapterId} | ${chapter.mainBossEvents.length} | ${chapter.bossChoices} | ${chapter.bossChoicesWithConsequences} | ${chapter.aftermathTargetsWithText}/${chapter.aftermathTargets.length} | ${chapter.conditionalChoices} | ${chapter.requiredConnections} |`,
    ),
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
      main_boss_events: report.totals.mainBossEvents,
      boss_choices: report.totals.bossChoices,
      aftermath_targets: report.totals.aftermathTargets,
      conditional_choices: report.totals.conditionalChoices,
      required_connections: report.totals.requiredConnections,
      locked_hint_count: report.totals.lockedHintCount,
      public_go_allowed: report.public_go_allowed,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
