import fs from "node:fs/promises";
import path from "node:path";

const rootDir = process.cwd();
const chapterDir = path.join(rootDir, "private", "content", "data", "chapters");
const outDir = path.join(rootDir, "docs", "ops");
const jsonOut = path.join(outDir, "PART1_EXTRACTION_QUALITY_POLISH.json");
const mdOut = path.join(outDir, "PART1_EXTRACTION_QUALITY_POLISH.md");

const CHAPTERS = [
  {
    slug: "ch01",
    id: "CH01",
    zone: "폐방송동",
    loot: "방송동 회수품",
    risk: "복도 소음",
    exit: "샛강 철수선",
    intel: "송출 로그",
    ally: "윤해인의 교신",
  },
  {
    slug: "ch02",
    id: "CH02",
    zone: "검은 수로",
    loot: "수로 물자",
    risk: "오염수와 발소리",
    exit: "배수문 철수선",
    intel: "시장 소문",
    ally: "노아의 거래",
  },
  {
    slug: "ch03",
    id: "CH03",
    zone: "유리정원",
    loot: "상층 장비",
    risk: "유리 반향",
    exit: "저층 엘리베이터",
    intel: "전력 기록",
    ally: "보경의 회로",
  },
  {
    slug: "ch04",
    id: "CH04",
    zone: "물류창고",
    loot: "분류장 보급품",
    risk: "컨베이어 경보",
    exit: "경비실 후문",
    intel: "배송 명단",
    ally: "소명의 통제권",
  },
  {
    slug: "ch05",
    id: "CH05",
    zone: "미러센터",
    loot: "서버실 인증값",
    risk: "냉각실 추적음",
    exit: "옥상 송출선",
    intel: "미러 로그",
    ally: "아라의 분석",
  },
];

const TITLE_SUFFIXES = [
  "남은 신호",
  "닫힌 통로",
  "젖은 표식",
  "되살린 회선",
  "낮아진 소리",
  "열린 철수선",
  "남겨 둔 물자",
  "뒤늦은 응답",
  "봉쇄된 방",
  "꺼진 경보",
  "건진 증거",
  "흔들린 약속",
];

const LABEL_VERBS = {
  search: ["살핀다", "건진다", "챙긴다", "꺼낸다"],
  extract: ["빠진다", "철수한다", "돌아간다", "길을 접는다"],
  intel: ["대조한다", "읽는다", "확인한다", "표식을 맞춘다"],
  combat: ["거리를 만든다", "막아선다", "미끼를 던진다", "틈을 연다"],
  ally: ["교신한다", "설득한다", "나눠 든다", "신호를 맡긴다"],
  stealth: ["낮춘다", "기다린다", "돌아간다", "숨긴다"],
};

const PREVIEW_OPENERS = [
  "지금 움직이면",
  "한 번 더 머물면",
  "소리를 낮추면",
  "길을 짧게 잡으면",
  "손을 뻗으면",
  "교신을 붙잡으면",
  "뒤를 닫아 두면",
  "먼저 확인하면",
  "철수선을 남기면",
  "위험을 감수하면",
  "불빛 밖으로 돌면",
  "기록을 챙기면",
];

const GAIN_BY_INTENT = {
  search: ["쓸 만한 물자를 건진다", "가방 안쪽이 조금 무거워진다", "다음 방을 버틸 재료가 생긴다"],
  extract: ["철수선이 보존된다", "부상 악화를 피한다", "다음 진입 여지가 남는다"],
  intel: ["잠긴 길의 이유를 읽는다", "다음 조우의 약점이 보인다", "헛걸음 하나를 줄인다"],
  combat: ["위협과의 거리가 벌어진다", "추격 박자가 늦춰진다", "정면 충돌을 짧게 끊는다"],
  ally: ["동행자의 선택지가 열린다", "교신 신뢰가 남는다", "누군가의 도움을 빌릴 수 있다"],
  stealth: ["소음이 크게 튀지 않는다", "들키기 전 사각을 잡는다", "불필요한 조우를 피한다"],
};

const COST_BY_INTENT = {
  search: ["시간을 더 쓴다", "가방 여유가 줄어든다", "손전등 배터리를 아낄 수 없다"],
  extract: ["눈앞의 전리품을 포기한다", "확인하지 못한 방을 남긴다", "기록 일부를 뒤에 둔다"],
  intel: ["걸음이 늦어진다", "교신 시간을 쓴다", "주변 경계를 잠시 비운다"],
  combat: ["기력이 빠진다", "상처가 벌어질 수 있다", "소리가 한 번 커진다"],
  ally: ["대답을 기다려야 한다", "혼자 챙길 몫이 줄어든다", "누군가의 사정을 떠안는다"],
  stealth: ["멀리 돌아간다", "시간을 더 잃는다", "손에 닿은 물자를 놓친다"],
};

const RISK_BY_INTENT = {
  search: ["근처 조우가 빨라진다", "오염된 표면을 건드릴 수 있다", "철수 타이밍이 늦어진다"],
  extract: ["보상은 줄어든다", "단서 하나가 사라질 수 있다", "다음 진입 때 같은 문을 다시 봐야 한다"],
  intel: ["추격음이 가까워진다", "잘못 읽으면 우회로를 잃는다", "대기 중 소음이 쌓인다"],
  combat: ["부상 후유증이 남을 수 있다", "탄식 같은 소리가 복도로 번진다", "뒤쪽 길이 잠길 수 있다"],
  ally: ["거절당하면 시간이 사라진다", "신뢰를 잃으면 우회로가 닫힌다", "지원이 늦으면 혼자 버텨야 한다"],
  stealth: ["늦으면 기한이 줄어든다", "돌아간 길이 막힐 수 있다", "놓친 물자가 다시 보이지 않는다"],
};

const BAD_REPLACEMENTS = [
  [/소란와/gu, "소란과"],
  [/틈값와/gu, "틈값과"],
  [/망설임와/gu, "망설임과"],
  [/낮은턱/gu, "낮은 턱"],
  [/공개 범위 공개 범위/gu, "공개 범위"],
  [/철수 철수/gu, "철수"],
  [/소음 소음/gu, "소음"],
  [/오염 오염/gu, "오염"],
  [/([가-힣]{2,12})\s+\1\s+앞의 표식/gu, "$1 앞의 표식"],
  [/의 여파(?:의 여파)+/gu, " 이후"],
  [/의 여파/gu, " 이후"],
  [/시선은 ([^.!?]{2,18})으로 (?:멎는다|늦어진다|접힌다|가려진다|흐려진다|비껴간다|밀린다|흩어진다)\.?\s*/gu, ""],
  [/그 틈에\s*/gu, ""],
  [/틈새 쪽\s*/gu, ""],
  [/손에 걸린다/gu, "손에 남는다"],
  [/어깨에 붙는다/gu, "등 뒤로 따라온다"],
];

function cleanString(value) {
  if (typeof value !== "string") return value;
  let text = value;
  for (const [pattern, replacement] of BAD_REPLACEMENTS) text = text.replace(pattern, replacement);
  text = text
    .replace(/\bundefined\b/gu, "현장")
    .replace(/물자을/gu, "물자를")
    .replace(/소문를/gu, "소문을")
    .replace(/발소리이/gu, "발소리가")
    .replace(/발소리을/gu, "발소리를")
    .replace(/기록를/gu, "기록을")
    .replace(/장비을/gu, "장비를")
    .replace(/명단를/gu, "명단을")
    .replace(/경보은/gu, "경보는")
    .replace(/경보이/gu, "경보가")
    .replace(/틈새을/gu, "틈새를")
    .replace(/의 여\s*/gu, " ")
    .replace(/살핀다 뒤에 남은 짧은 흔적/gu, "살핀 뒤 남은 흔적")
    .replace(/([가-힣]{2,20})의 \1의 숨결/gu, "$1의 숨결")
    .replace(/([가-힣]{2,20})\s+\1\s+앞의 표식/gu, "$1 앞의 표식");
  text = text.replace(/\s{2,}/gu, " ").trim();
  text = text.replace(/이후\s+이후/gu, "이후");
  return text;
}

function cleanObject(value) {
  if (Array.isArray(value)) return value.map(cleanObject);
  if (value && typeof value === "object") {
    for (const key of Object.keys(value)) value[key] = cleanObject(value[key]);
    return value;
  }
  return cleanString(value);
}

function sanitizeId(value) {
  return String(value ?? "choice").toUpperCase().replace(/[^A-Z0-9]+/gu, "_").replace(/^_+|_+$/gu, "").slice(0, 64);
}

function eventAnchor(event) {
  const title = cleanString(event.title ?? "").replace(/\s+이후$/u, "");
  return title || event.event_id;
}

function classifyIntent(event, choice) {
  const text = `${event.event_type ?? ""} ${choice.choice_id ?? ""} ${choice.label ?? ""} ${choice.preview ?? ""} ${(choice.intent_tags ?? []).join(" ")} ${JSON.stringify(choice.effects ?? [])}`.toLowerCase();
  if (/철수|탈출|exit|escape|후퇴|빠져|귀환/u.test(text)) return "extract";
  if (/loot|search|scavenge|grant_item|grant_loot|수색|물자|챙/u.test(text)) return "search";
  if (/trust|reputation|npc|협상|교신|구조|신뢰/u.test(text)) return "ally";
  if (/battle|boss|combat|강행|미끼|봉쇄|위협|전투/u.test(text)) return "combat";
  if (/관찰|단서|기록|로그|scan|intel|read|확인/u.test(text)) return "intel";
  if (/숨기|은신|우회|silent|bypass|noise/u.test(text)) return "stealth";
  return (choice.intent_tags ?? []).includes("우회") ? "stealth" : "intel";
}

function pick(list, index) {
  return list[Math.abs(index) % list.length];
}

function ensureActionLabel(chapter, event, choice, index) {
  const label = cleanString(choice.label ?? "");
  if (label && /(한다|본다|살핀다|듣는다|읽는다|연다|닫는다|묻는다|던진다|둔다|낮춘다|빠진다|기다린다|끊는다|잠근다|막는다|숨긴다|버린다|넘긴다|세운다|확인한다|고른다|올린다|내린다|나눈다|챙긴다|건진다|잡는다|맞춘다|통과한다|넘는다|연결한다|피한다|꺼낸다|철수한다|돌아간다|대조한다)$/u.test(label)) {
    return label;
  }
  const intent = classifyIntent(event, choice);
  return `${chapter.zone} ${pick(LABEL_VERBS[intent] ?? LABEL_VERBS.intel, index)}`;
}

function rewriteChoice(chapter, event, choice, index, report) {
  const before = JSON.stringify(choice);
  const intent = classifyIntent(event, choice);
  const anchor = eventAnchor(event);
  const opener = pick(PREVIEW_OPENERS, index + anchor.length);
  const gain = pick(GAIN_BY_INTENT[intent], index + anchor.length);
  const cost = pick(COST_BY_INTENT[intent], index + String(choice.choice_id).length);
  const risk = pick(RISK_BY_INTENT[intent], index + String(choice.label).length);
  const pressure = {
    search: `${chapter.loot}을 더 볼 수 있지만 ${chapter.risk}이 따라붙는다.`,
    extract: `${chapter.exit}을 보존하지만 눈앞의 물자는 남긴다.`,
    intel: `${chapter.intel}를 맞추는 대신 시간이 흐른다.`,
    combat: `${chapter.risk}을 끊어 내지만 부상 여지가 생긴다.`,
    ally: `${chapter.ally}에 기대지만 대답을 기다려야 한다.`,
    stealth: `${chapter.zone}의 사각을 타지만 돌아가는 시간이 든다.`,
  }[intent];

  choice.label = ensureActionLabel(chapter, event, choice, index);
  choice.preview = `${opener} ${anchor}의 판단이 선명해진다. ${pressure}`;
  choice.gain_label = gain;
  choice.cost_label = cost;
  choice.risk_label = risk;
  choice.intent_tags = Array.from(new Set([...(choice.intent_tags ?? []), {
    search: "수색",
    extract: "철수",
    intel: "관찰",
    combat: "거리 확보",
    ally: "신뢰",
    stealth: "우회",
  }[intent]])).filter(Boolean);

  if (before !== JSON.stringify(choice)) report.rewrittenChoices += 1;
}

function makeOutcomeTitle(chapter, event, index) {
  const base = eventAnchor(event)
    .replace(/의 여파/gu, "")
    .replace(/\s+이후$/u, "")
    .replace(/["']/gu, "")
    .slice(0, 18)
    .trim() || chapter.zone;
  return `${base} 이후: ${pick(TITLE_SUFFIXES, index + String(chapter.chapter_id ?? chapter.id ?? "").length)}`;
}

function makeOutcomeBody(chapter, event, choice, index) {
  const intent = classifyIntent(event, choice);
  const gain = choice.gain_label ?? pick(GAIN_BY_INTENT[intent], index);
  const cost = choice.cost_label ?? pick(COST_BY_INTENT[intent], index);
  const risk = choice.risk_label ?? pick(RISK_BY_INTENT[intent], index);
  return [
    `${choice.label}. ${chapter.zone}의 소리가 잠깐 달라지고, ${gain}.`,
    `${cost}. ${risk}. 그래도 철수선을 마음속에 남긴 채 다음 문을 본다.`,
  ];
}

function splitSameNextChoices(chapter, chapterInfo, report) {
  const existingIds = new Set((chapter.events ?? []).map((event) => event.event_id));
  const additions = [];
  let splitCount = 0;

  for (const event of chapter.events ?? []) {
    if (splitCount >= 14) break;
    const choices = event.choices ?? [];
    if (choices.length < 2 || event.event_type === "outcome") continue;
    const groups = new Map();
    for (const choice of choices) {
      if (!choice.next_event_id || String(choice.next_event_id).startsWith("END_")) continue;
      const group = groups.get(choice.next_event_id) ?? [];
      group.push(choice);
      groups.set(choice.next_event_id, group);
    }
    for (const [originalNext, group] of groups.entries()) {
      if (group.length < 2) continue;
      for (const [index, choice] of group.entries()) {
        if (splitCount >= 14) break;
        const id = `EV_${chapter.chapter_id}_AGENCY_OUTCOME_${sanitizeId(choice.choice_id)}`;
        if (existingIds.has(id)) continue;
        existingIds.add(id);
        const outcomeEvent = {
          event_id: id,
          event_type: "outcome",
          node_id: event.node_id,
          title: makeOutcomeTitle(chapterInfo, event, splitCount + index),
          repeatable: false,
          once_per_run: false,
          priority: Math.max(0, Number(event.priority ?? 0) - 1),
          conditions: [],
          presentation: { ...(event.presentation ?? {}), allow_multi_choice: false },
          text: {
            summary: `${choice.label} 이후 남은 흔적.`,
            body: makeOutcomeBody(chapterInfo, event, choice, splitCount + index),
          },
          npc_ids: event.npc_ids ?? [],
          choices: [
            {
              choice_id: `${choice.choice_id}_continue`,
              label: "철수선을 확인하고 움직인다",
              conditions: [],
              preview: `${chapterInfo.exit}을 다시 확인한 뒤 다음 구역으로 이어 간다.`,
              intent_tags: ["전진", "철수"],
              gain_label: "다음 판단 기준",
              cost_label: "남은 시간",
              risk_label: "뒤따르는 소리",
              effects: [],
              next_event_id: originalNext,
            },
          ],
          on_enter_effects: [],
          on_complete_effects: [],
        };
        choice.next_event_id = id;
        additions.push(outcomeEvent);
        splitCount += 1;
      }
    }
  }

  chapter.events.push(...additions);
  report.addedOutcomeEvents += additions.length;
}

await fs.mkdir(outDir, { recursive: true });

const report = {
  generatedAt: new Date().toISOString(),
  scope: "Part 1 CH01-CH05",
  rewrittenChoices: 0,
  retitledEvents: 0,
  addedOutcomeEvents: 0,
  cleanedFiles: [],
};

for (const chapterInfo of CHAPTERS) {
  const file = path.join(chapterDir, `${chapterInfo.slug}.json`);
  const chapter = JSON.parse(await fs.readFile(file, "utf8"));
  cleanObject(chapter);

  let eventIndex = 0;
  for (const event of chapter.events ?? []) {
    const beforeTitle = event.title;
    if (/의 여파|이후\s+이후/u.test(event.title ?? "") || /_OUTCOME_/u.test(event.event_id)) {
      event.title = makeOutcomeTitle(chapterInfo, event, eventIndex);
    }
    if (beforeTitle !== event.title) report.retitledEvents += 1;

    let choiceIndex = 0;
    for (const choice of event.choices ?? []) {
      rewriteChoice(chapterInfo, event, choice, eventIndex * 10 + choiceIndex, report);
      choiceIndex += 1;
    }
    eventIndex += 1;
  }

  cleanObject(chapter);
  splitSameNextChoices(chapter, chapterInfo, report);
  cleanObject(chapter);
  await fs.writeFile(file, `${JSON.stringify(chapter, null, 2)}\n`, "utf8");
  report.cleanedFiles.push(path.relative(rootDir, file));
}

const md = [
  "# Part 1 Extraction Quality Polish",
  "",
  `- generatedAt: ${report.generatedAt}`,
  `- scope: ${report.scope}`,
  `- rewrittenChoices: ${report.rewrittenChoices}`,
  `- retitledEvents: ${report.retitledEvents}`,
  `- addedOutcomeEvents: ${report.addedOutcomeEvents}`,
  "",
  "## Files",
  "",
  ...report.cleanedFiles.map((file) => `- ${file}`),
  "",
  "## Notes",
  "",
  "- Existing IDs and chapter order were preserved.",
  "- New agency outcome events use deterministic `EV_CH##_AGENCY_OUTCOME_*` IDs.",
  "- Copy was rewritten to expose action, gain, cost, risk, and extraction pressure without raw system wording.",
  "",
].join("\n");

await fs.writeFile(jsonOut, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await fs.writeFile(mdOut, md, "utf8");

console.log(JSON.stringify(report, null, 2));
