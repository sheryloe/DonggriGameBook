import fs from "node:fs/promises";
import path from "node:path";

const rootDir = process.cwd();
const chapterDir = path.join(rootDir, "private", "content", "data", "chapters");
const outDir = path.join(rootDir, "docs", "ops");
const reportPath = path.join(outDir, "PART1_NARRATIVE_REPEAT_POLISH.json");
const mdPath = path.join(outDir, "PART1_NARRATIVE_REPEAT_POLISH.md");
const chapterFiles = ["ch01.json", "ch02.json", "ch03.json", "ch04.json", "ch05.json"];
const repeatLimit = 8;

const chapterCadence = {
  CH01: [
    "젖은 전선이 그 결정을 낮게 되받았다.",
    "꺼진 스피커 아래에서 숨이 한 박자 늦게 붙었다.",
    "재가 묻은 바닥이 다음 발자국을 먼저 기억했다.",
    "주파수의 빈칸이 손끝에 남았다.",
  ],
  CH02: [
    "검은 물이 발목 아래에서 답을 재촉했다.",
    "젖은 천막이 늦은 숨을 낮게 눌렀다.",
    "수문 쪽 울림이 남은 시간을 작게 쪼갰다.",
    "물비린내 속에서 선택의 무게가 다시 기울었다.",
  ],
  CH03: [
    "유리벽은 망설인 얼굴을 먼저 돌려보냈다.",
    "반사광이 몸보다 늦게 따라붙었다.",
    "비어 있는 쇼룸의 빛이 다음 각도를 가늘게 열었다.",
    "깨진 창가가 같은 말을 다른 방향으로 되비췄다.",
  ],
  CH04: [
    "레일 아래의 금속음이 남은 숨을 세었다.",
    "컨베이어의 멈춘 턱이 이동 순서를 다시 물었다.",
    "차가운 상자 그림자가 좁은 길을 한 칸 줄였다.",
    "집게선의 그림자가 팔꿈치 뒤를 스쳤다.",
  ],
  CH05: [
    "냉각음이 서버랙 사이에서 대답을 늦췄다.",
    "미러 회선의 빈 화면이 다음 이름을 기다렸다.",
    "기록의 빛이 꺼지기 전에 손을 움직여야 했다.",
    "서버실의 흰 소음이 선택의 끝을 가렸다.",
  ],
};

function normalizeText(value) {
  return String(value ?? "").replace(/\s+/gu, " ").trim();
}

function sentences(value) {
  return normalizeText(value).split(/(?<=[.!?。])\s+/u).map((line) => line.trim()).filter((line) => line.length >= 18);
}

function collectAccessors(chapter) {
  const accessors = [];
  for (const event of chapter.events ?? []) {
    const eventId = event.event_id;
    const text = event.text ?? {};
    if (typeof text.summary === "string") accessors.push({ chapter, event, eventId, field: "summary", get: () => text.summary, set: (value) => { text.summary = value; } });
    if (typeof text.carry_line === "string") accessors.push({ chapter, event, eventId, field: "carry_line", get: () => text.carry_line, set: (value) => { text.carry_line = value; } });
    for (const [index, line] of (text.body ?? []).entries()) {
      if (typeof line === "string") accessors.push({ chapter, event, eventId, field: `body_${index}`, get: () => text.body[index], set: (value) => { text.body[index] = value; } });
    }
    for (const block of text.scene_blocks ?? []) {
      if (typeof block.emphasis === "string") accessors.push({ chapter, event, eventId, field: `${block.block_id}_emphasis`, get: () => block.emphasis, set: (value) => { block.emphasis = value; } });
      for (const [index, line] of (block.lines ?? []).entries()) {
        if (typeof line === "string") accessors.push({ chapter, event, eventId, field: `${block.block_id}_${index}`, get: () => block.lines[index], set: (value) => { block.lines[index] = value; } });
      }
    }
  }
  return accessors;
}

function contextualVariant(line, chapterId, event, occurrenceIndex) {
  const title = normalizeText(event.title).replace(/[.!?。]+$/u, "");
  const cadence = chapterCadence[chapterId] ?? chapterCadence.CH01;
  const tail = cadence[occurrenceIndex % cadence.length].replace(/[.!?。]+$/u, "");
  if (/열리지만|보이고|살리|전원|신호|인증|로그/u.test(line)) return `${title}의 선택지는 같은 방향을 가리키지 않았고, ${tail}.`;
  if (/사람|이름|구조|협상/u.test(line)) return `${title} 앞에서 데려갈 이름과 놓을 이름이 갈라지는 동안 ${tail}.`;
  if (/물자|상자|보급|챙길/u.test(line)) return `${title}의 남은 칸은 물건보다 먼저 숨을 요구했고, ${tail}.`;
  if (/위험|소리|피|경보|위협/u.test(line)) return `${title}에서는 작은 소리도 다음 문까지 길게 번지며 ${tail}.`;
  return `${title}의 공기 속에서 같은 문장은 다른 무게로 돌아와 ${tail}.`;
}

await fs.mkdir(outDir, { recursive: true });

const loaded = [];
const occurrenceMap = new Map();

for (const file of chapterFiles) {
  const filePath = path.join(chapterDir, file);
  const chapter = JSON.parse(await fs.readFile(filePath, "utf8"));
  const accessors = collectAccessors(chapter);
  loaded.push({ file, filePath, chapter, accessors });
  for (const accessor of accessors) {
    for (const line of sentences(accessor.get())) {
      const list = occurrenceMap.get(line) ?? [];
      list.push(accessor);
      occurrenceMap.set(line, list);
    }
  }
}

const changed = [];
for (const [line, occurrences] of occurrenceMap.entries()) {
  if (occurrences.length <= repeatLimit) continue;
  for (const [index, accessor] of occurrences.entries()) {
    if (index < repeatLimit) continue;
    const current = accessor.get();
    const replacement = contextualVariant(line, accessor.chapter.chapter_id, accessor.event, index);
    accessor.set(current.replace(line, replacement));
    changed.push({
      chapter_id: accessor.chapter.chapter_id,
      event_id: accessor.eventId,
      field: accessor.field,
      from: line,
      to: replacement,
    });
  }
}

for (const entry of loaded) {
  await fs.writeFile(entry.filePath, `${JSON.stringify(entry.chapter, null, 2)}\n`, "utf8");
}

const report = {
  generated_at: new Date().toISOString(),
  repeat_limit: repeatLimit,
  changed_count: changed.length,
  changed,
};

const md = [
  "# Part 1 Narrative Repeat Polish",
  "",
  `- generated_at: ${report.generated_at}`,
  `- repeat_limit: ${repeatLimit}`,
  `- changed_count: ${changed.length}`,
  "",
  "## Samples",
  "",
  ...changed.slice(0, 40).map((item) => `- ${item.chapter_id}/${item.event_id}/${item.field}: ${item.to}`),
  "",
].join("\n");

await fs.writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await fs.writeFile(mdPath, md, "utf8");

console.log(JSON.stringify({
  repeat_limit: repeatLimit,
  changed_count: changed.length,
  output: path.relative(rootDir, reportPath),
}, null, 2));
