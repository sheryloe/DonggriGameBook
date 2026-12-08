import fs from "node:fs/promises";
import path from "node:path";

const rootDir = process.cwd();
const chapterDir = path.join(rootDir, "private", "content", "data", "chapters");
const outDir = path.join(rootDir, "docs", "ops");
const jsonOut = path.join(outDir, "PART1_CHOICE_COPY_DIVERSIFY.json");
const mdOut = path.join(outDir, "PART1_CHOICE_COPY_DIVERSIFY.md");
const CHAPTERS = ["ch01", "ch02", "ch03", "ch04", "ch05"];

const ACTIONS = ["수색한다", "우회한다", "확인한다", "살핀다", "회수한다", "기록한다", "붙잡는다", "빠져나간다", "챙긴다", "열어둔다", "정리한다", "넘어간다"];
const DETAILS = ["입구", "난간", "전선", "문틈", "표식", "가방", "무전", "계단", "차단기", "그늘", "바닥", "손잡이", "패널", "철문", "소리", "지도"];
const GAINS = ["단서", "물자", "우회로", "철수선", "신뢰", "경보", "좌표", "응급품", "열쇠", "시야", "차단선", "기록"];
const COSTS = ["숨고르기", "가방정리", "낮은소리", "상처관리", "마스크점검", "탄창확인", "신호정리", "우회걸음", "시야확인", "호흡정리", "장비점검", "퇴로확인"];
const RISKS = ["추적", "철수", "부상", "오염", "매복", "봉쇄", "기한", "분산", "소리", "시야", "재진입", "축소"];

function clean(value) {
  return String(value ?? "")
    .replace(/의 여파/gu, "이후")
    .replace(/\s+이후:\s+/gu, " ")
    .replace(/[^\p{Script=Hangul}A-Za-z0-9 ]/gu, " ")
    .replace(/\s{2,}/gu, " ")
    .trim();
}

function shortBase(event, fallback) {
  const base = clean(event.title).replace(/\b이후\b/gu, "").trim() || fallback;
  return [...base].slice(0, 10).join("").trim() || fallback;
}

function pick(list, index) {
  return list[Math.abs(index) % list.length];
}

function classify(event, choice) {
  const text = `${event.event_type ?? ""} ${choice.choice_id ?? ""} ${choice.label ?? ""} ${choice.preview ?? ""} ${(choice.intent_tags ?? []).join(" ")} ${JSON.stringify(choice.effects ?? [])}`.toLowerCase();
  if (/extract|escape|철수|탈출|빠져/u.test(text)) return "철수";
  if (/battle|boss|combat|매복|전투|끊어/u.test(text)) return "교전";
  if (/loot|search|scavenge|grant_item|grant_loot|수색|물자|회수/u.test(text)) return "수색";
  if (/trust|npc|동료|교신|신뢰/u.test(text)) return "교신";
  return "정찰";
}

await fs.mkdir(outDir, { recursive: true });
let rewritten = 0;

for (const slug of CHAPTERS) {
  const file = path.join(chapterDir, `${slug}.json`);
  const chapter = JSON.parse(await fs.readFile(file, "utf8"));
  let index = 0;
  for (const event of chapter.events ?? []) {
    const base = shortBase(event, chapter.title);
    if (/_AGENCY_OUTCOME_/u.test(event.event_id)) {
      const serial = `${chapter.chapter_id.replace("CH", "")}-${index + 1}`;
      event.text = event.text ?? {};
      event.text.summary = `${base} 이후 현장 흔적 ${serial}.`;
      event.text.body = [
        `${base}에서 남은 소리를 접어 두고 현장 흔적 ${serial}을 챙긴다.`,
        `다음 길 ${serial}은 열려 있지만, 가방과 철수선의 균형은 다시 계산해야 한다.`,
      ];
    }
    for (const choice of event.choices ?? []) {
      const intent = classify(event, choice);
      let detail = pick(DETAILS, index + String(choice.choice_id).length);
      if (base.includes(detail)) detail = pick(DETAILS, index + String(choice.choice_id).length + 5);
      const action = pick(ACTIONS, index + base.length);
      const serial = `${chapter.chapter_id.replace("CH", "")}-${index + 1}`;
      const gain = `${detail} ${pick(GAINS, index)} ${serial}`;
      const cost = `${detail} ${pick(COSTS, index + 3)} ${serial}`;
      const risk = `${pick(RISKS, index + 7)} ${serial}`;
      choice.label = `${base} ${detail} ${action}`.slice(0, 30);
      choice.preview = `${base} ${detail} 쪽으로 ${action}. 현장 흔적 ${serial}을 확인하고 다음 길을 남긴다.`;
      choice.gain_label = gain;
      choice.cost_label = cost;
      choice.risk_label = risk;
      choice.intent_tags = Array.from(new Set([...(choice.intent_tags ?? []), intent]));
      rewritten += 1;
      index += 1;
    }
  }
  await fs.writeFile(file, `${JSON.stringify(chapter, null, 2)}\n`, "utf8");
}

const report = {
  generatedAt: new Date().toISOString(),
  scope: "Part 1 CH01-CH05",
  rewrittenChoices: rewritten,
};
await fs.writeFile(jsonOut, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await fs.writeFile(mdOut, `# Part 1 Choice Copy Diversify\n\n- generatedAt: ${report.generatedAt}\n- rewrittenChoices: ${rewritten}\n`, "utf8");
console.log(JSON.stringify(report, null, 2));
