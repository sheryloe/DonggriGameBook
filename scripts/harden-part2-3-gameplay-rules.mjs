import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const chapterRoot = path.join(root, "private", "content", "data", "chapters");
const statsPath = path.join(root, "private", "content", "data", "stats.registry.json");

const p2Config = {
  CH06: { auth: 1, queue: 2, pursuit: 2, flood: 2, rise: 1 },
  CH07: { auth: 2, queue: 4, pursuit: 3, flood: 3, rise: 1 },
  CH08: { auth: 3, queue: 6, pursuit: 4, flood: 4, rise: 1 },
  CH09: { auth: 4, queue: 8, pursuit: 5, flood: 5, rise: 1 },
  CH10: { auth: 5, queue: 10, pursuit: 6, flood: 6, rise: 2 }
};

const p3PowerBudget = {
  CH11: 3,
  CH12: 3,
  CH13: 2,
  CH14: 3,
  CH15: 2
};

const p2PrepCopy = {
  CH06: [
    "도장 순서를 고정하면 낮은 대기열에서는 정면 방어가 열린다.",
    "문밖 줄을 옮겨 침수 압력을 한 칸 감수하고 기록 방어선을 남긴다."
  ],
  CH07: [
    "봉인된 이름표를 검문 근거로 묶어 앞줄 붕괴를 늦춘다.",
    "호송 간격을 벌려 침수된 복도의 추격선을 뒤로 끌어낸다."
  ],
  CH08: [
    "장부와 도장 번호가 맞을 때만 정면 검문을 다시 세울 수 있다.",
    "위조 패스를 분산해 침수 흔적을 남기되 기록 방어선을 확보한다."
  ],
  CH09: [
    "좌석표와 도장 인증을 맞춰 밀려드는 대기열을 정면에서 받는다.",
    "보급선을 낮은 부두로 돌려 침수 압력을 감수하고 승선표를 지킨다."
  ],
  CH10: [
    "누적 인증과 대기열 기록을 대조해 마지막 붕괴선을 정면으로 잠근다.",
    "탈출선 적재를 먼저 고정해 침수 상승을 감수하고 증언표를 끝까지 남긴다."
  ]
};

const p2BossCopy = {
  CH06: [
    "도장으로 묶은 앞줄을 정면에서 받는다. 대기열 압력은 오르지만 게이트 붕괴는 늦어진다.",
    "침수된 벽에 탈락자 이름을 남긴다. 처리 속도 대신 추적 흔적이 한 칸 더 붙는다."
  ],
  CH07: [
    "봉인 명단을 방패 삼아 복도를 지킨다. 앞줄은 버티지만 뒤쪽 대기열은 더 조여 온다.",
    "호송보다 증언 태그를 끝까지 지킨다. 기록은 남지만 추적조가 복도 안으로 따라붙는다."
  ],
  CH08: [
    "장부 원본으로 검문대를 세운다. 공식선은 버티지만 밀린 대기열의 반발을 감수해야 한다.",
    "복제 패스의 출처를 기록함에 남긴다. 책임은 보존되지만 추적 지수가 한 칸 오른다."
  ],
  CH09: [
    "승선선을 정면에서 밀어 붕괴를 막는다. 좌석은 열리지만 줄 바깥 얼굴과 압력도 늘어난다.",
    "젖은 승선표를 봉인해 탈락 순서를 남긴다. 처리량 대신 추적 위험을 떠안는다."
  ],
  CH10: [
    "마지막 붕괴선을 몸으로 막아 출항 시간을 번다. 대기열 압력과 문밖 낙오가 함께 커진다.",
    "증언표를 끝까지 붙들어 판정의 책임을 남긴다. 탈출 속도 대신 추적 위험을 감수한다."
  ]
};

const p2RouteEmergencyCopy = {
  CH06: {
    officialHint: "젖은 신분표의 도장이 모자라고 관문 앞줄이 이미 꺾였을 때 추가 압력을 떠안고 공식선을 세울 수 있습니다.",
    officialPreview: "남부 관문의 빈 도장 칸을 현장 책임으로 메운다. 공식선은 남지만 물에 잠긴 뒤줄이 두 칸 더 밀린다.",
    brokerHint: "배수 우회로에 추적조가 붙었고 관문 도장도 모자랄 때 흔적을 감수하고 통로를 열 수 있습니다.",
    brokerPreview: "드러난 배수관을 다시 연다. 보호자 우회선은 살지만 추적등과 관문 아래 물높이가 함께 오른다."
  },
  CH07: {
    officialHint: "붉은 복도의 봉인 태그가 부족하고 호송 대열이 한계를 넘었을 때 비상 검문선을 강행할 수 있습니다.",
    officialPreview: "찢어진 봉인표를 복도 벽에 다시 고정한다. 앞줄 질서는 돌아오지만 뒤쪽 호송 간격과 침수 압력이 무너진다.",
    brokerHint: "호송 추적조가 우회문을 읽었고 인증 태그도 부족할 때 노출된 서비스 통로를 선택할 수 있습니다.",
    brokerPreview: "경고등 아래 서비스 문을 강제로 연다. 우회 대열은 움직이지만 추적 발소리와 붉은 물자국이 더 가까워진다."
  },
  CH08: {
    officialHint: "야시장 장부의 도장 번호가 맞지 않고 거래 줄이 포화됐을 때 공개 검문대를 강제로 세울 수 있습니다.",
    officialPreview: "복제 장부를 공개 탁자에 올려 책임자를 자처한다. 공식 거래선은 남지만 밀린 상인과 침수 흔적이 늘어난다.",
    brokerHint: "위조 패스의 출처가 들켰고 정식 인증도 부족할 때 대가를 치르고 암거래 통로를 유지할 수 있습니다.",
    brokerPreview: "노출된 패스 묶음을 여러 손에 나눠 쥔다. 시장 우회선은 살지만 추적자는 더 많은 젖은 흔적을 얻는다."
  },
  CH09: {
    officialHint: "계류 창고 승선표가 부족하고 부두 대기열이 임계치를 넘었을 때 비상 좌석 기준을 선포할 수 있습니다.",
    officialPreview: "빈 좌석표에 현장 도장을 찍어 승선 순서를 강행한다. 배는 뜨지만 창고 밖 대기열과 물살이 더 거칠어진다.",
    brokerHint: "보급선 추적이 붙었고 부두 인증도 모자랄 때 노출된 하역 통로를 끝까지 사용할 수 있습니다.",
    brokerPreview: "추적등이 비추는 낮은 부두로 보급품을 돌린다. 우회 적재는 이어지지만 뒤따르는 발자국과 침수가 커진다."
  },
  CH10: {
    officialHint: "침몰 항구의 최종 도장이 부족하고 출항 줄이 붕괴했을 때 책임 서명을 걸고 공식선을 강행할 수 있습니다.",
    officialPreview: "빈 최종 승인란에 자신의 이름을 적는다. 출항 기준은 남지만 문밖 낙오와 선체 안 물높이가 함께 오른다.",
    brokerHint: "마지막 탈출선에 추적조가 붙었고 항구 인증도 부족할 때 노출된 계약선을 선택할 수 있습니다.",
    brokerPreview: "이미 발각된 계약선을 끊지 않고 출항시킨다. 우회 승선은 남지만 추적선과 침수 흔적까지 바다로 데려간다."
  }
};

const p3ClimaxCopy = {
  CH11: {
    actionHint: "동결 중계 차선에 현장 전력 1칸을 보내야 케이블과 분류 장비를 가동할 수 있습니다.",
    prepPoweredHint: "중계 태그를 잠글 현장 전력 1칸을 남겨야 합니다.",
    prepPoweredPreview: "남은 전력을 태그 잠금 장치에 보내 얼어붙은 차선의 순서를 보존하고 전력 여유를 남긴다.",
    prepFallbackPreview: "태그 잠금을 손으로 이어 붙여 전력을 아낀다. 느린 차선 담당자가 수동 운용의 희생 부담을 떠안는다.",
    bossPoweredHint: "천 갈래 중계기를 정면으로 버틸 현장 전력 1칸이 필요합니다.",
    bossPoweredPreview: "마지막 전력을 중계기 코어에 넣어 차선 붕괴를 늦추고 감사 가능한 전력 여유를 남긴다.",
    bossFallbackPreview: "코어를 끄고 얼어붙은 기록 태그를 붙든다. 중계는 흔들리지만 공개 증거와 희생자를 함께 남긴다."
  },
  CH12: {
    actionHint: "편향 검출기와 대조 단말을 켜려면 현장 전력 1칸이 필요합니다.",
    prepPoweredHint: "편향 표본을 봉인할 전력 1칸을 대조실에 남겨야 합니다.",
    prepPoweredPreview: "남은 전력으로 서로 어긋난 증언 파형을 동시에 고정해 다음 판정이 숨길 수 없는 여유를 만든다.",
    prepFallbackPreview: "검출기를 끄고 사람이 표본을 번갈아 읽는다. 전력은 남지만 어느 증언을 늦게 본 책임이 희생 부담이 된다.",
    bossPoweredHint: "편향 판정기를 끝까지 돌릴 현장 전력 1칸이 필요합니다.",
    bossPoweredPreview: "판정기에 전력을 밀어 넣어 흔들리는 두 증거를 같은 시간축에 세우고 전력 여유를 증명한다.",
    bossFallbackPreview: "판정기를 포기하고 원본 테이프를 공개한다. 결론은 늦어지지만 희생 부담과 공적 증거가 함께 남는다."
  },
  CH13: {
    actionHint: "백색 보관소의 해빙 랙을 열려면 현장 전력 1칸이 필요합니다.",
    prepPoweredHint: "서리 낀 원본 인덱스를 복구할 전력 1칸을 남겨야 합니다.",
    prepPoweredPreview: "남은 전력으로 얼어붙은 인덱스를 해빙해 삭제 순서와 원본 위치를 다음 판정에 넘긴다.",
    prepFallbackPreview: "랙을 끈 채 종이 인덱스를 손으로 대조한다. 전력 대신 동상과 누락 위험이 희생 부담으로 쌓인다.",
    bossPoweredHint: "백색 로그의 삭제 파동을 버틸 현장 전력 1칸이 필요합니다.",
    bossPoweredPreview: "전력을 보관소 버스에 몰아 삭제 파동을 늦추고 복구 가능한 로그 여유를 끝까지 남긴다.",
    bossFallbackPreview: "버스를 끄고 원본 장부를 몸으로 빼낸다. 데이터 일부를 잃지만 누가 지웠는지는 공개 기록으로 남는다."
  },
  CH14: {
    actionHint: "의료 변전소의 생명 유지 회로를 전환하려면 현장 전력 1칸이 필요합니다.",
    prepPoweredHint: "격리 병상과 기록 단말을 함께 살릴 전력 1칸을 남겨야 합니다.",
    prepPoweredPreview: "남은 전력을 병상과 단말 사이에 나눠 환자 기록을 잃지 않고 다음 판정의 전력 여유를 확보한다.",
    prepFallbackPreview: "단말 전원을 끄고 의료진이 호흡기를 수동으로 돌린다. 전력은 남지만 사람의 피로가 희생 부담이 된다.",
    bossPoweredHint: "변전소 과부하를 차단할 현장 전력 1칸이 필요합니다.",
    bossPoweredPreview: "차단기에 전력을 투입해 병상 붕괴를 늦추고 의료 기록과 전력 여유를 동시에 지킨다.",
    bossFallbackPreview: "자동 차단을 포기하고 병상별 수동 호흡을 택한다. 생존 기록은 남지만 희생 부담과 공개 책임도 커진다."
  },
  CH15: {
    actionHint: "봉인 중계문의 인계 회로를 열려면 현장 전력 1칸이 필요합니다.",
    prepPoweredHint: "P4로 보낼 마지막 인계 문장을 봉인할 전력 1칸을 남겨야 합니다.",
    prepPoweredPreview: "남은 전력으로 인계 문장과 증거 해시를 함께 봉인해 다음 관문이 부정할 수 없는 여유를 만든다.",
    prepFallbackPreview: "송신 장치를 끄고 사람이 문장을 외워 넘긴다. 전력은 남지만 누락과 왜곡의 희생 부담을 떠안는다.",
    bossPoweredHint: "봉인 회랑의 마지막 송신기를 가동할 현장 전력 1칸이 필요합니다.",
    bossPoweredPreview: "마지막 전력을 송신기에 넣어 P4로 향하는 인계선을 고정하고 전력 여유를 증명한다.",
    bossFallbackPreview: "송신기를 포기하고 기록 꾸러미를 직접 운반한다. 인계는 이어지지만 희생 부담과 공개 증거가 몸에 남는다."
  }
};

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function writeJson(filePath, value) {
  fs.writeFileSync(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function uniquePush(list, value) {
  if (!list.includes(value)) list.push(value);
}

function upsertChoice(event, nextChoice) {
  const index = event.choices.findIndex((choice) => choice.choice_id === nextChoice.choice_id);
  if (index >= 0) event.choices[index] = nextChoice;
  else event.choices.push(nextChoice);
  return nextChoice;
}

function getEvent(chapter, suffix) {
  const eventId = `EV_${chapter.chapter_id}_${suffix}`;
  const event = chapter.events.find((entry) => entry.event_id === eventId);
  if (!event) throw new Error(`Missing ${eventId}`);
  return event;
}

function requireTwoChoices(event) {
  if (!Array.isArray(event.choices) || event.choices.length < 2) {
    throw new Error(`${event.event_id} requires at least two choices`);
  }
  return event.choices;
}

function upsertEffect(effects, op, target, value = 1) {
  const existing = effects.find((effect) => effect.op === op && effect.target === target);
  if (existing) {
    existing.value = value;
    return;
  }
  effects.push({ op, target, value });
}

function removeEffect(effects, predicate) {
  for (let index = effects.length - 1; index >= 0; index -= 1) {
    if (predicate(effects[index])) effects.splice(index, 1);
  }
}

function replaceMechanicCondition(choice, pattern, condition, hint) {
  choice.conditions = (choice.conditions ?? []).filter((entry) => !pattern.test(entry));
  if (condition) choice.conditions.push(condition);
  if (hint) choice.condition_hint = hint;
  else delete choice.condition_hint;
}

function appendConditionAlternative(choice, alternative) {
  choice.conditions ??= [];
  if (choice.conditions.some((condition) => condition.split("|").includes(alternative))) return;
  if (choice.conditions.length === 0) choice.conditions.push(alternative);
  else choice.conditions[0] = `${choice.conditions[0]}|${alternative}`;
}

function ensureWidget(event, widgetId) {
  event.presentation ??= {};
  event.presentation.widget_overrides ??= [];
  uniquePush(event.presentation.widget_overrides, widgetId);
}

function migrateFieldActionBudget(chapter) {
  for (const event of chapter.events) {
    removeEffect(
      event.on_enter_effects ?? [],
      (effect) => effect.op === "set_value" && effect.target === "field_actions_remaining"
    );
    for (const choice of event.choices ?? []) {
      for (const effect of choice.effects ?? []) {
        if (effect.op === "sub_stat" && effect.target === "field_actions_remaining") {
          effect.op = "consume_slot";
          effect.value = Math.max(1, Number(effect.value ?? 1));
        }
      }
    }
  }
}

function hardenPart2Chapter(chapter, config) {
  migrateFieldActionBudget(chapter);
  chapter.carryover_keys ??= [];
  for (const key of ["flood_pressure", "queue_pressure", "pursuit_meter", "stamp_auth"]) uniquePush(chapter.carryover_keys, key);
  chapter.ui_profile.special_widgets ??= [];
  uniquePush(chapter.ui_profile.special_widgets, "flood_pressure");

  const entry = getEvent(chapter, "ENTRY");
  upsertEffect(entry.on_enter_effects, "add_stat", "flood_pressure", config.rise);
  if (chapter.chapter_id === "CH06") {
    upsertChoice(entry, {
      choice_id: "ch06_entry_handoff_neutral",
      label: "이전 기록을 봉인하고 빈 신분표로 들어간다",
      conditions: ["flag:campaign.handoff.applied"],
      condition_hint: "P1 인계 기록이 있을 때 그 기록을 쓰지 않고 P2를 새 기준으로 시작할 수 있습니다.",
      preview: "어느 이월 노선에도 맞지 않거나 과거 선택을 쓰고 싶지 않을 때 기록을 봉인한다. 대신 첫 대기열 압력을 감수한다.",
      effects: [
        { op: "set_flag", target: "flag:p2.handoff_neutral", value: true },
        { op: "add_stat", target: "queue_pressure", value: 1 }
      ],
      next_event_id: "EV_CH06_ROUTE",
      intent_tags: ["중립", "기록 봉인", "독립 시작"],
      gain_label: "P2 기준 재선택",
      cost_label: "대기열 압력 +1",
      risk_label: "이월 보너스 포기"
    });
  }
  if (chapter.chapter_id === "CH10") {
    upsertChoice(entry, {
      choice_id: "ch10_entry_unprepared",
      label: "빈 적재표를 들고 마지막 관문에 선다",
      conditions: ["!flag:ch09_manifest_done", "!flag:ch09_supply_done"],
      condition_hint: "CH09의 이동 명단과 보급선 준비를 모두 놓쳤을 때 열리는 손해 진입입니다.",
      preview: "준비 기록이 없어도 마지막 관문에 들어간다. 빈칸을 현장에서 메우는 동안 대기열과 침수가 함께 오른다.",
      effects: [
        { op: "set_flag", target: "flag:ch10_access_unprepared", value: true },
        { op: "add_stat", target: "queue_pressure", value: 2 },
        { op: "add_stat", target: "flood_pressure", value: 1 }
      ],
      next_event_id: "EV_CH10_ROUTE",
      intent_tags: ["무준비", "손해 진입", "복구"],
      gain_label: "마지막 관문 진입 보장",
      cost_label: "대기열 +2·침수 +1",
      risk_label: "현장 복구 부담"
    });
  }

  for (const event of chapter.events) {
    if (/(?:_ENTRY|_ROUTE|_APPROACH|_ACTION_[AB]|_PREP|_BOSS|_RESULT(?:_|$))/u.test(event.event_id)) {
      ensureWidget(event, "flood_pressure");
    }
  }

  const route = getEvent(chapter, "ROUTE");
  const choicePrefix = chapter.chapter_id.toLowerCase();
  const official = route.choices.find((choice) => choice.choice_id === `${choicePrefix}_route_official`);
  const broker = route.choices.find((choice) => choice.choice_id === `${choicePrefix}_route_broker`);
  const witness = route.choices.find((choice) => choice.choice_id === `${choicePrefix}_route_witness`);
  if (!official || !broker || !witness) throw new Error(`${route.event_id} requires three route choices`);
  replaceMechanicCondition(
    official,
    /(?:stamp_auth|queue_pressure|pursuit_meter|flood_pressure)/u,
    `stamp_auth>=${config.auth}|queue_pressure<=${config.queue}`,
    `도장 인증 ${config.auth} 이상 또는 대기열 압력 ${config.queue} 이하에서 공식 검문선을 열 수 있습니다.`
  );
  replaceMechanicCondition(
    broker,
    /(?:stamp_auth|queue_pressure|pursuit_meter|flood_pressure)/u,
    `pursuit_meter<=${config.pursuit}|stamp_auth>=${config.auth}`,
    `추적 지수 ${config.pursuit} 이하 또는 도장 인증 ${config.auth} 이상에서 우회선을 숨길 수 있습니다.`
  );
  replaceMechanicCondition(witness, /(?:stamp_auth|queue_pressure|pursuit_meter|flood_pressure)/u, null, null);
  upsertEffect(broker.effects, "add_stat", "flood_pressure", 1);
  const emergencyCopy = p2RouteEmergencyCopy[chapter.chapter_id];

  const officialEmergency = upsertChoice(route, {
    choice_id: `${choicePrefix}_route_official_emergency`,
    label: "공식선을 대가를 치르고 강행한다",
    conditions: [`stamp_auth<${config.auth}`, `queue_pressure>${config.queue}`],
    condition_hint: emergencyCopy.officialHint,
    preview: emergencyCopy.officialPreview,
    effects: [
      { op: "set_route", target: "route.current", value: "official_lane" },
      { op: "set_flag", target: `flag:${choicePrefix}_route_locked`, value: true },
      { op: "add_stat", target: "official_lane", value: 1 },
      { op: "add_stat", target: "queue_pressure", value: 2 },
      { op: "add_stat", target: "flood_pressure", value: 1 }
    ],
    next_event_id: `EV_${chapter.chapter_id}_ROUTE_OFFICIAL`,
    intent_tags: ["공식", "강행", "추가 대가"],
    gain_label: "공식선 선택권 유지",
    cost_label: "대기열 +2·침수 +1",
    risk_label: "인증 없는 통제"
  });
  const brokerEmergency = upsertChoice(route, {
    choice_id: `${choicePrefix}_route_broker_emergency`,
    label: "우회선을 흔적을 남기고 강행한다",
    conditions: [`pursuit_meter>${config.pursuit}`, `stamp_auth<${config.auth}`],
    condition_hint: emergencyCopy.brokerHint,
    preview: emergencyCopy.brokerPreview,
    effects: [
      { op: "set_route", target: "route.current", value: "broker_lane" },
      { op: "set_flag", target: `flag:${choicePrefix}_route_locked`, value: true },
      { op: "add_stat", target: "broker_lane", value: 1 },
      { op: "add_stat", target: "pursuit_meter", value: 2 },
      { op: "add_stat", target: "flood_pressure", value: 1 }
    ],
    next_event_id: `EV_${chapter.chapter_id}_ROUTE_BROKER`,
    intent_tags: ["우회", "강행", "추가 대가"],
    gain_label: "우회선 선택권 유지",
    cost_label: "추적 +2·침수 +1",
    risk_label: "노출된 비공식선"
  });
  const generatedRouteIds = new Set([official.choice_id, officialEmergency.choice_id, broker.choice_id, brokerEmergency.choice_id, witness.choice_id]);
  const remainingRouteChoices = route.choices.filter((choice) => !generatedRouteIds.has(choice.choice_id));
  route.choices = [official, officialEmergency, broker, brokerEmergency, witness, ...remainingRouteChoices];

  const [approachPressure] = requireTwoChoices(getEvent(chapter, "APPROACH"));
  upsertEffect(approachPressure.effects, "add_stat", "flood_pressure", 1);

  for (const suffix of ["ACTION_A", "ACTION_B"]) {
    const event = getEvent(chapter, suffix);
    const [controlled, fallback] = requireTwoChoices(event);
    if (suffix === "ACTION_A") {
      replaceMechanicCondition(
        controlled,
        /(?:stamp_auth|queue_pressure|pursuit_meter|flood_pressure)/u,
        `stamp_auth>=${config.auth}`,
        `도장 인증 ${config.auth} 이상이 있어야 검문 절차를 훼손하지 않고 처리할 수 있습니다.`
      );
      replaceMechanicCondition(fallback, /(?:stamp_auth|queue_pressure|pursuit_meter|flood_pressure)/u, null, null);
      upsertEffect(fallback.effects, "add_stat", "queue_pressure", 1);
    } else {
      replaceMechanicCondition(
        controlled,
        /(?:stamp_auth|queue_pressure|pursuit_meter|flood_pressure)/u,
        `flood_pressure<=${config.flood}`,
        `침수 압력 ${config.flood} 이하에서만 배수 장치를 안전하게 조작할 수 있습니다.`
      );
      replaceMechanicCondition(fallback, /(?:stamp_auth|queue_pressure|pursuit_meter|flood_pressure)/u, null, null);
      upsertEffect(controlled.effects, "sub_stat", "flood_pressure", 1);
      upsertEffect(fallback.effects, "add_stat", "flood_pressure", 1);
    }
  }

  const prep = getEvent(chapter, "PREP");
  const [prepared, emergencyPrep] = requireTwoChoices(prep);
  replaceMechanicCondition(
    prepared,
    /(?:stamp_auth|queue_pressure|pursuit_meter|flood_pressure)/u,
    `stamp_auth>=${config.auth}|queue_pressure<=${config.queue}`,
    `도장 인증 ${config.auth} 이상 또는 대기열 압력 ${config.queue} 이하가 필요합니다.`
  );
  replaceMechanicCondition(emergencyPrep, /(?:stamp_auth|queue_pressure|pursuit_meter|flood_pressure)/u, null, null);
  upsertEffect(emergencyPrep.effects, "add_stat", "flood_pressure", 1);
  [prepared.preview, emergencyPrep.preview] = p2PrepCopy[chapter.chapter_id];

  const boss = getEvent(chapter, "BOSS");
  const [forward, record] = requireTwoChoices(boss);
  replaceMechanicCondition(
    forward,
    /(?:stamp_auth|queue_pressure|pursuit_meter|flood_pressure)/u,
    `queue_pressure<=${config.queue}|stamp_auth>=${config.auth}`,
    `대기열 압력 ${config.queue} 이하 또는 도장 인증 ${config.auth} 이상에서 정면 방어가 가능합니다.`
  );
  replaceMechanicCondition(record, /(?:stamp_auth|queue_pressure|pursuit_meter|flood_pressure)/u, null, null);
  upsertEffect(forward.effects, "add_stat", "queue_pressure", 1);
  upsertEffect(record.effects, "add_stat", "pursuit_meter", 1);
  [forward.preview, record.preview] = p2BossCopy[chapter.chapter_id];

  for (const event of chapter.events.filter((entry) => /_RESULT_OFFICIAL$/u.test(entry.event_id))) {
    for (const choice of event.choices) upsertEffect(choice.effects, "add_stat", "queue_pressure", 1);
  }
  for (const event of chapter.events.filter((entry) => /_RESULT_BROKER$/u.test(entry.event_id))) {
    for (const choice of event.choices) upsertEffect(choice.effects, "add_stat", "pursuit_meter", 1);
  }
  for (const event of chapter.events.filter((entry) => /_RESULT_WITNESS$/u.test(entry.event_id))) {
    for (const choice of event.choices) upsertEffect(choice.effects, "add_stat", "stamp_auth", 1);
  }
}

function hardenPart3Chapter(chapter, powerBudget) {
  migrateFieldActionBudget(chapter);
  chapter.carryover_keys ??= [];
  for (const key of ["p3.route_access", "p3.public_evidence", "p3.medical_reserve", "p3.power_margin", "p3.sacrifice_load"]) {
    uniquePush(chapter.carryover_keys, key);
  }
  chapter.ui_profile.special_widgets ??= [];
  for (const widget of ["power_router", "power_margin", "sacrifice_state"]) uniquePush(chapter.ui_profile.special_widgets, widget);

  for (const event of chapter.events) {
    for (const effect of [...(event.on_enter_effects ?? []), ...(event.on_complete_effects ?? [])]) {
      if (effect.target === "sacrifice_load") effect.target = "p3.sacrifice_load";
      if (effect.op === "add_stat" && effect.target === "power_router") effect.target = "p3.power_margin";
    }
    for (const choice of event.choices ?? []) {
      for (const effect of choice.effects ?? []) {
        if (effect.target === "sacrifice_load") effect.target = "p3.sacrifice_load";
        if (effect.op === "add_stat" && effect.target === "power_router") effect.target = "p3.power_margin";
      }
    }
    if (/(?:_ENTRY|_ROUTE|_APPROACH|_ACTION_[AB]|_PREP|_BOSS|_RESULT(?:_|$))/u.test(event.event_id)) {
      ensureWidget(event, "power_router");
      ensureWidget(event, "power_margin");
      ensureWidget(event, "sacrifice_state");
    }
  }

  const entry = getEvent(chapter, "ENTRY");
  const climaxCopy = p3ClimaxCopy[chapter.chapter_id];
  upsertEffect(entry.on_enter_effects, "set_value", "power_router", powerBudget);
  if (chapter.chapter_id === "CH11") {
    const officialHandoff = entry.choices.find((choice) => choice.choice_id === "ch11_entry_from_official");
    const brokerHandoff = entry.choices.find((choice) => choice.choice_id === "ch11_entry_from_broker");
    const witnessHandoff = entry.choices.find((choice) => choice.choice_id === "ch11_entry_from_witness");
    const standalone = entry.choices.find((choice) => choice.choice_id === "ch11_entry_standalone");
    if (!officialHandoff || !brokerHandoff || !witnessHandoff || !standalone) throw new Error("CH11 handoff choices are incomplete");
    for (const choice of [officialHandoff, brokerHandoff, witnessHandoff]) {
      choice.conditions = (choice.conditions ?? []).filter((condition) => condition !== "flag:campaign.handoff.applied");
    }
    appendConditionAlternative(officialHandoff, "stamp_auth>=4");
    appendConditionAlternative(officialHandoff, "queue_pressure<=8");
    appendConditionAlternative(brokerHandoff, "pursuit_meter>=3");
    appendConditionAlternative(witnessHandoff, "flood_pressure>=4");
    appendConditionAlternative(witnessHandoff, "queue_pressure>=9");
    for (const choice of [officialHandoff, brokerHandoff, witnessHandoff]) choice.conditions.unshift("flag:campaign.handoff.applied");
    standalone.conditions = ["!flag:campaign.handoff.applied"];
  }

  for (const suffix of ["ACTION_A", "ACTION_B"]) {
    const event = getEvent(chapter, suffix);
    const [powered, manual] = requireTwoChoices(event);
    replaceMechanicCondition(
      powered,
      /(?:power_router|p3\.power_margin|p3\.sacrifice_load)/u,
      "power_router>=1",
      climaxCopy.actionHint
    );
    replaceMechanicCondition(manual, /(?:power_router|p3\.power_margin|p3\.sacrifice_load)/u, null, null);
    upsertEffect(powered.effects, "sub_stat", "power_router", 1);
    upsertEffect(powered.effects, "add_stat", "p3.power_margin", 1);
    upsertEffect(manual.effects, "add_stat", "p3.sacrifice_load", 1);
  }

  const prep = getEvent(chapter, "PREP");
  const [poweredPrep, sacrificePrep] = requireTwoChoices(prep);
  replaceMechanicCondition(
    poweredPrep,
    /(?:power_router|p3\.power_margin|p3\.sacrifice_load)/u,
    "power_router>=1",
    climaxCopy.prepPoweredHint
  );
  replaceMechanicCondition(sacrificePrep, /(?:power_router|p3\.power_margin|p3\.sacrifice_load)/u, null, null);
  upsertEffect(poweredPrep.effects, "sub_stat", "power_router", 1);
  upsertEffect(poweredPrep.effects, "add_stat", "p3.power_margin", 1);
  upsertEffect(sacrificePrep.effects, "add_stat", "p3.sacrifice_load", 1);
  poweredPrep.preview = climaxCopy.prepPoweredPreview;
  sacrificePrep.preview = climaxCopy.prepFallbackPreview;

  const boss = getEvent(chapter, "BOSS");
  const [poweredBoss, recordBoss] = requireTwoChoices(boss);
  replaceMechanicCondition(
    poweredBoss,
    /(?:power_router|p3\.power_margin|p3\.sacrifice_load)/u,
    "power_router>=1",
    climaxCopy.bossPoweredHint
  );
  replaceMechanicCondition(recordBoss, /(?:power_router|p3\.power_margin|p3\.sacrifice_load)/u, null, null);
  upsertEffect(poweredBoss.effects, "sub_stat", "power_router", 1);
  upsertEffect(poweredBoss.effects, "add_stat", "p3.power_margin", 1);
  upsertEffect(recordBoss.effects, "add_stat", "p3.sacrifice_load", 1);
  upsertEffect(recordBoss.effects, "add_stat", "p3.public_evidence", 1);
  poweredBoss.preview = climaxCopy.bossPoweredPreview;
  recordBoss.preview = climaxCopy.bossFallbackPreview;
}

function ensureFloodStat() {
  const registry = readJson(statsPath);
  const existing = registry.stats.find((entry) => entry.key === "flood_pressure");
  if (existing) {
    existing.type = "number";
    existing.default = 0;
  } else {
    const queueIndex = registry.stats.findIndex((entry) => entry.key === "queue_pressure");
    const insertAt = queueIndex >= 0 ? queueIndex : registry.stats.length;
    registry.stats.splice(insertAt, 0, { key: "flood_pressure", type: "number", default: 0 });
  }
  writeJson(statsPath, registry);
}

ensureFloodStat();

for (const [chapterId, config] of Object.entries(p2Config)) {
  const chapterPath = path.join(chapterRoot, `${chapterId.toLowerCase()}.json`);
  const chapter = readJson(chapterPath);
  if (chapter.chapter_id !== chapterId) throw new Error(`${chapterPath} contains ${chapter.chapter_id}`);
  hardenPart2Chapter(chapter, config);
  writeJson(chapterPath, chapter);
}

for (const [chapterId, powerBudget] of Object.entries(p3PowerBudget)) {
  const chapterPath = path.join(chapterRoot, `${chapterId.toLowerCase()}.json`);
  const chapter = readJson(chapterPath);
  if (chapter.chapter_id !== chapterId) throw new Error(`${chapterPath} contains ${chapter.chapter_id}`);
  hardenPart3Chapter(chapter, powerBudget);
  writeJson(chapterPath, chapter);
}

console.log("[part2-3-gameplay] hardened P2 flood/queue/pursuit gates and P3 power/sacrifice rules");
