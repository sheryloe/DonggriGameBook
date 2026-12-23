import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const chapterIds = ["ch01", "ch02", "ch03", "ch04", "ch05"];

const chapterImages = {
  ch01: ["꺼진 스피커", "재 묻은 케이블", "젖은 송출표", "갈라진 로비 유리", "무전기의 낮은 잡음"],
  ch02: ["검은 수면", "젖은 천막", "부표의 붉은 점멸", "수문 아래 울림", "물비린내 나는 통로"],
  ch03: ["깨진 반사광", "멈춘 에스컬레이터", "유리 난간의 균열", "정전된 쇼윈도", "상층 바람"],
  ch04: ["멈춘 컨베이어", "차가운 분류표", "레일 아래 금속음", "상자 그림자", "피커의 집게선"],
  ch05: ["서버실 흰 소음", "냉각 라인의 서리", "빈 화면의 잔광", "미러 회선의 떨림", "카드키의 푸른 점"],
};

const chapterActions = {
  ch01: ["잡음을 낮추고", "발끝의 재를 털며", "회선의 빈칸을 확인하며", "꺼진 스피커 아래로 몸을 낮추고"],
  ch02: ["수면의 흔들림을 읽고", "젖은 천막 사이로 숨을 고르며", "수문 울림을 등지고", "발목의 물살을 견디며"],
  ch03: ["반사광을 피해", "계단 난간을 붙잡고", "깨진 유리의 방향을 읽으며", "정전된 층계를 가늠하고"],
  ch04: ["레일의 잔진동을 밟고", "분류표의 빈칸을 접으며", "상자 그림자 아래로 몸을 낮추고", "집게선의 간격을 재며"],
  ch05: ["냉각음 사이의 틈을 듣고", "빈 화면의 잔광을 확인하며", "카드키의 떨림을 숨기고", "서버 랙 사이로 시선을 낮추며"],
};
const sequenceWords = ["첫", "두번째", "세번째", "네번째", "다음", "마지막"];
const sceneTemplates = [
  ({ image, imageGa, title, sequence, action }) =>
    `${image}${imageGa} 낮게 흔들렸다. ${title}에서 서지훈은 ${action} ${sequence} 퇴로를 먼저 가늠했다.`,
  ({ image, imageGa, title, action }) =>
    `${title}의 공기가 잠깐 얇아졌다. ${image}${imageGa} 흔들리는 사이, 서지훈은 ${action} 남은 시간을 쟀다.`,
  ({ image, imageGa, title, sequence }) =>
    `${sequence} 흔적은 ${image} 옆에 남았다. ${title}의 길은 열렸지만, 돌아갈 시간은 조금 줄었다.`,
  ({ image, imageGa, title, action }) =>
    `${image}${imageGa} 잠깐 멎었다. 서지훈은 ${title} 앞에서 ${action} 손에 든 것을 다시 세었다.`,
  ({ image, imageGa, title }) =>
    `${title} 너머에서 ${image}${imageGa} 희미하게 답했다. ${title}의 남은 선택은 빠르게 작아지고 있었다.`,
  ({ image, title, action }) =>
    `${title}의 가장자리로 숨이 모였다. 서지훈은 ${action} ${title}에서 아직 닫히지 않은 길을 찾았다.`,
  ({ image, imageGa, title, sequence }) =>
    `${image}${imageGa} ${sequence} 신호처럼 스쳤다. ${title}에서 놓친 것은 다음 방의 위험으로 남았다.`,
  ({ image, title, action }) =>
    `${title}의 소음이 낮아지는 틈에 서지훈은 ${action} 발을 옮겼다. ${image}만 뒤에 남았다.`,
];
const generatedTemplatePattern =
  /결정을 .*비췄다|다음 선택의 대가|흔적을 비췄고|길은 한 뼘 좁아졌다|퇴로를 먼저 확인했다|남은 시간을 가늠했다|아직 닫히지 않은 길|남은 선택은 빠르게 작아지고 있었다/u;
const summaryTemplatePattern = /말 한마디가 .*무게를 바꾼다.*다음 선택의 대가가 보인다/u;

function clean(value) {
  return String(value ?? "").replace(/\s+/gu, " ").trim();
}

function hasBatchim(value) {
  const last = [...clean(value)].at(-1);
  if (!last) return false;
  const code = last.charCodeAt(0);
  if (code < 0xac00 || code > 0xd7a3) return false;
  return (code - 0xac00) % 28 !== 0;
}

function ga(value) {
  return hasBatchim(value) ? "이" : "가";
}

function eul(value) {
  return hasBatchim(value) ? "을" : "를";
}

function variantLine(chapterId, title, index) {
  const images = chapterImages[chapterId];
  const actions = chapterActions[chapterId];
  const image = images[index % images.length];
  const action = actions[index % actions.length];
  const sequence = sequenceWords[index % sequenceWords.length];
  const template = sceneTemplates[index % sceneTemplates.length];
  return template({ image, imageGa: ga(image), title: clean(title), sequence, action });
}

function naturalPreview(choice, index) {
  const gain = clean(choice.gain_label);
  const cost = clean(choice.cost_label);
  const risk = clean(choice.risk_label);
  if (!gain || !cost || !risk) return null;
  const variants = [
    `${gain}${eul(gain)} 챙긴다. 대신 ${cost}${ga(cost)} 생기고 ${risk}${ga(risk)} 커진다.`,
    `${cost}${eul(cost)} 감수하고 ${gain}${eul(gain)} 노린다. 실패하면 ${risk}${ga(risk)} 남는다.`,
    `${gain}${ga(gain)} 필요하다면 ${cost}${eul(cost)} 받아들인다. 그만큼 ${risk}${ga(risk)} 따라온다.`,
    `${risk}${eul(risk)} 무릅쓰는 대신 ${gain}${eul(gain)} 챙긴다. ${cost}${ga(cost)} 발목을 잡는다.`,
    `${gain}${eul(gain)} 먼저 잡고 빠진다. 다만 ${cost}${wa(cost)} ${risk}${ga(risk)} 함께 남는다.`,
  ];
  return variants[index % variants.length];
}

function wa(value) {
  return hasBatchim(value) ? "과" : "와";
}

function fixKnownParticleErrors(text) {
  return String(text ?? "")
    .replaceAll("꺼진 스피커이", "꺼진 스피커가")
    .replaceAll("젖은 송출표이", "젖은 송출표가")
    .replaceAll("갈라진 로비 유리이", "갈라진 로비 유리가")
    .replaceAll("물비린내 나는 통로이", "물비린내 나는 통로가");
}

function summaryVariant(chapterId, title, index) {
  const images = chapterImages[chapterId];
  const actions = chapterActions[chapterId];
  const image = images[(index + 2) % images.length];
  const action = actions[(index + 1) % actions.length];
  const variants = [
    `${title}에서는 ${image} 사이로 남은 시간이 먼저 흔들렸다. 서지훈은 ${action} 선택의 순서를 다시 세웠다.`,
    `${title}의 공기는 짧게 가라앉았다. ${image} 너머에서 구할 것과 버릴 것이 다른 속도로 멀어졌다.`,
    `${title} 앞에서 말은 늦고 흔적은 빨랐다. 서지훈은 ${action} 다음 방에 남을 위험을 가늠했다.`,
    `${image} 주변으로 ${title}의 길이 갈라졌다. 지금 고른 쪽은 다음 권역의 부담으로 돌아올 것이다.`,
    `${title}의 침묵이 길어질수록 ${image}은 더 또렷해졌다. 선택은 기록보다 먼저 몸에 남았다.`,
  ];
  return variants[index % variants.length];
}

const chapters = [];
const lineCounts = new Map();

for (const chapterId of chapterIds) {
  const file = path.join(root, "private", "content", "data", "chapters", `${chapterId}.json`);
  const chapter = JSON.parse(await readFile(file, "utf8"));
  chapters.push({ chapterId, file, chapter });
  for (const event of chapter.events ?? []) {
    for (const block of event.text?.scene_blocks ?? []) {
      for (const line of block.lines ?? []) {
        const key = clean(line);
        if (key.length >= 20) lineCounts.set(key, (lineCounts.get(key) ?? 0) + 1);
      }
    }
  }
}

const seen = new Map();
let sceneLineChanges = 0;
let previewChanges = 0;

for (const { chapterId, file, chapter } of chapters) {
  for (const [eventIndex, event] of (chapter.events ?? []).entries()) {
    if (typeof event.text?.summary === "string" && summaryTemplatePattern.test(event.text.summary)) {
      event.text.summary = summaryVariant(chapterId, event.title, eventIndex);
      sceneLineChanges += 1;
    }

    for (const block of event.text?.scene_blocks ?? []) {
      if (!Array.isArray(block.lines)) continue;
      block.lines = block.lines.map((line, lineIndex) => {
        line = fixKnownParticleErrors(line);
        const key = clean(line);
        if (!generatedTemplatePattern.test(key) && (lineCounts.get(key) ?? 0) < 3) return line;
        const count = (seen.get(key) ?? 0) + 1;
        seen.set(key, count);
        if (count === 1 && !generatedTemplatePattern.test(key)) return line;
        sceneLineChanges += 1;
        return variantLine(chapterId, event.title, eventIndex + lineIndex + count);
      });
      const eventSeen = new Set();
      block.lines = block.lines.map((line, lineIndex) => {
        line = fixKnownParticleErrors(line);
        const key = clean(line);
        if (!eventSeen.has(key)) {
          eventSeen.add(key);
          return line;
        }
        sceneLineChanges += 1;
        const replacement = variantLine(chapterId, event.title, eventIndex + lineIndex + eventSeen.size + 17);
        eventSeen.add(replacement);
        return replacement;
      });
    }

    for (const choice of event.choices ?? []) {
      if (typeof choice.label === "string") {
        choice.label = choice.label.replace(/\s*·\s*/gu, " ").replace(/\s+/gu, " ").trim();
      }
      const nextPreview = naturalPreview(choice, eventIndex);
      if (nextPreview && choice.preview !== nextPreview) {
        choice.preview = nextPreview;
        previewChanges += 1;
      }
    }
  }

  await writeFile(file, `${JSON.stringify(chapter, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify({ sceneLineChanges, previewChanges }, null, 2));
