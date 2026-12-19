import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const chapterDir = path.join(root, "private", "content", "data", "chapters");

async function readChapter(id) {
  const filePath = path.join(chapterDir, `${id}.json`);
  const raw = await readFile(filePath, "utf8");
  return { filePath, chapter: JSON.parse(raw.replace(/^\uFEFF/u, "")) };
}

async function writeChapter(filePath, chapter) {
  await writeFile(filePath, `${JSON.stringify(chapter, null, 2)}\n`, "utf8");
}

function eventById(chapter, eventId) {
  const event = chapter.events?.find((item) => item.event_id === eventId);
  if (!event) throw new Error(`Missing event ${eventId} in ${chapter.chapter_id}`);
  return event;
}

function setText(event, { summary, carryLine, blocks, body = [] }) {
  event.text = {
    ...(event.text ?? {}),
    summary,
    body,
    carry_line: carryLine,
    scene_blocks: blocks,
  };
}

function narration(blockId, lines) {
  return { block_id: blockId, kind: "narration", lines };
}

function dialogue(blockId, speakerId, speakerLabel, lines, emphasis) {
  return { block_id: blockId, kind: "dialogue", speaker_id: speakerId, speaker_label: speakerLabel, lines, emphasis };
}

function system(blockId, lines) {
  return { block_id: blockId, kind: "system", lines };
}

function flagEffect(target, value = true) {
  return { op: "set_flag", target, value };
}

function statEffect(target, value) {
  return { op: "add_stat", target, value };
}

function valueEffect(target, value) {
  return { op: "set_value", target, value };
}

function lootEffect(target, value = 1) {
  return { op: "grant_loot_table", target, value };
}

function trustEffect(target, value) {
  return { op: "add_trust", target, value };
}

function updateCh04(chapter) {
  const lineDecision = eventById(chapter, "EV_CH04_LINE_DECISION");
  lineDecision.title = "분류 라인의 선택";
  setText(lineDecision, {
    summary:
      "분류 라인은 더 이상 보스를 기다리는 복도가 아니다. 의료 상자와 생존자 명단이 같은 벨트 위에 올라가고, 먼저 지나간 쪽이 판교 진입권의 빚이 된다.",
    carryLine: "라인을 살리는 일은 기계를 켜는 선택이 아니라, 누가 먼저 살아 나갈지 정하는 선택이 됐다.",
    blocks: [
      narration("EV_CH04_LINE_DECISION_lit_narration", [
        "컨베이어가 한 칸 움직일 때마다 의료 상자 스티커와 생존자 이름표가 서로 다른 방향으로 밀렸다.",
        "서지훈은 전원 레버가 아니라 대피 순서표를 붙잡았다. 라인을 켜면 물자는 산다. 라인을 끄면 사람이 먼저 빠져나간다.",
      ]),
      dialogue("EV_CH04_LINE_DECISION_lit_dialogue", "npc_han_somyeong", "한소명", [
        "상자부터 보내면 오늘 밤 버틸 약이 생겨. 사람부터 보내면 내 명단 절반은 여기서 살아 나가.",
        "둘 다는 안 돼. 피커가 고장난 게 아니라, 우리가 고를 차례가 온 거야.",
      ], "한소명의 목소리는 낮았지만 손끝은 분류표 모서리를 찢을 만큼 떨렸다."),
      system("EV_CH04_LINE_DECISION_lit_consequence", [
        "분류 라인 선택은 CH04의 클라이맥스를 전투 전리품이 아니라 의료 물자와 생존자 대피 순서의 부채로 바꾼다.",
      ]),
    ],
  });
  lineDecision.choices = [
    {
      ...lineDecision.choices[0],
      choice_id: "ch04_line_on",
      label: "의료 상자 먼저 통과",
      preview:
        "냉장 의료 상자를 먼저 흘려 보내 치료 물자를 확보한다. 대신 생존자 명단 일부가 뒤로 밀리고 한소명의 신뢰가 흔들린다.",
      gain_label: "치료 물자 확보",
      cost_label: "대피 명단 지연",
      risk_label: "한소명 신뢰 하락",
      intent_tags: ["보급", "판단", "철수"],
      effects: [
        flagEffect("flag:ch04_line_on"),
        flagEffect("flag:ch04_medical_priority"),
        statEffect("noise", 8),
        valueEffect("route.control", "medical_priority"),
        statEffect("route.control_score", 1),
        statEffect("route.strain", 1),
        trustEffect("trust.npc_han_somyeong", -1),
      ],
    },
    {
      ...lineDecision.choices[1],
      choice_id: "ch04_line_off",
      label: "생존자 명단 먼저 빼내기",
      preview:
        "컨베이어를 멈춰 사람 이름표가 먼저 빠져나가게 한다. 대신 의료 상자 일부가 파손되고 다음 레이드 보급이 얇아진다.",
      gain_label: "생존자 대피 순서 확보",
      cost_label: "의료 상자 일부 파손",
      risk_label: "다음 레이드 보급 부족",
      intent_tags: ["구조", "신뢰", "철수"],
      effects: [
        flagEffect("flag:ch04_line_off"),
        flagEffect("flag:ch04_survivor_priority"),
        statEffect("noise", -1),
        valueEffect("route.control", "survivor_priority"),
        statEffect("route.control_score", -1),
        trustEffect("trust.npc_han_somyeong", 1),
      ],
      condition_label: "부상 수치 조건",
      condition_hint: "몸이 무너지면 멈춘 라인을 밀고 나갈 힘이 없다.",
      current_label: "부상 확인",
    },
  ];

  const boss = eventById(chapter, "EV_CH04_BOSS_PICKER");
  boss.title = "분류 라인 '피커'";
  setText(boss, {
    summary:
      "피커는 패키지 분류 메인홀을 막아 선 괴물이 아니라, 의료 상자와 생존자 명단을 같은 속도로 삼키는 고장난 라인이다. 집게선이 내려올 때마다 누군가의 약과 누군가의 이름이 서로 바뀐다.",
    carryLine: "피커를 멈추는 순간 전투는 끝나지만, 무엇을 먼저 보냈는지는 미러센터까지 따라온다.",
    blocks: [
      narration("EV_CH04_BOSS_PICKER_lit_narration", [
        "패키지 분류 메인홀 안쪽에서 칼날보다 먼저 스캐너 빛이 도착했다.",
        "집게선은 서지훈을 노리기 전에 의료 상자와 생존자 팔찌를 같은 칸에 밀어 넣었다. 피커의 약점은 철판이 아니라 순서표였다.",
      ]),
      dialogue("EV_CH04_BOSS_PICKER_lit_dialogue", "npc_han_somyeong", "한소명", [
        "때려 부수면 길은 열려. 그런데 어느 칸을 먼저 살렸는지는 기록에 남아.",
        "저 라인은 사람을 죽이는 게 아니라, 사람이 서로를 뒤로 미루게 만들어.",
      ], "한소명은 총구를 들었지만 조준점은 피커의 머리가 아니라 분류 라인의 순서 센서였다."),
      system("EV_CH04_BOSS_PICKER_lit_consequence", [
        "컨베이어의 마지막 금속음은 보급품의 무게와 놓친 명단의 무게를 같이 세었다.",
      ]),
    ],
  });
  boss.choices = [
    {
      ...boss.choices[0],
      choice_id: "ch04_boss_clear",
      label: "피커 라인 정지",
      preview:
        "라인을 멈춰 퇴로를 열지만, 의료 상자와 생존자 명단 중 무엇을 먼저 보냈는지는 다음 장의 빚으로 남는다.",
      gain_label: "퇴로 개방",
      cost_label: "대피 순서 부채",
      risk_label: "판교 진입권 부담",
      intent_tags: ["차단", "구조", "철수"],
    },
  ];
  boss.combat = {
    ...(boss.combat ?? {}),
    arena_tags: ["industrial", "conveyor", "triage", "evacuation"],
    victory_effects: [
      flagEffect("flag:ch04_boss_down"),
      flagEffect("flag:ch04_formula_break"),
      flagEffect("flag:chapter_04_escape_ready"),
      { op: "grant_item", target: "item:itm_route_clearance_pangyo", value: 1 },
    ],
  };
  boss.presentation = {
    ...(boss.presentation ?? {}),
    widget_overrides: ["threat_pressure", "line_status", "hazard_overlay", "moral_choice"],
  };

  const extractionPrep = eventById(chapter, "EV_CH04_EXTRACTION_PREP");
  extractionPrep.title = "대피 순서 재분류";
  setText(extractionPrep, {
    summary:
      "피커가 멈춘 뒤에도 벨트는 한 번 더 움직인다. 의료 상자를 먼저 태우면 밤을 버틸 약이 남고, 생존자 명단을 먼저 태우면 오늘 놓칠 이름이 줄어든다.",
    carryLine: "대피 순서 재분류에서 고른 것은 전리품이 아니라 다음 권역까지 따라올 책임이다.",
    blocks: [
      narration("EV_CH04_EXTRACTION_PREP_lit_narration", [
        "멈춘 집게선 아래로 냉장 의료 상자의 물방울이 떨어졌다. 바닥에는 생존자 팔찌가 젖은 종이처럼 달라붙었다.",
        "서지훈은 상자와 이름을 같은 손으로 잡을 수 없다는 사실을, 너무 늦게 이해했다.",
      ]),
      dialogue("EV_CH04_EXTRACTION_PREP_lit_dialogue", "npc_han_somyeong", "한소명", [
        "약을 먼저 보내면 뒤쪽 사람들한테 오늘 밤이 생겨.",
        "명단을 먼저 보내면 여기 남은 사람들이 내일 아침까지 이름으로 불릴 수 있어.",
      ], "한소명은 어느 쪽도 선뜻 말하지 못했다. 선택지는 총알보다 무거웠다."),
      system("EV_CH04_EXTRACTION_PREP_lit_consequence", [
        "이 장면은 CH04의 마지막 결정을 단순 전투 보상이 아니라 보급과 사람 사이의 즉시 보이는 대가로 고정한다.",
      ]),
    ],
  });
  extractionPrep.choices = [
    {
      ...extractionPrep.choices[0],
      choice_id: "ch04_extract_sort",
      label: "의료 상자 먼저 태우기",
      preview:
        "냉장 의료 상자를 먼저 보내 치료 물자를 확보한다. 대신 생존자 일부가 뒤칸으로 밀리고 한소명은 그 이름을 끝까지 외운다.",
      effects: [
        lootEffect("loot:lt_global_basic_office"),
        flagEffect("flag:ch04_medical_crates_first"),
        statEffect("reserve_lane", 1),
        statEffect("route.strain", 1),
        trustEffect("trust.npc_han_somyeong", -1),
      ],
      intent_tags: ["보급", "판단", "철수"],
      gain_label: "치료 물자 확보",
      cost_label: "생존자 대피 지연",
      risk_label: "한소명 신뢰 하락",
    },
    {
      ...extractionPrep.choices[1],
      choice_id: "ch04_extract_run",
      label: "생존자 명단 먼저 태우기",
      preview:
        "생존자 팔찌와 명단을 먼저 보내 대피 인원을 확보한다. 대신 의료 상자 일부가 깨지고 다음 레이드 회복 수단이 줄어든다.",
      effects: [
        flagEffect("flag:ch04_survivors_first"),
        statEffect("noise", 1),
        statEffect("route.compassion_score", 1),
        statEffect("reserve_lane", -1),
        trustEffect("trust.npc_han_somyeong", 1),
      ],
      intent_tags: ["구조", "신뢰", "철수"],
      gain_label: "대피 인원 확보",
      cost_label: "의료 상자 파손",
      risk_label: "다음 레이드 회복 부족",
      condition_label: "부상 수치 조건",
      condition_hint: "몸이 더 무너지면 명단 카트를 밀 힘이 없다.",
      current_label: "부상 확인",
    },
  ];

  const sortOutcome = eventById(chapter, "EV_CH04_EXTRACTION_PREP_OUTCOME_CH04_EXTRACT_SORT");
  sortOutcome.title = "의료 상자 우선 결과";
  sortOutcome.text.summary =
    "냉장 의료 상자가 먼저 배송 터널을 통과했다. 뚜껑의 성에가 손바닥에 붙고, 뒤칸의 이름표 몇 개가 경고등 아래에서 멈췄다.";
  sortOutcome.text.body = [
    "약 냄새와 냉기가 먼저 살아났다. 다음 권역에서 버틸 회복 수단은 늘었지만, 생존자 명단의 빈칸은 한소명의 목소리를 낮췄다.",
  ];
  sortOutcome.text.carry_line = "치료 물자는 남았고, 이름 몇 개는 뒤로 밀렸다.";

  const survivorOutcome = eventById(chapter, "EV_CH04_EXTRACTION_PREP_OUTCOME_CH04_EXTRACT_RUN");
  survivorOutcome.title = "생존자 명단 우선 결과";
  survivorOutcome.text.summary =
    "생존자 명단 카트가 먼저 빠져나갔다. 팔찌의 젖은 끈이 손목을 스치고, 깨진 의료 상자에서 식염수가 바닥으로 퍼졌다.";
  survivorOutcome.text.body = [
    "오늘 밤 이름으로 불릴 사람은 늘었다. 대신 다음 권역에서 쓸 회복 물자는 줄었고, 서지훈의 장갑에는 식염수와 먼지가 같이 말랐다.",
  ];
  survivorOutcome.text.carry_line = "사람은 먼저 나갔고, 회복 수단은 얇아졌다.";

  const extraction = eventById(chapter, "EV_CH04_EXTRACTION");
  extraction.title = "판교 진입권";
  setText(extraction, {
    summary:
      "판교 진입권 앞에서 남은 짐과 사람의 수가 드러난다. 피커를 넘긴 기록보다 무엇을 먼저 보냈는지가 다음 권역의 빚이 된다.",
    carryLine: "의료 상자와 생존자 명단의 순서가 판교 진입권을 바꾼다.",
    blocks: [
      narration("EV_CH04_EXTRACTION_lit_narration", [
        "배송 터널의 출구가 보이자 냉장 상자의 성에와 젖은 이름표가 동시에 떠올랐다.",
        "피커의 집게선은 멎었지만, 먼저 지나간 것과 뒤로 밀린 것이 서지훈의 배낭 안에서 다른 무게로 흔들렸다.",
      ]),
      dialogue("EV_CH04_EXTRACTION_lit_dialogue", "npc_han_somyeong", "한소명", [
        "길은 열렸어. 그런데 오늘 우리가 고른 순서는, 판교에서 누가 우리를 믿을지까지 바꿀 거야.",
        "이건 승리 기록이 아니야. 누굴 먼저 보냈는지 적힌 배송장이지.",
      ], "한소명은 진입권을 건네면서도 바코드를 끝까지 보지 못했다."),
      system("EV_CH04_EXTRACTION_lit_consequence", [
        "의료 상자와 생존자 명단의 순서가 판교 진입권을 바꾼다.",
      ]),
    ],
  });
  extraction.choices[0] = {
    ...extraction.choices[0],
    label: "판교 진입권 - 선택의 배송장 접기",
    preview:
      "판교 진입권을 챙긴다. CH04에서 먼저 보낸 물자와 사람의 순서가 CH05의 신뢰와 보급 부담으로 이어진다.",
    gain_label: "판교 진입권 확보",
    cost_label: "선택의 배송장",
    risk_label: "CH05 신뢰/보급 부담",
  };
}

function updateCh05(chapter) {
  const entry = eventById(chapter, "EV_CH05_ENTRY");
  setText(entry, {
    summary:
      "미러센터의 냉각음은 사람 목소리보다 낮게 깔렸다. 젖은 서버랙 아래로 냉각수가 흐르고, 탄 냄새와 뜨거운 절연재 냄새가 같은 숨 안에 섞였다.",
    carryLine: "미러센터 접근의 기록은 차가운 냉각수와 아직 따뜻한 손자국 사이에 남았다.",
    blocks: [
      narration("EV_CH05_ENTRY_lit_narration", [
        "미러센터 로비의 바닥은 비에 젖은 것처럼 미끄러웠다. 냉각수는 전선 트레이를 타고 흘렀고, 랙 뒤쪽에서는 탄 절연재 냄새가 올라왔다.",
        "서지훈은 화면보다 먼저 손잡이의 열을 느꼈다. 남은 시간은 로그와 생존자를 동시에 기다려 주지 않는다.",
      ]),
      dialogue("EV_CH05_ENTRY_lit_dialogue", "npc_kim_ara", "김아라", [
        "내 쪽 문이 뜨거워. 손 대지 마. 장갑 녹아.",
        "신호는 살아 있는데, 안쪽 사람들은 숨소리로만 대답해. 빨리 정해.",
      ], "김아라의 무전 뒤로 누군가 마른 기침을 삼켰다."),
      system("EV_CH05_ENTRY_lit_consequence", [
        "길은 열렸고, 김아라의 무전은 끊기기 직전의 숨처럼 떨렸다.",
      ]),
    ],
  });

  const kimAra = eventById(chapter, "EV_CH05_KIM_ARA");
  setText(kimAra, {
    summary:
      "김아라는 유리벽 안쪽에서 말을 아꼈다. 붕대 끝은 냉각수에 젖어 있고, 손등에는 서버랙 모서리에 긁힌 피가 말라붙었다.",
    carryLine: "김아라 앞에서 데려갈 이름과 놓을 이름이 다시 갈라졌다. 이번에는 화면이 아니라 사람의 호흡이 시간을 쟀다.",
    blocks: [
      narration("EV_CH05_KIM_ARA_lit_narration", [
        "연구 격리실 문틈으로 더운 김이 새어 나왔다. 김아라는 한쪽 팔로 붉은 가방을 끌어안고, 다른 손으로 문 아래 냉각수를 막고 있었다.",
        "서지훈이 다가가자 그녀는 설명 대신 숨을 골랐다. 살아 있는 사람은 데이터보다 무겁고, 더 오래 떨렸다.",
      ]),
      dialogue("EV_CH05_KIM_ARA_lit_dialogue", "npc_kim_ara", "김아라", [
        "나중에 설명할게. 지금은 나가야 해.",
        "문 뒤, 아직 살아 있어.",
        "가방은 증거야. 그런데 문 뒤에 아직 두 명 있어. 내가 봤어.",
      ], "김아라는 침착하려 했지만, 마지막 문장 끝에서 숨이 갈라졌다."),
      system("EV_CH05_KIM_ARA_lit_consequence", [
        "김아라의 붉은 가방과 문 뒤의 두 사람은 같은 손으로 잡히지 않았다.",
      ]),
    ],
  });
  kimAra.choices = [
    {
      ...kimAra.choices[0],
      label: "김아라 먼저 부축",
      preview:
        "김아라와 붉은 가방을 먼저 빼낸다. 증거와 분석자는 살아나지만, 문 뒤 구조 신호가 늦어진다.",
      gain_label: "분석자/증거 확보",
      cost_label: "문 뒤 구조 지연",
      risk_label: "생존자 신뢰 균열",
    },
    {
      ...kimAra.choices[1],
      label: "문 뒤 생존자 확인",
      preview:
        "김아라를 잠깐 기다리게 하고 문 뒤 생존자를 확인한다. 신뢰는 얻지만 냉각수와 경보가 퇴로를 좁힌다.",
      gain_label: "생존자 신뢰 확보",
      cost_label: "김아라 대기",
      risk_label: "냉각수 퇴로 축소",
    },
  ];

  const cooling = eventById(chapter, "EV_CH05_COOLING_BREACH");
  setText(cooling, {
    summary:
      "냉각설비 과열이 냉각설비실의 시야를 끊는다. 뜨거운 증기와 차가운 냉각수가 동시에 튀고, 젖은 랙 아래에서 전기가 씹히는 소리가 난다.",
    carryLine: "냉각설비 과열은 숫자가 아니라 손바닥의 열과 장갑 안쪽의 물기로 남았다.",
    blocks: [
      narration("EV_CH05_COOLING_BREACH_lit_narration", [
        "밸브가 터지자 흰 증기가 무릎 높이로 깔렸다. 발밑 냉각수는 차가웠지만, 벽면 패널은 손을 대기 어려울 만큼 뜨거웠다.",
        "서지훈은 총구를 낮추고 먼저 숨을 아꼈다. 젖은 바닥에서 한 번 미끄러지면 경보보다 몸이 먼저 무너진다.",
      ]),
      dialogue("EV_CH05_COOLING_BREACH_lit_dialogue", "npc_kim_ara", "김아라", [
        "왼쪽 밸브 잡지 마. 거긴 끓고 있어.",
        "바닥 보고 와. 랙 밑에 전류 살아 있어.",
      ], "김아라의 지시는 짧아졌다. 무서워서가 아니라 숨을 아껴야 해서였다."),
      system("EV_CH05_COOLING_BREACH_lit_consequence", [
        "냉각수, 열기, 젖은 금속, 짧은 호흡이 CH05의 위험을 숫자보다 먼저 설명한다.",
      ]),
    ],
  });
  cooling.choices[0] = {
    ...cooling.choices[0],
    label: "젖은 랙 사이로 낮게 통과",
    preview:
      "젖은 랙 아래 전류를 피해 낮게 통과한다. 구조 신호는 살리지만 기력과 부상 위험이 동시에 오른다.",
    gain_label: "구조 신호 유지",
    cost_label: "기력 소모",
    risk_label: "감전/부상 위험",
  };

  const sanitize = eventById(chapter, "EV_CH05_DATA_SANITIZE");
  setText(sanitize, {
    summary:
      "자료 정리는 키보드 위의 일이 아니었다. 뜨거운 랙에서 드라이브를 뽑을 때 손끝이 떨리고, 냉각수에 젖은 라벨은 이름 절반을 지워 버렸다.",
    carryLine: "자료 정리에서 챙긴 증거는 다음 회선의 문을 두드린다. 놓친 이름은 벽 속 잡음으로 남는다.",
    blocks: [
      narration("EV_CH05_DATA_SANITIZE_lit_narration", [
        "서버홀의 공기는 뜨거운 먼지와 소독약 냄새로 탁했다. 장갑 끝에 묻은 냉각수가 드라이브 슬롯 안으로 떨어졌다.",
        "서지훈은 파일명을 읽기 전에 라벨 위의 사람 이름을 먼저 닦았다. 자료는 구조자 명단과 같은 무게로 젖어 있었다.",
      ]),
      dialogue("EV_CH05_DATA_SANITIZE_lit_dialogue", "npc_kim_ara", "김아라", [
        "그 드라이브, 뜨거워. 천으로 감싸.",
        "공개할 거면 이름부터 지워. 살아 있는 사람 위치가 그대로 있어.",
      ], "김아라는 원칙을 말하지 않았다. 다친 사람 위치를 가리키며 바로 손을 뻗었다."),
      system("EV_CH05_DATA_SANITIZE_lit_consequence", [
        "증거 하나를 챙길 때마다 누군가의 위치표가 같이 딸려 온다. 비워 둔 칸은 침묵으로 굳는다.",
      ]),
    ],
  });
  sanitize.choices[0] = {
    ...sanitize.choices[0],
    label: "뜨거운 드라이브를 천으로 감싸 회수",
    preview:
      "증거 드라이브를 회수하되 생존자 위치를 먼저 가린다. 단서 확보와 교신 노출이 동시에 따라온다.",
    gain_label: "증거/위치 보호",
    cost_label: "교신 노출",
    risk_label: "경보 조기화",
  };

  const boss = eventById(chapter, "EV_CH05_BOSS_LINES");
  boss.title = "미러코어 접합체 '회선'";
  setText(boss, {
    summary:
      "미러코어 접합체 '회선'은 하부 비상벙커의 길목을 막아 선다. 젖은 랙과 뜨거운 코어 사이에서 김아라의 좌표, 독도 신호, 문 뒤 생존자 위치가 같은 화면에 겹친다.",
    carryLine: "회선을 넘기면 독도 신호는 밖으로 나가지만, 공개한 기록과 남겨진 사람의 위치가 함께 남하한다.",
    blocks: [
      narration("EV_CH05_BOSS_LINES_lit_narration", [
        "하부 비상벙커 안쪽에서 회선의 소리보다 먼저 탄 절연재 냄새가 올라왔다.",
        "코어 유리 안쪽에는 사람 손바닥 자국이 남아 있었다. 화면은 차가웠지만, 문 손잡이는 아직 뜨거웠다.",
      ]),
      dialogue("EV_CH05_BOSS_LINES_lit_dialogue", "npc_kim_ara", "김아라", [
        "보존하면 증거는 살아. 대신 저게 우리 좌표를 기억해.",
        "깨면 추적은 끊겨. 그런데 안쪽 이름표도 같이 날아갈 수 있어.",
      ], "김아라는 선택지를 설명하다가 잠깐 입을 다물었다. 문 뒤에서 다시 기침 소리가 났다."),
      system("EV_CH05_BOSS_LINES_lit_consequence", [
        "미러코어의 빈 화면은 꺼지지 않았다. 김아라의 이름, 독도 신호, 문 뒤 생존자 위치가 같은 줄에 남았다.",
      ]),
    ],
  });
  boss.choices = [
    {
      ...boss.choices[0],
      label: "젖은 랙을 살려 증거 보존",
      preview:
        "코어를 보존해 독도 신호 원본과 생존자 좌표를 온전히 확보한다. 대신 추적 회선이 살아 있어 다음 레이드까지 따라붙는다.",
      gain_label: "독도 신호 원본",
      cost_label: "좌표 추적 잔류",
      risk_label: "다음 레이드 신호 간섭",
      intent_tags: ["보존", "증거", "철수"],
    },
    {
      ...boss.choices[1],
      label: "냉각수 밸브를 터뜨려 추적 차단",
      preview:
        "냉각수로 회선을 망가뜨려 추적을 끊는다. 대신 증거 일부가 젖고 손상되며 문 뒤 이름표 일부가 사라진다.",
      gain_label: "추적 회선 차단",
      cost_label: "증거 일부 손상",
      risk_label: "생존자 위치 일부 소실",
      intent_tags: ["차단", "교란", "철수"],
    },
  ];
  boss.combat = {
    ...(boss.combat ?? {}),
    arena_tags: ["server", "alarm", "signal", "coolant", "body_horror"],
  };

  const preserve = eventById(chapter, "EV_CH05_BOSS_LINES_OUTCOME_CH05_CORE_PRESERVE");
  preserve.title = "회선 보존 결과";
  preserve.text.summary =
    "젖은 랙을 살리자 독도 신호 원본과 생존자 좌표는 온전히 남았다. 대신 코어 유리 안쪽의 손바닥 자국이 마지막까지 서지훈의 위치를 따라왔다.";
  preserve.text.body = [
    "붉은 회선은 꺼지지 않았다. 증거는 살아 있고, 김아라는 살아 있는 이름을 다시 읽을 수 있었다.",
    "하지만 보존된 코어는 마지막 순간까지 좌표를 흘렸다. 철수하는 발밑에서 추적음이 물방울처럼 이어지고, 다음 방의 신호 간섭이 먼저 도착한다.",
    "이 선택은 진실 루트와 다음 장의 증거 가치를 키우지만, 다음 레이드의 추격 위험을 남긴다.",
  ];
  preserve.text.carry_line = "미러코어는 살아남았고 기록도 살아남았다. 대신 다음 레이드는 당신의 좌표를 아는 회선과 함께 시작된다.";
  preserve.choices[0] = {
    ...preserve.choices[0],
    label: "회선 보존 결과 - 젖은 좌표 접기",
    preview:
      "원본 증거를 들고 이동한다. 신뢰와 정보는 커지지만, 젖은 좌표 추적음이 다음 구역까지 따라온다.",
    gain_label: "원본 증거/신뢰",
    cost_label: "좌표 추적음",
    risk_label: "신호 간섭",
  };

  const coreBreak = eventById(chapter, "EV_CH05_BOSS_LINES_OUTCOME_CH05_CORE_BREAK");
  coreBreak.title = "회선 파쇄 결과";
  coreBreak.text.summary =
    "냉각수 밸브를 터뜨리자 추적 회선은 끊겼다. 대신 젖은 유리 파편 사이에서 증거 일부와 이름표 일부가 같이 흐려졌다.";
  coreBreak.text.body = [
    "코어가 깨지는 순간 유리벽 안쪽의 목소리가 한꺼번에 끊겼다. 경보는 짧아졌고, 퇴로의 잡음도 눈에 띄게 낮아졌다.",
    "대신 파편 사이에서 꺼낸 숨겨진 증거는 손을 베고, 젖은 이름표 몇 개는 끝내 읽히지 않았다.",
    "이 선택은 추적 압박을 낮추고 은닉 증거를 확보하지만, route strain과 장비 소모를 다음 결과 화면에 남긴다.",
  ];
  coreBreak.text.carry_line = "미러코어는 깨졌고 추적은 끊겼다. 대신 손에 남은 파편과 지워진 이름표가 다음 결정을 무겁게 만든다.";
  coreBreak.choices[0] = {
    ...coreBreak.choices[0],
    label: "회선 파쇄 결과 - 손의 파편 감싸기",
    preview:
      "추적이 끊긴 틈에 이동한다. 안전은 늘지만 젖은 증거와 손의 파편이 다음 판단을 무겁게 만든다.",
    gain_label: "추적 차단",
    cost_label: "증거 파편 손상",
    risk_label: "다음 판단 부담",
  };

  const extraction = eventById(chapter, "EV_CH05_EXTRACTION");
  setText(extraction, {
    summary:
      "남하 결정 앞에서 남은 짐과 사람의 수가 드러난다. 공개한 기록, 구해 낸 사람, 젖은 손자국이 Part 2의 남하 명분을 만든다.",
    carryLine: "공개한 기록과 구해 낸 사람이 Part 2의 남하 명분을 만든다. 손에 남은 냉각수 냄새가 끝까지 사라지지 않는다.",
    blocks: [
      narration("EV_CH05_EXTRACTION_lit_narration", [
        "하부 비상벙커의 출구가 보이자 젖은 장갑 안쪽이 뒤늦게 차가워졌다.",
        "김아라는 붉은 가방을 품에 안고 문 뒤를 한 번 더 돌아봤다. 남하 결정은 지도 위 화살표가 아니라 아직 떨리는 사람의 호흡에서 시작됐다.",
      ]),
      dialogue("EV_CH05_EXTRACTION_lit_dialogue", "npc_kim_ara", "김아라", [
        "나가자. 살아서 설명해야 해.",
        "그리고 다음엔, 이름부터 세자. 파일 말고.",
      ], "김아라는 웃지 않았다. 그래도 이번에는 무전기를 직접 꺼내 들었다."),
      system("EV_CH05_EXTRACTION_lit_consequence", [
        "공개한 기록과 구해 낸 사람이 Part 2의 남하 명분을 만든다. 손에 남은 냉각수 냄새가 끝까지 사라지지 않는다.",
      ]),
    ],
  });
  extraction.choices[0] = {
    ...extraction.choices[0],
    label: "남하 결정 - 젖은 기록과 사람을 함께 싣기",
    preview:
      "기록과 생존자를 함께 싣고 남하한다. 다음 장의 명분은 강해지지만, 공개 범위와 추적 부담도 함께 이동한다.",
    gain_label: "남하 명분 확보",
    cost_label: "공개 범위 부담",
    risk_label: "추적/보급 압박",
  };
}

const ch04 = await readChapter("ch04");
const ch05 = await readChapter("ch05");
updateCh04(ch04.chapter);
updateCh05(ch05.chapter);
await writeChapter(ch04.filePath, ch04.chapter);
await writeChapter(ch05.filePath, ch05.chapter);

console.log(
  JSON.stringify(
    {
      updated: [
        "private/content/data/chapters/ch04.json",
        "private/content/data/chapters/ch05.json",
      ],
      wave: "all-lenses-950-wave-cd",
      public_go_allowed: false,
    },
    null,
    2,
  ),
);
