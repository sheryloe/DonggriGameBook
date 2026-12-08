import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const chapterIds = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const outDir = path.join(root, "docs", "ops");

const counters = { hurry: 0, quiet: 0, signal: 0, water: 0 };
const report = { generated_at: new Date().toISOString(), chapters: {}, replacements: 0 };

const hurryLines = [
  (scene, prefix) => `${prefix}. ${scene}의 불빛이 한 번 더 깜빡이기 전에 발을 옮긴다.`,
  (scene, prefix) => `${prefix}. 다음 냉각음이 올라오기 전까지 결정은 한 번뿐이다.`,
  (scene, prefix) => `${prefix}. 머뭇거리면 남는 것은 기록이 아니라 빈자리다.`,
  (scene, prefix) => `${prefix}. 손이 닿는 쪽부터 살리고, 나머지는 흔적으로 접는다.`,
  (scene, prefix) => `${prefix}. 지금 멈추면 통로보다 후회가 먼저 닫힌다.`,
  (scene, prefix) => `${prefix}. 숨을 고를 시간은 없고, 선택만 바닥에 남았다.`,
];
const quietLines = [
  (scene) => `${scene}을 낮게 넘기면 길이 남는다. 크게 흔들면 뒤따르는 발소리가 먼저 늘어난다.`,
  (scene) => `${scene}의 문턱을 조용히 접는다. 소리가 커질수록 다음 통로는 더 좁아진다.`,
  (scene) => `${scene}에서 불빛을 죽인다. 길은 남지만, 손끝에는 식은 먼지가 묻는다.`,
  (scene) => `${scene}을 소리 없이 지나치면 뒤편이 비어 있다. 대신 놓친 흔적은 오래 남는다.`,
  (scene) => `${scene}의 끝을 작게 마무리한다. 살아남은 길은 늘 조용한 쪽에 붙어 있다.`,
];
const signalLines = [
  (scene) => `${scene}의 신호는 길을 밝히지만, 동시에 가까운 귀를 깨운다.`,
  (scene) => `${scene}에서 불빛 하나를 살린다. 통로는 보이고, 주변의 시선도 함께 열린다.`,
  (scene) => `${scene}의 회선이 켜진다. 길은 또렷해지고 침묵은 얇아진다.`,
  (scene) => `${scene}의 작은 신호가 바닥을 훑는다. 따라오는 귀도 그 빛을 놓치지 않는다.`,
  (scene) => `${scene}에서 켜 둔 표식이 다음 문을 찾게 한다. 대신 어둠도 그 위치를 기억한다.`,
];
const waterLines = [
  (scene) => `${scene}의 물소리는 발자국을 덮지만, 젖은 흔적까지 지우지는 못한다.`,
  (scene) => `${scene} 아래 물결이 잠깐 편을 드는 척한다. 하지만 바닥은 지나간 몸을 오래 붙든다.`,
  (scene) => `${scene}의 물살에 소리를 맡긴다. 덮인 소리만큼 젖은 냄새가 남는다.`,
  (scene) => `${scene}에서 물소리를 빌린다. 너무 믿으면 따라오는 시선도 물길을 탄다.`,
  (scene) => `${scene}의 검은 물은 조용하다. 조용한 만큼 무엇을 삼켰는지도 늦게 알려 준다.`,
];

function next(key, list, scene, prefix = "") {
  const value = list[counters[key] % list.length](scene, prefix);
  counters[key] += 1;
  report.replacements += 1;
  return value;
}

function rewriteString(value, scene, chapterReport) {
  let text = value;
  text = text.replace(/([^.!?"]+)\. 늦기 전에 움직여\./gu, (_, prefix) => {
    chapterReport.hurry = (chapterReport.hurry ?? 0) + 1;
    return next("hurry", hurryLines, scene, String(prefix).trim());
  });
  while (text.includes("조용히 끝내면 길이 남고, 크게 끝내면 뒤따르는 발소리가 늘어난다.")) {
    chapterReport.quiet = (chapterReport.quiet ?? 0) + 1;
    text = text.replace("조용히 끝내면 길이 남고, 크게 끝내면 뒤따르는 발소리가 늘어난다.", next("quiet", quietLines, scene));
  }
  while (text.includes("켜 둔 신호는 길을 밝히는 동시에 근처의 귀를 깨운다.")) {
    chapterReport.signal = (chapterReport.signal ?? 0) + 1;
    text = text.replace("켜 둔 신호는 길을 밝히는 동시에 근처의 귀를 깨운다.", next("signal", signalLines, scene));
  }
  while (text.includes("물소리 믿지 마. 덮어 주는 것처럼 보여도 흔적은 남겨.")) {
    chapterReport.water = (chapterReport.water ?? 0) + 1;
    text = text.replace("물소리 믿지 마. 덮어 주는 것처럼 보여도 흔적은 남겨.", next("water", waterLines, scene));
  }
  return text;
}

function rewriteNode(value, scene, chapterReport) {
  if (typeof value === "string") return rewriteString(value, scene, chapterReport);
  if (Array.isArray(value)) return value.map((item) => rewriteNode(item, scene, chapterReport));
  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) value[key] = rewriteNode(child, scene, chapterReport);
  }
  return value;
}

for (const chapterId of chapterIds) {
  const filePath = path.join(root, "private", "content", "data", "chapters", `${chapterId.toLowerCase()}.json`);
  const chapter = JSON.parse(await fs.readFile(filePath, "utf8"));
  const chapterReport = {};
  for (const event of chapter.events ?? []) rewriteNode(event.text, event.title ?? chapter.title ?? chapterId, chapterReport);
  report.chapters[chapterId] = chapterReport;
  await fs.writeFile(filePath, `${JSON.stringify(chapter, null, 2)}\n`, "utf8");
}

await fs.mkdir(outDir, { recursive: true });
await fs.writeFile(path.join(outDir, "PART1_95_REPEAT_POLISH_PASS2.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
await fs.writeFile(path.join(outDir, "PART1_95_REPEAT_POLISH_PASS2.md"), [
  "# Part 1 Repeat Line Polish Pass 2",
  "",
  `- Generated: ${report.generated_at}`,
  `- Replacements: ${report.replacements}`,
  "",
  ...Object.entries(report.chapters).map(([chapterId, counts]) => `- ${chapterId}: ${Object.entries(counts).map(([key, count]) => `${key} ${count}`).join(", ") || "none"}`),
  "",
].join("\n"), "utf8");

console.log(JSON.stringify(report, null, 2));
