import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const chapterIds = ["ch01", "ch02", "ch03", "ch04", "ch05"];

const chapterCarryVariants = {
  ch01: [
    (title) => `${title}의 흔적은 무전기 잡음 사이에 낮게 남았다.`,
    (title) => `${title}에서 챙긴 단서는 꺼진 스피커 아래에서 다음 선택을 기다렸다.`,
    (title) => `${title}의 대가는 주파수의 빈칸에 남아 다음 통로까지 따라왔다.`,
  ],
  ch02: [
    (title) => `${title}의 선택은 물비린내 아래로 가라앉지 않고 다음 발목을 붙잡았다.`,
    (title) => `${title}에서 남긴 발자국은 검은 물결 사이로 오래 번졌다.`,
    (title) => `${title}의 대가는 젖은 천막 아래에서 다음 숨을 재촉했다.`,
  ],
  ch03: [
    (title) => `${title}의 결정은 깨진 유리에 반사되어 다음 층까지 따라왔다.`,
    (title) => `${title}에서 고른 길은 반사광 속에 다른 얼굴로 남았다.`,
    (title) => `${title}의 대가는 엘리베이터 문틈의 찬 빛처럼 늦게 따라붙었다.`,
  ],
  ch04: [
    (title) => `${title}의 대가는 컨베이어가 멈춘 자리에서 다시 분류됐다.`,
    (title) => `${title}에서 남긴 선택은 레일 아래 금속음처럼 오래 울렸다.`,
    (title) => `${title}의 기록은 상자 그림자 사이에서 다음 물류표로 넘어갔다.`,
  ],
  ch05: [
    (title) => `${title}의 기록은 냉각음 사이에서 꺼지지 않은 이름으로 남았다.`,
    (title) => `${title}에서 고른 쪽은 빈 화면 위에 다음 신호로 남았다.`,
    (title) => `${title}의 대가는 서버실 흰 소음 속에서 마지막 선택을 기다렸다.`,
  ],
};

const labelFixes = [
  [/ - 흔적을 접고 빠$/u, " - 흔적 은폐 후 이탈"],
  [/ - 감염 흔적을 피$/u, " - 감염 흔적 우회"],
  [/ - 부상 위험을 줄$/u, " - 부상 위험 낮추기"],
];

function cleanTitle(title) {
  return String(title ?? "이 선택").replace(/\s+/gu, " ").trim();
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
}

function fixDuplicatedTitleLine(line, title) {
  let next = String(line ?? "");
  const clean = cleanTitle(title);
  if (!clean) return next;

  next = next.replace(new RegExp(`${escapeRegExp(clean)}\\s+([^.!?。]{1,32} 앞의 표식이)`, "gu"), "$1");
  next = next.replace(new RegExp(`${escapeRegExp(clean)}의\\s+([^.!?。]+?)의 숨결`, "gu"), "$1의 기척");
  next = next.replace(new RegExp(`${escapeRegExp(clean)}의\\s+([^.!?。]+?)의 불빛`, "gu"), "$1의 불빛");
  return next;
}

function visitTextBlocks(event, callback) {
  const blocks = event.text?.scene_blocks ?? [];
  for (const block of blocks) {
    if (!Array.isArray(block.lines)) continue;
    block.lines = block.lines.map((line) => callback(line));
  }
}

let carryChanges = 0;
let labelChanges = 0;
let lineChanges = 0;

for (const chapterId of chapterIds) {
  const file = path.join(root, "private", "content", "data", "chapters", `${chapterId}.json`);
  const chapter = JSON.parse(await readFile(file, "utf8"));
  const variants = chapterCarryVariants[chapterId];

  for (const [index, event] of (chapter.events ?? []).entries()) {
    const title = cleanTitle(event.title);
    if (event.text?.carry_line?.includes("기록은 손끝의 체온까지 붙잡았다")) {
      event.text.carry_line = variants[index % variants.length](title);
      carryChanges += 1;
    }

    if (event.text?.summary) {
      const fixed = fixDuplicatedTitleLine(event.text.summary, title);
      if (fixed !== event.text.summary) {
        event.text.summary = fixed;
        lineChanges += 1;
      }
    }

    visitTextBlocks(event, (line) => {
      const fixed = fixDuplicatedTitleLine(line, title);
      if (fixed !== line) lineChanges += 1;
      return fixed;
    });

    for (const choice of event.choices ?? []) {
      const original = choice.label;
      if (typeof choice.label === "string") {
        for (const [pattern, replacement] of labelFixes) {
          choice.label = choice.label.replace(pattern, replacement);
        }
      }
      if (choice.label !== original) labelChanges += 1;
    }
  }

  await writeFile(file, `${JSON.stringify(chapter, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify({ carryChanges, labelChanges, lineChanges }, null, 2));
