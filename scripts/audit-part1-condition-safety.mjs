import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_CONDITION_SAFETY_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_CONDITION_SAFETY_AUDIT.md");
const selfTestUnknownCondition = process.argv.includes("--self-test-unknown-condition");
const part1Chapters = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const sourceChapterIds = ["ch01", "ch02", "ch03", "ch04", "ch05"];
const comparisonPattern = /^([A-Za-z0-9_.:-]+)\s*(<=|>=|==|=|<|>)\s*([A-Za-z0-9_.:-]+|-?\d+(?:\.\d+)?)$/u;

async function readJson(relativePath) {
  const text = await readFile(path.join(root, relativePath), "utf8");
  return JSON.parse(text.replace(/^\uFEFF/u, ""));
}

async function readText(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

function stripConditionPrefix(value) {
  return String(value ?? "").replace(/^(flag|item|loot|stat):/u, "");
}

function normalizeConditionValue(value) {
  return String(value ?? "").trim();
}

function splitOrParts(condition) {
  return normalizeConditionValue(condition)
    .split("|")
    .map((part) => part.trim())
    .filter(Boolean);
}

function stripNegation(token) {
  let value = normalizeConditionValue(token);
  while (value.startsWith("!")) value = value.slice(1).trim();
  return value;
}

function collectConditionEntries(value, source, location, entries = []) {
  if (value == null) return entries;
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectConditionEntries(item, source, `${location}[${index}]`, entries));
    return entries;
  }
  if (typeof value === "string") {
    const condition = normalizeConditionValue(value);
    if (condition) entries.push({ source, location, condition });
    return entries;
  }
  return entries;
}

function walkForConditions(value, source, location = source, entries = []) {
  if (!value || typeof value !== "object") return entries;
  if (Array.isArray(value)) {
    value.forEach((item, index) => walkForConditions(item, source, `${location}[${index}]`, entries));
    return entries;
  }
  for (const [key, child] of Object.entries(value)) {
    const childLocation = `${location}.${key}`;
    if (key === "requires" || key === "conditions" || key === "condition") {
      collectConditionEntries(child, source, childLocation, entries);
    }
    walkForConditions(child, source, childLocation, entries);
  }
  return entries;
}

function addTargetToKnownSets(target, known) {
  const raw = String(target ?? "").trim();
  if (!raw) return;
  const key = stripConditionPrefix(raw);
  if (raw.startsWith("item:")) known.items.add(key);
  else if (raw.startsWith("loot:")) known.lootTables.add(key);
  else if (raw.startsWith("flag:")) known.flags.add(key);
  else known.stats.add(key);
}

function walkForKnownTargets(value, known) {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    value.forEach((item) => walkForKnownTargets(item, known));
    return;
  }
  if (typeof value.target === "string") addTargetToKnownSets(value.target, known);
  if (typeof value.stat === "string") known.stats.add(value.stat);
  if (typeof value.flag === "string") known.flags.add(stripConditionPrefix(value.flag));
  for (const child of Object.values(value)) walkForKnownTargets(child, known);
}

const DERIVED_RUNTIME_FLAGS = new Set(["part1_evidence_bundle_complete"]);

function buildKnownSets(pack, sourceChapters) {
  const known = {
    flags: new Set(DERIVED_RUNTIME_FLAGS),
    items: new Set(Object.keys(pack.items ?? {})),
    lootTables: new Set(Object.keys(pack.loot_tables ?? {})),
    stats: new Set([
      "noise",
      "infection",
      "contamination",
      "injury",
      "stamina",
      "mental",
      "carry_weight",
      "field_actions_remaining",
      "capacity_pressure",
      "broadcast_ready",
      "route.truth",
      "route.truth_score",
      "route.strain",
      "route.control",
      "route.compassion",
      "route.underworld",
      "campaign.P1.axis.record",
      "campaign.P1.axis.rescue",
      "campaign.P1.axis.order",
      "campaign.P1.axis.debt",
    ]),
  };

  for (const item of Object.values(pack.items ?? {})) {
    if (item?.id) known.items.add(item.id);
    if (item?.item_id) known.items.add(item.item_id);
  }
  for (const table of Object.values(pack.loot_tables ?? {})) {
    for (const entry of table?.entries ?? []) {
      if (entry?.item_id) known.items.add(entry.item_id);
      if (entry?.item) known.items.add(stripConditionPrefix(entry.item));
    }
  }
  for (const chapterId of part1Chapters) walkForKnownTargets(pack.chapters?.[chapterId], known);
  for (const sourceChapter of sourceChapters) walkForKnownTargets(sourceChapter, known);
  return known;
}

function classifyToken(rawToken, known) {
  const token = stripNegation(rawToken);
  if (!token) return { ok: true, kind: "empty" };
  const comparison = token.match(comparisonPattern);
  const rawKey = comparison?.[1] ?? token;
  const key = stripConditionPrefix(rawKey);
  const hasKnownItem = known.items.has(key);
  const hasKnownLoot = known.lootTables.has(key) || known.items.has(key);
  const hasKnownFlag = known.flags.has(key);
  const hasKnownStat = known.stats.has(key);

  if (rawKey.startsWith("item:")) return { ok: hasKnownItem, kind: "item", key };
  if (rawKey.startsWith("loot:")) return { ok: hasKnownLoot, kind: "loot", key };
  if (rawKey.startsWith("flag:")) return { ok: hasKnownFlag, kind: "flag", key };
  if (rawKey.startsWith("stat:")) return { ok: hasKnownStat, kind: "stat", key };
  if (hasKnownStat) return { ok: true, kind: "stat", key };
  if (hasKnownFlag) return { ok: true, kind: "flag", key };
  if (hasKnownItem) return { ok: true, kind: "item", key };
  return { ok: false, kind: "unknown", key };
}

function analyzeConditions(entries, known) {
  const tokenFindings = [];
  const tokens = [];
  for (const entry of entries) {
    for (const token of splitOrParts(entry.condition)) {
      const classification = classifyToken(token, known);
      tokens.push({ ...entry, token, classification });
      if (!classification.ok) {
        tokenFindings.push({
          source: entry.source,
          location: entry.location,
          condition: entry.condition,
          token,
          key: classification.key,
          kind: classification.kind,
        });
      }
    }
  }
  return { tokens, tokenFindings };
}

function passCheck(id, requirement, pass, evidence, artifact) {
  return { id, requirement, status: pass ? "pass" : "fail", evidence, artifact };
}

function statusKo(status) {
  if (status === "pass") return "통과 (pass)";
  if (status === "fail") return "실패 (fail)";
  return String(status ?? "");
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function markdown(report) {
  return [
    "# Part 1 조건 안전성 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 통과: ${report.pass}`,
    `- 조건 엔트리: ${report.condition_entry_count}`,
    `- 조건 토큰: ${report.condition_token_count}`,
    `- 미등록 조건: ${report.unknown_condition_count}`,
    "",
    "## 체크",
    "",
    "| ID | 상태 | 요구사항 | 증거 |",
    "|---|---|---|---|",
    ...report.checks.map(
      (item) => `| ${item.id} | ${statusKo(item.status)} | ${normalize(item.requirement)} | ${normalize(item.evidence)} |`,
    ),
    "",
    "## 미등록 조건",
    "",
    ...(report.unknown_conditions.length > 0
      ? report.unknown_conditions.map((item) => `- ${item.source} ${item.location}: ${item.token}`)
      : ["- 없음"]),
    "",
  ].join("\n");
}

const [pack, ...sourceChapters] = await Promise.all([
  readJson("public/runtime-content/game-content-pack.json"),
  ...sourceChapterIds.map((id) => readJson(`private/content/data/chapters/${id}.json`)),
]);
const known = buildKnownSets(pack, sourceChapters);

if (selfTestUnknownCondition) {
  const synthetic = classifyToken("mystery_unregistered_condition", known);
  const expectedRejected = synthetic.ok === false && synthetic.kind === "unknown";
  console.log(
    JSON.stringify(
      {
        expected_rejected: expectedRejected,
        pass: expectedRejected,
        rejected_condition: "mystery_unregistered_condition",
        classification: synthetic,
      },
      null,
      2,
    ),
  );
  if (!expectedRejected) process.exitCode = 1;
} else {
  const runtimeEntries = part1Chapters.flatMap((chapterId) =>
    walkForConditions(pack.chapters?.[chapterId], `runtime:${chapterId}`, `pack.chapters.${chapterId}`),
  );
  const sourceEntries = sourceChapters.flatMap((chapter, index) =>
    walkForConditions(chapter, `source:${sourceChapterIds[index]}`, `private.content.${sourceChapterIds[index]}`),
  );
  const entries = [...runtimeEntries, ...sourceEntries];
  const analysis = analyzeConditions(entries, known);
  const conditionsSource = await readText("apps/part1/src/engine/conditions.ts");
  const eventRunnerSource = await readText("apps/part1/src/engine/eventRunner.ts");
  const chapterMapSource = await readText("apps/part1/src/screens/ChapterMapScreen.tsx");
  const unknownFallbackLocked = Boolean(
    conditionsSource.includes("state.flags[key] === true") &&
      conditionsSource.includes("Number.isFinite(statValue)") &&
      conditionsSource.includes("return Number.isFinite(statValue) && statValue > 0;") &&
      !conditionsSource.includes("return true; // unknown"),
  );
  const sharedRuntimeChecks = Boolean(
    eventRunnerSource.includes("connection?.requires?.length") &&
      eventRunnerSource.includes("this.checkConditions(connection.requires)") &&
      eventRunnerSource.includes("describeConditions(connection.requires"),
  );
  const mapUiChecks = Boolean(
    chapterMapSource.includes("checkConditions(connection.requires") &&
      chapterMapSource.includes("필요 조건") &&
      chapterMapSource.includes("잠긴 경로") &&
      chapterMapSource.includes("필요:"),
  );
  const checks = [
    passCheck(
      "CONDITION-001",
      "CH01~CH05 원본과 runtime pack의 조건 토큰은 등록된 flag/stat/item/loot만 사용한다.",
      analysis.tokenFindings.length === 0,
      `entries=${entries.length}, tokens=${analysis.tokens.length}, unknown=${analysis.tokenFindings.length}`,
      "private/content/data/chapters/ch01~ch05.json; public/runtime-content/game-content-pack.json",
    ),
    passCheck(
      "CONDITION-002",
      "조건 평가기는 미등록 unprefixed 조건을 기본 통과시키지 않는다.",
      unknownFallbackLocked,
      `flagFallback=${conditionsSource.includes("state.flags[key] === true")}, statFinite=${conditionsSource.includes("Number.isFinite(statValue)")}`,
      "apps/part1/src/engine/conditions.ts",
    ),
    passCheck(
      "CONDITION-003",
      "eventRunner.enterNode는 Connection.requires를 공통 조건 평가와 잠금 로그로 막는다.",
      sharedRuntimeChecks,
      `eventRunnerRequires=${eventRunnerSource.includes("connection?.requires?.length")}, describe=${eventRunnerSource.includes("describeConditions(connection.requires")}`,
      "apps/part1/src/engine/eventRunner.ts",
    ),
    passCheck(
      "CONDITION-004",
      "map UI는 Connection.requires로 reachable/locked 상태와 한국어 필요 조건 안내를 표시한다.",
      mapUiChecks,
      `mapRequires=${chapterMapSource.includes("checkConditions(connection.requires")}, lockedKorean=${chapterMapSource.includes("잠긴 경로")}`,
      "apps/part1/src/screens/ChapterMapScreen.tsx",
    ),
  ];
  const failed = checks.filter((item) => item.status !== "pass");
  const report = {
    schema: "donggrol.part1.condition_safety_audit.v1",
    generated_at: new Date().toISOString(),
    pass: failed.length === 0,
    condition_entry_count: entries.length,
    condition_token_count: analysis.tokens.length,
    unknown_condition_count: analysis.tokenFindings.length,
    known_counts: {
      flags: known.flags.size,
      stats: known.stats.size,
      items: known.items.size,
      loot_tables: known.lootTables.size,
    },
    checks,
    unknown_conditions: analysis.tokenFindings,
    artifacts: {
      json: "docs/ops/PART1_CONDITION_SAFETY_AUDIT.json",
      markdown: "docs/ops/PART1_CONDITION_SAFETY_AUDIT.md",
    },
  };
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, markdown(report), "utf8");
  console.log(
    JSON.stringify(
      {
        pass: report.pass,
        checks: checks.length,
        failed: failed.length,
        condition_entries: report.condition_entry_count,
        condition_tokens: report.condition_token_count,
        unknown_condition_count: report.unknown_condition_count,
        json: path.relative(root, jsonOutput),
        markdown: path.relative(root, mdOutput),
      },
      null,
      2,
    ),
  );
  if (!report.pass) process.exitCode = 1;
}
