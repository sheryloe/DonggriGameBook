import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const chapterDir = path.join(root, "private", "content", "data", "chapters");
const outDir = path.join(root, "docs", "ops");

const chapters = [
  { slug: "ch01", id: "CH01", zone: "여의도 폐방송동" },
  { slug: "ch02", id: "CH02", zone: "샛강 수몰시장" },
  { slug: "ch03", id: "CH03", zone: "잠실 유리정원" },
  { slug: "ch04", id: "CH04", zone: "문정 물류창고" },
  { slug: "ch05", id: "CH05", zone: "판교 미러센터" },
];

const focusWords = [
  "문턱",
  "무전",
  "가방",
  "배관",
  "계단",
  "단말",
  "지도",
  "밧줄",
  "전원함",
  "난간",
  "상자",
  "유리벽",
  "셔터",
  "수문",
  "케이블",
  "응급팩",
  "열쇠",
  "기록철",
  "통로",
  "표식",
  "손잡이",
  "차단기",
  "로프",
  "우회로",
];

const verbs = {
  search: ["확인하고 챙긴다", "조용히 수색한다", "먼저 회수한다", "흔적을 대조한다", "쓸 만한 것을 가른다"],
  extract: ["철수선을 확보한다", "빠져나갈 길을 연다", "퇴로를 먼저 묶는다", "귀환 지점을 표시한다", "즉시 철수를 준비한다"],
  combat: ["거리를 벌린다", "매복을 밀어낸다", "소음을 감수하고 돌파한다", "위협을 차단한다", "방어선을 세운다"],
  intel: ["기록을 대조한다", "신호를 읽는다", "단서를 묶는다", "정찰 결과를 남긴다", "로그를 복구한다"],
  ally: ["교신을 잇는다", "동행을 설득한다", "구조 신호를 보낸다", "말을 낮춰 확인한다", "대답을 기다린다"],
  stealth: ["소리를 죽인다", "그늘로 우회한다", "기다렸다 움직인다", "발자국을 지운다", "시선을 피한다"],
};

const opening = [
  "지금 움직이면",
  "먼저 손대면",
  "소리를 낮추면",
  "길을 좁게 잡으면",
  "한 박자 늦추면",
  "위험을 감수하면",
  "철수 시간을 남기면",
  "단서를 먼저 묶으면",
  "가방 여유를 계산하면",
  "동행을 기다리면",
];

const gains = {
  search: ["보관함에 남길 물자를 얻는다", "다음 레이드용 회복 수단을 챙긴다", "숨겨진 보급품 위치가 열린다", "가방 안쪽이 조금 무거워진다"],
  extract: ["즉시 철수 가능성이 오른다", "다음 진입 때 퇴로가 짧아진다", "부상과 감염 압박을 낮출 여지가 생긴다", "회수품 손실 없이 빠질 수 있다"],
  combat: ["추격 간격을 벌린다", "위협 하나를 현장에서 끊는다", "막힌 통로가 다시 열린다", "전투 후 짧은 숨을 확보한다"],
  intel: ["잠긴 경로의 조건을 읽는다", "다음 선택의 위험을 미리 본다", "목표 판단에 필요한 증거가 남는다", "동선의 허점을 표시한다"],
  ally: ["동행 선택지가 넓어진다", "교신 신뢰가 오른다", "구조 압박을 나눌 수 있다", "다음 방에서 도움을 받을 여지가 생긴다"],
  stealth: ["소음 상승을 억제한다", "매복과 정면충돌을 피한다", "짧은 시간 동안 시야에서 사라진다", "감염원 접촉을 줄인다"],
};

const costs = {
  search: ["시간을 더 쓴다", "가방 여유가 줄어든다", "손전등 배터리를 소모한다", "철수 판단이 늦어진다"],
  extract: ["보상 일부를 포기한다", "확인하지 못한 방을 남긴다", "동행 합류 시간이 줄어든다", "기록 회수가 짧아진다"],
  combat: ["부상 위험이 오른다", "소음이 커진다", "장비 내구를 깎는다", "감염 접촉이 가까워진다"],
  intel: ["제자리에서 시간을 잃는다", "주변 경계를 잠시 비운다", "무전 노출이 늘어난다", "철수선 확인이 늦어진다"],
  ally: ["응답을 기다려야 한다", "혼자 챙길 물자가 줄어든다", "약속을 지켜야 할 부담이 생긴다", "경로 선택이 좁아진다"],
  stealth: ["이동 시간이 길어진다", "가까운 보급품을 지나친다", "뒤쪽 통로를 다시 확인해야 한다", "동행 속도가 늦어진다"],
};

const risks = {
  search: ["소란이 매복을 부를 수 있다", "수색 중 감염원이 붙을 수 있다", "철수 타이밍이 흔들릴 수 있다", "빈손이면 시간만 잃는다"],
  extract: ["남은 단서를 놓칠 수 있다", "보급 기대값이 낮아진다", "다음 레이드에서 같은 문을 다시 봐야 한다", "동행 신뢰가 흔들릴 수 있다"],
  combat: ["부상이 누적될 수 있다", "감염 수치가 튈 수 있다", "소음이 다음 조우를 당긴다", "장비를 잃을 수 있다"],
  intel: ["잘못 읽으면 잠금이 풀리지 않는다", "추적 신호가 가까워진다", "기다리는 동안 길이 막힐 수 있다", "증거만 챙기고 사람을 놓칠 수 있다"],
  ally: ["거절당하면 시간이 사라진다", "구조 신호가 적에게도 들린다", "약속한 퇴로가 막힐 수 있다", "신뢰를 잃으면 다음 선택이 닫힌다"],
  stealth: ["늦으면 기한이 줄어든다", "우회로가 막힐 수 있다", "놓친 물자는 되돌아오기 어렵다", "동행이 뒤처질 수 있다"],
};

const outcomeSuffixes = ["남은 소리", "회수 흔적", "퇴로 점검", "잠긴 문턱", "젖은 기록", "소등된 통로", "짧은 숨", "다음 표식"];
const routeCodes = [
  "가람",
  "나루",
  "다온",
  "라온",
  "마루",
  "바림",
  "사이",
  "아라",
  "자온",
  "차오",
  "하람",
  "누리",
  "모루",
  "비움",
  "새봄",
  "여울",
  "오름",
  "이든",
  "지음",
  "푸른",
  "해온",
  "고요",
  "단비",
  "루미",
  "미르",
  "보늬",
  "서리",
  "온새",
  "윤슬",
  "초롱",
  "토리",
  "파란",
];
const tokenWords = {
  careful: "신중",
  force: "돌파",
  open: "개방",
  skip: "보류",
  continue: "계속",
  finish: "마감",
  fight: "교전",
  hide: "은폐",
  rush: "질주",
  clear: "정리",
  repair: "수리",
  signal: "신호",
  archive: "기록",
  rescue: "구조",
  extract: "철수",
  cache: "은닉",
  search: "수색",
  bypass: "우회",
  route: "경로",
  lock: "잠금",
  scan: "정찰",
  manual: "문서",
  power: "전력",
  water: "수로",
  market: "시장",
  gate: "관문",
  bridge: "다리",
  server: "서버",
  relay: "중계",
};

function pick(list, seed) {
  return list[Math.abs(seed) % list.length];
}

function trimText(value, max) {
  const chars = [...String(value)];
  return chars.length > max ? `${chars.slice(0, max - 1).join("")}…` : String(value);
}

function cleanText(value) {
  return String(value ?? "")
    .replace(/의 여파(?:의 여파)+/gu, "의 후속 흔적")
    .replace(/의 여파의 /gu, "의 후속 ")
    .replace(/소란와/gu, "소란과")
    .replace(/틈값와/gu, "틈값과")
    .replace(/망설임와/gu, "망설임과")
    .replace(/긴장와/gu, "긴장과")
    .replace(/흔적와/gu, "흔적과")
    .replace(/침묵와/gu, "침묵과")
    .replace(/지연와/gu, "지연과")
    .replace(/갈등와/gu, "갈등과")
    .replace(/경보은/gu, "경보는")
    .replace(/폐쇄은/gu, "폐쇄는")
    .replace(/틈새을/gu, "틈새를")
    .replace(/좁은틈/gu, "좁은 틈")
    .replace(/낮은턱/gu, "낮은 턱")
    .replace(/A A 앞의 표식/gu, "앞쪽 표식")
    .replace(/\s{2,}/gu, " ")
    .trim();
}

function cleanObject(value) {
  if (Array.isArray(value)) return value.map(cleanObject);
  if (value && typeof value === "object") {
    for (const key of Object.keys(value)) value[key] = cleanObject(value[key]);
    return value;
  }
  return typeof value === "string" ? cleanText(value) : value;
}

function classify(event, choice) {
  const text = `${event.event_type ?? ""} ${event.event_id ?? ""} ${choice.choice_id ?? ""} ${JSON.stringify(choice.effects ?? [])}`.toLowerCase();
  if (/extract|escape|exit|finish|evac|철수|탈출|퇴로|빠져|귀환/u.test(text)) return "extract";
  if (/battle|boss|combat|ambush|attack|defense|block|risk|threat|전투|매복|위협|돌파|차단|방어/u.test(text)) return "combat";
  if (/loot|search|scavenge|grant_loot|grant_item|cache|supply|salvage|locker|수색|물자|회수|보급|챙/u.test(text)) return "search";
  if (/trust|reputation|npc|ally|rescue|교신|구조|동행|설득|신뢰/u.test(text)) return "ally";
  if (/silent|bypass|stealth|hide|우회|잠복|소리|그늘|기다/u.test(text)) return "stealth";
  return "intel";
}

function titleBase(event, fallback) {
  return cleanText(event.title ?? "")
    .replace(/의 후속 흔적$/u, "")
    .replace(/["']/gu, "")
    .slice(0, 20)
    .trim() || fallback;
}

function choiceToken(choiceId, seed) {
  const parts = String(choiceId ?? "")
    .split(/[^A-Za-z0-9]+/u)
    .map((part) => part.toLowerCase())
    .filter(Boolean)
    .reverse();
  for (const part of parts) {
    if (tokenWords[part]) return tokenWords[part];
  }
  return pick(["좌측", "우측", "안쪽", "바깥", "상단", "하단", "후방", "전방"], seed);
}

fs.mkdirSync(outDir, { recursive: true });

let rewrittenChoices = 0;
let cleanedOutcomeTitles = 0;

for (const info of chapters) {
  const file = path.join(chapterDir, `${info.slug}.json`);
  const chapter = cleanObject(JSON.parse(fs.readFileSync(file, "utf8")));

  let eventIndex = 0;
  for (const event of chapter.events ?? []) {
    const base = titleBase(event, info.zone);
    if (/_OUTCOME_/u.test(event.event_id) || /의 여파/u.test(event.title ?? "")) {
      const nextTitle = `${base}: ${pick(outcomeSuffixes, eventIndex)}`;
      if (event.title !== nextTitle) {
        event.title = nextTitle;
        cleanedOutcomeTitles += 1;
      }
      event.text = event.text ?? {};
      if (!Array.isArray(event.text.body) || event.text.body.length < 2) {
        event.text.body = [
          `${base}의 선택이 현장에 짧은 흔적을 남긴다.`,
          "가방과 퇴로를 다시 확인한 뒤 다음 문턱으로 움직인다.",
        ];
      }
    }

    let choiceIndex = 0;
    for (const choice of event.choices ?? []) {
      const intent = classify(event, choice);
      const seed = eventIndex * 7 + choiceIndex * 13 + String(choice.choice_id ?? "").length;
      const focus = pick(focusWords, seed);
      const verb = pick(verbs[intent], seed + base.length);
      const gain = pick(gains[intent], seed + 5);
      const cost = pick(costs[intent], seed + 7);
      const risk = pick(risks[intent], seed + 11);
      const token = choiceToken(choice.choice_id, seed);
      const code = pick(routeCodes, seed + base.length);
      const shortBase = [...base].slice(0, 10).join("");
      let safeToken = intent === "extract" && token === "철수" ? "퇴로" : token;
      if (shortBase.includes(safeToken) || focus.includes(safeToken) || safeToken.includes(focus)) {
        safeToken = pick(["좌측", "우측", "안쪽", "바깥", "상단", "하단", "후방", "전방"], seed + 9);
      }
      const safeFocus = shortBase.includes(focus) || safeToken.includes(focus) || focus.includes(safeToken)
        ? pick(["문턱", "무전", "가방", "배관", "계단", "단말", "지도", "밧줄"], seed + 17)
        : focus;
      const label = `${shortBase} ${safeToken} ${safeFocus} ${verb}`;

      choice.label = trimText(label, 30);
      choice.preview = `${pick(opening, seed + 3)} ${base}의 ${safeToken} ${safeFocus}에서 ${gain}. 대신 ${cost}, ${risk}.`;
      choice.gain_label = `${code} ${safeFocus} 확보`;
      choice.cost_label = `${code} ${safeToken} 소모`;
      choice.risk_label = `${code} ${safeFocus} 위험`;
      choice.intent_tags = Array.from(new Set([...(choice.intent_tags ?? []), { search: "수색", extract: "철수", combat: "위험", intel: "정찰", ally: "교신", stealth: "우회" }[intent]]));
      rewrittenChoices += 1;
      choiceIndex += 1;
    }
    eventIndex += 1;
  }

  fs.writeFileSync(file, `${JSON.stringify(cleanObject(chapter), null, 2)}\n`, "utf8");
}

const report = {
  generated_at: new Date().toISOString(),
  scope: "Part 1 CH01-CH05",
  rewritten_choices: rewrittenChoices,
  cleaned_outcome_titles: cleanedOutcomeTitles,
  note: "선택지 표면에 행동, 획득, 소모, 위험, 철수 압박을 노출하도록 정리했다.",
};

fs.writeFileSync(path.join(outDir, "PART1_CHOICE_COPY_DIVERSIFY.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
fs.writeFileSync(
  path.join(outDir, "PART1_CHOICE_COPY_DIVERSIFY.md"),
  [
    "# Part 1 선택지 문구 다양화",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 범위: ${report.scope}`,
    `- 재작성 선택지: ${report.rewritten_choices}`,
    `- 정리한 outcome 제목: ${report.cleaned_outcome_titles}`,
    "- 결과: 행동, 획득, 소모, 위험, 철수 압박이 선택지 표면에 보이도록 정리했습니다.",
    "",
  ].join("\n"),
  "utf8",
);

console.log(JSON.stringify(report, null, 2));
