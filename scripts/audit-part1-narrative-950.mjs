import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_NARRATIVE_FORMULA_950_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_NARRATIVE_FORMULA_950_AUDIT.md");

async function readJson(relativePath) {
  const text = await readFile(path.join(root, relativePath), "utf8");
  return JSON.parse(text.replace(/^\uFEFF/u, ""));
}

function values(record) {
  if (Array.isArray(record)) return record;
  return Object.values(record ?? {});
}

function eventById(chapter, eventId) {
  return values(chapter.events).find((event) => event.event_id === eventId);
}

function choiceText(choice) {
  return [
    choice?.label,
    choice?.preview,
    choice?.gain_label,
    choice?.cost_label,
    choice?.risk_label,
    ...(choice?.intent_tags ?? []),
  ]
    .filter(Boolean)
    .join(" ");
}

function eventText(event) {
  const blocks = values(event?.text?.scene_blocks)
    .flatMap((block) => [...(block.lines ?? []), block.emphasis].filter(Boolean))
    .join(" ");
  const choices = (event?.choices ?? []).map(choiceText).join(" ");
  return [
    event?.title,
    event?.text?.summary,
    ...(event?.text?.body ?? []),
    event?.text?.carry_line,
    blocks,
    choices,
  ]
    .filter(Boolean)
    .join(" ");
}

function countHits(text, terms) {
  return terms.filter((term) => text.includes(term));
}

function countOccurrences(text, terms) {
  return terms.reduce((sum, term) => sum + (text.match(new RegExp(term, "gu")) ?? []).length, 0);
}

function effectTargets(choices) {
  return (choices ?? []).flatMap((choice) => (choice.effects ?? []).map((effect) => String(effect.target ?? "")));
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

function clean(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function statusKo(status) {
  if (status === "pass") return "통과";
  if (status === "fail") return "실패";
  return String(status ?? "");
}

const sourceCh04 = await readJson("private/content/data/chapters/ch04.json");
const sourceCh05 = await readJson("private/content/data/chapters/ch05.json");
const runtimePack = await readJson("public/runtime-content/game-content-pack.json");
const runtimeCh04 = runtimePack.chapters?.CH04;
const runtimeCh05 = runtimePack.chapters?.CH05;

const ch04Boss = eventById(sourceCh04, "EV_CH04_BOSS_PICKER");
const ch04Prep = eventById(sourceCh04, "EV_CH04_EXTRACTION_PREP");
const ch04Extraction = eventById(sourceCh04, "EV_CH04_EXTRACTION");
const runtimeCh04Boss = eventById(runtimeCh04, "EV_CH04_BOSS_PICKER");
const runtimeCh04Prep = eventById(runtimeCh04, "EV_CH04_EXTRACTION_PREP");
const runtimeCh04Extraction = eventById(runtimeCh04, "EV_CH04_EXTRACTION");

const ch05Events = [
  "EV_CH05_ENTRY",
  "EV_CH05_KIM_ARA",
  "EV_CH05_COOLING_BREACH",
  "EV_CH05_DATA_SANITIZE",
  "EV_CH05_BOSS_LINES",
  "EV_CH05_BOSS_LINES_OUTCOME_CH05_CORE_PRESERVE",
  "EV_CH05_BOSS_LINES_OUTCOME_CH05_CORE_BREAK",
  "EV_CH05_EXTRACTION",
].map((eventId) => eventById(sourceCh05, eventId));
const runtimeCh05Events = ch05Events.map((event) => eventById(runtimeCh05, event?.event_id));

const ch04Text = [ch04Boss, ch04Prep, ch04Extraction].map(eventText).join(" ");
const runtimeCh04Text = [runtimeCh04Boss, runtimeCh04Prep, runtimeCh04Extraction].map(eventText).join(" ");
const ch05Text = ch05Events.map(eventText).join(" ");
const runtimeCh05Text = runtimeCh05Events.map(eventText).join(" ");

const formulaBreakTerms = ["분류 라인", "의료 상자", "생존자", "대피", "명단", "순서"];
const directBossTerms = ["처치", "격파", "쓰러뜨", "킬"];
const ch05SensoryTerms = [
  "냉각수",
  "열",
  "뜨거",
  "젖",
  "랙",
  "탄",
  "절연재",
  "손",
  "장갑",
  "숨",
  "기침",
  "피",
  "물",
  "문",
  "냄새",
  "바닥",
  "유리",
  "파편",
  "이름표",
  "호흡",
];
const ch05AbstractTerms = ["서버", "데이터", "코어", "회선", "신호", "기록", "자료"];

const ch04FormulaHits = countHits(ch04Text, formulaBreakTerms);
const ch04RuntimeFormulaHits = countHits(runtimeCh04Text, formulaBreakTerms);
const ch04DirectBossHits = countHits(ch04Text, directBossTerms);
const prepChoiceTargets = effectTargets(ch04Prep?.choices);
const prepChoiceText = (ch04Prep?.choices ?? []).map(choiceText).join(" ");
const prepChoicesHaveAgency = (ch04Prep?.choices ?? []).every(
  (choice) => choice.gain_label && choice.cost_label && choice.risk_label && (choice.preview ?? "").length >= 45,
);
const victoryTargets = (ch04Boss?.combat?.victory_effects ?? []).map((effect) => String(effect.target ?? ""));
const ch05SensoryHits = countHits(ch05Text, ch05SensoryTerms);
const ch05RuntimeSensoryHits = countHits(runtimeCh05Text, ch05SensoryTerms);
const ch05BodyCount = countOccurrences(ch05Text, ch05SensoryTerms);
const ch05AbstractCount = countOccurrences(ch05Text, ch05AbstractTerms);
const kimAraLines = values(eventById(sourceCh05, "EV_CH05_KIM_ARA")?.text?.scene_blocks)
  .flatMap((block) => block.kind === "dialogue" ? block.lines ?? [] : [])
  .filter(Boolean);
const shortStressLines = kimAraLines.filter((line) => line.length <= 36).length;
const staleGenericLines = [
  "공기는 조금 더 무거워졌다",
  "표식이 서로 다른 방향을 가리켰다",
  "빈 화면이 다음 이름을 기다렸다",
].filter((line) => ch05Text.includes(line));

const checks = [
  check(
    "NARR-950-001",
    "CH04는 runtime boss 슬롯과 ID를 보존하되, 플레이어가 읽는 클라이맥스가 분류 라인/대피/의료 상자/생존자 명단의 선택으로 바뀌어야 한다.",
    ch04Boss?.event_type === "boss" &&
      ch04Boss?.combat?.encounter_table_id === "enc_ch04_boss_picker" &&
      ch04FormulaHits.length >= 6 &&
      ch04DirectBossHits.length === 0,
    `eventType=${ch04Boss?.event_type}, encounter=${ch04Boss?.combat?.encounter_table_id}, formulaHits=${ch04FormulaHits.join(",")}, directBossHits=${ch04DirectBossHits.join(",") || "none"}`,
    "private/content/data/chapters/ch04.json",
  ),
  check(
    "NARR-950-002",
    "CH04 boss victory는 기존 진행을 깨지 않으면서 formula-break와 escape-ready flag를 직접 남겨야 한다.",
    victoryTargets.includes("flag:ch04_formula_break") && victoryTargets.includes("flag:chapter_04_escape_ready"),
    `victoryTargets=${victoryTargets.join(",")}`,
    "private/content/data/chapters/ch04.json#/events/EV_CH04_BOSS_PICKER",
  ),
  check(
    "NARR-950-003",
    "CH04 후속 결정은 단일 보스 보상 대신 의료 상자 우선/생존자 우선의 두 agency choice를 제공해야 한다.",
    (ch04Prep?.choices ?? []).length >= 2 &&
      prepChoicesHaveAgency &&
      prepChoiceTargets.includes("flag:ch04_medical_crates_first") &&
      prepChoiceTargets.includes("flag:ch04_survivors_first") &&
      ["의료 상자", "생존자", "대피", "회복"].every((term) => prepChoiceText.includes(term)),
    `choices=${ch04Prep?.choices?.length ?? 0}, agency=${prepChoicesHaveAgency}, targets=${prepChoiceTargets.join(",")}`,
    "private/content/data/chapters/ch04.json#/events/EV_CH04_EXTRACTION_PREP",
  ),
  check(
    "NARR-950-004",
    "CH04 narrative formula break는 exported runtime pack에도 반영되어야 한다.",
    ch04RuntimeFormulaHits.length >= 6 && runtimeCh04Boss?.title === ch04Boss?.title && runtimeCh04Prep?.title === ch04Prep?.title,
    `runtimeFormulaHits=${ch04RuntimeFormulaHits.join(",")}, runtimeBoss=${runtimeCh04Boss?.title}, sourceBoss=${ch04Boss?.title}`,
    "public/runtime-content/game-content-pack.json#/chapters/CH04",
  ),
  check(
    "NARR-950-005",
    "CH05 핵심 장면은 server/data/core 추상어보다 냉각수, 열, 손, 숨, 피, 젖은 랙 같은 물리 감각을 충분히 foreground해야 한다.",
    ch05SensoryHits.length >= 14 && ch05BodyCount >= 34 && ch05BodyCount > ch05AbstractCount,
    `sensoryHits=${ch05SensoryHits.join(",")}, sensoryCount=${ch05BodyCount}, abstractCount=${ch05AbstractCount}`,
    "private/content/data/chapters/ch05.json",
  ),
  check(
    "NARR-950-006",
    "CH05 물리 감각 보강은 runtime pack에도 반영되어야 한다.",
    ch05RuntimeSensoryHits.length >= 14 && runtimeCh05Events.every(Boolean),
    `runtimeSensoryHits=${ch05RuntimeSensoryHits.join(",")}, runtimeEvents=${runtimeCh05Events.filter(Boolean).length}/${runtimeCh05Events.length}`,
    "public/runtime-content/game-content-pack.json#/chapters/CH05",
  ),
  check(
    "NARR-950-007",
    "김아라 대사는 설명문보다 짧은 스트레스 반응과 생존자 위치/호흡 중심으로 들려야 한다.",
    shortStressLines >= 3 && eventText(eventById(sourceCh05, "EV_CH05_KIM_ARA")).includes("문 뒤"),
    `shortStressLines=${shortStressLines}, dialogueLines=${kimAraLines.length}`,
    "private/content/data/chapters/ch05.json#/events/EV_CH05_KIM_ARA",
  ),
  check(
    "NARR-950-008",
    "보강된 CH05 핵심 장면에는 이전 자동 생성형 반복 문장이 남지 않아야 한다.",
    staleGenericLines.length === 0,
    `staleGenericLines=${staleGenericLines.join(",") || "none"}`,
    "private/content/data/chapters/ch05.json",
  ),
];

const failed = checks.filter((item) => item.status === "fail");
const report = {
  schema: "donggrol.part1.narrative_formula_950_audit.v1",
  generated_at: new Date().toISOString(),
  pass: failed.length === 0,
  public_go_allowed: false,
  scope: "Part 1 Wave C/D narrative formula break and CH05 sensory payoff",
  checks,
  metrics: {
    ch04_formula_hits: ch04FormulaHits,
    ch04_runtime_formula_hits: ch04RuntimeFormulaHits,
    ch04_direct_boss_hits: ch04DirectBossHits,
    ch05_sensory_hits: ch05SensoryHits,
    ch05_runtime_sensory_hits: ch05RuntimeSensoryHits,
    ch05_sensory_count: ch05BodyCount,
    ch05_abstract_count: ch05AbstractCount,
    kim_ara_short_stress_lines: shortStressLines,
  },
};

function markdown() {
  return [
    "# Part 1 Narrative Formula 950 Audit",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 통과: ${report.pass}`,
    `- 공개 테스트 GO 허용: ${report.public_go_allowed}`,
    `- 범위: ${report.scope}`,
    "",
    "## Checks",
    "",
    "| ID | 상태 | 요구사항 | 증거 |",
    "|---|---|---|---|",
    ...checks.map((item) => `| ${item.id} | ${statusKo(item.status)} | ${clean(item.requirement)} | ${clean(item.evidence)} |`),
    "",
    "## Metrics",
    "",
    `- CH04 formula hits: ${report.metrics.ch04_formula_hits.join(", ")}`,
    `- CH05 sensory hits: ${report.metrics.ch05_sensory_hits.join(", ")}`,
    `- CH05 sensory/abstract count: ${report.metrics.ch05_sensory_count}/${report.metrics.ch05_abstract_count}`,
    `- Kim Ara short stress lines: ${report.metrics.kim_ara_short_stress_lines}`,
    "",
    "## Boundary",
    "",
    "- 이 감사는 narrative/app-game writing 950+ 리스크를 줄이는 자동 증거다.",
    "- 실제 공개 GO와 최종 goal completion은 MANUAL-001/002/003, RELEASE-001, GOAL-001이 닫히기 전까지 false로 유지한다.",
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
      failed: failed.length,
      checks: checks.length,
      ch04_formula_hits: ch04FormulaHits.length,
      ch05_sensory_hits: ch05SensoryHits.length,
      public_go_allowed: report.public_go_allowed,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
