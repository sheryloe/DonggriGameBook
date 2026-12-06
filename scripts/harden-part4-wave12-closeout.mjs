import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = process.cwd();
const chapterIds = ["CH16", "CH17", "CH18", "CH19", "CH20"];
const expectedEventIds = {
  CH16: [
    "EV_CH16_ENTRY", "EV_CH16_ROUTE", "EV_CH16_ROUTE_ORDER", "EV_CH16_ROUTE_WITNESS",
    "EV_CH16_ROUTE_SOLIDARITY", "EV_CH16_APPROACH", "EV_CH16_ANCHOR", "EV_CH16_FIELD_HUB",
    "EV_CH16_ACTION_A", "EV_CH16_ACTION_B", "EV_CH16_SCAVENGE", "EV_CH16_PREP",
    "EV_CH16_BOSS", "EV_CH16_RESULT", "EV_CH16_RESULT_ORDER", "EV_CH16_RESULT_WITNESS",
    "EV_CH16_RESULT_SOLIDARITY"
  ],
  CH17: [
    "EV_CH17_ENTRY", "EV_CH17_ROUTE", "EV_CH17_ROUTE_ORDER", "EV_CH17_ROUTE_WITNESS",
    "EV_CH17_ROUTE_SOLIDARITY", "EV_CH17_APPROACH", "EV_CH17_ANCHOR", "EV_CH17_FIELD_HUB",
    "EV_CH17_ACTION_A", "EV_CH17_ACTION_B", "EV_CH17_SCAVENGE", "EV_CH17_PREP",
    "EV_CH17_BOSS", "EV_CH17_RESULT", "EV_CH17_RESULT_ORDER", "EV_CH17_RESULT_WITNESS",
    "EV_CH17_RESULT_SOLIDARITY"
  ],
  CH18: [
    "EV_CH18_ENTRY", "EV_CH18_ROUTE", "EV_CH18_ROUTE_ORDER", "EV_CH18_ROUTE_WITNESS",
    "EV_CH18_ROUTE_SOLIDARITY", "EV_CH18_APPROACH", "EV_CH18_ANCHOR", "EV_CH18_FIELD_HUB",
    "EV_CH18_ACTION_A", "EV_CH18_ACTION_B", "EV_CH18_SCAVENGE", "EV_CH18_PREP",
    "EV_CH18_HEARING", "EV_CH18_VOTE", "EV_CH18_BOSS", "EV_CH18_RESULT",
    "EV_CH18_RESULT_ORDER", "EV_CH18_RESULT_WITNESS", "EV_CH18_RESULT_SOLIDARITY"
  ],
  CH19: [
    "EV_CH19_ENTRY", "EV_CH19_ROUTE", "EV_CH19_ROUTE_ORDER", "EV_CH19_ROUTE_WITNESS",
    "EV_CH19_ROUTE_SOLIDARITY", "EV_CH19_APPROACH", "EV_CH19_ANCHOR", "EV_CH19_FIELD_HUB",
    "EV_CH19_ACTION_A", "EV_CH19_ACTION_B", "EV_CH19_SCAVENGE", "EV_CH19_PREP",
    "EV_CH19_VERDICT_DRAFT", "EV_CH19_BOSS", "EV_CH19_RESULT", "EV_CH19_RESULT_ORDER",
    "EV_CH19_RESULT_WITNESS", "EV_CH19_RESULT_SOLIDARITY"
  ],
  CH20: [
    "EV_CH20_ENTRY", "EV_CH20_RECALL_P1", "EV_CH20_RECALL_P2", "EV_CH20_RECALL_P3",
    "EV_CH20_ROUTE", "EV_CH20_ROUTE_ORDER", "EV_CH20_ROUTE_WITNESS",
    "EV_CH20_ROUTE_SOLIDARITY", "EV_CH20_APPROACH", "EV_CH20_ANCHOR", "EV_CH20_FIELD_HUB",
    "EV_CH20_ACTION_A", "EV_CH20_ACTION_B", "EV_CH20_SCAVENGE", "EV_CH20_PREP",
    "EV_CH20_BOSS", "EV_CH20_RESULT", "EV_CH20_RESULT_ORDER", "EV_CH20_RESULT_WITNESS",
    "EV_CH20_RESULT_SOLIDARITY", "EV_CH20_VERDICT"
  ]
};
const expectedEndingIds = [
  "P4_END_ORDERED_SELECTION",
  "P4_END_GATE_BROKEN",
  "P4_END_WITNESSED_REDESIGN",
  "P4_END_ARCHIVE_OF_ABSENCE",
  "P4_END_LAST_RECEIVER"
];
const expectedChoiceIds = {
  EV_CH16_ROUTE: ["ch16_route_order", "ch16_route_witness", "ch16_route_solidarity"],
  EV_CH17_ROUTE: ["ch17_route_order", "ch17_route_witness", "ch17_route_solidarity"],
  EV_CH18_HEARING: ["ch18_hearing_order", "ch18_hearing_open"],
  EV_CH18_VOTE: ["ch18_vote_hold", "ch18_vote_record", "ch18_vote_open"],
  EV_CH19_VERDICT_DRAFT: ["ch19_draft_order", "ch19_draft_witness", "ch19_draft_solidarity"],
  EV_CH20_VERDICT: [
    "ch20_verdict_order",
    "ch20_verdict_gate",
    "ch20_verdict_witness",
    "ch20_verdict_archive",
    "ch20_verdict_receiver"
  ]
};

function readChapter(chapterId) {
  const file = path.join(root, "private", "content", "data", "chapters", `${chapterId.toLowerCase()}.json`);
  return {
    chapterId,
    file,
    value: JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/u, ""))
  };
}

function equalOrder(actual, expected) {
  return actual.length === expected.length && actual.every((value, index) => value === expected[index]);
}

function fail(message) {
  throw new Error(`[part4-wave12-closeout] ${message}`);
}

function assertOwnership(chapterRows) {
  for (const { chapterId, value } of chapterRows) {
    const actual = (value.events ?? []).map((entry) => entry.event_id);
    if (!equalOrder(actual, expectedEventIds[chapterId])) {
      fail(`${chapterId} event ownership drift: ${JSON.stringify(actual)}`);
    }
  }
  const ch20 = chapterRows.find((row) => row.chapterId === "CH20")?.value;
  const endingIds = (ch20?.ending_matrix ?? []).map((entry) => entry.ending_id);
  if (!equalOrder(endingIds, expectedEndingIds)) {
    fail(`CH20 ending ownership drift: ${JSON.stringify(endingIds)}`);
  }
  for (const [eventId, choiceIds] of Object.entries(expectedChoiceIds)) {
    const target = chapterRows.flatMap((row) => row.value.events ?? []).find((entry) => entry.event_id === eventId);
    if (!target || !equalOrder((target.choices ?? []).map((choice) => choice.choice_id), choiceIds)) {
      fail(`${eventId} choice ownership drift`);
    }
  }
}

function findEvent(chapters, chapterId, eventId) {
  const target = chapters[chapterId].events.find((entry) => entry.event_id === eventId);
  if (!target) fail(`missing owned event ${chapterId}/${eventId}`);
  return target;
}

function findChoice(target, choiceId) {
  const choice = target.choices.find((entry) => entry.choice_id === choiceId);
  if (!choice) fail(`missing owned choice ${target.event_id}/${choiceId}`);
  return choice;
}

function findDialogue(target) {
  const blocks = (target.text?.scene_blocks ?? []).filter((block) => block.kind === "dialogue");
  if (blocks.length !== 1) fail(`${target.event_id} expected one owned dialogue block, got ${blocks.length}`);
  return blocks[0];
}

function sameValue(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function setValue(target, key, value, changes, label) {
  if (sameValue(target[key], value)) return;
  target[key] = value;
  changes.push(label);
}

function setEffect(target, effect, changes, label) {
  target.effects ??= [];
  const matches = target.effects.filter((entry) => entry.op === effect.op && entry.target === effect.target);
  if (matches.length > 1) fail(`${label} has duplicate owned effect ${effect.op}:${effect.target}`);
  if (matches.length === 1) {
    const index = target.effects.indexOf(matches[0]);
    if (sameValue(target.effects[index], effect)) return;
    target.effects[index] = effect;
    changes.push(label);
    return;
  }
  target.effects.push(effect);
  changes.push(label);
}

function setOwnedEffects(target, key, ownedTargets, nextOwnedEffects, changes, label) {
  const current = Array.isArray(target[key]) ? target[key] : [];
  const preserved = current.filter((effect) => !ownedTargets.has(effect.target));
  setValue(target, key, [...preserved, ...nextOwnedEffects], changes, label);
}

function hardenGateCapacity(chapters, changes) {
  const entry = findEvent(chapters, "CH17", "EV_CH17_ENTRY");
  setValue(entry.text, "summary", "파편 수문의 정격은 120명, 통행 명단도 120명이지만 실인원은 152명이다. 폐쇄선을 어디에 긋든 명단 밖 32명의 책임이 플레이어에게 남는다.", changes, "CH17 entry summary");
  setValue(entry.text, "body", [
    "부식된 수문 전광판에는 정격 120명이 깜박였고, 젖은 통행 명단은 120명에서 끝났지만 문 앞 실인원은 152명이었다.",
    "신도겸: 정격에서 닫으면 32명이 밖에 남아. 명단을 고치느라 버티면 수문이 먼저 찢어지고, 모두 들이면 초과 하중을 우리가 책임져야 해.",
    "신도겸은 폐쇄 레버 옆에 120·152·32를 차례로 적었다. 이제 어느 숫자도 시스템 뒤로 숨지 않았다."
  ], changes, "CH17 entry body");
  setValue(entry.text, "scene_blocks", [
    {
      block_id: "b_jrmiaz",
      kind: "narration",
      lines: ["부식된 수문 전광판에는 정격 120명이 깜박였고, 젖은 통행 명단은 120명에서 끝났지만 문 앞 실인원은 152명이었다."]
    },
    {
      block_id: "b_otmvj3",
      kind: "dialogue",
      speaker_id: "npc_shin_dogyeom",
      speaker_label: "신도겸",
      lines: [
        "정격에서 닫으면 32명이 밖에 남아.",
        "명단을 고치느라 버티면 수문이 먼저 찢어지고, 모두 들이면 초과 하중을 우리가 책임져야 해."
      ],
      emphasis: "파편 수문 진입: 폐쇄 숫자와 책임자가 동시에 드러나는 순간"
    },
    {
      block_id: "b_nyvx81",
      kind: "narration",
      lines: ["신도겸은 폐쇄 레버 옆에 120·152·32를 차례로 적었다. 이제 어느 숫자도 시스템 뒤로 숨지 않았다."]
    }
  ], changes, "CH17 entry scene blocks");
  setValue(entry.text, "carry_line", "정격 120명, 명단 120명, 실인원 152명 사이에서 폐쇄선과 명단 밖 32명의 책임을 고정한다.", changes, "CH17 entry carry");
  for (const effect of [
    { op: "set_value", target: "p4.gate_capacity_limit", value: 120 },
    { op: "set_value", target: "p4.gate_manifest_headcount", value: 120 },
    { op: "set_value", target: "p4.gate_actual_headcount", value: 152 },
    { op: "set_value", target: "p4.gate_over_capacity", value: 32 }
  ]) {
    setEffect({ effects: entry.on_enter_effects }, effect, changes, `CH17 entry ${effect.target}`);
  }

  const route = findEvent(chapters, "CH17", "EV_CH17_ROUTE");
  setValue(route.text, "summary", "정격 120명, 실인원 152명, 통행 명단 120명의 불일치를 확인하고 폐쇄·명단 정정·초과 수용 중 하나의 책임선을 고정해야 한다.", changes, "CH17 route summary");
  setValue(route.text, "carry_line", "수문을 닫을 숫자와 명단 밖 32명의 책임자를 함께 고정해야 한다.", changes, "CH17 route carry");
  const routeContracts = {
    ch17_route_order: {
      preview: "정격 120명에서 수문을 닫아 처리량을 지키고, 명단 밖 32명을 바깥에 남긴 책임을 진다.",
      policy: "capacity_lock",
      flag: "flag:p4.gate_closure_responsibility_order"
    },
    ch17_route_witness: {
      preview: "폐쇄를 늦추고 명단 120명과 실인원 152명의 차이를 공개해 누락 32명의 책임자를 남긴다.",
      policy: "manifest_reconciliation_hold",
      flag: "flag:p4.gate_closure_responsibility_witness"
    },
    ch17_route_solidarity: {
      preview: "실인원 152명을 모두 통과시키는 초과 수용선을 열고 수문 붕괴 위험을 책임진다.",
      policy: "overflow_bridge",
      flag: "flag:p4.gate_closure_responsibility_solidarity"
    }
  };
  for (const [choiceId, contract] of Object.entries(routeContracts)) {
    const choice = findChoice(route, choiceId);
    setValue(choice, "preview", contract.preview, changes, `${choiceId} preview`);
    setEffect(choice, { op: "set_value", target: "p4.gate_closure_policy", value: contract.policy }, changes, `${choiceId} policy`);
    setEffect(choice, { op: "set_flag", target: contract.flag, value: true }, changes, `${choiceId} responsibility`);
  }

  const resultContracts = {
    EV_CH17_RESULT_ORDER: {
      summary: "정격 120명에서 수문을 닫자 명단 밖 32명은 번호 없이 철문 바깥에 남았고, 폐쇄 시각과 책임자 이름이 함께 기록됐다.",
      speakerLines: ["내가 120명에서 문을 닫았다.", "남겨진 32명과 폐쇄 시각도 내 이름으로 기록해."],
      flag: "flag:p4.gate_responsibility_paid_order"
    },
    EV_CH17_RESULT_WITNESS: {
      summary: "명단 120명과 실인원 152명의 차이가 공개되자 누락된 32명은 숫자가 아니라 책임 추적표의 첫 줄이 됐다.",
      speakerLines: ["명단은 120명에서 끝났지만 여기엔 152명이 있었다.", "누락된 32명과 명단 승인자를 같은 화면에 남겨."],
      flag: "flag:p4.gate_responsibility_paid_witness"
    },
    EV_CH17_RESULT_SOLIDARITY: {
      summary: "실인원 152명을 모두 밀어 넣자 정격을 넘긴 수문이 휘었고, 초과 수용의 구조 책임이 현장팀 이름으로 남았다.",
      speakerLines: ["152명을 모두 들였고 수문은 정격을 넘겼다.", "살린 사람 수와 무너질 구조물도 같은 장부에 적어."],
      flag: "flag:p4.gate_responsibility_paid_solidarity"
    }
  };
  for (const [eventId, contract] of Object.entries(resultContracts)) {
    const target = findEvent(chapters, "CH17", eventId);
    setValue(target.text, "summary", contract.summary, changes, `${eventId} summary`);
    const dialogue = findDialogue(target);
    setValue(dialogue, "speaker_id", "npc_shin_dogyeom", changes, `${eventId} speaker`);
    setValue(dialogue, "lines", contract.speakerLines, changes, `${eventId} dialogue`);
    setValue(target.text, "carry_line", `${contract.summary} 이 책임 기록이 소금 정거장 청문으로 넘어간다.`, changes, `${eventId} carry`);
    setEffect({ effects: target.on_enter_effects }, { op: "set_flag", target: contract.flag, value: true }, changes, `${eventId} payoff`);
  }
}

function hardenDetailedChapterCarry(chapters, changes) {
  const detailedRoutes = ["order", "witness", "solidarity"];
  const ch17Entry = findEvent(chapters, "CH17", "EV_CH17_ENTRY");
  setValue(
    ch17Entry.presentation,
    "widget_overrides",
    [...new Set([...(ch17Entry.presentation.widget_overrides ?? []), "route_summary"])],
    changes,
    "CH17 successor mandate route summary widget"
  );
  const successorEffects = [
    {
      op: "set_flag",
      target: "flag:p4.successor_mandate_readback_order",
      value: true,
      meta: { if: "p4.successor_mandate=successor_mandate_order" }
    },
    {
      op: "set_value",
      target: "widget_state.route_summary",
      value: "승계 회수 · 질서표 서명 → 정격 120명 폐쇄와 명단 밖 32명 책임",
      meta: { if: "p4.successor_mandate=successor_mandate_order" }
    },
    {
      op: "set_flag",
      target: "flag:p4.successor_mandate_readback_witness",
      value: true,
      meta: { if: "p4.successor_mandate=successor_mandate_witness" }
    },
    {
      op: "set_value",
      target: "widget_state.route_summary",
      value: "승계 회수 · 증언 부표 → 120↔152 명단 정정과 누락 32명 공개 책임",
      meta: { if: "p4.successor_mandate=successor_mandate_witness" }
    },
    {
      op: "set_flag",
      target: "flag:p4.successor_mandate_readback_solidarity",
      value: true,
      meta: { if: "p4.successor_mandate=successor_mandate_solidarity" }
    },
    {
      op: "set_value",
      target: "widget_state.route_summary",
      value: "승계 회수 · 군중 사다리 → 152명 초과 수용과 수문 구조 책임",
      meta: { if: "p4.successor_mandate=successor_mandate_solidarity" }
    }
  ];
  setOwnedEffects(
    ch17Entry,
    "on_enter_effects",
    new Set(["widget_state.route_summary", ...detailedRoutes.map((route) => `flag:p4.successor_mandate_readback_${route}`)]),
    successorEffects,
    changes,
    "CH17 successor mandate guarded readbacks"
  );

  const ch18Entry = findEvent(chapters, "CH18", "EV_CH18_ENTRY");
  setValue(
    ch18Entry.presentation,
    "widget_overrides",
    [...new Set([...(ch18Entry.presentation.widget_overrides ?? []), "route_summary"])],
    changes,
    "CH18 gate route summary widget"
  );
  const gateReadbackEffects = [
    {
      op: "set_flag",
      target: "flag:p4.gate_hearing_readback_order",
      value: true,
      meta: { if: "flag:p4.gate_responsibility_paid_order" }
    },
    {
      op: "set_value",
      target: "widget_state.route_summary",
      value: "수문 회수 · 정격 120명 폐쇄 / 문밖 32명 / 폐쇄 책임 기록 완료",
      meta: { if: "flag:p4.gate_responsibility_paid_order" }
    },
    {
      op: "set_flag",
      target: "flag:p4.gate_hearing_readback_witness",
      value: true,
      meta: { if: "flag:p4.gate_responsibility_paid_witness" }
    },
    {
      op: "set_value",
      target: "widget_state.route_summary",
      value: "수문 회수 · 명단 120↔실인원 152 공개 / 누락 32명 / 명단 책임 추적 완료",
      meta: { if: "flag:p4.gate_responsibility_paid_witness" }
    },
    {
      op: "set_flag",
      target: "flag:p4.gate_hearing_readback_solidarity",
      value: true,
      meta: { if: "flag:p4.gate_responsibility_paid_solidarity" }
    },
    {
      op: "set_value",
      target: "widget_state.route_summary",
      value: "수문 회수 · 실인원 152명 초과 수용 / 수문 손상 / 구조 책임 기록 완료",
      meta: { if: "flag:p4.gate_responsibility_paid_solidarity" }
    }
  ];
  setOwnedEffects(
    ch18Entry,
    "on_enter_effects",
    new Set(["widget_state.route_summary", ...detailedRoutes.map((route) => `flag:p4.gate_hearing_readback_${route}`)]),
    gateReadbackEffects,
    changes,
    "CH18 gate policy and responsibility guarded readbacks"
  );

  const hearing = findEvent(chapters, "CH18", "EV_CH18_HEARING");
  setValue(
    hearing.presentation,
    "widget_overrides",
    [...new Set([...(hearing.presentation.widget_overrides ?? []), "route_summary"])],
    changes,
    "CH18 hearing route summary widget"
  );
  const testimonyEffects = detailedRoutes.map((route) => ({
    op: "set_flag",
    target: `flag:p4.hearing_testimony_${route}`,
    value: true,
    meta: { if: `flag:p4.gate_hearing_readback_${route}` }
  }));
  setOwnedEffects(
    hearing,
    "on_enter_effects",
    new Set(detailedRoutes.map((route) => `flag:p4.hearing_testimony_${route}`)),
    testimonyEffects,
    changes,
    "CH18 gate testimony guarded carry"
  );

  const orderedQuestions = findChoice(hearing, "ch18_hearing_order");
  const orderedReadbacks = detailedRoutes.map((route) => ({
    op: "set_flag",
    target: `flag:p4.hearing_order_readback_${route}`,
    value: true,
    meta: { if: `flag:p4.hearing_testimony_${route}` }
  }));
  setOwnedEffects(
    orderedQuestions,
    "effects",
    new Set(detailedRoutes.map((route) => `flag:p4.hearing_order_readback_${route}`)),
    orderedReadbacks,
    changes,
    "CH18 ordered question gate readbacks"
  );
}

function hardenFiveEpilogues(chapters, changes) {
  const verdict = findEvent(chapters, "CH20", "EV_CH20_VERDICT");
  setValue(verdict.text, "summary", "독도의 문에서는 다섯 판결마다 고유한 에필로그, 음악 키, 마지막 음성 앵커를 고정해 같은 화면으로 수렴해도 서로 다른 잔향을 남긴다.", changes, "CH20 verdict summary");
  setValue(verdict.text, "carry_line", "다섯 판결은 각자의 에필로그·음악·마지막 목소리를 남기며, 선택한 키는 이후 미디어 제작 계약의 단일 기준이 된다.", changes, "CH20 verdict carry");
  const endingContracts = {
    ch20_verdict_order: {
      epilogue: "epilogue_p4_ordered_selection",
      audio: "p4_end_ordered_selection",
      voice: "voice_p4_end_ordered_selection"
    },
    ch20_verdict_gate: {
      epilogue: "epilogue_p4_gate_broken",
      audio: "p4_end_gate_broken",
      voice: "voice_p4_end_gate_broken"
    },
    ch20_verdict_witness: {
      epilogue: "epilogue_p4_witnessed_redesign",
      audio: "p4_end_witnessed_redesign",
      voice: "voice_p4_end_witnessed_redesign"
    },
    ch20_verdict_archive: {
      epilogue: "epilogue_p4_archive_of_absence",
      audio: "p4_end_archive_of_absence",
      voice: "voice_p4_end_archive_of_absence"
    },
    ch20_verdict_receiver: {
      epilogue: "epilogue_p4_last_receiver",
      audio: "p4_end_last_receiver",
      voice: "voice_p4_end_last_receiver"
    }
  };
  for (const [choiceId, contract] of Object.entries(endingContracts)) {
    const choice = findChoice(verdict, choiceId);
    setEffect(choice, { op: "set_value", target: "p4.ending_epilogue_key", value: contract.epilogue }, changes, `${choiceId} epilogue`);
    setEffect(choice, { op: "set_value", target: "p4.ending_audio_key", value: contract.audio }, changes, `${choiceId} audio`);
    setEffect(choice, { op: "set_value", target: "p4.ending_voice_anchor", value: contract.voice }, changes, `${choiceId} voice`);
  }
  const endingCopy = {
    P4_END_ORDERED_SELECTION: {
      summary: "정격을 지킨 문 안에서는 새 질서표가 배포되고, 문밖 가족들은 매일 같은 시각 이름을 읽는다. 처리량과 누락 명단이 서로 다른 두 개의 시계가 된다.",
      hint: "질서표의 첫 배포와 문밖 이름 낭독으로 끝나는 에필로그."
    },
    P4_END_GATE_BROKEN: {
      summary: "구조대는 휘어진 게이트를 버팀대로 묶고 생존자들은 잔해 사이에 새 통로를 만든다. 더 많이 살린 선택은 매일 무너지는 철골 소리로 대가를 청구한다.",
      hint: "잔해 통로와 반복되는 철골 경보로 끝나는 에필로그."
    },
    P4_END_WITNESSED_REDESIGN: {
      summary: "공개 화면에는 새 승선 기준과 끝내 타지 못한 얼굴이 나란히 송출된다. 누구도 완전한 승리를 주장하지 못하는 대신 다음 심사는 공개석에서 시작된다.",
      hint: "새 기준 공표와 배제된 얼굴의 동시 송출로 끝나는 에필로그."
    },
    P4_END_ARCHIVE_OF_ABSENCE: {
      summary: "부재자 보관실의 서랍은 통과자 명단과 같은 크기로 제작된다. 매주 한 서랍이 열릴 때마다 생존자들은 승리보다 누락된 사람을 먼저 호명한다.",
      hint: "동일한 크기의 명단 서랍과 주간 호명식으로 끝나는 에필로그."
    },
    P4_END_LAST_RECEIVER: {
      summary: "완성된 판결문과 누락 명단이 관문 밖 마지막 수신자에게 닿는다. 새벽의 짧은 회신음 뒤로 다른 공동체가 같은 질문을 다시 읽기 시작한다.",
      hint: "마지막 송신 뒤 도착한 회신음과 새로운 심문의 첫 문장으로 끝나는 에필로그."
    }
  };
  for (const ending of chapters.CH20.ending_matrix) {
    const copy = endingCopy[ending.ending_id];
    if (!copy) fail(`unowned CH20 ending ${ending.ending_id}`);
    if (Object.hasOwn(ending, "voice_text")) {
      delete ending.voice_text;
      changes.push(`${ending.ending_id} unsupported voice text cleanup`);
    }
    setValue(ending, "summary", copy.summary, changes, `${ending.ending_id} summary`);
    setValue(ending, "hint", copy.hint, changes, `${ending.ending_id} hint`);
  }
}

function hardenSuccessionPayoff(chapters, changes) {
  const route = findEvent(chapters, "CH16", "EV_CH16_ROUTE");
  const mandates = {
    ch16_route_order: "successor_mandate_order",
    ch16_route_witness: "successor_mandate_witness",
    ch16_route_solidarity: "successor_mandate_solidarity"
  };
  for (const [choiceId, mandate] of Object.entries(mandates)) {
    setEffect(findChoice(route, choiceId), { op: "set_value", target: "p4.successor_mandate", value: mandate }, changes, `${choiceId} mandate`);
  }
  const resultContracts = {
    EV_CH16_RESULT_ORDER: {
      summary: "신도겸은 넘겨받은 완장으로 새 질서표에 직접 서명했고, 잘려 나간 이름도 후계 권한의 부채로 함께 인계받았다.",
      lines: ["완장을 받았다고 책임까지 가벼워진 건 아니야.", "잘라 낸 이름과 내 서명을 같은 질서표에 남긴다."],
      flag: "flag:p4.successor_payoff_order"
    },
    EV_CH16_RESULT_WITNESS: {
      summary: "신도겸은 증언 부표의 마지막 매듭을 직접 묶고, 공개된 이름을 지킬 책임을 후계 권한의 첫 임무로 삼았다.",
      lines: ["이 부표는 이제 서진서의 기록이 아니라 내가 지킬 약속이야.", "공개한 이름이 사라지면 내 권한도 끝난다."],
      flag: "flag:p4.successor_payoff_witness"
    },
    EV_CH16_RESULT_SOLIDARITY: {
      summary: "신도겸은 흔들리는 군중 사다리를 어깨로 받치며, 더 연 문만큼 무너질 구조의 책임도 후계 권한으로 떠안았다.",
      lines: ["사다리를 연 사람도, 끝까지 받칠 사람도 이제 나야.", "더 들인 사람 수와 흔들린 구조를 함께 인계한다."],
      flag: "flag:p4.successor_payoff_solidarity"
    }
  };
  for (const [eventId, contract] of Object.entries(resultContracts)) {
    const target = findEvent(chapters, "CH16", eventId);
    setValue(target.text, "summary", contract.summary, changes, `${eventId} summary`);
    const dialogue = findDialogue(target);
    setValue(dialogue, "speaker_id", "npc_shin_dogyeom", changes, `${eventId} speaker`);
    setValue(dialogue, "speaker_label", "신도겸", changes, `${eventId} speaker label`);
    setValue(dialogue, "lines", contract.lines, changes, `${eventId} dialogue`);
    setValue(target.text, "carry_line", `${contract.summary} 이 후계 책임이 다음 수문의 폐쇄 결정으로 넘어간다.`, changes, `${eventId} carry`);
    setEffect({ effects: target.on_enter_effects }, { op: "set_flag", target: contract.flag, value: true }, changes, `${eventId} payoff`);
  }
}

function hardenHearingCarry(chapters, changes) {
  const hearing = findEvent(chapters, "CH18", "EV_CH18_HEARING");
  const hearingContracts = {
    ch18_hearing_order: ["ordered_questions", "질문 순서를 지킨 기록은 CH19 판결문에 절차 책임으로 표시된다."],
    ch18_hearing_open: ["open_floor", "뒤줄 목소리를 끌어올린 기록은 CH19 판결문에 공개 책임으로 표시된다."]
  };
  for (const [choiceId, [value, preview]] of Object.entries(hearingContracts)) {
    const choice = findChoice(hearing, choiceId);
    setValue(choice, "preview", preview, changes, `${choiceId} preview`);
    setEffect(choice, { op: "set_value", target: "p4.hearing_procedure_choice", value }, changes, `${choiceId} carry key`);
  }

  const vote = findEvent(chapters, "CH18", "EV_CH18_VOTE");
  const voteSeeds = {
    ch18_vote_hold: "order",
    ch18_vote_record: "witness",
    ch18_vote_open: "solidarity"
  };
  for (const [choiceId, value] of Object.entries(voteSeeds)) {
    setEffect(findChoice(vote, choiceId), { op: "set_value", target: "p4.hearing_verdict_seed", value }, changes, `${choiceId} seed`);
  }
}

function hardenIrreversibleDraft(chapters, changes) {
  const entry = findEvent(chapters, "CH19", "EV_CH19_ENTRY");
  setValue(entry.text.scene_blocks[2], "lines", [
    "청문에서 지킨 질문 순서와 뒤줄에 열어 준 발언권이 함께 도착했다. 어느 쪽을 택했든 판결문에는 그 절차의 책임이 지워지지 않는다."
  ], changes, "CH19 entry hearing callback");
  setValue(entry.text, "carry_line", "CH18 청문 절차와 판결 씨앗을 대조한 뒤, 독도의 문에서 다시 협상할 수 없는 초안을 준비한다.", changes, "CH19 entry carry");

  const draft = findEvent(chapters, "CH19", "EV_CH19_VERDICT_DRAFT");
  setValue(draft.text, "summary", "CH18에서 지킨 질문 순서 또는 열어 준 발언권을 판결문 각주에 남기고, 독도의 문에서 재협상할 수 없는 집행선 하나를 잠근다.", changes, "CH19 draft summary");
  setValue(draft.text, "body", [
    "가족 사진 옆에는 CH18에서 지킨 질문 순서와 뒤줄에 열어 준 발언권이 나란히 적혔다. 어느 절차를 택했든 그 책임은 최종 판결문에서 지워지지 않는다.",
    "김아라: 여기서 잠근 문장은 독도의 문에서 다시 협상되지 않아. 청문 절차와 판결 씨앗, 남겨질 사람까지 한 줄로 확인하고 잠가.",
    "잠금 버튼 아래에는 '다음 장 재협상 불가'가 붉게 켜졌고, 세 집행선은 서로 다른 상처를 미리 보여 줬다."
  ], changes, "CH19 draft body");
  setValue(draft.text, "scene_blocks", [
    {
      block_id: "ev_ch19_verdict_draft_n1",
      kind: "narration",
      lines: ["가족 사진 옆에는 CH18에서 지킨 질문 순서와 뒤줄에 열어 준 발언권이 나란히 적혔다. 어느 절차를 택했든 그 책임은 최종 판결문에서 지워지지 않는다."]
    },
    {
      block_id: "ev_ch19_verdict_draft_d1",
      kind: "dialogue",
      speaker_id: "npc_kim_ara",
      speaker_label: "김아라",
      lines: [
        "여기서 잠근 문장은 독도의 문에서 다시 협상되지 않아.",
        "청문 절차와 판결 씨앗, 남겨질 사람까지 한 줄로 확인하고 잠가."
      ],
      emphasis: "청문 선택과 집행 비용이 재협상 불가 판결로 잠기는 순간"
    },
    {
      block_id: "ev_ch19_verdict_draft_n2",
      kind: "narration",
      lines: ["잠금 버튼 아래에는 '다음 장 재협상 불가'가 붉게 켜졌고, 세 집행선은 서로 다른 상처를 미리 보여 줬다."]
    }
  ], changes, "CH19 draft scene blocks");
  setValue(draft.text, "carry_line", "CH18 청문 선택과 판결 씨앗이 각주로 남고, 잠근 집행선은 독도의 문에서 조건으로만 확인될 뿐 바꿀 수 없다.", changes, "CH19 draft carry");
  const lockContracts = {
    ch19_draft_order: {
      key: "locked_verdict_order",
      preview: "질서 초안을 잠그면 독도의 문은 정격과 처리량을 우선하고, 뒤줄 이름을 잘라 낸 책임까지 재협상 없이 집행한다."
    },
    ch19_draft_witness: {
      key: "locked_verdict_witness",
      preview: "증언 초안을 잠그면 독도의 문은 새 기준과 배제된 얼굴을 함께 송출하며, 공개 범위를 재협상 없이 집행한다."
    },
    ch19_draft_solidarity: {
      key: "locked_verdict_solidarity",
      preview: "연대 초안을 잠그면 독도의 문은 초과 수용과 구조 붕괴 위험을 함께 떠안고, 수용선을 재협상 없이 집행한다."
    }
  };
  for (const [choiceId, contract] of Object.entries(lockContracts)) {
    const choice = findChoice(draft, choiceId);
    setValue(choice, "preview", contract.preview, changes, `${choiceId} preview`);
    setValue(choice, "condition_label", "잠금 후 재협상 불가", changes, `${choiceId} condition label`);
    setValue(choice, "condition_hint", "CH18 판결 씨앗과 현재 경로가 일치해야 하며, 잠금 뒤 CH20에서는 확인만 가능하다.", changes, `${choiceId} condition hint`);
    setValue(choice, "current_label", "독도의 문 집행선 미리보기", changes, `${choiceId} current label`);
    setEffect(choice, { op: "set_value", target: "p4.locked_verdict_key", value: contract.key }, changes, `${choiceId} lock key`);
    setEffect(choice, {
      op: "set_flag",
      target: "flag:p4.hearing_callback_procedure",
      value: true,
      meta: { if: "flag:p4.hearing_procedure_kept" }
    }, changes, `${choiceId} procedure callback`);
    setEffect(choice, {
      op: "set_flag",
      target: "flag:p4.hearing_callback_floor",
      value: true,
      meta: { if: "flag:p4.hearing_floor_opened" }
    }, changes, `${choiceId} floor callback`);
  }

  const resultFlags = {
    EV_CH19_RESULT_ORDER: "flag:p4.lock_preview_confirmed_order",
    EV_CH19_RESULT_WITNESS: "flag:p4.lock_preview_confirmed_witness",
    EV_CH19_RESULT_SOLIDARITY: "flag:p4.lock_preview_confirmed_solidarity"
  };
  for (const [eventId, flag] of Object.entries(resultFlags)) {
    const target = findEvent(chapters, "CH19", eventId);
    setEffect({ effects: target.on_enter_effects }, { op: "set_flag", target: flag, value: true }, changes, `${eventId} lock preview`);
  }
}

export function hardenPart4Wave12({ checkOnly = false } = {}) {
  const chapterRows = chapterIds.map(readChapter);
  assertOwnership(chapterRows);
  const chapters = Object.fromEntries(chapterRows.map((row) => [row.chapterId, row.value]));
  const changes = [];

  hardenGateCapacity(chapters, changes);
  hardenFiveEpilogues(chapters, changes);
  hardenSuccessionPayoff(chapters, changes);
  hardenHearingCarry(chapters, changes);
  hardenDetailedChapterCarry(chapters, changes);
  hardenIrreversibleDraft(chapters, changes);

  if (!checkOnly) {
    for (const row of chapterRows) {
      const before = fs.readFileSync(row.file, "utf8").replace(/^\uFEFF/u, "");
      const after = `${JSON.stringify(row.value, null, 2)}\n`;
      if (before !== after) fs.writeFileSync(row.file, after, "utf8");
    }
  }
  return {
    schema: "donggrol.part4.wave12_closeout_hardener.v1",
    pass: checkOnly ? changes.length === 0 : true,
    check_only: checkOnly,
    changed_fields: changes.length,
    changes,
    human_immersion_proven: false,
    release_go_allowed: false
  };
}

const invokedDirectly = process.argv[1]
  && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (invokedDirectly) {
  const result = hardenPart4Wave12({ checkOnly: process.argv.includes("--check") });
  console.log(JSON.stringify(result, null, 2));
  if (!result.pass) process.exit(1);
}
