import fs from "node:fs/promises";
import path from "node:path";

const rootDir = process.cwd();
const chapterDir = path.join(rootDir, "private", "content", "data", "chapters");
const outDir = path.join(rootDir, "docs", "ops");
const jsonOut = path.join(outDir, "PART1_AWKWARDNESS_AGENT_AUDIT.json");
const mdOut = path.join(outDir, "PART1_AWKWARDNESS_AGENT_AUDIT.md");
const chapterFiles = ["ch01.json", "ch02.json", "ch03.json", "ch04.json", "ch05.json"];

const mojibakeRegex = /[\uFFFD\u00EC\u00EB\u00ED\u00EA\u00EF\u00F0\u4E00-\u9FFF\uF900-\uFAFF]|(?:\?\?[가-힣]|[가-힣]\?\?)/u;

const criticalPatterns = [
  { id: "mojibake", label: "깨진 인코딩 문자", regex: mojibakeRegex },
  {
    id: "p0_particle",
    label: "P0 조사 오류",
    regex: /(소란와|틈값와|망설임와|긴장와|흔적와|침묵와|지연와|갈등와|경보은|폐쇄은|틈새을|좁은틈|낮은턱|A A 앞의 표식)/u,
  },
  { id: "repeated_aftermath", label: "의 여파 반복", regex: /의 여파(?:의 여파)+/u },
  {
    id: "raw_template",
    label: "템플릿 잔재",
    regex: /(undefined|null|null값|TODO|FIXME|lorem|시스템상|조건문|next_event|grant_loot|add_stat|sub_stat)/iu,
  },
];

const majorPatterns = [
  { id: "duplicate_word", label: "인접 단어 반복", regex: /([\p{Script=Hangul}A-Za-z0-9]{2,12})(?:\s+\1){1,}/u },
  { id: "label_too_long", label: "모바일 라벨 과길이", field: "label", test: (text) => [...text].length > 34 },
  { id: "preview_too_long", label: "모바일 preview 과길이", field: "preview", test: (text) => [...text].length > 128 },
];

function normalize(value) {
  return String(value ?? "").replace(/\s+/gu, " ").trim();
}

function snippet(value, max = 120) {
  const text = normalize(value);
  return [...text].length > max ? `${[...text].slice(0, max - 1).join("")}...` : text;
}

function lineOfAuthority(raw, eventId, choiceId, text) {
  const lines = raw.split(/\r?\n/u);
  const eventNeedle = `\"event_id\": ${JSON.stringify(eventId)}`;
  const eventStart = lines.findIndex((line) => line.includes(eventNeedle));
  if (eventStart < 0) return null;
  let eventEnd = lines.length;
  for (let index = eventStart + 1; index < lines.length; index += 1) {
    if (lines[index].includes('"event_id":')) {
      eventEnd = index;
      break;
    }
  }

  let scopeStart = eventStart;
  let scopeEnd = eventEnd;
  if (choiceId) {
    const choiceNeedle = `\"choice_id\": ${JSON.stringify(choiceId)}`;
    const relativeChoiceStart = lines.slice(eventStart, eventEnd).findIndex((line) => line.includes(choiceNeedle));
    if (relativeChoiceStart < 0) return eventStart + 1;
    scopeStart = eventStart + relativeChoiceStart;
    for (let index = scopeStart + 1; index < eventEnd; index += 1) {
      if (lines[index].includes('"choice_id":')) {
        scopeEnd = index;
        break;
      }
    }
  }

  const encoded = JSON.stringify(text);
  const relativeTextLine = lines.slice(scopeStart, scopeEnd).findIndex((line) => line.includes(encoded));
  return relativeTextLine < 0 ? scopeStart + 1 : scopeStart + relativeTextLine + 1;
}

function collectTargets(chapter, raw, sourceFile) {
  const targets = [];
  for (const [eventIndex, event] of (chapter.events ?? []).entries()) {
    const nextEventIds = [event.next_event_id, ...(event.choices ?? []).map((choice) => choice.next_event_id)].filter(Boolean);
    const base = { chapterId: chapter.chapter_id, eventId: event.event_id, eventIndex, nextEventIds, choiceId: null, sourceFile };
    for (const [field, text] of [
      ["title", event.title],
      ["summary", event.text?.summary],
      ["carry_line", event.text?.carry_line],
    ]) {
      if (normalize(text)) targets.push({ ...base, field, text, line: lineOfAuthority(raw, event.event_id, null, text) });
    }
    for (const line of event.text?.body ?? []) {
      if (normalize(line)) targets.push({ ...base, field: "body", text: line, line: lineOfAuthority(raw, event.event_id, null, line) });
    }
    for (const block of event.text?.scene_blocks ?? []) {
      if (normalize(block.speaker_label)) targets.push({ ...base, field: "speaker_label", text: block.speaker_label, line: lineOfAuthority(raw, event.event_id, null, block.speaker_label) });
      for (const line of block.lines ?? []) {
        if (normalize(line)) targets.push({ ...base, field: "scene", text: line, line: lineOfAuthority(raw, event.event_id, null, line) });
      }
      if (normalize(block.emphasis)) targets.push({ ...base, field: "emphasis", text: block.emphasis, line: lineOfAuthority(raw, event.event_id, null, block.emphasis) });
    }
    for (const choice of event.choices ?? []) {
      for (const field of ["label", "preview", "gain_label", "cost_label", "risk_label", "condition_label", "condition_hint"]) {
        const text = choice[field];
        if (normalize(text)) targets.push({ ...base, choiceId: choice.choice_id, field, text, line: lineOfAuthority(raw, event.event_id, choice.choice_id, text) });
      }
    }
  }
  return targets;
}

function addFinding(findings, target, severity, ruleId, reason, riskClass = null) {
  findings.push({
    severity,
    riskClass,
    ruleId,
    reason,
    chapterId: target.chapterId,
    eventId: target.eventId,
    eventIndex: target.eventIndex,
    choiceId: target.choiceId,
    field: target.field,
    sourceFile: target.sourceFile,
    line: target.line,
    authority: `${target.chapterId}/${target.eventId}${target.choiceId ? `/${target.choiceId}` : ""}/${target.field}`,
    text: snippet(target.text),
  });
}

function classifyDuplicateLabels(labelTargets) {
  const classifications = new Map();
  const byText = new Map();
  for (const target of labelTargets) {
    const text = normalize(target.text);
    const current = byText.get(text) ?? [];
    current.push(target);
    byText.set(text, current);
  }

  for (const [text, samples] of byText.entries()) {
    if (samples.length <= 1) continue;
    const byEvent = new Map();
    for (const sample of samples) {
      const eventKey = `${sample.chapterId}/${sample.eventId}`;
      const current = byEvent.get(eventKey) ?? [];
      current.push(sample);
      byEvent.set(eventKey, current);
    }
    const sameEventKeys = new Set([...byEvent.entries()].filter(([, entries]) => entries.length > 1).map(([key]) => key));
    const directNextKeys = new Set();
    const uniqueEvents = [...byEvent.values()].map((entries) => entries[0]);
    for (const left of uniqueEvents) {
      for (const right of uniqueEvents) {
        if (left.chapterId === right.chapterId && left.nextEventIds?.includes(right.eventId)) {
          directNextKeys.add(`${left.chapterId}/${left.eventId}`);
          directNextKeys.add(`${right.chapterId}/${right.eventId}`);
        }
      }
    }

    for (const sample of samples) {
      const eventKey = `${sample.chapterId}/${sample.eventId}`;
      if (sameEventKeys.has(eventKey)) {
        classifications.set(sample, {
          severity: "major",
          riskClass: "P0",
          ruleId: "duplicate_label_same_event",
          reason: `같은 이벤트 안에서 선택지 라벨이 ${byEvent.get(eventKey).length}번 반복됩니다.`,
          text,
        });
      } else if (directNextKeys.has(eventKey)) {
        classifications.set(sample, {
          severity: "major",
          riskClass: "P1",
          ruleId: "duplicate_label_direct_next",
          reason: "직접 이어지는 이벤트에서 같은 선택지 라벨이 반복됩니다.",
          text,
        });
      } else {
        classifications.set(sample, {
          severity: "info",
          riskClass: "info",
          ruleId: "duplicate_label_global",
          reason: `떨어진 이벤트를 포함해 같은 라벨이 전체 ${samples.length}번 나타납니다(정보성).`,
          text,
        });
      }
    }
  }
  return classifications;
}

function runSelfTests() {
  const samples = [
    { chapterId: "CH01", eventId: "A", eventIndex: 0, nextEventIds: ["B"], choiceId: "A1", field: "label", text: "반복" },
    { chapterId: "CH01", eventId: "A", eventIndex: 0, nextEventIds: ["B"], choiceId: "A2", field: "label", text: "반복" },
    { chapterId: "CH01", eventId: "B", eventIndex: 1, nextEventIds: [], choiceId: "B1", field: "label", text: "반복" },
    { chapterId: "CH01", eventId: "D", eventIndex: 3, nextEventIds: [], choiceId: "D1", field: "label", text: "반복" },
    { chapterId: "CH02", eventId: "Z", eventIndex: 0, nextEventIds: [], choiceId: "Z1", field: "label", text: "반복" },
  ];
  const classified = classifyDuplicateLabels(samples);
  const expected = ["P0", "P0", "P1", "info", "info"];
  if (samples.some((sample, index) => classified.get(sample)?.riskClass !== expected[index])) {
    throw new Error("duplicate-label risk classification self-test failed");
  }

  const raw = [
    "{",
    '  "event_id": "EV_A",',
    '  "choices": [',
    '    { "choice_id": "C_A",',
    '      "label": "같은 문구" },',
    '    { "choice_id": "C_B",',
    '      "label": "같은 문구" }',
    "  ]",
    "}",
  ].join("\n");
  if (lineOfAuthority(raw, "EV_A", "C_A", "같은 문구") !== 5 || lineOfAuthority(raw, "EV_A", "C_B", "같은 문구") !== 7) {
    throw new Error("authority-scoped line lookup self-test failed");
  }
}

function repeatedNgrams(targets) {
  const counts = new Map();
  for (const target of targets.filter((entry) => ["label", "preview"].includes(entry.field))) {
    const words = normalize(target.text).split(/\s+/u).filter(Boolean);
    const size = target.field === "label" ? 3 : 5;
    for (let index = 0; index <= words.length - size; index += 1) {
      const gram = words.slice(index, index + size).join(" ");
      if ([...gram].length < 10) continue;
      const current = counts.get(gram) ?? { count: 0, samples: [] };
      current.count += 1;
      if (current.samples.length < 2) current.samples.push(target);
      counts.set(gram, current);
    }
  }
  return [...counts.entries()].filter(([, detail]) => detail.count >= 8).flatMap(([gram, detail]) =>
    detail.samples.map((sample) => ({ ...sample, text: gram, repeatCount: detail.count })),
  );
}

runSelfTests();
await fs.mkdir(outDir, { recursive: true });

const chapterReports = [];
const targets = [];
for (const file of chapterFiles) {
  const sourceFile = path.join(chapterDir, file);
  const raw = await fs.readFile(sourceFile, "utf8");
  const chapter = JSON.parse(raw);
  const chapterTargets = collectTargets(chapter, raw, sourceFile);
  targets.push(...chapterTargets);
  chapterReports.push({
    chapterId: chapter.chapter_id,
    title: chapter.title,
    events: chapter.events?.length ?? 0,
    choices: (chapter.events ?? []).reduce((sum, event) => sum + (event.choices?.length ?? 0), 0),
    targets: chapterTargets.length,
  });
}

const findings = [];
for (const target of targets) {
  const text = normalize(target.text);
  for (const rule of criticalPatterns) {
    if (rule.regex.test(text)) addFinding(findings, target, "critical", rule.id, rule.label);
  }
  for (const rule of majorPatterns) {
    if (rule.field && rule.field !== target.field) continue;
    const hit = rule.test ? rule.test(text) : rule.regex.test(text);
    if (hit) addFinding(findings, target, "major", rule.id, rule.label);
  }
}

for (const [sample, classification] of classifyDuplicateLabels(targets.filter((entry) => entry.field === "label"))) {
  addFinding(
    findings,
    { ...sample, text: classification.text },
    classification.severity,
    classification.ruleId,
    classification.reason,
    classification.riskClass,
  );
}

for (const sample of repeatedNgrams(targets)) {
  addFinding(findings, sample, "info", "similar_ngram_repeat", `유사 구문이 ${sample.repeatCount}번 반복됩니다(정보성).`, "info");
}

const unique = [];
const seen = new Set();
for (const finding of findings) {
  const key = [finding.ruleId, finding.chapterId, finding.eventId, finding.choiceId, finding.field, finding.text].join("::");
  if (seen.has(key)) continue;
  seen.add(key);
  unique.push(finding);
}
const severityOrder = { critical: 0, major: 1, minor: 2, info: 3 };
unique.sort(
  (left, right) =>
    (severityOrder[left.severity] ?? 9) - (severityOrder[right.severity] ?? 9) ||
    left.chapterId.localeCompare(right.chapterId) ||
    left.eventIndex - right.eventIndex ||
    String(left.choiceId ?? "").localeCompare(String(right.choiceId ?? "")),
);

const bySeverity = unique.reduce((acc, finding) => {
  acc[finding.severity] = (acc[finding.severity] ?? 0) + 1;
  return acc;
}, {});
const byRule = unique.reduce((acc, finding) => {
  acc[finding.ruleId] = (acc[finding.ruleId] ?? 0) + 1;
  return acc;
}, {});
const critical = bySeverity.critical ?? 0;
const major = bySeverity.major ?? 0;
const minor = bySeverity.minor ?? 0;
const info = bySeverity.info ?? 0;
const score = Math.max(0, Math.round((100 - critical * 8 - major * 2 - Math.min(2, minor * 0.01)) * 10) / 10);

const result = {
  generatedAt: new Date().toISOString(),
  scope: "Part 1 CH01~CH05",
  trainingProfile: {
    name: "part1-awkwardness-agent-v3-risk-scoped",
    rubric: [
      "깨진 문구 0",
      "P0 조사 오류 0",
      "같은 이벤트 중복 라벨은 P0/major",
      "직접 다음 이벤트 중복 라벨은 P1/major",
      "떨어진 전역 중복과 반복 n-gram은 info",
      "모바일 과길이 라벨/preview 0",
    ],
  },
  selfTests: {
    status: "pass",
    checks: ["same-event P0 vs graph-direct-next P1 vs global info classification", "eventId/choiceId scoped line lookup"],
  },
  scoringPolicy: "critical과 major만 감점합니다. global duplicate와 similar n-gram은 info로만 기록합니다.",
  score,
  naturalnessScore: score,
  targetStatus: critical === 0 && major === 0 ? "pass" : "needs_rewrite",
  awkwardnessDefects: unique.length,
  counts: {
    chapters: chapterReports.length,
    events: chapterReports.reduce((sum, chapter) => sum + chapter.events, 0),
    choices: chapterReports.reduce((sum, chapter) => sum + chapter.choices, 0),
    textTargets: targets.length,
    findings: unique.length,
    bySeverity,
    byRule,
  },
  chapterScores: chapterReports.map((chapter) => {
    const chapterFindings = unique.filter((finding) => finding.chapterId === chapter.chapterId);
    const chapterCritical = chapterFindings.filter((finding) => finding.severity === "critical").length;
    const chapterMajor = chapterFindings.filter((finding) => finding.severity === "major").length;
    const chapterMinor = chapterFindings.filter((finding) => finding.severity === "minor").length;
    return {
      ...chapter,
      findingCount: chapterFindings.length,
      score: Math.max(0, Math.round((100 - chapterCritical * 8 - chapterMajor * 2 - Math.min(2, chapterMinor * 0.02)) * 10) / 10),
    };
  }),
  findings: unique,
  topFindings: unique.slice(0, 80),
  outputs: {
    json: path.relative(rootDir, jsonOut),
    markdown: path.relative(rootDir, mdOut),
  },
};

const md = [
  "# Part 1 어색함 감사",
  "",
  `- 생성 시각: ${result.generatedAt}`,
  `- 범위: ${result.scope}`,
  `- 점수: ${result.score}/100`,
  `- 상태: ${result.targetStatus}`,
  `- critical: ${critical}`,
  `- major: ${major}`,
  `- minor: ${minor}`,
  `- info: ${info}`,
  `- 점수 정책: ${result.scoringPolicy}`,
  `- 자체 테스트: ${result.selfTests.status}`,
  "",
  "## 위험 분류",
  "",
  "- 같은 이벤트 안의 동일 라벨: P0 / major",
  "- 실제 `next_event_id` 그래프로 직접 이어지는 이벤트의 동일 라벨: P1 / major",
  "- 그 밖의 전역 반복 및 유사 n-gram: info (점수 제외)",
  "- 위치 표시는 원문 첫 등장 검색이 아니라 eventId/choiceId 범위 안에서 계산하며 authority 필드를 함께 기록",
  "",
  "## 챕터별 점수",
  "",
  "| 챕터 | 이벤트 | 선택지 | 발견 | 점수 |",
  "|---|---:|---:|---:|---:|",
  ...result.chapterScores.map((chapter) => `| ${chapter.chapterId} | ${chapter.events} | ${chapter.choices} | ${chapter.findingCount} | ${chapter.score} |`),
  "",
  "## 규칙별 발견",
  "",
  ...Object.entries(byRule).map(([ruleId, count]) => `- ${ruleId}: ${count}`),
  "",
  "## 상위 발견",
  "",
  ...result.topFindings.slice(0, 50).map((finding, index) => {
    const file = path.relative(rootDir, finding.sourceFile ?? "").replace(/\\/gu, "/");
    const line = finding.line ? `:${finding.line}` : "";
    return `${index + 1}. [${finding.severity}/${finding.ruleId}] ${file}${line} ${finding.eventId}${finding.choiceId ? `/${finding.choiceId}` : ""} ${finding.field}: ${finding.text}`;
  }),
  "",
].join("\n");

await fs.writeFile(jsonOut, `${JSON.stringify(result, null, 2)}\n`, "utf8");
await fs.writeFile(mdOut, md, "utf8");

console.log(
  JSON.stringify(
    {
      score: result.score,
      targetStatus: result.targetStatus,
      findings: result.counts.findings,
      bySeverity: result.counts.bySeverity,
      topRules: Object.entries(result.counts.byRule).sort((a, b) => b[1] - a[1]).slice(0, 10),
      outputs: result.outputs,
    },
    null,
    2,
  ),
);

if (critical > 0 || major > 0) process.exitCode = 1;
