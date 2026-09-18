#!/usr/bin/env node
/**
 * T-008: give every choice in the 26 P1 same-next groups a distinct, truthful
 * consequence readback and bind all five bosses to the existing 3-row chapter
 * result receipt. No new branch events or save schema are introduced.
 *
 * Plan:  node scripts/ops-part1-consequence-readback.mjs
 * Apply: node scripts/ops-part1-consequence-readback.mjs --apply --confirm-part1-consequence-readback
 */

import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-13\p1-encounter-agency\ops-attempts\consequence-readback`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-consequence-readback");
const TEST_RELATIVE = "scripts/test-part1-consequence-readback.ts";

const TARGETS = [
  { relative: "private/content/data/chapters/ch01.json", chapterId: "CH01", sha256: "33fb56670f998c4dc88fc47f75ea4c8317620cdfeb95156d8b30b34a375d2255" },
  { relative: "private/content/data/chapters/ch02.json", chapterId: "CH02", sha256: "9307b08d9e8089a922c0331d7641257901c5eadbbc53aa7fdb5f07ecd4234db8" },
  { relative: "private/content/data/chapters/ch03.json", chapterId: "CH03", sha256: "4f332aaf2b81ad179e4225e017fa02f7fd4b88d18a45adc78817bb38e05b1599" },
  { relative: "private/content/data/chapters/ch04.json", chapterId: "CH04", sha256: "9ceddb5f60ce22026c3ce19d3b5a95bc0fb6562af225e8e6cba4c0494b8a3400" },
  { relative: "private/content/data/chapters/ch05.json", chapterId: "CH05", sha256: "697cd6eb094aec8c4e973bf41962d762b30c90d0996a5737701187aee9d3a8e2" },
  { relative: "public/runtime-content/game-content-pack.json", chapterId: null, sha256: "75583be539dd641970eeedb73f7e1b4a45f0720a45b182b7644199c00f1e551a" },
  { relative: "scripts/audit-part1-agency-outcomes.mjs", sha256: "ce06ad081648b7b938460dd81e1c46ac02ab188386069494c986648edecf8928" },
  { relative: "apps/part1/src/utils/resultReceipt.ts", sha256: "fb145758f56c96e3c3cd161084c0cd6e78bc04cdfa5ad8a64ea0e39d8857d832" },
  { relative: "scripts/test-part1-encounter-choice-copy.mjs", sha256: "1a5b7efc20668492453be67bc662b339cea72abba86ef2688e118e78d040a0b3" },
];

const CONSEQUENCES = {
  ch01_boss_fight: "스피커 전원을 끊어 송출실 퇴로와 방송 로그를 지켰다.",
  ch01_boss_broadcast_live: "방송을 유지해 진실 노선을 세웠고 소음 3과 부상 2를 감수했다.",
  ch01_signal_defense_hold: "중계 주기를 끝까지 읽어 윤해인 신뢰 1을 얻고 소음 1을 남겼다.",
  ch01_signal_relay_cut: "송신 흔적을 지워 소음 2를 줄이고 잠실 상층 평판 1을 얻었다.",
  ch01_archive_fight: "기록을 직접 회수해 기록국 평판 1을 얻고 부상 2를 입었다.",
  ch01_archive_wade: "서류함과 보급을 끌어내 지하시장 평판 1을 얻고 오염 3을 감수했다.",
  ch01_corridor_break: "소음 3을 남기며 생존자 방까지 복도를 밀어 열었다.",
  ch01_stairwell_dark: "어둠 속 계단을 봉쇄해 소음 1을 줄이고 상층 평판 1을 얻는 대신 부상 2를 입었다.",

  ch02_ambush_clear: "천막 매복선을 무너뜨려 지하시장 평판 1을 얻고 부상 2를 입었다.",
  ch02_waterlogged_detour: "물길로 우회해 아래층 평판 1을 얻고 오염 2와 누적 부담 1을 남겼다.",
  ch02_ambush_fight: "잠긴 문을 조용히 열어 문정 물류 평판 1을 얻고 부상 3을 입었다.",
  ch02_submerged_force: "문을 부숴 돌파하며 잠실 상층 평판 1을 얻고 소음 4를 남겼다.",
  ch02_gate_assault: "측문을 부수고 제어반을 선점해 소음 3과 지하시장 평판 1 손실을 남겼다.",
  ch02_gate_negotiate: "수문 순번을 협상해 지하시장과 아래층 평판을 각각 1 얻고 누적 부담 2를 남겼다.",
  ch02_pier_break: "선착장 조명을 끄고 매복을 끊어 소음 3을 남겼다.",
  ch02_pier_lit: "조명을 켜고 훑어 보급을 찾고 지하시장 평판 1을 얻는 대신 부상 2를 입었다.",
  ch02_ambush_push: "부교를 방패 삼아 매복을 밀어내며 소음 2와 부상 2를 감수했다.",
  ch02_drowned_wait: "조수를 기다려 소음 1을 줄이고 아래층 평판 1을 얻는 대신 누적 부담 2를 남겼다.",

  ch03_boss_clear: "군락체를 밀어내고 중계 렌즈와 데이터 키 파편을 확보했다.",
  ch03_boss_garden_people: "사람을 먼저 끌어내 연민 점수 1과 아래층 평판 2를 얻고 부상 2를 감수한 뒤 렌즈와 키 파편도 확보했다.",
  ch03_stair_continue: "난간 안쪽을 장악해 상층 평판 1을 얻고 소음 1을 남기며 쇼룸 길을 열었다.",
  ch03_stair_pipe: "계단을 봉쇄하고 배관로로 돌아 지하시장 평판 1을 얻고 오염 2와 누적 부담 1을 남겼다.",
  ch03_showroom_clear: "진열대로 매복선을 갈라 아래층 평판 1을 얻고 부상 2를 입었다.",
  ch03_showroom_glass: "쇼룸 유리를 깨고 돌파해 상층 평판 1을 얻고 소음 4를 남겼다.",
  ch03_basement_scout: "지하 구역으로 먼저 내려가 정찰 상태를 확보했다.",
  ch03_basement_announce: "정찰을 알리고 내려가 진실 점수와 상층 평판을 각각 1 얻고 누적 부담 1을 남겼다.",
  ch03_service_clear: "방치 차량을 밀어 보급을 찾고 지하시장 평판 1을 얻는 대신 오염 1을 감수했다.",
  ch03_service_request: "상층 배급선에 정식 요청해 상층 평판 2를 얻고 누적 부담 2를 남겼다.",
  ch03_upper_clear: "경보등으로 경비를 묶어 상층 평판 1을 얻고 소음 1을 남겼다.",
  ch03_upper_divert: "경비를 피해 물자를 아래층으로 돌려 아래층 평판 2를 얻고 부상 2를 입었다.",
  ch03_garden_enter: "무전 기록을 대조해 상층 평판 1을 얻고 누적 부담 1과 소음 2를 남겼다.",
  ch03_garden_record: "정원 기록을 남겨 진실 점수와 기록국 평판을 각각 1 얻고 오염 2를 감수했다.",

  ch04_boss_clear: "순서 센서를 끊어 피커를 멈추고 판교 진입권과 퇴로를 확보했다.",
  ch04_boss_picker_keep_line: "분류 라인을 유지해 질서 점수와 물류 평판을 각각 2 얻고 소음 3과 부상 2를 감수했다.",
  ch04_rail_continue: "의료 상자의 연결쇠를 풀어 물류 평판 2를 얻고 소음 1을 남겼다.",
  ch04_rail_walk: "선로를 끊고 걸어서 넘어가 아래층 평판 2를 얻고 누적 부담 2와 부상 2를 감수했다.",
  ch04_security_clear: "보안 셔터로 경비를 가둬 물류 평판 2를 얻고 소음 1을 남겼다.",
  ch04_security_copy: "보안 기록을 복사해 진실 점수와 기록국 평판을 각각 2 얻고 오염 1과 누적 부담 1을 남겼다.",
  ch04_loading_clear: "컨베이어로 로비 매복을 밀어내며 부상 2와 오염 1을 감수했다.",
  ch04_loading_block: "지게차로 길을 막아 지하시장 평판 2를 얻고 소음 4와 누적 부담 1을 남겼다.",
  ch04_line_ready: "피커와 맞설 선로를 살피며 소음 2를 남겼다.",
  ch04_line_people_first: "선로보다 사람 배치를 먼저 정해 아래층 평판 2를 얻고 누적 부담 2를 남겼다.",

  ch05_breach_clear: "서버 격벽으로 구역을 갈라 판교 생존자 평판 3을 얻고 부상 2를 입었다.",
  ch05_breach_bypass: "격벽을 닫고 우회로를 뚫어 지하시장 평판 3을 얻고 오염 3과 소음 2를 남겼다.",
  ch05_cooling_clear: "냉각수로 매복선을 밀어 판교 생존자 평판 3을 얻고 오염 1을 감수했다.",
  ch05_cooling_cut_water: "냉각수를 끊어 상층 평판 3을 얻고 소음 3과 누적 부담 2를 남겼다.",
  ch05_cooling_break: "랙 아래 케이블을 끊어 통로를 열고 소음 3을 남겼다.",
  ch05_cooling_topple: "랙을 넘어뜨려 물류 평판 3을 얻고 부상 3을 입었다.",
  ch05_data_sanitize: "증거 드라이브를 회수해 자료 정리 상태를 남기고 소음 3을 감수했다.",
  ch05_data_photograph: "목록만 촬영해 진실 점수와 기록국 평판을 각각 3 얻고 누적 부담 2를 남겼다.",
  ch05_cooling_continue: "증기 배출판을 뜯어 지하시장 평판 3을 얻고 소음 1을 남겼다.",
  ch05_cooling_mark: "설비실에 증언 표식을 남겨 기록국 평판 3을 얻고 부상 2와 누적 부담 1을 감수했다.",
};

const BOSS_MARKERS = {
  ch01_boss_fight: "flag:ch01_boss_route_direct",
  ch01_boss_broadcast_live: "flag:ch01_boss_route_live",
  ch03_boss_clear: "flag:ch03_boss_route_lens",
  ch03_boss_garden_people: "flag:ch03_boss_route_people",
  ch04_boss_clear: "flag:ch04_boss_route_stop",
  ch04_boss_picker_keep_line: "flag:ch04_boss_route_keep_line",
};

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function canonical(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function attemptId() {
  return `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
}

function replaceExact(source, expected, replacement, label) {
  const occurrences = source.split(expected).length - 1;
  if (occurrences !== 1) throw new Error(`authority_drift:${label}:occurrences=${occurrences}`);
  return source.replace(expected, replacement);
}

function chaptersIn(document, chapterId) {
  return chapterId ? [[chapterId, document]] : ["CH01", "CH02", "CH03", "CH04", "CH05"].map((id) => [id, document.chapters[id]]);
}

function sameNextGroups(chapter) {
  const groups = [];
  for (const event of chapter.events ?? []) {
    const byNext = new Map();
    for (const choice of event.choices ?? []) {
      if (!choice.next_event_id) continue;
      const rows = byNext.get(choice.next_event_id) ?? [];
      rows.push(choice);
      byNext.set(choice.next_event_id, rows);
    }
    for (const [nextEventId, choices] of byNext) if (choices.length > 1) groups.push({ event, nextEventId, choices });
  }
  return groups;
}

function applyContent(document, chapterId) {
  const seen = [];
  for (const [, chapter] of chaptersIn(document, chapterId)) {
    for (const event of chapter.events ?? []) {
      for (const choice of event.choices ?? []) {
        const consequence = CONSEQUENCES[choice.choice_id];
        if (consequence) {
          choice.consequence_text = consequence;
          seen.push(choice.choice_id);
        }
        const marker = BOSS_MARKERS[choice.choice_id];
        if (marker && !(choice.effects ?? []).some((effect) => effect.op === "set_flag" && effect.target === marker)) {
          choice.effects = [...(choice.effects ?? []), { op: "set_flag", target: marker, value: true }];
        }
        if (choice.choice_id === "ch03_boss_garden_people") {
          choice.label = "사람부터 끌어낸 뒤 중계 렌즈를 회수한다";
          choice.preview = "사람을 먼저 끌어내 연민 점수 1과 잠실 아래층 평판 2를 얻고 부상 2를 치른다. 승리하면 중계 렌즈와 데이터 키 파편도 확보한다.";
          choice.gain_label = "연민 점수 1·잠실 아래층 평판 2·렌즈/키 파편";
        }
      }
    }
  }
  const expected = Object.keys(CONSEQUENCES).filter((id) => !chapterId || id.startsWith(chapterId.toLowerCase())).sort();
  if (JSON.stringify(seen.sort()) !== JSON.stringify(expected)) throw new Error(`consequence_manifest_drift:${chapterId ?? "pack"}:${seen.join(",")}`);
}

const sources = TARGETS.map((target) => {
  const path = resolve(ROOT, target.relative);
  const rawBuffer = readFileSync(path);
  const currentSha256 = sha256(rawBuffer);
  if (currentSha256 !== target.sha256) throw new Error(`source_hash_drift:${target.relative}:${target.sha256}:${currentSha256}`);
  return { ...target, path, raw: rawBuffer.toString("utf8"), nextRaw: rawBuffer.toString("utf8") };
});

for (const source of sources.filter((entry) => Object.hasOwn(entry, "chapterId"))) {
  const document = JSON.parse(source.raw);
  applyContent(document, source.chapterId);
  source.nextRaw = canonical(document);
}

const pack = JSON.parse(sources.find((entry) => entry.chapterId === null).nextRaw);
const groups = ["CH01", "CH02", "CH03", "CH04", "CH05"].flatMap((chapterId) => sameNextGroups(pack.chapters[chapterId]).map((group) => ({ chapterId, ...group })));
if (groups.length !== 26) throw new Error(`same_next_group_count_drift:${groups.length}`);
const groupChoiceIds = groups.flatMap((group) => group.choices.map((choice) => choice.choice_id)).sort();
const expectedChoiceIds = Object.keys(CONSEQUENCES).sort();
if (groupChoiceIds.length !== 52 || JSON.stringify(groupChoiceIds) !== JSON.stringify(expectedChoiceIds)) throw new Error(`same_next_choice_manifest_drift:${groupChoiceIds.length}`);
for (const group of groups) {
  const texts = group.choices.map((choice) => String(choice.consequence_text ?? "").trim());
  if (texts.some((text) => text.length < 12) || new Set(texts).size !== texts.length) throw new Error(`unresolved_same_next:${group.chapterId}:${group.event.event_id}`);
}

for (const chapterId of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
  const sourceChapter = JSON.parse(sources.find((entry) => entry.chapterId === chapterId).nextRaw);
  const sourceChoices = new Map(sourceChapter.events.flatMap((event) => event.choices ?? []).map((choice) => [choice.choice_id, choice]));
  const runtimeChoices = new Map(pack.chapters[chapterId].events.flatMap((event) => event.choices ?? []).map((choice) => [choice.choice_id, choice]));
  for (const choiceId of expectedChoiceIds.filter((id) => id.startsWith(chapterId.toLowerCase()))) {
    if (canonical(sourceChoices.get(choiceId)) !== canonical(runtimeChoices.get(choiceId))) throw new Error(`source_runtime_sync_drift:${chapterId}:${choiceId}`);
  }
}

const audit = sources.find((entry) => entry.relative === "scripts/audit-part1-agency-outcomes.mjs");
audit.nextRaw = replaceExact(
  audit.nextRaw,
  `  if (selfTestSameNextRegression && chapterId === "CH01") {
    const source = events.find((event) => (event.choices ?? []).filter((choice) => choice.next_event_id).length >= 2);
    if (source) {
      const choices = source.choices.filter((choice) => choice.next_event_id);
      choices[1].next_event_id = choices[0].next_event_id;
    }
  }`,
  `  if (selfTestSameNextRegression && chapterId === "CH01") {
    const source = events.find((event) => {
      const groups = new Map();
      for (const choice of event.choices ?? []) {
        if (!choice.next_event_id) continue;
        groups.set(choice.next_event_id, [...(groups.get(choice.next_event_id) ?? []), choice]);
      }
      return [...groups.values()].some((choices) => choices.length > 1);
    });
    if (source) {
      const groups = new Map();
      for (const choice of source.choices ?? []) {
        if (!choice.next_event_id) continue;
        groups.set(choice.next_event_id, [...(groups.get(choice.next_event_id) ?? []), choice]);
      }
      const choices = [...groups.values()].find((items) => items.length > 1);
      if (choices) choices[1].consequence_text = choices[0].consequence_text;
    }
  }`,
  "agency-negative-duplicates-readback",
);
audit.nextRaw = replaceExact(audit.nextRaw, "let totalSameNextGroups = 0;", "let totalSameNextGroups = 0;\nlet totalResolvedSameNextGroups = 0;\nlet totalUnresolvedSameNextGroups = 0;", "agency-total-counters");
audit.nextRaw = replaceExact(
  audit.nextRaw,
  "      const group = nextGroups.get(choice.next_event_id) ?? [];\n      group.push(choice.choice_id);\n      nextGroups.set(choice.next_event_id, group);",
  "      const group = nextGroups.get(choice.next_event_id) ?? [];\n      group.push(choice);\n      nextGroups.set(choice.next_event_id, group);",
  "agency-group-choice-objects",
);
audit.nextRaw = replaceExact(
  audit.nextRaw,
  "    for (const [nextEventId, choiceIds] of nextGroups) {\n      if (choiceIds.length > 1) sameNextGroups.push({ source_event_id: event.event_id, next_event_id: nextEventId, choice_ids: choiceIds });\n    }",
  `    for (const [nextEventId, groupedChoices] of nextGroups) {
      if (groupedChoices.length <= 1) continue;
      const consequenceTexts = groupedChoices.map((choice) => normalize(choice.consequence_text));
      const resolved = consequenceTexts.every((text) => text.length >= 12) && new Set(consequenceTexts).size === groupedChoices.length;
      sameNextGroups.push({
        source_event_id: event.event_id,
        next_event_id: nextEventId,
        choice_ids: groupedChoices.map((choice) => choice.choice_id),
        consequence_texts: consequenceTexts,
        resolved,
      });
    }`,
  "agency-readback-resolution",
);
audit.nextRaw = replaceExact(audit.nextRaw, "    sameNextGroups,\n    sampleSplitChoices", "    sameNextGroups,\n    resolvedSameNextGroups: sameNextGroups.filter((group) => group.resolved).length,\n    unresolvedSameNextGroups: sameNextGroups.filter((group) => !group.resolved),\n    sampleSplitChoices", "agency-chapter-readback-summary");
audit.nextRaw = replaceExact(
  audit.nextRaw,
  "  totalSameNextGroups += chapterReport.sameNextGroups.length;",
  "  totalSameNextGroups += chapterReport.sameNextGroups.length;\n  totalResolvedSameNextGroups += chapterReport.resolvedSameNextGroups;\n  totalUnresolvedSameNextGroups += chapterReport.unresolvedSameNextGroups.length;",
  "agency-total-readback-summary",
);
audit.nextRaw = replaceExact(
  audit.nextRaw,
  '  for (const group of sameNextGroups) findings.push({ severity: "P1", rule: "same_next_group_still_visible", chapterId, ...group });',
  '  for (const group of sameNextGroups.filter((entry) => !entry.resolved)) findings.push({ severity: "P1", rule: "same_next_group_missing_distinct_readback", chapterId, ...group });',
  "agency-unresolved-findings-only",
);
audit.nextRaw = replaceExact(
  audit.nextRaw,
  '    requirement: "동일 이벤트 안에서 같은 next_event_id로 합류하는 선택지가 남아 있지 않아야 한다.",\n    status: totalSameNextGroups === 0 ? "pass" : "fail",\n    evidence: `sameNextGroups=${totalSameNextGroups}`,',
  '    requirement: "같은 next_event_id로 합류하는 선택지는 모두 서로 다른 정직한 consequence_text로 즉시 결과를 되읽어야 한다.",\n    status: totalUnresolvedSameNextGroups === 0 ? "pass" : "fail",\n    evidence: `sameNextGroups=${totalSameNextGroups}, resolved=${totalResolvedSameNextGroups}, unresolved=${totalUnresolvedSameNextGroups}`,',
  "agency-gate-redefinition",
);
audit.nextRaw = replaceExact(
  audit.nextRaw,
  "    sameNextGroups: totalSameNextGroups,",
  "    sameNextGroups: totalSameNextGroups,\n    resolvedSameNextGroups: totalResolvedSameNextGroups,\n    unresolvedSameNextGroups: totalUnresolvedSameNextGroups,",
  "agency-report-totals",
);
audit.nextRaw = replaceExact(
  audit.nextRaw,
  "    `- outcome events: ${report.totals.outcomeEvents}`,",
  "    `- outcome events: ${report.totals.outcomeEvents}`,\n    `- same-next readback: ${report.totals.resolvedSameNextGroups}/${report.totals.sameNextGroups} resolved`,",
  "agency-markdown-summary",
);
audit.nextRaw = replaceExact(
  audit.nextRaw,
  "      outcome_events: totalOutcomeEvents,\n      findings: findings.length,",
  "      outcome_events: totalOutcomeEvents,\n      same_next_groups: totalSameNextGroups,\n      resolved_same_next_groups: totalResolvedSameNextGroups,\n      unresolved_same_next_groups: totalUnresolvedSameNextGroups,\n      findings: findings.length,",
  "agency-console-totals",
);

const receipt = sources.find((entry) => entry.relative === "apps/part1/src/utils/resultReceipt.ts");
receipt.nextRaw = replaceExact(receipt.nextRaw, "function carryover(input: ReceiptInput): string {", `function bossCallback(input: ReceiptInput): string {
  const { chapterId, flags } = input;
  if (chapterId === "CH01") {
    if (flags.ch01_boss_route_live) return "편집괴 앞에서 방송을 유지해 진실 공개 노선을 남겼습니다.";
    if (flags.ch01_boss_route_direct) return "편집괴의 스피커를 끊어 방송 로그와 퇴로를 지켰습니다.";
  }
  if (chapterId === "CH02") {
    if (flags.ch02_gate_opened) return "수문을 열어 빠른 동작 접근선을 확정했습니다.";
    if (flags.ch02_gate_closed) return "수문을 닫아 안전 동작 접근선을 확정했습니다.";
  }
  if (chapterId === "CH03") {
    if (flags.ch03_boss_route_people) return "유리정원에서 사람을 먼저 끌어낸 뒤 렌즈와 키 파편을 회수했습니다.";
    if (flags.ch03_boss_route_lens) return "유리정원 군락체를 밀어내고 렌즈와 키 파편을 바로 회수했습니다.";
  }
  if (chapterId === "CH04") {
    if (flags.ch04_boss_route_keep_line) return "피커의 분류 라인을 살려 물류 우선 노선을 확정했습니다.";
    if (flags.ch04_boss_route_stop) return "피커의 순서 센서를 끊어 라인과 선별 공식을 함께 멈췄습니다.";
  }
  if (chapterId === "CH05") {
    if (flags.ch05_core_damaged) return "하강 코어를 깨 숨은 증거를 꺼내고 누적 부담 2를 남겼습니다.";
    if (flags.ch05_core_preserved) return "하강 코어를 보존해 다음 관문의 구조를 지켰습니다.";
  }
  return "";
}

function carryoverBase(input: ReceiptInput): string {`, "receipt-boss-callback");
receipt.nextRaw = replaceExact(
  receipt.nextRaw,
  "\nexport function buildPart1ResultReceipt(input: ReceiptInput)",
  "\nfunction carryover(input: ReceiptInput): string {\n  const callback = bossCallback(input);\n  const base = carryoverBase(input);\n  return callback ? `${callback} ${base}` : base;\n}\n\nexport function buildPart1ResultReceipt(input: ReceiptInput)",
  "receipt-boss-callback-compose",
);

const choiceCopyTest = sources.find((entry) => entry.relative === "scripts/test-part1-encounter-choice-copy.mjs");
const projectedChapters = ["CH01", "CH02", "CH03", "CH04", "CH05"].map((chapterId) => JSON.parse(sources.find((entry) => entry.chapterId === chapterId).nextRaw));
const exactT007 = new Set([
  "ch01_concourse_break", "ch01_corridor_break", "ch01_signal_defense_hold", "ch02_ambush_clear", "ch02_ambush_push", "ch02_gate_assault", "ch02_pier_break",
  "ch03_service_clear", "ch03_showroom_clear", "ch03_stair_continue", "ch03_upper_clear", "ch04_boss_clear", "ch04_loading_clear", "ch04_rail_continue", "ch04_security_clear",
  "ch05_breach_clear", "ch05_cooling_break", "ch05_cooling_clear", "ch05_cooling_continue",
]);
const nonTargetCombatCopy = [];
const combatStructure = [];
for (const chapter of projectedChapters) for (const event of chapter.events ?? []) for (const choice of event.choices ?? []) if (event.combat) {
  combatStructure.push([chapter.chapter_id, event.event_id, choice.choice_id, choice.effects ?? [], choice.next_event_id, choice.resolution_mode ?? null]);
  if (!exactT007.has(choice.choice_id)) nonTargetCombatCopy.push([chapter.chapter_id, event.event_id, choice.choice_id, choice.label, choice.preview, choice.gain_label ?? "", choice.cost_label ?? "", choice.risk_label ?? "", choice.intent_tags ?? []]);
}
choiceCopyTest.nextRaw = replaceExact(choiceCopyTest.nextRaw, "d78a47a2fd752c4e5335e3c37be9a3abc78a0070949c0bdeec79dfa30b592930", sha256(Buffer.from(JSON.stringify(nonTargetCombatCopy), "utf8")), "choice-copy-nontarget-post-t008");
choiceCopyTest.nextRaw = replaceExact(choiceCopyTest.nextRaw, "07a99e97945da0d02d1268af39b1c7d4c4945f74b1d89d88aca0d63bf06e707d", sha256(Buffer.from(JSON.stringify(combatStructure), "utf8")), "choice-copy-structure-post-t008");

const testSource = `import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildPart1ResultReceipt } from "../apps/part1/src/utils/resultReceipt";

const chapterIds = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const pack = JSON.parse(readFileSync("public/runtime-content/game-content-pack.json", "utf8"));
let groups = 0;
let choices = 0;

for (const chapterId of chapterIds) {
  const source = JSON.parse(readFileSync(\`private/content/data/chapters/\${chapterId.toLowerCase()}.json\`, "utf8"));
  const runtime = pack.chapters[chapterId];
  const sourceChoice = new Map(source.events.flatMap((event: any) => event.choices ?? []).map((choice: any) => [choice.choice_id, choice]));
  for (const event of runtime.events) {
    const byNext = new Map<string, any[]>();
    for (const choice of event.choices ?? []) {
      if (!choice.next_event_id) continue;
      byNext.set(choice.next_event_id, [...(byNext.get(choice.next_event_id) ?? []), choice]);
    }
    for (const grouped of byNext.values()) {
      if (grouped.length <= 1) continue;
      groups += 1;
      choices += grouped.length;
      const texts = grouped.map((choice) => String(choice.consequence_text ?? "").trim());
      assert.ok(texts.every((text) => text.length >= 12), event.event_id + " missing readback");
      assert.equal(new Set(texts).size, texts.length, event.event_id + " duplicate readback");
      for (const choice of grouped) assert.equal(JSON.stringify(sourceChoice.get(choice.choice_id)), JSON.stringify(choice), choice.choice_id + " source/runtime drift");
    }
  }
}

assert.equal(groups, 27);
assert.equal(choices, 54);

const bossCases = [
  ["CH01", { ch01_boss_route_direct: true }, /스피커를 끊어/u],
  ["CH01", { ch01_boss_route_live: true }, /방송을 유지/u],
  ["CH02", { ch02_gate_opened: true }, /수문을 열어/u],
  ["CH02", { ch02_gate_closed: true }, /수문을 닫아/u],
  ["CH03", { ch03_boss_route_lens: true }, /바로 회수/u],
  ["CH03", { ch03_boss_route_people: true }, /사람을 먼저/u],
  ["CH04", { ch04_boss_route_stop: true }, /선별 공식을 함께 멈췄/u],
  ["CH04", { ch04_boss_route_keep_line: true }, /물류 우선/u],
  ["CH05", { ch05_core_preserved: true }, /코어를 보존/u],
  ["CH05", { ch05_core_damaged: true }, /숨은 증거/u],
] as const;
for (const [chapterId, flags, expected] of bossCases) {
  const rows = buildPart1ResultReceipt({ chapterId, flags, stats: {}, completedEvents: [] });
  assert.equal(rows.length, 3);
  assert.match(rows[2].text, expected);
}

const people = pack.chapters.CH03.events.find((event: any) => event.event_id === "EV_CH03_BOSS_GARDEN").choices.find((choice: any) => choice.choice_id === "ch03_boss_garden_people");
assert.match(people.label, /사람부터.*렌즈를 회수/u);
assert.match(people.preview, /렌즈와 데이터 키 파편도 확보/u);

console.log("[part1-consequence-readback] PASS same-next=27 choices=54 distinct=54 source-runtime=54/54 boss-callbacks=5x2 receipt-rows=3");
`;

const testPath = resolve(ROOT, TEST_RELATIVE);
if (existsSync(testPath)) throw new Error(`created_target_already_exists:${TEST_RELATIVE}`);

const changed = sources.filter((entry) => entry.raw !== entry.nextRaw);
if (changed.length !== TARGETS.length) throw new Error(`unexpected_changed_file_count:${changed.length}`);
if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-consequence-readback");

let backupDir = null;
if (APPLY) {
  backupDir = join(BACKUP_ROOT, attemptId());
  mkdirSync(backupDir, { recursive: true });
  const files = [];
  for (const entry of changed) {
    const backup = join(backupDir, "files", ...entry.relative.split("/"));
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(entry.path, backup);
    const backupSha256 = sha256(readFileSync(backup));
    if (backupSha256 !== entry.sha256) throw new Error(`backup_hash_mismatch:${entry.relative}`);
    files.push({ relative: entry.relative, operation: "modify", bytes: readFileSync(entry.path).byteLength, source: entry.path, backup, beforeSha256: entry.sha256, backupSha256 });
  }
  files.push({ relative: TEST_RELATIVE, operation: "create", bytes: 0, source: testPath, backup: null, beforeSha256: null, backupSha256: null });
  writeFileSync(join(backupDir, "manifest.prechange.json"), canonical({ schema: "donggrol.p1_consequence_readback.v1", status: "backed-up-prechange", sameNextGroups: 26, choices: expectedChoiceIds, files }), "utf8");
  for (const entry of changed) writeFileSync(entry.path, entry.nextRaw, "utf8");
  writeFileSync(testPath, testSource, "utf8");
  for (const file of files) file.afterSha256 = sha256(readFileSync(file.source));
  writeFileSync(join(backupDir, "manifest.json"), canonical({ schema: "donggrol.p1_consequence_readback.v1", status: "applied", sameNextGroups: 26, choices: expectedChoiceIds, files }), "utf8");
}

console.log(JSON.stringify({
  schema: "donggrol.p1_consequence_readback.v1",
  mode: APPLY ? "apply" : "plan",
  pass: true,
  sameNextGroups: groups.length,
  consequenceChoices: expectedChoiceIds.length,
  bossCallbacks: 5,
  exactModifyCount: changed.length,
  exactCreateCount: 1,
  exactModifyBytes: changed.reduce((sum, entry) => sum + Buffer.byteLength(entry.raw), 0),
  sourceRuntimeSync: "52/52",
  changedFiles: [...changed.map((entry) => ({ relative: entry.relative, operation: "modify", beforeSha256: entry.sha256, afterSha256: sha256(Buffer.from(entry.nextRaw, "utf8")) })), { relative: TEST_RELATIVE, operation: "create", beforeSha256: null, afterSha256: sha256(Buffer.from(testSource, "utf8")) }],
  backupDir,
}, null, 2));
