import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const chapterNumbers = [12, 13, 14, 15];
const chapterPaths = new Map(
  chapterNumbers.map((chapterNumber) => [
    chapterNumber,
    path.join(root, "private", "content", "data", "chapters", `ch${chapterNumber}.json`)
  ])
);
const chapters = new Map(
  [...chapterPaths].map(([chapterNumber, chapterPath]) => [
    chapterNumber,
    JSON.parse(fs.readFileSync(chapterPath, "utf8").replace(/^\uFEFF/u, ""))
  ])
);
const changes = [];

function same(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function mark(label) {
  changes.push(label);
}

function setValue(target, key, value, label) {
  if (same(target[key], value)) return;
  target[key] = value;
  mark(label);
}

function identitySnapshot(chapter) {
  return {
    chapter_id: chapter.chapter_id,
    objective_ids: (chapter.objectives ?? []).map((entry) => entry.objective_id),
    quest_track_ids: (chapter.quest_tracks ?? []).map((entry) => entry.quest_track_id),
    node_ids: (chapter.nodes ?? []).map((entry) => entry.node_id),
    node_event_ids: (chapter.nodes ?? []).map((entry) => [...(entry.event_ids ?? [])]),
    event_ids: (chapter.events ?? []).map((entry) => entry.event_id),
    choice_ids: (chapter.events ?? []).map((entry) => ({
      event_id: entry.event_id,
      choice_ids: (entry.choices ?? []).map((choice) => choice.choice_id)
    })),
    ending_ids: (chapter.ending_matrix ?? []).map((entry) => entry.ending_id)
  };
}

const identitiesBefore = new Map(
  [...chapters].map(([chapterNumber, chapter]) => [chapterNumber, identitySnapshot(chapter)])
);

function chapter(chapterNumber) {
  const found = chapters.get(chapterNumber);
  if (!found || found.chapter_id !== `CH${chapterNumber}`) {
    throw new Error(`Missing or mismatched chapter CH${chapterNumber}`);
  }
  return found;
}

function findEvent(chapterNumber, eventId) {
  const found = chapter(chapterNumber).events.find((entry) => entry.event_id === eventId);
  if (!found) throw new Error(`Missing CH${chapterNumber} event: ${eventId}`);
  return found;
}

function findChoice(chapterNumber, eventId, choiceId) {
  const targetEvent = findEvent(chapterNumber, eventId);
  const found = (targetEvent.choices ?? []).find((entry) => entry.choice_id === choiceId);
  if (!found) throw new Error(`Missing choice ${choiceId} in ${eventId}`);
  return found;
}

function ensureEffect(target, effect, label) {
  target.effects ??= [];
  const existing = target.effects.find(
    (entry) => entry.op === effect.op && entry.target === effect.target
  );
  if (existing) {
    setValue(existing, "value", effect.value, label);
    return;
  }
  target.effects.push(effect);
  mark(label);
}

function removeValue(target, key, label) {
  if (!(key in target)) return;
  delete target[key];
  mark(label);
}

function ensureWidget(targetEvent, widgetId, label) {
  targetEvent.presentation ??= {};
  targetEvent.presentation.widget_overrides ??= [];
  if (targetEvent.presentation.widget_overrides.includes(widgetId)) return;
  targetEvent.presentation.widget_overrides.push(widgetId);
  mark(label);
}

function ensureSpecialWidget(chapterNumber, widgetId) {
  const targetChapter = chapter(chapterNumber);
  targetChapter.ui_profile ??= {};
  targetChapter.ui_profile.special_widgets ??= [];
  if (targetChapter.ui_profile.special_widgets.includes(widgetId)) return;
  targetChapter.ui_profile.special_widgets.push(widgetId);
  mark(`CH${chapterNumber}:ui:${widgetId}`);
}

function updateChoice(chapterNumber, eventId, choiceId, definition) {
  const target = findChoice(chapterNumber, eventId, choiceId);
  for (const [key, value] of Object.entries(definition)) {
    if (key === "effects") {
      for (const effect of value) {
        ensureEffect(target, effect, `CH${chapterNumber}:${choiceId}:effect:${effect.op}:${effect.target}`);
      }
      continue;
    }
    setValue(target, key, value, `CH${chapterNumber}:${choiceId}:${key}`);
  }
}

function setEventNarrative(chapterNumber, eventId, { summary, dialogue, emphasis, carryLine }) {
  const targetEvent = findEvent(chapterNumber, eventId);
  const blocks = targetEvent.text?.scene_blocks ?? [];
  const dialogueBlock = blocks.find((entry) => entry.kind === "dialogue");
  if (!dialogueBlock) throw new Error(`Missing dialogue block in ${eventId}`);

  setValue(targetEvent.text, "summary", summary, `CH${chapterNumber}:${eventId}:summary`);
  setValue(dialogueBlock, "lines", dialogue, `CH${chapterNumber}:${eventId}:dialogue`);
  setValue(dialogueBlock, "emphasis", emphasis, `CH${chapterNumber}:${eventId}:emphasis`);
  setValue(targetEvent.text, "carry_line", carryLine, `CH${chapterNumber}:${eventId}:carry`);

  const narrationLines = blocks
    .filter((entry) => entry.kind !== "dialogue")
    .flatMap((entry) => entry.lines ?? []);
  const body = [
    summary,
    `${dialogueBlock.speaker_label}: ${dialogue.join(" ")}`,
    narrationLines.at(-1) ?? carryLine
  ];
  setValue(targetEvent.text, "body", body, `CH${chapterNumber}:${eventId}:body`);
}

function bindDialogueSpeakers(chapterNumber, speakerId, speakerLabel) {
  for (const targetEvent of chapter(chapterNumber).events) {
    for (const block of targetEvent.text?.scene_blocks ?? []) {
      if (block.kind !== "dialogue" || block.speaker_label !== speakerLabel) continue;
      setValue(block, "speaker_id", speakerId, `CH${chapterNumber}:${block.block_id}:speaker`);
    }
  }
}

function configureVisibleWidgets(chapterNumber, widgetIds) {
  for (const widgetId of widgetIds) ensureSpecialWidget(chapterNumber, widgetId);
  for (const targetEvent of chapter(chapterNumber).events) {
    if (!targetEvent.presentation?.widget_overrides) continue;
    if (!["choice", "combat", "result", "dialogue"].includes(targetEvent.event_type)) continue;
    for (const widgetId of widgetIds) {
      ensureWidget(targetEvent, widgetId, `CH${chapterNumber}:${targetEvent.event_id}:widget:${widgetId}`);
    }
  }
}

bindDialogueSpeakers(12, "npc_nam_suryeon", "남수련");
bindDialogueSpeakers(13, "npc_oh_gyeongtae", "오경태");
bindDialogueSpeakers(14, "npc_ahn_bogyeong", "안보경");
bindDialogueSpeakers(15, "npc_nam_suryeon", "남수련");

// CH12: the queue is the bias meter, while public evidence is the visible score-integrity counter.
const ch12Entry = findEvent(12, "EV_CH12_ENTRY");
ch12Entry.on_enter_effects ??= [];
ensureEffect(
  { effects: ch12Entry.on_enter_effects },
  { op: "set_value", target: "queue_pressure", value: 3 },
  "CH12:queue:init"
);
removeValue(ch12Entry, "effects", "CH12:entry:invalid-effects-removed");
configureVisibleWidgets(12, ["queue_pressure", "evidence_balance"]);
setEventNarrative(12, "EV_CH12_APPROACH", {
  summary:
    "호출 점수표의 재난 가중치가 특정 대피소만 위로 밀어 올린다. 빨리 줄을 줄일수록 편향 대기열은 커지고, 원점수를 공개할수록 현장 전력을 잃는다.",
  dialogue: [
    "점수가 높은 게 아니라 가중치를 먼저 받은 줄이야.",
    "지금 원점수를 열면 늦어지고, 닫으면 다음 냉동고 명단까지 이 편향이 넘어가."
  ],
  emphasis: "대기열 압력 3 · 원점수 공개 여부",
  carryLine: "남긴 대기열 압력과 공개 증거가 CH13의 냉동 슬롯 우선순위를 제한한다."
});
updateChoice(12, "EV_CH12_APPROACH", "ch12_approach_a", {
  label: "가중 점수 상위 줄부터 통과시킨다",
  preview: "당장 두 줄을 비우지만 편향 대기열과 희생 부담이 커져 CH13 슬롯 판정에 남는다.",
  conditions: [],
  gain_label: "대기열 즉시 처리",
  cost_label: "대기열 압력 +2",
  risk_label: "편향 점수 은폐",
  effects: [
    { op: "add_stat", target: "queue_pressure", value: 2 },
    { op: "add_stat", target: "p3.sacrifice_load", value: 1 },
    { op: "set_flag", target: "flag:p3.ch12_weighted_queue", value: true }
  ]
});
updateChoice(12, "EV_CH12_APPROACH", "ch12_approach_b", {
  label: "원점수와 재난 가중치를 공개 대조한다",
  preview: "현장 전력 한 칸을 써서 원점수를 복원하고 공개 증거를 남긴다.",
  conditions: ["power_router>=1"],
  condition_hint: "현장 전력 1칸이 있어야 원점수와 가중 점수를 동시에 대조할 수 있습니다.",
  gain_label: "공개 증거 +1",
  cost_label: "현장 전력 -1",
  risk_label: "대기열 처리 지연",
  effects: [
    { op: "add_stat", target: "p3.public_evidence", value: 1 },
    { op: "sub_stat", target: "power_router", value: 1 },
    { op: "add_stat", target: "p3.power_margin", value: 1 },
    { op: "set_flag", target: "flag:p3.ch12_raw_scores_open", value: true }
  ]
});
updateChoice(12, "EV_CH12_ACTION_A", "ch12_audit_1", {
  label: "원점수 기준으로 대기열을 다시 세운다",
  preview: "편향 대기열 두 칸을 줄이고 조작 전후 표를 공개 증거로 남긴다.",
  gain_label: "대기열 압력 -2 · 공개 증거 +1",
  cost_label: "현장 전력 -1",
  risk_label: "구조 속도 저하",
  effects: [
    { op: "sub_stat", target: "queue_pressure", value: 2 },
    { op: "add_stat", target: "p3.public_evidence", value: 1 },
    { op: "set_flag", target: "flag:p3.ch12_bias_exposed", value: true }
  ]
});
updateChoice(12, "EV_CH12_ACTION_A", "ch12_audit_2", {
  label: "현장 재량 점수로 컷을 덮어쓴다",
  preview: "사람은 빨리 움직이지만 편향 대기열 두 칸과 조작 책임이 다음 장에 남는다.",
  gain_label: "현장 처리 속도",
  cost_label: "대기열 압력 +2",
  risk_label: "점수 조작 기록",
  effects: [
    { op: "add_stat", target: "queue_pressure", value: 2 },
    { op: "set_flag", target: "flag:p3.ch12_score_override", value: true }
  ]
});
updateChoice(12, "EV_CH12_ACTION_B", "ch12_callsign_1", {
  label: "삭제 호출부호를 원점수표에 복원한다",
  preview: "편향 대기열 한 칸을 줄이고 삭제된 호출부호를 공개 증거로 되돌린다.",
  gain_label: "대기열 압력 -1 · 공개 증거 +1",
  cost_label: "현장 전력 -1",
  risk_label: "삭제 명단 노출",
  effects: [
    { op: "sub_stat", target: "queue_pressure", value: 1 },
    { op: "add_stat", target: "p3.public_evidence", value: 1 },
    { op: "set_flag", target: "flag:p3.ch12_callsign_restored", value: true }
  ]
});
updateChoice(12, "EV_CH12_ACTION_B", "ch12_callsign_2", {
  label: "새 호출부호로 누락자를 합친다",
  preview: "통신은 빨라지지만 누락자 한 줄이 가중 점수 아래로 사라진다.",
  gain_label: "통신 속도 확보",
  cost_label: "대기열 압력 +1",
  risk_label: "누락자 합산 처리",
  effects: [
    { op: "add_stat", target: "queue_pressure", value: 1 },
    { op: "set_flag", target: "flag:p3.ch12_callsign_merged", value: true }
  ]
});
updateChoice(12, "EV_CH12_BOSS", "ch12_boss_forward", {
  label: "조작 전후 점수표를 같은 화면에 고정한다",
  preview: "공개 증거 두 건과 전력 한 칸으로 편향을 증명하고 CH13에 원점수표를 넘긴다.",
  conditions: ["power_router>=1", "p3.public_evidence>=2"],
  condition_hint: "현장 전력 1칸과 공개 증거 2건이 있어야 조작 전후 점수표를 고정할 수 있습니다.",
  gain_label: "편향 공개 · 전력 여유 +1",
  cost_label: "현장 전력 -1",
  risk_label: "가중치 책임자 노출",
  effects: [{ op: "set_flag", target: "flag:p3.ch12_bias_exposed", value: true }]
});
updateChoice(12, "EV_CH12_BOSS", "ch12_boss_record", {
  label: "가중 점수표를 봉인한 채 대기열을 넘긴다",
  preview: "판정은 끝나지만 남은 대기열 압력과 점수 조작 의혹이 CH13 슬롯까지 따라간다.",
  conditions: [],
  gain_label: "즉시 판정",
  cost_label: "희생 부담 +1",
  risk_label: "편향 대기열 이월",
  effects: [{ op: "set_flag", target: "flag:p3.ch12_bias_carried", value: true }]
});

// CH13: contamination is repurposed as the visible thaw/temperature clock.
const ch13Entry = findEvent(13, "EV_CH13_ENTRY");
ch13Entry.on_enter_effects ??= [];
ensureEffect(
  { effects: ch13Entry.on_enter_effects },
  { op: "set_value", target: "contamination", value: 0 },
  "CH13:thaw:init"
);
removeValue(ch13Entry, "effects", "CH13:entry:invalid-effects-removed");
configureVisibleWidgets(13, ["contamination_meter", "field_actions_remaining", "evidence_balance"]);
setEventNarrative(13, "EV_CH13_ENTRY", {
  summary:
    "CH12에서 남긴 대기열 압력이 냉동 슬롯 우선순위로 복사돼 있다. 문을 여는 순간 해동 위험이 오르고, 현장 행동 두 번 안에 원본 증거와 생존자 중 무엇을 먼저 살릴지 고정해야 한다.",
  dialogue: [
    "온도는 기다려 주지 않아. 두 번 움직이면 봉인선이 녹아.",
    "원본을 살리면 환자가 늦고, 환자를 꺼내면 누가 순서를 바꿨는지 영영 못 밝혀."
  ],
  emphasis: "해동 위험 0 · 현장 행동 2 · CH12 대기열 이월",
  carryLine: "첫 접근에서 고른 원본 보존과 생존자 구조는 되돌릴 수 없고 CH15 판정에 남는다."
});
setEventNarrative(13, "EV_CH13_APPROACH", {
  summary:
    "해동 경보가 첫 칸을 켠다. 대기열 압력이 낮을 때만 봉인을 유지한 채 원본 슬롯을 꺼낼 수 있고, 구조를 택하면 증거 선반은 다시 얼릴 수 없다.",
  dialogue: [
    "하나만 먼저 열 수 있어.",
    "원본 슬롯을 빼면 환자가 식고, 환자를 꺼내면 슬롯 라벨이 물에 번져."
  ],
  emphasis: "돌이킬 수 없는 원본 보존 대 생존자 구조",
  carryLine: "선택한 봉인 또는 구조 플래그가 이후 냉동 선반 조작과 최종 판정을 제한한다."
});
updateChoice(13, "EV_CH13_APPROACH", "ch13_approach_a", {
  label: "원본 증거 슬롯의 봉인을 유지한다",
  preview: "CH12 대기열 압력이 4 이하일 때 원본을 먼저 빼고 해동 위험 한 칸을 감수한다.",
  conditions: ["queue_pressure<=4"],
  condition_hint: "CH12에서 이월된 대기열 압력이 4 이하여야 원본 슬롯을 먼저 분리할 수 있습니다.",
  gain_label: "공개 증거 +1",
  cost_label: "해동 위험 +1",
  risk_label: "생존자 구조 지연",
  effects: [
    { op: "set_flag", target: "flag:p3.ch13_evidence_locked", value: true },
    { op: "add_stat", target: "p3.public_evidence", value: 1 },
    { op: "add_stat", target: "contamination", value: 1 }
  ]
});
updateChoice(13, "EV_CH13_APPROACH", "ch13_approach_b", {
  label: "봉인을 깨고 생존자를 먼저 꺼낸다",
  preview: "누구나 선택할 수 있는 구조 경로다. 의료 여유를 얻지만 해동 위험과 희생 부담이 함께 오른다.",
  conditions: [],
  gain_label: "의료 예비 +1",
  cost_label: "해동 위험 +2",
  risk_label: "원본 봉인 상실",
  effects: [
    { op: "set_flag", target: "flag:p3.ch13_survivor_rescued", value: true },
    { op: "add_stat", target: "p3.medical_reserve", value: 1 },
    { op: "add_stat", target: "contamination", value: 2 },
    { op: "add_stat", target: "p3.sacrifice_load", value: 1 }
  ]
});
updateChoice(13, "EV_CH13_ACTION_A", "ch13_freezer_1", {
  label: "봉인 슬롯을 저온 스캐너로 검증한다",
  preview: "원본 보존을 선택했고 해동 위험이 2 이하일 때만 증거 해시를 남길 수 있다.",
  conditions: [
    "power_router>=1",
    "contamination<=2",
    "flag:p3.ch13_evidence_locked"
  ],
  condition_hint: "원본 봉인, 현장 전력 1칸, 해동 위험 2 이하가 모두 필요합니다.",
  gain_label: "공개 증거 +1 · 전력 여유 +1",
  cost_label: "현장 전력 -1 · 해동 위험 +1",
  risk_label: "구조 시간 소진",
  effects: [
    { op: "add_stat", target: "p3.public_evidence", value: 1 },
    { op: "add_stat", target: "contamination", value: 1 }
  ]
});
updateChoice(13, "EV_CH13_ACTION_A", "ch13_freezer_2", {
  label: "녹기 전에 환자 약품부터 꺼낸다",
  preview: "언제나 가능한 구조 경로지만 원본 라벨이 녹고 해동 위험 두 칸이 오른다.",
  conditions: [],
  gain_label: "의료 예비 +1",
  cost_label: "해동 위험 +2",
  risk_label: "원본 라벨 손실",
  effects: [
    { op: "add_stat", target: "p3.medical_reserve", value: 1 },
    { op: "add_stat", target: "contamination", value: 2 },
    { op: "set_flag", target: "flag:p3.ch13_survivor_rescued", value: true }
  ]
});
updateChoice(13, "EV_CH13_ACTION_B", "ch13_slots_1", {
  label: "원본 슬롯을 냉각 전력선에 고정한다",
  preview: "봉인 경로와 전력이 남았을 때 원본을 지키고 해동 위험을 한 칸만 올린다.",
  conditions: ["power_router>=1", "flag:p3.ch13_evidence_locked"],
  condition_hint: "원본 봉인 선택과 현장 전력 1칸이 필요합니다.",
  gain_label: "공개 증거 +1 · 전력 여유 +1",
  cost_label: "현장 전력 -1 · 해동 위험 +1",
  risk_label: "구조 슬롯 축소",
  effects: [
    { op: "add_stat", target: "p3.public_evidence", value: 1 },
    { op: "add_stat", target: "contamination", value: 1 }
  ]
});
updateChoice(13, "EV_CH13_ACTION_B", "ch13_slots_2", {
  label: "구조 들것에 냉각 슬롯을 양보한다",
  preview: "환자는 살아나지만 증거 선반이 해동되고 희생 부담이 실제 이름으로 남는다.",
  conditions: [],
  gain_label: "의료 예비 +1",
  cost_label: "해동 위험 +2 · 희생 부담 +1",
  risk_label: "증거 선반 해동",
  effects: [
    { op: "add_stat", target: "p3.medical_reserve", value: 1 },
    { op: "add_stat", target: "contamination", value: 2 },
    { op: "set_flag", target: "flag:p3.ch13_survivor_rescued", value: true }
  ]
});
updateChoice(13, "EV_CH13_BOSS", "ch13_boss_forward", {
  label: "해동 경보 전에 원본 해시를 송출한다",
  preview: "해동 위험 4 이하와 전력 한 칸으로 원본을 증명하고 전력 여유를 남긴다.",
  conditions: ["power_router>=1", "contamination<=4"],
  condition_hint: "현장 전력 1칸과 해동 위험 4 이하가 필요합니다.",
  gain_label: "공개 증거 +1 · 전력 여유 +1",
  cost_label: "현장 전력 -1",
  risk_label: "구조 종료",
  effects: [
    { op: "add_stat", target: "p3.public_evidence", value: 1 },
    { op: "set_flag", target: "flag:p3.ch13_archive_preserved", value: true }
  ]
});
updateChoice(13, "EV_CH13_BOSS", "ch13_boss_record", {
  label: "원본을 포기하고 마지막 환자를 운반한다",
  preview: "전력이 없어도 끝낼 수 있다. 의료 예비를 얻지만 원본 증거 손실과 희생 부담을 받아들인다.",
  conditions: [],
  gain_label: "의료 예비 +1",
  cost_label: "희생 부담 +1",
  risk_label: "원본 증거 소실",
  effects: [
    { op: "add_stat", target: "p3.medical_reserve", value: 1 },
    { op: "set_flag", target: "flag:p3.ch13_archive_abandoned", value: true }
  ]
});

// CH14: power margin and sacrifice load are the visible grid-triage ledger.
configureVisibleWidgets(14, ["power_router", "sacrifice_state", "contamination_meter"]);
setEventNarrative(14, "EV_CH14_APPROACH", {
  summary:
    "CH13의 해동 열이 변전소 부하로 넘어왔다. 병상, 냉동 증거고, 통신 중 두 회선만 살릴 수 있고 꺼진 회선 옆에는 실제 잔류자의 이름이 붙는다.",
  dialogue: [
    "전력표가 아니라 사람표로 봐.",
    "어느 스위치를 올리든 다른 방에서는 누군가 손으로 호흡기를 돌려야 해."
  ],
  emphasis: "전력 여유 대 희생 부담 · 해동 열 이월",
  carryLine: "살린 회선과 어둠에 남긴 인원이 CH15의 대피·중계 결말 조건으로 누적된다."
});
updateChoice(14, "EV_CH14_APPROACH", "ch14_approach_a", {
  label: "응급 병상과 증거 냉동고를 같은 회선에 묶는다",
  preview: "전력 한 칸으로 두 회선을 살리고 전력 여유를 남기지만 통신 복도가 어두워진다.",
  conditions: ["power_router>=1"],
  condition_hint: "현장 전력 1칸이 있어야 병상과 냉동고를 동시에 묶을 수 있습니다.",
  gain_label: "전력 여유 +1",
  cost_label: "현장 전력 -1",
  risk_label: "통신 복도 정전",
  effects: [
    { op: "sub_stat", target: "power_router", value: 1 },
    { op: "add_stat", target: "p3.power_margin", value: 1 },
    { op: "set_flag", target: "flag:p3.ch14_clinic_archive_grid", value: true }
  ]
});
updateChoice(14, "EV_CH14_APPROACH", "ch14_approach_b", {
  label: "통신 복도를 살리고 병상을 수동 호흡으로 돌린다",
  preview: "전력 없이도 진행하지만 의료진 한 조가 스위치 옆에 남아 희생 부담을 떠안는다.",
  conditions: [],
  gain_label: "중계선 유지",
  cost_label: "희생 부담 +1",
  risk_label: "병상 수동 전환",
  effects: [
    { op: "add_stat", target: "p3.sacrifice_load", value: 1 },
    { op: "set_flag", target: "flag:p3.ch14_relay_over_clinic", value: true }
  ]
});
updateChoice(14, "EV_CH14_ACTION_A", "ch14_breaker_1", {
  label: "응급 병상 차단기를 먼저 올린다",
  preview: "전력 한 칸을 써서 병상을 살리고 전력 여유를 기록한다.",
  gain_label: "전력 여유 +1",
  cost_label: "현장 전력 -1",
  risk_label: "증거고 냉각 지연",
  effects: [{ op: "set_flag", target: "flag:p3.ch14_clinic_powered", value: true }]
});
updateChoice(14, "EV_CH14_ACTION_A", "ch14_breaker_2", {
  label: "병상을 수동 호흡으로 전환한다",
  preview: "전력을 아끼는 대신 안보경 조가 스위치 옆에 남아 희생 부담을 받는다.",
  gain_label: "전력 보존",
  cost_label: "희생 부담 +1",
  risk_label: "의료진 잔류",
  effects: [{ op: "set_flag", target: "flag:p3.ch14_clinic_manual", value: true }]
});
updateChoice(14, "EV_CH14_ACTION_B", "ch14_lines_1", {
  label: "증거 냉동고 라인을 통신선과 분리한다",
  preview: "전력 한 칸으로 증거와 중계를 분리해 전력 여유를 만든다.",
  gain_label: "전력 여유 +1",
  cost_label: "현장 전력 -1",
  risk_label: "복도 조명 차단",
  effects: [{ op: "set_flag", target: "flag:p3.ch14_archive_powered", value: true }]
});
updateChoice(14, "EV_CH14_ACTION_B", "ch14_lines_2", {
  label: "증거 냉동고를 끄고 통신선을 살린다",
  preview: "전력은 남지만 CH13에서 지킨 원본과 잔류 인력의 희생 비용이 함께 커진다.",
  gain_label: "중계선 유지",
  cost_label: "희생 부담 +1",
  risk_label: "냉동 증거 해동",
  effects: [{ op: "set_flag", target: "flag:p3.ch14_archive_dark", value: true }]
});
setEventNarrative(14, "EV_CH14_BOSS", {
  summary:
    "마지막 차단기는 자동으로 넘어가지 않는다. 전력 여유를 투입해 두 회선을 살리거나, 누가 어둠에 남는지 이름을 읽고 수동 전환해야 한다.",
  dialogue: [
    "켜진 방 숫자만 세지 마.",
    "꺼진 쪽에 남는 이름까지 읽고 스위치를 내려."
  ],
  emphasis: "살린 회선 · 꺼진 회선 · 잔류자 이름",
  carryLine: "전력 여유와 희생 부담이 CH15 봉인 중계선의 세 결말 경로를 직접 제한한다."
});

// CH15: convert the finale from a local choice into an accumulated CH11-CH14 payoff.
configureVisibleWidgets(15, [
  "case_integrity",
  "queue_pressure",
  "contamination_meter",
  "power_router",
  "sacrifice_state"
]);
setEventNarrative(15, "EV_CH15_ENTRY", {
  summary:
    "CH11의 조사 기록, CH12의 편향 대기열, CH13의 해동 선택, CH14의 정전 명단이 한 장의 봉인 인수표로 합쳐진다. 마지막 중계선은 누적한 증거·전력·희생으로만 열린다.",
  dialogue: [
    "이번 표는 여기서 만든 게 아니야.",
    "우리가 앞의 네 장에서 누구를 세우고 누구를 늦췄는지가 전부 이 순번이 됐어."
  ],
  emphasis: "CH11-14 누적 판정 · 세 결말 경로",
  carryLine: "봉인 중계선은 누적 증거, 전력 여유, 의료 예비, 희생 부담을 결말 조건으로 회수한다."
});
setEventNarrative(15, "EV_CH15_APPROACH", {
  summary:
    "공개 증거가 충분하면 편향 순번을 감사선으로 되돌릴 수 있다. 그렇지 않으면 의료 예비와 잔류 인력으로 사람을 먼저 넘기는 구조선을 택해야 한다.",
  dialogue: [
    "증거가 있으면 순번을 뒤집을 수 있어.",
    "없다면 우리가 남아서 사람부터 넘기는 수밖에 없어."
  ],
  emphasis: "공개 증거 2 · 의료 예비 · 희생 부담",
  carryLine: "감사 회수와 구조 회수 중 하나가 봉인 앵커와 보스 판정에 이어진다."
});
updateChoice(15, "EV_CH15_APPROACH", "ch15_approach_a", {
  label: "CH12 조작 전후표로 대피 순번을 재심한다",
  preview: "공개 증거 두 건으로 편향 순번을 뒤집고 감사 결말의 접근권을 얻는다.",
  conditions: ["p3.public_evidence>=2"],
  condition_hint: "CH11-13에서 누적한 공개 증거 2건이 필요합니다.",
  gain_label: "접근권 +1",
  cost_label: "대기열 압력 +1",
  risk_label: "책임자 공개",
  effects: [
    { op: "add_stat", target: "p3.route_access", value: 1 },
    { op: "set_flag", target: "flag:p3.ch15_audit_callback", value: true }
  ]
});
updateChoice(15, "EV_CH15_APPROACH", "ch15_approach_b", {
  label: "CH13 구조 명단과 의료 예비로 사람부터 넘긴다",
  preview: "증거가 부족해도 진행할 수 있다. 의료 예비를 얻지만 잔류자의 희생 부담이 커진다.",
  conditions: [],
  gain_label: "의료 예비 +1",
  cost_label: "희생 부담 +1",
  risk_label: "편향 순번 유지",
  effects: [
    { op: "add_stat", target: "p3.medical_reserve", value: 1 },
    { op: "add_stat", target: "p3.sacrifice_load", value: 1 },
    { op: "set_flag", target: "flag:p3.ch15_rescue_callback", value: true }
  ]
});
updateChoice(15, "EV_CH15_ANCHOR", "ch15_anchor_hold", {
  label: "CH14 전력 여유로 봉인 송신기를 고정한다",
  preview: "전력 여유 두 칸이 있을 때 송신기를 유지하고 감사 접근권을 한 칸 더 얻는다.",
  conditions: ["p3.power_margin>=2"],
  condition_hint: "CH11-14에서 누적한 전력 여유 2칸이 필요합니다.",
  gain_label: "접근권 +1",
  cost_label: "전력 여유 조건",
  risk_label: "송신기 집중",
  effects: [
    { op: "add_stat", target: "p3.route_access", value: 1 },
    { op: "set_flag", target: "flag:p3.ch15_power_callback", value: true }
  ]
});
updateChoice(15, "EV_CH15_ANCHOR", "ch15_anchor_people", {
  label: "CH14 잔류조가 사람 손으로 중계를 잇는다",
  preview: "전력이 부족해도 진행하지만 의료 예비와 희생 부담이 함께 늘어난다.",
  conditions: [],
  gain_label: "의료 예비 +1",
  cost_label: "희생 부담 +1",
  risk_label: "잔류조 고정",
  effects: [
    { op: "add_stat", target: "p3.medical_reserve", value: 1 },
    { op: "add_stat", target: "p3.sacrifice_load", value: 1 },
    { op: "set_flag", target: "flag:p3.ch15_human_relay", value: true }
  ]
});
updateChoice(15, "EV_CH15_BOSS", "ch15_boss_forward", {
  label: "누적 접근권과 전력으로 봉인 절차를 통과한다",
  preview: "접근권 2, 전력 여유 2, 현장 전력 1을 모아 감사 가능한 통과 기록을 만든다.",
  conditions: ["power_router>=1", "p3.route_access>=2", "p3.power_margin>=2"],
  condition_hint: "현장 전력 1칸, 누적 접근권 2, 전력 여유 2가 필요합니다.",
  gain_label: "감사 통과 · 전력 여유 +1",
  cost_label: "현장 전력 -1",
  risk_label: "구조 범위 축소",
  effects: [{ op: "set_flag", target: "flag:p3.ch15_audit_payoff", value: true }]
});
updateChoice(15, "EV_CH15_BOSS", "ch15_boss_record", {
  label: "의료 예비와 잔류조로 기록을 직접 운반한다",
  preview: "항상 가능한 구조 결말 경로다. 기록과 사람은 이어지지만 희생 부담이 한 칸 더 남는다.",
  conditions: [],
  gain_label: "의료 예비 +1 · 공개 증거 +1",
  cost_label: "희생 부담 +1",
  risk_label: "잔류조 미복귀",
  effects: [
    { op: "add_stat", target: "p3.medical_reserve", value: 1 },
    { op: "set_flag", target: "flag:p3.ch15_rescue_payoff", value: true }
  ]
});
updateChoice(15, "EV_CH15_BOSS", "ch15_boss_reveal", {
  label: "증거·전력·희생 명단을 함께 공개한다",
  preview: "누적 공개 증거와 전력 여유, 희생 부담을 모두 이름으로 남겨 봉인 로그 원본을 연다.",
  conditions: [
    "route.current=evidence_lane",
    "p3.public_evidence>=2",
    "p3.power_margin>=2",
    "p3.sacrifice_load>=2",
    "power_router>=1"
  ],
  condition_hint: "증거 노선, 공개 증거 2, 전력 여유 2, 희생 부담 2, 현장 전력 1이 필요합니다.",
  gain_label: "봉인 원본 공개",
  cost_label: "현장 전력 -1 · 희생 부담 +1",
  risk_label: "모든 잔류자 실명 공개",
  effects: [{ op: "set_flag", target: "flag:p3.ch15_full_payoff", value: true }]
});

const endingCopy = new Map([
  [
    "P3_END_CERTIFIED_PASSAGE",
    {
      summary:
        "CH11의 조사선과 CH12의 원점수표, CH14의 전력 여유를 한 봉인에 묶어 감사 가능한 통과 기록을 남겼다.",
      hint: "공개 증거를 접근권으로 바꾸고 전력 여유를 끝까지 보존한다."
    }
  ],
  [
    "P3_END_PUBLIC_BREACH",
    {
      summary:
        "편향 점수와 녹아 버린 슬롯, 어둠에 남은 사람의 이름을 함께 공개해 봉인 자체를 책임 기록으로 바꿨다.",
      hint: "공개 증거를 쌓되 현장 행동 하나 이상을 끝내지 못한 비용을 받아들인다."
    }
  ],
  [
    "P3_END_COLD_MERCY",
    {
      summary:
        "CH13에서 살린 환자와 의료 예비를 먼저 넘겼지만 원본 기록과 구조 범위 일부는 차가운 복도에 남았다.",
      hint: "의료 예비를 쌓고 완전한 대피보다 생존 우선 인수를 선택한다."
    }
  ],
  [
    "P3_END_SEALED_RELAY",
    {
      summary:
        "CH14에서 남긴 전력 여유로 대피와 인수를 모두 마친 뒤 마지막 중계선을 봉인된 구조선으로 넘겼다.",
      hint: "대피와 인수를 모두 끝내고 전력 여유 두 칸을 지킨다."
    }
  ],
  [
    "P3_END_SACRIFICE_CORRIDOR",
    {
      summary:
        "증거는 공개됐지만 그 증거를 운반한 잔류조의 이름이 희생 회랑 벽에 남아 P3의 모든 비용을 증언했다.",
      hint: "대피와 인수를 마치고 희생 부담을 감당한 채 공개 노선을 고정한다."
    }
  ]
]);
for (const ending of chapter(15).ending_matrix ?? []) {
  const copy = endingCopy.get(ending.ending_id);
  if (!copy) throw new Error(`Unknown CH15 ending: ${ending.ending_id}`);
  setValue(ending, "summary", copy.summary, `CH15:${ending.ending_id}:summary`);
  setValue(ending, "hint", copy.hint, `CH15:${ending.ending_id}:hint`);
}

for (const [chapterNumber, targetChapter] of chapters) {
  const after = identitySnapshot(targetChapter);
  if (!same(identitiesBefore.get(chapterNumber), after)) {
    throw new Error(`Identity/order drift detected in CH${chapterNumber}`);
  }
}

for (const [chapterNumber, targetChapter] of chapters) {
  const chapterPath = chapterPaths.get(chapterNumber);
  const next = `${JSON.stringify(targetChapter, null, 2)}\n`;
  const current = fs.readFileSync(chapterPath, "utf8");
  if (current === next) continue;
  fs.writeFileSync(chapterPath, next, "utf8");
}

console.log(
  JSON.stringify(
    {
      schema: "donggrol.part3_wave12_closeout_hardener.v1",
      changed: changes.length,
      changes,
      preserved: {
        chapter_ids: true,
        objective_ids_and_order: true,
        quest_track_ids_and_order: true,
        node_ids_and_event_order: true,
        event_ids_and_order: true,
        choice_ids_and_order: true,
        ending_ids_and_order: true,
        ch11_untouched: true
      },
      human_evidence_changed: false,
      release_state_changed: false
    },
    null,
    2
  )
);
