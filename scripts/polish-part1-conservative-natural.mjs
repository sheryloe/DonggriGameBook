import fs from "node:fs/promises";
import path from "node:path";

const rootDir = process.cwd();
const chapterDir = path.join(rootDir, "private", "content", "data", "chapters");
const outDir = path.join(rootDir, "docs", "ops");
const chapterSlugs = ["ch01", "ch02", "ch03", "ch04", "ch05"];

const chapterMeta = {
  CH01: {
    actor: "서지훈",
    threat: "편집괴",
    places: ["방송동", "자료실", "보안실", "스튜디오", "송신실", "정비로", "옥상", "회랑"],
    details: ["문틈", "케이블", "바닥", "난간", "패널", "캐비닛", "그림자", "스피커"],
    reactions: [
      "스피커 잡음이 낮아지고 닫힌 문 너머의 발소리가 한 박자 늦어진다.",
      "녹음등이 희미하게 깜박이며 복도의 침식자들이 다른 화면을 바라본다.",
      "젖은 대본지가 신발 밑에서 접히고, 불빛은 문틈 아래로만 흐른다.",
      "끊긴 주파수가 짧게 튀며 편집괴의 시선이 빈 모니터에 묶인다.",
      "천장 배선이 낮게 흔들리고 뒤따르던 기척이 회랑 반대편으로 샌다.",
      "먼지가 내려앉은 콘솔 아래에서 숨 돌릴 만큼의 틈이 생긴다.",
    ],
    risks: ["편집괴 시선", "방송실 반향", "옥상 노출", "퇴로 지연", "잡음 재점화", "문틈 기척"],
  },
  CH02: {
    actor: "서지훈",
    threat: "포낭체",
    places: ["수로", "선착장", "폐선", "냉장창고", "천막", "배수문", "시장골목", "펌프실"],
    details: ["물결", "밧줄", "레버", "갑판", "철문", "수면", "계단", "배관"],
    reactions: [
      "물살이 발목을 치고 지나가며 뒤따르던 울림을 흐린다.",
      "천막 끝에서 물방울이 떨어지고 포낭체의 청음 박자가 어긋난다.",
      "기름 냄새가 숨을 막지만 선착장 쪽 시선은 다른 파문을 따라간다.",
      "배수문 쇳소리가 길게 울려 위험과 거리 사이에 얇은 틈을 만든다.",
      "수면 위 불빛이 잘게 부서져 추격자의 귀를 잠깐 헷갈리게 한다.",
      "젖은 밧줄이 난간을 긁고, 가까운 물소리가 발걸음을 덮는다.",
    ],
    risks: ["수면 파문", "포낭체 청음", "막힌 물길", "창고 울림", "선착장 추격", "물비린내 흔적"],
  },
  CH03: {
    actor: "서지훈",
    threat: "유리정원",
    places: ["유리정원", "하늘다리", "분양관", "쇼윈도", "상층통로", "하층계단", "전력반", "난간"],
    details: ["반사면", "유리턱", "그림자", "전선", "계단", "난간", "전원함", "틈새"],
    reactions: [
      "반사광이 벽을 갈라 놓고 유리정원의 시선이 옆면으로 밀린다.",
      "발밑 유리가 낮게 울리지만 난간 아래의 빈틈은 아직 살아 있다.",
      "정전된 쇼윈도가 검은 거울처럼 서서 추격 방향을 잠깐 속인다.",
      "상층의 숨죽인 목소리가 끊기며 하층 통로가 짧게 열린다.",
      "유리 파편이 구두 밑에서 눌리고, 빛의 각도가 어긋난다.",
      "난간 너머 빈 층이 흔들리며 뒤쫓던 그림자를 아래로 끌어낸다.",
    ],
    risks: ["반사 노출", "유리 파편", "난간 흔들림", "상층 불신", "거울상 혼선", "하층 공명"],
  },
  CH04: {
    actor: "서지훈",
    threat: "피커",
    places: ["물류동", "컨베이어", "팔레트", "냉장창고", "분류라인", "하역장", "레일", "상자벽"],
    details: ["송장", "레일", "걸쇠", "상자", "그늘", "바퀴", "스토퍼", "문턱"],
    reactions: [
      "컨베이어가 낮게 떨고 피커의 집게가 빈 상자 더미를 먼저 훑는다.",
      "팔레트가 삐걱이며 밀려나고 좁은 통로에 잠깐 사각이 생긴다.",
      "분류표가 바닥에 흩어져 보안 로그의 시선을 늦춘다.",
      "하역장 먼지가 일어나며 레일 위 추격음이 한 박자 뒤로 밀린다.",
      "냉장창고 문틈에서 흰 김이 새고, 집게의 그림자가 반대편으로 뻗는다.",
      "상자벽이 흔들리며 짧은 통로 하나를 가려 준다.",
    ],
    risks: ["피커 집게", "보안 로그", "레일 재가동", "하역장 시선", "분류기 반응", "냉기 노출"],
  },
  CH05: {
    actor: "서지훈",
    threat: "미러 회선",
    places: ["미러센터", "서버랙", "냉각팬", "인증단말", "검색대", "보행로", "미러코어", "격리문"],
    details: ["감시선", "회선", "팬소리", "단말", "불빛", "사각", "케이블", "문턱"],
    reactions: [
      "냉각 팬이 길게 떨며 감시선 하나가 서버랙 뒤로 미끄러진다.",
      "인증값 잔향이 끊어지고 미러 회선의 복사 화면이 늦게 따라온다.",
      "로비 검색등이 바닥을 훑지만 사각지대는 아직 닫히지 않았다.",
      "서버랙 불빛이 순서대로 꺼지며 출구 좌표가 짧게 드러난다.",
      "감시선이 어깨 위를 지나가고, 격리문 아래로 좁은 빛이 남는다.",
      "팬소리가 높아지는 틈에 복사 화면의 박자가 반 박자 늦어진다.",
    ],
    risks: ["회선 감청", "식별 노출", "코어 경보", "격리선 폐쇄", "추적값 누적", "사각 붕괴"],
  },
};

const intentHints = ["숨기", "관찰", "우회", "미끼", "봉쇄", "협상", "구조", "포기", "강행"];
const facetWords = ["문틈", "바닥", "난간", "뒤편", "그늘", "패널", "철문", "전선", "좁은틈", "계단", "불빛", "하단", "왼쪽", "오른쪽", "안쪽", "바깥", "낮은턱", "벽면", "틈새", "손목"];
const previewTokens = ["문틈", "바닥", "난간", "그늘", "패널", "철문", "전선", "계단", "불빛", "하단", "벽면", "틈새", "손목", "사각", "문턱", "틈빛"];
const chipModifiers = ["왼편", "오른편", "낮은", "먼쪽", "안쪽", "바깥", "젖은", "마른", "끊긴", "닫힌", "열린", "어두운", "흐린", "높은", "낡은", "좁은", "깊은", "짧은", "긴", "빈"];
const gainWords = ["단서", "열쇠", "지도", "우회로", "신뢰", "보급", "증언", "좌표", "틈새", "동행", "문서", "응답", "사각", "손잡이", "숨통", "실마리"];
const costWords = ["지연", "소리", "냉기", "상처", "빚", "소진", "침묵", "체류", "긴장", "흔적", "무게", "소란", "갈등", "피로", "망설임", "틈값"];
const riskWords = ["시선", "반향", "추격", "경보", "균열", "잠복", "감청", "폐쇄", "혼선", "노출", "파문", "울림", "불신", "사각", "압박", "기척"];

const labelMakers = {
  구조: [
    (p, f) => `${p} ${f}의 사람을 일으킨다`,
    (p, f) => `${p} ${f} 아래 손을 잡는다`,
    (p, f) => `${p} ${f} 뒤로 동행을 끌어들인다`,
    (p, f) => `${p} ${f} 밖 어깨를 세운다`,
  ],
  관찰: [
    (p, f) => `${p} ${f}을 살핀다`,
    (p, f) => `${p} ${f} 너머를 듣는다`,
    (p, f) => `${p} ${f}의 박자를 잰다`,
    (p, f) => `${p} ${f} 불빛을 읽는다`,
  ],
  우회: [
    (p, f) => `${p} ${f} 낮은 길을 지난다`,
    (p, f) => `${p} ${f} 뒤틈으로 빠진다`,
    (p, f) => `${p} ${f} 아래 몸을 낮춘다`,
    (p, f) => `${p} ${f} 가장자리를 통과한다`,
  ],
  숨기: [
    (p, f) => `${p} ${f}에 몸을 붙인다`,
    (p, f) => `${p} ${f} 뒤 가방을 숨긴다`,
    (p, f) => `${p} ${f} 아래 숨을 낮춘다`,
    (p, f) => `${p} ${f} 불빛을 지운다`,
  ],
  미끼: [
    (p, f) => `${p} ${f} 너머 빈 병을 던진다`,
    (p, f) => `${p} ${f} 아래 금속음을 흘린다`,
    (p, f) => `${p} ${f} 반대편에 끈을 둔다`,
    (p, f) => `${p} ${f} 끝에서 이름을 부른다`,
  ],
  봉쇄: [
    (p, f) => `${p} ${f} 앞 걸쇠를 잠근다`,
    (p, f) => `${p} ${f} 아래 상자를 둔다`,
    (p, f) => `${p} ${f} 옆 통로를 막는다`,
    (p, f) => `${p} ${f} 뒤 지지대를 세운다`,
  ],
  협상: [
    (p, f) => `${p} ${f}에서 약속을 묻는다`,
    (p, f) => `${p} ${f} 앞에 표식을 내민다`,
    (p, f) => `${p} ${f} 뒤에서 답을 기다린다`,
    (p, f) => `${p} ${f} 곁에서 몫을 나눈다`,
  ],
  포기: [
    (p, f) => `${p} ${f} 안쪽을 버린다`,
    (p, f) => `${p} ${f} 앞 미련을 끊는다`,
    (p, f) => `${p} ${f} 아래 기록을 덮고 지난다`,
    (p, f) => `${p} ${f} 너머 소리를 피한다`,
  ],
  강행: [
    (p, f) => `${p} ${f} 사이를 통과한다`,
    (p, f) => `${p} ${f} 끝 선을 넘는다`,
    (p, f) => `${p} ${f} 흔들림을 밀어붙인다`,
    (p, f) => `${p} ${f} 경보를 밀어붙인다`,
  ],
};

const previewFrames = [
  ({ actor, label, reaction, toll, token }) => `${actor}은 ${label}. ${reaction} ${token} 쪽에 ${toll}${ga(toll)} 남는다.`,
  ({ label, reaction, pressure, token }) => `${label}. ${reaction} ${token} 쪽 ${pressure}${ga(pressure)} 어깨에 붙는다.`,
  ({ actor, label, reaction, trace, token }) => `${actor}이 ${label}. ${reaction} ${token} 쪽 ${trace}${ga(trace)} 손에 걸린다.`,
  ({ label, reaction, toll, token }) => `${label}. ${reaction} 그래도 ${token} 쪽 ${toll}${eul(toll)} 치른다.`,
  ({ actor, label, reaction, pressure, token }) => `${actor}은 숨을 고른 뒤 ${label}. ${reaction} ${token} 쪽 ${pressure}${ga(pressure)} 남는다.`,
  ({ label, reaction, trace, token }) => `${label}. ${reaction} 그 틈에 ${token} 쪽 ${trace}${ga(trace)} 열린다.`,
];

function clean(value) {
  return String(value ?? "").replace(/\s+/gu, " ").trim();
}

function compact(value, max = 5) {
  const forbiddenLead = /^(검은|젖은|낮은|묵은|흐린|얇은|식은|짧은|붉은|깊은|먼|느린|고른|낡은|빈|작은|찬|마른|긴|거친)/u;
  const normalized = clean(value)
    .replace(/의 결과$/u, "")
    .replace(forbiddenLead, "")
    .replace(/[^가-힣A-Za-z0-9]/gu, "");
  return [...normalized].slice(0, max).join("") || "장면";
}

function placeName(value, max = 10) {
  const forbiddenLead = /^(검은|젖은|낮은|묵은|흐린|얇은|식은|짧은|붉은|깊은|먼|느린|고른|낡은|빈|작은|찬|마른|긴|거친)\s*/u;
  const normalized = clean(value)
    .replace(/의 결과$/u, "")
    .replace(/의 여파$/u, "")
    .replace(forbiddenLead, "")
    .replace(/[^\p{Script=Hangul}A-Za-z0-9 ]/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
  return [...normalized].slice(0, max).join("").trim() || "장면";
}

function hasFinalConsonant(value) {
  const chars = [...String(value).trim()];
  const code = chars.at(-1)?.codePointAt(0) ?? 0;
  return code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 !== 0;
}

function ga(value) {
  return hasFinalConsonant(value) ? "이" : "가";
}

function eul(value) {
  return hasFinalConsonant(value) ? "을" : "를";
}

function pick(list, seed) {
  return list[Math.abs(seed) % list.length];
}

function hashText(value) {
  let hash = 0;
  for (const char of String(value)) hash = (hash * 31 + char.codePointAt(0)) | 0;
  return Math.abs(hash);
}

function intentOf(choice) {
  const tags = Array.isArray(choice.intent_tags) ? choice.intent_tags : [];
  if (tags.includes("전진")) return "관찰";
  return intentHints.find((tag) => tags.includes(tag)) ?? "관찰";
}

function normalizeIntent(intent) {
  if (intent === "거리 확보") return "우회";
  if (intent === "교란") return "미끼";
  if (intent === "버티기") return "봉쇄";
  if (intent === "절단") return "포기";
  if (intent === "노출" || intent === "판단" || intent === "단서" || intent === "수색") return intent === "단서" || intent === "수색" ? "관찰" : intent === "노출" ? "강행" : "관찰";
  return labelMakers[intent] ? intent : "관찰";
}

function naturalLabel(event, choice, chapter, choiceIndex, serial, usedLabels) {
  const seed = hashText(`${event.event_id}:${choice.choice_id}:${serial}`);
  const intent = normalizeIntent(intentOf(choice));
  const makers = labelMakers[intent];
  const titlePlace = placeName(event.title, 10);
  const basePlace = [...titlePlace].length <= 2 ? pick(chapter.places, seed) : titlePlace;
  for (let attempt = 0; attempt < 120; attempt += 1) {
    const maker = makers[(choiceIndex + attempt) % makers.length];
    const place = attempt < 30 ? basePlace : pick(chapter.places, seed + attempt);
    const facet = pick(facetWords, seed + choiceIndex * 7 + attempt);
    let label = maker(place, facet).replace(/\s+/gu, " ").trim();
    if ([...label].length > 30) {
      label = maker(placeName(place, 5), facet).replace(/\s+/gu, " ").trim();
    }
    if (!usedLabels.has(label) && [...label].length <= 30) {
      usedLabels.add(label);
      return label;
    }
  }
  const fallback = `${placeName(event.title, 5)} ${pick(facetWords, seed)} 흔적을 확인한다`;
  usedLabels.add(fallback);
  return fallback;
}

function effectMood(choice) {
  const effects = choice.effects ?? [];
  if (effects.some((effect) => effect.op === "grant_item" || effect.op === "grant_loot_table")) return "보급";
  if (effects.some((effect) => effect.op === "add_trust" || effect.op === "add_reputation")) return "신뢰";
  if (effects.some((effect) => effect.op === "set_flag")) return "단서";
  if (effects.some((effect) => effect.op === "add_stat" && /noise/u.test(String(effect.target)))) return "소리";
  if (effects.some((effect) => effect.op === "add_stat" && /contamination|infection/u.test(String(effect.target)))) return "오염";
  if (effects.some((effect) => effect.op === "add_stat" && /injury/u.test(String(effect.target)))) return "상처";
  return "길";
}

function chipPrefix(event, choiceIndex, serial) {
  const prefix = placeName(event.title, 5);
  const modifier = pick(chipModifiers, serial + choiceIndex * 3);
  return `${prefix} ${modifier}`;
}

function naturalReaction(event, chapter, label, serial) {
  const surface = pick(chapter.details, serial);
  const sound = pick(["낮게 울고", "짧게 흔들리고", "가늘게 갈라지고", "뒤늦게 떨리고", "작게 밀리고", "희미하게 꺼지고"], serial + 3);
  const direction = pick(["왼쪽으로", "오른쪽으로", "아래층으로", "뒤편으로", "문밖으로", "천장 쪽으로", "수면 위로", "난간 밑으로"], serial + 7);
  const verb = pick(["밀린다", "늦어진다", "흩어진다", "가려진다", "멎는다", "비껴간다", "흐려진다", "접힌다"], serial + 11);
  const titleBit = placeName(event.title, 5);
  return `${surface}${ga(surface)} ${sound}, ${chapter.threat}의 ${titleBit} 시선은 ${direction} ${verb}.`;
}

function applyChoiceCopy(event, choice, chapter, choiceIndex, serial, usedLabels) {
  const label = naturalLabel(event, choice, chapter, choiceIndex, serial, usedLabels);
  const prefix = chipPrefix(event, choiceIndex, serial);
  const mood = effectMood(choice);
  const gain = `${prefix} ${mood === "길" ? pick(gainWords, serial) : mood}`;
  const cost = `${prefix} ${pick(costWords, serial + 5)}`;
  const risk = `${prefix} ${pick(riskWords, serial + 11)}`;
  const reaction = naturalReaction(event, chapter, label, serial + choiceIndex);
  const frame = pick(previewFrames, serial + choiceIndex * 2);
  const preview = frame({
    actor: chapter.actor,
    label,
    reaction,
    token: pick(previewTokens, serial + 13),
    toll: pick(["시간", "숨", "거리", "침묵", "손끝", "뒷걸음", "한박자", "약속"], serial),
    pressure: pick(["기척", "반향", "시선", "파문", "경보", "불신", "냉기", "감청"], serial + 4),
    trace: pick(["문틈", "좌표", "눈짓", "열쇠", "길", "사각", "증언", "손잡이"], serial + 8),
  });
  choice.label = label;
  choice.preview = [...preview].length > 115 ? `${label}. ${reaction} ${risk}은 아직 남아 있다.` : preview;
  choice.gain_label = gain;
  choice.cost_label = cost;
  choice.risk_label = risk;
}

function polishOutcomeEvent(event, chapter, serial) {
  const choice = event.choices?.[0];
  const label = choice?.label ?? event.title;
  const reaction = naturalReaction(event, chapter, label, serial);
  const risk = choice?.risk_label ?? pick(chapter.risks, serial);
  const gain = choice?.gain_label ?? "짧은 단서";
  const cost = choice?.cost_label ?? "남은 지연";
  const titleCore = event.title.replace(/의 결과$/u, "");
  event.title = `${titleCore}의 여파`;
  event.text = {
    summary: `${label} 뒤에 남은 짧은 흔적.`,
    body: [
      `${label}. ${reaction}`,
      `남는 것은 ${gain}이고, ${cost}와 ${risk}은 다음 문턱까지 따라온다.`,
    ],
    carry_line: `${gain} / ${cost} / ${risk}`,
  };
}

await fs.mkdir(outDir, { recursive: true });

const report = {
  generatedAt: new Date().toISOString(),
  chapters: {},
  choicesPolished: 0,
  outcomeEventsPolished: 0,
};

const usedLabels = new Set();
let serial = 0;

for (const slug of chapterSlugs) {
  const file = path.join(chapterDir, `${slug}.json`);
  const chapterData = JSON.parse(await fs.readFile(file, "utf8"));
  const chapter = chapterMeta[chapterData.chapter_id];
  const chapterReport = { choices: 0, outcomeEvents: 0 };
  for (const event of chapterData.events ?? []) {
    for (const [choiceIndex, choice] of (event.choices ?? []).entries()) {
      applyChoiceCopy(event, choice, chapter, choiceIndex, serial, usedLabels);
      serial += 1;
      chapterReport.choices += 1;
      report.choicesPolished += 1;
    }
    if (String(event.event_id).includes("_OUTCOME_")) {
      polishOutcomeEvent(event, chapter, serial);
      chapterReport.outcomeEvents += 1;
      report.outcomeEventsPolished += 1;
    }
  }
  report.chapters[chapterData.chapter_id] = chapterReport;
  await fs.writeFile(file, `${JSON.stringify(chapterData, null, 2)}\n`, "utf8");
}

await fs.writeFile(
  path.join(outDir, "PART1_CONSERVATIVE_NATURAL_POLISH.json"),
  `${JSON.stringify(report, null, 2)}\n`,
  "utf8",
);
await fs.writeFile(
  path.join(outDir, "PART1_CONSERVATIVE_NATURAL_POLISH.md"),
  [
    "# Part 1 Conservative Natural Polish",
    "",
    `- Generated: ${report.generatedAt}`,
    `- Choices polished: ${report.choicesPolished}`,
    `- Outcome events polished: ${report.outcomeEventsPolished}`,
    "",
    "## Chapter Summary",
    "",
    ...Object.entries(report.chapters).map(
      ([chapterId, item]) => `- ${chapterId}: choices ${item.choices}, outcome events ${item.outcomeEvents}`,
    ),
    "",
  ].join("\n"),
  "utf8",
);

console.log(JSON.stringify(report, null, 2));
