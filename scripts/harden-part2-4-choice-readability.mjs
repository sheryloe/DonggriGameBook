import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const chapterRoot = path.join(root, "private", "content", "data", "chapters");
const reportPath = path.join(root, "docs", "ops", "PART2_4_CHOICE_READABILITY_HARDENING.json");

const partRanges = {
  P2: [6, 10],
  P3: [11, 15],
  P4: [16, 20]
};

const statLabels = {
  official_lane: ["공식선", "gain"],
  broker_lane: ["우회선", "gain"],
  witness_chain: ["증언선", "gain"],
  capacity_ethics: ["수용 윤리", "gain"],
  harbor_force: ["항만 영향력", "gain"],
  checkpoint_auth: ["검문 권한", "gain"],
  stamp_auth: ["도장 인증", "gain"],
  evidence_balance: ["증거 균형", "gain"],
  audit_lane: ["감사선", "gain"],
  evidence_lane: ["증거선", "gain"],
  reserve_lane: ["예비선", "gain"],
  signal_decoder: ["신호 해독", "gain"],
  "p3.route_access": ["차선 접근", "gain"],
  "p3.public_evidence": ["공개 증거", "gain"],
  "p3.power_margin": ["전력 여유", "gain"],
  "p3.medical_reserve": ["의료 예비", "gain"],
  order_score: ["질서 판정", "gain"],
  witness_score: ["기록 판정", "gain"],
  solidarity_score: ["연대 판정", "gain"],
  public_support: ["공개 지지", "gain"],
  broadcast_ready: ["방송 준비", "gain"],
  flood_pressure: ["침수 압력", "cost"],
  queue_pressure: ["대기열 압력", "cost"],
  pursuit_meter: ["추적 지수", "cost"],
  smoke_density: ["연기 밀도", "cost"],
  "p3.sacrifice_load": ["희생 부담", "cost"],
  capacity_pressure: ["수용 압력", "cost"],
  power_router: ["현장 전력", "gain"],
  field_actions_remaining: ["현장 행동", "gain"]
};

const choiceOverrides = {
  ch06_approach_a: ["앞줄 병목 해소", "대기열·침수 +1", "뒤줄 낙오"],
  ch06_approach_b: ["도장 인증 +1", "처리 속도 저하", "수위 상승 시간"],
  ch06_anchor_hold: ["공식선 +1", "기준 밖 인원 배제", "통제 편향"],
  ch06_anchor_people: ["증언선 +1", "처리 기준 완화", "군중 압력"],
  ch06_prep_1: ["검문 권한 +1", "도장 또는 낮은 대기열 필요", "공식선 고착"],
  ch06_prep_2: ["도장 인증 +1", "침수 압력 +1", "뒤줄 재배치"],
  ch06_stamp_2: ["보급품·수용 윤리 +1", "현장 행동 -1·대기열 압력 +1", "줄 전체의 반발"],
  ch06_boss_forward: ["공식선 +1", "대기열 압력 +1", "정면 붕괴"],
  ch06_boss_record: ["증언선 +1", "추적 지수 +1", "기록자 노출"],
  ch06_entry_standalone: ["도장 인증·수용 윤리 +1", "이월 보너스 없음", "초기 노선 직접 선택"],
  ch06_entry_handoff_neutral: ["도장 인증 +1", "대기열 압력 +1", "이월 기록 봉인"],
  ch11_route_audit: ["감사선 +2·전력 여유·신호 해독 +1", "현장 전력 -1·대기열 압력 +1", "기준 밖 인원 배제"],
  ch11_route_evidence: ["증거선 +2·공개 증거·신호 해독 +1", "희생 부담 +1", "증언자 노출"],
  ch11_route_reserve: ["예비선 +2·의료 예비·신호 해독 +1", "대기열 압력 +1", "본선 지연"],
  ch11_approach_a: ["앞차선 병목 해소", "대기열 압력 +1", "후방 차선 단절"],
  ch11_approach_b: ["신호 해독 +1", "진입 속도 저하", "전력 소진 시간"],
  ch11_anchor_hold: ["감사선 +1", "분류 기준 고정", "오분류 반복"],
  ch11_anchor_people: ["예비선 +1", "감사 속도 저하", "수동 운용 부담"],
  ch11_prep_1: ["신호 해독·전력 여유 +1", "현장 전력 -1", "후속 정전"],
  ch11_prep_2: ["예비선 확장", "대기열·희생 부담 +1", "수동 담당자 소진"],
  ch11_boss_forward: ["감사선·전력 여유 +1", "현장 전력 -1", "코어 정전"],
  ch11_boss_record: ["공개 증거 +1", "희생 부담 +1", "중계 붕괴"],
  ch10_close_official_convoy: ["공식선·수용 윤리 +1", "대기열 압력 +1", "공개 기준의 배제"],
  ch10_close_official_seizure: ["공식선·항만 영향력 +1", "대기열 압력 +1", "통제 수송 고착"],
  ch10_close_official_sunken: ["공식선·수용 윤리 +1", "대기열 압력 +1", "침하 명단 봉인"],
  ch10_close_broker_red: ["우회선·항만 영향력 +1", "추적 지수 +1", "브로커 계약 고착"],
  ch10_close_broker_sunken: ["우회선·항만 영향력 +1", "추적 지수 +1", "잔류 명단 봉인"],
  ch10_close_witness_ferry: ["증언선·도장 인증 +1", "증언자 노출", "연락선 추적"],
  ch10_close_witness_sunken: ["증언선·도장 인증 +1", "구조 지연", "잔류 기록 봉인"],
  ch14_lines_1: ["전력 여유 +1·분산 공급", "현장 행동·전력 -1", "모든 구역 약화"],
  ch14_lines_2: ["전력 여유 +1·핵심 유지", "현장 행동 -1", "외곽 구역 단절"],
  ch15_close_evidence_public: ["증거선·공개 증거 +1", "희생 부담 +1", "증언자 공개"],
  ch15_close_evidence_sacrifice: ["증거선·공개 증거 +1", "희생 부담 +1", "희생 회랑 고착"],
  ch15_close_reserve_cold: ["예비선·의료 예비 +1", "구조 범위 축소", "냉정한 선별"],
  ch15_close_reserve_sealed: ["예비선·전력 여유 +1", "중계선 봉인", "외부 증언 단절"]
};

choiceOverrides.ch11_route_audit = [
  "감사선 +2·전력 여유·신호 해독 +1",
  "현장 전력 -1",
  "전력 소진 시 이후 해독 제한"
];
choiceOverrides.ch11_route_reserve = [
  "예비선 +2·의료 예비·신호 해독 +1",
  "희생 부담 +1",
  "본선 인력의 희생 기록"
];

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function summarize(values) {
  return unique(values).slice(0, 2).join("·");
}

function describeNumericEffect(effect) {
  const [label, polarity] = statLabels[effect.target] ?? [effect.target, "gain"];
  const value = Number(effect.value ?? 0);
  if (!Number.isFinite(value) || value === 0) return null;

  let direction = effect.op === "sub_stat" ? -1 : 1;
  if (value < 0) direction *= -1;
  const magnitude = Math.abs(value);
  const phrase = `${label} ${direction > 0 ? "+" : "-"}${magnitude}`;
  const bucket = polarity === "cost" ? (direction > 0 ? "cost" : "gain") : direction > 0 ? "gain" : "cost";
  return { bucket, phrase };
}

function deriveLabels(event, choice) {
  const gains = [];
  const costs = [];
  const risks = [];
  const choiceTag = String(choice.label).trim().replace(/\s+/gu, " ").slice(0, 14);
  let routeLocked = false;
  let endingLocked = false;

  for (const effect of choice.effects ?? []) {
    if (effect.op === "add_stat" || effect.op === "sub_stat") {
      const described = describeNumericEffect(effect);
      if (described?.bucket === "gain") gains.push(described.phrase);
      if (described?.bucket === "cost") costs.push(described.phrase);
      continue;
    }
    if (effect.op === "consume_slot" || (effect.op === "sub_stat" && effect.target === "field_actions_remaining")) {
      costs.push(`현장 행동 -${Math.abs(Number(effect.value ?? 1))}`);
      continue;
    }
    if (effect.op === "grant_loot_table" || effect.op === "grant_item") {
      gains.push("보급품 획득");
      continue;
    }
    if (effect.op === "set_route") {
      routeLocked = true;
      continue;
    }
    if (effect.op === "set_flag" && String(effect.target).includes("ending")) endingLocked = true;
    if (effect.op === "set_flag" && String(effect.target).includes("execution_lock")) routeLocked = true;
  }

  if (costs.length > 0) risks.push(`${costs[0]}: ${choiceTag}`);
  else if (routeLocked) risks.push(`다른 노선 포기: ${choiceTag}`);
  else if (endingLocked || String(choice.next_event_id ?? "").startsWith("END_")) risks.push(`결과 고정: ${choiceTag}`);
  else if ((choice.effects ?? []).length > 0) risks.push(`후속 변화: ${choiceTag}`);
  else risks.push(`기록 반영: ${choiceTag}`);

  const fallbackGain = `실행: ${String(choice.label).trim().slice(0, 22)}`;
  const fallbackCost = (choice.conditions ?? []).length > 0 ? "조건 충족 필요" : "즉시 자원 비용 없음";
  const siblings = event.choices ?? [];
  if (siblings.length > 1 && new Set(siblings.map((item) => item.next_event_id)).size === 1 && risks[0].startsWith("후속 변화:")) {
    risks[0] = `후속 판정: ${choiceTag}`;
  }

  return [summarize(gains) || fallbackGain, summarize(costs) || fallbackCost, summarize(risks)];
}

function ensureEffect(choice, expected) {
  const match = (choice.effects ?? []).find((effect) => effect.op === expected.op && effect.target === expected.target);
  if (match) {
    match.value = expected.value;
    return false;
  }
  choice.effects ??= [];
  choice.effects.push(expected);
  return true;
}

function rewriteOpeningHooks(chaptersById) {
  const ch06 = chaptersById.get("CH06");
  const ch06Entry = ch06.events.find((event) => event.event_id === "EV_CH06_ENTRY");
  ch06Entry.text.summary = "남부 관문 아래 물이 한 계단씩 차오르고, 검문대는 아이를 안은 줄을 미등록으로 닫으려 한다. P1의 기록을 누구의 통과 근거로 쓸지 지금 정해야 한다.";
  ch06Entry.text.body = [
    "붉은 경보등이 젖은 손목띠 17번을 비출 때마다 뒤쪽 수문이 한 칸씩 내려왔다.",
    "도재윤: 다음 경보가 울리면 뒤줄 수문을 닫아. 공식 근거는 하나만 받는다. 무엇을 꺼내든, 그 기록 밖의 사람도 네 책임이야.",
    "도재윤이 물먹은 인계 장부를 펼쳤다. 진실은 공식선, 연민은 증언선, 지하 약속은 우회선이 되지만 어느 노선도 모두를 통과시키지는 못한다."
  ];
  ch06Entry.text.carry_line = "누구를 먼저 통과시킬지 정하는 순간, 뒤줄의 이름도 함께 기록된다.";
  if ((ch06Entry.text.scene_blocks ?? []).length >= 3) {
    ch06Entry.text.scene_blocks[0].lines = [ch06Entry.text.body[0]];
    ch06Entry.text.scene_blocks[1].lines = [
      "다음 경보가 울리면 뒤줄 수문을 닫아.",
      "공식 근거는 하나만 받는다. 무엇을 꺼내든, 그 기록 밖의 사람도 네 책임이야."
    ];
    ch06Entry.text.scene_blocks[1].emphasis = "첫 검문: 통과자와 탈락자가 동시에 정해진다";
    ch06Entry.text.scene_blocks[2].lines = [ch06Entry.text.body[2]];
  }
  const standalone = ch06Entry.choices.find((choice) => choice.choice_id === "ch06_entry_standalone");
  standalone.preview = "이전 저장 없이 시작했음을 공개하고 도장 인증과 수용 윤리를 한 칸씩 확보해 P2의 기준을 새로 세운다.";
  ensureEffect(standalone, { op: "add_stat", target: "stamp_auth", value: 1 });
  ensureEffect(standalone, { op: "add_stat", target: "capacity_ethics", value: 1 });
  const neutral = ch06Entry.choices.find((choice) => choice.choice_id === "ch06_entry_handoff_neutral");
  neutral.preview = "이월 기록을 봉인하고 기본 도장 한 칸으로 다시 시작한다. 대신 첫 대기열 압력은 직접 감수한다.";
  ensureEffect(neutral, { op: "add_stat", target: "stamp_auth", value: 1 });
  const stampEvent = ch06.events.find((event) => event.event_id === "EV_CH06_ACTION_A");
  const childFirst = stampEvent.choices.find((choice) => choice.choice_id === "ch06_stamp_2");
  childFirst.preview = "아이를 안은 줄에 우선권을 주어 수용 윤리를 세우지만, 줄 전체의 반발로 대기열 압력이 한 칸 오른다.";
  ensureEffect(childFirst, { op: "add_stat", target: "capacity_ethics", value: 1 });

  const ch11 = chaptersById.get("CH11");
  const route = ch11.events.find((event) => event.event_id === "EV_CH11_ROUTE");
  route.text.summary = "오류 로그를 열기 위해 전력을 태울지, 증거를 공개해 희생을 감수할지, 예비선을 넓혀 본선을 늦출지 결정한다.";
  route.text.carry_line = "첫 선택부터 현장 전력, 공개 증거, 희생 부담이 서로 다른 방향으로 움직인다.";
  route.presentation.widget_overrides = unique([
    ...(route.presentation.widget_overrides ?? []),
    "evidence_balance",
    "power_margin",
    "sacrifice_load"
  ]);

  const audit = route.choices.find((choice) => choice.choice_id === "ch11_route_audit");
  audit.preview = "현장 전력 1칸을 태워 오류 로그를 열고 감사 가능한 차선과 전력 사용 기록을 남긴다.";
  ensureEffect(audit, { op: "sub_stat", target: "power_router", value: 1 });
  ensureEffect(audit, { op: "add_stat", target: "p3.power_margin", value: 1 });

  const evidence = route.choices.find((choice) => choice.choice_id === "ch11_route_evidence");
  evidence.preview = "증거 함을 공개 차선으로 올려 오류를 드러내지만, 노출된 증언자의 희생 부담도 함께 기록한다.";
  ensureEffect(evidence, { op: "add_stat", target: "p3.public_evidence", value: 1 });
  ensureEffect(evidence, { op: "add_stat", target: "p3.sacrifice_load", value: 1 });

  const reserve = route.choices.find((choice) => choice.choice_id === "ch11_route_reserve");
  reserve.preview = "전력을 보존하고 예비선을 넓혀 의료 퇴로를 남기지만, 본선 대기열이 한 칸 더 밀린다.";
  ensureEffect(reserve, { op: "add_stat", target: "p3.medical_reserve", value: 1 });
  reserve.preview = "전력은 보존하고 예비선을 열어 의료 퇴로를 남긴다. 대신 본선 인력이 떠안은 부담을 희생 기록으로 고정한다.";

  const ch20 = chaptersById.get("CH20");
  const orderResult = ch20.events.find((event) => event.event_id === "EV_CH20_RESULT_ORDER");
  const solidarityResult = ch20.events.find((event) => event.event_id === "EV_CH20_RESULT_SOLIDARITY");
  ensureEffect(orderResult.choices[0], { op: "add_stat", target: "order_score", value: 1 });
  ensureEffect(solidarityResult.choices[0], { op: "add_stat", target: "solidarity_score", value: 1 });
}

function consolidateP3RouteConsequences(chaptersById) {
  for (const chapterId of ["CH11", "CH12", "CH13", "CH14", "CH15"]) {
    const chapter = chaptersById.get(chapterId);
    const route = chapter.events.find((event) => event.event_id === `EV_${chapterId}_ROUTE`);
    for (const choice of route.choices ?? []) {
      const selectedRoute = (choice.effects ?? []).find((effect) => effect.op === "set_route")?.value;
      if (typeof selectedRoute !== "string") continue;

      let keptRouteGain = false;
      choice.effects = (choice.effects ?? []).filter((effect) => {
        if (effect.op !== "add_stat" || effect.target !== selectedRoute) return true;
        if (!keptRouteGain) {
          keptRouteGain = true;
          return true;
        }
        return false;
      });

      const continuationEvent = chapter.events.find((event) => event.event_id === choice.next_event_id);
      if (!continuationEvent || (continuationEvent.choices ?? []).length !== 1) continue;
      const continuation = continuationEvent.choices[0];
      const remainingEffects = [];
      for (const effect of continuation.effects ?? []) {
        const numeric = (effect.op === "add_stat" || effect.op === "sub_stat") && Number.isFinite(Number(effect.value));
        if (!numeric) {
          remainingEffects.push(effect);
          continue;
        }
        if (effect.op === "add_stat" && effect.target === selectedRoute) continue;

        const existing = choice.effects.find(
          (candidate) => candidate.op === effect.op && candidate.target === effect.target && Number.isFinite(Number(candidate.value))
        );
        if (existing) {
          existing.value = Number(existing.value) + Number(effect.value);
        } else {
          choice.effects.push({ ...effect, value: Number(effect.value) });
        }
      }
      continuation.effects = remainingEffects;

      if (!choiceOverrides[choice.choice_id]) {
        const labels = deriveLabels(route, choice);
        [choice.gain_label, choice.cost_label, choice.risk_label] = labels;
      }
    }
  }
}

function mergeP4DuplicateNumericEffects(chaptersById) {
  for (const chapterId of ["CH16", "CH17", "CH18", "CH19", "CH20"]) {
    const chapter = chaptersById.get(chapterId);
    for (const event of chapter.events ?? []) {
      for (const choice of event.choices ?? []) {
        const merged = [];
        const numericByKey = new Map();
        for (const effect of choice.effects ?? []) {
          if ((effect.op === "add_stat" || effect.op === "sub_stat") && Number.isFinite(Number(effect.value))) {
            const key = `${effect.op}|${effect.target}`;
            const existing = numericByKey.get(key);
            if (existing) {
              existing.value = Number(existing.value) + Number(effect.value);
              continue;
            }
            const clone = { ...effect, value: Number(effect.value) };
            numericByKey.set(key, clone);
            merged.push(clone);
            continue;
          }
          merged.push(effect);
        }
        choice.effects = merged;
      }
    }
  }
}

const chaptersById = new Map();
for (const [partId, [from, to]] of Object.entries(partRanges)) {
  for (let number = from; number <= to; number += 1) {
    const chapterId = `CH${String(number).padStart(2, "0")}`;
    const file = path.join(chapterRoot, `${chapterId.toLowerCase()}.json`);
    chaptersById.set(chapterId, { partId, file, data: JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/u, "")) });
  }
}

const chapterDataById = new Map([...chaptersById].map(([id, entry]) => [id, entry.data]));
rewriteOpeningHooks(chapterDataById);
consolidateP3RouteConsequences(chapterDataById);
mergeP4DuplicateNumericEffects(chapterDataById);

function isGeneratedRiskLabel(value) {
  return /^(?:상태 차이로 후속 판정|후속 상태 변화|현재 기록 반영|다른 노선 포기|결과 기록 고정|.+ [+-]\d+ 누적)$/u.test(
    String(value ?? "").trim()
  );
}

function isGeneratedGainLabel(value) {
  return /^노선:/u.test(String(value ?? "").trim());
}

const summary = {};
const changedFiles = [];
for (const [chapterId, entry] of chaptersById) {
  const before = fs.readFileSync(entry.file, "utf8").replace(/^\uFEFF/u, "");
  let decisionChoices = 0;
  let labelsAdded = 0;
  for (const event of entry.data.events ?? []) {
    if ((event.choices ?? []).length < 2) continue;
    for (const choice of event.choices) {
      decisionChoices += 1;
      const generated = deriveLabels(event, choice);
      const override = choiceOverrides[choice.choice_id];
      const nextLabels = override ?? generated;
      for (const [index, key] of ["gain_label", "cost_label", "risk_label"].entries()) {
        const refreshGeneratedRisk = key === "risk_label" && isGeneratedRiskLabel(choice[key]);
        const refreshGeneratedGain = key === "gain_label" && isGeneratedGainLabel(choice[key]);
        if (override || refreshGeneratedRisk || refreshGeneratedGain || !String(choice[key] ?? "").trim()) {
          if (choice[key] !== nextLabels[index]) labelsAdded += 1;
          choice[key] = nextLabels[index];
        }
      }
    }
  }

  const after = `${JSON.stringify(entry.data, null, 2)}\n`;
  if (after !== before) {
    fs.writeFileSync(entry.file, after, "utf8");
    changedFiles.push(path.relative(root, entry.file).replaceAll(path.sep, "/"));
  }
  summary[chapterId] = { part_id: entry.partId, decision_choices: decisionChoices, label_fields_written: labelsAdded };
}

const report = {
  schema: "donggrol.part2_4.choice_readability_hardening.v1",
  generated_at: new Date().toISOString(),
  changed_files: changedFiles,
  chapters: summary,
  protected_contract: [
    "chapter IDs",
    "event IDs",
    "choice IDs",
    "existing authored consequence labels outside explicit CH06/CH11 overrides",
    "all next-event destinations",
    "all existing effects except explicit CH06 fairness additions, P3 route-boundary consolidation, and P4 duplicate merges"
  ],
  human_agency_proven: false,
  release_go_allowed: false
};

fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
console.log(
  `[choice-readability] changed=${changedFiles.length} decisionChoices=${Object.values(summary).reduce((sum, item) => sum + item.decision_choices, 0)} humanAgency=false`
);
