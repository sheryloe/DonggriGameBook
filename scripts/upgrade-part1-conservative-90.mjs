import fs from "node:fs/promises";
import path from "node:path";

const rootDir = process.cwd();
const chapterDir = path.join(rootDir, "private", "content", "data", "chapters");
const outDir = path.join(rootDir, "docs", "ops");
const chapterSlugs = ["ch01", "ch02", "ch03", "ch04", "ch05"];
const maxSameNextMulti = 35;

const chapterTone = {
  CH01: {
    name: "폐방송동",
    surfaces: ["끊긴 케이블", "젖은 대본", "보안실 문틈", "스튜디오 바닥", "옥상 난간", "자료실 캐비닛", "정비 터널", "송신기 패널"],
    reactions: [
      "스피커 잡음이 낮아지며 복도 끝의 침식자 반응이 늦어진다.",
      "먼지 낀 녹음등이 한 번 깜박이고, 닫힌 문 너머 발소리가 멎는다.",
      "젖은 대본지가 신발 밑에서 접히지만 소리는 크게 번지지 않는다.",
      "끊긴 주파수가 짧게 튀고, 편집괴의 시선이 다른 화면에 묶인다.",
    ],
    risks: ["편집괴 주시", "방송실 반향", "옥상 노출", "퇴로 지연", "잡음 재점화"],
  },
  CH02: {
    name: "검은 수로",
    surfaces: ["젖은 천막", "배수문 레버", "선착장 줄", "냉장창고 문", "기름 뜬 수면", "폐선 갑판", "시장 뒤 골목", "수문 계단"],
    reactions: [
      "물살이 발목을 때리고 지나가며 뒤따르던 울림을 흐린다.",
      "천막 끝에서 물방울이 떨어지고, 포낭체의 청음 박자가 잠깐 어긋난다.",
      "기름 냄새가 숨을 막지만 선착장 쪽 시선은 다른 파문을 따라간다.",
      "배수문 쇳소리가 길게 울려 위험과 거리 사이에 얇은 틈을 만든다.",
    ],
    risks: ["수면 파문", "포낭체 청음", "막힌 물길", "창고 울림", "선착장 추격"],
  },
  CH03: {
    name: "유리정원",
    surfaces: ["깨진 난간", "반사 유리", "상층 통로", "분양관 전력반", "쇼윈도 그림자", "하늘다리 바닥", "하층 계단", "예비 전원함"],
    reactions: [
      "반사광이 벽을 한 번 갈라 놓고, 유리정원의 시선이 옆면으로 밀린다.",
      "발밑 유리가 낮게 울리지만, 난간 아래의 빈틈은 아직 살아 있다.",
      "정전된 쇼윈도가 검은 거울처럼 서서 추격 방향을 잠깐 속인다.",
      "상층의 숨죽인 목소리가 끊기며 하층 통로가 짧게 열린다.",
    ],
    risks: ["반사 노출", "유리 파편", "난간 흔들림", "상층 불신", "거울상 혼선"],
  },
  CH04: {
    name: "문정 물류",
    surfaces: ["멈춘 컨베이어", "팔레트 그림자", "보안 송장", "냉장창고 걸쇠", "분류 라인", "하역장 문", "레일 스토퍼", "상자 벽"],
    reactions: [
      "컨베이어가 낮게 떨고, 피커의 집게가 빈 상자 더미를 먼저 훑는다.",
      "팔레트가 삐걱이며 밀려나고 좁은 통로에 잠깐 사각이 생긴다.",
      "분류표가 바닥에 흩어져 보안 로그의 시선을 늦춘다.",
      "하역장 먼지가 일어나며 레일 위 추격음이 한 박자 뒤로 밀린다.",
    ],
    risks: ["피커 집게", "보안 로그", "레일 재가동", "하역장 시선", "분류기 반응"],
  },
  CH05: {
    name: "미러센터",
    surfaces: ["서버랙 불빛", "냉각 팬", "인증 단말", "로비 검색대", "공중 보행로", "미러코어 회선", "감시 사각", "격리문"],
    reactions: [
      "냉각 팬이 길게 떨며 감시선 하나가 서버랙 뒤로 미끄러진다.",
      "인증값 잔향이 끊어지고, 미러 회선의 복사 화면이 늦게 따라온다.",
      "로비 검색등이 바닥을 훑지만 사각지대는 아직 닫히지 않았다.",
      "서버랙 불빛이 순서대로 꺼지며 출구 좌표가 짧게 드러난다.",
    ],
    risks: ["회선 감청", "식별 노출", "코어 경보", "격리선 폐쇄", "추적값 누적"],
  },
};

const actionTemplates = {
  구조: [
    (s) => `${s} 뒤로 사람을 끌어들인다`,
    (s) => `${s} 옆에서 넘어진 어깨를 세운다`,
    (s) => `${s} 아래로 대열의 숨을 맞춘다`,
    (s) => `${s} 밖으로 동행자의 손목을 당긴다`,
  ],
  수색: [
    (s) => `${s} 안쪽을 뒤져 쓸 만한 것을 챙긴다`,
    (s) => `${s} 틈에서 젖은 기록을 꺼낸다`,
    (s) => `${s} 아래의 봉투를 접어 넣는다`,
    (s) => `${s} 뒤편의 잠금 흔적을 확인한다`,
  ],
  단서: [
    (s) => `${s} 안쪽을 뒤져 쓸 만한 것을 챙긴다`,
    (s) => `${s} 틈에서 젖은 기록을 꺼낸다`,
    (s) => `${s} 아래의 봉투를 접어 넣는다`,
    (s) => `${s} 뒤편의 잠금 흔적을 확인한다`,
  ],
  관찰: [
    (s) => `${s} 앞에서 움직임의 간격을 잰다`,
    (s) => `${s} 너머의 발소리를 다시 듣는다`,
    (s) => `${s}에 닿는 불빛의 방향을 읽는다`,
    (s) => `${s} 곁에서 다음 박자를 기다린다`,
  ],
  판단: [
    (s) => `${s} 앞에서 움직임의 간격을 잰다`,
    (s) => `${s} 너머의 발소리를 다시 듣는다`,
    (s) => `${s}에 닿는 불빛의 방향을 읽는다`,
    (s) => `${s} 곁에서 다음 박자를 기다린다`,
  ],
  우회: [
    (s) => `${s} 아래로 몸을 낮춰 돌아간다`,
    (s) => `${s} 뒤쪽 좁은 틈으로 빠진다`,
    (s) => `${s} 바깥선을 따라 길을 꺾는다`,
    (s) => `${s} 옆의 낮은 통로를 지난다`,
  ],
  "거리 확보": [
    (s) => `${s} 아래로 몸을 낮춰 돌아간다`,
    (s) => `${s} 뒤쪽 좁은 틈으로 빠진다`,
    (s) => `${s} 바깥선을 따라 길을 꺾는다`,
    (s) => `${s} 옆의 낮은 통로를 지난다`,
  ],
  숨기: [
    (s) => `${s} 그림자에 몸을 붙인다`,
    (s) => `${s} 뒤로 가방과 발소리를 숨긴다`,
    (s) => `${s} 아래에서 숨을 멈춘다`,
    (s) => `${s} 가장자리로 불빛을 낮춘다`,
  ],
  미끼: [
    (s) => `${s} 반대편으로 빈 병을 굴린다`,
    (s) => `${s} 너머에 가방끈을 던진다`,
    (s) => `${s} 아래에 금속음을 흘린다`,
    (s) => `${s} 끝으로 작은 부품을 튕긴다`,
  ],
  교란: [
    (s) => `${s} 반대편으로 빈 병을 굴린다`,
    (s) => `${s} 너머에 가방끈을 던진다`,
    (s) => `${s} 아래에 금속음을 흘린다`,
    (s) => `${s} 끝으로 작은 부품을 튕긴다`,
  ],
  봉쇄: [
    (s) => `${s} 앞에 상자를 밀어 넣는다`,
    (s) => `${s}의 걸쇠를 끝까지 잠근다`,
    (s) => `${s} 아래 케이블을 당겨 통로를 막는다`,
    (s) => `${s} 뒤에 임시 바리케이드를 세운다`,
  ],
  버티기: [
    (s) => `${s} 앞에 상자를 밀어 넣는다`,
    (s) => `${s}의 걸쇠를 끝까지 잠근다`,
    (s) => `${s} 아래 케이블을 당겨 통로를 막는다`,
    (s) => `${s} 뒤에 임시 바리케이드를 세운다`,
  ],
  협상: [
    (s) => `${s} 곁에서 목소리를 낮춰 조건을 묻는다`,
    (s) => `${s} 앞에 가진 표식을 조용히 내민다`,
    (s) => `${s} 뒤로 물러서며 대가를 먼저 말한다`,
    (s) => `${s} 아래에 손을 보이고 답을 기다린다`,
  ],
  포기: [
    (s) => `${s} 안쪽의 물건을 두고 물러난다`,
    (s) => `${s} 앞에서 미련을 끊고 돌아선다`,
    (s) => `${s} 아래의 기록을 덮고 지나친다`,
    (s) => `${s} 너머의 소리를 따라가지 않는다`,
  ],
  절단: [
    (s) => `${s} 안쪽의 물건을 두고 물러난다`,
    (s) => `${s} 앞에서 미련을 끊고 돌아선다`,
    (s) => `${s} 아래의 기록을 덮고 지나친다`,
    (s) => `${s} 너머의 소리를 따라가지 않는다`,
  ],
  강행: [
    (s) => `${s} 쪽으로 짧게 뛰어 통과한다`,
    (s) => `${s} 앞의 흔들림을 감수하고 밀고 나간다`,
    (s) => `${s} 사이를 멈추지 않고 가른다`,
    (s) => `${s} 끝의 좁은 선을 넘는다`,
  ],
  노출: [
    (s) => `${s} 쪽으로 짧게 뛰어 통과한다`,
    (s) => `${s} 앞의 흔들림을 감수하고 밀고 나간다`,
    (s) => `${s} 사이를 멈추지 않고 가른다`,
    (s) => `${s} 끝의 좁은 선을 넘는다`,
  ],
};

const intentOrder = ["구조", "수색", "단서", "관찰", "판단", "우회", "거리 확보", "숨기", "미끼", "교란", "봉쇄", "버티기", "협상", "포기", "절단", "강행", "노출"];

function intentOf(choice) {
  const tags = Array.isArray(choice.intent_tags) ? choice.intent_tags : [];
  return intentOrder.find((tag) => tags.includes(tag)) ?? "관찰";
}

function clean(value) {
  return String(value ?? "").replace(/\s+/gu, " ").trim();
}

function effectTarget(effect) {
  return String(effect.target ?? "").replace(/^(flag|item|loot|stat):/u, "");
}

function itemName(target) {
  const id = String(target).replace(/^item:/u, "");
  const known = {
    itm_ammo_9mm: "탄약",
    itm_broadcast_log: "송출 기록",
    itm_shortwave_amplifier: "증폭기",
    itm_news_opening_tape: "오프닝 테이프",
  };
  return known[id] ?? id.replace(/^itm_/u, "").replace(/_/gu, " ");
}

function effectSummary(choice) {
  const effects = choice.effects ?? [];
  const grantsItem = effects.find((effect) => effect.op === "grant_item");
  const grantsLoot = effects.find((effect) => effect.op === "grant_loot_table");
  const trust = effects.find((effect) => effect.op === "add_trust" || effect.op === "add_reputation");
  const setFlag = effects.find((effect) => effect.op === "set_flag");
  const subNoise = effects.find((effect) => effect.op === "sub_stat" && effectTarget(effect).includes("noise"));
  const addNoise = effects.find((effect) => effect.op === "add_stat" && effectTarget(effect).includes("noise"));
  const addContamination = effects.find((effect) => effect.op === "add_stat" && effectTarget(effect).includes("contamination"));
  const addInjury = effects.find((effect) => effect.op === "add_stat" && effectTarget(effect).includes("injury"));
  const removeItem = effects.find((effect) => effect.op === "remove_item");

  const gain = grantsItem
    ? `${itemName(grantsItem.target)} 확보`
    : grantsLoot
      ? "보급품 확보"
      : trust
        ? "관계 개선"
        : subNoise
          ? `소음 ${Math.abs(Number(subNoise.value ?? 1))} 감소`
          : setFlag
            ? "후속 선택 개방"
            : "동선 확인";

  const costs = [];
  if (addNoise) costs.push(`소음 +${Number(addNoise.value ?? 1)}`);
  if (addContamination) costs.push(`오염 +${Number(addContamination.value ?? 1)}`);
  if (addInjury) costs.push(`부상 +${Number(addInjury.value ?? 1)}`);
  if (removeItem) costs.push(`${itemName(removeItem.target)} 소모`);
  if (costs.length === 0) costs.push("시간 소요");

  return { gain, cost: costs.slice(0, 2).join(" / ") };
}

function riskFor(chapterId, choice, index) {
  const tone = chapterTone[chapterId];
  const effects = choice.effects ?? [];
  if (effects.some((effect) => effect.op === "add_stat" && effectTarget(effect).includes("noise"))) return "소음에 추격 반응";
  if (effects.some((effect) => effect.op === "add_stat" && effectTarget(effect).includes("contamination"))) return "오염 노출";
  if (effects.some((effect) => effect.op === "add_stat" && effectTarget(effect).includes("injury"))) return "부상 위험";
  return tone.risks[index % tone.risks.length];
}

function conditionLabels(choice) {
  const conditions = choice.conditions ?? [];
  if (conditions.length === 0) return {};
  const joined = conditions.join(" 또는 ");
  if (/item:/u.test(joined)) {
    return {
      condition_label: "장비 조건",
      condition_hint: "필요한 장비를 확보해야 선택할 수 있다.",
      current_label: "인벤토리 확인",
    };
  }
  if (/flag:/u.test(joined)) {
    return {
      condition_label: "이전 선택 조건",
      condition_hint: "앞선 장면에서 남긴 단서나 약속이 필요하다.",
      current_label: "루트 기록 확인",
    };
  }
  if (/infection|contamination/u.test(joined)) {
    return {
      condition_label: "오염 수치 조건",
      condition_hint: "오염이 기준을 넘으면 안전하게 시도할 수 없다.",
      current_label: "오염/감염 확인",
    };
  }
  if (/injury/u.test(joined)) {
    return {
      condition_label: "부상 수치 조건",
      condition_hint: "부상이 누적되면 이 동작을 버티기 어렵다.",
      current_label: "부상 확인",
    };
  }
  return {
    condition_label: "상황 조건",
    condition_hint: "현재 루트와 상태가 맞아야 열린다.",
    current_label: "상태 확인",
  };
}

function rewriteChoice(chapter, event, choice, globalIndex) {
  const tone = chapterTone[chapter.chapter_id];
  const intent = intentOf(choice);
  const surfaces = tone.surfaces;
  const surface = surfaces[(globalIndex + event.event_id.length + choice.choice_id.length) % surfaces.length];
  const templates = actionTemplates[intent] ?? actionTemplates.관찰;
  const label = templates[(globalIndex + choice.choice_id.length) % templates.length](surface);
  const reaction = tone.reactions[(globalIndex + event.event_id.length) % tone.reactions.length];
  const consequence = effectSummary(choice);
  const risk = riskFor(chapter.chapter_id, choice, globalIndex);
  const opener = [
    `${event.title}에서 서지훈은 ${label}.`,
    `${label}. ${event.title}의 공기가 짧게 흔들린다.`,
    `서지훈은 ${event.title} 앞에서 망설임을 줄이고 ${label}.`,
    `${event.title}의 낮은 틈을 고른 뒤, ${label}.`,
  ][globalIndex % 4];
  const middle = [
    `${reaction}`,
    `그 선택은 ${consequence.gain}을 남기지만, ${consequence.cost}도 함께 따라온다.`,
    `길은 열리지만 ${risk}이 완전히 사라지지는 않는다.`,
    `다음 장면으로 넘어가기 전, ${consequence.gain}과 ${consequence.cost}이 기록된다.`,
  ][(globalIndex + 1) % 4];
  choice.label = label;
  choice.preview = `${opener} ${middle}`;
  choice.gain_label = consequence.gain;
  choice.cost_label = consequence.cost;
  choice.risk_label = risk;
  Object.assign(choice, conditionLabels(choice));
}

function makeOutcomeEvent(chapter, event, choice, originalNextId, choiceIndex) {
  const tone = chapterTone[chapter.chapter_id];
  const idSuffix = choice.choice_id.toUpperCase().replace(/[^A-Z0-9]+/gu, "_").slice(0, 48);
  const outcomeId = `${event.event_id}_OUTCOME_${idSuffix}`;
  const consequence = effectSummary(choice);
  const risk = choice.risk_label ?? riskFor(chapter.chapter_id, choice, choiceIndex);
  return {
    event_id: outcomeId,
    event_type: "outcome",
    node_id: event.node_id,
    title: `${event.title}의 결과`,
    repeatable: false,
    once_per_run: true,
    priority: 0,
    conditions: [],
    presentation: event.presentation,
    text: {
      summary: `${choice.label} 이후의 짧은 결과.`,
      body: [
        `${choice.label}. 선택은 바로 길을 바꾸지는 않지만, ${consequence.gain}을 남기고 ${consequence.cost}을 기록한다.`,
        `${tone.name}의 압박은 여전히 가까이에 있다. 그래도 ${risk}을 의식한 덕분에 다음 행동의 이유가 분명해진다.`,
      ],
      carry_line: `${consequence.gain} / ${consequence.cost}`,
    },
    choices: [
      {
        choice_id: `${choice.choice_id}_continue`,
        label: "다음 장면으로 이동한다",
        conditions: [],
        preview: "방금 선택의 결과를 안고 다음 지점으로 이어 간다.",
        intent_tags: ["전진"],
        gain_label: "루트 지속",
        cost_label: "시간 1분",
        risk_label: "압박 유지",
        effects: [],
        next_event_id: originalNextId,
      },
    ],
    on_enter_effects: [],
    on_complete_effects: [],
    next_event_id: originalNextId,
  };
}

await fs.mkdir(outDir, { recursive: true });

const report = {
  generatedAt: new Date().toISOString(),
  changedChoices: 0,
  convertedSameNextEvents: 0,
  addedOutcomeEvents: 0,
  keptSameNextEvents: 0,
  chapters: {},
};

let globalIndex = 0;
let sameNextSeen = 0;

for (const slug of chapterSlugs) {
  const file = path.join(chapterDir, `${slug}.json`);
  const chapter = JSON.parse(await fs.readFile(file, "utf8"));
  const originalEvents = (chapter.events ?? []).filter((event) => !/_OUTCOME_/u.test(event.event_id));
  const nextEvents = [];
  const chapterReport = { choices: 0, convertedSameNextEvents: 0, addedOutcomeEvents: 0 };

  for (const event of originalEvents) {
    const choices = event.choices ?? [];
    for (const choice of choices) {
      const before = JSON.stringify({
        label: choice.label,
        preview: choice.preview,
        gain_label: choice.gain_label,
        cost_label: choice.cost_label,
        risk_label: choice.risk_label,
        condition_label: choice.condition_label,
        condition_hint: choice.condition_hint,
        current_label: choice.current_label,
      });
      rewriteChoice(chapter, event, choice, globalIndex);
      const after = JSON.stringify({
        label: choice.label,
        preview: choice.preview,
        gain_label: choice.gain_label,
        cost_label: choice.cost_label,
        risk_label: choice.risk_label,
        condition_label: choice.condition_label,
        condition_hint: choice.condition_hint,
        current_label: choice.current_label,
      });
      if (before !== after) report.changedChoices += 1;
      chapterReport.choices += 1;
      globalIndex += 1;
    }

    const nextIds = new Set(choices.map((choice) => choice.next_event_id ?? ""));
    const isSameNextMulti = choices.length > 1 && nextIds.size === 1 && [...nextIds][0];
    if (isSameNextMulti) {
      sameNextSeen += 1;
      if (sameNextSeen > maxSameNextMulti) {
        chapterReport.convertedSameNextEvents += 1;
        report.convertedSameNextEvents += 1;
        choices.forEach((choice, index) => {
          const originalNextId = choice.next_event_id;
          const outcome = makeOutcomeEvent(chapter, event, choice, originalNextId, index);
          choice.next_event_id = outcome.event_id;
          nextEvents.push(outcome);
          chapterReport.addedOutcomeEvents += 1;
          report.addedOutcomeEvents += 1;
        });
      } else {
        report.keptSameNextEvents += 1;
      }
    }

    nextEvents.push(event);
  }

  chapter.events = nextEvents;
  report.chapters[chapter.chapter_id] = chapterReport;
  await fs.writeFile(file, `${JSON.stringify(chapter, null, 2)}\n`, "utf8");
}

const jsonOut = path.join(outDir, "PART1_CONSERVATIVE_90_UPGRADE.json");
const mdOut = path.join(outDir, "PART1_CONSERVATIVE_90_UPGRADE.md");
await fs.writeFile(jsonOut, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await fs.writeFile(
  mdOut,
  [
    "# Part 1 Conservative 90 Upgrade",
    "",
    `- generatedAt: ${report.generatedAt}`,
    `- changedChoices: ${report.changedChoices}`,
    `- convertedSameNextEvents: ${report.convertedSameNextEvents}`,
    `- addedOutcomeEvents: ${report.addedOutcomeEvents}`,
    `- keptSameNextEvents: ${report.keptSameNextEvents}`,
    "",
    "## Notes",
    "",
    "- CH01~CH05 선택지 라벨, preview, gain/cost/risk 칩을 장면형 행동문과 플레이 판단형 칩으로 재작성했다.",
    "- 같은 next_event_id로 수렴하던 다중 선택 이벤트는 목표치 35개를 넘는 구간부터 짧은 outcome 이벤트로 분리했다.",
    "- outcome 이벤트는 기존 주요 이벤트 ID와 챕터 순서를 바꾸지 않고, 선택 결과를 한 장면 보여 준 뒤 원래 다음 이벤트로 이어진다.",
    "",
  ].join("\n"),
  "utf8",
);

console.log(JSON.stringify(report, null, 2));
