import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const chapterIds = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const outDir = path.join(root, "docs", "ops");

const variants = {
  record: [
    (scene) => `${scene}에서 챙긴 증거는 다음 회선의 문을 두드린다. 놓친 것은 벽 속 잡음으로 남는다.`,
    (scene) => `${scene}의 작은 기록 하나가 다음 사람의 위치표가 된다. 비워 둔 칸은 침묵으로 굳는다.`,
    (scene) => `${scene}에 남은 이름을 접어 넣는다. 누락된 이름은 다음 송출에서 더 작게 들릴 것이다.`,
    (scene) => `${scene}의 먼지 낀 문장을 주머니에 넣는다. 가져가지 못한 줄은 어둠 쪽으로 가라앉는다.`,
    (scene) => `${scene}에서 건진 조각이 다음 회선을 버티게 한다. 손대지 못한 조각은 여기 남는다.`,
  ],
  noise: [
    () => "잡음이 올라오기 전에 손끝으로 볼륨을 죽인다. 살아 있는 목소리는 그 틈으로만 지나간다.",
    () => "스피커의 쇳소리를 낮춘다. 누군가의 숨이 그제야 회선 끝에서 버틴다.",
    () => "노이즈를 먼저 눌러 둔다. 사람의 목소리는 한 번 묻히면 다시 같은 높이로 돌아오지 않는다.",
    () => "송출기의 울림을 손바닥으로 막는다. 남은 신호가 얇은 숨처럼 빠져나간다.",
    () => "잡음의 목을 조용히 낮춘다. 구조 요청은 그 아래에서 아직 끊어지지 않았다.",
  ],
  breath: [
    () => "어깨를 낮추고 다음 발을 아낀다. 지금 필요한 건 승리가 아니라 빠져나갈 길이다.",
    () => "숨을 한 박자 늦춘다. 길이 보일 때까지 몸을 먼저 내밀지 않는다.",
    () => "발끝을 세우고 벽의 그림자를 따라간다. 살아남는 쪽이 다음 문장을 쓴다.",
    () => "손목의 힘을 뺀다. 크게 이기는 대신 조용히 사라지는 길을 고른다.",
    () => "무릎을 낮춘다. 길을 열기 전까지 누구도 영웅처럼 서 있지 않는다.",
  ],
  supply: [
    (scene) => `${scene}에서 챙긴 물자는 밤을 길게 버티게 한다. 대신 현장에 남은 발자국도 더 선명해진다.`,
    (scene) => `${scene}의 물자를 품 안으로 당긴다. 가방은 무거워지고, 지나온 바닥은 더 오래 기억한다.`,
    (scene) => `${scene}에서 건진 보급은 다음 문 앞의 숨을 늘린다. 그만큼 머문 시간도 흔적으로 남는다.`,
    (scene) => `${scene}의 쓸 만한 것들을 묶는다. 오래 버틸 수 있지만, 빠져나갈 몸은 조금 늦어진다.`,
    (scene) => `${scene}의 보급을 나눈다. 손은 든든해지고, 주변의 침묵은 한 겹 더 얇아진다.`,
  ],
  conflict: [
    (scene) => `${scene}의 회선은 구조 신호와 증거 기록을 동시에 요구한다. 둘 다 붙잡기엔 손이 모자라다.`,
    (scene) => `${scene}의 불빛이 두 갈래로 갈라진다. 한쪽은 사람의 숨이고, 다른 한쪽은 사라질 기록이다.`,
    (scene) => `${scene}에서는 늦은 판단도 소리로 남는다. 어느 쪽을 먼저 살릴지 지금 정해야 한다.`,
    (scene) => `${scene}의 시간은 넉넉하지 않다. 회선 하나를 살리면 다른 문장은 더 멀어진다.`,
    (scene) => `${scene}의 잡음 뒤에서 구조와 기록이 서로를 밀어낸다. 먼저 손댄 쪽만 다음 장면에 남는다.`,
  ],
};

const phraseMap = [
  { key: "record", text: "남긴 기록은 다음 회선에서 증거가 되고, 놓친 기록은 침묵이 된다." },
  { key: "noise", text: "잡음부터 죽여. 살아 있는 목소리는 오래 기다려 주지 않아." },
  { key: "breath", text: "호흡 낮춰. 지금은 멋있게 이길 때가 아니라 길을 열 때야." },
  { key: "supply", text: "챙긴 물자는 오래 버티게 하지만, 그만큼 현장에 머문 흔적도 깊어진다." },
  { key: "conflict", text: "구조 회선과 방송 기록의 시간이 서로를 밀어낸다. 늦기 전에 움직여." },
  { key: "conflict", text: "구조 회선과 방송 기록의 시간이 서로를 밀어낸다." },
];

const counters = Object.fromEntries(Object.keys(variants).map((key) => [key, 0]));
const report = { generated_at: new Date().toISOString(), chapters: {}, replacements: 0 };

function nextLine(key, scene) {
  const list = variants[key];
  const line = list[counters[key] % list.length](scene);
  counters[key] += 1;
  return line;
}

function rewriteString(value, scene, chapterReport) {
  let next = value;
  for (const entry of phraseMap) {
    while (next.includes(entry.text)) {
      next = next.replace(entry.text, nextLine(entry.key, scene));
      chapterReport[entry.key] = (chapterReport[entry.key] ?? 0) + 1;
      report.replacements += 1;
    }
  }
  return next;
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
  for (const event of chapter.events ?? []) {
    const scene = event.title ?? chapter.title ?? chapterId;
    rewriteNode(event.text, scene, chapterReport);
  }
  report.chapters[chapterId] = chapterReport;
  await fs.writeFile(filePath, `${JSON.stringify(chapter, null, 2)}\n`, "utf8");
}

await fs.mkdir(outDir, { recursive: true });
await fs.writeFile(path.join(outDir, "PART1_95_REPEAT_POLISH.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
await fs.writeFile(path.join(outDir, "PART1_95_REPEAT_POLISH.md"), [
  "# Part 1 Repeat Line Polish",
  "",
  `- Generated: ${report.generated_at}`,
  `- Replacements: ${report.replacements}`,
  "",
  "## Chapters",
  ...Object.entries(report.chapters).map(([chapterId, counts]) => `- ${chapterId}: ${Object.entries(counts).map(([key, count]) => `${key} ${count}`).join(", ") || "none"}`),
  "",
].join("\n"), "utf8");

console.log(JSON.stringify(report, null, 2));
