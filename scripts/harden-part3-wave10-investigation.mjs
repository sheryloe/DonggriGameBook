import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const chapterPath = path.join(root, "private", "content", "data", "chapters", "ch11.json");
const chapter = JSON.parse(fs.readFileSync(chapterPath, "utf8").replace(/^\uFEFF/u, ""));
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

function findEvent(eventId) {
  const found = chapter.events.find((entry) => entry.event_id === eventId);
  if (!found) throw new Error(`Missing CH11 event: ${eventId}`);
  return found;
}

function findChoice(targetEvent, choiceId) {
  const found = targetEvent.choices.find((entry) => entry.choice_id === choiceId);
  if (!found) throw new Error(`Missing choice ${choiceId} in ${targetEvent.event_id}`);
  return found;
}

function findBlock(targetEvent, blockId) {
  const found = targetEvent.text?.scene_blocks?.find((entry) => entry.block_id === blockId);
  if (!found) throw new Error(`Missing scene block ${blockId} in ${targetEvent.event_id}`);
  return found;
}

function replaceOwnedChoices(targetEvent, definitions, ownedChoiceIds, label) {
  const unknown = targetEvent.choices.filter((choice) => !ownedChoiceIds.has(choice.choice_id));
  if (unknown.length > 0) {
    throw new Error(
      `Refusing to overwrite unknown choices in ${targetEvent.event_id}: ${unknown.map((choice) => choice.choice_id).join(",")}`
    );
  }
  setValue(targetEvent, "choices", definitions, label);
}

function ensureEventAfter(anchorEventId, definition, label) {
  const existingIndex = chapter.events.findIndex((entry) => entry.event_id === definition.event_id);
  if (existingIndex >= 0) {
    if (!same(chapter.events[existingIndex], definition)) {
      chapter.events[existingIndex] = definition;
      mark(label);
    }
    return;
  }

  const anchorIndex = chapter.events.findIndex((entry) => entry.event_id === anchorEventId);
  if (anchorIndex < 0) throw new Error(`Missing insertion anchor: ${anchorEventId}`);
  chapter.events.splice(anchorIndex + 1, 0, definition);
  mark(label);
}

function ensureNodeEvents(nodeId, anchorEventId, eventIds, label) {
  const node = chapter.nodes.find((entry) => entry.node_id === nodeId);
  if (!node) throw new Error(`Missing CH11 node: ${nodeId}`);
  const retained = node.event_ids.filter((eventId) => !eventIds.includes(eventId));
  const anchorIndex = retained.indexOf(anchorEventId);
  if (anchorIndex < 0) throw new Error(`Missing node event anchor ${anchorEventId} in ${nodeId}`);
  retained.splice(anchorIndex + 1, 0, ...eventIds);
  setValue(node, "event_ids", retained, label);
}

function setWidgets(targetEvent, label) {
  const current = targetEvent.presentation?.widget_overrides;
  if (!Array.isArray(current)) throw new Error(`Missing widget list in ${targetEvent.event_id}`);
  const next = ["case_integrity", ...current.filter((widgetId) => widgetId !== "case_integrity" && widgetId !== "queue_pressure")];
  setValue(targetEvent.presentation, "widget_overrides", next, label);
}

function investigationCallback({
  eventId,
  flag,
  title,
  summary,
  dialogue,
  aftermath,
  emphasis,
  choiceId,
  choiceLabel,
  preview,
  carryLine
}) {
  return {
    event_id: eventId,
    event_type: "dialogue",
    node_id: "CH11_N02",
    title,
    repeatable: false,
    once_per_run: true,
    priority: 93,
    conditions: [`flag:${flag}`],
    presentation: {
      layout: "choice",
      art_key: "ch11_approach",
      music_key: "ch11_approach",
      widget_overrides: [
        "case_integrity",
        "evidence_balance",
        "power_router",
        "power_margin",
        "sacrifice_state",
        "signal_decoder"
      ]
    },
    text: {
      summary,
      body: [summary, `박이삭: ${dialogue}`, aftermath],
      scene_blocks: [
        {
          block_id: `${eventId.toLowerCase()}_n1`,
          kind: "narration",
          lines: [summary]
        },
        {
          block_id: `${eventId.toLowerCase()}_d1`,
          kind: "dialogue",
          speaker_id: "npc_park_isaac",
          speaker_label: "박이삭",
          lines: [dialogue],
          emphasis
        },
        {
          block_id: `${eventId.toLowerCase()}_n2`,
          kind: "narration",
          lines: [aftermath]
        }
      ],
      carry_line: carryLine
    },
    npc_ids: ["npc_park_isaac", "npc_ryu_seon"],
    loot_table_ids: ["lt_ch05_server"],
    choices: [
      {
        choice_id: choiceId,
        label: choiceLabel,
        conditions: [],
        preview,
        effects: [],
        next_event_id: "EV_CH11_ANCHOR",
        gain_label: "조사 결과 확인",
        cost_label: "되돌리기 불가",
        risk_label: "앵커 결론에 반영"
      }
    ],
    on_enter_effects: [],
    on_complete_effects: []
  };
}

const entry = findEvent("EV_CH11_ENTRY");
setValue(
  entry.text,
  "summary",
  "죽은 차선 보드가 살아 있는 사람을 봉쇄 회랑으로 보내고, 첫 노선을 고르는 순간 직전 오류 로그를 덮어쓴다. 현장 전력은 세 칸뿐이며, 전력을 쓰지 않으면 누군가의 희생을 기록해야 한다.",
  "entry:summary"
);
setValue(
  findBlock(entry, "b_49d2ci"),
  "lines",
  ["얼어붙은 스캐너가 폐쇄 차선에 통과 도장을 찍었다. 첫 선택이 입력되면 방금 전 오분류 로그는 자동 동기화에 덮인다."],
  "entry:opening-line"
);
setValue(findBlock(entry, "b_ow06ri"), "speaker_id", "npc_park_isaac", "entry:speaker");
setValue(
  findBlock(entry, "b_ow06ri"),
  "lines",
  [
    "현장 전력은 세 칸이야.",
    "전력을 태워 원본을 대조할지, 이름을 공개해 복사본을 남길지 정해. 첫 노선을 고르면 원본 하나는 지워져."
  ],
  "entry:dialogue"
);
setValue(
  findBlock(entry, "b_ow06ri"),
  "emphasis",
  "첫 선택 확정 시 오류 로그 덮어쓰기 · 현장 전력 3",
  "entry:emphasis"
);
setValue(
  findBlock(entry, "b_rq2v06"),
  "lines",
  ["침하 항만에서 가져온 명단, 계약 장부, 증언 기록이 서로 다른 사람을 통과자로 가리켰다. 빈손으로 왔다면 그 빈칸부터 공개 기록이 된다."],
  "entry:handoff-line"
);
setValue(
  entry.text,
  "body",
  [
    findBlock(entry, "b_49d2ci").lines[0],
    `박이삭: ${findBlock(entry, "b_ow06ri").lines.join(" ")}`,
    findBlock(entry, "b_rq2v06").lines[0]
  ],
  "entry:body"
);
setValue(
  entry.text,
  "carry_line",
  "첫 선택이 오류 로그 하나를 지운다. 전력 3칸과 인계 기록으로 무엇을 먼저 증명할지 고른다.",
  "entry:carry-line"
);

const route = findEvent("EV_CH11_ROUTE");
setValue(findBlock(route, "b_m9qx95"), "speaker_id", "npc_park_isaac", "route:speaker");
const auditRoute = findChoice(route, "ch11_route_audit");
setValue(auditRoute, "conditions", ["power_router>=1"], "route/audit:power-guard");
setValue(
  auditRoute,
  "condition_hint",
  "현장 전력 1칸 이상이 있어야 원본 오류 로그를 열 수 있습니다.",
  "route/audit:condition-hint"
);

const approach = findEvent("EV_CH11_APPROACH");
setValue(
  approach.text,
  "summary",
  "세 기록 가운데 무엇을 사실로 만들지 정한다. 전력을 써서 원본을 대조하거나, 삭제 명단을 공개하거나, 이미 모은 증거를 내려놓고 증언자를 숨길 수 있다.",
  "approach:summary"
);
setValue(
  findBlock(approach, "b_tbmv0k"),
  "lines",
  ["교차점 너머 단말 세 대가 같은 통과 시각에 서로 다른 이름을 띄웠다. 한 화면을 확정하면 나머지 기록은 참고본으로 밀려난다."],
  "approach:narration"
);
setValue(findBlock(approach, "b_qglsf0"), "speaker_id", "npc_park_isaac", "approach:speaker");
setValue(
  findBlock(approach, "b_qglsf0"),
  "lines",
  ["여기서는 줄을 미는 게 아니라 기록끼리 싸움을 붙여야 해.", "무엇을 증명할지와 누구를 위험에 올릴지를 같은 선택 안에서 봐."],
  "approach:dialogue"
);
setValue(
  findBlock(approach, "b_qglsf0"),
  "emphasis",
  "오류 대조 · 명단 공개 · 증언자 보호",
  "approach:emphasis"
);
setValue(
  findBlock(approach, "b_01va7t"),
  "lines",
  ["원본 전원선, 삭제 명단 단자, 증언자 호출기가 각각 다른 비용을 요구했다."],
  "approach:closing-line"
);
setValue(
  approach.text,
  "body",
  [
    findBlock(approach, "b_tbmv0k").lines[0],
    `박이삭: ${findBlock(approach, "b_qglsf0").lines.join(" ")}`,
    findBlock(approach, "b_01va7t").lines[0]
  ],
  "approach:body"
);
setValue(
  approach.text,
  "carry_line",
  "선택한 조사 방식의 결과를 확인한 뒤, 앵커에 남길 결론을 고정한다.",
  "approach:carry-line"
);
replaceOwnedChoices(
  approach,
  [
    {
      choice_id: "ch11_approach_crosscheck_logs",
      label: "전력을 연결해 오류 로그를 교차 대조한다",
      conditions: ["power_router>=1"],
      condition_hint: "현장 전력 1칸 이상이 있어야 원본 단말 두 대를 동시에 켤 수 있습니다.",
      preview: "현장 전력 한 칸으로 두 원본의 시각과 통과 도장을 맞춘다. 증거는 단단해지지만 후반 전력 선택이 한 칸 줄어든다.",
      effects: [
        { op: "sub_stat", target: "power_router", value: 1 },
        { op: "add_stat", target: "p3.power_margin", value: 1 },
        { op: "add_stat", target: "p3.public_evidence", value: 1 },
        { op: "set_flag", target: "flag:p3.ch11_crosschecked_logs", value: true }
      ],
      next_event_id: "EV_CH11_INVESTIGATE_CROSSCHECK",
      gain_label: "공개 증거 +1·전력 사용 기록 +1",
      cost_label: "현장 전력 -1",
      risk_label: "후반 전력 선택 축소"
    },
    {
      choice_id: "ch11_approach_publish_deleted",
      label: "삭제 명단을 그대로 공개한다",
      conditions: [],
      preview: "지워질 이름을 즉시 공개 증거로 복제한다. 입증력은 크게 오르지만 명단 속 생존자도 함께 노출된다.",
      effects: [
        { op: "add_stat", target: "p3.public_evidence", value: 2 },
        { op: "add_stat", target: "p3.sacrifice_load", value: 1 },
        { op: "set_flag", target: "flag:p3.ch11_published_deleted", value: true }
      ],
      next_event_id: "EV_CH11_INVESTIGATE_PUBLISH",
      gain_label: "공개 증거 +2",
      cost_label: "희생 부담 +1",
      risk_label: "삭제 명단 속 생존자 노출"
    },
    {
      choice_id: "ch11_approach_protect_witness",
      label: "공개 증거를 내려놓고 증언자를 숨긴다",
      conditions: ["p3.public_evidence>=1"],
      condition_hint: "공개 증거 1개 이상을 비공개 보호 기록으로 돌려야 합니다.",
      preview: "이미 모은 공개 증거 한 건을 철회해 증언자의 의료 퇴로를 만든다. 사람은 숨지만 사건 입증력은 낮아진다.",
      effects: [
        { op: "sub_stat", target: "p3.public_evidence", value: 1 },
        { op: "add_stat", target: "p3.medical_reserve", value: 1 },
        { op: "add_stat", target: "signal_decoder", value: 1 },
        { op: "set_flag", target: "flag:p3.ch11_protected_witness", value: true }
      ],
      next_event_id: "EV_CH11_INVESTIGATE_PROTECT",
      gain_label: "의료 예비 +1·신호 해독 +1",
      cost_label: "공개 증거 -1",
      risk_label: "사건 입증력 하락"
    }
  ],
  new Set([
    "ch11_approach_a",
    "ch11_approach_b",
    "ch11_approach_crosscheck_logs",
    "ch11_approach_publish_deleted",
    "ch11_approach_protect_witness"
  ]),
  "approach:three-investigation-choices"
);

const investigationCallbacks = [
  investigationCallback({
    eventId: "EV_CH11_INVESTIGATE_CROSSCHECK",
    flag: "p3.ch11_crosschecked_logs",
    title: "엇갈린 17초",
    summary: "두 단말의 통과 시각은 17초 어긋나 있었고, 늦게 찍힌 도장만 봉쇄 회랑으로 사람을 밀어냈다.",
    dialogue: "고장 난 게 아니라 늦은 기록을 정답으로 삼은 거야. 이 17초면 누가 규칙을 바꿨는지 추적할 수 있어.",
    aftermath: "오류 로그에 조작 순서가 생겼지만 예비 전력 표시등 하나가 완전히 꺼졌다.",
    emphasis: "공개 증거 +1 / 현장 전력 -1",
    choiceId: "ch11_crosscheck_continue",
    choiceLabel: "17초 차이를 감사 기록으로 가져간다",
    preview: "조작 순서가 드러난 원본 대조 결과를 앵커 결론과 비교한다.",
    carryLine: "원본의 17초 차이가 다음 결론의 기준으로 남는다."
  }),
  investigationCallback({
    eventId: "EV_CH11_INVESTIGATE_PUBLISH",
    flag: "p3.ch11_published_deleted",
    title: "지워지기 전의 이름",
    summary: "삭제 명단이 공용 화면에 복제되자 봉쇄 회랑 안쪽에서 자신의 이름을 알아본 사람들이 동시에 고개를 들었다.",
    dialogue: "이제 없던 사람으로 만들 수는 없어. 대신 저 이름을 노리는 쪽도 같은 화면을 보고 있어.",
    aftermath: "증거는 빠르게 퍼졌고, 구조를 기다리던 생존자의 위치도 함께 공개 기록에 묶였다.",
    emphasis: "공개 증거 +2 / 희생 부담 +1",
    choiceId: "ch11_publish_continue",
    choiceLabel: "노출된 명단을 닫지 않고 앵커로 간다",
    preview: "입증력과 생존자 노출을 함께 안고 공개 결론을 검토한다.",
    carryLine: "공개된 이름과 노출된 위치가 같은 증거 묶음으로 남는다."
  }),
  investigationCallback({
    eventId: "EV_CH11_INVESTIGATE_PROTECT",
    flag: "p3.ch11_protected_witness",
    title: "빈칸으로 만든 퇴로",
    summary: "공개 화면에서 증언 기록 하나를 내리자 의료 표식이 붙은 예비선에 사람 한 명이 들어갈 빈칸이 생겼다.",
    dialogue: "기록을 버린 건 아니야. 지금은 살아 있는 증언자가 원본이야. 다만 밖에서는 우리 말을 덜 믿겠지.",
    aftermath: "증언자는 어둠 속으로 빠졌고, 사건 보드에는 입증되지 않은 연결선 하나가 회색으로 남았다.",
    emphasis: "의료 예비 +1 / 공개 증거 -1",
    choiceId: "ch11_protect_continue",
    choiceLabel: "회색 연결선을 남긴 채 앵커로 간다",
    preview: "보호한 증언자와 낮아진 입증력을 함께 놓고 비공개 결론을 검토한다.",
    carryLine: "살아 있는 증언자와 비어 버린 공개 칸이 함께 다음 판단으로 넘어간다."
  })
];

ensureEventAfter("EV_CH11_APPROACH", investigationCallbacks[0], "callback:crosscheck");
ensureEventAfter("EV_CH11_INVESTIGATE_CROSSCHECK", investigationCallbacks[1], "callback:publish");
ensureEventAfter("EV_CH11_INVESTIGATE_PUBLISH", investigationCallbacks[2], "callback:protect");
ensureNodeEvents(
  "CH11_N02",
  "EV_CH11_APPROACH",
  investigationCallbacks.map((targetEvent) => targetEvent.event_id),
  "node:investigation-callbacks"
);

const anchor = findEvent("EV_CH11_ANCHOR");
setValue(
  anchor.text,
  "summary",
  "조사 결과를 앵커에 고정한다. 원본 대조를 감사 기록으로 잠그거나, 공개 증거를 배포하거나, 아직 입증되지 않은 생존 신호의 퇴로를 우선할 수 있다.",
  "anchor:summary"
);
setValue(
  findBlock(anchor, "b_bvkl6b"),
  "lines",
  ["중계 앵커의 세 슬롯은 감사 원본, 공개 증거, 입증되지 않은 생존 신호 중 하나만 우선 신호로 내보낼 수 있었다."],
  "anchor:narration"
);
setValue(findBlock(anchor, "b_ghle3l"), "speaker_id", "npc_park_isaac", "anchor:speaker");
setValue(
  findBlock(anchor, "b_ghle3l"),
  "lines",
  ["조사한 것과 방송할 것은 같은 말이 아니야.", "어떤 결론을 먼저 내보낼지 정하면 나머지는 다음 현장에서 다시 증명해야 해."],
  "anchor:dialogue"
);
setValue(
  findBlock(anchor, "b_ghle3l"),
  "emphasis",
  "감사 원본 · 공개 증거 · 생존 신호",
  "anchor:emphasis"
);
setValue(
  findBlock(anchor, "b_x7d0nj"),
  "lines",
  ["박이삭은 전송 레버에 손을 올리지 않고, 플레이어가 고른 조사 기록을 세 슬롯 위에 나란히 놓았다."],
  "anchor:closing-line"
);
setValue(
  anchor.text,
  "body",
  [
    findBlock(anchor, "b_bvkl6b").lines[0],
    `박이삭: ${findBlock(anchor, "b_ghle3l").lines.join(" ")}`,
    findBlock(anchor, "b_x7d0nj").lines[0]
  ],
  "anchor:body"
);
setValue(
  anchor.text,
  "carry_line",
  "고정한 조사 결론이 이후 현장 행동의 증거·전력·희생 기준이 된다.",
  "anchor:carry-line"
);
replaceOwnedChoices(
  anchor,
  [
    {
      choice_id: "ch11_anchor_audit_finding",
      label: "17초 차이를 감사 원본으로 잠근다",
      conditions: ["p3.public_evidence>=1", "power_router>=1"],
      condition_hint: "공개 증거 1개와 현장 전력 1칸이 있어야 원본 검증 신호를 유지할 수 있습니다.",
      preview: "증거 한 건을 원본 검증선에 고정하고 전력 한 칸을 더 쓴다. 감사 기준은 강해지지만 후반 전력은 줄어든다.",
      effects: [
        { op: "set_flag", target: "flag:ch11_anchor_secured", value: true },
        { op: "set_flag", target: "flag:p3.ch11_anchor_audit", value: true },
        { op: "add_stat", target: "audit_lane", value: 1 },
        { op: "add_stat", target: "signal_decoder", value: 1 },
        { op: "sub_stat", target: "power_router", value: 1 },
        { op: "add_stat", target: "p3.power_margin", value: 1 }
      ],
      next_event_id: "EV_CH11_FIELD_HUB",
      gain_label: "감사선 +1·신호 해독 +1",
      cost_label: "현장 전력 -1",
      risk_label: "후반 검증 전력 부족"
    },
    {
      choice_id: "ch11_anchor_public_finding",
      label: "삭제 명단을 공개 증거로 배포한다",
      conditions: ["p3.public_evidence>=2"],
      condition_hint: "서로 대조 가능한 공개 증거 2개 이상이 필요합니다.",
      preview: "두 건 이상의 증거를 공용 신호로 배포한다. 사건은 숨기기 어려워지지만 노출된 이름의 부담이 남는다.",
      effects: [
        { op: "set_flag", target: "flag:ch11_anchor_secured", value: true },
        { op: "set_flag", target: "flag:p3.ch11_anchor_public", value: true },
        { op: "add_stat", target: "evidence_lane", value: 1 },
        { op: "add_stat", target: "p3.sacrifice_load", value: 1 }
      ],
      next_event_id: "EV_CH11_FIELD_HUB",
      gain_label: "증거선 +1·공개 결론 고정",
      cost_label: "희생 부담 +1",
      risk_label: "명단 속 생존자 재노출"
    },
    {
      choice_id: "ch11_anchor_reserve_finding",
      label: "입증되지 않은 생존 신호를 예비선으로 보낸다",
      conditions: [],
      preview: "공개 결론보다 아직 확인되지 않은 생존 신호의 퇴로를 우선한다. 누구나 선택할 수 있지만 판단을 보류한 책임은 남는다.",
      effects: [
        { op: "set_flag", target: "flag:ch11_anchor_secured", value: true },
        { op: "set_flag", target: "flag:p3.ch11_anchor_reserve", value: true },
        { op: "add_stat", target: "reserve_lane", value: 1 },
        { op: "add_stat", target: "p3.medical_reserve", value: 1 },
        { op: "add_stat", target: "p3.sacrifice_load", value: 1 }
      ],
      next_event_id: "EV_CH11_FIELD_HUB",
      gain_label: "예비선 +1·의료 예비 +1",
      cost_label: "희생 부담 +1",
      risk_label: "공개 결론 지연"
    }
  ],
  new Set([
    "ch11_anchor_hold",
    "ch11_anchor_people",
    "ch11_anchor_audit_finding",
    "ch11_anchor_public_finding",
    "ch11_anchor_protected_finding",
    "ch11_anchor_reserve_finding"
  ]),
  "anchor:three-investigation-findings"
);

const caseWidgetEvents = [
  entry,
  route,
  findEvent("EV_CH11_ROUTE_AUDIT"),
  findEvent("EV_CH11_ROUTE_EVIDENCE"),
  findEvent("EV_CH11_ROUTE_RESERVE"),
  approach,
  ...investigationCallbacks.map((targetEvent) => findEvent(targetEvent.event_id)),
  anchor,
  findEvent("EV_CH11_FIELD_HUB"),
  findEvent("EV_CH11_ACTION_A"),
  findEvent("EV_CH11_ACTION_B"),
  findEvent("EV_CH11_PREP"),
  findEvent("EV_CH11_BOSS"),
  findEvent("EV_CH11_RESULT")
];
for (const targetEvent of caseWidgetEvents) setWidgets(targetEvent, `${targetEvent.event_id}:case-integrity-widget`);

const chapterWidgets = chapter.ui_profile?.special_widgets;
if (!Array.isArray(chapterWidgets)) throw new Error("Missing CH11 special widget list");
setValue(
  chapter.ui_profile,
  "special_widgets",
  ["case_integrity", ...chapterWidgets.filter((widgetId) => widgetId !== "case_integrity")],
  "chapter:case-integrity-widget"
);

for (const targetEvent of chapter.events) {
  for (const targetChoice of targetEvent.choices ?? []) {
    const nextEffects = (targetChoice.effects ?? []).filter(
      (effect) => !(effect.op === "add_stat" && effect.target === "queue_pressure")
    );
    if (!same(nextEffects, targetChoice.effects)) {
      targetChoice.effects = nextEffects;
      mark(`${targetEvent.event_id}/${targetChoice.choice_id}:remove-p2-queue-mutation`);
    }
  }
}

fs.writeFileSync(chapterPath, `${JSON.stringify(chapter, null, 2)}\n`, "utf8");
console.log(`[wave10-p3-investigation] changed=${changes.length}`);
for (const change of changes) console.log(`- ${change}`);
