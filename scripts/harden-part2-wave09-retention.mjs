import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const chapterPath = path.join(root, "private", "content", "data", "chapters", "ch06.json");
const chapter = JSON.parse(fs.readFileSync(chapterPath, "utf8").replace(/^\uFEFF/u, ""));
const changes = [];

function mark(label) {
  changes.push(label);
}

function same(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function setValue(target, key, value, label) {
  if (same(target[key], value)) return;
  target[key] = value;
  mark(label);
}

function findEvent(eventId) {
  const found = chapter.events.find((entry) => entry.event_id === eventId);
  if (!found) throw new Error(`Missing CH06 event: ${eventId}`);
  return found;
}

function findChoice(targetEvent, choiceId) {
  const found = targetEvent.choices.find((entry) => entry.choice_id === choiceId);
  if (!found) throw new Error(`Missing choice ${choiceId} in ${targetEvent.event_id}`);
  return found;
}

function ensureEffect(targetChoice, effect, label) {
  const found = targetChoice.effects.some(
    (entry) => entry.op === effect.op && entry.target === effect.target && entry.value === effect.value
  );
  if (found) return;
  targetChoice.effects.push(effect);
  mark(label);
}

function removeEffect(targetChoice, predicate, label) {
  const next = targetChoice.effects.filter((entry) => !predicate(entry));
  if (next.length === targetChoice.effects.length) return;
  targetChoice.effects = next;
  mark(label);
}

function prependWidget(target, widgetId, label) {
  const widgets = target.presentation?.widget_overrides ?? target.special_widgets;
  if (!Array.isArray(widgets)) throw new Error(`Missing widget list: ${label}`);
  const next = [widgetId, ...widgets.filter((entry) => entry !== widgetId)];
  if (same(widgets, next)) return;
  widgets.splice(0, widgets.length, ...next);
  mark(label);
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

function replaceOwnedChoices(targetEvent, definitions, ownedChoiceIds, label) {
  const unknown = targetEvent.choices.filter((choice) => !ownedChoiceIds.has(choice.choice_id));
  if (unknown.length > 0) {
    throw new Error(`Refusing to overwrite unknown choices in ${targetEvent.event_id}: ${unknown.map((choice) => choice.choice_id).join(",")}`);
  }
  setValue(targetEvent, "choices", definitions, label);
}

function approachCallback({
  eventId,
  flag,
  title,
  summary,
  line,
  aftermath,
  carryLine,
  choiceId,
  choiceLabel,
  continuePreview,
  emphasis
}) {
  return {
    event_id: eventId,
    event_type: "dialogue",
    node_id: "CH06_N02",
    title,
    repeatable: false,
    once_per_run: true,
    priority: 93,
    conditions: [`flag:${flag}`],
    presentation: {
      layout: "choice",
      art_key: "ch06_approach",
      music_key: "ch06_approach",
      widget_overrides: [
        "gate_stability",
        "queue_pressure",
        "flood_pressure",
        "pursuit_meter",
        "stamp_auth"
      ]
    },
    text: {
      summary,
      body: [summary, `도재윤: ${line}`, aftermath],
      scene_blocks: [
        {
          block_id: `${eventId.toLowerCase()}_n1`,
          kind: "narration",
          lines: [summary]
        },
        {
          block_id: `${eventId.toLowerCase()}_d1`,
          kind: "dialogue",
          speaker_id: "npc_do_jaeyoon",
          speaker_label: "도재윤",
          lines: [line],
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
    npc_ids: ["npc_do_jaeyoon", "npc_yoo_minha", "npc_jung_noah"],
    loot_table_ids: ["lt_ch04_logistics"],
    choices: [
      {
        choice_id: choiceId,
        label: choiceLabel,
        conditions: [],
        preview: continuePreview,
        effects: [],
        next_event_id: "EV_CH06_ANCHOR",
        gain_label: "압력 교환 결과 확인",
        cost_label: "되돌리기 불가",
        risk_label: "다음 앵커에 누적"
      }
    ],
    on_enter_effects: [],
    on_complete_effects: []
  };
}

const entry = findEvent("EV_CH06_ENTRY");
const truthEntry = findChoice(entry, "ch06_entry_from_truth");
ensureEffect(truthEntry, { op: "add_stat", target: "queue_pressure", value: 1 }, "entry/truth:queue-cost");
setValue(truthEntry, "cost_label", "검문 확인 지연·대기열 +1", "entry/truth:cost-label");
setValue(truthEntry, "risk_label", "공식 기록 밖 인원 배제", "entry/truth:risk-label");

const compassionEntry = findChoice(entry, "ch06_entry_from_compassion");
ensureEffect(compassionEntry, { op: "add_stat", target: "queue_pressure", value: 1 }, "entry/compassion:queue-cost");
setValue(compassionEntry, "cost_label", "명단 대조·대기열 +1", "entry/compassion:cost-label");
setValue(compassionEntry, "risk_label", "증언자 노출과 뒤줄 지연", "entry/compassion:risk-label");

const route = findEvent("EV_CH06_ROUTE");
const officialRoute = findChoice(route, "ch06_route_official");
ensureEffect(officialRoute, { op: "add_stat", target: "queue_pressure", value: 1 }, "route/official:queue-cost");
setValue(officialRoute, "cost_label", "대기열 압력 +1", "route/official:cost-label");
setValue(officialRoute, "risk_label", "공식 확인 중 뒤줄 지연", "route/official:risk-label");

const officialCallback = findChoice(findEvent("EV_CH06_ROUTE_OFFICIAL"), "ch06_official_advance");
removeEffect(
  officialCallback,
  (effect) => effect.op === "add_stat" && effect.target === "queue_pressure",
  "route/official-callback:move-cost-to-decision"
);

const approach = findEvent("EV_CH06_APPROACH");
setValue(approach.text, "summary", "붕괴 직전의 관문에서 대기열과 침수 중 어느 압력을 지금 낮출지, 또는 이름을 남기기 위해 둘 다 감수할지 정한다.", "approach:summary");
setValue(approach.text, "carry_line", "낮춘 압력 하나와 떠안은 압력 하나가 다음 검문 앵커의 조건이 된다.", "approach:carry-line");
setValue(approach.text.scene_blocks[1], "speaker_id", "npc_do_jaeyoon", "approach:speaker");
replaceOwnedChoices(approach, [
  {
    choice_id: "ch06_approach_relieve_queue",
    label: "앞줄 압력을 뒤 수문으로 흘린다",
    conditions: ["queue_pressure>=1"],
    condition_hint: "대기열 압력이 1 이상일 때 앞줄 병목을 한 칸 낮출 수 있습니다.",
    preview: "대기열 한 칸을 즉시 낮추는 대신 수문 아래 침수 압력이 한 칸 오른다.",
    effects: [
      { op: "sub_stat", target: "queue_pressure", value: 1 },
      { op: "add_stat", target: "flood_pressure", value: 1 },
      { op: "set_flag", target: "flag:p2.approach_queue_relief", value: true }
    ],
    next_event_id: "EV_CH06_APPROACH_QUEUE",
    gain_label: "대기열 압력 -1",
    cost_label: "침수 압력 +1",
    risk_label: "뒤 수문 수위 상승"
  },
  {
    choice_id: "ch06_approach_relieve_flood",
    label: "배수판을 닫아 수위를 늦춘다",
    conditions: ["flood_pressure>=1"],
    condition_hint: "침수 압력이 1 이상일 때 수위를 한 칸 낮출 수 있습니다.",
    preview: "침수 압력 한 칸을 즉시 낮추는 대신 닫힌 배수판 앞에 대기열이 한 칸 쌓인다.",
    effects: [
      { op: "sub_stat", target: "flood_pressure", value: 1 },
      { op: "add_stat", target: "queue_pressure", value: 1 },
      { op: "set_flag", target: "flag:p2.approach_flood_relief", value: true }
    ],
    next_event_id: "EV_CH06_APPROACH_FLOOD",
    gain_label: "침수 압력 -1",
    cost_label: "대기열 압력 +1",
    risk_label: "닫힌 배수판 앞 병목"
  },
  {
    choice_id: "ch06_approach_register_people",
    label: "약한 줄에 이름표를 묶는다",
    conditions: [],
    preview: "도장과 증언을 한 칸씩 확보하지만 기록 대조가 늦어져 대기열 압력이 한 칸 오른다.",
    effects: [
      { op: "add_stat", target: "stamp_auth", value: 1 },
      { op: "add_stat", target: "capacity_ethics", value: 1 },
      { op: "add_stat", target: "queue_pressure", value: 1 },
      { op: "set_flag", target: "flag:p2.approach_people_registered", value: true }
    ],
    next_event_id: "EV_CH06_APPROACH_REGISTER",
    gain_label: "도장 인증·수용 윤리 +1",
    cost_label: "대기열 압력 +1",
    risk_label: "기록자와 약한 줄 노출"
  }
], new Set([
  "ch06_approach_a",
  "ch06_approach_b",
  "ch06_approach_relieve_queue",
  "ch06_approach_relieve_flood",
  "ch06_approach_register_people"
]), "approach:three-pressure-choices");

const callbacks = [
  approachCallback({
    eventId: "EV_CH06_APPROACH_QUEUE",
    flag: "p2.approach_queue_relief",
    title: "앞줄 병목 해소",
    summary: "앞줄은 한 칸 움직였지만 넘긴 물살이 뒤 수문 철판을 두드리기 시작했다.",
    line: "줄은 숨을 쉬었어. 대신 뒤 수문이 한 번 더 버티면 끝이야.",
    aftermath: "앞줄의 숨통과 뒤 수문의 진동이 서로 다른 경보로 남았다.",
    carryLine: "뒤 수문의 진동 횟수를 세며 검문 앵커로 이동한다.",
    emphasis: "대기열 -1 / 침수 +1",
    choiceId: "ch06_approach_queue_continue",
    choiceLabel: "뒤 수문 진동을 확인하고 이동한다",
    continuePreview: "낮아진 대기열과 오른 침수 수위를 비교한 뒤 앵커 선택으로 넘어간다."
  }),
  approachCallback({
    eventId: "EV_CH06_APPROACH_FLOOD",
    flag: "p2.approach_flood_relief",
    title: "침수선 지연",
    summary: "배수판이 닫히며 발목의 물은 빠졌지만 젖은 신분표 줄이 난간까지 밀려났다.",
    line: "물은 늦췄어. 이제 사람 쪽 압력을 네가 받아야 해.",
    aftermath: "낮아진 수위만큼 난간 앞 줄이 더 단단히 뭉쳤다.",
    carryLine: "밀려난 줄의 손목띠를 세며 검문 앵커로 이동한다.",
    emphasis: "침수 -1 / 대기열 +1",
    choiceId: "ch06_approach_flood_continue",
    choiceLabel: "밀려난 줄을 확인하고 이동한다",
    continuePreview: "낮아진 침수와 오른 대기열을 비교한 뒤 앵커 선택으로 넘어간다."
  }),
  approachCallback({
    eventId: "EV_CH06_APPROACH_REGISTER",
    flag: "p2.approach_people_registered",
    title: "이름표 결속",
    summary: "젖은 손목띠에 이름이 남는 동안 뒤줄의 호흡과 경보음이 같은 박자로 빨라졌다.",
    line: "이름은 남았어. 이 지연까지 기록에서 지우면 안 돼.",
    aftermath: "남은 이름과 늦어진 줄이 같은 기록 묶음에 찍혔다.",
    carryLine: "젖은 이름표 묶음을 들고 검문 앵커로 이동한다.",
    emphasis: "도장·수용 윤리 +1 / 대기열 +1",
    choiceId: "ch06_approach_register_continue",
    choiceLabel: "기록 묶음을 들고 이동한다",
    continuePreview: "확보한 도장·수용 윤리와 오른 대기열을 확인하고 앵커 선택으로 넘어간다."
  })
];

for (const definition of callbacks) ensureEventAfter("EV_CH06_APPROACH", definition, `${definition.event_id}:upsert`);

const node = chapter.nodes.find((entryNode) => entryNode.node_id === "CH06_N02");
if (!node) throw new Error("Missing CH06_N02");
const callbackIds = callbacks.map((entry) => entry.event_id);
const nodeEventIds = node.event_ids.filter((eventId) => !callbackIds.includes(eventId));
const approachIndex = nodeEventIds.indexOf("EV_CH06_APPROACH");
nodeEventIds.splice(approachIndex + 1, 0, ...callbackIds);
setValue(node, "event_ids", nodeEventIds, "CH06_N02:approach-callbacks");

const anchor = findEvent("EV_CH06_ANCHOR");
setValue(anchor.text.scene_blocks[1], "speaker_id", "npc_do_jaeyoon", "anchor:speaker");
setValue(anchor.text, "summary", "검문 앵커 하나로 질서, 증언, 우회 중 무엇을 붙들지 정한다. 선택하지 않은 두 방식은 다음 경보까지 복구되지 않는다.", "anchor:summary");
replaceOwnedChoices(anchor, [
  {
    choice_id: "ch06_anchor_order",
    label: "도장 기준선을 앵커에 건다",
    conditions: [],
    preview: "공식선이 한 칸 강해지지만 확인 절차 때문에 대기열 압력이 한 칸 오른다.",
    effects: [
      { op: "set_flag", target: "flag:ch06_anchor_secured", value: true },
      { op: "set_flag", target: "flag:p2.anchor_order", value: true },
      { op: "add_stat", target: "official_lane", value: 1 },
      { op: "add_stat", target: "queue_pressure", value: 1 }
    ],
    next_event_id: "EV_CH06_FIELD_HUB",
    gain_label: "공식선 +1",
    cost_label: "대기열 압력 +1",
    risk_label: "도장 밖 인원 배제"
  },
  {
    choice_id: "ch06_anchor_witness",
    label: "사람과 이름표를 함께 묶는다",
    conditions: [],
    preview: "증언선이 한 칸 강해지지만 구조 속도가 늦어져 침수 압력이 한 칸 오른다.",
    effects: [
      { op: "set_flag", target: "flag:ch06_anchor_secured", value: true },
      { op: "set_flag", target: "flag:p2.anchor_witness", value: true },
      { op: "add_stat", target: "witness_chain", value: 1 },
      { op: "add_stat", target: "flood_pressure", value: 1 }
    ],
    next_event_id: "EV_CH06_FIELD_HUB",
    gain_label: "증언선 +1",
    cost_label: "침수 압력 +1",
    risk_label: "구조 속도 저하"
  },
  {
    choice_id: "ch06_anchor_broker",
    label: "배수관 우회선을 앵커에 숨긴다",
    conditions: [],
    preview: "우회선이 한 칸 강해지지만 노출된 결속 흔적 때문에 추적 지수가 한 칸 오른다.",
    effects: [
      { op: "set_flag", target: "flag:ch06_anchor_secured", value: true },
      { op: "set_flag", target: "flag:p2.anchor_broker", value: true },
      { op: "add_stat", target: "broker_lane", value: 1 },
      { op: "add_stat", target: "pursuit_meter", value: 1 }
    ],
    next_event_id: "EV_CH06_FIELD_HUB",
    gain_label: "우회선 +1",
    cost_label: "추적 지수 +1",
    risk_label: "숨은 결속 흔적 노출"
  }
], new Set([
  "ch06_anchor_hold",
  "ch06_anchor_people",
  "ch06_anchor_order",
  "ch06_anchor_witness",
  "ch06_anchor_broker"
]), "anchor:three-route-choices");

const sluiceChoice = findChoice(findEvent("EV_CH06_ACTION_B"), "ch06_sluice_1");
setValue(sluiceChoice, "conditions", ["flood_pressure>=1", "flood_pressure<=2"], "action-b/sluice-1:underflow-guard");

prependWidget(chapter.ui_profile, "gate_stability", "ui-profile:gate-stability");
for (const eventId of [
  "EV_CH06_ENTRY",
  "EV_CH06_ROUTE",
  "EV_CH06_APPROACH",
  "EV_CH06_APPROACH_QUEUE",
  "EV_CH06_APPROACH_FLOOD",
  "EV_CH06_APPROACH_REGISTER",
  "EV_CH06_ANCHOR",
  "EV_CH06_FIELD_HUB",
  "EV_CH06_PREP",
  "EV_CH06_BOSS"
]) prependWidget(findEvent(eventId), "gate_stability", `${eventId}:gate-stability`);

if (changes.length > 0) fs.writeFileSync(chapterPath, `${JSON.stringify(chapter, null, 2)}\n`, "utf8");

console.log(`[part2-wave09-retention] changed=${changes.length}`);
for (const change of changes) console.log(`- ${change}`);
