import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const chapterDir = path.join(root, "private", "content", "data", "chapters");
const chapters = new Map();
const changes = [];

function chapter(number) {
  if (!chapters.has(number)) {
    const filePath = path.join(chapterDir, `ch${String(number).padStart(2, "0")}.json`);
    chapters.set(number, {
      filePath,
      data: JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, "")),
      changed: false
    });
  }
  return chapters.get(number);
}

function event(number, eventId) {
  const record = chapter(number);
  const found = record.data.events.find((entry) => entry.event_id === eventId);
  if (!found) throw new Error(`Missing CH${number} event: ${eventId}`);
  return found;
}

function choice(targetEvent, choiceId) {
  const found = targetEvent.choices.find((entry) => entry.choice_id === choiceId);
  if (!found) throw new Error(`Missing choice ${choiceId} in ${targetEvent.event_id}`);
  return found;
}

function sceneBlock(targetEvent, blockId) {
  const found = targetEvent.text?.scene_blocks?.find((entry) => entry.block_id === blockId);
  if (!found) throw new Error(`Missing scene block ${blockId} in ${targetEvent.event_id}`);
  return found;
}

function mark(number, label) {
  chapter(number).changed = true;
  changes.push(`CH${String(number).padStart(2, "0")}:${label}`);
}

function setValue(number, target, key, value, label) {
  if (JSON.stringify(target[key]) === JSON.stringify(value)) return;
  target[key] = value;
  mark(number, label);
}

function ensureArrayValue(number, values, value, label) {
  if (values.includes(value)) return;
  values.push(value);
  mark(number, label);
}

function ensureChoice(number, targetEvent, definition, label) {
  const index = targetEvent.choices.findIndex((entry) => entry.choice_id === definition.choice_id);
  if (index >= 0) {
    if (JSON.stringify(targetEvent.choices[index]) !== JSON.stringify(definition)) {
      targetEvent.choices[index] = definition;
      mark(number, label);
    }
    return;
  }
  targetEvent.choices.push(definition);
  mark(number, label);
}

function replaceEffect(number, targetChoice, predicate, replacement, label) {
  const index = targetChoice.effects.findIndex(predicate);
  if (index < 0) throw new Error(`Missing expected effect for ${targetChoice.choice_id}: ${label}`);
  if (JSON.stringify(targetChoice.effects[index]) === JSON.stringify(replacement)) return;
  targetChoice.effects[index] = replacement;
  mark(number, label);
}

function removeEffect(number, targetChoice, predicate, label) {
  const next = targetChoice.effects.filter((entry) => !predicate(entry));
  if (next.length === targetChoice.effects.length) return;
  targetChoice.effects = next;
  mark(number, label);
}

function setSpeaker(number, eventId, blockId, speakerId) {
  const block = sceneBlock(event(number, eventId), blockId);
  setValue(number, block, "speaker_id", speakerId, `${eventId}/${blockId}:speaker_id=${speakerId}`);
}

const ch06Route = event(6, "EV_CH06_ROUTE");
const ch06Witness = choice(ch06Route, "ch06_route_witness");
if (!ch06Witness.effects.some((entry) => entry.op === "add_stat" && entry.target === "queue_pressure")) {
  ch06Witness.effects.push({ op: "add_stat", target: "queue_pressure", value: 1 });
  mark(6, "EV_CH06_ROUTE/ch06_route_witness:queue_pressure_cost");
}
setValue(6, ch06Witness, "cost_label", "대기열 압력 +1", "EV_CH06_ROUTE/ch06_route_witness:cost_label");
setValue(6, ch06Witness, "risk_label", "기록 중 대기열 압력 +1", "EV_CH06_ROUTE/ch06_route_witness:risk_label");

ensureChoice(10, event(10, "EV_CH10_BOSS"), {
  choice_id: "ch10_boss_broker",
  label: "배수관 우회로 부두 하부를 연다",
  conditions: ["route.current=broker_lane"],
  preview: "부두 아래 배수관을 열어 붕괴선 뒤쪽 탈출로를 만든다. 우회는 살아남지만 추적등이 다시 붙는다.",
  effects: [
    { op: "set_flag", target: "flag:ch10_boss_clear", value: true },
    { op: "add_stat", target: "broker_lane", value: 1 },
    { op: "add_stat", target: "pursuit_meter", value: 1 }
  ],
  next_event_id: "EV_CH10_RESULT",
  condition_hint: "브로커 노선을 고정한 경우 부두 하부 우회로를 열 수 있습니다.",
  gain_label: "우회선 +1",
  cost_label: "추적 지수 +1",
  risk_label: "추적 지수 +1: 드러난 배수관"
}, "EV_CH10_BOSS:broker_payoff_choice");

for (const [eventId, blockId] of [
  ["EV_CH06_ROUTE_OFFICIAL", "ev_ch06_route_official_d1"],
  ["EV_CH06_ROUTE_BROKER", "ev_ch06_route_broker_d1"],
  ["EV_CH06_ROUTE_WITNESS", "ev_ch06_route_witness_d1"]
]) setSpeaker(6, eventId, blockId, "npc_do_jaeyoon");

for (const [eventId, blockId] of [
  ["EV_CH08_ROUTE_OFFICIAL", "ev_ch08_route_official_d1"],
  ["EV_CH08_ROUTE_BROKER", "ev_ch08_route_broker_d1"],
  ["EV_CH08_ROUTE_WITNESS", "ev_ch08_route_witness_d1"]
]) setSpeaker(8, eventId, blockId, "npc_han_somyeong");

const ch11Route = event(11, "EV_CH11_ROUTE");
const ch11Audit = choice(ch11Route, "ch11_route_audit");
removeEffect(11, ch11Audit, (entry) => entry.op === "add_stat" && entry.target === "queue_pressure", "EV_CH11_ROUTE/ch11_route_audit:remove_p2_pressure");
setValue(11, ch11Audit, "cost_label", "현장 전력 -1", "EV_CH11_ROUTE/ch11_route_audit:cost_label");
setValue(11, ch11Audit, "risk_label", "전력 소진 시 이후 해독 제한", "EV_CH11_ROUTE/ch11_route_audit:risk_label");

const ch11Reserve = choice(ch11Route, "ch11_route_reserve");
replaceEffect(
  11,
  ch11Reserve,
  (entry) => entry.op === "add_stat" && (entry.target === "queue_pressure" || entry.target === "p3.sacrifice_load"),
  { op: "add_stat", target: "p3.sacrifice_load", value: 1 },
  "EV_CH11_ROUTE/ch11_route_reserve:p3_sacrifice_cost"
);
setValue(11, ch11Reserve, "cost_label", "희생 부담 +1", "EV_CH11_ROUTE/ch11_route_reserve:cost_label");
setValue(11, ch11Reserve, "risk_label", "본선 인력의 희생 기록", "EV_CH11_ROUTE/ch11_route_reserve:risk_label");

for (const [number, eventId, blockId] of [
  [11, "EV_CH11_ROUTE_AUDIT", "ev_ch11_route_audit_d1"],
  [11, "EV_CH11_ROUTE_EVIDENCE", "ev_ch11_route_evidence_d1"],
  [11, "EV_CH11_ROUTE_RESERVE", "ev_ch11_route_reserve_d1"],
  [12, "EV_CH12_ROUTE_AUDIT", "ev_ch12_route_audit_d1"],
  [12, "EV_CH12_ROUTE_EVIDENCE", "ev_ch12_route_evidence_d1"],
  [12, "EV_CH12_ROUTE_RESERVE", "ev_ch12_route_reserve_d1"]
]) setSpeaker(number, eventId, blockId, "npc_park_isaac");

ensureChoice(15, event(15, "EV_CH15_BOSS"), {
  choice_id: "ch15_boss_reveal",
  label: "봉인 로그 원본을 공개한다",
  conditions: [
    "route.current=evidence_lane",
    "p3.public_evidence>=2",
    "p3.power_margin>=2",
    "power_router>=1"
  ],
  preview: "누적 증거와 남겨 둔 전력 한 칸으로 봉인 절차를 역추적한다. 원본은 열리지만 현장 부담이 이름으로 남는다.",
  effects: [
    { op: "set_flag", target: "flag:ch15_boss_clear", value: true },
    { op: "set_flag", target: "flag:p3.archive_revealed", value: true },
    { op: "add_stat", target: "evidence_lane", value: 1 },
    { op: "sub_stat", target: "power_router", value: 1 },
    { op: "add_stat", target: "p3.power_margin", value: 1 },
    { op: "add_stat", target: "p3.sacrifice_load", value: 1 }
  ],
  next_event_id: "EV_CH15_RESULT",
  condition_hint: "증거 노선과 공개 증거 2, 누적 전력 여유 2, 현재 전력 1 이상이 필요합니다.",
  gain_label: "증거선 +1·봉인 로그 공개",
  cost_label: "현장 전력 -1·희생 부담 +1",
  risk_label: "증거 원본과 잔류자 노출"
}, "EV_CH15_BOSS:evidence_reveal_choice");

for (const number of [16, 17, 18, 19, 20]) {
  const widgets = chapter(number).data.ui_profile?.special_widgets;
  if (!Array.isArray(widgets)) throw new Error(`CH${number} has no ui_profile.special_widgets`);
  ensureArrayValue(number, widgets, "verdict_lock", "ui_profile:verdict_lock");
}
for (const [number, eventId] of [
  [16, "EV_CH16_ENTRY"],
  [19, "EV_CH19_VERDICT_DRAFT"],
  [20, "EV_CH20_VERDICT"]
]) {
  const widgets = event(number, eventId).presentation.widget_overrides;
  ensureArrayValue(number, widgets, "verdict_lock", `${eventId}:verdict_lock`);
}

for (const { filePath, data, changed } of chapters.values()) {
  if (!changed) continue;
  fs.writeFileSync(filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

console.log(`[wave08-product-floors] changed=${changes.length}`);
for (const item of changes) console.log(`- ${item}`);
