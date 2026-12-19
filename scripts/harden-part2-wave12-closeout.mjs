import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const chapterDir = path.join(root, "private", "content", "data", "chapters");
const chapterIds = ["CH07", "CH08", "CH09", "CH10"];
const chapters = Object.fromEntries(
  chapterIds.map((chapterId) => {
    const filePath = path.join(chapterDir, `${chapterId.toLowerCase()}.json`);
    return [chapterId, { filePath, value: JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, "")) }];
  })
);
const changes = [];

const expectedEventOrder = {
  CH07: [
    "EV_CH07_ENTRY", "EV_CH07_ROUTE", "EV_CH07_ROUTE_OFFICIAL", "EV_CH07_ROUTE_BROKER",
    "EV_CH07_ROUTE_WITNESS", "EV_CH07_APPROACH", "EV_CH07_ANCHOR", "EV_CH07_FIELD_HUB",
    "EV_CH07_ACTION_A", "EV_CH07_ACTION_B", "EV_CH07_SCAVENGE", "EV_CH07_PREP",
    "EV_CH07_BOSS", "EV_CH07_RESULT", "EV_CH07_RESULT_OFFICIAL", "EV_CH07_RESULT_BROKER",
    "EV_CH07_RESULT_WITNESS"
  ],
  CH08: [
    "EV_CH08_ENTRY", "EV_CH08_ROUTE", "EV_CH08_ROUTE_OFFICIAL", "EV_CH08_ROUTE_BROKER",
    "EV_CH08_ROUTE_WITNESS", "EV_CH08_APPROACH", "EV_CH08_ANCHOR", "EV_CH08_FIELD_HUB",
    "EV_CH08_ACTION_A", "EV_CH08_ACTION_B", "EV_CH08_SCAVENGE", "EV_CH08_PREP",
    "EV_CH08_BOSS", "EV_CH08_RESULT", "EV_CH08_RESULT_OFFICIAL", "EV_CH08_RESULT_BROKER",
    "EV_CH08_RESULT_WITNESS"
  ],
  CH09: [
    "EV_CH09_ENTRY", "EV_CH09_ROUTE", "EV_CH09_ROUTE_OFFICIAL", "EV_CH09_ROUTE_BROKER",
    "EV_CH09_ROUTE_WITNESS", "EV_CH09_APPROACH", "EV_CH09_ANCHOR", "EV_CH09_FIELD_HUB",
    "EV_CH09_ACTION_A", "EV_CH09_ACTION_B", "EV_CH09_SCAVENGE", "EV_CH09_PREP",
    "EV_CH09_BOSS", "EV_CH09_RESULT", "EV_CH09_RESULT_OFFICIAL", "EV_CH09_RESULT_BROKER",
    "EV_CH09_RESULT_WITNESS"
  ],
  CH10: [
    "EV_CH10_ENTRY", "EV_CH10_ROUTE", "EV_CH10_ROUTE_OFFICIAL", "EV_CH10_ROUTE_BROKER",
    "EV_CH10_ROUTE_WITNESS", "EV_CH10_APPROACH", "EV_CH10_ANCHOR", "EV_CH10_FIELD_HUB",
    "EV_CH10_ACTION_A", "EV_CH10_ACTION_B", "EV_CH10_SCAVENGE", "EV_CH10_PREP",
    "EV_CH10_BOSS", "EV_CH10_RESULT", "EV_CH10_RESULT_OFFICIAL", "EV_CH10_RESULT_BROKER",
    "EV_CH10_RESULT_WITNESS"
  ]
};

const expectedChoiceOrder = {
  CH07: [
    "ch07_entry_go", "ch07_route_official", "ch07_route_official_emergency", "ch07_route_broker",
    "ch07_route_broker_emergency", "ch07_route_witness", "ch07_official_advance", "ch07_broker_advance",
    "ch07_witness_advance", "ch07_approach_a", "ch07_approach_b", "ch07_anchor_hold",
    "ch07_anchor_people", "ch07_field_a", "ch07_field_b", "ch07_scavenge", "ch07_prep",
    "ch07_roster_1", "ch07_roster_2", "ch07_escort_1", "ch07_escort_2", "ch07_scavenge_take",
    "ch07_prep_1", "ch07_prep_2", "ch07_boss_forward", "ch07_boss_record", "ch07_result_official",
    "ch07_result_broker", "ch07_result_witness", "ch07_close_official", "ch07_close_broker",
    "ch07_close_witness"
  ],
  CH08: [
    "ch08_entry_go", "ch08_route_official", "ch08_route_official_emergency", "ch08_route_broker",
    "ch08_route_broker_emergency", "ch08_route_witness", "ch08_official_advance", "ch08_broker_advance",
    "ch08_witness_advance", "ch08_approach_a", "ch08_approach_b", "ch08_anchor_hold",
    "ch08_anchor_people", "ch08_field_a", "ch08_field_b", "ch08_scavenge", "ch08_prep",
    "ch08_ledger_1", "ch08_ledger_2", "ch08_passes_1", "ch08_passes_2", "ch08_scavenge_take",
    "ch08_prep_1", "ch08_prep_2", "ch08_boss_forward", "ch08_boss_record", "ch08_result_official",
    "ch08_result_broker", "ch08_result_witness", "ch08_close_official", "ch08_close_broker",
    "ch08_close_witness"
  ],
  CH09: [
    "ch09_entry_go", "ch09_route_official", "ch09_route_official_emergency", "ch09_route_broker",
    "ch09_route_broker_emergency", "ch09_route_witness", "ch09_official_advance", "ch09_broker_advance",
    "ch09_witness_advance", "ch09_approach_a", "ch09_approach_b", "ch09_anchor_hold",
    "ch09_anchor_people", "ch09_field_a", "ch09_field_b", "ch09_scavenge", "ch09_prep",
    "ch09_manifest_1", "ch09_manifest_2", "ch09_supply_1", "ch09_supply_2", "ch09_scavenge_take",
    "ch09_prep_1", "ch09_prep_2", "ch09_boss_forward", "ch09_boss_record", "ch09_result_official",
    "ch09_result_broker", "ch09_result_witness", "ch09_close_official", "ch09_close_broker",
    "ch09_close_witness"
  ],
  CH10: [
    "ch10_entry_balanced", "ch10_entry_manifest_only", "ch10_entry_supply_only", "ch10_entry_unprepared",
    "ch10_route_official", "ch10_route_official_emergency", "ch10_route_broker",
    "ch10_route_broker_emergency", "ch10_route_witness", "ch10_official_advance", "ch10_broker_advance",
    "ch10_witness_advance", "ch10_approach_a", "ch10_approach_b", "ch10_anchor_hold",
    "ch10_anchor_people", "ch10_field_a", "ch10_field_b", "ch10_scavenge", "ch10_prep",
    "ch10_notice_1", "ch10_notice_2", "ch10_lifeline_1", "ch10_lifeline_2", "ch10_scavenge_take",
    "ch10_prep_1", "ch10_prep_2", "ch10_boss_forward", "ch10_boss_record", "ch10_boss_broker",
    "ch10_result_official", "ch10_result_broker", "ch10_result_witness", "ch10_close_official_convoy",
    "ch10_close_official_seizure", "ch10_close_official_sunken", "ch10_close_broker_red",
    "ch10_close_broker_sunken", "ch10_close_witness_ferry", "ch10_close_witness_sunken"
  ]
};

function same(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function mark(chapterId, label) {
  changes.push(`${chapterId}:${label}`);
}

function setValue(chapterId, target, key, value, label) {
  if (same(target[key], value)) return;
  target[key] = value;
  mark(chapterId, label);
}

function chapter(chapterId) {
  return chapters[chapterId].value;
}

function findEvent(chapterId, eventId) {
  const found = chapter(chapterId).events.find((event) => event.event_id === eventId);
  if (!found) throw new Error(`Missing owned event ${eventId}`);
  return found;
}

function findChoice(chapterId, eventId, choiceId) {
  const event = findEvent(chapterId, eventId);
  const found = event.choices?.find((choice) => choice.choice_id === choiceId);
  if (!found) throw new Error(`Missing owned choice ${choiceId} in ${eventId}`);
  return found;
}

function assertFrozenOrder(chapterId) {
  const currentEvents = chapter(chapterId).events.map((event) => event.event_id);
  const currentChoices = chapter(chapterId).events.flatMap((event) =>
    (event.choices ?? []).map((choice) => choice.choice_id)
  );
  if (!same(currentEvents, expectedEventOrder[chapterId])) {
    throw new Error(`Refusing ${chapterId}: event ID/order drift`);
  }
  if (!same(currentChoices, expectedChoiceOrder[chapterId])) {
    throw new Error(`Refusing ${chapterId}: choice ID/order drift`);
  }
}

function setEffects(chapterId, eventId, choiceId, effects, label) {
  setValue(chapterId, findChoice(chapterId, eventId, choiceId), "effects", effects, label);
}

function setChoice(chapterId, eventId, choiceId, definition) {
  const target = findChoice(chapterId, eventId, choiceId);
  for (const [key, value] of Object.entries(definition)) {
    setValue(chapterId, target, key, value, `${eventId}/${choiceId}:${key}`);
  }
}

function prependWidget(chapterId, target, widgetId, label) {
  const widgets = target.presentation?.widget_overrides ?? target.special_widgets;
  if (!Array.isArray(widgets)) throw new Error(`Missing widget list for ${chapterId}:${label}`);
  setValue(chapterId, target.presentation ?? target, target.presentation ? "widget_overrides" : "special_widgets", [
    widgetId,
    ...widgets.filter((entry) => entry !== widgetId)
  ], label);
}

function dialogueBlock(chapterId, eventId) {
  const blocks = findEvent(chapterId, eventId).text?.scene_blocks?.filter((block) => block.kind === "dialogue") ?? [];
  if (blocks.length !== 1) throw new Error(`Expected one dialogue block in ${eventId}; found ${blocks.length}`);
  return blocks[0];
}

function syncBody(chapterId, eventId) {
  const event = findEvent(chapterId, eventId);
  const body = event.text.scene_blocks.flatMap((block) => {
    if (block.kind === "dialogue") return [`${block.speaker_label}: ${block.lines.join(" ")}`];
    return block.lines;
  });
  setValue(chapterId, event.text, "body", body, `${eventId}:body`);
}

function setSpeaker(chapterId, eventId, speakerId, speakerLabel, lines = null, emphasis = null) {
  const block = dialogueBlock(chapterId, eventId);
  setValue(chapterId, block, "speaker_id", speakerId, `${eventId}:speaker-id`);
  setValue(chapterId, block, "speaker_label", speakerLabel, `${eventId}:speaker-label`);
  if (lines) setValue(chapterId, block, "lines", lines, `${eventId}:dialogue`);
  if (emphasis) setValue(chapterId, block, "emphasis", emphasis, `${eventId}:emphasis`);
  syncBody(chapterId, eventId);
}

function setReceipt(chapterId, eventId, choiceId, target) {
  const choice = findChoice(chapterId, eventId, choiceId);
  const effects = (choice.effects ?? []).filter(
    (effect) => !(effect.op === "set_flag" && String(effect.target).startsWith("flag:p2.ch0"))
  );
  effects.push({ op: "set_flag", target, value: true });
  setValue(chapterId, choice, "effects", effects, `${eventId}/${choiceId}:receipt`);
}

for (const chapterId of chapterIds) assertFrozenOrder(chapterId);

// CH07: pursuit pressure now changes the scene cadence and the boss route.
const ch07Entry = findEvent("CH07", "EV_CH07_ENTRY");
setValue(
  "CH07",
  ch07Entry.text,
  "summary",
  "적색 경광등이 한 번 돌 때마다 추적 지수가 오른다. 명단, 호송, 증언 중 하나를 붙들되 추적 지수가 4에 닿기 전에 회랑의 박자를 끊어야 한다.",
  "entry:pursuit-deadline"
);
setSpeaker(
  "CH07",
  "EV_CH07_ENTRY",
  "npc_jung_noah",
  "정노아",
  ["추적등이 네 번 돌면 정면 돌파는 닫혀.", "명단을 지킬지, 사람을 옮길지, 마지막 증언을 붙들지 달리면서 정해."],
  "추적 지수 4에서 정면 돌파 폐쇄"
);

const ch07Approach = findEvent("CH07", "EV_CH07_APPROACH");
setValue(
  "CH07",
  ch07Approach.text,
  "summary",
  "회랑의 발소리를 끊어 추적 지수를 낮출지, 호송차 사이를 전력 질주해 도장을 확보할지 정한다. 선택은 보스 진입 리듬을 바꾼다.",
  "approach:summary"
);
setValue(
  "CH07",
  ch07Approach.text,
  "carry_line",
  "낮춘 추적 지수는 조용한 정면 돌파를, 높아진 추적 지수는 기록 탈출전을 연다.",
  "approach:carry-line"
);
setSpeaker(
  "CH07",
  "EV_CH07_APPROACH",
  "npc_jung_noah",
  "정노아",
  ["셔터를 내리면 발소리는 끊기지만 뒤줄이 막혀.", "달리면 도장은 건지지만 추적등이 한 번 더 돈다."],
  "은폐: 추적 -1 / 질주: 추적 +1"
);
setChoice("CH07", "EV_CH07_APPROACH", "ch07_approach_a", {
  label: "환기 셔터를 내려 발소리를 끊는다",
  conditions: ["pursuit_meter>=1"],
  condition_hint: "추적 지수 1 이상일 때 셔터를 내려 추적을 한 칸 끊을 수 있습니다.",
  preview: "추적 지수를 한 칸 낮추는 대신 막힌 셔터 뒤 대기열 압력이 한 칸 오른다.",
  effects: [
    { op: "sub_stat", target: "pursuit_meter", value: 1 },
    { op: "add_stat", target: "queue_pressure", value: 1 },
    { op: "set_flag", target: "flag:p2.ch07_chase_quiet", value: true }
  ],
  gain_label: "추적 지수 -1",
  cost_label: "대기열 압력 +1",
  risk_label: "셔터 뒤 호송 병목"
});
setChoice("CH07", "EV_CH07_APPROACH", "ch07_approach_b", {
  label: "호송차 틈으로 전력 질주한다",
  conditions: [],
  condition_hint: "항상 선택할 수 있지만 추적 지수가 한 칸 오릅니다.",
  preview: "현장 도장 한 칸을 확보하지만 적색 추적등이 한 바퀴 더 돈다.",
  effects: [
    { op: "add_stat", target: "stamp_auth", value: 1 },
    { op: "add_stat", target: "pursuit_meter", value: 1 },
    { op: "set_flag", target: "flag:p2.ch07_chase_hot", value: true }
  ],
  gain_label: "현장 도장 +1",
  cost_label: "추적 지수 +1",
  risk_label: "보스 정면 돌파 폐쇄 가능"
});

setChoice("CH07", "EV_CH07_BOSS", "ch07_boss_forward", {
  conditions: ["pursuit_meter<=3"],
  condition_hint: "추적 지수 3 이하에서만 경광등 사이의 정면 통로를 통과할 수 있습니다.",
  label: "경광등 사이 박자에 맞춰 정면을 돌파한다",
  preview: "낮게 유지한 추적 지수로 회랑의 짧은 무음 구간을 통과한다.",
  effects: [
    { op: "set_flag", target: "flag:ch07_boss_clear", value: true },
    { op: "set_flag", target: "flag:p2.ch07_chase_controlled", value: true },
    { op: "add_stat", target: "official_lane", value: 1 },
    { op: "add_stat", target: "queue_pressure", value: 1 }
  ],
  gain_label: "통제된 돌파",
  cost_label: "대기열 압력 +1",
  risk_label: "후열이 경광등에 노출"
});
setChoice("CH07", "EV_CH07_BOSS", "ch07_boss_record", {
  conditions: ["pursuit_meter>=4"],
  condition_hint: "추적 지수 4 이상이면 정면 통로가 닫히고 기록 탈출전으로 전환됩니다.",
  label: "닫힌 회랑에서 추적 기록을 역송신한다",
  preview: "높아진 추적 지수를 숨기지 않고 추적 주체와 시간을 증언 기록으로 남긴다.",
  effects: [
    { op: "set_flag", target: "flag:ch07_boss_clear", value: true },
    { op: "set_flag", target: "flag:p2.ch07_chase_overrun", value: true },
    { op: "add_stat", target: "witness_chain", value: 1 }
  ],
  gain_label: "추적 증언 +1",
  cost_label: "정면 통로 포기",
  risk_label: "추적 주체에게 위치 노출"
});
setSpeaker(
  "CH07",
  "EV_CH07_BOSS",
  "npc_jung_noah",
  "정노아",
  ["추적 지수 셋까지는 경광등 사이로 뛰어.", "넷부터는 문이 닫혀. 그때는 누가 우리를 쫓았는지 기록으로 남겨."],
  "추적 0~3: 정면 돌파 / 4+: 기록 탈출"
);
setReceipt("CH07", "EV_CH07_RESULT_OFFICIAL", "ch07_close_official", "flag:p2.ch07_receipt_order");
setReceipt("CH07", "EV_CH07_RESULT_BROKER", "ch07_close_broker", "flag:p2.ch07_receipt_broker");
setReceipt("CH07", "EV_CH07_RESULT_WITNESS", "ch07_close_witness", "flag:p2.ch07_receipt_witness");

// CH08: ledger damage and forged-pass state are explicit, mutually exclusive, and never cleared.
prependWidget("CH08", chapter("CH08").ui_profile, "evidence_balance", "ui:evidence-balance");
for (const event of chapter("CH08").events) {
  prependWidget("CH08", event, "evidence_balance", `${event.event_id}:evidence-balance`);
}
const ch08Entry = findEvent("CH08", "EV_CH08_ENTRY");
setValue(
  "CH08",
  ch08Entry.text,
  "summary",
  "배신 장부의 원본 봉인을 지킬지 찢긴 쪽을 공개할지, 위조 패스를 살려 둘지 태울지 정한다. 한 번 남긴 장부·패스 상태는 이 챕터에서 되돌릴 수 없다.",
  "entry:irreversible-state"
);
setSpeaker(
  "CH08",
  "EV_CH08_ENTRY",
  "npc_han_somyeong",
  "한소명",
  ["장부는 한 번 뜯으면 봉인이 돌아오지 않아.", "위조 패스도 살리거나 태우는 순간 다음 봉쇄선의 신분이 돼."],
  "장부·위조 패스 상태 되돌리기 불가"
);
const ch08Ledger = findEvent("CH08", "EV_CH08_ACTION_A");
setValue(
  "CH08",
  ch08Ledger.text,
  "summary",
  "원본 봉인을 유지해 책임자를 추적할지, 장부를 찢어 배제된 이름을 즉시 공개할지 정한다. 두 상태는 서로 배타적이며 복구되지 않는다.",
  "ledger:summary"
);
setSpeaker(
  "CH08",
  "EV_CH08_ACTION_A",
  "npc_han_somyeong",
  "한소명",
  ["봉인을 지키면 책임자를 잡을 수 있어.", "찢으면 지금 이름을 살릴 수 있지만 원본 증거는 영영 불완전해져."],
  "원본 보존 / 장부 훼손"
);
setChoice("CH08", "EV_CH08_ACTION_A", "ch08_ledger_1", {
  label: "장부 원본 봉인을 유지한다",
  preview: "원본 봉인과 책임자 연결선을 보존한다. 공개 속도는 느리지만 항만 공표문의 근거가 남는다.",
  effects: [
    { op: "consume_slot", target: "field_actions_remaining", value: 1 },
    { op: "set_flag", target: "flag:ch08_ledger_done", value: true },
    { op: "clear_flag", target: "flag:ch08_ledger_pending", value: true },
    { op: "grant_loot_table", target: "loot:lt_ch04_logistics", value: 1 },
    { op: "add_stat", target: "evidence_balance", value: 1 },
    { op: "set_flag", target: "flag:p2.ch08_ledger_preserved", value: true }
  ],
  gain_label: "원본 장부·증거 균형 +1",
  cost_label: "공개 지연",
  risk_label: "배제된 이름의 즉시 구제 실패"
});
setChoice("CH08", "EV_CH08_ACTION_A", "ch08_ledger_2", {
  label: "장부를 찢어 배제된 이름을 공개한다",
  preview: "가려진 이름은 즉시 드러나지만 원본 봉인과 책임자 연결선이 끊어진다.",
  effects: [
    { op: "consume_slot", target: "field_actions_remaining", value: 1 },
    { op: "set_flag", target: "flag:ch08_ledger_done", value: true },
    { op: "clear_flag", target: "flag:ch08_ledger_pending", value: true },
    { op: "grant_loot_table", target: "loot:lt_ch04_logistics", value: 1 },
    { op: "add_stat", target: "witness_chain", value: 1 },
    { op: "add_stat", target: "queue_pressure", value: 1 },
    { op: "set_flag", target: "flag:p2.ch08_ledger_damaged", value: true }
  ],
  gain_label: "배제 이름 공개·증언선 +1",
  cost_label: "대기열 압력 +1",
  risk_label: "원본 장부 영구 훼손"
});

const ch08Passes = findEvent("CH08", "EV_CH08_ACTION_B");
setValue(
  "CH08",
  ch08Passes.text,
  "summary",
  "위조 패스의 발급선을 살려 구조 통로로 쓸지, 추적을 막기 위해 패스 원판을 태울지 정한다. 선택한 상태는 이후 항만 계약선 조건이 된다.",
  "passes:summary"
);
setSpeaker(
  "CH08",
  "EV_CH08_ACTION_B",
  "npc_han_somyeong",
  "한소명",
  ["패스를 살리면 사람을 빼낼 수 있지만 발급선도 따라와.", "태우면 추적은 끊기지만 다시는 같은 통로를 열 수 없어."],
  "위조 패스 유지 / 원판 소각"
);
setChoice("CH08", "EV_CH08_ACTION_B", "ch08_passes_1", {
  label: "위조 패스 발급선을 유지한다",
  conditions: ["flood_pressure>=1", "flood_pressure<=4"],
  condition_hint: "침수 압력 1~4에서만 배수판을 열어 수위를 안전하게 한 칸 낮출 수 있습니다.",
  preview: "침수 압력을 한 칸 낮추고 위조 패스를 구조 통로로 보존한다.",
  effects: [
    { op: "consume_slot", target: "field_actions_remaining", value: 1 },
    { op: "set_flag", target: "flag:ch08_passes_done", value: true },
    { op: "clear_flag", target: "flag:ch08_passes_pending", value: true },
    { op: "grant_loot_table", target: "loot:lt_ch04_logistics", value: 1 },
    { op: "add_stat", target: "stamp_auth", value: 1 },
    { op: "sub_stat", target: "flood_pressure", value: 1 },
    { op: "set_flag", target: "flag:p2.ch08_forged_pass_intact", value: true }
  ],
  gain_label: "위조 패스 유지·침수 -1",
  cost_label: "발급선 흔적 존치",
  risk_label: "항만에서 계약선 추적"
});
setChoice("CH08", "EV_CH08_ACTION_B", "ch08_passes_2", {
  label: "위조 패스 원판을 태운다",
  preview: "발급선 추적은 끊지만 구조 통로가 사라지고 연기와 대기열이 늘어난다.",
  effects: [
    { op: "consume_slot", target: "field_actions_remaining", value: 1 },
    { op: "set_flag", target: "flag:ch08_passes_done", value: true },
    { op: "clear_flag", target: "flag:ch08_passes_pending", value: true },
    { op: "grant_loot_table", target: "loot:lt_ch04_logistics", value: 1 },
    { op: "add_stat", target: "queue_pressure", value: 1 },
    { op: "add_stat", target: "smoke_density", value: 1 },
    { op: "set_flag", target: "flag:p2.ch08_forged_pass_burned", value: true }
  ],
  gain_label: "발급선 추적 차단",
  cost_label: "대기열·연기 +1",
  risk_label: "위조 통로 영구 폐쇄"
});
setChoice("CH08", "EV_CH08_BOSS", "ch08_boss_forward", {
  conditions: ["flag:p2.ch08_ledger_preserved", "flag:p2.ch08_forged_pass_intact"],
  condition_hint: "보존된 원본 장부와 살아 있는 위조 패스 발급선이 모두 필요합니다.",
  label: "원본 장부와 패스를 대조해 제어실을 연다",
  preview: "두 증거 상태를 함께 소비해 제어실 접근을 확보한다.",
  effects: [
    { op: "set_flag", target: "flag:ch08_boss_clear", value: true },
    { op: "set_flag", target: "flag:p2.ch08_clean_access", value: true },
    { op: "add_stat", target: "official_lane", value: 1 },
    { op: "add_stat", target: "evidence_balance", value: 1 }
  ],
  gain_label: "검증된 제어실 접근",
  cost_label: "원본·발급선 노출",
  risk_label: "책임자와 추적자가 동시에 접근"
});
setChoice("CH08", "EV_CH08_BOSS", "ch08_boss_record", {
  conditions: ["!flag:p2.ch08_ledger_preserved|!flag:p2.ch08_forged_pass_intact"],
  condition_hint: "장부가 훼손됐거나 위조 패스를 태웠다면 불완전 기록 경로로 전환됩니다.",
  label: "불완전한 기록으로 봉쇄 제어를 우회한다",
  preview: "되돌릴 수 없는 훼손·소각 상태를 공개하고 증언 경로로 제어실을 우회한다.",
  effects: [
    { op: "set_flag", target: "flag:ch08_boss_clear", value: true },
    { op: "set_flag", target: "flag:p2.ch08_compromised_access", value: true },
    { op: "add_stat", target: "witness_chain", value: 1 },
    { op: "add_stat", target: "pursuit_meter", value: 1 }
  ],
  gain_label: "불완전 기록 공개",
  cost_label: "추적 지수 +1",
  risk_label: "항만 공표 근거 약화"
});
setReceipt("CH08", "EV_CH08_RESULT_OFFICIAL", "ch08_close_official", "flag:p2.ch08_receipt_ledger");
setReceipt("CH08", "EV_CH08_RESULT_BROKER", "ch08_close_broker", "flag:p2.ch08_receipt_pass");
setReceipt("CH08", "EV_CH08_RESULT_WITNESS", "ch08_close_witness", "flag:p2.ch08_receipt_witness");

// CH09: Lee Soran owns every spoken beat; route, approach, and boss expose smoke/seat/supply triage.
const leeSoranLines = {
  EV_CH09_ENTRY: ["연기 농도부터 봐. 좌석표, 보급, 증언 묶음 중 하나만 먼저 빠져나가.", "결정이 늦으면 팬이 아니라 사람이 멈춰."],
  EV_CH09_ROUTE: ["좌석은 질서를, 보급은 오늘 밤을, 증언은 누가 버려졌는지를 남겨.", "셋 다 싣는 척하면 셋 다 연기 속에 묻혀."],
  EV_CH09_ROUTE_OFFICIAL: ["좌석표부터 묶어. 누가 탈 수 있는지 먼저 고정하면 난동은 늦출 수 있어.", "대신 보급 상자는 연기 속에 더 오래 남아."],
  EV_CH09_ROUTE_BROKER: ["보급 팔레트를 먼저 빼면 오늘 밤은 버텨.", "좌석 질서는 무너지고 누가 밀려났는지는 배송표에 남겠지."],
  EV_CH09_ROUTE_WITNESS: ["증언 묶음을 환기 덕트에 숨겨.", "사람과 보급이 빠져나간 뒤에도 누가 버려졌는지는 지워지면 안 돼."],
  EV_CH09_APPROACH: ["팬을 돌리면 연기는 빠지지만 앞줄이 멈춰.", "좌석문을 열면 사람은 타지만 창고 안 연기는 더 짙어져."],
  EV_CH09_ANCHOR: ["좌석 표식과 보급 봉인 중 하나를 배출 앵커에 걸어.", "고르지 않은 쪽은 항만에서 없는 화물 취급을 받을 거야."],
  EV_CH09_FIELD_HUB: ["손목띠와 보급 묶음 둘 다 확인할 시간은 없어.", "한쪽을 끝냈으면 남은 한 칸으로 무엇을 살릴지 정해."],
  EV_CH09_ACTION_A: ["손목띠를 다시 나누면 좌석의 주인이 바뀌어.", "바뀐 이름은 항만 공표문까지 따라간다."],
  EV_CH09_ACTION_B: ["보급을 묶으면 더 오래 버티지만 당장 줄에 선 사람은 못 받아.", "여기서 뜯으면 항만에 도착할 양이 줄어."],
  EV_CH09_SCAVENGE: ["연기 속 상자는 공짜가 아니야.", "찾는 동안 좌석과 보급의 배출 순서는 그대로 늦어진다."],
  EV_CH09_PREP: ["연기, 좌석, 보급 수치를 마지막으로 확인해.", "제어판을 열면 우리가 남긴 순서 그대로 창고가 무너져."],
  EV_CH09_BOSS: ["연기 셋 이하이거나 좌석 여력 둘 이상이면 정면 배출이 가능해.", "아니면 마지막 배송표만이라도 밖으로 보내."],
  EV_CH09_RESULT: ["어느 좌석이 누구에게 갔고 어느 보급 상자가 어디서 열렸는지 적어.", "불완전한 배송표라도 침묵보다는 오래 간다."],
  EV_CH09_RESULT_OFFICIAL: ["좌석표는 살아남았어. 이제 항만은 그 표 밖의 사람을 못 본 척할 거야.", "우리가 만든 질서의 빈칸도 같이 넘겨."],
  EV_CH09_RESULT_BROKER: ["보급은 살아남았어. 대신 좌석을 잃은 이름이 배송표 뒤에 붙었어.", "항만에서 그 비용을 모른 척하지 마."],
  EV_CH09_RESULT_WITNESS: ["증언 묶음은 배출 로그와 함께 나갔어.", "누가 남았는지 읽을 사람이 항만에 있기를 바라야지."]
};
for (const [eventId, lines] of Object.entries(leeSoranLines)) {
  setSpeaker("CH09", eventId, "npc_lee_soran", "이소란", lines, `이소란 현장 호흡 · ${eventId.replace("EV_CH09_", "")}`);
}
setValue(
  "CH09",
  findEvent("CH09", "EV_CH09_ENTRY").text,
  "summary",
  "이소란이 배출 제어판에서 연기 농도, 승선 여력, 보급 상태를 동시에 띄운다. 좌석·보급·증언 중 무엇을 먼저 실을지 정하는 순간 나머지 두 줄은 늦어진다.",
  "entry:triage-summary"
);
for (const choiceId of ["ch09_route_official", "ch09_route_official_emergency"]) {
  const choice = findChoice("CH09", "EV_CH09_ROUTE", choiceId);
  setValue("CH09", choice, "effects", [
    ...(choice.effects ?? []).filter((effect) =>
      !(effect.target === "boarding_capacity" || effect.target === "smoke_density" || effect.target === "flag:p2.ch09_triage_seats")
    ),
    { op: "add_stat", target: "boarding_capacity", value: 1 },
    { op: "add_stat", target: "smoke_density", value: 1 },
    { op: "set_flag", target: "flag:p2.ch09_triage_seats", value: true }
  ], `${choiceId}:seat-triage`);
  setValue("CH09", choice, "gain_label", "승선 여력 +1", `${choiceId}:gain`);
  setValue("CH09", choice, "cost_label", "연기 농도 +1", `${choiceId}:cost`);
  setValue("CH09", choice, "risk_label", "보급·증언 배출 지연", `${choiceId}:risk`);
}
for (const choiceId of ["ch09_route_broker", "ch09_route_broker_emergency"]) {
  const choice = findChoice("CH09", "EV_CH09_ROUTE", choiceId);
  setValue("CH09", choice, "effects", [
    ...(choice.effects ?? []).filter((effect) =>
      !(effect.target === "harbor_force" || effect.target === "smoke_density" || effect.target === "flag:p2.ch09_triage_supply")
    ),
    { op: "add_stat", target: "harbor_force", value: 1 },
    { op: "add_stat", target: "smoke_density", value: 1 },
    { op: "set_flag", target: "flag:p2.ch09_triage_supply", value: true }
  ], `${choiceId}:supply-triage`);
  setValue("CH09", choice, "gain_label", "보급 봉인·항만 영향 +1", `${choiceId}:gain`);
  setValue("CH09", choice, "cost_label", "연기 농도 +1", `${choiceId}:cost`);
  setValue("CH09", choice, "risk_label", "좌석 질서 붕괴", `${choiceId}:risk`);
}
setChoice("CH09", "EV_CH09_ROUTE", "ch09_route_witness", {
  preview: "증언 묶음을 우선 배출해 누가 좌석과 보급에서 밀려났는지 남긴다.",
  effects: [
    { op: "set_route", target: "route.current", value: "witness_chain" },
    { op: "set_flag", target: "flag:ch09_route_locked", value: true },
    { op: "add_stat", target: "witness_chain", value: 2 },
    { op: "add_stat", target: "checkpoint_auth", value: 1 },
    { op: "add_stat", target: "queue_pressure", value: 1 },
    { op: "set_flag", target: "flag:p2.ch09_triage_witness", value: true }
  ],
  gain_label: "증언선 +2·검문 권한 +1",
  cost_label: "대기열 압력 +1",
  risk_label: "좌석·보급 배출 지연"
});
setChoice("CH09", "EV_CH09_APPROACH", "ch09_approach_a", {
  label: "배출 팬을 돌려 연기를 한 칸 뺀다",
  conditions: ["smoke_density>=1"],
  condition_hint: "연기 농도 1 이상일 때 팬을 돌려 한 칸 낮출 수 있습니다.",
  preview: "연기 농도를 한 칸 낮추지만 팬 가동 동안 승선 줄이 멈춰 대기열 압력이 오른다.",
  effects: [
    { op: "sub_stat", target: "smoke_density", value: 1 },
    { op: "add_stat", target: "queue_pressure", value: 1 },
    { op: "set_flag", target: "flag:p2.ch09_vented_smoke", value: true }
  ],
  gain_label: "연기 농도 -1",
  cost_label: "대기열 압력 +1",
  risk_label: "팬 가동 중 승선 정지"
});
setChoice("CH09", "EV_CH09_APPROACH", "ch09_approach_b", {
  label: "좌석문을 열어 승선 여력을 늘린다",
  conditions: [],
  condition_hint: "항상 선택할 수 있지만 창고 연기 농도가 한 칸 오릅니다.",
  preview: "승선 여력을 한 칸 늘리는 대신 열린 문으로 연기가 항만 쪽에 번진다.",
  effects: [
    { op: "add_stat", target: "boarding_capacity", value: 1 },
    { op: "add_stat", target: "smoke_density", value: 1 },
    { op: "set_flag", target: "flag:p2.ch09_opened_seats", value: true }
  ],
  gain_label: "승선 여력 +1",
  cost_label: "연기 농도 +1",
  risk_label: "항만 접근선 시야 저하"
});
setChoice("CH09", "EV_CH09_ANCHOR", "ch09_anchor_hold", {
  label: "좌석 표식을 배출 앵커에 건다",
  preview: "공식선과 승선 여력을 한 칸씩 확보하지만 보급 봉인은 뒤로 밀린다.",
  effects: [
    { op: "set_flag", target: "flag:ch09_anchor_secured", value: true },
    { op: "set_flag", target: "flag:p2.ch09_anchor_seats", value: true },
    { op: "add_stat", target: "official_lane", value: 1 },
    { op: "add_stat", target: "boarding_capacity", value: 1 }
  ],
  gain_label: "공식선·승선 여력 +1",
  cost_label: "보급 봉인 지연",
  risk_label: "표식 밖 생존자 배제"
});
setChoice("CH09", "EV_CH09_ANCHOR", "ch09_anchor_people", {
  label: "보급 봉인을 배출 앵커에 건다",
  preview: "우회선과 항만 보급 영향은 강해지지만 좌석표가 연기 속에 남는다.",
  effects: [
    { op: "set_flag", target: "flag:ch09_anchor_secured", value: true },
    { op: "set_flag", target: "flag:p2.ch09_anchor_supply", value: true },
    { op: "add_stat", target: "broker_lane", value: 1 },
    { op: "add_stat", target: "harbor_force", value: 1 },
    { op: "add_stat", target: "smoke_density", value: 1 }
  ],
  gain_label: "우회선·항만 영향 +1",
  cost_label: "연기 농도 +1",
  risk_label: "좌석표 회수 지연"
});
setChoice("CH09", "EV_CH09_BOSS", "ch09_boss_forward", {
  conditions: ["smoke_density<=3|boarding_capacity>=2"],
  condition_hint: "연기 농도 3 이하 또는 승선 여력 2 이상이면 정면 배출을 유지할 수 있습니다.",
  label: "연기와 좌석 수치를 맞춰 정면 배출한다",
  preview: "관리 가능한 연기나 확보된 좌석 여력으로 저장고 배출 순서를 지킨다.",
  effects: [
    { op: "set_flag", target: "flag:ch09_boss_clear", value: true },
    { op: "set_flag", target: "flag:p2.ch09_triage_controlled", value: true },
    { op: "add_stat", target: "official_lane", value: 1 },
    { op: "add_stat", target: "boarding_capacity", value: 1 }
  ],
  gain_label: "통제 배출·승선 여력 +1",
  cost_label: "선택한 우선순위 고정",
  risk_label: "나머지 두 적재선 포기"
});
setChoice("CH09", "EV_CH09_BOSS", "ch09_boss_record", {
  conditions: [],
  condition_hint: "정면 배출 조건이 부족해도 마지막 배송표를 역송신해 챕터를 진행할 수 있습니다.",
  label: "붕괴 전 마지막 배송표를 역송신한다",
  preview: "좌석·보급·증언의 불완전한 배출 상태를 숨기지 않고 항만에 보낸다.",
  effects: [
    { op: "set_flag", target: "flag:ch09_boss_clear", value: true },
    { op: "set_flag", target: "flag:p2.ch09_triage_compromised", value: true },
    { op: "add_stat", target: "witness_chain", value: 1 },
    { op: "add_stat", target: "pursuit_meter", value: 1 }
  ],
  gain_label: "마지막 배송표 보존",
  cost_label: "추적 지수 +1",
  risk_label: "불완전 적재 상태 공개"
});
setReceipt("CH09", "EV_CH09_RESULT_OFFICIAL", "ch09_close_official", "flag:p2.ch09_receipt_seats");
setReceipt("CH09", "EV_CH09_RESULT_BROKER", "ch09_close_broker", "flag:p2.ch09_receipt_supply");
setReceipt("CH09", "EV_CH09_RESULT_WITNESS", "ch09_close_witness", "flag:p2.ch09_receipt_witness");

// CH10: consume the three chapter receipts in route-specific result and spoken/audio-ready payoff.
const ch10SpeakerLines = {
  EV_CH10_ENTRY: ["적색 회랑의 추적표, 봉쇄선의 장부와 패스, 저장고의 배송표를 한 장씩 올려.", "없는 기록은 빈칸으로 남겨. 항만은 그 빈칸까지 판결할 거야."],
  EV_CH10_RESULT: ["호각, 우회 송신음, 증언 녹음이 서로 다른 박자로 울린다.", "어느 소리를 항만의 마지막 기록으로 남길지 정해."],
  EV_CH10_RESULT_OFFICIAL: ["공식 호각 뒤에 명단을 낭독해. 회랑 질서, 원본 장부, 승선 배송표가 모두 있으면 항만 전체를 압류할 근거가 돼.", "하나라도 비면 통제 호송으로 물러나야 해."],
  EV_CH10_RESULT_BROKER: ["우회 송신음에 보급 팔레트 봉인을 겹쳐. 회랑 우회표와 살아 있는 위조 패스까지 있어야 붉은 회랑을 다시 열 수 있어.", "빈칸이 있으면 침하 기록만 남겨."],
  EV_CH10_RESULT_WITNESS: ["증언 녹음 앞에 회랑 증언표와 봉쇄선 사본을 붙여.", "세 기록이 이어져야 누가 배제됐는지 항만 밖까지 살아서 나가."]
};
for (const [eventId, lines] of Object.entries(ch10SpeakerLines)) {
  setSpeaker("CH10", eventId, "npc_seo_jinseo", "서진서", lines, `영수증 음향 회수 · ${eventId.replace("EV_CH10_", "")}`);
}
setValue(
  "CH10",
  findEvent("CH10", "EV_CH10_ENTRY").text,
  "summary",
  "서진서가 CH07 추적·질서 영수증, CH08 장부·위조 패스 영수증, CH09 좌석·보급·증언 배송표를 항만 제어판에 겹친다. 없는 기록은 최종 결과의 빈칸이 된다.",
  "entry:receipt-summary"
);
const ch10EntryPreviews = {
  ch10_entry_balanced: "좌석 명단과 보급 묶음이 모두 도착했다. CH07~09 영수증의 빈칸을 확인한 뒤 항만 노선을 고른다.",
  ch10_entry_manifest_only: "좌석 명단만 도착했다. 보급 빈칸과 이전 챕터 영수증 누락이 공식 결과를 제한한다.",
  ch10_entry_supply_only: "보급 묶음만 도착했다. 좌석 빈칸과 이전 챕터 영수증 누락이 우회 결과를 제한한다.",
  ch10_entry_unprepared: "좌석과 보급이 모두 비었다. 남아 있는 추적·장부·증언 영수증으로 최소 결과를 만든다."
};
for (const [choiceId, preview] of Object.entries(ch10EntryPreviews)) {
  const choice = findChoice("CH10", "EV_CH10_ENTRY", choiceId);
  setValue("CH10", choice, "preview", preview, `${choiceId}:receipt-preview`);
  const effects = (choice.effects ?? []).filter(
    (effect) => !(effect.op === "set_flag" && effect.target === "flag:p2.ch10_receipts_loaded")
  );
  effects.push({ op: "set_flag", target: "flag:p2.ch10_receipts_loaded", value: true });
  setValue("CH10", choice, "effects", effects, `${choiceId}:receipt-load`);
}

const officialConvoy = findChoice("CH10", "EV_CH10_RESULT_OFFICIAL", "ch10_close_official_convoy");
setValue("CH10", officialConvoy, "conditions", [
  "flag:ch09_handoff_manifest",
  "!flag:ch10_notice_done|!flag:ch10_lifeline_done|!flag:ch09_supply_done|!flag:p2.ch07_receipt_order|!flag:p2.ch08_receipt_ledger|!flag:p2.ch09_receipt_seats"
], "official-convoy:receipt-fallback");
setValue(
  "CH10",
  officialConvoy,
  "preview",
  "공식 명단은 남지만 CH07 질서표·CH08 원본 장부·CH09 좌석 배송표 중 빈칸이 있어 통제 호송으로 마감한다.",
  "official-convoy:preview"
);
const officialSeizure = findChoice("CH10", "EV_CH10_RESULT_OFFICIAL", "ch10_close_official_seizure");
setValue("CH10", officialSeizure, "conditions", [
  "flag:ch09_handoff_manifest",
  "flag:ch09_supply_done",
  "flag:ch10_notice_done",
  "flag:ch10_lifeline_done",
  "flag:p2.ch07_receipt_order",
  "flag:p2.ch08_receipt_ledger",
  "flag:p2.ch09_receipt_seats"
], "official-seizure:receipt-gate");
setValue(
  "CH10",
  officialSeizure,
  "preview",
  "CH07 질서표, CH08 원본 장부, CH09 좌석 배송표와 항만 현장 기록이 모두 이어져 항만 압류 결말을 연다.",
  "official-seizure:preview"
);

const brokerRed = findChoice("CH10", "EV_CH10_RESULT_BROKER", "ch10_close_broker_red");
setValue("CH10", brokerRed, "conditions", [
  "flag:ch09_handoff_supply",
  "flag:ch10_notice_done",
  "flag:ch10_lifeline_done",
  "flag:p2.ch07_receipt_broker",
  "flag:p2.ch08_receipt_pass",
  "flag:p2.ch09_receipt_supply"
], "broker-red:receipt-gate");
setValue(
  "CH10",
  brokerRed,
  "preview",
  "CH07 우회표, CH08 위조 패스, CH09 보급 배송표가 이어져 붉은 회랑 재개방 결말을 연다.",
  "broker-red:preview"
);
const brokerSunken = findChoice("CH10", "EV_CH10_RESULT_BROKER", "ch10_close_broker_sunken");
setValue("CH10", brokerSunken, "conditions", [
  "!flag:ch09_handoff_supply|!flag:ch10_notice_done|!flag:ch10_lifeline_done|!flag:p2.ch07_receipt_broker|!flag:p2.ch08_receipt_pass|!flag:p2.ch09_receipt_supply"
], "broker-sunken:receipt-fallback");
setValue(
  "CH10",
  brokerSunken,
  "preview",
  "우회·패스·보급 영수증 가운데 빈칸이 있어 붉은 회랑 대신 침하 구역 봉쇄로 마감한다.",
  "broker-sunken:preview"
);

const witnessFerry = findChoice("CH10", "EV_CH10_RESULT_WITNESS", "ch10_close_witness_ferry");
setValue("CH10", witnessFerry, "conditions", [
  "flag:ch09_handoff_witness",
  "flag:p2.ch07_receipt_witness",
  "flag:p2.ch08_receipt_witness",
  "flag:p2.ch09_receipt_witness"
], "witness-ferry:receipt-gate");
setValue(
  "CH10",
  witnessFerry,
  "preview",
  "CH07 회랑 증언표, CH08 증언 사본, CH09 배출 로그가 이어져 증언 탈출선 결말을 연다.",
  "witness-ferry:preview"
);
const witnessSunken = findChoice("CH10", "EV_CH10_RESULT_WITNESS", "ch10_close_witness_sunken");
setValue("CH10", witnessSunken, "conditions", [
  "!flag:ch09_handoff_witness|!flag:p2.ch07_receipt_witness|!flag:p2.ch08_receipt_witness|!flag:p2.ch09_receipt_witness"
], "witness-sunken:receipt-fallback");
setValue(
  "CH10",
  witnessSunken,
  "preview",
  "세 챕터의 증언 영수증 가운데 빈칸이 있어 완전한 탈출선 대신 침하 기록 보존으로 마감한다.",
  "witness-sunken:preview"
);

for (const eventId of ["EV_CH10_RESULT_OFFICIAL", "EV_CH10_RESULT_BROKER", "EV_CH10_RESULT_WITNESS"]) {
  const event = findEvent("CH10", eventId);
  setValue("CH10", event.presentation, "music_key", "ch10_result", `${eventId}:bound-result-music`);
}

for (const chapterId of chapterIds) assertFrozenOrder(chapterId);

for (const chapterId of chapterIds) {
  const chapterChanges = changes.filter((entry) => entry.startsWith(`${chapterId}:`));
  if (chapterChanges.length === 0) continue;
  fs.writeFileSync(chapters[chapterId].filePath, `${JSON.stringify(chapter(chapterId), null, 2)}\n`, "utf8");
}

console.log(`[part2-wave12-closeout] changed=${changes.length}`);
for (const change of changes) console.log(`- ${change}`);
