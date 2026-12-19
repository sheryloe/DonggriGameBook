import { createHash } from "node:crypto";

export const CH05_CONTINGENCY_CHOICE = Object.freeze({
  choice_id: "ch05_contingency_entry",
  label: "꺼진 판독기 옆 정비 덕트로 몸을 밀어 넣는다",
  conditions: [],
  preview: "배지 판독을 포기하고 정비 덕트로 몸을 밀어 넣는다. 부상 +12, 소리 +8, 오염 +8, 경로 부담 +3이 남는다.",
  effects: [
    { op: "set_flag", target: "flag:ch05_started", value: true },
    { op: "set_flag", target: "flag:ch05_contingency_entry", value: true },
    { op: "add_stat", target: "injury", value: 12 },
    { op: "add_stat", target: "noise", value: 8 },
    { op: "add_stat", target: "contamination", value: 8 },
    { op: "add_stat", target: "route.strain", value: 3 },
  ],
  next_event_id: "EV_CH05_RAMP_SWARM",
  intent_tags: ["우회", "감수", "돌파"],
  gain_label: "미러센터 비상 진입",
  cost_label: "부상 12 · 소리 8 · 오염 8 · 경로 부담 3",
  risk_label: "신체 손상과 위치 노출",
  condition_label: "최후 수단",
  condition_hint: "자격증명이 없어도 선택할 수 있지만 큰 대가가 남는다.",
  current_label: "현재 생존 수치 확인",
});

export const stableSha256 = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

export function desiredCh05WithContingency(source) {
  const chapter = structuredClone(source);
  const event = chapter.events.find((row) => row.event_id === "EV_CH05_ENTRY");
  if (!event) throw new Error("missing_event:EV_CH05_ENTRY");
  const existingContingencies = (event.choices ?? []).filter((choice) => choice.choice_id === CH05_CONTINGENCY_CHOICE.choice_id);
  if (existingContingencies.length > 1) throw new Error("duplicate_choice:ch05_contingency_entry");
  if (event.choices?.[0]?.choice_id !== "ch05_start") throw new Error("entry_choice_authority_drift");
  if (existingContingencies.length === 1 && stableSha256(existingContingencies[0]) !== stableSha256(CH05_CONTINGENCY_CHOICE)) throw new Error("contingency_choice_drift");
  if ((event.choices ?? []).length !== 1 + existingContingencies.length) throw new Error("unexpected_entry_choice_population");
  event.text.summary = "외곽문 판독기는 배송 배지·보안 배지·판교 진입권 세 슬롯을 요구한다. 김아라는 정규 인증 경로와 판독기 옆 정비 덕트 우회를 짧게 짚고, 서버 경보 사이로 안쪽 상황을 전한다.";
  event.text.body = [
    "세 자격증명을 갖췄다면 정규 판독으로 들어간다. 하나라도 비었다면 정비 덕트를 열 수 있지만 몸과 소리, 오염 부담을 감수해야 한다.",
    "의료 상자와 생존자 명단 중 먼저 보낸 것은 진입 방식과 별도로 노선 요약에 판독된다.",
  ];
  const narration = event.text.scene_blocks?.find((block) => block.block_id === "EV_CH05_ENTRY_lit_narration");
  const dialogue = event.text.scene_blocks?.find((block) => block.block_id === "EV_CH05_ENTRY_lit_dialogue");
  const consequence = event.text.scene_blocks?.find((block) => block.block_id === "EV_CH05_ENTRY_lit_consequence");
  if (!narration || !dialogue || !consequence) throw new Error("entry_scene_block_authority_drift");
  narration.lines = [
    "외곽문 판독기가 배송·보안·진입권 세 슬롯을 차례로 띄운다.",
    "꺼진 판독기 옆 정비 덕트에서는 먼지 섞인 바람이 새고, 건물 안쪽의 구조 무전은 잡음에 묻힌다.",
  ];
  dialogue.lines = [
    "정규 인증은 세 슬롯을 모두 채워야 해. 비어 있다면 판독기 옆 정비 덕트가 마지막 길이야.",
    "어느 쪽이든 안으로 들어오면 지도는 길을 살리고, 로그는 여기서 무슨 일이 있었는지 남겨.",
  ];
  consequence.lines = [
    "정규 인증과 고비용 비상 진입 중 현재 상태에 맞는 경로가 열린다.",
    "진입 전투를 넘기면 죽은 캠퍼스 로비에서 첫 정보 선택이 열린다.",
  ];
  if (existingContingencies.length === 0) event.choices.push(structuredClone(CH05_CONTINGENCY_CHOICE));
  return chapter;
}

function values(length, index = 0, row = [], output = []) {
  if (index >= length.length) { output.push([...row]); return output; }
  for (const value of length[index]) { row[index] = value; values(length, index + 1, row, output); }
  return output;
}

export function credentialAssignments() {
  return values([[0, 1, 2], [false, true], [0, 1, 2], [0, 1, 2]]).map(([delivery, converted, security, clearance]) => ({ delivery, converted, security, clearance }));
}

function atomMet(atom, assignment) {
  const [left, rightRaw] = atom.split(">=");
  const minimum = rightRaw === undefined ? 1 : Number(rightRaw);
  if (left === "item:itm_delivery_badge") return assignment.delivery >= minimum;
  if (left === "flag:ch04_delivery_badge_converted_to_clearance") return assignment.converted;
  if (left === "item:itm_security_badge") return assignment.security >= minimum;
  if (left === "item:itm_route_clearance_pangyo") return assignment.clearance >= minimum;
  throw new Error(`unknown_condition_atom:${atom}`);
}

export function choiceAvailable(choice, assignment) {
  return (choice.conditions ?? []).every((expression) => String(expression).split("|").some((atom) => atomMet(atom, assignment)));
}
