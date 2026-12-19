import fs from "node:fs/promises";
import path from "node:path";

const rootDir = process.cwd();
const packPath = path.join(rootDir, "public", "runtime-content", "game-content-pack.json");
const outDir = path.join(rootDir, "output", "part1-flow-audit");
const outPath = path.join(outDir, "result.json");
const mdPath = path.join(outDir, "result.md");

const REQUIRED_CHAPTERS = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const REQUIRED_REVIEW_EVENTS = [
  "EV_CH01_BRIEFING",
  "EV_CH01_BOSS_BROADCAST",
  "EV_CH02_BLACKMARKET",
  "EV_CH02_SLUICE_BOSS",
  "EV_CH03_SKYBRIDGE",
  "EV_CH03_BOSS_GARDEN",
  "EV_CH04_BOSS_PICKER",
  "EV_CH05_BOSS_LINES",
  "EV_CH05_EXTRACTION",
];

const forbiddenCopy = [
  "정보를 확보한다",
  "추가 위험은 낮지만",
  "다음 경로가 열린다",
  "위험은 낮지만",
  "공격",
  "체력",
  "HP",
  "boss_hp",
  "\"hp\"",
  "의 숨으로",
  "다른 박자로",
  "이동선은 열리지만",
  "길은 하나가 아니지만",
  "얻는 것은 확신이고",
  "잃는 것은 남은 온기",
  "목소리이",
  "감염체은",
  "서버 정리이",
  "박자이",
  "시야은",
];

const badCodePoints = new Set([0xfffd, 0x5360]);
const requiredThreatIntents = new Set(["숨기", "관찰", "우회", "미끼", "봉쇄", "협상", "구조", "포기", "강행"]);
const NARRATIVE_REPEAT_LIMIT = 8;

function normalizeText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

function hasBrokenText(value) {
  const text = normalizeText(value);
  return /\?\?\?/u.test(text) || [...text].some((ch) => badCodePoints.has(ch.charCodeAt(0)));
}

function targetId(target = "") {
  return String(target).replace(/^(item|flag|stat|enemy|trust|node|loot):/u, "");
}

function collectNextIds(choice) {
  const ids = [];
  if (choice.next_event_id) ids.push(choice.next_event_id);
  for (const effect of choice.effects ?? []) {
    if (effect.next_event_id) ids.push(effect.next_event_id);
    if (effect.target && String(effect.op ?? "").includes("event")) ids.push(targetId(effect.target));
  }
  return ids.filter(Boolean);
}

function textFieldsForEvent(event) {
  const fields = [
    ["title", event.title],
    ["summary", event.text?.summary],
    ["carry_line", event.text?.carry_line],
    ["presentation", JSON.stringify(event.presentation ?? {})],
  ];
  for (const [index, line] of (event.text?.body ?? []).entries()) fields.push([`body_${index}`, line]);
  for (const block of event.text?.scene_blocks ?? []) {
    fields.push([`scene_${block.block_id}_speaker`, block.speaker_label]);
    fields.push([`scene_${block.block_id}_emphasis`, block.emphasis]);
    for (const [index, line] of (block.lines ?? []).entries()) fields.push([`scene_${block.block_id}_${index}`, line]);
  }
  return fields;
}

function addIssue(issues, severity, chapterId, eventId, message, meta = {}) {
  issues.push({ severity, chapterId, eventId, message, ...meta });
}

await fs.mkdir(outDir, { recursive: true });
const pack = JSON.parse(await fs.readFile(packPath, "utf8"));
const itemIds = new Set(Object.keys(pack.items ?? {}));
const enemyIds = new Set(Object.keys(pack.enemies ?? {}));
const chapters = REQUIRED_CHAPTERS.map((chapterId) => pack.chapters?.[chapterId]).filter(Boolean);

const issues = [];
const summaries = [];
const labelCounts = new Map();
const previewCounts = new Map();
const narrativeLineCounts = new Map();
let totalChoices = 0;
let conditionalChoices = 0;
let selfLoopChoices = 0;
const threatIntentCounts = new Map();

for (const chapter of chapters) {
  const chapterId = chapter.chapter_id;
  const events = chapter.events ?? [];
  const eventById = new Map(events.map((event) => [event.event_id, event]));
  const nodeIds = new Set((chapter.nodes ?? []).map((node) => node.node_id));
  const edgeMap = new Map();
  let choiceCount = 0;

  for (const event of events) {
    const eventId = event.event_id;
    const eventType = String(event.event_type ?? "").toLowerCase();
    if (event.node_id && !nodeIds.has(event.node_id)) {
      addIssue(issues, "error", chapterId, eventId, `event references unknown node ${event.node_id}`);
    }

    for (const [field, text] of textFieldsForEvent(event)) {
      const normalized = normalizeText(text);
      if (!normalized) continue;
      if (hasBrokenText(normalized)) addIssue(issues, "error", chapterId, eventId, `broken Korean text in ${field}`, { text: normalized });
      for (const forbidden of forbiddenCopy) {
        if (normalized.includes(forbidden)) addIssue(issues, "error", chapterId, eventId, `forbidden system/combat copy in ${field}: ${forbidden}`);
      }
      if (/^(summary|carry_line|body_|scene_)/u.test(field)) {
        for (const sentence of normalized.split(/(?<=[.!?。])\s+/u)) {
          const key = normalizeText(sentence);
          if (key.length >= 18) {
            const previous = narrativeLineCounts.get(key) ?? { count: 0, samples: [] };
            previous.count += 1;
            if (previous.samples.length < 4) previous.samples.push({ chapterId, eventId, field });
            narrativeLineCounts.set(key, previous);
          }
        }
      }
    }

    const localLabels = new Map();
    const localPreviews = new Map();
    const nextIds = [];

    for (const choice of event.choices ?? []) {
      choiceCount += 1;
      totalChoices += 1;
      const label = normalizeText(choice.label);
      const preview = normalizeText(choice.preview);
      const combined = `${label} ${preview} ${JSON.stringify(choice.effects ?? [])}`;
      const allowsEmptyPreview = eventType === "outcome" && (choice.effects ?? []).length === 0;

      if (!label) addIssue(issues, "error", chapterId, eventId, `choice ${choice.choice_id} label is empty`);
      if (!preview && !allowsEmptyPreview) addIssue(issues, "error", chapterId, eventId, `choice ${choice.choice_id} preview is empty`);
      if (label.length > 44) addIssue(issues, "warn", chapterId, eventId, `choice ${choice.choice_id} label is too long for card UI`, { label });
      if (preview && preview.length < 28) addIssue(issues, "warn", chapterId, eventId, `choice ${choice.choice_id} preview is too short`, { preview });
      if (hasBrokenText(combined)) addIssue(issues, "error", chapterId, eventId, `choice ${choice.choice_id} has broken Korean text`);

      for (const forbidden of forbiddenCopy) {
        if (combined.includes(forbidden)) addIssue(issues, "error", chapterId, eventId, `choice ${choice.choice_id} contains forbidden copy/token: ${forbidden}`);
      }

      if ((choice.conditions ?? []).length > 0) conditionalChoices += 1;
      if (choice.next_event_id === eventId) {
        selfLoopChoices += 1;
        addIssue(issues, "error", chapterId, eventId, `choice ${choice.choice_id} loops back to the same event`);
      }

      for (const tag of choice.intent_tags ?? []) {
        if (requiredThreatIntents.has(tag)) threatIntentCounts.set(tag, (threatIntentCounts.get(tag) ?? 0) + 1);
      }

      localLabels.set(label, (localLabels.get(label) ?? 0) + 1);
      localPreviews.set(preview, (localPreviews.get(preview) ?? 0) + 1);
      labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1);
      previewCounts.set(preview, (previewCounts.get(preview) ?? 0) + 1);

      for (const effect of choice.effects ?? []) {
        const op = String(effect.op ?? "");
        const target = String(effect.target ?? "");
        const id = targetId(target);
        if (op === "grant_item" && !itemIds.has(id)) addIssue(issues, "error", chapterId, eventId, `choice ${choice.choice_id} grants unknown item ${target}`);
        if (op === "start_battle" && !enemyIds.has(id)) addIssue(issues, "error", chapterId, eventId, `choice ${choice.choice_id} starts unknown enemy/group ${target}`);
      }

      for (const nextId of collectNextIds(choice)) {
        nextIds.push(nextId);
        if (!eventById.has(nextId) && !/^END_CH\d{2}$/u.test(nextId)) {
          addIssue(issues, "error", chapterId, eventId, `choice ${choice.choice_id} points to unknown event ${nextId}`);
        }
      }
    }

    for (const [label, count] of localLabels.entries()) {
      if (label && count > 1) addIssue(issues, "error", chapterId, eventId, `duplicate choice label in same event: ${label}`);
    }
    for (const [preview, count] of localPreviews.entries()) {
      if (preview && count > 1) addIssue(issues, "error", chapterId, eventId, "duplicate choice preview in same event", { preview });
    }

    if (["danger", "combat", "boss"].includes(eventType) && (event.choices ?? []).length > 0) {
      const localIntentCount = new Set((event.choices ?? []).flatMap((choice) => choice.intent_tags ?? [])).size;
      if (event.choices.length >= 3 && localIntentCount < 3) {
        addIssue(issues, "warn", chapterId, eventId, "threat event has too little intent variety");
      }
    }

    edgeMap.set(eventId, nextIds);
  }

  const startEvents = events.filter((event) => event.node_id === chapter.entry_node_id || /BRIEFING|ENTRY|BRIEF/u.test(event.event_id));
  const stack = [...new Set(startEvents.map((event) => event.event_id))];
  const reachable = new Set(stack);
  while (stack.length > 0) {
    const eventId = stack.pop();
    for (const nextId of edgeMap.get(eventId) ?? []) {
      if (eventById.has(nextId) && !reachable.has(nextId)) {
        reachable.add(nextId);
        stack.push(nextId);
      }
    }
  }

  const nodeEdges = new Map((chapter.nodes ?? []).map((node) => [node.node_id, (node.connections ?? []).map((connection) => connection.to)]));
  const reachableNodes = new Set(chapter.entry_node_id ? [chapter.entry_node_id] : []);
  const nodeStack = [...reachableNodes];
  while (nodeStack.length > 0) {
    const nodeId = nodeStack.pop();
    for (const nextNodeId of nodeEdges.get(nodeId) ?? []) {
      if (reachableNodes.has(nextNodeId)) continue;
      reachableNodes.add(nextNodeId);
      nodeStack.push(nextNodeId);
    }
  }
  const directEventIds = new Set((chapter.nodes ?? []).filter((node) => reachableNodes.has(node.node_id)).flatMap((node) => node.event_ids ?? []));
  const dispatchReachable = new Set([...directEventIds].filter((eventId) => eventById.has(eventId)));
  const dispatchStack = [...dispatchReachable];
  while (dispatchStack.length > 0) {
    const eventId = dispatchStack.pop();
    for (const nextId of edgeMap.get(eventId) ?? []) {
      if (!eventById.has(nextId) || dispatchReachable.has(nextId)) continue;
      dispatchReachable.add(nextId);
      dispatchStack.push(nextId);
    }
  }
  if (dispatchReachable.size !== events.length) {
    const missing = events.filter((event) => !dispatchReachable.has(event.event_id)).map((event) => event.event_id);
    addIssue(issues, "error", chapterId, null, "authored node/event dispatch leaves unreachable events", { missing });
  }

  const endingEvents = events.filter((event) => {
    const choices = event.choices ?? [];
    return choices.length === 0 || choices.some((choice) => /^END_CH\d{2}$/u.test(choice.next_event_id ?? ""));
  });

  summaries.push({
    chapterId,
    title: chapter.title,
    events: events.length,
    choices: choiceCount,
    linkedReachableEvents: reachable.size,
    reachableEvents: dispatchReachable.size,
    reachableNodes: reachableNodes.size,
    endingEvents: endingEvents.map((event) => event.event_id),
  });
}

for (const [label, count] of labelCounts.entries()) {
  if (label && count > 2) addIssue(issues, "error", "P1", null, `choice label repeats more than twice globally: ${label}`, { count });
}

for (const [preview, count] of previewCounts.entries()) {
  if (preview && count > 2) addIssue(issues, "error", "P1", null, "choice preview repeats more than twice globally", { count, preview });
}

for (const [line, detail] of narrativeLineCounts.entries()) {
  if (detail.count > NARRATIVE_REPEAT_LIMIT) addIssue(issues, "error", "P1", null, "narrative line repeats over the immersion limit", { count: detail.count, limit: NARRATIVE_REPEAT_LIMIT, line, samples: detail.samples });
}

if (conditionalChoices < 35) {
  addIssue(issues, "error", "P1", null, `conditional choice count is below target: ${conditionalChoices}/35`);
}

const intentCoverage = [...requiredThreatIntents].filter((intent) => (threatIntentCounts.get(intent) ?? 0) > 0);
if (intentCoverage.length < 8) {
  addIssue(issues, "error", "P1", null, `threat/action intent coverage is too narrow: ${intentCoverage.join(", ")}`);
}

const reviewEvents = REQUIRED_REVIEW_EVENTS.map((eventId) => {
  const chapter = chapters.find((candidate) => (candidate.events ?? []).some((event) => event.event_id === eventId));
  const event = chapter?.events?.find((candidate) => candidate.event_id === eventId);
  return {
    eventId,
    chapterId: chapter?.chapter_id ?? null,
    title: event?.title ?? null,
    eventType: event?.event_type ?? null,
    choices: (event?.choices ?? []).map((choice) => ({
      label: choice.label,
      preview: choice.preview,
      intent_tags: choice.intent_tags ?? [],
      conditions: choice.conditions ?? [],
      next_event_id: choice.next_event_id ?? null,
    })),
  };
});

const result = {
  generatedAt: new Date().toISOString(),
  pass: issues.length === 0,
  summary: {
    chapters: chapters.length,
    events: summaries.reduce((sum, chapter) => sum + chapter.events, 0),
    choices: totalChoices,
    conditionalChoices,
    selfLoopChoices,
    intentCoverage,
    globalRepeatedLabelsOverLimit: [...labelCounts.values()].filter((count) => count > 2).length,
    globalRepeatedPreviewsOverLimit: [...previewCounts.entries()].filter(([preview, count]) => preview && count > 2).length,
    globalRepeatedNarrativeLinesOverLimit: [...narrativeLineCounts.values()].filter((detail) => detail.count > NARRATIVE_REPEAT_LIMIT).length,
  },
  chapters: summaries,
  reviewEvents,
  issueCount: issues.length,
  errors: issues.filter((issue) => issue.severity === "error"),
  warnings: issues.filter((issue) => issue.severity === "warn"),
};

const md = [
  "# Part 1 Flow Audit",
  "",
  `- pass: ${result.pass}`,
  `- issueCount: ${result.issueCount}`,
  `- errors: ${result.errors.length}`,
  `- warnings: ${result.warnings.length}`,
  `- choices: ${result.summary.choices}`,
  `- conditionalChoices: ${result.summary.conditionalChoices}`,
  `- selfLoopChoices: ${result.summary.selfLoopChoices}`,
  `- intentCoverage: ${result.summary.intentCoverage.join(", ")}`,
  "",
  "## Chapter Summary",
  "",
  "| chapter | events | choices | dispatch reachable | linked from entry | nodes | endings |",
  "|---|---:|---:|---:|---:|---:|---|",
  ...summaries.map((chapter) => `| ${chapter.chapterId} | ${chapter.events} | ${chapter.choices} | ${chapter.reachableEvents} | ${chapter.linkedReachableEvents} | ${chapter.reachableNodes} | ${chapter.endingEvents.join(", ")} |`),
  "",
  "## Issues",
  "",
  ...(issues.length ? issues.map((issue) => `- [${issue.severity}] ${issue.chapterId} ${issue.eventId ?? "-"}: ${issue.message}`) : ["- none"]),
  "",
].join("\n");

await fs.writeFile(outPath, `${JSON.stringify(result, null, 2)}\n`, "utf8");
await fs.writeFile(mdPath, md, "utf8");

console.log(JSON.stringify({
  pass: result.pass,
  issueCount: result.issueCount,
  errors: result.errors.length,
  warnings: result.warnings.length,
  summary: result.summary,
  output: path.relative(rootDir, outPath),
}, null, 2));

if (!result.pass) {
  process.exitCode = 1;
}
