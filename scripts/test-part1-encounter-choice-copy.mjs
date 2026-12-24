#!/usr/bin/env node

import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHAPTER_DIR = join(ROOT, "private", "content", "data", "chapters");
const PACK_PATH = join(ROOT, "public", "runtime-content", "game-content-pack.json");
const CHAPTERS = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const EXACT_IDS = new Set([
  "ch01_concourse_break", "ch01_corridor_break", "ch01_signal_defense_hold",
  "ch02_ambush_clear", "ch02_ambush_push", "ch02_gate_assault", "ch02_pier_break",
  "ch03_service_clear", "ch03_showroom_clear", "ch03_stair_continue", "ch03_upper_clear",
  "ch04_boss_clear", "ch04_loading_clear", "ch04_rail_continue", "ch04_security_clear",
  "ch05_breach_clear", "ch05_cooling_break", "ch05_cooling_clear", "ch05_cooling_continue",
]);
const APPROVED_P0_TEXT = new Map([
  ["EV_CH05_LOBBY_SCAN_lit_dialogue", ["냉각선이 다시 얼기 전에 정해. 뭘 내보낼지."]],
  ["EV_CH05_LOBBY_CHECKPOINT_lit_dialogue", ["검문 기록은 한쪽만 열려. 누구 이름을 먼저 넘길지, 지금."]],
  ["EV_CH05_ARC_RELAY_lit_dialogue", ["릴레이는 한 번뿐이야. 잠글 걸 골라. 나머진 흘러가."]],
  ["EV_CH05_CORE_PREP_lit_dialogue", ["코어가 열리면 못 돌려. 누굴 지킬 건지부터."]],
  ["EV_CH05_DATA_ACCESS_selection_schema", [
    "인증 항목이 네 칸 뜬다. 신원, 검역, 경로, 수용량. 하나라도 비면 그 사람은 명단에서 빠진다.",
    "결재자 이름은 지워져 있다. 직책 코드 뒤로 똑같은 승인 해시만 세 번 되풀이된다.",
  ]],
]);
// 2026-10-03 (spoken-text-v1, user approval "순서대로 진행하자"): the two selection-schema lines were re-written for
// read-aloud delivery (#621/#622); meaning, block and order unchanged.
// r117 (2026-09-18, blanket approval USER-20260917-P1-APPROVE-ALL-001): two approved lines said the noise dropped on
// noise +2 / +4 choices (「낮아진 소음 속」「냉각로 소음이 잦아든」); re-approved with the sound the choice actually made.
const APPROVED_MOVEMENT_TEXT = new Map([
  ["EV_CH01_AGENCY_OUTCOME_CH01_TUNNEL_SILENT", ["철수선 확인을 챙기고 자리를 떴다.", "철수선이 끝나는 국회 앞 잿길에서 순찰 감염체의 시야 아래로 기어간다."]],
  ["EV_CH01_DIRECTOR98_CH01_LOBBY_MANUAL", ["소음 감소를 챙기고 자리를 떴다.", "레버 축이 울리는 속에 방송동 로비의 젖은 전선 사이로 발을 옮긴다."]],
  ["EV_CH01_DIRECTOR98_CH01_LOCKER_ARCHIVE_SKIP", ["우회로 표시를 챙기고 자리를 떴다.", "보안실 락커의 우회 표식 아래로 물찬 자료실 서가 사이를 걷는다."]],
  ["EV_CH01_DIRECTOR98_CH01_RELAY_REPAIR", ["정리를 챙기고 자리를 떴다.", "복구된 릴레이 불빛 아래서 빗물 도는 옥상 안테나 곁으로 올라간다."]],
  ["EV_CH01_DIRECTOR98_CH01_SECURITY_TO_ARCHIVE", ["철수선 확인을 챙기고 자리를 떴다.", "철수선이 표시된 편집실 복도 바닥을 따라 보안실 락커까지 걷는다."]],
  ["EV_CH01_DIRECTOR98_CH01_SIGNAL_FAST", ["위협 위치 확인을 챙기고 자리를 떴다.", "위협 위치가 찍힌 옥상 송신기 지도 아래 중계기 엄폐물로 몸을 낮춘다."]],
  ["EV_CH01_DIRECTOR98_CH01_ARCHIVE_DETOUR", ["우회로 표시를 챙기고 자리를 떴다.", "우회 표식이 비친 물결을 따라 침수 자료실의 붉은 보관함에 다가선다."]],
  ["EV_CH01_DIRECTOR98_CH01_SCAVENGE_FILTERED", ["위협 위치 확인을 챙기고 자리를 떴다.", "확인한 위협 위치를 피해 국회 앞 잿길 정비 터널 입구로 미끄러진다."]],
  ["EV_CH02_AGENCY_OUTCOME_CH02_ALLEY_COLD", ["동행 신뢰를 챙기고 자리를 떴다.", "상자를 든 윤해인이 미끄러질 때 팔을 잡아 마른 발판까지 당긴다."]],
  ["EV_CH02_AGENCY_OUTCOME_CH02_COLD_ON", ["감염 회피를 챙기고 자리를 떴다.", "푸른 성에가 포자를 붙잡는 사이 윤해인이 중계 배터리를 품에 안는다."]],
  ["EV_CH02_AGENCY_OUTCOME_CH02_PIER_BOAT", ["수로 지도 1장·신뢰 1 상승을 챙기고 자리를 떴다.", "서진서는 얕은 물살과 잠긴 철근을 하나씩 짚으며 손잡이를 넘긴다."]],
  ["EV_CH02_MARKET_LOCKDOWN_OUTCOME_CH02_MARKET_CLEAR", ["보급 보존을 챙기고 자리를 떴다.", "약품 상자가 물선 위로 올라가자 천막 안에서 안도의 숨이 나온다."]],
  ["EV_CH02_PIER_SIGNAL_OUTCOME_CH02_PIER_SIGNAL_FIX", ["교신 단축을 챙기고 자리를 떴다.", "끊기던 목소리가 한 문장으로 이어지자 수문 쪽 진동도 선명해졌다."]],
  ["EV_CH02_SLUICE_OVERRIDE_OUTCOME_CH02_SLUICE_RESET", ["감염 회피를 챙기고 자리를 떴다.", "발목을 덮던 검은 물이 내려가자 대기하던 사람들이 벽에서 몸을 뗀다."]],
  ["EV_CH02_SLUICE_PREP_OUTCOME_CH02_SLUICE_PREP", ["지도 갱신을 챙기고 자리를 떴다.", "제어반 번호와 사다리 높이를 읽고 정노아가 지도 가장자리에 표시한다."]],
  ["EV_CH04_COLD_AUDIT_OUTCOME_CH04_COLD_AUDIT", ["구조 신호를 챙기고 자리를 떴다.", "구조 신호를 품고 철판 울림이 번진 자동분류센터 로비로 들어선다."]],
  ["EV_CH04_LINE_REPAIR_OUTCOME_CH04_LINE_REPAIR_ON", ["정찰 근거를 챙기고 자리를 떴다.", "전원이 돌아온 레일 앞에서 한소명의 생존자 명단을 펼친다."]],
  ["EV_CH04_TUNNEL_CACHE_OUTCOME_CH04_CACHE_FARM", ["지연을 챙기고 자리를 떴다.", "걸쇠 부러지는 소리가 번지자 패키지 분류 메인홀의 집게선 아래로 엎드린다."]],
  ["EV_CH05_LOBBY_CHECKPOINT_OUTCOME_CH05_LOBBY_BYPASS", ["전투 여유를 챙기고 자리를 떴다.", "서비스 복도를 돌아 서버 랙 사이 빈 화면 아래에 닿는다."]],
  ["EV_CH05_SECURITY_CONSOLE_OUTCOME_CH05_CONSOLE_AUTO", ["안전거리 확보를 챙기고 자리를 떴다.", "보안 제어 단말과의 안전거리를 유지하며 공중 보행로로 발을 옮긴다."]],
  ["EV_CH05_KIM_ARA_OUTCOME_CH05_ARA_FIRST", ["김아라 신뢰 2 상승·접근 키 1개를 챙기고 자리를 떴다.", "김아라의 접근 키와 함께 아크-P 서버홀 릴레이 계단에 발을 딛는다."]],
  ["EV_CH05_SKYWALK_OUTCOME_CH05_SKYWALK_FAST", ["위협 위치 확인을 챙기고 자리를 떴다.", "공중 보행로 끝 미러 회선 빈 화면 아래에 웅크린다."]],
]);
const APPROVED_QUEST_RESOLUTION_EFFECTS = new Map([
  ["ch04_rail_continue", { chapterId: "CH04", eventId: "EV_CH04_RAIL_JAM", effect: { op: "set_flag", target: "flag:quest_ch04_medical_rail_resolved", value: true } }],
  ["ch04_rail_walk", { chapterId: "CH04", eventId: "EV_CH04_RAIL_JAM", effect: { op: "set_flag", target: "flag:quest_ch04_medical_rail_resolved", value: true } }],
  ["ch04_security_clear", { chapterId: "CH04", eventId: "EV_CH04_SECURITY_SWEEP", effect: { op: "set_flag", target: "flag:quest_ch04_han_record_resolved", value: true } }],
  ["ch04_security_copy", { chapterId: "CH04", eventId: "EV_CH04_SECURITY_SWEEP", effect: { op: "set_flag", target: "flag:quest_ch04_han_record_resolved", value: true } }],
]);

const EXPECTED = {
  ch01_signal_defense_hold: ["안테나 뒤에 붙어 중계 주기를 끝까지 읽는다", "안테나 뒤에서 세 번의 중계 간격을 끝까지 세어 윤해인의 신뢰가 1 오른다. 자갈을 밟아 소음 1이 생겼고, 그녀는 열여덟 초라는 숫자를 바로 적는다."],
  ch01_concourse_break: ["보급 상자를 잿길 양쪽에 던져 적을 갈라놓는다", "보급 상자를 양쪽에 던져 적을 갈라 지하시장 평판이 1 오른다. 상자가 아스팔트를 굴러 소음 2가 생기고 중앙 통로가 잠깐 열린다."],
  ch01_corridor_break: ["편집실 복도를 가로질러 생존자 방까지 밀고 들어간다", "편집실 복도에서 소음 3을 치르고 복도 끝 생존자에게 바로 향한다."],
  ch02_ambush_clear: ["천막 지지대를 걷어 수몰 골목의 매복선을 무너뜨린다", "천막 지지대를 쓰러뜨려 매복선을 끊는다. 지하시장 평판은 오르지만 무너진 기둥에 팔을 다쳐 부상이 남는다."],
  ch02_gate_assault: ["통제실 측문을 부수고 수문 제어반을 선점한다", "측문을 부숴 수문 제어반을 먼저 잡는다. 금속 소음과 강행 때문에 지하시장 평판이 꺾인다."],
  ch02_pier_break: ["선착장 조명을 끄고 계류줄 뒤에서 매복을 끊는다", "조명을 끄고 계류줄 뒤에서 매복을 끊는다. 쇠붙이 소음 속에 서진서의 흰 밧줄을 찾아간다."],
  ch02_ambush_push: ["부서진 부교를 방패 삼아 침수 매복을 밀어낸다", "부서진 부교를 세워 매복을 밀어내고 계류로를 연다. 쪼개진 판자에 팔이 베여 부상이 남고 금속 소음이 번진다."],
  ch03_stair_continue: ["난간 안쪽을 장악해 쇼룸 진입로를 연다", "난간 안쪽을 장악해 상층 평판이 1 오르지만 금속 충돌로 소음도 1 오른다."],
  ch03_showroom_clear: ["진열대를 엎어 쇼룸의 매복선을 둘로 가른다", "진열대로 매복선을 갈라 아래층 평판이 1 오르지만 무릎 부상도 2 오른다."],
  ch03_service_clear: ["차량을 밀어 지하 주차장 계단을 연다", "배관 나선로를 정리해 보급 수색 1회와 지하시장 평판 1을 기록하고 오염이 1 오른다."],
  ch03_upper_clear: ["라운지 경보등을 미끼로 경비를 유리벽 쪽에 묶는다", "경보등으로 경비를 묶어 상층 평판이 1 오르고 짧은 경보로 소음도 1 오른다."],
  ch04_boss_clear: ["순서 센서를 끊어 피커 라인을 강제로 멈춘다", "피커 라인을 멈춰 퇴로를 열고 판교 진입권 1개를 확보한다."],
  ch04_rail_continue: ["의료 상자 사이의 연결쇠를 풀어 인계 선로를 연다", "연결쇠를 풀면 의료 화차가 움직여 문정 물류 평판이 2 오른다. 금속 고리가 레일을 때려 소음도 1 오른다."],
  ch04_security_clear: ["보안 셔터를 내려 경비를 사무실 안에 가둔다", "셔터로 경비를 가두면 문정 물류 평판이 2 오른다. 잠금쇠가 바닥을 긁어 소음은 1 오른다."],
  ch04_loading_clear: ["고장 난 컨베이어를 돌려 로비 매복을 밀어낸다", "고장 난 컨베이어를 돌려 매복조를 밀어낸다. 튄 벨트와 먼지 때문에 부상 2, 오염 1이 오른다."],
  ch05_breach_clear: ["서버 랙 격벽을 세워 격리 구역을 둘로 자른다", "서버 랙으로 격벽을 세워 사람 쪽 통로를 지킨다. 판교 생존자 평판 3이 오르지만 손목 부상 2가 남는다."],
  ch05_cooling_clear: ["냉각수 밸브를 열어 매복선을 통로 밖으로 밀어낸다", "냉각수로 매복선을 통로 밖에 밀어 사람 쪽 길을 지킨다. 판교 생존자 평판 3이 오르고 오염 1이 남는다."],
  ch05_cooling_break: ["젖은 랙 아래 케이블을 끊고 낮게 빠져나간다", "젖은 랙 아래 전류를 피해 통과하며 소음 3을 치른다."],
  ch05_cooling_continue: ["증기 배출판을 뜯어 서버실로 가는 틈을 연다", "증기 배출판을 뜯어 서버실 틈을 연다. 지하시장 평판 3이 오르고 판이 떨어져 소음 1이 남는다."],
};

// 2026-09-16 (lane 6, USER-20260915-P1-GOAL-9800 / WI-167·170·177·105·106): choice labels/previews/chips re-authored to match effects (reviewer B-03/B-10/B-25), skip previews disclose the closed objective, one 41-char dialogue line split; digests re-pinned from measured values.
const sha = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const pack = JSON.parse(readFileSync(PACK_PATH, "utf8"));
const sourceChoices = new Map();
const runtimeChoices = new Map();
const nonTargetCombatCopy = [];
const noncombatPreview = [];
const dialogue = [];
const approvedP0TextObserved = new Map();
const approvedMovementTextObserved = new Map();
const combatStructure = [];
const combatStructureBeforeQuestResolution = [];
const approvedQuestResolutionObserved = new Set();
let combatChoiceCount = 0;

for (const chapterId of CHAPTERS) {
  const source = JSON.parse(readFileSync(join(CHAPTER_DIR, `${chapterId.toLowerCase()}.json`), "utf8"));
  const runtime = pack.chapters[chapterId];
  for (const event of source.events ?? []) {
    const guardedText = structuredClone(event.text);
    if (APPROVED_MOVEMENT_TEXT.has(event.event_id)) {
      const [before, after] = APPROVED_MOVEMENT_TEXT.get(event.event_id);
      approvedMovementTextObserved.set(event.event_id, guardedText?.body?.[0]);
      assert.equal(guardedText?.body?.[0], after, `approved movement text drift: ${event.event_id}`);
      guardedText.body[0] = before;
    }
    for (const block of guardedText?.scene_blocks ?? []) {
      if (!APPROVED_P0_TEXT.has(block.block_id)) continue;
      approvedP0TextObserved.set(block.block_id, block.lines);
      block.lines = ["<approved-p0-copy>"];
    }
    dialogue.push([chapterId, event.event_id, guardedText]);
    for (const choice of event.choices ?? []) {
      if (!event.combat) {
        noncombatPreview.push([chapterId, event.event_id, choice.choice_id, choice.preview]);
        continue;
      }
      combatChoiceCount += 1;
      sourceChoices.set(choice.choice_id, choice);
      const effects = structuredClone(choice.effects ?? []);
      const approvedQuestResolution = APPROVED_QUEST_RESOLUTION_EFFECTS.get(choice.choice_id);
      let effectsBeforeQuestResolution = effects;
      if (approvedQuestResolution) {
        assert.equal(chapterId, approvedQuestResolution.chapterId, `approved quest-resolution chapter drift: ${choice.choice_id}`);
        assert.equal(event.event_id, approvedQuestResolution.eventId, `approved quest-resolution event drift: ${choice.choice_id}`);
        const matchingEffects = effects.filter((effect) => JSON.stringify(effect) === JSON.stringify(approvedQuestResolution.effect));
        assert.equal(matchingEffects.length, 1, `approved quest-resolution effect cardinality drift: ${choice.choice_id}`);
        assert.deepEqual(effects.at(-1), approvedQuestResolution.effect, `approved quest-resolution effect is not appended: ${choice.choice_id}`);
        effectsBeforeQuestResolution = effects.slice(0, -1);
        approvedQuestResolutionObserved.add(choice.choice_id);
      }
      const structureTail = [choice.next_event_id, choice.resolution_mode ?? null];
      combatStructure.push([chapterId, event.event_id, choice.choice_id, effects, ...structureTail]);
      combatStructureBeforeQuestResolution.push([chapterId, event.event_id, choice.choice_id, effectsBeforeQuestResolution, ...structureTail]);
      if (!EXACT_IDS.has(choice.choice_id) && choice.choice_id !== "ch01_security_to_writer") nonTargetCombatCopy.push([chapterId, event.event_id, choice.choice_id, choice.label, choice.preview, choice.gain_label ?? "", choice.cost_label ?? "", choice.risk_label ?? "", choice.intent_tags ?? []]);
    }
  }
  for (const event of runtime.events ?? []) for (const choice of event.choices ?? []) if (event.combat) runtimeChoices.set(choice.choice_id, choice);
}

assert.equal(combatChoiceCount, 54);
assert.equal(EXACT_IDS.size, 19);
// r226 (USER-20261202-P1-R226-CHAPTER-TEXT-ENDINGS): measured re-pin after deliberate chapter-text edits (unrecorded copy only; 군락체 -> 유리정원 in one boss label, 지하층 -> 아래층 (the protected previews of ch03_basement_support and ch03_power_lower stay as authored), 소리/경로 부담 -> 소음/누적 부담 in labels and previews). Was 0b2a4dc8faa5.
assert.equal(sha(nonTargetCombatCopy), "a6b0f3d6e22468323b769179ea6861bfc4284ad3f6eb5e5791cb94a0ccc29646", "non-target combat copy changed");
if (process.argv.includes("--self-test-noncombat-preview-drift")) {
  const drifted = structuredClone(noncombatPreview);
  drifted[0][3] = `${String(drifted[0][3] ?? "")}x`;
  assert.notEqual(sha(drifted), "2d5b795e8f51790bd60a5f87225bc14dd02b030e058fbd96e8e319635ec962bc", "one-byte non-combat preview drift was accepted");
  console.log("[part1-encounter-choice-copy] PASS negative=noncombat-preview-drift");
  process.exit(0);
}
// r221 (USER-20261127-P1-R221-UNLOCK-BATTLE-ENDING): ch04_line_on/off, ch04_extract_run and ch05_ara_first previews re-worded (system voice / raid / lower-floor words), effects untouched; digest re-pinned from the measured value (was 43afbfd1...).
// r226 (USER-20261202-P1-R226-CHAPTER-TEXT-ENDINGS): measured re-pin after deliberate chapter-text edits (copy outside the voice lock: 군락체 -> 유리정원, 지하층 -> 아래층 (the protected previews of ch03_basement_support and ch03_power_lower stay as authored), 소리/경로 부담 -> 소음/누적 부담 in labels and previews); effects, conditions and next events untouched. Was a97cb2416380.
assert.equal(sha(noncombatPreview), "2d5b795e8f51790bd60a5f87225bc14dd02b030e058fbd96e8e319635ec962bc", "non-combat previews changed");
// 2026-09-15 (APR-DGB-QUEST-018 lane 5, FULL-REVIEW-260915): narration/system/outcome copy re-authored per reviewer A/B findings; digest re-pinned from the measured value.
// 2026-10-03 (spoken-text-v1 + display-text-v1): 401 read-aloud scene-line rewrites and 711 on-screen title/summary/body/carry/ending rewrites across CH01-CH05; re-pinned from the measured value.
// 2026-10-12 (L3, user rule: no AI-sounding text): 71 block emphasis strings rewritten as concrete observations; re-pinned from the measured value.
// 2026-10-13 r133: 3 emphasis replacements and 10 emphasis removals (lines that only repeated the dialogue above); re-pinned from the measured value.
// 2026-11-10 r202: the CH01 briefing carry line now names the player (기록국 현장 회수대원 서지훈); re-pinned from the measured value.
// 2026-11-15 r208 (P1 closeout A8/A11): CH02 sluice-bypass result and 5 AI-sounding carry/body lines outside the voice lock rewritten; re-pinned from the measured value.
// 2026-11-27 r220 (USER-20261127-P1-R220-UNLOCK-TEXT-RUNNER): 긴장→누적 부담 in summaries and two outcome lines, one typo (방수포), CH03 boss summary, route-summary carry lines in CH04/CH05 entries; re-pinned from the measured value (previous 23e391f4…).
// r226 (USER-20261202-P1-R226-CHAPTER-TEXT-ENDINGS): measured re-pin after deliberate chapter-text edits (copy outside the voice lock: 군락체 -> 유리정원, 지하층 -> 아래층 (the protected previews of ch03_basement_support and ch03_power_lower stay as authored), 소리/경로 부담 -> 소음/누적 부담 in labels and previews); effects, conditions and next events untouched. Was 00d9b73e586d.
// 2026-12-24 r290: 43 unrecorded returning-choice blocks added to 20 scenes (listed one by one in docs/ops/PART1_UNRECORDED_SCENE_BLOCKS.json); without them the text still measures 8ec64322...; re-pinned from the measured value.
assert.equal(sha(dialogue), "c6d8ac380c6320bc033beddac72261394c75aab9d6532c830d7ead7c9d3c93a8","approved dialogue changed outside the exact P0 text ledger");
assert.equal(approvedP0TextObserved.size, APPROVED_P0_TEXT.size, "approved P0 text block count changed");
assert.equal(approvedMovementTextObserved.size, APPROVED_MOVEMENT_TEXT.size, "approved movement text count changed");
assert.equal(approvedQuestResolutionObserved.size, APPROVED_QUEST_RESOLUTION_EFFECTS.size, "approved quest-resolution choice count changed");
for (const [blockId, expectedLines] of APPROVED_P0_TEXT) {
  assert.deepEqual(approvedP0TextObserved.get(blockId), expectedLines, `approved P0 text drift: ${blockId}`);
}
// r187 (2026-10-29, user-approved row 44 option B): the JS-05/JS-02 links into the CH03 upper lounge now enter EV_CH03_RESCUE_DETOUR first; both structure digests re-pinned from measured values (the pre-edit ch03.json reproduces 5b247a1c.../91bf6c8a...).
assert.equal(sha(combatStructureBeforeQuestResolution), "f886dafb4b04abf74a4c5ae28301756463227a87698b036fb05f739a98a2fde4", "combat structure changed outside the approved quest-resolution and STEP-14 bypass effects");
assert.equal(sha(combatStructure), "df6e84611d30ae96e8a020b0063db4f2a0386b12f6b5b97da81effd96a5497ab", "combat IDs/order/effects/next changed");

const generic = /장애물을 치운다|다음 구역으로 이동한다|정면으로 압박한다|손을 덜 쓰는 쪽을 고른다|^피커 라인 정지$/u;
for (const [choiceId, [label, preview]] of Object.entries(EXPECTED)) {
  const sourceChoice = sourceChoices.get(choiceId);
  const runtimeChoice = runtimeChoices.get(choiceId);
  assert.ok(sourceChoice && runtimeChoice, `missing choice ${choiceId}`);
  assert.equal(sourceChoice.label, label, `${choiceId} label`);
  assert.equal(sourceChoice.preview, preview, `${choiceId} preview`);
  assert.equal(JSON.stringify(sourceChoice), JSON.stringify(runtimeChoice), `${choiceId} source/runtime drift`);
  assert.equal(generic.test(label), false, `${choiceId} remains generic`);
}

const repairedWriterChoice = sourceChoices.get("ch01_security_to_writer");
assert.equal(repairedWriterChoice?.effects.some((effect) => effect.op === "add_trust" && effect.target === "trust.npc_han_somyeong"), false);
assert.equal(repairedWriterChoice?.preview, "복도 안쪽 기침 소리를 따라 강민재 쪽 락커를 먼저 확인해 잠실 아래층 평판이 1 오른다. 문을 천으로 받쳐 닫자 금속 반향도 줄어든다.");
assert.equal(repairedWriterChoice?.gain_label, "잠실 아래층 평판 1");
assert.equal(sourceChoices.get("ch02_gate_assault").cost_label, "소음 3과 지하시장 평판 1");
assert.equal(sourceChoices.get("ch04_boss_clear").gain_label, "퇴로·판교 진입권 1개");
assert.equal(sourceChoices.get("ch04_boss_clear").risk_label, "실패하면 · 센서 못 끊고 후퇴");
assert.equal(sourceChoices.get("ch05_cooling_break").gain_label, "통로 확보");
assert.equal(sourceChoices.get("ch05_cooling_break").risk_label, "실패하면 · 통로 못 열고 철수");

console.log("[part1-encounter-choice-copy] PASS combat=54 rewritten=19 generic=0 truth-repairs=6 non-target=34 dialogue=370 noncombat-previews=486 source-runtime=19/19");
