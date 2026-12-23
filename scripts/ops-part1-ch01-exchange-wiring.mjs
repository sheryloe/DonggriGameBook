#!/usr/bin/env node
// CH01 교환 2건 배선 (APR-DGB-QUEST-003). 4단계 — 여기서 처음으로 로직이 바뀐다.
//
// 착수 전 실측으로 계획서 수치 3건을 고쳤다(P1_QUEST_REDESIGN_PLAN.md「4단계 착수 전 확인」).
//   · carry_weight는 rewards.ts:569에서 매번 재계산되는 파생값이라 효과 대상이 될 수 없다.
//   · 기존 선택지에 remove_item을 얹으면 itemSemantics.ts:174가 그 선택지를 잠근다. 경로 선택지를
//     물자로 잠그지 않도록 두 교환 모두 **형제 선택지를 신설**한다. 무료 경로는 그대로 남는다.
//   · 같은 선택지에 한 스탯의 가감을 섞으면 audit-part1-choice-effect-amounts가 합산해 깨진다.
//     할인은 기존 소음 +2에 `!flag` 가드를 다는 방식으로 표현한다(수치 효과는 하나뿐).
//
//   교환 ① 옥상 유인 송출
//     지급  ch01_scavenge_open      += grant_item itm_battery_pack 1
//     소모  EV_CH01_ROOFTOP_SIGNAL  += ch01_signal_rooftop_lure (배터리 1, cut_broadcast와 같은 경로 효과,
//                                    flag:ch01_rooftop_lure_set) → 결과 이벤트 신설
//     회수  ch01_escape_fast        noise +2 에 meta.if "!flag:ch01_rooftop_lure_set"
//   교환 ② 정노아 동행
//     지급  ch01_extract_salvage    += grant_item itm_ration_bar 1
//     소모  EV_CH01_EXIT_CHECK      += ch01_exit_escort (식량바 1, flag:ch01_noah_escort,
//                                    add_trust trust.npc_jung_noah 1, 소음 0) → 결과 이벤트 신설
//     회수  같은 장: 소음 0으로 위협 위치 확인. 다음 장: CH02 ch02_finish 가 trust>=1 이면 큰 가방 지급(기존 배선)
//   예고    EV_CH01_BRIEFING 윤해인 2줄, EV_CH01_EXTRACTION_PREP 정노아 2줄
//
//   node scripts/ops-part1-ch01-exchange-wiring.mjs --plan
//   node scripts/ops-part1-ch01-exchange-wiring.mjs --apply --confirm-part1-ch01-exchange-wiring \
//        --plan-digest=<sha256> --attempt-id=<YYYYMMDDTHHMMSSmmmZ-xxxxxxxx>
//
// ch01.json은 재직렬화가 바이트 불안정이라 텍스트 스플라이스로 편집한다. 편집 결과는 같은 변경을
// 객체 모델에 적용한 기대값과 deep-equal 이어야 한다. 보호 48건의 preview는 바이트 단위로 불변이다.

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-QUEST-003";
const CONFIRM = "--confirm-part1-ch01-exchange-wiring";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-08\p1-ch01-exchange-wiring`;
const TARGET = "private/content/data/chapters/ch01.json";
const PROTECTED = "docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json";
const NL = String.fromCharCode(10);

// ---------------------------------------------------------------------------------------------
// 변경 명세. before 값은 전부 현재 파일과 정확히 일치해야 한다(CAS).
// ---------------------------------------------------------------------------------------------

const FLAG_LURE = "flag:ch01_rooftop_lure_set";
const FLAG_ESCORT = "flag:ch01_noah_escort";

// (1) 기존 선택지 편집: 효과 배열 전체 교체 + 문자열 필드 교체
const CHOICE_EDITS = [
  {
    event_id: "EV_CH01_CONCOURSE_SCAVENGE",
    choice_id: "ch01_scavenge_open",
    effects_before: [
      { op: "set_flag", target: "flag:ch01_scavenge_started", value: true },
      { op: "grant_loot_table", target: "loot:lt_global_basic_office", value: 1 },
      { op: "add_stat", target: "noise", value: 2 },
    ],
    effects_after: [
      { op: "set_flag", target: "flag:ch01_scavenge_started", value: true },
      { op: "grant_loot_table", target: "loot:lt_global_basic_office", value: 1 },
      { op: "add_stat", target: "noise", value: 2 },
      { op: "grant_item", target: "item:itm_battery_pack", value: 1, meta: { reason: "ch01_exchange_confirmed_supply" } },
    ],
    fields: {
      preview: [
        "회랑 잔해를 들어 올려 마른 보급품을 한 차례 찾아낸다. 철판이 미끄러져 소음 2가 오른다.",
        "회랑 잔해를 들어 올려 마른 보급품을 한 차례 찾아낸다. 예비 배터리 1개는 확정으로 나오고, 철판이 미끄러져 소음 2가 오른다.",
      ],
      gain_label: ["보급 수색 1회", "보급 수색 1회·예비 배터리 1개"],
    },
  },
  {
    event_id: "EV_CH01_EXTRACTION_PREP",
    choice_id: "ch01_extract_salvage",
    effects_before: [
      { op: "grant_loot_table", target: "loot:lt_global_basic_office", value: 1 },
      { op: "set_flag", target: "flag:ch01_exit_salvage", value: true },
    ],
    effects_after: [
      { op: "grant_loot_table", target: "loot:lt_global_basic_office", value: 1 },
      { op: "set_flag", target: "flag:ch01_exit_salvage", value: true },
      { op: "grant_item", target: "item:itm_ration_bar", value: 1, meta: { reason: "ch01_exchange_confirmed_supply" } },
    ],
    fields: {
      preview: [
        "철수 직전 잔해를 들춰 보급품을 한 차례 회수한다. 머문 시간만큼 계단 물이 차오른다.",
        "철수 직전 잔해를 들춰 보급품을 한 차례 회수한다. 압축 식량바 1개는 확정으로 나오고, 머문 시간만큼 계단 물이 차오른다.",
      ],
      gain_label: ["보급 수색 1회", "보급 수색 1회·압축 식량바 1개"],
    },
  },
  {
    event_id: "EV_CH01_ESCAPE_RUN",
    choice_id: "ch01_escape_fast",
    effects_before: [
      { op: "set_flag", target: "flag:ch01_escape_route_ready", value: true },
      { op: "add_stat", target: "noise", value: 2 },
    ],
    effects_after: [
      { op: "set_flag", target: "flag:ch01_escape_route_ready", value: true },
      { op: "add_stat", target: "noise", value: 2, meta: { if: `!${FLAG_LURE}` } },
    ],
    fields: {
      preview: [
        "난간을 넘어 층계를 단숨에 내려간다. 발소리가 계단통을 울려 소음이 2 오른다.",
        "난간을 넘어 층계를 단숨에 내려간다. 발소리가 계단통을 울려 소음이 2 오른다. 옥상 스피커가 울리는 동안은 발소리가 묻혀 소음이 오르지 않는다.",
      ],
    },
  },
];

// (2) 신규 선택지 — 기존 선택지 뒤에 덧붙인다
const NEW_CHOICES = [
  {
    event_id: "EV_CH01_ROOFTOP_SIGNAL",
    choice: {
      choice_id: "ch01_signal_rooftop_lure",
      label: "증폭기를 챙기고 예비 배터리로 옥상 스피커만 남겨 둔다",
      conditions: [],
      preview: "예비 배터리 1개를 옥상 스피커에 물려 두고 증폭기 1개를 확보한다. 대신 구조 방송과 진실 점수 1을 포기한다. [잠실 상층 +1]",
      effects: [
        { op: "grant_item", target: "item:itm_shortwave_amplifier", value: 1 },
        { op: "remove_item", target: "item:itm_battery_pack", value: 1 },
        { op: "set_flag", target: "flag:ch01_broadcast_cut", value: true },
        { op: "set_value", target: "route.truth", value: "silence" },
        { op: "add_stat", target: "route.truth_score", value: -1 },
        { op: "add_reputation", target: "reputation.jamsil_upper", value: 1 },
        { op: "set_flag", target: "flag:quest_ch01_last_line_resolved", value: true },
        { op: "set_flag", target: FLAG_LURE, value: true },
      ],
      next_event_id: "EV_CH01_AGENCY_OUTCOME_CH01_SIGNAL_ROOFTOP_LURE",
      intent_tags: ["미끼", "교란", "철수"],
      gain_label: "증폭기 1개",
      cost_label: "예비 배터리 1개",
      risk_label: "진실 점수 -1",
    },
  },
  {
    event_id: "EV_CH01_EXIT_CHECK",
    choice: {
      choice_id: "ch01_exit_escort",
      label: "압축 식량바를 건네고 정노아에게 계단까지 동행을 청한다",
      conditions: [],
      preview: "압축 식량바 1개를 건네면 정노아가 계단까지 앞장선다. 위협 위치를 소리 없이 확인하고 정노아 신뢰가 1 오른다.",
      effects: [
        { op: "remove_item", target: "item:itm_ration_bar", value: 1 },
        { op: "set_flag", target: FLAG_ESCORT, value: true },
        { op: "add_trust", target: "trust.npc_jung_noah", value: 1 },
      ],
      next_event_id: "EV_CH01_DIRECTOR98_CH01_EXIT_ESCORT",
      intent_tags: ["신뢰", "관찰", "철수"],
      gain_label: "위협 위치 확인·정노아 신뢰 1",
      cost_label: "압축 식량바 1개",
      risk_label: "",
    },
  },
];

// (3) 신규 결과 이벤트 — outcome 계약: 선택지 1개, 효과 0, preview 빈 문자열. events 배열 끝에 붙인다.
//     본문에 숫자를 쓰지 않는다(수치 감사가 outcome 본문도 읽는다).
const NEW_EVENTS = [
  {
    event_id: "EV_CH01_AGENCY_OUTCOME_CH01_SIGNAL_ROOFTOP_LURE",
    event_type: "outcome",
    node_id: "YD-07",
    title: "옥상 유인 송출 결과",
    repeatable: false,
    once_per_run: false,
    priority: 49,
    conditions: [],
    presentation: { layout: "dialogue", art_key: "p1_ch01_rooftop_transmitter", music_key: "signal_hiss", widget_overrides: ["signal_decoder"], allow_multi_choice: false },
    text: {
      summary: "송출선을 끊고 증폭기를 떼어 냈다. 예비 배터리를 물린 옥상 스피커만 빗속에서 계속 울린다.",
      body: [
        "송출선을 끊자 구조를 부르던 목소리는 잘렸다. 대신 예비 배터리를 물린 스피커가 빈 잡음을 옥상 가득 흘린다.",
        "윤해인은 꺼진 송출등을 오래 보지 않았다. 아래 거리의 수신기들은 옥상을 향해 켜진 채로 남는다.",
      ],
    },
    npc_ids: ["npc_yoon_haein"],
    choices: [
      { choice_id: "ch01_signal_rooftop_lure_continue", label: "옥상 잡음을 등지고 다음으로 간다", conditions: [], preview: "", intent_tags: ["전진", "철수", "정찰"], effects: [], next_event_id: null },
    ],
    on_enter_effects: [],
    on_complete_effects: [],
    next_event_id: "EV_CH01_ROOFTOP_SWEEP",
  },
  {
    event_id: "EV_CH01_DIRECTOR98_CH01_EXIT_ESCORT",
    event_type: "outcome",
    node_id: "YD-08",
    title: "동행 이탈 준비 결과",
    repeatable: false,
    once_per_run: false,
    priority: 54,
    conditions: [],
    presentation: { layout: "dialogue", art_key: "bg_emergency_stairs", music_key: "safe_bunker", widget_overrides: ["objective_panel"], allow_multi_choice: false },
    text: {
      summary: "식량바를 받은 정노아가 계단을 먼저 밟았다. 위협 위치는 소리 없이 확인됐고, 외상 장부에는 이름이 하나 더 적혔다.",
      body: [
        "정노아는 식량바를 주머니에 넣고 아래 두 층을 먼저 밟았다. 발소리 대신 손짓으로 셔터 안쪽 위치를 짚어 준다.",
        "벽의 주파수 표는 그가 떼어 건넸다. 윤해인은 외상 장부에 정노아의 이름을 적고, 그 옆에 우리 이름도 적는다.",
      ],
    },
    npc_ids: ["npc_jung_noah", "npc_yoon_haein"],
    choices: [
      { choice_id: "ch01_exit_escort_continue", label: "정노아가 짚어 준 위치를 챙겨 다음으로 간다", conditions: [], preview: "", intent_tags: ["전진", "철수"], effects: [], next_event_id: null },
    ],
    on_enter_effects: [],
    on_complete_effects: [],
    next_event_id: "EV_CH01_EXTRACTION",
  },
];

// (4) 예고 대사 — 음성 대상 4줄. VOICE-2-1: 공백 제외 40자 이하, 블록당 2줄, 숫자 금지.
const DIALOGUE = [
  {
    after_block_id: "EV_CH01_BRIEFING_yoon_reply",
    block: {
      block_id: "EV_CH01_BRIEFING_yoon_rooftop_notice",
      kind: "dialogue",
      speaker_id: "npc_yoon_haein",
      speaker_label: "윤해인",
      lines: ["방송동 옥상 스피커는 전원만 물리면 계속 울려.", "예비 배터리 한 개면 내려올 때 발소리를 덮을 수 있어."],
    },
  },
  {
    after_block_id: "EV_CH01_EXTRACTION_PREP_noah_reply",
    block: {
      block_id: "EV_CH01_EXTRACTION_PREP_noah_terms",
      kind: "dialogue",
      speaker_id: "npc_jung_noah",
      speaker_label: "정노아",
      lines: ["계단까지 앞장서는 건 별개야. 먹을 걸로 쳐 줘.", "식량바 하나면 아래 두 층은 내가 먼저 밟아 줄게."],
    },
  },
];

// ---------------------------------------------------------------------------------------------
// 인자
// ---------------------------------------------------------------------------------------------
const argv = process.argv.slice(2);
const args = new Set(argv);
const planMode = args.has("--plan");
const applyMode = args.has("--apply");
const valueArg = (prefix) => argv.find((a) => a.startsWith(prefix))?.slice(prefix.length) ?? null;
const suppliedDigest = valueArg("--plan-digest=");
const suppliedAttempt = valueArg("--attempt-id=");
const allowed = (a) => ["--plan", "--apply", CONFIRM].includes(a) || ["--plan-digest=", "--attempt-id="].some((p) => a.startsWith(p));
for (const a of argv) if (!allowed(a)) throw new Error(`unknown_argument:${a}`);
if (planMode === applyMode) throw new Error("exactly_one_mode_required:--plan_or_--apply");
if (applyMode && (!args.has(CONFIRM) || !suppliedDigest || !suppliedAttempt)) throw new Error(`apply_requires:${CONFIRM},--plan-digest,--attempt-id`);
const attemptId = suppliedAttempt ?? "00000000T000000000Z-00000000";
if (applyMode && !/^[0-9]{8}T[0-9]{9}Z-[0-9a-f]{8}$/u.test(attemptId)) throw new Error(`invalid_attempt_id:${attemptId}`);

const sha256 = (v) => createHash("sha256").update(v).digest("hex");
const prettyJson = (v) => Buffer.from(`${JSON.stringify(v, null, 2)}\n`);
const target = path.join(ROOT, TARGET);
const before = fs.readFileSync(target);
const beforeText = before.toString("utf8");
const beforeJson = JSON.parse(beforeText);
const protectedManifest = JSON.parse(fs.readFileSync(path.join(ROOT, PROTECTED), "utf8"));

const failures = [];
const results = [];
let text = beforeText;

// ---------------------------------------------------------------------------------------------
// 텍스트 탐색 도우미. 문자열 리터럴 안의 괄호는 건너뛴다.
// ---------------------------------------------------------------------------------------------
function matchClose(source, openAt, open, close) {
  let depth = 0;
  for (let i = openAt; i < source.length; i += 1) {
    const c = source[i];
    if (c === '"') { i += 1; while (i < source.length && !(source[i] === '"' && source[i - 1] !== "\\")) i += 1; continue; }
    if (c === open) depth += 1;
    else if (c === close) { depth -= 1; if (depth === 0) return i; }
  }
  return -1;
}
// 첫 키가 anchor 인 객체의 범위. (choice_id / event_id / block_id 가 각 객체의 첫 키임을 검증했다)
function objectByAnchor(source, anchor) {
  const at = source.indexOf(anchor);
  if (at < 0) return { error: "anchor_missing" };
  if (source.indexOf(anchor, at + anchor.length) >= 0) return { error: "anchor_not_unique" };
  const start = source.lastIndexOf("{", at);
  const end = matchClose(source, start, "{", "}");
  if (end < 0) return { error: "object_unbalanced" };
  return { start, end };
}
// 객체 범위 안의 `"key": [` 배열 범위
function arrayInRange(source, range, key) {
  const needle = `"${key}": [`;
  const keyAt = source.indexOf(needle, range.start);
  if (keyAt < 0 || keyAt > range.end) return { error: `${key}_missing_in_range` };
  if (source.indexOf(needle, keyAt + 1) >= 0 && source.indexOf(needle, keyAt + 1) < range.end) return { error: `${key}_not_unique_in_range` };
  const openAt = keyAt + needle.length - 1;
  const closeAt = matchClose(source, openAt, "[", "]");
  if (closeAt < 0 || closeAt > range.end) return { error: `${key}_unbalanced` };
  return { keyAt, openAt, closeAt };
}
const lineIndent = (source, at) => { const s = source.lastIndexOf(NL, at) + 1; return source.slice(s, at).replace(/[^ \t]/gu, ""); };
const render = (value, indent) => JSON.stringify(value, null, 2).split(NL).map((l, i) => (i === 0 ? l : `${indent}${l}`)).join(NL);
const stable = (v) => JSON.stringify(v);

// ---------------------------------------------------------------------------------------------
// 기대 객체 모델: 같은 변경을 파싱된 JSON에 적용한다. 스플라이스 결과는 이것과 deep-equal 이어야 한다.
// ---------------------------------------------------------------------------------------------
const expected = structuredClone(beforeJson);
const findEvent = (json, id) => (json.events ?? []).find((e) => e.event_id === id);
const findChoice = (json, eventId, choiceId) => (findEvent(json, eventId)?.choices ?? []).find((c) => c.choice_id === choiceId);

for (const row of CHOICE_EDITS) {
  const choice = findChoice(expected, row.event_id, row.choice_id);
  if (!choice) { failures.push(`${row.choice_id}:not_in_model`); continue; }
  if (stable(choice.effects) !== stable(row.effects_before)) { failures.push(`${row.choice_id}:effects_before_mismatch`); continue; }
  choice.effects = structuredClone(row.effects_after);
  for (const [field, [b, a]] of Object.entries(row.fields ?? {})) {
    if (choice[field] !== b) { failures.push(`${row.choice_id}:${field}_before_mismatch`); continue; }
    choice[field] = a;
  }
}
for (const row of NEW_CHOICES) {
  const event = findEvent(expected, row.event_id);
  if (!event) { failures.push(`${row.event_id}:event_missing`); continue; }
  if (event.event_type === "outcome") failures.push(`${row.event_id}:cannot_add_choice_to_outcome`);
  if ((event.choices ?? []).some((c) => c.choice_id === row.choice.choice_id)) { failures.push(`${row.choice.choice_id}:already_exists`); continue; }
  if ((event.choices ?? []).some((c) => c.label === row.choice.label || c.preview === row.choice.preview)) failures.push(`${row.choice.choice_id}:duplicate_label_or_preview_in_event`);
  event.choices.push(structuredClone(row.choice));
}
for (const ev of NEW_EVENTS) {
  if (findEvent(expected, ev.event_id)) { failures.push(`${ev.event_id}:already_exists`); continue; }
  if (ev.event_type !== "outcome" || ev.choices.length !== 1 || ev.choices[0].effects.length !== 0 || ev.choices[0].preview !== "") failures.push(`${ev.event_id}:outcome_contract`);
  if (/\d/u.test(`${ev.text.summary} ${ev.text.body.join(" ")}`)) failures.push(`${ev.event_id}:digits_in_outcome_text`);
  if (!findEvent(expected, ev.next_event_id)) failures.push(`${ev.event_id}:next_missing:${ev.next_event_id}`);
  expected.events.push(structuredClone(ev));
}
for (const row of NEW_CHOICES) {
  if (!findEvent(expected, row.choice.next_event_id)) failures.push(`${row.choice.choice_id}:next_missing:${row.choice.next_event_id}`);
}
const MAX_NOSPACE_DIALOGUE = 40;
for (const row of DIALOGUE) {
  for (const line of row.block.lines) {
    const n = [...line.replace(/\s/gu, "")].length;
    if (n > MAX_NOSPACE_DIALOGUE) failures.push(`${row.block.block_id}:over_${MAX_NOSPACE_DIALOGUE}:${n}`);
    if (/\d/u.test(line)) failures.push(`${row.block.block_id}:digits`);
  }
  if (row.block.lines.length > 2) failures.push(`${row.block.block_id}:too_many_lines`);
  const host = (expected.events ?? []).find((e) => (e.text?.scene_blocks ?? []).some((b) => b.block_id === row.after_block_id));
  if (!host) { failures.push(`${row.after_block_id}:host_missing`); continue; }
  const blocks = host.text.scene_blocks;
  if (blocks.some((b) => b.block_id === row.block.block_id)) { failures.push(`${row.block.block_id}:already_exists`); continue; }
  const at = blocks.findIndex((b) => b.block_id === row.after_block_id);
  blocks.splice(at + 1, 0, structuredClone(row.block));
}

// ---------------------------------------------------------------------------------------------
// 텍스트 스플라이스 (기대 모델이 무결할 때만)
// ---------------------------------------------------------------------------------------------
if (!failures.length) {
  // (1) 기존 선택지: effects 배열 전체 교체, 문자열 필드 교체
  for (const row of CHOICE_EDITS) {
    const obj = objectByAnchor(text, `"choice_id": ${JSON.stringify(row.choice_id)}`);
    if (obj.error) { failures.push(`${row.choice_id}:${obj.error}`); continue; }
    const arr = arrayInRange(text, obj, "effects");
    if (arr.error) { failures.push(`${row.choice_id}:${arr.error}`); continue; }
    const current = JSON.parse(text.slice(arr.openAt, arr.closeAt + 1));
    if (stable(current) !== stable(row.effects_before)) { failures.push(`${row.choice_id}:effects_text_mismatch`); continue; }
    const outer = lineIndent(text, arr.keyAt);
    const inner = `${outer}  `;
    const body = row.effects_after.map((e) => `${inner}${render(e, inner)}`).join(`,${NL}`);
    text = text.slice(0, arr.openAt) + `[${NL}${body}${NL}${outer}]` + text.slice(arr.closeAt + 1);
    // 문자열 필드 (객체 범위를 다시 잡는다 — 길이가 바뀌었다)
    for (const [field, [b, a]] of Object.entries(row.fields ?? {})) {
      const scope = objectByAnchor(text, `"choice_id": ${JSON.stringify(row.choice_id)}`);
      const needle = `"${field}": ${JSON.stringify(b)}`;
      const at = text.indexOf(needle, scope.start);
      if (at < 0 || at > scope.end) { failures.push(`${row.choice_id}:${field}_needle_missing`); continue; }
      if (text.indexOf(needle, at + 1) >= 0 && text.indexOf(needle, at + 1) <= scope.end) { failures.push(`${row.choice_id}:${field}_needle_not_unique`); continue; }
      text = text.slice(0, at) + `"${field}": ${JSON.stringify(a)}` + text.slice(at + needle.length);
    }
    results.push({ kind: "choice_edit", event_id: row.event_id, choice_id: row.choice_id, effects: `${row.effects_before.length}->${row.effects_after.length}`, fields: Object.keys(row.fields ?? {}) });
  }
  // (2) 신규 선택지: choices 배열 끝에 덧붙인다
  for (const row of NEW_CHOICES) {
    const obj = objectByAnchor(text, `"event_id": ${JSON.stringify(row.event_id)}`);
    if (obj.error) { failures.push(`${row.event_id}:${obj.error}`); continue; }
    const arr = arrayInRange(text, obj, "choices");
    if (arr.error) { failures.push(`${row.event_id}:${arr.error}`); continue; }
    const lastBrace = text.lastIndexOf("}", arr.closeAt);
    if (lastBrace < arr.openAt) { failures.push(`${row.event_id}:choices_empty`); continue; }
    const firstItem = text.indexOf("{", arr.openAt);
    const inner = lineIndent(text, firstItem);
    text = text.slice(0, lastBrace + 1) + `,${NL}${inner}${render(row.choice, inner)}` + text.slice(lastBrace + 1);
    results.push({ kind: "choice_add", event_id: row.event_id, choice_id: row.choice.choice_id, next_event_id: row.choice.next_event_id });
  }
  // (3) 신규 이벤트: 최상위 events 배열 끝
  {
    const needle = `"events": [`;
    const keyAt = text.indexOf(needle);
    if (keyAt < 0 || text.indexOf(needle, keyAt + 1) >= 0) failures.push("events_array_not_unique");
    else {
      const openAt = keyAt + needle.length - 1;
      const closeAt = matchClose(text, openAt, "[", "]");
      const lastBrace = text.lastIndexOf("}", closeAt);
      const firstItem = text.indexOf("{", openAt);
      const inner = lineIndent(text, firstItem);
      const rendered = NEW_EVENTS.map((ev) => `${inner}${render(ev, inner)}`).join(`,${NL}`);
      text = text.slice(0, lastBrace + 1) + `,${NL}${rendered}` + text.slice(lastBrace + 1);
      for (const ev of NEW_EVENTS) results.push({ kind: "event_add", event_id: ev.event_id, event_type: ev.event_type, next_event_id: ev.next_event_id });
    }
  }
  // (4) 예고 대사 블록: 지정 블록 뒤
  for (const row of DIALOGUE) {
    const obj = objectByAnchor(text, `"block_id": ${JSON.stringify(row.after_block_id)}`);
    if (obj.error) { failures.push(`${row.after_block_id}:${obj.error}`); continue; }
    const indent = lineIndent(text, obj.start);
    text = text.slice(0, obj.end + 1) + `,${NL}${indent}${render(row.block, indent)}` + text.slice(obj.end + 1);
    results.push({ kind: "dialogue_insert", block_id: row.block.block_id, speaker_id: row.block.speaker_id, lines: row.block.lines.length });
  }
}

// ---------------------------------------------------------------------------------------------
// 검증
// ---------------------------------------------------------------------------------------------
const afterBytes = Buffer.from(text, "utf8");
let afterJson = null;
try { afterJson = JSON.parse(text); } catch { failures.push("after_not_json"); }
const summary = {};
if (afterJson && !failures.length) {
  if (stable(afterJson) !== stable(expected)) failures.push("splice_differs_from_model");
  const count = (json) => ({
    events: json.events.length,
    choices: json.events.reduce((n, e) => n + (e.choices ?? []).length, 0),
    outcome_choices: json.events.filter((e) => e.event_type === "outcome").reduce((n, e) => n + (e.choices ?? []).length, 0),
    dialogue_blocks: json.events.flatMap((e) => e.text?.scene_blocks ?? []).filter((b) => b.kind === "dialogue").length,
    dialogue_lines: json.events.flatMap((e) => e.text?.scene_blocks ?? []).filter((b) => b.kind === "dialogue").reduce((n, b) => n + b.lines.length, 0),
    condition_entries: json.events.reduce((n, e) => n + (e.conditions ?? []).length + (e.choices ?? []).reduce((m, c) => m + (c.conditions ?? []).length, 0), 0),
  });
  summary.before = count(beforeJson);
  summary.after = count(afterJson);
  const d = Object.fromEntries(Object.keys(summary.before).map((k) => [k, summary.after[k] - summary.before[k]]));
  summary.delta = d;
  if (d.events !== NEW_EVENTS.length) failures.push(`event_delta:${d.events}`);
  if (d.choices !== NEW_CHOICES.length + NEW_EVENTS.length) failures.push(`choice_delta:${d.choices}`);
  if (d.outcome_choices !== NEW_EVENTS.length) failures.push(`outcome_delta:${d.outcome_choices}`);
  if (d.dialogue_blocks !== DIALOGUE.length) failures.push(`dialogue_block_delta:${d.dialogue_blocks}`);
  if (d.dialogue_lines !== DIALOGUE.reduce((n, r) => n + r.block.lines.length, 0)) failures.push(`dialogue_line_delta:${d.dialogue_lines}`);
  if (d.condition_entries !== 0) failures.push(`condition_entries_changed:${d.condition_entries}`);
  // 보호 48건 preview 바이트 불변
  let protectedChecked = 0;
  for (const row of protectedManifest.choices ?? []) {
    if (row.chapter_id !== beforeJson.chapter_id) continue;
    const c = findChoice(afterJson, row.event_id, row.choice_id);
    if (!c || sha256(Buffer.from(String(c.preview ?? ""), "utf8")) !== row.accepted_preview_sha256) failures.push(`protected_preview_changed:${row.choice_id}`);
    protectedChecked += 1;
  }
  summary.protected_previews_checked = protectedChecked;
  // 편집하지 않은 이벤트는 바이트 동일해야 한다 (스플라이스가 옆 이벤트를 건드리지 않았는지)
  const touched = new Set([...CHOICE_EDITS.map((r) => r.event_id), ...NEW_CHOICES.map((r) => r.event_id), ...NEW_EVENTS.map((e) => e.event_id), ...DIALOGUE.map((r) => (beforeJson.events.find((e) => (e.text?.scene_blocks ?? []).some((b) => b.block_id === r.after_block_id)) ?? {}).event_id)]);
  const beforeById = new Map(beforeJson.events.map((e) => [e.event_id, stable(e)]));
  let untouchedSame = 0;
  for (const e of afterJson.events) {
    if (touched.has(e.event_id)) continue;
    if (beforeById.get(e.event_id) !== stable(e)) failures.push(`untouched_event_changed:${e.event_id}`);
    else untouchedSame += 1;
  }
  summary.untouched_events_identical = untouchedSame;
  // 새 id 유일성
  const ids = afterJson.events.map((e) => e.event_id);
  if (new Set(ids).size !== ids.length) failures.push("event_id_duplicate");
  const cids = afterJson.events.flatMap((e) => (e.choices ?? []).map((c) => c.choice_id));
  if (new Set(cids).size !== cids.length) failures.push("choice_id_duplicate");
  // 두 교환의 상호 독립: 서로의 flag 를 조건으로 삼지 않는다
  const guards = afterJson.events.flatMap((e) => (e.choices ?? []).flatMap((c) => (c.effects ?? []).map((f) => String(f.meta?.if ?? ""))));
  if (guards.some((g) => g.includes(FLAG_LURE) && g.includes(FLAG_ESCORT))) failures.push("exchanges_not_independent");
}

const planContract = { approval: APPROVAL, target: TARGET, before_sha256: sha256(before), after_sha256: sha256(afterBytes), rows: results, summary };
const planDigest = sha256(Buffer.from(JSON.stringify(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);
const report = { schema: "donggrol.p1_ch01_exchange_wiring.v1", mode: planMode ? "plan" : "apply", status: planMode ? (failures.length ? "plan-rejected" : "planned") : "prebackup", plan_digest: planDigest, attempt_id: attemptId, ...planContract, simulation: { failures }, writes_performed: false, recovery: null };
if (failures.length && applyMode) throw new Error(`plan_rejected:${failures.length}:${failures.slice(0, 3).join(" ")}`);

if (applyMode && !failures.length) {
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  fs.mkdirSync(path.join(backupDir, "files", path.dirname(TARGET)), { recursive: true });
  const backupPath = path.join(backupDir, "files", TARGET);
  fs.copyFileSync(target, backupPath);
  if (!fs.readFileSync(backupPath).equals(before)) throw new Error("backup_readback_mismatch");
  const prechange = prettyJson({ schema: "donggrol.p1_ch01_exchange_wiring_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, files: [{ relative: TARGET, backup: backupPath, bytes: before.length, sha256: sha256(before) }] });
  const prechangePath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(prechangePath, prechange);
  if (!fs.readFileSync(prechangePath).equals(prechange)) throw new Error("manifest_readback_mismatch");
  if (!fs.readFileSync(target).equals(before)) throw new Error("target_cas_drift_after_backup");
  const temporary = `${target}.exchange-${attemptId}.tmp`;
  fs.writeFileSync(temporary, afterBytes);
  if (!fs.readFileSync(temporary).equals(afterBytes)) throw new Error("temporary_readback_mismatch");
  fs.renameSync(temporary, target);
  if (!fs.readFileSync(target).equals(afterBytes)) throw new Error(`target_readback_mismatch:recover_from=${backupDir}`);
  report.status = "committed-preverification";
  report.writes_performed = true;
  report.recovery = { attempt_id: attemptId, backup_dir: backupDir, prechange_manifest: prechangePath };
  const receipt = prettyJson(report);
  const receiptPath = path.join(backupDir, "apply-result.json");
  fs.writeFileSync(receiptPath, receipt);
  if (!fs.readFileSync(receiptPath).equals(receipt)) throw new Error("apply_receipt_readback_mismatch");
}
console.log(JSON.stringify(report, null, 2));
if (failures.length) process.exitCode = 1;
