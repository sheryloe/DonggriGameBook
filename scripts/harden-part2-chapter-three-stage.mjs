import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const CHAPTER_DIR = path.join(ROOT, "private", "content", "data", "chapters");
const CHAPTER_IDS = ["CH06", "CH07", "CH08", "CH09", "CH10"];
const CRITICAL_AD_MARKER = "toss_ad_blackout";

const BASELINE = Object.freeze({
  CH06: {
    source_sha256: "ff803d4563e2e0c40599b96634e2470d4d966d40348ce1bd00852d2fcf1ee972",
    hardened_source_sha256: "af9cacb6afc738966c193affe93f697faee8bc80b03f8e58edf8f17fa0ac0a41",
    identity_sha256: "b8c74473ec6a684c12133c0d6e67dd254f83a4fba97d8d01ecc22b1bc4c9484f",
    gameplay_sha256: "99f756e82ee281a4ebe28f6b4b1047a3bd2ddd13f21e2255f12ec2b850a8a201"
  },
  CH07: {
    source_sha256: "a7b65aae877540c7eeb420fb5bb383ae853ebaec2b5b40f72a39955ca221c8b5",
    hardened_source_sha256: "9491196cb0e3a694288167c7a7afc8eb1922e045d39311c73cba4b48db2cd56c",
    identity_sha256: "de11d10ad60eb17c4e81ee48b7997af7108cdce58dab3a52997c9996df234b3b",
    gameplay_sha256: "f210e1421ce90d9f7b44aaf442e3e82e6799f014d0afae9f21ef0d543daf2e5b"
  },
  CH08: {
    source_sha256: "145e019d459de18220ec7d6da69ed271f7bea6faa23bb68cf99a2b58943197f0",
    hardened_source_sha256: "de8c5a2fca2ab2c7e6ac3782cbce6173311afabc54d035e867b2ef6bea67428c",
    identity_sha256: "2a752932207da528160b6ec273901b4dff8ecd220d211914d0d9e041657d061e",
    gameplay_sha256: "87b524e22dddd9b761c64d9ed3d241f35f5020aa9991e7a05addf7dfe4384fdf"
  },
  CH09: {
    source_sha256: "97c85b49e44397ca6e26896120c82ece29caea32ded566f374c8c546d80cefec",
    hardened_source_sha256: "ee591470d6096584c9144425c07d27da438fed19edd1abead8f9cc4b8888ec2f",
    identity_sha256: "febd9386fd0aebe199f460b8847c83bfae1a5f48e97e59b4e2dbc722599e7e99",
    gameplay_sha256: "42939e4fd22ff5a89546d85d9d6ff6177e38911bc4c9a91046c74569e437d7b0"
  },
  CH10: {
    source_sha256: "5cbfc1e34fa0f00aa06932943080401c3baa584a52e1e366f8acacd02757164d",
    hardened_source_sha256: "1fe1b0a58c6daa527048559334c524fe9492efe4a98f1cf697dc7c13d10d378d",
    identity_sha256: "219597dd33ff02c0f5c9566e39d6ff01f6359f7dae52a19d95be98c714cd62b6",
    gameplay_sha256: "d3ab21bfa3be8261d7137db5284f6f6f758249f3d8481596bb1d01bc69d81b68"
  }
});

function stage(beat, label, sceneId, title, summary, tensionAxis) {
  return { scene_id: sceneId, beat, label, title, summary, tension_axis: tensionAxis };
}

const CONTRACT = Object.freeze({
  CH06: {
    stages: [
      stage(
        "hook",
        "1단계 · 경보와 첫 검문",
        "EV_CH06_ENTRY",
        "누구의 기록을 관문에 거는가",
        "침수 경보가 한 칸씩 관문을 닫는 동안 P1의 기록을 공식선·증언선·우회선 중 어디에 걸지 결정한다.",
        ["침수 시계", "기록과 사람", "첫 통과 영수증"]
      ),
      stage(
        "decision",
        "2단계 · 압력의 이동",
        "EV_CH06_APPROACH",
        "낮춘 압력은 다른 줄로 흐른다",
        "대기열과 침수 중 하나를 낮추거나 이름을 더 남기는 대신 다른 압력을 떠안아 관문 앵커의 조건을 만든다.",
        ["대기열", "침수", "등록 책임"]
      ),
      stage(
        "payoff",
        "3단계 · 통과와 탈락의 명단",
        "EV_CH06_RESULT",
        "살린 줄과 남긴 얼굴을 함께 넘긴다",
        "13개 retention 계약을 보존한 채 어느 노선을 살렸고 누구를 관문 밖에 남겼는지 결과 영수증으로 회수한다.",
        ["노선 결산", "남겨진 사람", "CH07 이월"]
      )
    ],
    critical_events: [
      "EV_CH06_ENTRY",
      "EV_CH06_APPROACH",
      "EV_CH06_APPROACH_QUEUE",
      "EV_CH06_APPROACH_FLOOD",
      "EV_CH06_APPROACH_REGISTER",
      "EV_CH06_ANCHOR",
      "EV_CH06_BOSS",
      "EV_CH06_RESULT",
      "EV_CH06_RESULT_OFFICIAL",
      "EV_CH06_RESULT_BROKER",
      "EV_CH06_RESULT_WITNESS"
    ]
  },
  CH07: {
    stages: [
      stage(
        "hook",
        "1단계 · 붉은 추적등",
        "EV_CH07_ENTRY",
        "회랑이 먼저 달리기 시작한다",
        "붉은 경광등과 찢긴 대기 명단이 추격의 박자를 만들고, 늦게 움직일수록 닫힐 출구를 먼저 보여 준다.",
        ["경광등 박자", "추적 압력", "대기 명단"]
      ),
      stage(
        "decision",
        "2단계 · 은폐 또는 질주",
        "EV_CH07_APPROACH",
        "지금 바꾼 추적 수치가 결전 문을 고른다",
        "셔터로 발소리를 끊어 추적을 낮출지, 도장을 건지기 위해 질주하며 추적을 높일지 수치를 보며 결정한다.",
        ["추적 지수", "대기열 비용", "도장 확보"]
      ),
      stage(
        "payoff",
        "3단계 · 닫힌 회랑의 영수증",
        "EV_CH07_RESULT",
        "통제 돌파와 추적 증언의 대가",
        "보스에서 읽은 추적 임계값을 명단·호송·증언 결과로 회수하고 벽에 남은 얼굴을 CH08의 첫 문장으로 넘긴다.",
        ["보스 임계값", "노선 영수증", "남겨진 이름"]
      )
    ],
    critical_events: [
      "EV_CH07_ENTRY",
      "EV_CH07_APPROACH",
      "EV_CH07_BOSS",
      "EV_CH07_RESULT",
      "EV_CH07_RESULT_OFFICIAL",
      "EV_CH07_RESULT_BROKER",
      "EV_CH07_RESULT_WITNESS"
    ]
  },
  CH08: {
    stages: [
      stage(
        "hook",
        "1단계 · 죽은 행정의 판정",
        "EV_CH08_ENTRY",
        "빈 통제실이 사람을 계속 반송한다",
        "사라진 관리자 대신 프린터와 인장이 통과·반송·폐기를 반복하며 장부와 위조 패스의 위험을 예고한다.",
        ["자동 판정", "배제된 이름", "증거 무결성"]
      ),
      stage(
        "decision",
        "2단계 · 복구 불가 조사",
        "EV_CH08_FIELD_HUB",
        "원본·공개·통로 중 무엇을 영영 포기할까",
        "장부 봉인 또는 훼손, 위조 패스 유지 또는 소각을 한 번만 실행하고 되돌릴 수 없는 조사 상태를 고정한다.",
        ["장부 훼손", "패스 소각", "현장 행동"]
      ),
      stage(
        "payoff",
        "3단계 · 찢긴 장부와 탄 통로",
        "EV_CH08_RESULT",
        "살린 이름과 끊긴 연결선을 함께 읽는다",
        "장부를 찢어 즉시 공개한 대가와 위조 패스 원판을 태워 추적을 끊은 대가를 결과 장면에서 명시하고 항만 계약으로 넘긴다.",
        ["훼손 상태 회수", "소각 상태 회수", "CH09 이월"]
      )
    ],
    critical_events: [
      "EV_CH08_ENTRY",
      "EV_CH08_FIELD_HUB",
      "EV_CH08_ACTION_A",
      "EV_CH08_ACTION_B",
      "EV_CH08_BOSS",
      "EV_CH08_RESULT",
      "EV_CH08_RESULT_OFFICIAL",
      "EV_CH08_RESULT_BROKER",
      "EV_CH08_RESULT_WITNESS"
    ]
  },
  CH09: {
    stages: [
      stage(
        "hook",
        "1단계 · 연기와 좌석",
        "EV_CH09_ENTRY",
        "한쪽을 열면 다른 쪽이 보이지 않는다",
        "연기·좌석·보급이 동시에 압박하는 저장고에서 이소란의 호흡으로 선택의 손실을 먼저 체감시킨다.",
        ["연기 농도", "승선 여력", "보급 우선순위"]
      ),
      stage(
        "decision",
        "2단계 · 팬 또는 좌석문",
        "EV_CH09_APPROACH",
        "연기를 뺄지 사람을 더 태울지",
        "팬을 돌려 연기를 낮추며 줄을 멈출지, 좌석문을 열어 승선 여력을 늘리며 연기를 키울지 실제 수치로 결정한다.",
        ["배출 팬", "열린 좌석문", "상호 비용"]
      ),
      stage(
        "payoff",
        "3단계 · 저장고의 배송표",
        "EV_CH09_RESULT",
        "빠진 연기와 열린 좌석의 대가를 읽는다",
        "팬과 좌석문 선택이 남긴 연기 농도·승선 여력·멈춘 줄을 결과 장면과 수치 위젯으로 회수한다.",
        ["상태 수치 회수", "남겨진 사람", "CH10 배송표"]
      )
    ],
    critical_events: [
      "EV_CH09_ENTRY",
      "EV_CH09_APPROACH",
      "EV_CH09_ANCHOR",
      "EV_CH09_BOSS",
      "EV_CH09_RESULT",
      "EV_CH09_RESULT_OFFICIAL",
      "EV_CH09_RESULT_BROKER",
      "EV_CH09_RESULT_WITNESS"
    ]
  },
  CH10: {
    stages: [
      stage(
        "hook",
        "1단계 · 침하 항만의 청구서",
        "EV_CH10_ENTRY",
        "세 챕터의 영수증이 한 부두에 겹친다",
        "CH07 질서·우회·증언표, CH08 장부·패스·사본, CH09 좌석·보급·배출 로그가 항만의 첫 판정 근거가 된다.",
        ["누적 영수증", "침하 시계", "승선 명단"]
      ),
      stage(
        "decision",
        "2단계 · 마지막 노선 잠금",
        "EV_CH10_ROUTE",
        "공식 호각·우회 송신·증언 녹음",
        "공식선·브로커선·증언선 중 하나를 고르고 이전 챕터의 영수증이 실제 결말 조건으로 이어지는 노선을 잠근다.",
        ["노선 잠금", "영수증 조건", "배제 책임"]
      ),
      stage(
        "payoff",
        "3단계 · 다섯 결말의 문턱",
        "EV_CH10_RESULT",
        "살아남은 기준과 남겨진 얼굴을 봉인한다",
        "기존 다섯 ending ID와 순서를 보존하며 공식·우회·증언 영수증의 충족 여부가 어떤 항만 결말을 여는지 회수한다.",
        ["다섯 결말", "누적 조건", "남겨진 사람"]
      )
    ],
    critical_events: [
      "EV_CH10_ENTRY",
      "EV_CH10_ROUTE",
      "EV_CH10_ROUTE_OFFICIAL",
      "EV_CH10_ROUTE_BROKER",
      "EV_CH10_ROUTE_WITNESS",
      "EV_CH10_BOSS",
      "EV_CH10_RESULT",
      "EV_CH10_RESULT_OFFICIAL",
      "EV_CH10_RESULT_BROKER",
      "EV_CH10_RESULT_WITNESS"
    ]
  }
});

function sha256(value) {
  const input = Buffer.isBuffer(value) || typeof value === "string" ? value : JSON.stringify(value);
  return crypto.createHash("sha256").update(input).digest("hex");
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function identityProjection(chapter) {
  return {
    chapter_id: chapter.chapter_id,
    entry_node_id: chapter.entry_node_id,
    exit_node_ids: chapter.exit_node_ids,
    boss_event_id: chapter.boss_event_id,
    ending_ids: (chapter.ending_matrix ?? []).map((ending) => ending.ending_id),
    node_order: (chapter.nodes ?? []).map((node) => node.node_id),
    node_event_order: (chapter.nodes ?? []).map((node) => ({ node_id: node.node_id, event_ids: node.event_ids ?? [] })),
    event_order: (chapter.events ?? []).map((event) => event.event_id),
    choice_order: (chapter.events ?? []).map((event) => ({
      event_id: event.event_id,
      choices: (event.choices ?? []).map((choice) => ({ choice_id: choice.choice_id, next_event_id: choice.next_event_id }))
    })),
    scene_block_ids: (chapter.events ?? []).map((event) => ({
      event_id: event.event_id,
      blocks: (event.text?.scene_blocks ?? []).map((block) => ({
        block_id: block.block_id,
        speaker_id: block.speaker_id ?? null
      }))
    }))
  };
}

function gameplayProjection(chapter) {
  return {
    chapter_id: chapter.chapter_id,
    entry_node_id: chapter.entry_node_id,
    exit_node_ids: chapter.exit_node_ids,
    recommended_level: chapter.recommended_level,
    estimated_first_run_minutes: chapter.estimated_first_run_minutes,
    field_action_budget: chapter.field_action_budget,
    carryover_keys: chapter.carryover_keys ?? [],
    repeatable_scavenging_events: chapter.repeatable_scavenging_events ?? [],
    demo_route: chapter.demo_route,
    ui_profile: chapter.ui_profile,
    objectives: chapter.objectives ?? [],
    quest_tracks: chapter.quest_tracks ?? [],
    nodes: chapter.nodes ?? [],
    events: (chapter.events ?? []).map((event) => ({
      event_id: event.event_id,
      event_type: event.event_type,
      node_id: event.node_id,
      repeatable: event.repeatable,
      once_per_run: event.once_per_run,
      priority: event.priority,
      conditions: event.conditions ?? [],
      npc_ids: event.npc_ids ?? [],
      loot_table_ids: event.loot_table_ids ?? [],
      choices: (event.choices ?? []).map((choice) => ({
        choice_id: choice.choice_id,
        conditions: choice.conditions ?? [],
        effects: choice.effects ?? [],
        next_event_id: choice.next_event_id
      })),
      on_enter_effects: event.on_enter_effects ?? [],
      on_complete_effects: event.on_complete_effects ?? [],
      combat: event.combat ?? null,
      next_event_id: event.next_event_id ?? null,
      fail_event_id: event.fail_event_id ?? null
    })),
    boss_event_id: chapter.boss_event_id,
    ending_matrix: chapter.ending_matrix ?? []
  };
}

function findEvent(chapter, eventId) {
  const event = chapter.events?.find((entry) => entry.event_id === eventId);
  if (!event) throw new Error(`${chapter.chapter_id}: missing event ${eventId}`);
  return event;
}

function sameValue(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

function setValue(target, key, value, changes, label) {
  if (sameValue(target[key], value)) return;
  target[key] = clone(value);
  changes.push(label);
}

function appendUnique(target, value, changes, label) {
  if (target.includes(value)) return;
  target.push(value);
  changes.push(label);
}

function appendSentence(target, key, sentence, changes, label) {
  const current = String(target[key] ?? "").trim();
  if (current.includes(sentence)) return;
  target[key] = `${current}${current ? " " : ""}${sentence}`;
  changes.push(label);
}

function appendBodyLine(event, line, changes) {
  event.text.body ??= [];
  appendUnique(event.text.body, line, changes, `${event.event_id}.text.body`);
}

function appendLastNarrationLine(event, line, changes) {
  const blocks = event.text?.scene_blocks ?? [];
  const block = [...blocks].reverse().find((entry) => entry.kind === "narration");
  if (!block) throw new Error(`${event.event_id}: payoff narration block is required`);
  block.lines ??= [];
  appendUnique(block.lines, line, changes, `${event.event_id}.${block.block_id}.lines`);
}

function addWidget(event, widgetId, changes) {
  if (!event.presentation || !Array.isArray(event.presentation.widget_overrides)) {
    throw new Error(`${event.event_id}: presentation.widget_overrides is required`);
  }
  appendUnique(event.presentation.widget_overrides, widgetId, changes, `${event.event_id}.widget:${widgetId}`);
}

function assertFrozenGameplay(chapterId, chapter, phase) {
  const identity = sha256(identityProjection(chapter));
  const gameplay = sha256(gameplayProjection(chapter));
  if (identity !== BASELINE[chapterId].identity_sha256) {
    throw new Error(`${chapterId}: ${phase} identity drift expected=${BASELINE[chapterId].identity_sha256} actual=${identity}`);
  }
  if (gameplay !== BASELINE[chapterId].gameplay_sha256) {
    throw new Error(`${chapterId}: ${phase} gameplay drift expected=${BASELINE[chapterId].gameplay_sha256} actual=${gameplay}`);
  }
  return { identity_sha256: identity, gameplay_sha256: gameplay };
}

function applyContract(chapterId, original) {
  const chapter = clone(original);
  const config = CONTRACT[chapterId];
  const changes = [];
  if (!chapter.chapter_cinematic || typeof chapter.chapter_cinematic !== "object") {
    throw new Error(`${chapterId}: chapter_cinematic is required`);
  }
  setValue(chapter.chapter_cinematic, "beats", config.stages, changes, `${chapterId}.chapter_cinematic.beats`);

  for (const eventId of config.critical_events) {
    addWidget(findEvent(chapter, eventId), CRITICAL_AD_MARKER, changes);
  }

  if (chapterId === "CH07") {
    addWidget(findEvent(chapter, "EV_CH07_APPROACH"), "pursuit_meter", changes);
    addWidget(findEvent(chapter, "EV_CH07_BOSS"), "pursuit_meter", changes);
  }

  if (chapterId === "CH08") {
    const result = findEvent(chapter, "EV_CH08_RESULT");
    appendBodyLine(
      result,
      "장부를 찢었다면 배제된 이름은 즉시 공개됐지만 책임자 연결선은 끊겼고, 위조 패스 원판을 태웠다면 추적은 멎었지만 구조 통로는 다시 열 수 없게 됐다.",
      changes
    );
    appendLastNarrationLine(
      result,
      "찢긴 장부와 재가 된 위조 패스 원판이, 살린 이름과 영영 닫힌 통로를 한 장면에 함께 남겼다.",
      changes
    );
    appendSentence(
      result.text,
      "carry_line",
      "찢긴 장부와 소각된 위조 패스의 대가는 항만 판정까지 복구되지 않는다.",
      changes,
      "EV_CH08_RESULT.text.carry_line"
    );
    for (const eventId of [
      "EV_CH08_BOSS",
      "EV_CH08_RESULT",
      "EV_CH08_RESULT_OFFICIAL",
      "EV_CH08_RESULT_BROKER",
      "EV_CH08_RESULT_WITNESS"
    ]) {
      addWidget(findEvent(chapter, eventId), "smoke_density", changes);
    }
  }

  if (chapterId === "CH09") {
    const result = findEvent(chapter, "EV_CH09_RESULT");
    appendBodyLine(
      result,
      "배출 팬을 돌렸다면 연기는 빠졌지만 멈춘 앞줄이 늘었고, 좌석문을 열었다면 승선 여력은 늘었지만 더 짙은 연기가 항만으로 넘어갔다.",
      changes
    );
    appendLastNarrationLine(
      result,
      "돌아가는 배출 팬과 열린 좌석문이 각각 멈춘 줄과 짙어진 연기를 결과 영수증처럼 남겼다.",
      changes
    );
    appendSentence(
      result.text,
      "carry_line",
      "빠진 연기와 열린 좌석의 수치·인명 대가는 CH10 배송표에 그대로 남는다.",
      changes,
      "EV_CH09_RESULT.text.carry_line"
    );
    for (const eventId of [
      "EV_CH09_BOSS",
      "EV_CH09_RESULT",
      "EV_CH09_RESULT_OFFICIAL",
      "EV_CH09_RESULT_BROKER",
      "EV_CH09_RESULT_WITNESS"
    ]) {
      const event = findEvent(chapter, eventId);
      addWidget(event, "smoke_density", changes);
      addWidget(event, "boarding_capacity", changes);
    }
  }

  return { chapter, changes };
}

function main() {
  const dryRun = process.argv.includes("--dry-run");
  const rows = [];
  const pendingWrites = [];

  for (const chapterId of CHAPTER_IDS) {
    const filePath = path.join(CHAPTER_DIR, `${chapterId.toLowerCase()}.json`);
    const beforeBody = fs.readFileSync(filePath);
    const beforeSourceHash = sha256(beforeBody);
    if (![BASELINE[chapterId].source_sha256, BASELINE[chapterId].hardened_source_sha256].includes(beforeSourceHash)) {
      throw new Error(
        `${chapterId}: source drift outside frozen pre/post hashes actual=${beforeSourceHash}`
      );
    }
    const original = JSON.parse(beforeBody.toString("utf8").replace(/^\uFEFF/u, ""));
    const beforeInvariant = assertFrozenGameplay(chapterId, original, "before");
    const { chapter, changes } = applyContract(chapterId, original);
    const afterInvariant = assertFrozenGameplay(chapterId, chapter, "after");
    const afterBody = Buffer.from(`${JSON.stringify(chapter, null, 2)}\n`, "utf8");
    const afterSourceHash = sha256(afterBody);
    if (afterSourceHash !== BASELINE[chapterId].hardened_source_sha256) {
      throw new Error(
        `${chapterId}: hardened source hash mismatch expected=${BASELINE[chapterId].hardened_source_sha256} actual=${afterSourceHash}`
      );
    }
    const changed = !beforeBody.equals(afterBody);
    if (changed && !dryRun) pendingWrites.push({ filePath, body: afterBody });
    rows.push({
      chapter_id: chapterId,
      path: path.relative(ROOT, filePath).replaceAll("\\", "/"),
      changed,
      change_count: changes.length,
      changes,
      before: { bytes: beforeBody.byteLength, sha256: beforeSourceHash, ...beforeInvariant },
      after: { bytes: afterBody.byteLength, sha256: afterSourceHash, ...afterInvariant }
    });
  }

  for (const pending of pendingWrites) fs.writeFileSync(pending.filePath, pending.body);
  process.stdout.write(`${JSON.stringify({
    schema: "donggrol.part2.chapter_three_stage_hardener_result.v1",
    task_id: "T-113",
    dry_run: dryRun,
    changed_chapters: rows.filter((row) => row.changed).length,
    changed_fields: rows.reduce((sum, row) => sum + row.change_count, 0),
    identity_and_gameplay_preserved: rows.every((row) =>
      row.before.identity_sha256 === row.after.identity_sha256 &&
      row.before.gameplay_sha256 === row.after.gameplay_sha256
    ),
    rows,
    excluded: [
      "event/choice ids and order",
      "requirements/conditions/effects/rewards",
      "P2 ending ids and order",
      "CH10 route media without separately approved keys",
      "audio generation",
      "human evidence",
      "score/GO",
      "package/lock",
      "bundle/dist/AIT",
      "git/deploy/delete"
    ]
  }, null, 2)}\n`);
}

try {
  main();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  process.exitCode = 1;
}
