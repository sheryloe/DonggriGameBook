import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const chapterDir = path.join(root, "private", "content", "data", "chapters");
const outDir = path.join(root, "docs", "ops");
const files = ["ch01.json", "ch02.json", "ch03.json", "ch04.json", "ch05.json"];

const chapterPolish = {
  CH01: {
    short: "폐방송동",
    carry: [
      "문은 열렸지만, 바닥에 남은 재가 서지훈의 발목을 따라왔다.",
      "복도는 조용해졌고, 윤해인의 무전만 얇게 살아 남았다.",
      "돌아갈 길은 보였지만, 꺼진 스피커가 아직 뒤에서 숨을 삼켰다.",
    ],
    observe: [
      "편집괴의 목소리가 끊기는 순간을 기다린다. 정적이 한 번 접히면, 서지훈은 그 틈으로 발을 옮길 수 있다.",
      "스피커 잡음이 벽을 훑는 방향을 본다. 늦게 움직이는 대신, 헛발을 줄인다.",
      "복도 끝 불빛이 깜박이는 수를 센다. 다음 걸음은 빠르지 않아도 덜 드러난다.",
    ],
    search: [
      "젖은 대본을 방수 주머니에 밀어 넣는다. 종이는 작지만, 기록국으로 돌아갈 이유가 하나 늘어난다.",
      "녹슨 송출 장비 틈에서 아직 마른 테이프를 빼낸다. 손끝에는 먼지와 이름이 같이 묻는다.",
      "서랍이 열리는 소리를 손바닥으로 눌러 막는다. 안쪽의 표식 하나가 다음 문을 살린다.",
    ],
  },
  CH02: {
    short: "샛강 시장",
    carry: [
      "물길은 갈라졌고, 검은 수면은 방금 지나간 발목을 천천히 지웠다.",
      "천막은 다시 흔들렸다. 어느 쪽이 안전한지는 물소리만 알고 있었다.",
      "길은 열렸지만, 물 아래에서 따라오는 울림은 아직 멀어지지 않았다.",
    ],
    observe: [
      "청음낭의 울림이 물밑으로 가라앉는 순간을 기다린다. 숨을 늦추면 발목의 떨림도 줄어든다.",
      "물방울이 천막 끝에서 떨어지는 간격을 센다. 서지훈은 그 박자 사이에 발을 둔다.",
      "쇠사슬의 흔들림이 멈추는 쪽을 본다. 조급함 대신 마른 발판 하나를 얻는다.",
    ],
    search: [
      "젖은 장부를 천막 안쪽으로 접어 넣는다. 번진 글자 사이에서 아직 지워지지 않은 이름이 나온다.",
      "상인 표식이 붙은 띠를 물기에서 떼어 낸다. 손에 남은 접착제가 다음 거래의 증거가 된다.",
      "배수로 가장자리의 비닐 봉투를 조용히 건진다. 안쪽 물자는 작아도, 빈손보다는 오래 버틴다.",
    ],
  },
  CH03: {
    short: "유리정원",
    carry: [
      "유리는 다시 빛을 돌려보냈고, 서지훈의 그림자는 한 박자 늦게 따라왔다.",
      "상층의 바람이 문틈을 긁었다. 아래에서 올라온 사람들의 숨도 같이 흔들렸다.",
      "길은 보였지만, 반사광은 아직 어느 쪽이 진짜인지 말해 주지 않았다.",
    ],
    observe: [
      "반사 감염체가 유리벽 너머로 흔들리는 순간을 기다린다. 빛이 꺾일 때 몸도 함께 꺾는다.",
      "깨진 쇼윈도에 비친 그림자의 순서를 읽는다. 실제 몸보다 먼저 움직이는 빛을 피한다.",
      "난간 아래로 지나가는 바람의 방향을 본다. 다음 발은 소리보다 그림자를 먼저 줄인다.",
    ],
    search: [
      "분양관 전력반 아래에서 끊어진 태그를 꺼낸다. 태그의 숫자는 아직 상층 문을 기억한다.",
      "깨진 안내판 뒤쪽을 더듬는다. 유리 가루가 손끝에 묻고, 남은 동선 하나가 드러난다.",
      "쇼룸 바닥의 젖지 않은 봉투를 접는다. 안쪽 기록은 작지만, 아래층의 거짓말을 줄인다.",
    ],
  },
  CH04: {
    short: "문정 물류센터",
    carry: [
      "컨베이어는 멈췄지만, 상자는 아직 누가 먼저 빠져나갔는지 기억했다.",
      "레일의 잔진동이 발바닥을 타고 올라왔다. 문정의 길은 늘 순서를 요구했다.",
      "분류표는 젖지 않았다. 그래서 더 차갑게 사람을 나누고 있었다.",
    ],
    observe: [
      "피커의 집게 소리가 레일 끝에서 비는 순간을 기다린다. 금속음이 멎어야 발을 뗄 수 있다.",
      "컨베이어 아래 남은 진동을 손바닥으로 읽는다. 어디가 멈췄고 어디가 다시 깨어날지 보인다.",
      "팔레트 그림자가 겹치는 각도를 본다. 서지훈은 그 사이로 한 사람 분의 길을 찾는다.",
    ],
    search: [
      "차가운 송장 묶음을 접어 품에 넣는다. 숫자 아래에 사람 이름이 아직 남아 있다.",
      "분류표 뒤쪽의 작은 메모를 떼어 낸다. 종이는 얇지만, 누가 빠졌는지 말한다.",
      "팔레트 아래 굴러간 태그를 건진다. 태그 하나가 다음 레일의 잠금을 늦춘다.",
    ],
  },
  CH05: {
    short: "미러센터",
    carry: [
      "냉각음은 낮아졌지만, 서버 랙 사이의 감시선은 아직 눈을 감지 않았다.",
      "회선은 잠깐 비었다. 그 빈칸에 서지훈의 선택이 저장됐다.",
      "길은 열렸고, 김아라의 무전은 끊기기 직전의 빛처럼 떨렸다.",
    ],
    observe: [
      "미러 회선의 감시선이 흔들리는 순간을 기다린다. 화면이 갱신되기 전, 서지훈은 서버 랙 그림자로 몸을 접는다.",
      "냉각음이 낮아지는 주기를 센다. 발을 늦추면 카메라가 놓치는 빈칸이 생긴다.",
      "로그가 새로 찍히는 박자를 본다. 기록되기 전의 한 줄이 아직 비어 있다.",
    ],
    search: [
      "아크-P 인증 로그를 방수 봉투에 밀어 넣는다. 파일명은 차갑고, 손바닥은 점점 식어 간다.",
      "서버 랙 아래 떨어진 인증 태그를 집는다. 작은 플라스틱 조각이 공개 범위를 바꾼다.",
      "냉각 라인 옆의 출력지를 접는다. 잉크는 번졌지만, 숨긴 이름은 아직 읽힌다.",
    ],
  },
};

const suffixes = [
  "무전이 끊기기 전",
  "난간 아래로",
  "불빛 바깥에서",
  "문턱을 낮춰",
  "젖은 선을 따라",
  "벽 쪽 그림자로",
  "숨을 반 박자 늦춰",
  "마지막 신호 전에",
];

function pick(list, key) {
  const index = Math.abs([...String(key)].reduce((sum, ch) => sum + ch.charCodeAt(0), 0));
  return list[index % list.length];
}

function stripGeneratorTails(text) {
  return String(text ?? "")
    .replace(/\s+다른 박자로/gu, "")
    .replace(/\s+낮은 숨으로/gu, "")
    .replace(/\s+불빛 밖에서/gu, "")
    .replace(/\s+이번에는 더 조용히\./gu, "")
    .replace(/\s+이번에는 더 빠르게\./gu, "")
    .replace(/\s+이번에는 더 멀리\./gu, "")
    .replace(/\s+이번 선택은 같은 길을 다른 대가로 지난다\./gu, "")
    .replace(/\s+[^.!?"]{1,36}의 숨으로/gu, "");
}

function fixParticles(text) {
  return text
    .replace(/편집괴의 끊긴 목소리이/gu, "편집괴의 끊긴 목소리가")
    .replace(/청음낭의 물속 울림이 비는 순간/gu, "청음낭의 울림이 물밑으로 가라앉는 순간")
    .replace(/유리정원의 반사 감염체이/gu, "유리정원의 반사 감염체가")
    .replace(/유리정원의 반사 감염체은/gu, "유리정원의 반사 감염체는")
    .replace(/피커의 집게 소리이/gu, "피커의 집게 소리가")
    .replace(/미러 회선의 시선이 비는 순간/gu, "미러 회선의 감시선이 흔들리는 순간")
    .replace(/서버 정리이/gu, "서버 정리가")
    .replace(/물방울 박자 박자/gu, "물방울 박자")
    .replace(/감시음 박자를 듣는다/gu, "감시음의 낮은 주기를 듣는다");
}

function replaceGeneric(text, chapterId, eventId) {
  const p = chapterPolish[chapterId];
  let next = text;
  next = next.replace(/길은 하나가 아니지만, 되돌아갈 시간은 하나뿐이다\./gu, pick(p.carry, `${eventId}:carry-a`));
  next = next.replace(/이동선은 열리지만, 남겨 둔 선택의 온도도 함께 따라온다\./gu, pick(p.carry, `${eventId}:carry-b`));
  next = next.replace(/손끝에 걸린 기록을 품에 넣는다\. 단서는 남지만, 머문 자리에 네 온기도 남는다\./gu, pick(p.search, `${eventId}:search-a`));
  next = next.replace(/[^.!?"]+[이가] 비는 순간을 기다린다\. 얻는 것은 확신이고, 잃는 것은 남은 온기다\./gu, pick(p.observe, `${eventId}:observe-a`));
  next = next.replace(/청음낭의 울림이 물밑으로 가라앉는 순간을 기다린다\. 얻는 것은 확신이고, 잃는 것은 남은 온기다\./gu, pick(p.observe, `${eventId}:observe-listen`));
  next = next.replace(/미러 회선의 감시선이 흔들리는 순간을 기다린다\. 얻는 것은 확신이고, 잃는 것은 남은 온기다\./gu, pick(p.observe, `${eventId}:observe-mirror`));
  next = next.replace(/움직이기 전에 [^.!?"]+박자를 듣는다\. 길은 늦게 열리지만, 다음 발을 어디에 둘지 선명해진다\./gu, pick(p.observe, `${eventId}:observe-b`));
  next = next.replace(/물에 잠긴 천막 사이의 멈춤을 눈으로 붙잡는다\. 한 박자 늦게 움직이는 대신, 헛발을 줄인다\./gu, pick(p.observe, `${eventId}:observe-c`));
  next = next.replace(/끊긴 주파수 복도의 멈춤을 눈으로 붙잡는다\. 한 박자 늦게 움직이는 대신, 헛발을 줄인다\./gu, pick(p.observe, `${eventId}:observe-d`));
  next = next.replace(/짐을 덜어 길을 산다\. 지금은 가벼워져도, 다음 선택의 대가는 더 선명해진다\./gu, "필요한 것만 남기고 손을 뗀다. 몸은 가벼워지지만, 버린 이름은 뒤에서 오래 젖는다.");
  next = next.replace(/남길 것을 정하고 손을 뗀다\. 발은 빨라지지만, 뒤에서 끊긴 목소리가 오래 따라붙는다\./gu, "돌아갈 수 없는 것을 먼저 정한다. 발은 빨라지지만, 무전기 안쪽의 침묵은 더 무거워진다.");
  next = next.replace(/무기를 보이기 전에 표식을 꺼낸다\. 길은 살 수 있지만, 이 약속은 다음 밤까지 따라온다\./gu, "손을 낮추고 표식을 먼저 내민다. 싸움은 피하지만, 그 표식의 값은 다음 밤에 다시 청구된다.");
  next = next.replace(/상대가 원하는 값을 듣는다\. 싸움은 피하지만, 네 쪽에서 먼저 내어 줄 이름이 생긴다\./gu, "상대의 조건을 끝까지 듣는다. 문은 조용히 열릴 수 있지만, 서지훈 쪽에서 잃을 것도 분명해진다.");
  next = next.replace(/손을 뻗는 순간 대열이 무거워진다\. 그래도 기록에 남길 이름 하나가 어둠 밖으로 나온다\./gu, "손을 뻗으면 대열이 느려진다. 그래도 누군가의 이름이 명단 바깥으로 밀려나지 않는다.");
  next = next.replace(/쓰러진 호흡을 네 박자에 맞춘다\. 물자는 줄어도, 다음 문 앞에서 혼자가 아니게 된다\./gu, "넘어진 호흡을 서지훈의 걸음에 맞춘다. 속도는 줄지만, 다음 문 앞의 침묵도 줄어든다.");
  return next;
}

function polishText(value, chapterId, eventId) {
  return replaceGeneric(fixParticles(stripGeneratorTails(value)), chapterId, eventId)
    .replace(/\s{2,}/gu, " ")
    .trim();
}

function polishEvent(event, chapterId) {
  if (event.text) {
    if (event.text.summary) event.text.summary = polishText(event.text.summary, chapterId, event.event_id);
    if (event.text.carry_line) event.text.carry_line = polishText(event.text.carry_line, chapterId, event.event_id);
    event.text.body = (event.text.body ?? []).map((line) => polishText(line, chapterId, event.event_id));
    event.text.scene_blocks = (event.text.scene_blocks ?? []).map((block) => ({
      ...block,
      lines: (block.lines ?? []).map((line) => polishText(line, chapterId, event.event_id)),
      emphasis: block.emphasis ? polishText(block.emphasis, chapterId, event.event_id) : block.emphasis,
    }));
  }
  for (const choice of event.choices ?? []) {
    choice.label = polishText(choice.label, chapterId, event.event_id);
    choice.preview = polishText(choice.preview, chapterId, event.event_id);
  }
}

function seedDecoyChoices(chapter, chapterId) {
  const targets = (chapter.events ?? []).filter((event) => ["danger", "combat", "boss"].includes(event.event_type) && (event.choices ?? []).length > 0);
  for (const [index, event] of targets.entries()) {
    const choice = event.choices?.[index % event.choices.length];
    if (!choice || index % 3 !== 1) continue;
    const p = chapterPolish[chapterId];
    choice.intent_tags = ["미끼", "교란"];
    choice.gain_label = "흩어진 시선";
    choice.cost_label = "버린 물자";
    choice.risk_label = "커진 반향";
    choice.label = polishText(`${p.short} 반대편에 작은 소리를 굴린다`, chapterId, event.event_id);
    choice.preview = polishText(`먼저 버린 소리가 ${p.short} 안쪽을 긁는다. 시선은 흔들리지만, 서지훈의 위치도 잠깐 더 크게 번진다.`, chapterId, event.event_id);
  }
}

function dedupe(chapters) {
  for (let pass = 0; pass < 3; pass += 1) {
    const seenLabels = new Map();
    const seenPreviews = new Map();
    for (const chapter of chapters) {
      for (const event of chapter.events ?? []) {
        for (const [index, choice] of (event.choices ?? []).entries()) {
          const labelSeen = seenLabels.get(choice.label) ?? 0;
          if (labelSeen >= 2 || (event.choices ?? []).some((other, otherIndex) => otherIndex < index && other.label === choice.label)) {
            choice.label = `${choice.label} ${suffixes[(labelSeen + index + pass) % suffixes.length]}`;
          }
          seenLabels.set(choice.label, labelSeen + 1);

          const previewSeen = seenPreviews.get(choice.preview) ?? 0;
          if (previewSeen >= 2 || (event.choices ?? []).some((other, otherIndex) => otherIndex < index && other.preview === choice.preview)) {
            const localLine = `${event.title} 쪽 무전이 한 번 더 끊겼다.`;
            choice.preview = `${choice.preview} ${chapterPolish[chapter.chapter_id].carry[(previewSeen + index + pass) % chapterPolish[chapter.chapter_id].carry.length]} ${localLine}`;
          }
          seenPreviews.set(choice.preview, previewSeen + 1);
        }
      }
    }
  }
}

const chapters = files.map((file) => JSON.parse(fs.readFileSync(path.join(chapterDir, file), "utf8")));

for (const chapter of chapters) {
  for (const event of chapter.events ?? []) polishEvent(event, chapter.chapter_id);
  seedDecoyChoices(chapter, chapter.chapter_id);
}
dedupe(chapters);

const report = {
  generated_at: new Date().toISOString(),
  chapters: chapters.map((chapter) => ({ chapter_id: chapter.chapter_id, events: chapter.events?.length ?? 0 })),
};

for (const [index, chapter] of chapters.entries()) {
  fs.writeFileSync(path.join(chapterDir, files[index]), `${JSON.stringify(chapter, null, 2)}\n`, "utf8");
}

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "PART1_95_COPY_POLISH.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
fs.writeFileSync(path.join(outDir, "PART1_95_COPY_POLISH.md"), [
  "# Part 1 95 Copy Polish",
  "",
  `- generated_at: ${report.generated_at}`,
  "- removed generator tails: `의 숨으로`, `다른 박자로`, repeated quiet/fast suffixes",
  "- fixed particle joins: `목소리이`, `감염체은`, `서버 정리이`",
  "- replaced repeated abstract previews with chapter-specific scene beats",
  "- seeded decoy/미끼 intent into threat events",
  "",
].join("\n"), "utf8");

console.log(JSON.stringify(report, null, 2));
