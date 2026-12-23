import fs from "node:fs/promises";
import path from "node:path";

const rootDir = process.cwd();
const packPath = path.join(rootDir, "public", "runtime-content", "game-content-pack.json");
const sourceChapterDir = path.join(rootDir, "private", "content", "data", "chapters");
const outDir = path.join(rootDir, "docs", "ops");
const jsonOut = path.join(outDir, "PART1_EXTRACTION_QUALITY_AUDIT.json");
const mdOut = path.join(outDir, "PART1_EXTRACTION_QUALITY_AUDIT.md");
const CHAPTER_IDS = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const selfTestSameNextRegression = process.argv.includes("--self-test-same-next-regression");

const P0_PATTERNS = [
  { id: "repeated_aftermath", re: /의 여파(?:의 여파)+|의 여파/u },
  { id: "bad_particle_soran", re: /소란와/u },
  { id: "bad_particle_gap", re: /틈값와/u },
  { id: "bad_particle_hesitation", re: /망설임와/u },
  { id: "low_threshold_spacing", re: /낮은턱/u },
  { id: "duplicated_marker", re: /([가-힣A-Za-z0-9]{2,12})\s+\1\s+앞의 표식/u },
  { id: "duplicated_public_scope", re: /공개 범위 공개 범위/u },
  { id: "undefined_placeholder", re: /\bundefined\b/u },
  { id: "bad_particle_loot", re: /물자을|장비을|틈새을/u },
  { id: "bad_particle_intel", re: /소문를|기록를|명단를/u },
  { id: "bad_particle_sound", re: /발소리이|발소리을|경보은|경보이/u },
  { id: "awkward_outcome_summary", re: /살핀다 뒤에 남은 짧은 흔적/u },
  { id: "dangling_aftermath_particle", re: /의 여\s/u },
];

function chapterList(pack) {
  return CHAPTER_IDS.map((id) => pack.chapters?.[id]).filter(Boolean);
}

function textOfEvent(event) {
  return JSON.stringify({
    title: event.title,
    text: event.text,
    choices: event.choices,
  });
}

function classifyChoice(event, choice) {
  const text = `${event.event_type ?? ""} ${choice.choice_id ?? ""} ${choice.label ?? ""} ${choice.preview ?? ""} ${(choice.intent_tags ?? []).join(" ")} ${JSON.stringify(choice.effects ?? [])}`.toLowerCase();
  return {
    loot: /loot|search|scavenge|grant_item|grant_loot|수색|물자|챙|건진/u.test(text),
    combat: /battle|boss|combat|강행|미끼|봉쇄|위협|전투|거리 확보/u.test(text),
    extraction: /철수|탈출|exit|escape|후퇴|빠져|귀환/u.test(text),
    intel: /관찰|단서|기록|로그|scan|intel|read|확인|대조/u.test(text),
  };
}

function isStatOnly(choice) {
  const effects = choice.effects ?? [];
  if (effects.length === 0) return false;
  return effects.every((effect) => ["add_stat", "sub_stat", "set_flag", "clear_flag", "add_trust", "add_reputation", "set_value"].includes(effect.op));
}

function sameNextRegressionFindings({ sameNextUnresolved, sameNextStatOnly }) {
  const result = [];
  if (Number(sameNextUnresolved) > 0) {
    result.push({
      severity: "P1",
      rule: "same_next_unresolved_must_be_zero",
      count: Number(sameNextUnresolved),
      limit: 0,
    });
  }
  if (Number(sameNextStatOnly) > 0) {
    result.push({
      severity: "P1",
      rule: "same_next_stat_only_must_be_zero",
      count: Number(sameNextStatOnly),
      limit: 0,
    });
  }
  return result;
}

if (selfTestSameNextRegression) {
  const syntheticFindings = sameNextRegressionFindings({ sameNextUnresolved: 1, sameNextStatOnly: 1 });
  const expectedRejected = syntheticFindings.some((finding) => finding.rule === "same_next_unresolved_must_be_zero") &&
    syntheticFindings.some((finding) => finding.rule === "same_next_stat_only_must_be_zero");
  console.log(
    JSON.stringify(
      {
        expected_rejected: expectedRejected,
        pass: expectedRejected,
        sameNextMulti: 1,
        sameNextStatOnly: 1,
        rejected_rules: syntheticFindings.map((finding) => finding.rule),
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

await fs.mkdir(outDir, { recursive: true });
const pack = JSON.parse(await fs.readFile(packPath, "utf8"));
const findings = [];
const chapters = [];
let sameNextStatOnly = 0;
let sameNextMulti = 0;
let sameNextResolved = 0;
let sameNextUnresolved = 0;

for (const chapterId of CHAPTER_IDS) {
  const sourceFile = path.join(sourceChapterDir, `${chapterId.toLowerCase()}.json`);
  const sourceText = await fs.readFile(sourceFile, "utf8");
  for (const pattern of P0_PATTERNS) {
    if (pattern.re.test(sourceText)) {
      findings.push({ severity: "P0", rule: `${pattern.id}_source`, chapterId, source: path.relative(rootDir, sourceFile) });
    }
  }
}

for (const chapter of chapterList(pack)) {
  const coverage = { loot: 0, combat: 0, extraction: 0, intel: 0 };
  let p0Hits = 0;
  let choices = 0;
  let events = 0;
  let requiresConnections = 0;

  for (const node of chapter.nodes ?? []) {
    for (const connection of node.connections ?? []) {
      if ((connection.requires ?? []).length > 0) requiresConnections += 1;
    }
  }

  for (const event of chapter.events ?? []) {
    events += 1;
    const eventText = textOfEvent(event);
    for (const pattern of P0_PATTERNS) {
      if (pattern.re.test(eventText)) {
        p0Hits += 1;
        findings.push({ severity: "P0", rule: pattern.id, chapterId: chapter.chapter_id, eventId: event.event_id, title: event.title });
      }
    }

    const nextGroups = new Map();
    for (const choice of event.choices ?? []) {
      choices += 1;
      const kinds = classifyChoice(event, choice);
      for (const key of Object.keys(coverage)) if (kinds[key]) coverage[key] += 1;
      if (choice.next_event_id) {
        const group = nextGroups.get(choice.next_event_id) ?? [];
        group.push(choice);
        nextGroups.set(choice.next_event_id, group);
      }
    }
    for (const group of nextGroups.values()) {
      if (group.length > 1) {
        sameNextMulti += 1;
        if (group.every(isStatOnly)) sameNextStatOnly += 1;
        const signatures = group.map((choice) => JSON.stringify({
          consequence_text: String(choice.consequence_text ?? "").trim(),
          gain_label: String(choice.gain_label ?? "").trim(),
          cost_label: String(choice.cost_label ?? "").trim(),
          risk_label: String(choice.risk_label ?? "").trim(),
          effects: choice.effects ?? [],
        }));
        const visiblyResolved = group.every((choice) => String(choice.consequence_text ?? "").trim().length > 0) &&
          new Set(signatures).size === group.length;
        if (visiblyResolved) sameNextResolved += 1;
        else sameNextUnresolved += 1;
      }
    }
  }

  for (const [key, count] of Object.entries(coverage)) {
    if (count === 0) findings.push({ severity: "P1", rule: `missing_${key}_coverage`, chapterId: chapter.chapter_id });
  }

  chapters.push({
    chapterId: chapter.chapter_id,
    title: chapter.title,
    events,
    choices,
    requiresConnections,
    coverage,
    p0Hits,
  });
}

findings.push(...sameNextRegressionFindings({ sameNextUnresolved, sameNextStatOnly }));

const p0Count = findings.filter((finding) => finding.severity === "P0").length;
const p1Count = findings.filter((finding) => finding.severity === "P1").length;
const pass = p0Count === 0 && p1Count === 0;

const result = {
  generatedAt: new Date().toISOString(),
  pass,
  p0Count,
  p1Count,
  sameNextMulti,
  sameNextResolved,
  sameNextUnresolved,
  sameNextStatOnly,
  chapters,
  findings,
  outputs: {
    json: path.relative(rootDir, jsonOut),
    markdown: path.relative(rootDir, mdOut),
  },
};

const md = [
  "# Part 1 Extraction Quality Audit",
  "",
  `- pass: ${pass}`,
  `- p0Count: ${p0Count}`,
  `- p1Count: ${p1Count}`,
  `- sameNextMulti: ${sameNextMulti}`,
  `- sameNextResolved: ${sameNextResolved}`,
  `- sameNextUnresolved: ${sameNextUnresolved}`,
  `- sameNextStatOnly: ${sameNextStatOnly}`,
  "",
  "## Chapter Coverage",
  "",
  "| chapter | choices | requires connections | loot | combat | extraction | intel | P0 hits |",
  "|---|---:|---:|---:|---:|---:|---:|---:|",
  ...chapters.map((chapter) => `| ${chapter.chapterId} | ${chapter.choices} | ${chapter.requiresConnections} | ${chapter.coverage.loot} | ${chapter.coverage.combat} | ${chapter.coverage.extraction} | ${chapter.coverage.intel} | ${chapter.p0Hits} |`),
  "",
  "## Findings",
  "",
  ...(findings.length ? findings.map((finding) => `- [${finding.severity}] ${finding.chapterId ?? "P1"} ${finding.rule}${finding.eventId ? ` ${finding.eventId}` : ""}${finding.count !== undefined ? ` count=${finding.count}` : ""}`) : ["- none"]),
  "",
].join("\n");

await fs.writeFile(jsonOut, `${JSON.stringify(result, null, 2)}\n`, "utf8");
await fs.writeFile(mdOut, md, "utf8");
console.log(JSON.stringify(result, null, 2));
if (!pass) process.exitCode = 1;
