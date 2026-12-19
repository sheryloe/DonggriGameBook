import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const chapterIds = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const outDir = path.join(root, "docs", "ops");

const labelSets = {
  "숨기": ["시선 공백", "낮아진 그림자", "숨은 발끝"],
  "관찰": ["움직임 단서", "흔들림 간격", "다음 박자"],
  "우회": ["우회 동선", "옆문 각도", "막히지 않은 길"],
  "미끼": ["흩어진 시선", "가짜 발소리", "돌아선 고개"],
  "봉쇄": ["닫힌 간격", "늦춰진 추격", "잠긴 문턱"],
  "협상": ["빌린 말", "남은 신뢰", "낮춘 목소리"],
  "구조": ["살아 있는 이름", "붙잡은 손", "꺼지지 않은 신호"],
  "포기": ["덜어진 짐", "짧아진 체류", "빈손의 속도"],
  "강행": ["빠른 문", "열린 틈", "짧은 돌파"],
};

const costSets = {
  "숨기": ["멈춘 시간", "식은 무릎", "늦어진 호흡"],
  "관찰": ["지나간 기회", "붙잡힌 시선", "느린 판단"],
  "우회": ["늘어난 길", "돌아간 발걸음", "긴 침묵"],
  "미끼": ["버린 물자", "남은 흔적", "가벼워진 가방"],
  "봉쇄": ["묶인 손", "막힌 후퇴", "거친 숨"],
  "협상": ["남은 빚", "드러난 속내", "흔들린 약속"],
  "구조": ["느려진 대열", "나눠 든 무게", "깊어진 책임"],
  "포기": ["남겨진 목소리", "비어 있는 칸", "돌아보는 시간"],
  "강행": ["커진 발소리", "무거워진 팔", "짧아진 숨"],
};

const riskSets = {
  "숨기": ["뒤늦은 발각", "좁아진 은신", "놓친 출구"],
  "관찰": ["따라붙은 시선", "늦은 반응", "깨어난 위협"],
  "우회": ["길 잃음", "막힌 우회로", "깊은 사각"],
  "미끼": ["되돌아온 소리", "흔들린 미끼", "커진 반향"],
  "봉쇄": ["부서진 문", "몰린 동선", "다시 열린 틈"],
  "협상": ["틀어진 약속", "낮아진 신뢰", "새는 정보"],
  "구조": ["따라붙은 그림자", "느린 이탈", "드러난 위치"],
  "포기": ["깊어진 죄책감", "사라진 단서", "닫힌 뒷길"],
  "강행": ["정면 노출", "거친 충돌", "커진 오염"],
};

function cleanMotif(label, fallback) {
  const words = String(label ?? "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/u)
    .filter(Boolean)
    .filter((word) => !["한다", "들어간다", "빠져나간다", "접는다", "연다", "묶는다", "낮춘다"].includes(word));
  return words.slice(0, 2).join(" ") || fallback;
}

function pick(list, index) {
  return list[index % list.length];
}

const report = { generated_at: new Date().toISOString(), rewritten: 0, top_counts_after: {} };

for (const chapterId of chapterIds) {
  const filePath = path.join(root, "private", "content", "data", "chapters", `${chapterId.toLowerCase()}.json`);
  const chapter = JSON.parse(await fs.readFile(filePath, "utf8"));
  for (const event of chapter.events ?? []) {
    for (const [index, choice] of (event.choices ?? []).entries()) {
      const intent = choice.intent_tags?.[0] ?? "관찰";
      const scene = cleanMotif(event.title, chapterId);
      const motif = cleanMotif(choice.label, event.title ?? chapterId);
      choice.gain_label = `${scene} ${motif} ${pick(labelSets[intent] ?? labelSets["관찰"], index)}`;
      choice.cost_label = `${scene} ${motif} ${pick(costSets[intent] ?? costSets["관찰"], index + 1)}`;
      choice.risk_label = `${scene} ${motif} ${pick(riskSets[intent] ?? riskSets["관찰"], index + 2)}`;
      report.rewritten += 1;
    }
  }
  await fs.writeFile(filePath, `${JSON.stringify(chapter, null, 2)}\n`, "utf8");
}

const counts = {};
for (const chapterId of chapterIds) {
  const chapter = JSON.parse(await fs.readFile(path.join(root, "private", "content", "data", "chapters", `${chapterId.toLowerCase()}.json`), "utf8"));
  for (const event of chapter.events ?? []) {
    for (const choice of event.choices ?? []) {
      for (const key of ["gain_label", "cost_label", "risk_label"]) {
        const value = choice[key];
        if (value) counts[value] = (counts[value] ?? 0) + 1;
      }
    }
  }
}
report.top_counts_after = Object.fromEntries(Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 20));

await fs.mkdir(outDir, { recursive: true });
await fs.writeFile(path.join(outDir, "PART1_95_CHIP_POLISH.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
await fs.writeFile(path.join(outDir, "PART1_95_CHIP_POLISH.md"), [
  "# Part 1 Choice Chip Polish",
  "",
  `- Generated: ${report.generated_at}`,
  `- Rewritten chips: ${report.rewritten}`,
  "",
  "## Top Counts After",
  ...Object.entries(report.top_counts_after).map(([label, count]) => `- ${label}: ${count}`),
  "",
].join("\n"), "utf8");

console.log(JSON.stringify(report, null, 2));
