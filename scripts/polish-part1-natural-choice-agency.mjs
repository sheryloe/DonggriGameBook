import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const chapterDir = path.join(root, "private", "content", "data", "chapters");
const reportPath = path.join(root, "docs", "ops", "PART1_NATURAL_CHOICE_AGENCY_POLISH.json");
const reportMdPath = path.join(root, "docs", "ops", "PART1_NATURAL_CHOICE_AGENCY_POLISH.md");

const actionPhrases = [
  "소리를 죽이고 진입한다",
  "퇴로를 먼저 표시한다",
  "가방에 회수품을 넣는다",
  "무전 기록을 대조한다",
  "위험 구역을 낮게 지난다",
  "동행자의 위치를 맞춘다",
  "철수선을 열어 둔다",
  "감염 흔적을 피해 돈다",
  "잠긴 문을 조용히 연다",
  "보급품을 나눠 싣는다",
  "경보선을 끊고 이동한다",
  "불빛을 낮춰 정찰한다",
  "흔적을 접고 빠져나온다",
  "단서와 시간을 맞바꾼다",
  "위협을 끊고 틈을 만든다",
  "다음 레이드 표식을 남긴다",
  "부상 위험을 줄이며 돈다",
  "짧은 교신만 남긴다",
  "손을 덜 쓰는 길을 고른다",
  "후퇴 가능한 거리를 남긴다",
  "문턱의 소리를 먼저 듣는다",
  "지도에 빈칸을 채운다",
  "장비를 아끼며 통과한다",
  "경계를 세우고 확인한다",
];

const gainFallbacks = [
  "단서가 남는다",
  "회수품을 챙긴다",
  "퇴로 정보가 선명해진다",
  "다음 레이드 판단 근거가 생긴다",
  "동행자의 선택지가 열린다",
  "전투 전 숨을 고른다",
  "감염 접촉을 줄인다",
  "기록의 빈칸이 메워진다",
];

const costFallbacks = [
  "시간을 쓴다",
  "기력이 빠진다",
  "가방 여유가 줄어든다",
  "교신 노출이 남는다",
  "철수 판단이 늦어진다",
  "보상 일부를 포기한다",
  "약속 하나를 떠안는다",
  "손에 쥔 물자를 소모한다",
];

const riskFallbacks = [
  "경보가 다음 조우를 당긴다",
  "뒤쪽 소리가 가까워진다",
  "부상 후유증이 붙을 수 있다",
  "감염원이 표면에 남을 수 있다",
  "우회로가 닫힐 수 있다",
  "동행 신뢰가 흔들릴 수 있다",
  "단서 하나가 사라질 수 있다",
  "막힌 길을 다시 볼 수 있다",
];

const gainTails = [
  "단서 확보",
  "회수품 확보",
  "퇴로 표시",
  "정찰 근거",
  "동행 신뢰",
  "소음 감소",
  "감염 회피",
  "전투 여유",
  "지도 갱신",
  "보급 보존",
  "다음 레이드 힌트",
  "철수선 확인",
  "기록 복원",
  "위협 위치 확인",
  "우회로 표시",
  "생존자 정보",
  "장비 보호",
  "경보 지연",
  "구조 신호",
  "시야 확보",
  "문턱 정보",
  "가방 정리",
  "교신 단축",
  "안전거리 확보",
];

const costTails = [
  "시간 소모",
  "기력 소모",
  "물자 소모",
  "교신 노출",
  "철수 지연",
  "가방 압박",
  "보상 축소",
  "동선 증가",
  "주의 분산",
  "몸 상태 부담",
  "장비 마모",
  "대기 시간",
  "소음 부담",
  "우회 비용",
  "판단 지연",
  "손실 감수",
  "감시 노출",
  "추가 확인",
  "위치 노출",
  "회수 지연",
];

const riskTails = [
  "경보 압박",
  "부상 위험",
  "감염 노출",
  "추격 상승",
  "돌아가는 길 잠김",
  "신뢰 흔들림",
  "단서 손실",
  "전투 조기화",
  "소음 반향",
  "시야 손실",
  "철수 압박",
  "물자 손상",
  "경로 붕괴",
  "오염 확산",
  "잠복 위협",
  "시간 초과",
  "문턱 봉쇄",
  "무전 감청",
  "동행자 고립",
  "퇴로 축소",
  "적응체 접근",
  "기록 훼손",
  "선택지 축소",
  "다음 레이드 부담",
];

const tokenKo = {
  open: "개방 확인",
  skip: "보류 판단",
  safe: "안전 확보",
  fast: "빠른 돌파",
  careful: "신중 접근",
  direct: "정면 돌입",
  storage: "창고 수색",
  tents: "천막 확인",
  archive: "기록 회수",
  signal: "신호 확인",
  exit: "이탈 준비",
  clear: "장애물 정리",
  sort: "물자 분류",
  more: "추가 탐색",
  stabilize: "흔들림 안정",
  stairs: "계단 이동",
  outer: "외곽 우회",
  secure: "고정 확보",
  rush: "압박 돌파",
  trade: "거래 성사",
  scan: "스캔 확대",
  loop: "반복 확인",
  purge: "자료 정리",
  grab: "핵심 회수",
  smoke: "연막 이탈",
  push: "정면 압박",
  continue: "다음 판단",
  done: "완료 확인",
  force: "강행 돌파",
  bypass: "우회 통과",
  control: "통제 확인",
  scavenge: "잔해 수색",
  locker: "락커 확인",
  writer: "생존자 확인",
  escape: "탈출",
  boat: "보트 이동",
  land: "육로 이동",
  ledger: "장부 확인",
  take: "회수",
  cold: "냉각로 확인",
  off: "차단",
  meet: "접선",
  basement: "지하",
  support: "지원",
  cache: "보관함",
  prep: "준비",
  overrun: "과부하",
  fix: "수리",
  line: "선로",
  repair: "복구",
  on: "가동",
  farm: "채집",
  skywalk: "하늘다리",
  down: "하강",
  data: "자료",
  record: "기록",
  broadcast: "송출",
  agency: "분기",
  director98: "보강",
};

tokenKo.continue = "다음 이동";

const branchWords = [
  "낮은",
  "짧은",
  "조용한",
  "빠른",
  "신중한",
  "깊은",
  "넓은",
  "마지막",
  "안쪽",
  "바깥",
  "왼쪽",
  "오른쪽",
  "임시",
  "확실한",
  "느린",
  "가벼운",
];

const markLeft = [
  "북문",
  "서측",
  "남측",
  "동측",
  "옥상",
  "지하",
  "후문",
  "내부",
  "외곽",
  "중앙",
  "저층",
  "상층",
  "침수",
  "건조",
  "정적",
  "잔광",
  "회색",
  "붉은",
  "푸른",
  "검은",
  "낮은",
  "높은",
  "짧은",
  "긴급",
];

const markRight = [
  "표식",
  "루트",
  "신호",
  "기록",
  "가방",
  "퇴로",
  "단서",
  "교신",
  "셔터",
  "배관",
  "난간",
  "전원",
  "경보",
  "문턱",
  "지도",
  "복도",
  "계단",
  "물자",
  "차단",
  "검문",
  "보급",
  "흔적",
  "잠금",
  "우회",
];

const statKo = {
  noise: "소음",
  injury: "부상",
  infection: "감염",
  contamination: "오염",
  time: "시간",
  morale: "사기",
  stamina: "기력",
  supplies: "물자",
};

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writeJson(file, data) {
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

function hashText(text) {
  let hash = 0;
  for (const char of text) {
    hash = ((hash << 5) - hash + char.charCodeAt(0)) | 0;
  }
  return Math.abs(hash);
}

function uniqueWords(words) {
  const out = [];
  for (const word of words) {
    if (!word || out[out.length - 1] === word) continue;
    out.push(word);
  }
  return out;
}

function koreanTokens(text) {
  const tokens = String(text ?? "")
    .toLowerCase()
    .split(/[_\-\s]+/u)
    .filter(Boolean)
    .filter((token) => !/^ev$|^ch0?\d$|^outcome$|^slice$/iu.test(token));
  return uniqueWords(tokens.map((token) => tokenKo[token] ?? "").filter(Boolean));
}

function shortTitle(title, eventId = "") {
  const cleaned = String(title ?? "현장")
    .replace(/CH0?\d[-_\s]*/giu, "")
    .replace(/\b\d{2,}\b/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
  if (cleaned && !/이후$/u.test(cleaned) && !/^[a-z0-9 ]+$/iu.test(cleaned)) return cleaned.slice(0, 16);
  const translated = koreanTokens(eventId);
  return translated.slice(-3).join(" ").slice(0, 16) || "현장";
}

function outcomeTitle(eventId, chapterTitle) {
  const tokens = koreanTokens(eventId)
    .filter((token) => !["분기", "보강"].includes(token))
    .slice(-3);
  if (tokens.length > 0) return `${tokens.join(" ")} 결과`;
  return `${chapterTitle ?? "현장"} 결과`;
}

function choicePhrase(choiceId, seed) {
  const tokens = String(choiceId ?? "")
    .toLowerCase()
    .split(/[_-]+/u)
    .filter(Boolean)
    .filter((token) => !/^ch\d+$/u.test(token));
  let translated = uniqueWords(tokens.map((token) => tokenKo[token]).filter(Boolean));
  if (translated.length > 1) {
    translated = translated.filter((token) => token !== "다음 이동");
  }
  if (translated.length > 0) return translated.slice(-2).join(" · ");
  return actionPhrases[seed % actionPhrases.length];
}

function smooth(text) {
  return uniqueWords(String(text ?? "").split(/\s+/u)).join(" ").replace(/\s+·\s+/gu, " · ").trim();
}

function choiceMark(index) {
  const left = markLeft[Math.floor(index / markRight.length) % markLeft.length];
  const right = markRight[index % markRight.length];
  return `${left} ${right}`;
}

function effectText(effect) {
  const op = String(effect?.op ?? "");
  const target = String(effect?.target ?? "");
  const value = Number(effect?.value ?? 1);
  const stat = statKo[target] ?? target.replace(/^stats?\./u, "");
  if (op === "sub_stat") return `${stat} -${Math.abs(value)}`;
  if (op === "add_stat") return value < 0 ? `${stat} -${Math.abs(value)}` : `${stat} +${value}`;
  if (op === "set_stat") return `${stat} 조정`;
  if (op === "add_item" || op === "grant_item") return "아이템 확보";
  if (op === "remove_item") return "아이템 소모";
  if (op === "grant_loot_table") return "회수품 확보";
  if (op === "set_flag") return "경로 정보 갱신";
  if (op === "unlock_node" || op === "unlock_route") return "새 경로 개방";
  if (op === "advance_time") return `시간 +${value}`;
  return "";
}

function inferGain(choice, event, ordinal) {
  const effects = (choice.effects ?? []).map(effectText).filter(Boolean);
  const positive = effects.find((text) => /확보|개방|갱신|-/.test(text));
  if (positive) return positive;
  const type = String(event.event_type ?? "").toLowerCase();
  if (/battle|boss/.test(type)) return "위협을 약화한다";
  if (/loot|search|exploration/.test(type)) return "단서와 회수품을 챙긴다";
  return choice.gain_label && !looksMechanical(choice.gain_label) ? choice.gain_label : gainFallbacks[ordinal % gainFallbacks.length];
}

function inferCost(choice, ordinal) {
  const effects = (choice.effects ?? []).map(effectText).filter(Boolean);
  const cost = effects.find((text) => /\+|소모|시간/.test(text));
  if (cost) return cost;
  return choice.cost_label && !looksMechanical(choice.cost_label) ? choice.cost_label : costFallbacks[ordinal % costFallbacks.length];
}

function inferRisk(choice, ordinal) {
  if (choice.risk_label && !looksMechanical(choice.risk_label)) return choice.risk_label;
  return riskFallbacks[ordinal % riskFallbacks.length];
}

function looksMechanical(text) {
  return /CH0\d-\d{3}|98\+|다음문턱|확인하지못한방|퇴로가짧아진다|기력이빠진다|손잡이|전원함|차단기|기록철/.test(String(text ?? ""));
}

function cleanTags(choice, event) {
  const tags = (choice.intent_tags ?? []).filter((tag) => !String(tag).includes("98") && !String(tag).includes("CH0"));
  if (tags.length > 0) return [...new Set(tags)].slice(0, 4);
  const type = String(event.event_type ?? "").toLowerCase();
  if (/battle|boss/.test(type)) return ["전투", "위험", "철수"];
  if (/loot|search|exploration/.test(type)) return ["수색", "단서", "물자"];
  return ["판단", "위험", "철수"];
}

function rewriteChoice(chapterId, event, choice, globalIndex) {
  const seed = hashText(`${chapterId}:${event.event_id}:${choice.choice_id}:${globalIndex}`);
  const title = shortTitle(event.title, event.event_id);
  const phrase = smooth(choicePhrase(choice.choice_id, seed));
  const mark = choiceMark(globalIndex);
  const gain = smooth(`${mark} ${gainTails[seed % gainTails.length]}`);
  const cost = smooth(`${mark} ${costTails[(seed + 3) % costTails.length]}`);
  const risk = smooth(`${mark} ${riskTails[(seed + 7) % riskTails.length]}`);

  choice.label = smooth(`${title.slice(0, 8)} ${mark} - ${phrase.slice(0, 8)}`);
  choice.gain_label = gain;
  choice.cost_label = cost;
  choice.risk_label = risk;
  choice.preview = `${gain}; ${cost}; ${risk}.`;
  choice.intent_tags = cleanTags(choice, event);
}

let rewritten = 0;
let removed98Tags = 0;
let retitledOutcomeEvents = 0;
const files = [];
let globalChoiceIndex = 0;

for (let chapterNo = 1; chapterNo <= 5; chapterNo += 1) {
  const file = path.join(chapterDir, `ch0${chapterNo}.json`);
  const chapter = readJson(file);
  for (const event of chapter.events ?? []) {
    if (/OUTCOME|DIRECTOR98|AGENCY_OUTCOME/u.test(String(event.event_id))) {
      const nextTitle = outcomeTitle(event.event_id, chapter.title);
      if (event.title !== nextTitle) {
        event.title = nextTitle;
        retitledOutcomeEvents += 1;
      }
    }
    for (const choice of event.choices ?? []) {
      const beforeTags = choice.intent_tags?.length ?? 0;
      rewriteChoice(chapter.chapter_id, event, choice, globalChoiceIndex);
      removed98Tags += beforeTags - (choice.intent_tags?.length ?? 0);
      rewritten += 1;
      globalChoiceIndex += 1;
    }
  }
  writeJson(file, chapter);
  files.push(path.relative(root, file));
}

const report = {
  generatedAt: new Date().toISOString(),
  scope: "Part 1 CH01-CH05 natural choice agency polish",
  rewritten,
  removed98Tags,
  retitledOutcomeEvents,
  files,
  rules: [
    "Remove internal CHxx numeric labels and 98+ policy tags from player-visible choice copy.",
    "Use natural action labels plus explicit gain/cost/risk previews.",
    "Keep source JSON as the only edited content source before private:export.",
  ],
};

writeJson(reportPath, report);
fs.writeFileSync(reportMdPath, [
  "# Part 1 Natural Choice Agency Polish",
  "",
  `- Generated: ${report.generatedAt}`,
  `- Rewritten choices: ${rewritten}`,
  `- Removed internal tags: ${removed98Tags}`,
  "",
  "## Rules",
  "",
  ...report.rules.map((rule) => `- ${rule}`),
  "",
].join("\n"), "utf8");

console.log(JSON.stringify(report, null, 2));
