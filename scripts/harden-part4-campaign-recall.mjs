import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const chapterPath = path.join(root, "private", "content", "data", "chapters", "ch20.json");
const chapter = JSON.parse(fs.readFileSync(chapterPath, "utf8"));

function effect(op, target, value) {
  return { op, target, value };
}

function choice(choiceId, label, conditions, preview, effects, nextEventId, intentTags, gainLabel, costLabel) {
  return {
    choice_id: choiceId,
    label,
    conditions,
    preview,
    effects,
    next_event_id: nextEventId,
    intent_tags: intentTags,
    gain_label: gainLabel,
    cost_label: costLabel,
    risk_label: `${costLabel}; ${gainLabel} 반영`
  };
}

function recallEvent({ eventId, nodeId, title, priority, artKey, summary, body, speaker, line, carryLine, choices }) {
  return {
    event_id: eventId,
    event_type: "dialogue",
    node_id: nodeId,
    title,
    repeatable: false,
    once_per_run: true,
    priority,
    conditions: [],
    presentation: {
      layout: "choice",
      art_key: artKey,
      music_key: artKey,
      widget_overrides: [
        "order_score",
        "witness_score",
        "solidarity_score",
        "public_support",
        "capacity_pressure"
      ]
    },
    text: {
      summary,
      body,
      scene_blocks: [
        { block_id: `${eventId.toLowerCase()}_narration`, kind: "narration", lines: [body[0]] },
        {
          block_id: `${eventId.toLowerCase()}_dialogue`,
          kind: "dialogue",
          speaker_id: "",
          speaker_label: speaker,
          lines: [line],
          emphasis: `${title}: 이전 Part의 결과가 현재 판결로 돌아오는 순간`
        },
        { block_id: `${eventId.toLowerCase()}_carry`, kind: "narration", lines: [body[2]] }
      ],
      carry_line: carryLine
    },
    npc_ids: ["npc_cha_munsik", "npc_yoon_haein", "npc_kim_ara", "npc_nam_suryeon"],
    loot_table_ids: ["lt_global_basic_office"],
    choices,
    on_enter_effects: [effect("set_flag", `flag:${eventId.toLowerCase().replace(/^ev_/u, "")}`, true)],
    on_complete_effects: []
  };
}

const p1Recall = recallEvent({
  eventId: "EV_CH20_RECALL_P1",
  nodeId: "CH20_N01",
  title: "재 속의 첫 증언",
  priority: 98,
  artKey: "ch20_recall_p1",
  summary: "여의도에서 판교까지 지켜 낸 사람과 놓친 기록이 독도 게이트의 첫 증언으로 돌아온다.",
  body: [
    "방송 코어가 오래된 회선 하나를 복구하자 잿빛 계단과 판교의 마지막 송신 기록이 겹쳐졌다.",
    "김아라: 그때 누구를 믿었는지, 그리고 끝내 누구를 데리고 나왔는지부터 판결문에 써야 해.",
    "첫 여정의 관계는 추억이 아니라 최종 명단의 증언 자격으로 다시 계산되었다."
  ],
  speaker: "김아라",
  line: "그때 누구를 믿었는지, 그리고 끝내 누구를 데리고 나왔는지부터 판결문에 써야 해.",
  carryLine: "P1의 생존과 신뢰 기록이 독도 게이트의 첫 증언으로 회수된다.",
  choices: [
    choice(
      "ch20_recall_p1_trusted_alive",
      "살아남은 김아라의 증언을 판결문 첫 줄에 둔다",
      ["flag:campaign.lineage.P1", "flag:ch05_kim_ara_alive", "trust.npc_kim_ara>=1"],
      "P1에서 쌓은 생존과 신뢰가 공개 지지를 1 올린다.",
      [effect("set_flag", "flag:p4.recall_p1_trusted_alive", true), effect("add_stat", "public_support", 1)],
      "EV_CH20_RECALL_P2",
      ["P1", "김아라", "신뢰", "증언"],
      "공개 지지 +1",
      "과거의 생존 판단 공개"
    ),
    choice(
      "ch20_recall_p1_distant_alive",
      "살아남았지만 멀어진 증언을 그대로 기록한다",
      ["flag:campaign.lineage.P1", "flag:ch05_kim_ara_alive", "trust.npc_kim_ara<1"],
      "생존과 관계의 거리를 함께 남겨 질서 점수를 1 올린다.",
      [effect("set_flag", "flag:p4.recall_p1_distant_alive", true), effect("add_stat", "order_score", 1)],
      "EV_CH20_RECALL_P2",
      ["P1", "김아라", "거리", "기록"],
      "질서 점수 +1",
      "신뢰 손실 공개"
    ),
    choice(
      "ch20_recall_p1_absent",
      "돌아오지 못한 김아라의 빈칸을 지우지 않는다",
      ["flag:campaign.lineage.P1", "!flag:ch05_kim_ara_alive"],
      "P1의 상실이 수용 압박을 1 올리고 부재자 기록으로 남는다.",
      [effect("set_flag", "flag:p4.recall_p1_absent", true), effect("add_stat", "capacity_pressure", 1)],
      "EV_CH20_RECALL_P2",
      ["P1", "부재", "상실", "명단"],
      "부재자 기록",
      "수용 압박 +1"
    ),
    choice(
      "ch20_recall_p1_standalone",
      "복구되지 않은 첫 회선을 빈칸으로 봉인한다",
      ["!flag:campaign.lineage.P1"],
      "P4 독립 시작에서는 과거를 조작하지 않고 중립 기록으로 남긴다.",
      [effect("set_flag", "flag:p4.recall_p1_standalone", true)],
      "EV_CH20_RECALL_P2",
      ["독립 시작", "빈칸", "무결성"],
      "중립 기록",
      "P1 보정 없음"
    )
  ]
});

const p2EndingChoices = [
  ["P2_END_CONTROLLED_CONVOY", "controlled_convoy", "통제된 수송선의 명단 기준을 다시 건다", "order_score", "질서 점수 +1", "처리량 밖 가족의 얼굴 공개"],
  ["P2_END_WITNESS_FERRY", "witness_ferry", "증언 도선의 젖은 기록을 방송 코어에 잇는다", "witness_score", "증언 점수 +1", "누락 명단 공개"],
  ["P2_END_RED_CORRIDOR", "red_corridor", "붉은 회랑의 계약선을 공동 개방 기록으로 남긴다", "solidarity_score", "연대 점수 +1", "계약 비용 공개"],
  ["P2_END_HARBOR_SEIZURE", "harbor_seizure", "항만 압류의 처리 기준을 최종 선별표에 붙인다", "order_score", "질서 점수 +1", "압류 책임 공개"],
  ["P2_END_SUNKEN_LIST", "sunken_list", "가라앉은 명단을 부재자 보관열에 올린다", "capacity_pressure", "수용 압박 +1", "실패 명단 공개"]
];
const p2Recall = recallEvent({
  eventId: "EV_CH20_RECALL_P2",
  nodeId: "CH20_N01",
  title: "남쪽 항만의 젖은 명단",
  priority: 97,
  artKey: "ch20_recall_p2",
  summary: "침수 검문과 항만 계약의 결말이 최종 게이트의 선별 기준을 흔든다.",
  body: [
    "두 번째 회선에는 물에 번진 도장과 수송선의 남은 좌석 수가 같은 화면에 떠올랐다.",
    "남수련: 항만에서 누구를 먼저 움직였는지 숨기면, 여기서 세우는 기준도 또 같은 사람을 버려.",
    "남쪽 항만의 결말은 질서, 증언, 연대 가운데 하나에 실제 무게를 더했다."
  ],
  speaker: "남수련",
  line: "항만에서 누구를 먼저 움직였는지 숨기면, 여기서 세우는 기준도 또 같은 사람을 버려.",
  carryLine: "P2 항만 결말이 CH20의 질서·증언·연대 또는 수용 압박으로 회수된다.",
  choices: [
    ...p2EndingChoices.map(([endingId, slug, label, target, gainLabel, costLabel]) => choice(
      `ch20_recall_p2_${slug}`,
      label,
      ["flag:campaign.lineage.P2", `campaign.P2.ending_id=${endingId}`],
      `P2 결말 ${endingId}의 비용을 숨기지 않고 ${gainLabel}을 반영한다.`,
      [effect("set_flag", `flag:p4.recall_p2_${slug}`, true), effect("add_stat", target, 1)],
      "EV_CH20_RECALL_P3",
      ["P2", "항만", "명단", slug],
      gainLabel,
      costLabel
    )),
    choice(
      "ch20_recall_p2_lineage_without_ending",
      "손상된 항만 결말 코드를 미확정 기록으로 격리한다",
      ["flag:campaign.lineage.P2", "!campaign.P2.ending_id"],
      "누적 기록은 보존하되 알 수 없는 결말을 점수로 바꾸지 않는다.",
      [effect("set_flag", "flag:p4.recall_p2_unknown", true)],
      "EV_CH20_RECALL_P3",
      ["P2", "손상", "무결성"],
      "기록 보존",
      "P2 점수 보정 없음"
    ),
    choice(
      "ch20_recall_p2_standalone",
      "항만 회선이 없는 독립 판결을 유지한다",
      ["!flag:campaign.lineage.P2"],
      "P4 독립 시작에서는 P2 결말을 추정하지 않는다.",
      [effect("set_flag", "flag:p4.recall_p2_standalone", true)],
      "EV_CH20_RECALL_P3",
      ["독립 시작", "항만", "무결성"],
      "중립 기록",
      "P2 보정 없음"
    )
  ]
});

const p3EndingChoices = [
  ["P3_END_CERTIFIED_PASSAGE", "certified", "인증 통과선의 감사 기준을 최종 선별표에 붙인다", "order_score", "질서 점수 +1", "통과하지 못한 이름 공개"],
  ["P3_END_PUBLIC_BREACH", "public_breach", "공개 파열의 증거 묶음을 게이트 방송에 싣는다", "witness_score", "증언 점수 +1", "잔류 책임 공개"],
  ["P3_END_COLD_MERCY", "cold_mercy", "냉정한 자비의 의료 예비선을 공동 개방에 잇는다", "solidarity_score", "연대 점수 +1", "차가운 선별 비용 공개"],
  ["P3_END_SEALED_RELAY", "sealed_relay", "봉인 중계선의 전력 여유를 질서 유지에 돌린다", "order_score", "질서 점수 +1", "봉인된 기록 공개"],
  ["P3_END_SACRIFICE_CORRIDOR", "sacrifice", "희생 회랑의 이름을 증언선 앞에 세운다", "witness_score", "증언 점수 +1", "희생 부하 공개"]
];
const p3Recall = recallEvent({
  eventId: "EV_CH20_RECALL_P3",
  nodeId: "CH20_N01",
  title: "얼어붙은 중계선의 대가",
  priority: 96,
  artKey: "ch20_recall_p3",
  summary: "동결 릴레이에서 지킨 증거와 끊어 낸 전력이 마지막 판결의 세 번째 근거가 된다.",
  body: [
    "세 번째 회선이 열리자 얼어붙은 기록고와 의료 변전소의 전력 그래프가 최종 명단 뒤에 겹쳤다.",
    "윤해인: 전력을 어디서 끊었는지까지 적어. 살아남은 기록만 쓰면 희생된 사람은 또 통계가 돼.",
    "북쪽 중계선의 결말은 최종 집행 점수에 반영되고, 그 비용은 판결문에서 지워지지 않았다."
  ],
  speaker: "윤해인",
  line: "전력을 어디서 끊었는지까지 적어. 살아남은 기록만 쓰면 희생된 사람은 또 통계가 돼.",
  carryLine: "P3 전력·증거·희생 결말이 CH20의 마지막 집행 근거로 회수된다.",
  choices: [
    ...p3EndingChoices.map(([endingId, slug, label, target, gainLabel, costLabel]) => choice(
      `ch20_recall_p3_${slug}`,
      label,
      ["flag:campaign.lineage.P3", `campaign.P3.ending_id=${endingId}`],
      `P3 결말 ${endingId}의 희생을 공개하고 ${gainLabel}을 반영한다.`,
      [effect("set_flag", `flag:p4.recall_p3_${slug}`, true), effect("add_stat", target, 1)],
      "EV_CH20_ROUTE",
      ["P3", "전력", "증거", slug],
      gainLabel,
      costLabel
    )),
    choice(
      "ch20_recall_p3_lineage_without_ending",
      "손상된 중계 결말 코드를 미확정 기록으로 격리한다",
      ["flag:campaign.lineage.P3", "!campaign.P3.ending_id"],
      "누적 기록은 보존하되 알 수 없는 결말을 점수로 바꾸지 않는다.",
      [effect("set_flag", "flag:p4.recall_p3_unknown", true)],
      "EV_CH20_ROUTE",
      ["P3", "손상", "무결성"],
      "기록 보존",
      "P3 점수 보정 없음"
    ),
    choice(
      "ch20_recall_p3_standalone",
      "중계선 기록이 없는 독립 판결을 유지한다",
      ["!flag:campaign.lineage.P3"],
      "P4 독립 시작에서는 P3 희생을 추정하지 않는다.",
      [effect("set_flag", "flag:p4.recall_p3_standalone", true)],
      "EV_CH20_ROUTE",
      ["독립 시작", "중계", "무결성"],
      "중립 기록",
      "P3 보정 없음"
    )
  ]
});

const recalls = [p1Recall, p2Recall, p3Recall];
const recallIds = new Set(recalls.map((event) => event.event_id));
const entryIndex = chapter.events.findIndex((event) => event.event_id === "EV_CH20_ENTRY");
if (entryIndex < 0) throw new Error("EV_CH20_ENTRY is missing");
const entry = chapter.events[entryIndex];
const entryChoice = entry.choices.find((candidate) => candidate.choice_id === "ch20_entry_go");
if (!entryChoice) throw new Error("ch20_entry_go is missing");
entryChoice.next_event_id = "EV_CH20_RECALL_P1";
entryChoice.preview = "P1 관계, P2 항만 결말, P3 전력 희생을 차례로 회수한 뒤 CH20 집행 기준을 확정한다.";
entry.text.carry_line = "독도의 문 앞에서 세 Part의 관계·명단·희생 기록이 최종 판결로 돌아온다.";

chapter.events = [
  ...chapter.events.slice(0, entryIndex + 1).filter((event) => !recallIds.has(event.event_id)),
  ...recalls,
  ...chapter.events.slice(entryIndex + 1).filter((event) => !recallIds.has(event.event_id))
];

const entryNode = chapter.nodes.find((node) => node.node_id === "CH20_N01");
if (!entryNode) throw new Error("CH20_N01 is missing");
entryNode.event_ids = ["EV_CH20_ENTRY", ...recalls.map((event) => event.event_id)];

fs.writeFileSync(chapterPath, `${JSON.stringify(chapter, null, 2)}\n`, "utf8");
console.log(`[part4-campaign-recall] events=${recalls.length} choices=${recalls.reduce((sum, event) => sum + event.choices.length, 0)} entry=${entryChoice.next_event_id}`);
