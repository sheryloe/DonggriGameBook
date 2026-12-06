import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const REPORT_JSON = path.join(ROOT, "docs", "ops", "PART2_CHAPTER_THREE_STAGE_AUDIT.json");
const REPORT_MD = path.join(ROOT, "docs", "ops", "PART2_CHAPTER_THREE_STAGE_AUDIT.md");
const PART1_AUDIT = path.join(ROOT, "docs", "ops", "PART1_TOSS_THREE_STAGE_AUDIT.json");
const RUNTIME_PACK = path.join(ROOT, "public", "runtime-content", "game-content-pack.json");
const AUDIO_MANIFEST = path.join(ROOT, "public", "runtime-content", "part2-4-audio-manifest.json");
const STAGE_VOICE = path.join(ROOT, "public", "runtime-content", "part2-stage-voice-cues.json");
const MEDIA_PACK = path.join(ROOT, "public", "runtime-content", "media-pack.json");
const ART_OVERRIDES = path.join(ROOT, "packages", "app-runtime", "src", "assets", "runtimeArtOverrides.json");
const TOSS_SURFACE = path.join(ROOT, "packages", "app-runtime", "src", "toss", "surfaceState.ts");
const APP_RUNTIME = path.join(ROOT, "packages", "app-runtime", "src", "App.tsx");
const TOSS_CONSUMER = path.join(ROOT, "apps", "toss", "src", "tossContracts.ts");

const CHAPTER_IDS = ["CH06", "CH07", "CH08", "CH09", "CH10"];
const CRITICAL_AD_MARKER = "toss_ad_blackout";
const AUTHORED_BLACKOUT_SOURCE_PATTERN =
  /currentEventForReveal\?\.presentation\?\.widget_overrides\?\.includes\(\s*["']toss_ad_blackout["']\s*,?\s*\)/u;
const TOSS_CONSUMER_BLACKOUT_LINE_PATTERN =
  /^[ \t]*!value\.is_ad_blackout\s*&&\r?\n/mu;

const BASELINE = {
  CH06: {
    source_sha256: "e01b56b92df8b411004ed6f9f2e4a4695d16f53f2654e78527c1358aa41aac39",
    identity_sha256: "1d87343e24166303037dca167a02bf54301d7febcbef1c91e8001f0f92c74de8",
    gameplay_sha256: "99f756e82ee281a4ebe28f6b4b1047a3bd2ddd13f21e2255f12ec2b850a8a201"
  },
  CH07: {
    source_sha256: "a7b65aae877540c7eeb420fb5bb383ae853ebaec2b5b40f72a39955ca221c8b5",
    identity_sha256: "de11d10ad60eb17c4e81ee48b7997af7108cdce58dab3a52997c9996df234b3b",
    gameplay_sha256: "f210e1421ce90d9f7b44aaf442e3e82e6799f014d0afae9f21ef0d543daf2e5b"
  },
  CH08: {
    source_sha256: "9e78d7f6ee3c419f087c55e681160ec6f5dea4326b4e9324a7347187fd801833",
    identity_sha256: "798ebc2ee2010aacbbce71ed3a969f702178dafa9737e683a5adf8496ac50c85",
    gameplay_sha256: "87b524e22dddd9b761c64d9ed3d241f35f5020aa9991e7a05addf7dfe4384fdf"
  },
  CH09: {
    source_sha256: "97c85b49e44397ca6e26896120c82ece29caea32ded566f374c8c546d80cefec",
    identity_sha256: "febd9386fd0aebe199f460b8847c83bfae1a5f48e97e59b4e2dbc722599e7e99",
    gameplay_sha256: "42939e4fd22ff5a89546d85d9d6ff6177e38911bc4c9a91046c74569e437d7b0"
  },
  CH10: {
    source_sha256: "177464f92c3bde2408834164a5e62e20188f165a87a0540a37f3ea1c7bc550ba",
    identity_sha256: "dcfb529ec1b2dab106f088c646ef689e49e00bacb75013a9aa674e63690a6121",
    gameplay_sha256: "d3ab21bfa3be8261d7137db5284f6f6f758249f3d8481596bb1d01bc69d81b68"
  }
};

const THREE_STAGE_CONTRACT = {
  CH06: {
    title: "하강 관문",
    direction: "검증된 13항 retention 구조를 그대로 두고 3단계 표지만 덧씌운다.",
    stages: [
      { beat: "hook", scene_id: "EV_CH06_ENTRY", label: "관문 경보와 등록 충돌" },
      { beat: "decision", scene_id: "EV_CH06_APPROACH", label: "대기열·침수·등록 중 압력을 고른다" },
      { beat: "payoff", scene_id: "EV_CH06_RESULT", label: "선택한 줄의 사람과 비용을 회수한다" }
    ],
    critical_events: {
      hook: ["EV_CH06_ENTRY"],
      decision: [
        "EV_CH06_APPROACH",
        "EV_CH06_APPROACH_QUEUE",
        "EV_CH06_APPROACH_FLOOD",
        "EV_CH06_APPROACH_REGISTER",
        "EV_CH06_ANCHOR"
      ],
      payoff: [
        "EV_CH06_BOSS",
        "EV_CH06_RESULT",
        "EV_CH06_RESULT_OFFICIAL",
        "EV_CH06_RESULT_BROKER",
        "EV_CH06_RESULT_WITNESS"
      ]
    }
  },
  CH07: {
    title: "적색 회랑",
    direction: "추격 meter의 증감을 장면 박자와 보스 임계치에 보이게 연결한다.",
    stages: [
      { beat: "hook", scene_id: "EV_CH07_ENTRY", label: "경광등 네 번 전 추격 압박" },
      { beat: "decision", scene_id: "EV_CH07_APPROACH", label: "은폐와 질주의 박자를 고른다" },
      { beat: "payoff", scene_id: "EV_CH07_RESULT", label: "통제 돌파와 기록 탈출의 비용을 회수한다" }
    ],
    critical_events: {
      hook: ["EV_CH07_ENTRY"],
      decision: ["EV_CH07_APPROACH"],
      payoff: [
        "EV_CH07_BOSS",
        "EV_CH07_RESULT",
        "EV_CH07_RESULT_OFFICIAL",
        "EV_CH07_RESULT_BROKER",
        "EV_CH07_RESULT_WITNESS"
      ]
    }
  },
  CH08: {
    title: "봉쇄선의 방",
    direction: "장부 훼손과 위조 패스 상태를 복구 불가 조사 상태로 남기고 결과에서 정확히 호명한다.",
    stages: [
      { beat: "hook", scene_id: "EV_CH08_ENTRY", label: "죽은 행정과 복구 불가 선택 예고" },
      { beat: "decision", scene_id: "EV_CH08_FIELD_HUB", label: "장부 원본과 위조 패스 상태를 확정한다" },
      { beat: "payoff", scene_id: "EV_CH08_RESULT", label: "깨끗한 접근과 훼손 접근의 책임을 회수한다" }
    ],
    critical_events: {
      hook: ["EV_CH08_ENTRY"],
      decision: ["EV_CH08_FIELD_HUB", "EV_CH08_ACTION_A", "EV_CH08_ACTION_B"],
      payoff: [
        "EV_CH08_BOSS",
        "EV_CH08_RESULT",
        "EV_CH08_RESULT_OFFICIAL",
        "EV_CH08_RESULT_BROKER",
        "EV_CH08_RESULT_WITNESS"
      ]
    }
  },
  CH09: {
    title: "연기 저장고",
    direction: "이소란의 짧은 현장 대사, 환기 밸브 상태, 결과 영수증을 한 호흡으로 연결한다.",
    stages: [
      { beat: "hook", scene_id: "EV_CH09_ENTRY", label: "연기·좌석·보급의 동시 압박" },
      { beat: "decision", scene_id: "EV_CH09_APPROACH", label: "환기와 승선 여력 중 하나를 고른다" },
      { beat: "payoff", scene_id: "EV_CH09_RESULT", label: "누가 탔고 무엇이 남았는지 배송표로 회수한다" }
    ],
    critical_events: {
      hook: ["EV_CH09_ENTRY"],
      decision: ["EV_CH09_APPROACH", "EV_CH09_ANCHOR"],
      payoff: [
        "EV_CH09_BOSS",
        "EV_CH09_RESULT",
        "EV_CH09_RESULT_OFFICIAL",
        "EV_CH09_RESULT_BROKER",
        "EV_CH09_RESULT_WITNESS"
      ]
    }
  },
  CH10: {
    title: "침하 항만",
    direction: "order·broker·witness 영수증을 다섯 결말에 회수하고 노선별 결과 미디어를 분리한다.",
    stages: [
      { beat: "hook", scene_id: "EV_CH10_ENTRY", label: "CH07~09 영수증을 항만 제어판에 겹친다" },
      { beat: "decision", scene_id: "EV_CH10_ROUTE", label: "공개 질서·계약선·증언선을 잠근다" },
      { beat: "payoff", scene_id: "EV_CH10_RESULT", label: "다섯 결말과 남겨진 사람을 회수한다" }
    ],
    critical_events: {
      hook: ["EV_CH10_ENTRY"],
      decision: [
        "EV_CH10_ROUTE",
        "EV_CH10_ROUTE_OFFICIAL",
        "EV_CH10_ROUTE_BROKER",
        "EV_CH10_ROUTE_WITNESS"
      ],
      payoff: [
        "EV_CH10_BOSS",
        "EV_CH10_RESULT",
        "EV_CH10_RESULT_OFFICIAL",
        "EV_CH10_RESULT_BROKER",
        "EV_CH10_RESULT_WITNESS"
      ]
    }
  }
};

const FALSE_EVIDENCE = Object.freeze({
  human_evidence_imported: false,
  blind_play_proven: false,
  human_listening_approved: false,
  casting_approved: false,
  physical_web_device_proven: false,
  physical_toss_webview_proven: false,
  score_950_proven: false,
  release_go_allowed: false
});

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function sha256(value) {
  const input = typeof value === "string" || Buffer.isBuffer(value) ? value : JSON.stringify(value);
  return crypto.createHash("sha256").update(input).digest("hex");
}

function relative(filePath) {
  return path.relative(ROOT, filePath).replaceAll("\\", "/");
}

function inputEvidence(filePath) {
  const body = fs.readFileSync(filePath);
  return { path: relative(filePath), bytes: body.byteLength, sha256: sha256(body) };
}

function chapterPath(chapterId) {
  return path.join(ROOT, "private", "content", "data", "chapters", `${chapterId.toLowerCase()}.json`);
}

function loadInputs() {
  const chapterFiles = Object.fromEntries(CHAPTER_IDS.map((chapterId) => [chapterId, chapterPath(chapterId)]));
  return {
    chapters: Object.fromEntries(CHAPTER_IDS.map((chapterId) => [chapterId, readJson(chapterFiles[chapterId])])),
    chapterFiles,
    part1Audit: readJson(PART1_AUDIT),
    runtimePack: readJson(RUNTIME_PACK),
    audioManifest: readJson(AUDIO_MANIFEST),
    stageVoice: readJson(STAGE_VOICE),
    mediaPack: readJson(MEDIA_PACK),
    artOverrides: readJson(ART_OVERRIDES),
    tossSurfaceSource: fs.readFileSync(TOSS_SURFACE, "utf8"),
    appSource: fs.readFileSync(APP_RUNTIME, "utf8"),
    tossConsumerSource: fs.readFileSync(TOSS_CONSUMER, "utf8")
  };
}

function findEvent(chapter, eventId) {
  return chapter?.events?.find((event) => event.event_id === eventId);
}

function findChoice(chapter, eventId, choiceId) {
  return findEvent(chapter, eventId)?.choices?.find((choice) => choice.choice_id === choiceId);
}

function hasEffect(choice, op, target, value = undefined) {
  return (choice?.effects ?? []).some(
    (effect) => effect.op === op && effect.target === target && (value === undefined || effect.value === value)
  );
}

function makeCheck(id, category, severity, passed, detail) {
  return { id, category, severity, passed: Boolean(passed), detail };
}

function identityProjection(chapter) {
  return {
    chapter_id: chapter.chapter_id,
    entry_node_id: chapter.entry_node_id,
    exit_node_ids: chapter.exit_node_ids,
    boss_event_id: chapter.boss_event_id,
    ending_ids: (chapter.ending_matrix ?? []).map((ending) => ending.ending_id),
    node_order: (chapter.nodes ?? []).map((node) => node.node_id),
    node_event_order: (chapter.nodes ?? []).map((node) => ({
      node_id: node.node_id,
      event_ids: node.event_ids ?? []
    })),
    event_order: (chapter.events ?? []).map((event) => event.event_id),
    choice_order: (chapter.events ?? []).map((event) => ({
      event_id: event.event_id,
      choices: (event.choices ?? []).map((choice) => ({
        choice_id: choice.choice_id,
        next_event_id: choice.next_event_id
      }))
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

function sourceFieldParity(sourceChapter, runtimeChapter) {
  if (!runtimeChapter) return { passed: false, drifted_fields: ["chapter_missing"] };
  const driftedFields = Object.keys(sourceChapter).filter(
    (key) => JSON.stringify(sourceChapter[key]) !== JSON.stringify(runtimeChapter[key])
  );
  return { passed: driftedFields.length === 0, drifted_fields: driftedFields };
}

function allEffects(chapter) {
  return (chapter.events ?? []).flatMap((event) => [
    ...(event.on_enter_effects ?? []),
    ...(event.on_complete_effects ?? []),
    ...(event.choices ?? []).flatMap((choice) => choice.effects ?? []),
    ...(event.combat?.victory_effects ?? []),
    ...(event.combat?.defeat_effects ?? [])
  ]);
}

function checkChapter06Retention(chapter, runtimeChapter, appSource) {
  const checks = [];
  const pressureTargets = new Set(["queue_pressure", "flood_pressure", "pursuit_meter"]);
  const entry = findEvent(chapter, "EV_CH06_ENTRY");
  const route = findEvent(chapter, "EV_CH06_ROUTE");
  const approach = findEvent(chapter, "EV_CH06_APPROACH");
  const anchor = findEvent(chapter, "EV_CH06_ANCHOR");
  const callbackIds = [
    "EV_CH06_APPROACH_QUEUE",
    "EV_CH06_APPROACH_FLOOD",
    "EV_CH06_APPROACH_REGISTER"
  ];
  const callbacks = callbackIds.map((eventId) => findEvent(chapter, eventId));
  const earlyEvents = [entry, route, approach, ...callbacks, anchor].filter(Boolean);
  checks.push(makeCheck(
    "CH06_RET_gate_widget",
    "ch06_retention",
    "hard",
    earlyEvents.length === 7 && earlyEvents.every((event) => event.presentation?.widget_overrides?.includes("gate_stability")),
    `gate_stability=${earlyEvents.filter((event) => event.presentation?.widget_overrides?.includes("gate_stability")).length}/7`
  ));
  const routePressure = (route?.choices ?? []).filter((choice) =>
    (choice.effects ?? []).some(
      (effect) => effect.op === "add_stat" && pressureTargets.has(effect.target) && Number(effect.value) > 0
    )
  );
  checks.push(makeCheck(
    "CH06_RET_route_pressure",
    "ch06_retention",
    "hard",
    route?.choices?.length === 5 && routePressure.length === 5,
    `pressure_choices=${routePressure.length}/${route?.choices?.length ?? 0}`
  ));
  const pressureSignatures = (approach?.choices ?? []).map((choice) => JSON.stringify(
    (choice.effects ?? [])
      .filter((effect) => pressureTargets.has(effect.target))
      .map((effect) => [effect.op, effect.target, effect.value])
      .sort()
  ));
  checks.push(makeCheck(
    "CH06_RET_approach_divergence",
    "ch06_retention",
    "hard",
    approach?.choices?.length === 3 &&
      new Set(approach.choices.map((choice) => choice.next_event_id)).size === 3 &&
      new Set(pressureSignatures).size === 3 &&
      approach.choices.some((choice) => hasEffect(choice, "sub_stat", "queue_pressure", 1)) &&
      approach.choices.some((choice) => hasEffect(choice, "sub_stat", "flood_pressure", 1)),
    `choices=${approach?.choices?.length ?? 0}, distinct_next=${new Set((approach?.choices ?? []).map((choice) => choice.next_event_id)).size}`
  ));
  const routeNodeEvents = chapter.nodes?.find((node) => node.node_id === "CH06_N02")?.event_ids ?? [];
  const anchorRouteTargets = new Set(
    (anchor?.choices ?? []).flatMap((choice) =>
      (choice.effects ?? [])
        .filter((effect) => effect.op === "add_stat")
        .map((effect) => effect.target)
    )
  );
  checks.push(makeCheck(
    "CH06_RET_callbacks_and_anchor",
    "ch06_retention",
    "hard",
    callbacks.every((event) => event?.choices?.length === 1 && event.choices[0].next_event_id === "EV_CH06_ANCHOR") &&
      callbackIds.every((eventId) => routeNodeEvents.includes(eventId)) &&
      anchor?.choices?.length === 3 &&
      ["official_lane", "broker_lane", "witness_chain"].every((target) => anchorRouteTargets.has(target)) &&
      anchor.choices.every((choice) =>
        (choice.effects ?? []).some(
          (effect) => effect.op === "add_stat" && pressureTargets.has(effect.target)
        )
      ),
    `callbacks=${callbacks.filter(Boolean).length}/3, anchor_routes=${[...anchorRouteTargets].filter((target) => ["official_lane", "broker_lane", "witness_chain"].includes(target)).sort().join(",")}`
  ));
  const doJaeyoonBlocks = [approach, anchor, ...callbacks]
    .flatMap((event) => event?.text?.scene_blocks ?? [])
    .filter((block) => block.kind === "dialogue" && block.speaker_label === "도재윤");
  checks.push(makeCheck(
    "CH06_RET_do_jaeyoon_binding",
    "ch06_retention",
    "hard",
    doJaeyoonBlocks.length === 5 && doJaeyoonBlocks.every((block) => block.speaker_id === "npc_do_jaeyoon"),
    `bound_dialogue=${doJaeyoonBlocks.filter((block) => block.speaker_id === "npc_do_jaeyoon").length}/5`
  ));
  const guardedRelief = (chapter.events ?? []).flatMap((event) =>
    (event.choices ?? []).flatMap((choice) =>
      (choice.effects ?? [])
        .filter((effect) => effect.op === "sub_stat" && pressureTargets.has(effect.target))
        .map((effect) => ({ choice, effect }))
    )
  );
  checks.push(makeCheck(
    "CH06_RET_guarded_relief",
    "ch06_retention",
    "hard",
    guardedRelief.length === 3 && guardedRelief.every(({ choice, effect }) =>
      (choice.conditions ?? []).includes(`${effect.target}>=${effect.value}`)
    ),
    `guarded=${guardedRelief.filter(({ choice, effect }) => (choice.conditions ?? []).includes(`${effect.target}>=${effect.value}`)).length}/${guardedRelief.length}`
  ));
  const parity = sourceFieldParity(chapter, runtimeChapter);
  checks.push(makeCheck(
    "CH06_RET_runtime_export",
    "ch06_retention",
    "hard",
    parity.passed,
    parity.passed ? "private source fields match runtime export" : `drifted=${parity.drifted_fields.join(",")}`
  ));
  checks.push(makeCheck(
    "CH06_RET_weighted_gate_runtime",
    "ch06_retention",
    "hard",
    appSource.includes("function resolveGateStabilityValue") &&
      appSource.includes('case "gate_stability"') &&
      appSource.includes("queue + flood * 2 + pursuit * 2"),
    "gate stability resolver keeps queue + flood*2 + pursuit*2 weighting"
  ));
  return checks;
}

function stageAudit(chapterId, chapter) {
  const contract = THREE_STAGE_CONTRACT[chapterId];
  const actualBeats = chapter.chapter_cinematic?.beats ?? [];
  const expectedSceneIds = contract.stages.map((stage) => stage.scene_id);
  const authored = actualBeats.length === 3 &&
    actualBeats.map((beat) => beat.beat).join(",") === "hook,decision,payoff" &&
    actualBeats.map((beat) => beat.scene_id).join(",") === expectedSceneIds.join(",") &&
    actualBeats.every((beat) => beat.title && beat.summary && Array.isArray(beat.tension_axis) && beat.tension_axis.length >= 3);
  const eventExists = contract.stages.every((stage) => Boolean(findEvent(chapter, stage.scene_id)));
  const stageMedia = contract.stages.map((stage) => {
    const event = findEvent(chapter, stage.scene_id);
    return {
      beat: stage.beat,
      scene_id: stage.scene_id,
      art_key: event?.presentation?.art_key ?? null,
      music_key: event?.presentation?.music_key ?? null
    };
  });
  const artKeys = stageMedia.map((stage) => stage.art_key).filter(Boolean);
  const musicKeys = stageMedia.map((stage) => stage.music_key).filter(Boolean);
  const stageMediaDistinct = artKeys.length === 3 && new Set(artKeys).size === 3 &&
    musicKeys.length === 3 && new Set(musicKeys).size === 3;
  const criticalEventIds = Object.values(contract.critical_events).flat();
  const missingCriticalEvents = criticalEventIds.filter((eventId) => !findEvent(chapter, eventId));
  const missingCriticalAdMarkers = criticalEventIds.filter(
    (eventId) => !findEvent(chapter, eventId)?.presentation?.widget_overrides?.includes(CRITICAL_AD_MARKER)
  );
  return {
    authored,
    event_refs_valid: eventExists,
    actual_legacy_beat_count: actualBeats.length,
    actual_beat_tags: actualBeats.map((beat) => beat.beat ?? null),
    expected_stages: contract.stages,
    stage_media: stageMedia,
    stage_media_distinct: stageMediaDistinct,
    critical_ad_event_sets: contract.critical_events,
    critical_ad_event_refs_valid: missingCriticalEvents.length === 0,
    missing_critical_event_ids: missingCriticalEvents,
    critical_ad_blackout_metadata_authored: missingCriticalAdMarkers.length === 0,
    missing_critical_ad_marker_event_ids: missingCriticalAdMarkers
  };
}

function evaluateMechanics(chapters, mediaPack, artOverrides, audioManifest) {
  const checks = [];
  const ch07 = chapters.CH07;
  const ch07Approach = findEvent(ch07, "EV_CH07_APPROACH");
  const ch07Boss = findEvent(ch07, "EV_CH07_BOSS");
  const ch07Quiet = findChoice(ch07, "EV_CH07_APPROACH", "ch07_approach_a");
  const ch07Hot = findChoice(ch07, "EV_CH07_APPROACH", "ch07_approach_b");
  const ch07Forward = findChoice(ch07, "EV_CH07_BOSS", "ch07_boss_forward");
  const ch07Record = findChoice(ch07, "EV_CH07_BOSS", "ch07_boss_record");
  checks.push(makeCheck(
    "CH07_pursuit_to_rhythm_and_boss",
    "chapter_mechanic",
    "readiness",
    hasEffect(ch07Quiet, "sub_stat", "pursuit_meter", 1) &&
      hasEffect(ch07Quiet, "set_flag", "flag:p2.ch07_chase_quiet", true) &&
      hasEffect(ch07Hot, "add_stat", "pursuit_meter", 1) &&
      hasEffect(ch07Hot, "set_flag", "flag:p2.ch07_chase_hot", true) &&
      (ch07Forward?.conditions ?? []).includes("pursuit_meter<=3") &&
      (ch07Record?.conditions ?? []).includes("pursuit_meter>=4") &&
      hasEffect(ch07Forward, "set_flag", "flag:p2.ch07_chase_controlled", true) &&
      hasEffect(ch07Record, "set_flag", "flag:p2.ch07_chase_overrun", true),
    "approach changes pursuit by -1/+1 and boss branches at <=3/>=4"
  ));
  checks.push(makeCheck(
    "CH07_pursuit_visible_at_decision_and_boss",
    "chapter_mechanic",
    "readiness",
    ch07Approach?.presentation?.widget_overrides?.includes("pursuit_meter") &&
      ch07Boss?.presentation?.widget_overrides?.includes("pursuit_meter"),
    `approach=${Boolean(ch07Approach?.presentation?.widget_overrides?.includes("pursuit_meter"))}, boss=${Boolean(ch07Boss?.presentation?.widget_overrides?.includes("pursuit_meter"))}`
  ));

  const ch08 = chapters.CH08;
  const ch08Ledger = findEvent(ch08, "EV_CH08_ACTION_A");
  const ch08Passes = findEvent(ch08, "EV_CH08_ACTION_B");
  const irreversibleFlags = [
    "flag:p2.ch08_ledger_preserved",
    "flag:p2.ch08_ledger_damaged",
    "flag:p2.ch08_forged_pass_intact",
    "flag:p2.ch08_forged_pass_burned"
  ];
  const ch08BossBlob = JSON.stringify(findEvent(ch08, "EV_CH08_BOSS"));
  const clearedIrreversible = allEffects(ch08).filter(
    (effect) => effect.op === "clear_flag" && irreversibleFlags.includes(effect.target)
  );
  checks.push(makeCheck(
    "CH08_irreversible_ledger_and_pass_state",
    "chapter_mechanic",
    "readiness",
    ch08Ledger?.once_per_run === true &&
      ch08Passes?.once_per_run === true &&
      hasEffect(findChoice(ch08, "EV_CH08_ACTION_A", "ch08_ledger_1"), "set_flag", irreversibleFlags[0], true) &&
      hasEffect(findChoice(ch08, "EV_CH08_ACTION_A", "ch08_ledger_2"), "set_flag", irreversibleFlags[1], true) &&
      hasEffect(findChoice(ch08, "EV_CH08_ACTION_B", "ch08_passes_1"), "set_flag", irreversibleFlags[2], true) &&
      hasEffect(findChoice(ch08, "EV_CH08_ACTION_B", "ch08_passes_2"), "set_flag", irreversibleFlags[3], true) &&
      clearedIrreversible.length === 0 &&
      ch08BossBlob.includes(irreversibleFlags[0]) &&
      ch08BossBlob.includes(irreversibleFlags[2]),
    `irreversible_flags=4, cleared=${clearedIrreversible.length}, boss_reads_clean_pair=${ch08BossBlob.includes(irreversibleFlags[0]) && ch08BossBlob.includes(irreversibleFlags[2])}`
  ));
  const ch08PayoffBlob = JSON.stringify([
    findEvent(ch08, "EV_CH08_BOSS"),
    findEvent(ch08, "EV_CH08_RESULT"),
    findEvent(ch08, "EV_CH08_RESULT_OFFICIAL"),
    findEvent(ch08, "EV_CH08_RESULT_BROKER"),
    findEvent(ch08, "EV_CH08_RESULT_WITNESS")
  ]);
  const ch08PayoffEvents = [
    findEvent(ch08, "EV_CH08_BOSS"),
    findEvent(ch08, "EV_CH08_RESULT"),
    findEvent(ch08, "EV_CH08_RESULT_OFFICIAL"),
    findEvent(ch08, "EV_CH08_RESULT_BROKER"),
    findEvent(ch08, "EV_CH08_RESULT_WITNESS")
  ];
  const ch08SemanticReadback = [
    "장부를 찢었다면",
    "위조 패스 원판을 태웠다면",
    "찢긴 장부",
    "소각된 위조 패스"
  ].every((token) => ch08PayoffBlob.includes(token));
  const ch08CostWidgetsVisible = ch08PayoffEvents.every(
    (event) => event?.presentation?.widget_overrides?.includes("queue_pressure") &&
      event.presentation.widget_overrides.includes("smoke_density")
  );
  checks.push(makeCheck(
    "CH08_exact_damage_and_burn_payoff_readback",
    "chapter_mechanic",
    "readiness",
    ch08SemanticReadback && ch08CostWidgetsVisible,
    `ledger_damaged_read=${ch08PayoffBlob.includes("찢긴 장부")}, forged_pass_burned_read=${ch08PayoffBlob.includes("소각된 위조 패스")}, queue/smoke_widgets=${ch08CostWidgetsVisible}`
  ));

  const ch09 = chapters.CH09;
  const isoranDialogueEvents = (ch09.events ?? []).filter((event) =>
    (event.text?.scene_blocks ?? []).some(
      (block) => block.kind === "dialogue" && block.speaker_id === "npc_lee_soran" && block.speaker_label === "이소란" && (block.lines ?? []).length >= 2
    )
  );
  const resultIds = [
    "EV_CH09_RESULT",
    "EV_CH09_RESULT_OFFICIAL",
    "EV_CH09_RESULT_BROKER",
    "EV_CH09_RESULT_WITNESS"
  ];
  const resultCadenceCount = resultIds.filter((eventId) => {
    const blocks = findEvent(ch09, eventId)?.text?.scene_blocks ?? [];
    return blocks.length === 3 && blocks[0]?.kind === "narration" && blocks[1]?.kind === "dialogue" &&
      blocks[1]?.speaker_id === "npc_lee_soran" && blocks[2]?.kind === "narration";
  }).length;
  checks.push(makeCheck(
    "CH09_isoran_dialogue_and_result_cadence",
    "chapter_mechanic",
    "readiness",
    isoranDialogueEvents.length === (ch09.events ?? []).length && resultCadenceCount === 4,
    `isoran_dialogue_events=${isoranDialogueEvents.length}/${ch09.events?.length ?? 0}, result_narration_dialogue_narration=${resultCadenceCount}/4`
  ));
  const ventChoice = findChoice(ch09, "EV_CH09_APPROACH", "ch09_approach_a");
  const seatChoice = findChoice(ch09, "EV_CH09_APPROACH", "ch09_approach_b");
  checks.push(makeCheck(
    "CH09_valve_fan_decision_state",
    "chapter_mechanic",
    "readiness",
    (ventChoice?.conditions ?? []).includes("smoke_density>=1") &&
      hasEffect(ventChoice, "sub_stat", "smoke_density", 1) &&
      hasEffect(ventChoice, "add_stat", "queue_pressure", 1) &&
      hasEffect(ventChoice, "set_flag", "flag:p2.ch09_vented_smoke", true) &&
      hasEffect(seatChoice, "add_stat", "boarding_capacity", 1) &&
      hasEffect(seatChoice, "add_stat", "smoke_density", 1) &&
      hasEffect(seatChoice, "set_flag", "flag:p2.ch09_opened_seats", true),
    "fan/seat decision persists mutually exclusive route-state flags and visible stat costs"
  ));
  const ch09PayoffBlob = JSON.stringify([
    findEvent(ch09, "EV_CH09_BOSS"),
    ...resultIds.map((eventId) => findEvent(ch09, eventId))
  ]);
  const ch09PayoffEvents = [findEvent(ch09, "EV_CH09_BOSS"), ...resultIds.map((eventId) => findEvent(ch09, eventId))];
  const ch09SemanticReadback = [
    "배출 팬을 돌렸다면",
    "좌석문을 열었다면",
    "빠진 연기",
    "열린 좌석"
  ].every((token) => ch09PayoffBlob.includes(token));
  const ch09StateWidgetsVisible = ch09PayoffEvents.every(
    (event) => event?.presentation?.widget_overrides?.includes("smoke_density") &&
      event.presentation.widget_overrides.includes("boarding_capacity")
  );
  checks.push(makeCheck(
    "CH09_valve_state_payoff_readback",
    "chapter_mechanic",
    "readiness",
    ch09SemanticReadback && ch09StateWidgetsVisible,
    `vented_smoke_read=${ch09PayoffBlob.includes("빠진 연기")}, opened_seats_read=${ch09PayoffBlob.includes("열린 좌석")}, smoke/boarding_widgets=${ch09StateWidgetsVisible}`
  ));

  const ch10 = chapters.CH10;
  const receiptMatrix = {
    official: {
      choice: findChoice(ch10, "EV_CH10_RESULT_OFFICIAL", "ch10_close_official_seizure"),
      flags: ["flag:p2.ch07_receipt_order", "flag:p2.ch08_receipt_ledger", "flag:p2.ch09_receipt_seats"]
    },
    broker: {
      choice: findChoice(ch10, "EV_CH10_RESULT_BROKER", "ch10_close_broker_red"),
      flags: ["flag:p2.ch07_receipt_broker", "flag:p2.ch08_receipt_pass", "flag:p2.ch09_receipt_supply"]
    },
    witness: {
      choice: findChoice(ch10, "EV_CH10_RESULT_WITNESS", "ch10_close_witness_ferry"),
      flags: ["flag:p2.ch07_receipt_witness", "flag:p2.ch08_receipt_witness", "flag:p2.ch09_receipt_witness"]
    }
  };
  const upstreamEffects = [chapters.CH07, chapters.CH08, chapters.CH09].flatMap((chapter) => allEffects(chapter));
  const receiptRecoveryPassed = Object.values(receiptMatrix).every(({ choice, flags }) =>
    flags.every((flag) => (choice?.conditions ?? []).includes(flag)) &&
      flags.every((flag) => upstreamEffects.some((effect) => effect.op === "set_flag" && effect.target === flag && effect.value === true))
  );
  checks.push(makeCheck(
    "CH10_order_broker_witness_receipt_recovery",
    "chapter_mechanic",
    "readiness",
    receiptRecoveryPassed,
    `official=${receiptMatrix.official.flags.length}, broker=${receiptMatrix.broker.flags.length}, witness=${receiptMatrix.witness.flags.length}`
  ));
  const expectedEndingIds = [
    "P2_END_CONTROLLED_CONVOY",
    "P2_END_WITNESS_FERRY",
    "P2_END_RED_CORRIDOR",
    "P2_END_HARBOR_SEIZURE",
    "P2_END_SUNKEN_LIST"
  ];
  checks.push(makeCheck(
    "CH10_five_ending_id_order",
    "chapter_mechanic",
    "readiness",
    JSON.stringify((ch10.ending_matrix ?? []).map((ending) => ending.ending_id)) === JSON.stringify(expectedEndingIds),
    `ending_ids=${(ch10.ending_matrix ?? []).map((ending) => ending.ending_id).join(",")}`
  ));
  const routeResultEvents = [
    findEvent(ch10, "EV_CH10_RESULT_OFFICIAL"),
    findEvent(ch10, "EV_CH10_RESULT_BROKER"),
    findEvent(ch10, "EV_CH10_RESULT_WITNESS")
  ];
  const routeArtKeys = routeResultEvents.map((event) => event?.presentation?.art_key).filter(Boolean);
  const routeMusicKeys = routeResultEvents.map((event) => event?.presentation?.music_key).filter(Boolean);
  const routeImageRows = routeArtKeys.map((key) => {
    const mapping = (artOverrides.mappings ?? []).find((row) => row.chapter_id === "CH10" && (row.runtime_art_keys ?? []).includes(key));
    const sourcePath = mapping?.src ? `public${mapping.src}` : null;
    const media = (mediaPack.assets ?? []).find((row) => row.source_path === sourcePath && (row.runtime_targets ?? []).includes(key));
    return { key, src: mapping?.src ?? null, media };
  });
  const resolveBgm = (eventId) => {
    const exact = (audioManifest.bgm ?? []).filter((row) => row.part_id === "P2" && row.chapter_id === "CH10" && row.event_id === eventId);
    if (exact.length === 1) return exact[0];
    const fallback = (audioManifest.bgm ?? []).filter((row) => row.part_id === "P2" && (row.chapter_fallback_ids ?? []).includes("CH10"));
    return fallback.length === 1 ? fallback[0] : null;
  };
  const routeAudioRows = [
    resolveBgm("EV_CH10_RESULT_OFFICIAL"),
    resolveBgm("EV_CH10_RESULT_BROKER"),
    resolveBgm("EV_CH10_RESULT_WITNESS")
  ];
  const routeImagesBound = routeImageRows.length === 3
    && new Set(routeImageRows.map((row) => row.src)).size === 3
    && routeImageRows.every((row) => row.media?.technical_review === "passed"
      && row.media?.human_visual_approval === false
      && row.media?.release_approved === false);
  const routeAudioBound = JSON.stringify(routeAudioRows.map((row) => row?.asset_id ?? null)) === JSON.stringify([
    "bgm_p2_sunken_contract",
    "bgm_p2_broker_wake",
    "bgm_p2_witness_ferry"
  ]) && new Set(routeAudioRows.map((row) => row?.runtime_path)).size === 3;
  checks.push(makeCheck(
    "CH10_route_payoff_unique_media",
    "chapter_media",
    "readiness",
    routeArtKeys.length === 3 && new Set(routeArtKeys).size === 3 &&
      routeMusicKeys.length === 3 && new Set(routeMusicKeys).size === 3 &&
      routeImagesBound && routeAudioBound,
    `art_unique=${new Set(routeArtKeys).size}/3, music_unique=${new Set(routeMusicKeys).size}/3, image_sources=${new Set(routeImageRows.map((row) => row.src)).size}/3, audio_assets=${routeAudioRows.map((row) => row?.asset_id ?? "missing").join(",")}`
  ));
  return checks;
}

function evaluate(inputs, evidence = FALSE_EVIDENCE) {
  const checks = [];
  const chapterFingerprints = {};
  const stageResults = {};
  checks.push(makeCheck(
    "P1_dependency_automatic_gate",
    "dependency",
    "hard",
    inputs.part1Audit.schema === "donggrol.part1_toss_three_stage.audit.v1" &&
      inputs.part1Audit.automatic_passed === true &&
      (inputs.part1Audit.checks ?? []).length > 0 &&
      inputs.part1Audit.checks.every((check) => check.passed === true) &&
      inputs.part1Audit.human_evidence_imported === false &&
      inputs.part1Audit.human_timing_proven === false &&
      inputs.part1Audit.release_go === false,
    `automatic=${inputs.part1Audit.automatic_passed === true}, checks=${(inputs.part1Audit.checks ?? []).filter((check) => check.passed === true).length}/${inputs.part1Audit.checks?.length ?? 0}, human/timing/release=${inputs.part1Audit.human_evidence_imported}/${inputs.part1Audit.human_timing_proven}/${inputs.part1Audit.release_go}`
  ));
  for (const chapterId of CHAPTER_IDS) {
    const chapter = inputs.chapters[chapterId];
    const runtimeChapter = inputs.runtimePack.chapters?.[chapterId];
    const identityHash = sha256(identityProjection(chapter));
    const gameplayHash = sha256(gameplayProjection(chapter));
    const sourceBody = fs.readFileSync(inputs.chapterFiles[chapterId]);
    const sourceHash = sha256(sourceBody);
    const parity = sourceFieldParity(chapter, runtimeChapter);
    chapterFingerprints[chapterId] = {
      path: relative(inputs.chapterFiles[chapterId]),
      bytes: sourceBody.byteLength,
      source_sha256: sourceHash,
      frozen_source_sha256: BASELINE[chapterId].source_sha256,
      identity_sha256: identityHash,
      frozen_identity_sha256: BASELINE[chapterId].identity_sha256,
      gameplay_sha256: gameplayHash,
      frozen_gameplay_sha256: BASELINE[chapterId].gameplay_sha256,
      runtime_source_field_parity: parity.passed,
      runtime_drifted_fields: parity.drifted_fields
    };
    checks.push(makeCheck(
      `${chapterId}_identity_hash`,
      "invariant",
      "hard",
      identityHash === BASELINE[chapterId].identity_sha256,
      `expected=${BASELINE[chapterId].identity_sha256}, actual=${identityHash}`
    ));
    checks.push(makeCheck(
      `${chapterId}_gameplay_hash`,
      "invariant",
      "hard",
      gameplayHash === BASELINE[chapterId].gameplay_sha256,
      `expected=${BASELINE[chapterId].gameplay_sha256}, actual=${gameplayHash}`
    ));
    checks.push(makeCheck(
      `${chapterId}_runtime_source_field_parity`,
      "runtime_export",
      "hard",
      parity.passed,
      parity.passed ? "all private source fields match runtime export" : `drifted=${parity.drifted_fields.join(",")}`
    ));
    stageResults[chapterId] = stageAudit(chapterId, chapter);
    checks.push(makeCheck(
      `${chapterId}_three_stage_authored`,
      "three_stage",
      "readiness",
      stageResults[chapterId].authored,
      `legacy_beats=${stageResults[chapterId].actual_legacy_beat_count}, tags=${stageResults[chapterId].actual_beat_tags.map((tag) => tag ?? "missing").join(",")}`
    ));
    checks.push(makeCheck(
      `${chapterId}_stage_event_refs`,
      "three_stage",
      "readiness",
      stageResults[chapterId].event_refs_valid,
      `scene_ids=${THREE_STAGE_CONTRACT[chapterId].stages.map((stage) => stage.scene_id).join(",")}`
    ));
    checks.push(makeCheck(
      `${chapterId}_stage_media_keys_distinct`,
      "chapter_media",
      "readiness",
      stageResults[chapterId].stage_media_distinct,
      stageResults[chapterId].stage_media.map((stage) => `${stage.beat}:${stage.art_key}/${stage.music_key}`).join(" | ")
    ));
    checks.push(makeCheck(
      `${chapterId}_critical_ad_event_refs`,
      "toss_ad_boundary",
      "readiness",
      stageResults[chapterId].critical_ad_event_refs_valid,
      stageResults[chapterId].critical_ad_event_refs_valid
        ? "hook/decision/payoff critical event sets resolve"
        : `missing=${stageResults[chapterId].missing_critical_event_ids.join(",")}`
    ));
    checks.push(makeCheck(
      `${chapterId}_critical_ad_blackout_metadata`,
      "toss_ad_boundary",
      "readiness",
      stageResults[chapterId].critical_ad_blackout_metadata_authored,
      stageResults[chapterId].critical_ad_blackout_metadata_authored
        ? `marker=${CRITICAL_AD_MARKER}, events=${Object.values(THREE_STAGE_CONTRACT[chapterId].critical_events).flat().length}`
        : `missing_marker=${stageResults[chapterId].missing_critical_ad_marker_event_ids.join(",")}`
    ));
  }

  checks.push(...checkChapter06Retention(
    inputs.chapters.CH06,
    inputs.runtimePack.chapters?.CH06,
    inputs.appSource
  ));
  checks.push(...evaluateMechanics(inputs.chapters, inputs.mediaPack, inputs.artOverrides, inputs.audioManifest));

  const tossEligibleBlock = inputs.tossSurfaceSource.match(/const AD_ELIGIBLE_SCREENS[\s\S]*?\]\);/u)?.[0] ?? "";
  const generalTossGuard = tossEligibleBlock.includes('"world_map"') &&
    tossEligibleBlock.includes('"safehouse"') &&
    !tossEligibleBlock.includes('"event_dialogue"') &&
    !tossEligibleBlock.includes('"route_select"') &&
    !tossEligibleBlock.includes('"boss_intro"') &&
    !tossEligibleBlock.includes('"combat_arena"') &&
    inputs.tossSurfaceSource.includes("isNarrativeRevealing") &&
    inputs.tossSurfaceSource.includes("!isCutscene") &&
    inputs.tossSurfaceSource.includes("!isCombatCritical") &&
    inputs.tossSurfaceSource.includes("!hasBlockingModal");
  checks.push(makeCheck(
    "TOSS_general_surface_ad_guard",
    "toss_ad_boundary",
    "hard",
    generalTossGuard,
    "decision/combat screens are ineligible and loading/cutscene/combat/modal states suppress ads"
  ));
  checks.push(makeCheck(
    "TOSS_event_level_blackout_runtime",
    "runtime_integration",
    "readiness",
    inputs.tossSurfaceSource.includes("isAdBlackout?: boolean") &&
      inputs.tossSurfaceSource.includes("!isAdBlackout") &&
      inputs.tossSurfaceSource.includes("is_ad_blackout: isAdBlackout") &&
      AUTHORED_BLACKOUT_SOURCE_PATTERN.test(inputs.appSource) &&
      inputs.appSource.includes("isAdBlackout: isTossAdBlackout") &&
      inputs.tossConsumerSource.includes("is_ad_blackout: boolean") &&
      inputs.tossConsumerSource.includes("!value.is_ad_blackout"),
    `P2 ${CRITICAL_AD_MARKER} metadata is consumed by app-runtime and fails closed again in the Toss bottom-banner consumer; physical WebView proof remains a separate human gate`
  ));

  const p2Bgm = (inputs.audioManifest.bgm ?? []).filter((item) => item.part_id === "P2");
  const p2Voice = (inputs.audioManifest.voice ?? []).filter((item) => item.part_id === "P2");
  const p2SceneVoice = (inputs.audioManifest.scene_voice ?? []).filter((item) => item.part_id === "P2");
  const p2BgmChapters = new Set(p2Bgm.map((item) => item.chapter_id));
  checks.push(makeCheck(
    "P2_audio_contract_counts",
    "audio_contract",
    "readiness",
    p2Bgm.length === 7 && p2Voice.length === 12 && p2SceneVoice.length === 12 && CHAPTER_IDS.every((chapterId) => p2BgmChapters.has(chapterId)),
    "bgm=" + p2Bgm.length + "/7, anchors=" + p2Voice.length + "/12, scene_voice=" + p2SceneVoice.length + "/12, bgm_chapters=" + [...p2BgmChapters].sort().join(",")
  ));
  const eventBoundVoiceStagePairs = CHAPTER_IDS.flatMap((chapterId) =>
    THREE_STAGE_CONTRACT[chapterId].stages.map((stage) => ({ chapterId, stage }))
  );
  const coveredVoiceStagePairs = eventBoundVoiceStagePairs.filter(({ chapterId, stage }) =>
    (inputs.stageVoice.cues ?? []).some((cue) => cue.chapter_id === chapterId && cue.event_id === stage.scene_id)
  );
  checks.push(makeCheck(
    "P2_voice_three_stage_event_coverage",
    "audio_contract",
    "readiness",
    coveredVoiceStagePairs.length === eventBoundVoiceStagePairs.length,
    `event_bound_stage_anchors=${coveredVoiceStagePairs.length}/${eventBoundVoiceStagePairs.length}`
  ));
  const p2Generated = [...p2Bgm, ...p2Voice, ...p2SceneVoice].every((item) =>
    item.generated === true && item.technical_file?.state === "present_unreviewed");
  checks.push(makeCheck(
    "P2_audio_generated_and_listened",
    "audio_evidence",
    "readiness",
    p2Generated && inputs.audioManifest.human_listening_approved === true && inputs.audioManifest.voice_casting_approved === true,
    `generated=${p2Generated}, listening=${inputs.audioManifest.human_listening_approved === true}, casting=${inputs.audioManifest.voice_casting_approved === true}`
  ));

  const allEvidenceFalse = Object.entries(FALSE_EVIDENCE).every(([key, value]) => evidence[key] === value);
  checks.push(makeCheck(
    "human_claims_protected",
    "evidence_boundary",
    "hard",
    allEvidenceFalse,
    `human/listening/device/950/release=${Object.values(evidence).join("/")}`
  ));

  const hardChecks = checks.filter((check) => check.severity === "hard");
  const readinessChecks = checks.filter((check) => check.severity === "readiness");
  const chapterHardeningChecks = readinessChecks.filter((check) =>
    ["three_stage", "chapter_mechanic", "toss_ad_boundary"].includes(check.category)
  );
  const contentReadinessChecks = readinessChecks.filter((check) =>
    !["audio_evidence", "evidence_boundary", "runtime_integration"].includes(check.category)
  );
  return {
    checks,
    hard_gate_passed: hardChecks.every((check) => check.passed),
    chapter_hardening_complete: chapterHardeningChecks.every((check) => check.passed),
    automatic_content_candidate_ready: contentReadinessChecks.every((check) => check.passed),
    integration_ready: hardChecks.every((check) => check.passed) && readinessChecks.every((check) => check.passed),
    chapter_fingerprints: chapterFingerprints,
    chapter_stage_results: stageResults,
    hard_check_count: hardChecks.length,
    readiness_check_count: readinessChecks.length,
    readiness_gap_ids: readinessChecks.filter((check) => !check.passed).map((check) => check.id)
  };
}

const NEGATIVE_MUTATIONS = {
  "p1-dependency": {
    expected: "P1_dependency_automatic_gate",
    mutate(inputs) {
      inputs.part1Audit.automatic_passed = false;
    }
  },
  "identity-drift": {
    expected: "CH06_identity_hash",
    mutate(inputs) {
      inputs.chapters.CH06.events[0].event_id += "_MUTATED";
    }
  },
  "gameplay-drift": {
    expected: "CH07_gameplay_hash",
    mutate(inputs) {
      findChoice(inputs.chapters.CH07, "EV_CH07_BOSS", "ch07_boss_forward").conditions = ["pursuit_meter<=9"];
    }
  },
  "runtime-export-drift": {
    expected: "CH08_runtime_source_field_parity",
    mutate(inputs) {
      findEvent(inputs.runtimePack.chapters.CH08, "EV_CH08_ENTRY").title += " MUTATED";
    }
  },
  "three-stage-metadata": {
    expected: "CH06_three_stage_authored",
    mutate(inputs) {
      inputs.chapters.CH06.chapter_cinematic.beats.pop();
    }
  },
  "critical-ad-marker": {
    expected: "CH06_critical_ad_blackout_metadata",
    mutate(inputs) {
      const event = findEvent(inputs.chapters.CH06, "EV_CH06_ENTRY");
      event.presentation.widget_overrides = event.presentation.widget_overrides.filter((key) => key !== CRITICAL_AD_MARKER);
    }
  },
  "event-blackout-runtime": {
    expected: "TOSS_event_level_blackout_runtime",
    mutate(inputs) {
      const before = inputs.tossConsumerSource;
      inputs.tossConsumerSource = before.replace(TOSS_CONSUMER_BLACKOUT_LINE_PATTERN, "");
      if (inputs.tossConsumerSource === before) {
        throw new Error("event-blackout-runtime mutation did not alter the Toss consumer");
      }
    }
  },
  "ch06-retention": {
    expected: "CH06_RET_gate_widget",
    mutate(inputs) {
      const event = findEvent(inputs.chapters.CH06, "EV_CH06_ENTRY");
      event.presentation.widget_overrides = event.presentation.widget_overrides.filter((key) => key !== "gate_stability");
    }
  },
  "ch07-pursuit": {
    expected: "CH07_pursuit_to_rhythm_and_boss",
    mutate(inputs) {
      findChoice(inputs.chapters.CH07, "EV_CH07_BOSS", "ch07_boss_forward").conditions = [];
    }
  },
  "ch08-irreversible": {
    expected: "CH08_irreversible_ledger_and_pass_state",
    mutate(inputs) {
      const choice = findChoice(inputs.chapters.CH08, "EV_CH08_ACTION_A", "ch08_ledger_2");
      choice.effects.find((effect) => effect.target === "flag:p2.ch08_ledger_damaged").target = "flag:p2.ch08_ledger_repaired";
    }
  },
  "ch08-payoff-readback": {
    expected: "CH08_exact_damage_and_burn_payoff_readback",
    mutate(inputs) {
      const result = findEvent(inputs.chapters.CH08, "EV_CH08_RESULT");
      result.text.body = result.text.body.map((line) => line.replace("장부를 찢었다면", "장부를 처리했다면"));
    }
  },
  "ch09-valve": {
    expected: "CH09_valve_fan_decision_state",
    mutate(inputs) {
      const choice = findChoice(inputs.chapters.CH09, "EV_CH09_APPROACH", "ch09_approach_a");
      choice.effects = choice.effects.filter((effect) => effect.target !== "flag:p2.ch09_vented_smoke");
    }
  },
  "ch09-dialogue": {
    expected: "CH09_isoran_dialogue_and_result_cadence",
    mutate(inputs) {
      const block = findEvent(inputs.chapters.CH09, "EV_CH09_RESULT").text.scene_blocks.find((item) => item.kind === "dialogue");
      block.speaker_id = "npc_unknown_mutation";
    }
  },
  "ch09-payoff-readback": {
    expected: "CH09_valve_state_payoff_readback",
    mutate(inputs) {
      const result = findEvent(inputs.chapters.CH09, "EV_CH09_RESULT");
      result.text.body = result.text.body.map((line) => line.replace("배출 팬을 돌렸다면", "배출 장치를 썼다면"));
    }
  },
  "ch10-route-recall": {
    expected: "CH10_order_broker_witness_receipt_recovery",
    mutate(inputs) {
      const choice = findChoice(inputs.chapters.CH10, "EV_CH10_RESULT_BROKER", "ch10_close_broker_red");
      choice.conditions = choice.conditions.filter((condition) => condition !== "flag:p2.ch08_receipt_pass");
    }
  },
  "ch10-route-art-collision": {
    expected: "CH10_route_payoff_unique_media",
    mutate(inputs) {
      findEvent(inputs.chapters.CH10, "EV_CH10_RESULT_BROKER").presentation.art_key = "ch10_result_official";
    }
  },
  "ch10-route-music-collision": {
    expected: "CH10_route_payoff_unique_media",
    mutate(inputs) {
      findEvent(inputs.chapters.CH10, "EV_CH10_RESULT_BROKER").presentation.music_key = "ch10_result_official";
    }
  },
  "ch10-route-audio-collision": {
    expected: "CH10_route_payoff_unique_media",
    mutate(inputs) {
      inputs.audioManifest.bgm.find((row) => row.asset_id === "bgm_p2_witness_ferry").event_id = "EV_CH10_RESULT_BROKER";
    }
  },
  "false-human": {
    expected: "human_claims_protected",
    mutate(_inputs, state) {
      state.evidence = Object.fromEntries(Object.keys(FALSE_EVIDENCE).map((key) => [key, true]));
    }
  }
};

function runNegativeMutation(name, baseInputs = null) {
  const spec = NEGATIVE_MUTATIONS[name];
  if (!spec) throw new Error(`unknown self-test: ${name}`);
  const inputs = baseInputs ? clone(baseInputs) : loadInputs();
  const state = { evidence: { ...FALSE_EVIDENCE } };
  const baselineReport = evaluate(inputs, state.evidence);
  const baselineExpected = baselineReport.checks.find((check) => check.id === spec.expected);
  if (!baselineExpected?.passed) {
    throw new Error(`negative mutation ${name} requires passing baseline check ${spec.expected}`);
  }
  spec.mutate(inputs, state);
  const mutatedReport = evaluate(inputs, state.evidence);
  const expectedCheck = mutatedReport.checks.find((check) => check.id === spec.expected);
  if (!expectedCheck || expectedCheck.passed) {
    throw new Error(`negative mutation ${name} escaped ${spec.expected}`);
  }
  return {
    id: name,
    status: "expected_failure_detected",
    passed: true,
    failed_check: spec.expected
  };
}

function remediationFor(checkId) {
  const map = {
    CH06_three_stage_authored: "레거시 5 beats를 Hook/Decision/Payoff 3 beats로 교체하되 CH06 retention gameplay는 유지한다.",
    CH07_three_stage_authored: "ENTRY→APPROACH→RESULT를 3단계 beat로 명시한다.",
    CH07_pursuit_visible_at_decision_and_boss: "APPROACH와 BOSS widget_overrides에 pursuit_meter를 노출한다.",
    CH08_three_stage_authored: "ENTRY→FIELD_HUB→RESULT를 3단계 beat로 명시한다.",
    CH08_exact_damage_and_burn_payoff_readback: "RESULT 분기에서 ledger_damaged와 forged_pass_burned를 조건/대사로 각각 회수한다.",
    CH09_three_stage_authored: "ENTRY→APPROACH→RESULT를 3단계 beat로 명시한다.",
    CH09_valve_state_payoff_readback: "BOSS 또는 RESULT가 vented_smoke/opened_seats를 직접 읽어 이소란의 결과 대사를 갈라 준다.",
    CH10_three_stage_authored: "ENTRY→ROUTE→RESULT를 3단계 beat로 명시한다.",
    CH10_route_payoff_unique_media: "공식·브로커·증언 route의 서로 다른 art/music 키, runtime PNG, BGM asset ID를 exact binding으로 유지한다.",
    TOSS_event_level_blackout_runtime: "T-113의 event marker를 app-runtime과 Toss 하단 배너 소비자 양쪽에서 fail-closed로 연결한다.",
    P2_voice_three_stage_event_coverage: "12개 앵커 안에서 각 챕터 핵심 장면 결속을 재배치하거나 승인된 범위에서 이벤트 앵커를 보강한다.",
    P2_audio_generated_and_listened: "7 BGM·12 Voice를 생성한 뒤 전 길이 청취·캐스팅 승인을 별도 import한다."
  };
  return map[checkId] ?? "해당 자동 계약을 충족한 뒤 사전감사를 다시 실행한다.";
}

function markdown(report) {
  const summaryRows = CHAPTER_IDS.map((chapterId) => {
    const stage = report.chapter_stage_results[chapterId];
    const stageCheck = report.checks.find((check) => check.id === `${chapterId}_three_stage_authored`);
    const chapterGaps = report.readiness_gaps.filter((gap) => gap.chapter_id === chapterId).length;
    return `| ${chapterId} | ${THREE_STAGE_CONTRACT[chapterId].title} | ${stageCheck?.passed ? "PASS" : "GAP"} | ${stage.actual_legacy_beat_count} | ${stage.stage_media_distinct ? "PASS" : "GAP"} | ${stage.critical_ad_blackout_metadata_authored ? "PASS" : "GAP"} | ${chapterGaps} |`;
  }).join("\n");
  const stageRows = CHAPTER_IDS.flatMap((chapterId) =>
    report.chapter_stage_results[chapterId].expected_stages.map((stage) => {
      const media = report.chapter_stage_results[chapterId].stage_media.find((item) => item.beat === stage.beat);
      return `| ${chapterId} | ${stage.beat} | ${stage.scene_id} | ${stage.label} | ${media?.art_key ?? "-"} | ${media?.music_key ?? "-"} |`;
    })
  ).join("\n");
  const gapRows = report.readiness_gaps
    .map((gap, index) => `| ${index + 1} | ${gap.id} | ${gap.chapter_id ?? "P2 공통"} | ${gap.detail} | ${gap.remediation} |`)
    .join("\n");
  const hardRows = report.checks
    .filter((check) => check.severity === "hard")
    .map((check) => `| ${check.id} | ${check.passed ? "PASS" : "FAIL"} | ${check.detail} |`)
    .join("\n");
  const negativeRows = report.negative_mutations
    .map((item) => `| ${item.id} | ${item.passed ? "PASS" : "FAIL"} | ${item.failed_check} |`)
    .join("\n");
  return [
    "# P2 CH06~10 3단계 콘텐츠 하드닝 감사",
    "",
    `- task: \`${report.task_id}\``,
    `- status: \`${report.status}\``,
    `- audit integrity: **${report.audit_integrity_passed}**`,
    `- chapter hardening complete: **${report.chapter_hardening_complete}**`,
    `- automatic content candidate ready: **${report.automatic_content_candidate_ready}**`,
    `- integration ready: **${report.integration_ready}**`,
    "- 콘텐츠·runtime export: **T-113 hardener 적용** / audit 자체 쓰기: **보고서만**",
    "- package·lock 변경: **없음**",
    "- 사람/청취/실기기/950/release GO: **false / false / false / false / false**",
    `- P1 선행 자동 gate: **${report.p1_dependency.automatic_passed} (${report.p1_dependency.passed_checks}/${report.p1_dependency.total_checks})**`,
    "",
    "## 판정",
    "",
    "CH06~10을 Hook/Decision/Payoff 3단계로 고정했고, 모든 critical event의 Toss 광고 blackout 메타를 app-runtime과 Toss 하단 배너 소비자까지 연결했다. CH07은 선택·보스에서 추적 지수를 읽고, CH08은 찢긴 장부와 소각된 위조 패스의 비용을, CH09는 배출 팬과 열린 좌석의 수치·인명 대가를 결과에서 회수한다. ID·순서·조건·효과·보상·5개 결말과 CH06 retention은 보존됐다. 승인된 분리 자산이 없는 CH10 route media와 오디오·사람·실기기 증거는 그대로 gap이다.",
    "",
    "| 챕터 | 제목 | 3단계 저작 | beats | 단계 미디어 키 | event blackout 메타 | 남은 gap |",
    "|---|---|---|---:|---|---|---:|",
    summaryRows,
    "",
    "## 챕터별 Hook / Decision / Payoff 고정안",
    "",
    "| 챕터 | 단계 | runtime event | 역할 | art | music |",
    "|---|---|---|---|---|---|",
    stageRows,
    "",
    "## 남은 구현 우선순위",
    "",
    "| 순위 | gate | 범위 | 현재 증거 | 다음 구현 |",
    "|---:|---|---|---|---|",
    gapRows,
    "",
    "## Toss 하단 광고 경계",
    "",
    `surface state는 decision/combat 화면과 loading/cutscene/modal 동안 광고를 막는다. 추가로 P2의 모든 Hook/Decision/Payoff critical event에 \`${CRITICAL_AD_MARKER}\`를 기록하고, app-runtime이 이를 \`is_ad_blackout\`으로 발행하며 Toss 하단 배너 소비자가 다시 fail-closed로 검사한다. Toss WebView 실기기 미노출 증거는 아직 false다. no-fill 또는 SDK 실패 시 게임은 광고 없이 계속되어야 한다.`,
    "",
    "## 미디어와 사람 증거",
    "",
    `- P2 manifest: BGM ${report.media.p2_bgm_count}/7, Voice ${report.media.p2_voice_count}/12`,
    `- 3단계 event-bound Voice: ${report.media.event_bound_voice_stage_coverage}/15`,
    `- generation/listening/casting: ${report.media.generation_complete}/${report.evidence_gates.human_listening_approved}/${report.evidence_gates.casting_approved}`,
    "- 생성 상태와 사람 청취·캐스팅·release 승인은 서로 대체하지 않는다.",
    "",
    "## Hard invariant 검사",
    "",
    "| 검사 | 결과 | 상세 |",
    "|---|---|---|",
    hardRows,
    "",
    "## Negative mutations",
    "",
    "| mutation | 결과 | 차단 검사 |",
    "|---|---|---|",
    negativeRows,
    "",
    "## 범위 밖",
    "",
    "package/lock 수정, CH10 미승인 route media 연결, 이미지·음성·BGM 생성, 사람 증거 import, 점수·GO 상승, 번들/dist/AIT, Git 작업, 배포는 수행하지 않았다.",
    ""
  ].join("\n");
}

function buildReport(inputs) {
  const evaluated = evaluate(inputs);
  const negativeMutations = Object.keys(NEGATIVE_MUTATIONS).map((name) => runNegativeMutation(name));
  const negativePassed = negativeMutations.every((item) => item.passed);
  const readinessGaps = evaluated.checks
    .filter((check) => check.severity === "readiness" && !check.passed)
    .map((check) => ({
      id: check.id,
      chapter_id: CHAPTER_IDS.find((chapterId) => check.id.startsWith(chapterId)) ?? null,
      category: check.category,
      detail: check.detail,
      remediation: remediationFor(check.id)
    }));
  const p2Bgm = (inputs.audioManifest.bgm ?? []).filter((item) => item.part_id === "P2");
  const p2Voice = (inputs.audioManifest.voice ?? []).filter((item) => item.part_id === "P2");
  const p2SceneVoice = (inputs.audioManifest.scene_voice ?? []).filter((item) => item.part_id === "P2");
  const voiceStagePairs = CHAPTER_IDS.flatMap((chapterId) =>
    THREE_STAGE_CONTRACT[chapterId].stages.map((stage) => ({ chapterId, stage }))
  );
  const coveredVoicePairs = voiceStagePairs.filter(({ chapterId, stage }) =>
    (inputs.stageVoice.cues ?? []).some((cue) => cue.chapter_id === chapterId && cue.event_id === stage.scene_id)
  );
  const auditIntegrityPassed = evaluated.hard_gate_passed && negativePassed;
  return {
    schema: "donggrol.part2.chapter_three_stage_audit.v1",
    generated_at: new Date().toISOString(),
    task_id: "T-113",
    active_spec: "20260714-donggrolgamebook-part1-4-950-quality-spine-v1",
    operational_phase: "applying-apr028-media-and-evidence-contract-repair",
    continuation_approval_ref: "APR-027",
    status: auditIntegrityPassed && evaluated.chapter_hardening_complete
      ? "chapter_hardening_complete_integration_gaps_remain"
      : "failed_closed_chapter_hardening_or_integrity_failure",
    audit_integrity_passed: auditIntegrityPassed,
    chapter_hardening_complete: evaluated.chapter_hardening_complete,
    automatic_content_candidate_ready: evaluated.automatic_content_candidate_ready,
    integration_ready: evaluated.integration_ready,
    content_mutated_by_audit: false,
    package_mutated_by_audit: false,
    runtime_export_written_by_audit: false,
    input_evidence: {
      part1_automatic_gate: inputEvidence(PART1_AUDIT),
      chapters: Object.fromEntries(CHAPTER_IDS.map((chapterId) => [chapterId, inputEvidence(inputs.chapterFiles[chapterId])])),
      runtime_pack: inputEvidence(RUNTIME_PACK),
      audio_manifest: inputEvidence(AUDIO_MANIFEST),
      media_pack: inputEvidence(MEDIA_PACK),
      art_overrides: inputEvidence(ART_OVERRIDES),
      toss_surface: inputEvidence(TOSS_SURFACE),
      app_runtime: inputEvidence(APP_RUNTIME),
      toss_consumer: inputEvidence(TOSS_CONSUMER)
    },
    frozen_baseline: BASELINE,
    p1_dependency: {
      schema: inputs.part1Audit.schema,
      automatic_passed: inputs.part1Audit.automatic_passed === true,
      passed_checks: (inputs.part1Audit.checks ?? []).filter((check) => check.passed === true).length,
      total_checks: inputs.part1Audit.checks?.length ?? 0,
      human_evidence_imported: inputs.part1Audit.human_evidence_imported === true,
      human_timing_proven: inputs.part1Audit.human_timing_proven === true,
      release_go: inputs.part1Audit.release_go === true
    },
    chapter_fingerprints: evaluated.chapter_fingerprints,
    three_stage_contract: THREE_STAGE_CONTRACT,
    chapter_stage_results: evaluated.chapter_stage_results,
    checks: evaluated.checks,
    hard_check_summary: {
      passed: evaluated.checks.filter((check) => check.severity === "hard" && check.passed).length,
      total: evaluated.hard_check_count
    },
    readiness_check_summary: {
      passed: evaluated.checks.filter((check) => check.severity === "readiness" && check.passed).length,
      total: evaluated.readiness_check_count,
      gaps: readinessGaps.length
    },
    readiness_gaps: readinessGaps,
    negative_mutations: negativeMutations,
    media: {
      p2_bgm_count: p2Bgm.length,
      p2_voice_anchor_count: p2Voice.length,
      p2_scene_voice_count: p2SceneVoice.length,
      event_bound_voice_stage_coverage: coveredVoicePairs.length,
      event_bound_voice_stage_target: voiceStagePairs.length,
      generation_complete: inputs.audioManifest.generation_complete === true,
      human_listening_approved: inputs.audioManifest.human_listening_approved === true,
      casting_approved: inputs.audioManifest.voice_casting_approved === true,
      release_go_allowed: inputs.audioManifest.release_go_allowed === true
    },
    toss_bottom_banner_contract: {
      placement: "bottom_banner_reserved_only",
      critical_event_sets_frozen: true,
      event_level_metadata_marker: CRITICAL_AD_MARKER,
      event_level_blackout_metadata_authored: CHAPTER_IDS.every((chapterId) =>
        evaluated.chapter_stage_results[chapterId].critical_ad_blackout_metadata_authored
      ),
      general_surface_guard_present: evaluated.checks.find((check) => check.id === "TOSS_general_surface_ad_guard")?.passed === true,
      event_level_runtime_blackout_proven: evaluated.checks.find((check) => check.id === "TOSS_event_level_blackout_runtime")?.passed === true,
      physical_toss_webview_blackout_proven: false,
      banner_slot_implemented_by_this_audit: false,
      sdk_implemented_by_this_audit: false,
      no_fill_or_sdk_failure: "continue_adless"
    },
    evidence_gates: { ...FALSE_EVIDENCE },
    excluded_actions: [
      "package.json mutation",
      "package-lock.json mutation",
      "CH10 route-media binding without separately approved keys",
      "image/audio generation",
      "human evidence import",
      "score uplift",
      "bundle",
      "git commit/push/reset/rebase/merge/stash/clean",
      "deploy"
    ]
  };
}

function main() {
  const selfTestArg = process.argv.find((argument) => argument.startsWith("--self-test="));
  const noWrite = process.argv.includes("--no-write");
  if (selfTestArg) {
    const name = selfTestArg.slice("--self-test=".length);
    process.stdout.write(`${JSON.stringify(runNegativeMutation(name), null, 2)}\n`);
    return;
  }
  const inputs = loadInputs();
  const report = buildReport(inputs);
  if (!report.audit_integrity_passed || !report.chapter_hardening_complete) {
    const failed = report.checks.filter((check) => check.severity === "hard" && !check.passed).map((check) => check.id);
    const hardeningFailed = report.checks
      .filter((check) => ["three_stage", "chapter_mechanic", "toss_ad_boundary"].includes(check.category) && !check.passed)
      .map((check) => check.id);
    throw new Error(`P2 three-stage hardening failed closed: ${[...failed, ...hardeningFailed].join(",")}`);
  }
  if (!noWrite) {
    fs.mkdirSync(path.dirname(REPORT_JSON), { recursive: true });
    fs.writeFileSync(REPORT_JSON, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    fs.writeFileSync(REPORT_MD, `${markdown(report)}\n`, "utf8");
  }
  process.stdout.write(`${JSON.stringify({
    status: report.status,
    chapter_hardening_complete: report.chapter_hardening_complete,
    hard_checks: report.hard_check_summary,
    readiness_checks: report.readiness_check_summary,
    negative_mutations: `${report.negative_mutations.filter((item) => item.passed).length}/${report.negative_mutations.length}`,
    audit_content_mutated: false,
    package_mutated: false,
    runtime_export_written_by_audit: false,
    report_written: !noWrite
  }, null, 2)}\n`);
}

try {
  main();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
  process.exitCode = 1;
}
