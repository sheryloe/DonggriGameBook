import fs from "node:fs/promises";
import path from "node:path";

const rootDir = process.cwd();
const chapterDir = path.join(rootDir, "private", "content", "data", "chapters");
const outDir = path.join(rootDir, "docs", "ops");
const chapters = ["ch01", "ch02", "ch03", "ch04", "ch05"];

const chapterTone = {
  CH01: {
    place: "폐방송동",
    senses: ["스피커 잔향", "재 묻은 복도", "끊긴 주파수", "젖은 대본", "옥상 송신기"],
    gains: ["송출 기록", "로비 표식", "방송실 단서", "정적 박자", "탈출선 시야"],
    costs: ["무전 공백", "느린 발걸음", "젖은 장갑", "남은 잡음", "재 묻은 호흡"],
    risks: ["스피커 반응", "복도 반향", "편집괴 주시", "끊긴 퇴로", "옥상 노출"],
  },
  CH02: {
    place: "검은 수로",
    senses: ["수면 반향", "천막 물방울", "배수문 쇳소리", "기름 냄새", "선착장 파문"],
    gains: ["수문 각도", "시장 표식", "마른 발판", "엔진 단서", "우회 물길"],
    costs: ["젖은 손끝", "늦춘 호흡", "탁해진 숨", "무거운 장부", "길어진 물길"],
    risks: ["포낭체 반응", "수면 파문", "막힌 뒷길", "창고 울림", "선착장 소음"],
  },
  CH03: {
    place: "유리정원",
    senses: ["반사광", "깨진 난간", "유리 발자국", "전력 흔들림", "쇼윈도 그림자"],
    gains: ["전력 흔적", "상층 통로", "하층 신뢰", "반사 사각", "예비 물자"],
    costs: ["늦은 발", "식은 무릎", "갈라진 시야", "무거운 약속", "유리 파편"],
    risks: ["반사 노출", "흔들린 난간", "유리정원 주시", "거울상 혼선", "깨진 퇴로"],
  },
  CH04: {
    place: "문정 물류",
    senses: ["컨베이어 소음", "분류표 냄새", "팔레트 그림자", "모터 진동", "하역장 먼지"],
    gains: ["정비 통로", "라인 박자", "물류 장부", "상자 사각", "피커 회전"],
    costs: ["느려진 이탈", "기름 묻은 손", "짧은 준비", "넘긴 표식", "식은 무릎"],
    risks: ["피커 집게", "분류기 반응", "보안 로그", "하역장 시선", "좁아진 퇴로"],
  },
  CH05: {
    place: "미러센터",
    senses: ["냉각 팬", "서버랙 불빛", "인증값 잔향", "회선 감청", "로비 정적"],
    gains: ["인증 경로", "방호값 틈", "김아라 신호", "서버 로그", "출구 좌표"],
    costs: ["검증 생략", "신뢰 부채", "냉각 지연", "이름 흔적", "짧은 준비"],
    risks: ["회선 감청", "코어 경보", "식별 노출", "추적값 누적", "격리선 폐쇄"],
  },
};

const intentPriority = ["구조", "수색", "단서", "관찰", "판단", "우회", "숨기", "미끼", "교란", "봉쇄", "버티기", "협상", "포기", "절단", "강행", "노출", "거리 확보"];

const labelPlans = {
  구조: [
    (a, n) => `${a}의 ${n}을 잡는다`,
    (a, n) => `${a} 쪽 ${n}을 세운다`,
    (a, n) => `${a} 안쪽으로 ${n}을 끌어들인다`,
    (a, n) => `${a} 옆 ${n}을 일으킨다`,
  ],
  수색: [
    (a, n) => `${a}의 ${n}을 챙긴다`,
    (a, n) => `${a} 아래 ${n}을 찾는다`,
    (a, n) => `${a} 틈의 ${n}을 건진다`,
    (a, n) => `${a} 뒤 ${n}을 확인한다`,
  ],
  단서: [
    (a, n) => `${a}의 ${n}을 챙긴다`,
    (a, n) => `${a} 아래 ${n}을 찾는다`,
    (a, n) => `${a} 틈의 ${n}을 건진다`,
    (a, n) => `${a} 뒤 ${n}을 확인한다`,
  ],
  관찰: [
    (a, n) => `${a}의 ${n}을 읽는다`,
    (a, n) => `${a} 앞 ${n}을 살핀다`,
    (a, n) => `${a} 쪽 ${n}을 잰다`,
    (a, n) => `${a}${n}을 듣는다`,
  ],
  판단: [
    (a, n) => `${a}의 ${n}을 읽는다`,
    (a, n) => `${a} 앞 ${n}을 살핀다`,
    (a, n) => `${a} 쪽 ${n}을 잰다`,
    (a, n) => `${a}${n}을 듣는다`,
  ],
  우회: [
    (a, n) => `${a} 옆 ${n}으로 빠진다`,
    (a, n) => `${a} 뒤 ${n}을 지난다`,
    (a, n) => `${a} 아래 ${n}으로 돈다`,
    (a, n) => `${a} 바깥 ${n}으로 나간다`,
  ],
  "거리 확보": [
    (a, n) => `${a} 옆 ${n}으로 빠진다`,
    (a, n) => `${a} 뒤 ${n}을 지난다`,
    (a, n) => `${a} 아래 ${n}으로 돈다`,
    (a, n) => `${a} 바깥 ${n}으로 나간다`,
  ],
  숨기: [
    (a, n) => `${a} 그늘에 ${n}을 낮춘다`,
    (a, n) => `${a} 뒤 ${n}을 숨긴다`,
    (a, n) => `${a} 아래 ${n}을 접는다`,
    (a, n) => `${a} 옆 ${n}을 붙인다`,
  ],
  미끼: [
    (a, n) => `${a} 반대편에 ${n}을 던진다`,
    (a, n) => `${a} 밖으로 ${n}을 굴린다`,
    (a, n) => `${a} 아래 ${n}을 흘린다`,
    (a, n) => `${a} 끝에 ${n}을 둔다`,
  ],
  교란: [
    (a, n) => `${a} 반대편에 ${n}을 던진다`,
    (a, n) => `${a} 밖으로 ${n}을 굴린다`,
    (a, n) => `${a} 아래 ${n}을 흘린다`,
    (a, n) => `${a} 끝에 ${n}을 둔다`,
  ],
  봉쇄: [
    (a, n) => `${a} 앞 ${n}을 잠근다`,
    (a, n) => `${a} 문턱 ${n}을 막는다`,
    (a, n) => `${a} 안쪽 ${n}을 닫는다`,
    (a, n) => `${a} 뒤 ${n}을 세운다`,
  ],
  버티기: [
    (a, n) => `${a} 앞 ${n}을 잠근다`,
    (a, n) => `${a} 문턱 ${n}을 막는다`,
    (a, n) => `${a} 안쪽 ${n}을 닫는다`,
    (a, n) => `${a} 뒤 ${n}을 세운다`,
  ],
  협상: [
    (a, n) => `${a} 낮은 ${n}으로 묻는다`,
    (a, n) => `${a} 앞 ${n}을 내민다`,
    (a, n) => `${a} 곁 ${n}을 맞댄다`,
    (a, n) => `${a} 쪽 ${n}을 나눈다`,
  ],
  포기: [
    (a, n) => `${a}의 ${n}을 버린다`,
    (a, n) => `${a} 뒤 ${n}을 끊는다`,
    (a, n) => `${a} 옆 ${n}을 지나친다`,
    (a, n) => `${a} 밖 ${n}을 넘긴다`,
  ],
  절단: [
    (a, n) => `${a}의 ${n}을 버린다`,
    (a, n) => `${a} 뒤 ${n}을 끊는다`,
    (a, n) => `${a} 옆 ${n}을 지나친다`,
    (a, n) => `${a} 밖 ${n}을 넘긴다`,
  ],
  강행: [
    (a, n) => `${a} 쪽 ${n}을 밀어붙인다`,
    (a, n) => `${a} 앞 ${n}을 넘는다`,
    (a, n) => `${a} 안 ${n}을 통과한다`,
    (a, n) => `${a} 끝 ${n}을 넘어선다`,
  ],
  노출: [
    (a, n) => `${a} 쪽 ${n}을 밀어붙인다`,
    (a, n) => `${a} 앞 ${n}을 넘는다`,
    (a, n) => `${a} 안 ${n}을 통과한다`,
    (a, n) => `${a} 끝 ${n}을 넘어선다`,
  ],
};

const nounsByIntent = {
  구조: ["손목", "어깨", "숨", "대열", "신호", "발목", "팔꿈치", "호흡"],
  수색: ["기록", "표식", "단서", "열쇠", "가방", "장부", "단말", "테이프"],
  단서: ["기록", "표식", "단서", "열쇠", "가방", "장부", "단말", "테이프"],
  관찰: ["박자", "그림자", "반응", "간격", "흔들림", "잔향", "불빛", "파문"],
  판단: ["박자", "그림자", "반응", "간격", "흔들림", "잔향", "불빛", "파문"],
  우회: ["틈길", "옆문", "난간", "배관", "그늘", "계단", "샛길", "문턱"],
  "거리 확보": ["틈길", "옆문", "난간", "배관", "그늘", "계단", "샛길", "문턱"],
  숨기: ["몸", "숨", "가방", "무전", "발소리", "불빛", "어깨", "표식"],
  미끼: ["깡통", "가방끈", "돌조각", "빈 병", "금속음", "헝겊", "부품", "상자"],
  교란: ["깡통", "가방끈", "돌조각", "빈 병", "금속음", "헝겊", "부품", "상자"],
  봉쇄: ["걸쇠", "문", "상자", "케이블", "바리케이드", "레버", "철문", "잠금쇠"],
  버티기: ["걸쇠", "문", "상자", "케이블", "바리케이드", "레버", "철문", "잠금쇠"],
  협상: ["목소리", "표식", "조건", "이름", "손짓", "약속", "침묵", "답"],
  포기: ["미련", "짐", "표식", "장부", "기록", "상자", "소리", "불빛"],
  절단: ["미련", "짐", "표식", "장부", "기록", "상자", "소리", "불빛"],
  강행: ["문턱", "복도", "난간", "라인", "회선", "계단", "수문", "로비"],
  노출: ["문턱", "복도", "난간", "라인", "회선", "계단", "수문", "로비"],
};

const chipTriples = {
  구조: ["구조 신뢰", "늦어진 대열", "추격 접근"],
  수색: ["현장 단서", "손끝 지연", "주변 반응"],
  단서: ["현장 단서", "손끝 지연", "주변 반응"],
  관찰: ["박자 파악", "늦은 걸음", "시선 재접근"],
  판단: ["박자 파악", "늦은 걸음", "시선 재접근"],
  우회: ["우회 동선", "먼 길", "길목 상실"],
  "거리 확보": ["우회 동선", "먼 길", "길목 상실"],
  숨기: ["시선 회피", "멈춘 숨", "퇴로 불안"],
  미끼: ["추격 분산", "도구 상실", "소리 반향"],
  교란: ["추격 분산", "도구 상실", "소리 반향"],
  봉쇄: ["문턱 봉쇄", "거친 호흡", "압박 누적"],
  버티기: ["문턱 봉쇄", "거친 호흡", "압박 누적"],
  협상: ["협상 여지", "드러난 패", "정보 누수"],
  포기: ["체류 단축", "놓친 단서", "후회 잔향"],
  절단: ["체류 단축", "놓친 단서", "후회 잔향"],
  강행: ["시간 절약", "거친 호흡", "경보 접근"],
  노출: ["시간 절약", "거친 호흡", "경보 접근"],
};

const shifts = [
  "짧게 꺾인다",
  "벽 쪽으로 밀린다",
  "바닥 가까이 가라앉는다",
  "낮은 선으로 흐른다",
  "문턱에서 끊긴다",
  "한숨 늦게 따라온다",
  "기둥 뒤로 비켜난다",
  "젖은 빛처럼 흐려진다",
  "낡은 철문처럼 삐걱인다",
  "발밑에서 작게 흔들린다",
  "천장 쪽으로 새어 오른다",
  "등 뒤에서 얇게 식는다",
  "문패 아래로 사라진다",
  "가방끈 끝에서 멈춘다",
  "손전등 밖으로 밀려난다",
  "숨소리 뒤에 숨어든다",
  "난간 아래로 흩어진다",
  "회색 먼지처럼 내려앉는다",
  "무전 잡음에 묻힌다",
  "깨진 표면에서 튄다",
  "뒤쪽 벽에 닿고 멎는다",
  "낮은 숨으로 접힌다",
  "젖은 바닥에서 늦어진다",
  "닫힌 문틈에 걸린다",
];

const chipAdjectives = [
  "낮은",
  "젖은",
  "묵은",
  "흐린",
  "검은",
  "얇은",
  "식은",
  "짧은",
  "붉은",
  "깊은",
  "먼",
  "느린",
  "고른",
  "낡은",
  "빈",
  "작은",
  "찬",
  "마른",
  "긴",
  "거친",
];

const chipNouns = [
  "불빛",
  "발판",
  "문턱",
  "숨",
  "표식",
  "잔향",
  "그늘",
  "신호",
  "틈",
  "장부",
  "파문",
  "난간",
  "회선",
  "상자",
  "철문",
  "통로",
  "먼지",
  "유리",
  "케이블",
  "손끝",
];

function normalize(value) {
  return String(value ?? "").replace(/\s+/gu, " ").trim();
}

function hasBatchim(word) {
  const code = word.charCodeAt(word.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return true;
  return (code - 0xac00) % 28 !== 0;
}

function hasRieulBatchim(word) {
  const code = word.charCodeAt(word.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return false;
  return (code - 0xac00) % 28 === 8;
}

function fixParticles(text) {
  return text
    .replace(/([가-힣]+)을(?=$|\s)/gu, (_, word) => `${word}${hasBatchim(word) ? "을" : "를"}`)
    .replace(/([가-힣]+)으로(?=$|\s)/gu, (_, word) => `${word}${hasBatchim(word) && !hasRieulBatchim(word) ? "으로" : "로"}`);
}

function currentKstStamp() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date()).replace("T", " ");
}

function intentOf(choice) {
  const tags = Array.isArray(choice.intent_tags) ? choice.intent_tags : [];
  return intentPriority.find((intent) => tags.includes(intent)) ?? "관찰";
}

function shortAnchor(event, chapterId) {
  const cleaned = normalize(event.title)
    .replace(/을 살릴 것인가/gu, "분류 라인")
    .replace(/미러 회선 결전/gu, "미러코어")
    .replace(/자료 정리/gu, "자료 단말")
    .replace(/철수 점검/gu, `${chapterTone[chapterId].place} 철수`)
    .replace(/[^가-힣A-Za-z0-9 ]/gu, "");
  const words = cleaned
    .split(/\s+/u)
    .filter(Boolean)
    .map((word) => word.replace(/(을|를|의)$/u, ""));
  return words.slice(0, 2).join(" ") || chapterTone[chapterId].place;
}

function compactKey(value, fallback) {
  const words = normalize(value)
    .replace(/[^가-힣A-Za-z0-9 ]/gu, " ")
    .split(/\s+/u)
    .filter(Boolean)
    .filter((word) => !["의", "쪽", "앞", "뒤", "아래", "위", "옆"].includes(word));
  return (words[0] ?? fallback).slice(0, 7);
}

function makeLabel(chapterId, event, choice, globalIndex) {
  const intent = intentOf(choice);
  const anchor = shortAnchor(event, chapterId);
  const nounPool = nounsByIntent[intent] ?? nounsByIntent.관찰;
  const planPool = labelPlans[intent] ?? labelPlans.관찰;
  const noun = nounPool[(globalIndex + anchor.length) % nounPool.length];
  const plan = planPool[(globalIndex + choice.choice_id.length) % planPool.length];
  return fixParticles(plan(anchor, noun));
}

function makePreview(chapterId, event, choice, globalIndex) {
  const tone = chapterTone[chapterId];
  const anchor = shortAnchor(event, chapterId);
  const anchorKey = compactKey(anchor, tone.place);
  const labelKey = compactKey(choice.label, anchorKey);
  const sense = tone.senses[(globalIndex + anchor.length) % tone.senses.length];
  const cost = tone.costs[(globalIndex + choice.choice_id.length) % tone.costs.length];
  const shift = shifts[(globalIndex + event.event_id.length) % shifts.length];
  let costLead = cost.startsWith(anchorKey) ? labelKey : anchorKey;
  if (cost.startsWith(costLead)) costLead = compactKey(sense, "남은");
  if (cost.startsWith(costLead)) costLead = "남은";
  return `${choice.label}. ${anchor}의 ${sense} 아래 ${labelKey} 기척은 ${anchorKey} ${shift} ${labelKey}; 대가로 ${costLead} ${cost}만 남는다.`;
}

function makeChips(chapterId, event, choice, globalIndex) {
  const intent = intentOf(choice);
  const [gainBase, costBase, riskBase] = chipTriples[intent] ?? chipTriples.관찰;
  const gainMark = `${chipAdjectives[globalIndex % chipAdjectives.length]}${chipNouns[Math.floor(globalIndex / chipAdjectives.length) % chipNouns.length]}`;
  const costMark = `${chipAdjectives[(globalIndex + 7) % chipAdjectives.length]}${chipNouns[Math.floor((globalIndex + 37) / chipAdjectives.length) % chipNouns.length]}`;
  const riskMark = `${chipAdjectives[(globalIndex + 13) % chipAdjectives.length]}${chipNouns[Math.floor((globalIndex + 71) / chipAdjectives.length) % chipNouns.length]}`;
  return {
    gain_label: `${gainMark} ${gainBase}`,
    cost_label: `${costMark} ${costBase}`,
    risk_label: `${riskMark} ${riskBase}`,
  };
}

function cleanText(value) {
  return normalize(value)
    .replace(/미러 회선 결전/gu, "미러코어 회선")
    .replace(/공기는 조금 더 무거워졌다\./gu, "공기 속 잡음이 낮게 가라앉았다.")
    .replace(/앞의 길은 둘로 갈라졌다\./gu, "바닥 표식이 서로 다른 방향을 가리켰다.")
    .replace(/무전이 한 번 더 끊겼다\./gu, "무전 잡음이 짧게 사라졌다.");
}

await fs.mkdir(outDir, { recursive: true });
const report = {
  generatedAt: new Date().toISOString(),
  kst: currentKstStamp(),
  processedChoices: 0,
  changedChoices: 0,
  changedLabels: 0,
  changedPreviews: 0,
  changedChips: 0,
  chapters: {},
};

let globalIndex = 0;

for (const slug of chapters) {
  const file = path.join(chapterDir, `${slug}.json`);
  const chapter = JSON.parse(await fs.readFile(file, "utf8"));
  const chapterReport = { labels: 0, previews: 0, chips: 0 };

  for (const event of chapter.events ?? []) {
    if (event.title) event.title = cleanText(event.title);
    if (event.text?.summary) event.text.summary = cleanText(event.text.summary);
    if (event.text?.carry_line) event.text.carry_line = cleanText(event.text.carry_line);
    if (Array.isArray(event.text?.body)) event.text.body = event.text.body.map(cleanText);
    for (const block of event.text?.scene_blocks ?? []) {
      if (block.speaker_label) block.speaker_label = cleanText(block.speaker_label);
      if (Array.isArray(block.lines)) {
        block.lines = block.lines.map((line) => {
          const cleanedLine = cleanText(line);
          if (cleanedLine === "돌아갈 길은 보였지만, 꺼진 스피커가 아직 뒤에서 숨을 삼켰다.") {
            return `${shortAnchor(event, chapter.chapter_id)} 뒤쪽에서 꺼진 스피커가 짧게 숨을 삼켰다.`;
          }
          return cleanedLine;
        });
      }
    }

    for (const choice of event.choices ?? []) {
      report.processedChoices += 1;
      const before = JSON.stringify({
        label: choice.label,
        preview: choice.preview,
        gain_label: choice.gain_label,
        cost_label: choice.cost_label,
        risk_label: choice.risk_label,
      });

      const nextLabel = makeLabel(chapter.chapter_id, event, choice, globalIndex);
      if (choice.label !== nextLabel) {
        choice.label = nextLabel;
        report.changedLabels += 1;
        chapterReport.labels += 1;
      }

      const nextPreview = makePreview(chapter.chapter_id, event, choice, globalIndex);
      if (choice.preview !== nextPreview) {
        choice.preview = nextPreview;
        report.changedPreviews += 1;
        chapterReport.previews += 1;
      }

      const chips = makeChips(chapter.chapter_id, event, choice, globalIndex);
      if (choice.gain_label !== chips.gain_label || choice.cost_label !== chips.cost_label || choice.risk_label !== chips.risk_label) {
        choice.gain_label = chips.gain_label;
        choice.cost_label = chips.cost_label;
        choice.risk_label = chips.risk_label;
        report.changedChips += 1;
        chapterReport.chips += 1;
      }

      const after = JSON.stringify({
        label: choice.label,
        preview: choice.preview,
        gain_label: choice.gain_label,
        cost_label: choice.cost_label,
        risk_label: choice.risk_label,
      });
      if (before !== after) report.changedChoices += 1;
      globalIndex += 1;
    }
  }

  report.chapters[chapter.chapter_id] = chapterReport;
  await fs.writeFile(file, `${JSON.stringify(chapter, null, 2)}\n`, "utf8");
}

const jsonOut = path.join(outDir, "PART1_ZERO_AWKWARDNESS_PASS.json");
const mdOut = path.join(outDir, "PART1_ZERO_AWKWARDNESS_PASS.md");
await fs.writeFile(jsonOut, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await fs.writeFile(
  mdOut,
  [
    "# Part 1 Zero Awkwardness Pass",
    "",
    `- generatedAt: ${report.generatedAt}`,
    `- kst: ${report.kst}`,
    `- processedChoices: ${report.processedChoices}`,
    `- changedChoices: ${report.changedChoices}`,
    `- changedLabels: ${report.changedLabels}`,
    `- changedPreviews: ${report.changedPreviews}`,
    `- changedChips: ${report.changedChips}`,
    "",
    "## 기준",
    "",
    "- 어색함 결함 수 0을 목표로 선택지 라벨, preview, gain/cost/risk 칩을 사건명 기반 행동문으로 재생성했다.",
    "- 동일 템플릿 반복을 피하기 위해 사건 anchor, intent, 감각 단서, 대가 단서를 조합했다.",
    "- 전투/위협 표현은 공격/HP 중심이 아니라 관찰, 우회, 숨기, 미끼, 봉쇄, 협상, 구조, 포기, 강행 의도로 유지했다.",
    "",
  ].join("\n"),
  "utf8",
);

console.log(JSON.stringify(report, null, 2));
