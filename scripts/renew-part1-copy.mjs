import fs from "node:fs";
import path from "node:path";

const repoRoot = process.cwd();
const chapterRoot = path.join(repoRoot, "private", "content", "data", "chapters");
const reportDir = path.join(repoRoot, "docs", "ops");
const reportMdPath = path.join(reportDir, "PART1_COPY_RENEWAL_REPORT.md");
const reportJsonPath = path.join(reportDir, "PART1_COPY_RENEWAL_REPORT.json");
const chapterFiles = ["ch01.json", "ch02.json", "ch03.json", "ch04.json", "ch05.json"];

const banned = [
  "정보를 확보한다",
  "추가 위험은 낮지만",
  "다음 경로가 열린다",
  "소음이 올라",
  "공격",
  "체력",
];

const chapterProfile = {
  CH01: {
    place: "폐방송동",
    texture: "재 묻은 케이블과 끊긴 주파수",
    danger: "복도 안쪽의 침식자",
    signal: "구조 회선",
    retreat: "송출실 바깥 비상계단",
    gain: "방송 기록",
  },
  CH02: {
    place: "수몰시장",
    texture: "검은 물과 젖은 천막",
    danger: "물길 아래의 발소리",
    signal: "수로 표식",
    retreat: "배수로 옆 낮은 길",
    gain: "시장 장부",
  },
  CH03: {
    place: "유리정원",
    texture: "깨진 유리와 흔들리는 외벽",
    danger: "반사광 뒤의 움직임",
    signal: "층간 전력선",
    retreat: "서비스 계단실",
    gain: "전력 도면",
  },
  CH04: {
    place: "문정 물류벨트",
    texture: "멈춘 컨베이어와 의료 상자",
    danger: "분류 레일 사이의 추격음",
    signal: "배송 배지",
    retreat: "하역장 뒤쪽 통로",
    gain: "물류 명단",
  },
  CH05: {
    place: "판교 미러센터",
    texture: "냉각 경보와 차가운 유리문",
    danger: "서버실 깊은 곳의 감시선",
    signal: "인증 로그",
    retreat: "냉각 라인 아래 통로",
    gain: "공개 증거",
  },
};

const report = {
  generatedAt: new Date().toISOString(),
  scope: "Part 1 CH01~CH05",
  method: "novel-action choice rewrite with UI chips",
  chapters: {},
  choiceRevisions: [],
  remainingBannedHits: [],
};

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function hashText(value) {
  let hash = 0;
  for (const char of String(value)) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash;
}

function pick(items, key) {
  return items[hashText(key) % items.length];
}

function effectList(choice) {
  return Array.isArray(choice.effects) ? choice.effects : [];
}

function numericEffect(choice, op, targetPattern) {
  return effectList(choice)
    .filter((effect) => String(effect.op) === op && targetPattern.test(String(effect.target ?? "")))
    .reduce((sum, effect) => sum + Math.abs(Number(effect.value ?? 1)), 0);
}

function hasEffect(choice, op, targetPattern = /.*/u) {
  return effectList(choice).some((effect) => String(effect.op) === op && targetPattern.test(String(effect.target ?? "")));
}

function classifyChoice(chapterId, event, choice) {
  const haystack = `${event.event_type} ${event.title} ${choice.label} ${choice.preview ?? ""}`.toLowerCase();
  const noiseUp = numericEffect(choice, "add_stat", /^noise$/u) > 0;
  const contaminationUp = numericEffect(choice, "add_stat", /contamination|infection/u) > 0;
  const trustUp = hasEffect(choice, "add_trust") || hasEffect(choice, "add_reputation");
  const trustDown = effectList(choice).some((effect) =>
    ["add_trust", "add_reputation"].includes(String(effect.op)) && Number(effect.value ?? 0) < 0
  );
  const loot = hasEffect(choice, "grant_loot_table") || hasEffect(choice, "grant_item");
  const route = hasEffect(choice, "set_route") || /route|경로|우회|철수|이동|돌아|빠진|나온/u.test(haystack);

  if (/거래|협상|빌린|장부|시장|브로커/u.test(haystack)) return "negotiate";
  if (/구조|지원|배분|난민|생존자|동료|안내|받는다/u.test(haystack) || trustUp) return "rescue";
  if (/우회|철수|나온|빠진|하부|배관|외벽|계단|돌아/u.test(haystack) || (route && !loot)) return "retreat";
  if (/정면|강행|밀고|연다|개방|턴다|복구|제어|안정화/u.test(haystack) || noiseUp) return "force";
  if (/조사|수색|로그|지도|자료|배지|배터리|핵심|챙긴|확보/u.test(haystack) || loot) return "search";
  if (/기다|관찰|듣|상황|주기|중립/u.test(haystack)) return "observe";
  if (trustDown || contaminationUp) return "sacrifice";
  if (["danger", "combat", "boss"].includes(String(event.event_type))) return pick(["retreat", "observe", "barrier", "decoy"], `${chapterId}:${event.event_id}:${choice.choice_id}`);
  return pick(["search", "retreat", "rescue", "observe"], `${chapterId}:${event.event_id}:${choice.choice_id}`);
}

function tagsForMode(mode) {
  const tags = {
    search: ["단서", "수색"],
    force: ["강행", "노출"],
    retreat: ["우회", "거리 확보"],
    observe: ["관찰", "대기"],
    rescue: ["구조", "신뢰"],
    negotiate: ["협상", "거래"],
    sacrifice: ["포기", "침묵"],
    barrier: ["봉쇄", "거리 확보"],
    decoy: ["미끼", "교란"],
  };
  return tags[mode] ?? ["현장 판단"];
}

function gainLabel(mode, profile, choice) {
  if (hasEffect(choice, "grant_item") || hasEffect(choice, "grant_loot_table")) return "물자와 단서";
  if (hasEffect(choice, "add_trust") || hasEffect(choice, "add_reputation")) return "신뢰와 명분";
  if (hasEffect(choice, "set_route")) return "짧아진 동선";
  if (mode === "retreat") return "거리 확보";
  if (mode === "observe") return "위협의 박자";
  if (mode === "sacrifice") return "남은 시간";
  return profile.gain;
}

function costLabel(mode, choice) {
  const noise = numericEffect(choice, "add_stat", /^noise$/u);
  const contamination = numericEffect(choice, "add_stat", /contamination|infection/u);
  const removedItem = hasEffect(choice, "remove_item");
  const trustDown = effectList(choice).some((effect) =>
    ["add_trust", "add_reputation"].includes(String(effect.op)) && Number(effect.value ?? 0) < 0
  );
  if (removedItem) return "탄약과 장비";
  if (contamination > 0) return "젖은 상처와 오염";
  if (noise > 0) return "커진 발소리";
  if (trustDown) return "흔들린 신뢰";
  if (mode === "retreat") return "늘어난 이동 시간";
  if (mode === "observe") return "줄어드는 여유";
  if (mode === "rescue") return "느려진 이동";
  if (mode === "sacrifice") return "버린 이름";
  return "남은 체온";
}

function riskLabel(mode, profile, choice) {
  const contamination = numericEffect(choice, "add_stat", /contamination|infection/u);
  const noise = numericEffect(choice, "add_stat", /^noise$/u);
  if (contamination > 0) return "오염 노출";
  if (noise > 0) return "추격 반응";
  if (mode === "force") return "정면 노출";
  if (mode === "barrier") return "봉쇄 실패";
  if (mode === "decoy") return "미끼 회수 불가";
  if (mode === "retreat") return "길 잃음";
  if (mode === "observe") return "대기 지연";
  return profile.danger;
}

const labelTemplates = {
  search: [
    "{place}의 낮은 서랍까지 뒤진다",
    "{texture} 사이에 손을 넣는다",
    "{signal}이 남은 쪽부터 더듬는다",
    "{gain}을 젖기 전에 챙긴다",
  ],
  force: [
    "멈추지 않고 안쪽으로 밀고 들어간다",
    "막힌 문틈을 어깨로 벌린다",
    "{danger}보다 먼저 통로를 지난다",
    "시간을 버리지 않고 정면으로 건넌다",
  ],
  retreat: [
    "{retreat}로 몸을 빼낸다",
    "발자국을 지우며 옆길로 빠진다",
    "{texture} 아래로 몸을 낮춘다",
    "빛이 닿지 않는 선을 따라 물러난다",
  ],
  observe: [
    "숨을 죽이고 움직임의 박자를 센다",
    "{danger}의 방향을 먼저 듣는다",
    "조명이 흔들릴 때까지 기다린다",
    "무전 잡음 아래에서 한 박자 멈춘다",
  ],
  rescue: [
    "사람을 먼저 끌어낸다",
    "이름을 확인하고 함께 움직인다",
    "손을 잡아 넘어지기 전에 세운다",
    "대피 줄을 끊기지 않게 붙든다",
  ],
  negotiate: [
    "목소리를 낮춰 조건을 꺼낸다",
    "서로 숨긴 물건부터 확인한다",
    "거래선을 살려 둔 채 길을 산다",
    "말을 아끼고 표식만 넘긴다",
  ],
  sacrifice: [
    "신호만 남기고 자리에서 빠진다",
    "기록 일부를 포기하고 몸을 돌린다",
    "짐 하나를 내려놓고 시간을 산다",
    "대답하지 않은 채 문을 닫는다",
  ],
  barrier: [
    "문을 잠그고 숨을 죽인다",
    "선반을 밀어 통로를 막는다",
    "{texture}을 끌어와 방벽을 세운다",
    "좁은 문턱 하나를 마지막 선으로 삼는다",
  ],
  decoy: [
    "가방을 미끼로 던진다",
    "빈 탄창을 먼 쪽으로 굴린다",
    "{signal}을 짧게 틀어 시선을 빼앗는다",
    "빛을 반대편 벽에 튕긴다",
  ],
};

const previewTemplates = {
  search: [
    "무릎 아래까지 들어찬 먼지 속에서 손끝이 쓸 만한 것을 건진다. 대신 머문 자리의 흔적이 남는다.",
    "닫힌 서랍 하나를 더 열어 본다. 얻는 것은 작지만, 그만큼 뒤따라오는 소리도 가까워진다.",
    "젖은 기록을 접어 품에 넣는다. 물방울이 바닥에 떨어지는 동안 뒤쪽 통로가 어두워진다.",
  ],
  force: [
    "망설이는 시간을 버리고 몸부터 밀어 넣는다. 길은 빨리 열리지만, 모두가 네 위치를 알게 된다.",
    "막힌 흐름을 힘으로 찢고 지나간다. 몇 초를 벌지만, 어깨 너머의 그림자도 함께 따라붙는다.",
    "숨을 고를 틈 없이 통과한다. 성공하면 빠르지만 실패하면 돌아설 공간이 사라진다.",
  ],
  retreat: [
    "정면을 포기하고 낮은 길을 잡는다. 살아 남을 여지는 커지지만, 목적지까지의 시간이 길어진다.",
    "발자국을 덮고 몸을 빼낸다. 지금은 멀어질 수 있지만, 챙기지 못한 것이 뒤에 남는다.",
    "빛이 닿지 않는 곳으로 돌아간다. 위협은 늦춰지지만 경로의 확신도 함께 흐려진다.",
  ],
  observe: [
    "움직임의 간격을 세며 기다린다. 확률은 좋아지지만, 현장은 기다리는 사람에게도 값을 매긴다.",
    "귀를 먼저 보낸 뒤 몸을 움직인다. 방향을 읽을 수 있지만, 늦어진 만큼 다른 문이 닫힌다.",
    "잡음이 멎는 순간을 노린다. 정확한 판단이 가능해지지만, 숨을 참는 시간이 길어진다.",
  ],
  rescue: [
    "사람을 먼저 세우면 길은 느려진다. 그래도 다음 장면에서 네 편에 서 줄 목소리가 생긴다.",
    "팔을 붙잡아 대피 줄 안으로 끌어들인다. 이동은 무거워지지만, 기록에 남길 이름이 살아난다.",
    "도움이 필요한 쪽으로 몸을 돌린다. 물자는 줄어도 현장의 눈빛이 달라진다.",
  ],
  negotiate: [
    "무기를 내보이지 않고 말을 먼저 둔다. 길은 살 수 있지만, 빚도 함께 따라온다.",
    "상대가 숨긴 조건을 듣는다. 싸움은 피하지만 이후 선택의 문턱이 높아진다.",
    "표식과 약속을 맞바꾼다. 통로는 열리지만 누구도 공짜로 문을 열어 주지 않는다.",
  ],
  sacrifice: [
    "지금 붙잡을 수 없는 것을 내려놓는다. 남은 시간은 생기지만, 버린 선택은 나중에 이름을 묻는다.",
    "신호만 남긴 채 몸을 돌린다. 위협은 늦춰지지만, 신뢰는 조용히 금이 간다.",
    "짐 하나를 포기해 추격을 떼어낸다. 발은 가벼워지지만 손안의 이유도 줄어든다.",
  ],
  barrier: [
    "문 하나를 사이에 두고 거리를 만든다. 잠금이 버티면 숨을 고르지만, 실패하면 퇴로가 좁아진다.",
    "주변의 물건을 밀어 통로를 막는다. 접촉은 늦출 수 있지만, 큰 소리가 다른 것을 부른다.",
    "방벽 뒤에서 호흡을 낮춘다. 한 박자를 벌지만, 오래 버틸 벽은 아니다.",
  ],
  decoy: [
    "손에 든 것을 던져 시선을 빼앗는다. 몇 초를 살 수 있지만, 던진 물건은 돌아오지 않는다.",
    "반대편에서 소리가 나게 만든다. 위협은 흔들리지만, 네 위치도 완전히 지워지지는 않는다.",
    "빛과 소리를 미끼로 보낸다. 통로가 비는 순간이 생기지만, 실패하면 바로 좁혀 온다.",
  ],
};

function fillTemplate(template, profile) {
  return template
    .replaceAll("{place}", profile.place)
    .replaceAll("{texture}", profile.texture)
    .replaceAll("{danger}", profile.danger)
    .replaceAll("{signal}", profile.signal)
    .replaceAll("{retreat}", profile.retreat)
    .replaceAll("{gain}", profile.gain);
}

function hasBannedText(value) {
  return banned.some((needle) => String(value ?? "").includes(needle));
}

function reviseChoice(chapterId, event, choice) {
  const profile = chapterProfile[chapterId];
  const original = {
    label: choice.label,
    preview: choice.preview,
    intent_tags: choice.intent_tags,
    risk_label: choice.risk_label,
    gain_label: choice.gain_label,
    cost_label: choice.cost_label,
  };
  const mode = classifyChoice(chapterId, event, choice);
  const key = `${chapterId}:${event.event_id}:${choice.choice_id}:${choice.label}`;
  choice.intent_tags = tagsForMode(mode);
  choice.gain_label = gainLabel(mode, profile, choice);
  choice.cost_label = costLabel(mode, choice);
  choice.risk_label = riskLabel(mode, profile, choice);
  choice.label = fillTemplate(pick(labelTemplates[mode] ?? labelTemplates.observe, key), profile);
  choice.preview = fillTemplate(pick(previewTemplates[mode] ?? previewTemplates.observe, `${key}:preview`), profile);

  if (hasBannedText(`${choice.label} ${choice.preview} ${choice.gain_label} ${choice.cost_label} ${choice.risk_label}`)) {
    throw new Error(`Banned copy generated for ${choice.choice_id}: ${choice.label} / ${choice.preview}`);
  }

  report.choiceRevisions.push({
    chapterId,
    eventId: event.event_id,
    eventTitle: event.title,
    choiceId: choice.choice_id,
    mode,
    before: original,
    after: {
      label: choice.label,
      preview: choice.preview,
      intent_tags: choice.intent_tags,
      risk_label: choice.risk_label,
      gain_label: choice.gain_label,
      cost_label: choice.cost_label,
    },
  });
}

function collectBannedHits(chapterId, chapter) {
  const hits = [];
  function walk(value, keyPath) {
    if (typeof value === "string") {
      for (const needle of banned) {
        if (value.includes(needle)) hits.push({ chapterId, path: keyPath.join("."), needle, text: value });
      }
      return;
    }
    if (!value || typeof value !== "object") return;
    if (Array.isArray(value)) {
      value.forEach((entry, index) => walk(entry, [...keyPath, String(index)]));
      return;
    }
    for (const [key, next] of Object.entries(value)) walk(next, [...keyPath, key]);
  }
  walk(chapter, []);
  return hits;
}

fs.mkdirSync(reportDir, { recursive: true });

for (const file of chapterFiles) {
  const filePath = path.join(chapterRoot, file);
  const chapter = readJson(filePath);
  const chapterId = chapter.chapter_id;
  const stats = {
    eventsReviewed: 0,
    choicesReviewed: 0,
    choicesRenewed: 0,
    dangerChoices: 0,
  };

  for (const event of chapter.events ?? []) {
    stats.eventsReviewed += 1;
    for (const choice of event.choices ?? []) {
      stats.choicesReviewed += 1;
      const before = JSON.stringify(choice);
      reviseChoice(chapterId, event, choice);
      if (JSON.stringify(choice) !== before) stats.choicesRenewed += 1;
      if (["danger", "combat", "boss"].includes(String(event.event_type))) stats.dangerChoices += 1;
    }
  }

  const hits = collectBannedHits(chapterId, chapter);
  report.remainingBannedHits.push(...hits);
  report.chapters[chapterId] = stats;
  writeJson(filePath, chapter);
}

const sampleRows = report.choiceRevisions.slice(0, 32);
const md = [
  "# Part 1 Novel Choice Renewal Report",
  "",
  `- generatedAt: ${report.generatedAt}`,
  "- scope: Part 1 CH01~CH05",
  "- method: all choice labels/previews rewritten as in-scene actions; UI chip metadata added",
  "",
  "## Summary",
  "",
  "| chapter | events reviewed | choices reviewed | choices renewed | danger/combat/boss choices |",
  "|---|---:|---:|---:|---:|",
  ...Object.entries(report.chapters).map(([chapterId, stats]) =>
    `| ${chapterId} | ${stats.eventsReviewed} | ${stats.choicesReviewed} | ${stats.choicesRenewed} | ${stats.dangerChoices} |`,
  ),
  "",
  `- remaining banned phrase hits: ${report.remainingBannedHits.length}`,
  "",
  "## Representative Revisions",
  "",
  "| chapter | event | choice | before | after | chips |",
  "|---|---|---|---|---|---|",
  ...sampleRows.map((row) =>
    `| ${row.chapterId} | ${row.eventId} | ${row.choiceId} | ${escapeMd(`${row.before.label}: ${row.before.preview ?? ""}`)} | ${escapeMd(`${row.after.label}: ${row.after.preview}`)} | ${escapeMd(`${row.after.gain_label} / ${row.after.cost_label} / ${row.after.risk_label}`)} |`,
  ),
  "",
  "## Remaining Banned Phrase Hits",
  "",
  ...(report.remainingBannedHits.length
    ? report.remainingBannedHits.slice(0, 80).map((hit) => `- ${hit.chapterId} ${hit.path}: ${hit.needle}`)
    : ["- none"]),
  "",
].join("\n");

function escapeMd(text) {
  return String(text ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ").trim();
}

writeJson(reportJsonPath, report);
fs.writeFileSync(reportMdPath, md, "utf8");

console.log(JSON.stringify({
  chapters: report.chapters,
  choices: report.choiceRevisions.length,
  remainingBannedHits: report.remainingBannedHits.length,
  report: path.relative(repoRoot, reportMdPath),
}, null, 2));

if (report.remainingBannedHits.length > 0) {
  process.exitCode = 1;
}
