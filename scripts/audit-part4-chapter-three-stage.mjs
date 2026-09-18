import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020.js";

const root = process.cwd();
const chapterIds = ["CH16", "CH17", "CH18", "CH19", "CH20"];
const routes = ["order", "witness", "solidarity"];
const routeValues = { order: "order_score", witness: "witness_score", solidarity: "solidarity_score" };
const expectedEndingIds = [
  "P4_END_ORDERED_SELECTION",
  "P4_END_GATE_BROKEN",
  "P4_END_WITNESSED_REDESIGN",
  "P4_END_ARCHIVE_OF_ABSENCE",
  "P4_END_LAST_RECEIVER"
];
const expectedVerdictChoiceIds = [
  "ch20_verdict_order",
  "ch20_verdict_gate",
  "ch20_verdict_witness",
  "ch20_verdict_archive",
  "ch20_verdict_receiver"
];
const ENDING_VOICE_SCREEN_BINDING_PATTERN =
  /runtime\.ui_screen\s*===\s*["']result_summary["']\s*\|\|\s*runtime\.ui_screen\s*===\s*["']ending_gallery["'][\s\S]{0,80}?&&\s*endingVoiceSensitive/u;
const chapterPaths = Object.fromEntries(chapterIds.map((chapterId) => [
  chapterId,
  path.join(root, "private", "content", "data", "chapters", `${chapterId.toLowerCase()}.json`)
]));
const sourcePaths = {
  wave12: path.join(root, "docs", "ops", "PART4_WAVE12_CLOSEOUT.json"),
  finale: path.join(root, "docs", "ops", "PART4_CH20_FINALE_AUDIT.json"),
  scorecard: path.join(root, "docs", "ops", "PART1_4_950_SCORECARD_AUDIT.json"),
  seals: path.join(root, "docs", "ops", "PART1_4_COMPLETION_SEALS.json"),
  app: path.join(root, "packages", "app-runtime", "src", "App.tsx"),
  surface: path.join(root, "packages", "app-runtime", "src", "toss", "surfaceState.ts"),
  surfaceSchema: path.join(root, "schemas", "toss-surface-state.schema.json")
};
const noWrite = process.argv.includes("--no-write");
const selfTest = process.argv.find((argument) => argument.startsWith("--self-test-")) ?? null;

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function sha256File(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

const baseState = {
  chapters: Object.fromEntries(chapterIds.map((chapterId) => [chapterId, readJson(chapterPaths[chapterId])])),
  wave12: readJson(sourcePaths.wave12),
  finale: readJson(sourcePaths.finale),
  scorecard: readJson(sourcePaths.scorecard),
  seals: readJson(sourcePaths.seals),
  appSource: fs.readFileSync(sourcePaths.app, "utf8"),
  surfaceSource: fs.readFileSync(sourcePaths.surface, "utf8"),
  surfaceSchema: readJson(sourcePaths.surfaceSchema)
};

function cloneState() {
  return structuredClone(baseState);
}

function event(state, chapterId, eventId) {
  return state.chapters[chapterId]?.events?.find((entry) => entry.event_id === eventId) ?? null;
}

function choice(state, chapterId, eventId, choiceId) {
  return event(state, chapterId, eventId)?.choices?.find((entry) => entry.choice_id === choiceId) ?? null;
}

function effects(target) {
  return [
    ...(target?.on_enter_effects ?? []),
    ...(target?.on_complete_effects ?? []),
    ...((target?.effects ?? [])),
    ...(target?.choices ?? []).flatMap((entry) => entry.effects ?? [])
  ];
}

function hasEffect(target, expected) {
  return effects(target).some((effect) => Object.entries(expected).every(([key, value]) => effect?.[key] === value));
}

function effectValue(target, op, effectTarget) {
  return effects(target).find((effect) => effect.op === op && effect.target === effectTarget)?.value;
}

function eventText(target) {
  return [
    target?.title,
    target?.text?.summary,
    ...(target?.text?.body ?? []),
    target?.text?.carry_line,
    ...(target?.text?.scene_blocks ?? []).flatMap((block) => [block.speaker_label, ...(block.lines ?? [])])
  ].filter(Boolean).join("\n");
}

function hasTokens(target, tokens) {
  const text = eventText(target);
  return tokens.every((token) => text.includes(token));
}

function allChoicesNext(target, eventId) {
  return (target?.choices ?? []).length > 0 && target.choices.every((entry) => entry.next_event_id === eventId);
}

function exactOrder(actual, expected) {
  return JSON.stringify(actual) === JSON.stringify(expected);
}

function resultClosesChapter(state, chapterId, route) {
  const result = event(state, chapterId, `EV_${chapterId}_RESULT_${route.toUpperCase()}`);
  return hasEffect(result?.choices?.[0], { op: "set_flag", target: `flag:${chapterId.toLowerCase()}_chapter_closed`, value: true })
    && result?.choices?.[0]?.next_event_id === `END_${chapterId}_RESOLVED`;
}

function stageRow(chapterId, stage, eventIds, pass, detail) {
  return { chapter_id: chapterId, stage, event_ids: eventIds, pass, detail };
}

function evaluate(state) {
  const ch16Entry = event(state, "CH16", "EV_CH16_ENTRY");
  const ch16Route = event(state, "CH16", "EV_CH16_ROUTE");
  const ch16Hook = exactOrder(
    (ch16Entry?.choices ?? []).map((entry) => entry.choice_id),
    ["ch16_entry_from_evidence", "ch16_entry_from_reserve", "ch16_entry_from_sacrifice", "ch16_entry_standalone"]
  ) && allChoicesNext(ch16Entry, "EV_CH16_ROUTE")
    && hasEffect(ch16Entry, { op: "set_flag", target: "flag:ch16_entry", value: true })
    && hasTokens(ch16Entry, ["P3", "인계", "서진서"]);
  const ch16Decision = routes.every((route) => {
    const target = choice(state, "CH16", "EV_CH16_ROUTE", `ch16_route_${route}`);
    return hasEffect(target, { op: "set_route", target: "route.current", value: routeValues[route] })
      && hasEffect(target, { op: "set_flag", target: "flag:ch16_route_locked", value: true })
      && hasEffect(target, { op: "set_flag", target: `flag:p4.successor_${route}`, value: true })
      && hasEffect(target, { op: "set_value", target: "p4.successor_mandate", value: `successor_mandate_${route}` });
  }) && hasTokens(ch16Route, ["후계", "권한", "완장"]);
  const ch16Payoff = routes.every((route) => {
    const target = event(state, "CH16", `EV_CH16_RESULT_${route.toUpperCase()}`);
    return (target?.conditions ?? []).includes(`route.current=${routeValues[route]}`)
      && (target?.conditions ?? []).includes("flag:ch16_boss_clear")
      && hasEffect({ effects: target?.on_enter_effects }, { op: "set_flag", target: `flag:p4.successor_payoff_${route}`, value: true })
      && hasTokens(target, ["신도겸", "후계", "수문"])
      && resultClosesChapter(state, "CH16", route);
  });

  const ch17Entry = event(state, "CH17", "EV_CH17_ENTRY");
  const ch17Route = event(state, "CH17", "EV_CH17_ROUTE");
  const gateFacts = {
    capacity: effectValue(ch17Entry, "set_value", "p4.gate_capacity_limit"),
    manifest: effectValue(ch17Entry, "set_value", "p4.gate_manifest_headcount"),
    actual: effectValue(ch17Entry, "set_value", "p4.gate_actual_headcount"),
    over: effectValue(ch17Entry, "set_value", "p4.gate_over_capacity")
  };
  const ch17Hook = gateFacts.capacity === 120 && gateFacts.manifest === 120 && gateFacts.actual === 152 && gateFacts.over === 32
    && routes.every((route) => effects(ch17Entry).some((effect) => effect.target === `flag:p4.successor_mandate_readback_${route}`
      && effect.meta?.if === `p4.successor_mandate=successor_mandate_${route}`))
    && hasTokens(ch17Entry, ["정격", "120", "실인원", "152", "32명"]);
  const gatePolicy = { order: "capacity_lock", witness: "manifest_reconciliation_hold", solidarity: "overflow_bridge" };
  const ch17Decision = routes.every((route) => {
    const target = choice(state, "CH17", "EV_CH17_ROUTE", `ch17_route_${route}`);
    return hasEffect(target, { op: "set_flag", target: `flag:p4.gate_manifest_${route}`, value: true })
      && hasEffect(target, { op: "set_value", target: "p4.gate_closure_policy", value: gatePolicy[route] })
      && hasEffect(target, { op: "set_flag", target: `flag:p4.gate_closure_responsibility_${route}`, value: true });
  }) && hasTokens(ch17Route, ["120", "152", "32명", "책임"]);
  const ch17Payoff = routes.every((route) => {
    const target = event(state, "CH17", `EV_CH17_RESULT_${route.toUpperCase()}`);
    return hasEffect({ effects: target?.on_enter_effects }, { op: "set_flag", target: `flag:p4.gate_responsibility_paid_${route}`, value: true })
      && hasTokens(target, ["책임", "청문"])
      && resultClosesChapter(state, "CH17", route);
  });

  const ch18Entry = event(state, "CH18", "EV_CH18_ENTRY");
  const hearing = event(state, "CH18", "EV_CH18_HEARING");
  const vote = event(state, "CH18", "EV_CH18_VOTE");
  const ch18Hook = routes.every((route) => effects(ch18Entry).some((effect) => effect.target === `flag:p4.gate_hearing_readback_${route}`
    && effect.meta?.if === `flag:p4.gate_responsibility_paid_${route}`))
    && hasTokens(ch18Entry, ["청문", "카메라", "대기열"]);
  const procedureChoices = [
    ["ch18_hearing_order", "ordered_questions", "flag:p4.hearing_procedure_kept"],
    ["ch18_hearing_open", "open_floor", "flag:p4.hearing_floor_opened"]
  ];
  const ch18Decision = procedureChoices.every(([choiceId, procedure, flag]) => {
    const target = choice(state, "CH18", "EV_CH18_HEARING", choiceId);
    return hasEffect(target, { op: "set_value", target: "p4.hearing_procedure_choice", value: procedure })
      && hasEffect(target, { op: "set_flag", target: flag, value: true })
      && target?.next_event_id === "EV_CH18_VOTE";
  }) && routes.every((route) => {
    const target = choice(state, "CH18", "EV_CH18_VOTE", `ch18_vote_${route === "order" ? "hold" : route === "witness" ? "record" : "open"}`);
    return hasEffect(target, { op: "set_flag", target: `flag:p4.verdict_seed_${route}`, value: true })
      && hasEffect(target, { op: "set_value", target: "p4.hearing_verdict_seed", value: route })
      && target?.next_event_id === "EV_CH18_BOSS";
  });
  const draft = event(state, "CH19", "EV_CH19_VERDICT_DRAFT");
  const ch18Payoff = routes.every((route) => {
    const result = event(state, "CH18", `EV_CH18_RESULT_${route.toUpperCase()}`);
    const draftChoice = choice(state, "CH19", "EV_CH19_VERDICT_DRAFT", `ch19_draft_${route}`);
    return hasTokens(result, ["판결 씨앗", "외해 전초", "초안"])
      && resultClosesChapter(state, "CH18", route)
      && (draftChoice?.conditions ?? []).includes(`flag:p4.verdict_seed_${route}`)
      && hasEffect(draftChoice, { op: "set_flag", target: "flag:p4.hearing_callback_procedure", value: true })
      && hasEffect(draftChoice, { op: "set_flag", target: "flag:p4.hearing_callback_floor", value: true });
  });

  const ch19Entry = event(state, "CH19", "EV_CH19_ENTRY");
  const ch19Route = event(state, "CH19", "EV_CH19_ROUTE");
  const ch19Hook = hasTokens(ch19Entry, ["CH18", "청문", "다시 협상", "초안"])
    && hasEffect(ch19Route, { op: "set_flag", target: "flag:p4.political_confrontation_opened", value: true });
  const ch19Decision = routes.every((route) => {
    const target = choice(state, "CH19", "EV_CH19_VERDICT_DRAFT", `ch19_draft_${route}`);
    return (target?.conditions ?? []).includes(`flag:p4.verdict_seed_${route}`)
      && (target?.conditions ?? []).includes(`route.current=${routeValues[route]}`)
      && hasEffect(target, { op: "set_flag", target: `flag:p4.execution_lock_${route}`, value: true })
      && hasEffect(target, { op: "set_value", target: "p4.locked_verdict_key", value: `locked_verdict_${route}` })
      && target?.next_event_id === "EV_CH19_BOSS";
  }) && hasTokens(draft, ["재협상", "잠근", "집행선"]);
  const ch20Route = event(state, "CH20", "EV_CH20_ROUTE");
  const ch19Payoff = routes.every((route) => {
    const result = event(state, "CH19", `EV_CH19_RESULT_${route.toUpperCase()}`);
    const confirmation = choice(state, "CH20", "EV_CH20_ROUTE", `ch20_route_${route}`);
    return hasEffect({ effects: result?.on_enter_effects }, { op: "set_flag", target: `flag:p4.lock_preview_confirmed_${route}`, value: true })
      && hasTokens(result, ["판결문", "독도의 문", "집행선"])
      && (confirmation?.conditions ?? []).includes(`flag:p4.execution_lock_${route}`)
      && resultClosesChapter(state, "CH19", route);
  });

  const ch20Entry = event(state, "CH20", "EV_CH20_ENTRY");
  const recallP1 = event(state, "CH20", "EV_CH20_RECALL_P1");
  const recallP2 = event(state, "CH20", "EV_CH20_RECALL_P2");
  const recallP3 = event(state, "CH20", "EV_CH20_RECALL_P3");
  const ch20Hook = allChoicesNext(ch20Entry, "EV_CH20_RECALL_P1")
    && allChoicesNext(recallP1, "EV_CH20_RECALL_P2")
    && allChoicesNext(recallP2, "EV_CH20_RECALL_P3")
    && allChoicesNext(recallP3, "EV_CH20_ROUTE")
    && hasTokens(ch20Entry, ["세 Part", "최종 판결"]);
  const verdict = event(state, "CH20", "EV_CH20_VERDICT");
  const endingIds = (state.chapters.CH20.ending_matrix ?? []).map((ending) => ending.ending_id);
  const verdictChoiceIds = (verdict?.choices ?? []).map((entry) => entry.choice_id);
  const endingBindings = (verdict?.choices ?? []).map((entry) => ({
    choice_id: entry.choice_id,
    epilogue: effectValue(entry, "set_value", "p4.ending_epilogue_key"),
    audio: effectValue(entry, "set_value", "p4.ending_audio_key"),
    voice: effectValue(entry, "set_value", "p4.ending_voice_anchor")
  }));
  const ch20Decision = routes.every((route) => {
    const target = choice(state, "CH20", "EV_CH20_ROUTE", `ch20_route_${route}`);
    return (target?.conditions ?? []).includes(`flag:p4.execution_lock_${route}`)
      && hasEffect(target, { op: "set_flag", target: "flag:ch20_route_locked", value: true });
  }) && exactOrder(verdictChoiceIds, expectedVerdictChoiceIds)
    && hasTokens(ch20Route, ["잠긴", "바꾸지 못"]);
  const endingOrderAndBindingPass = exactOrder(endingIds, expectedEndingIds)
    && exactOrder((state.chapters.CH20.ending_matrix ?? []).map((ending) => ending.priority), [100, 99, 98, 97, 96])
    && endingBindings.length === 5
    && new Set(endingBindings.map((entry) => entry.epilogue)).size === 5
    && new Set(endingBindings.map((entry) => entry.audio)).size === 5
    && new Set(endingBindings.map((entry) => entry.voice)).size === 5
    && (verdict?.choices ?? []).every((entry, index) => hasEffect(entry, { op: "set_flag", target: `flag:ch20_ending_${String.fromCharCode(97 + index)}`, value: true })
      && hasEffect(entry, { op: "set_flag", target: "flag:ch20_chapter_closed", value: true })
      && entry.next_event_id === "END_CH20_RESOLVED");

  const endingPlaybackState = {
    schema: "donggrol.toss_surface_state.v1",
    part_id: "P4",
    chapter_id: "CH20",
    screen: "ending_gallery",
    phase: "ending",
    checkpoint_id: "CH20:ending_gallery:playback",
    is_loading: false,
    is_cutscene: true,
    is_combat_critical: false,
    is_ad_blackout: false,
    has_blocking_modal: false,
    ad_eligible: false
  };
  const validateSurface = new Ajv2020({ allErrors: true, strict: false, validateFormats: false }).compile(state.surfaceSchema);
  const validPlaybackState = Boolean(validateSurface(endingPlaybackState));
  const unsafePlaybackStateRejected = Boolean(validateSurface({ ...endingPlaybackState, ad_eligible: true })) === false;
  const playbackDiagnostics = {
    schema_accepts_blocked_state: validPlaybackState,
    schema_rejects_ad_true: unsafePlaybackStateRejected,
    app_tracks_media_playback: state.appSource.includes("mediaPlaybackActive ||"),
    app_tracks_ending_voice: state.appSource.includes("endingVoiceSensitive"),
    app_binds_result_or_gallery_voice: ENDING_VOICE_SCREEN_BINDING_PATTERN.test(state.appSource),
    app_captures_media_lifecycle: state.appSource.includes("onPlayCapture")
      && state.appSource.includes("onPauseCapture")
      && state.appSource.includes("onEndedCapture"),
    surface_maps_reveal_to_cutscene: state.surfaceSource.includes("const isCutscene =")
      && state.surfaceSource.includes("|| isNarrativeRevealing"),
    surface_blocks_cutscene_ad: state.surfaceSource.includes("!isCutscene")
  };
  const runtimePlaybackGuard = Object.values(playbackDiagnostics).every(Boolean);
  const endingPlaybackAdBlocked = validPlaybackState && unsafePlaybackStateRejected && runtimePlaybackGuard;
  const ch20Payoff = endingOrderAndBindingPass
    && (state.chapters.CH20.ending_matrix ?? []).every((ending) => ending.summary?.length > 40 && ending.hint?.length > 10)
    && endingPlaybackAdBlocked;

  const stages = [
    stageRow("CH16", "Hook", ["EV_CH16_ENTRY"], ch16Hook, "P3 handoff or explicit standalone entry frames inherited responsibility."),
    stageRow("CH16", "Decision", ["EV_CH16_ROUTE"], ch16Decision, "Three successor mandates lock order, witness, or solidarity authority."),
    stageRow("CH16", "Payoff", routes.map((route) => `EV_CH16_RESULT_${route.toUpperCase()}`), ch16Payoff, "Shin Dogyeom pays off each inherited mandate and carries its debt to CH17."),
    stageRow("CH17", "Hook", ["EV_CH17_ENTRY"], ch17Hook, "Capacity 120, manifest 120, actual 152, and overflow 32 are explicit state."),
    stageRow("CH17", "Decision", ["EV_CH17_ROUTE"], ch17Decision, "Each route binds a closure policy and named responsibility."),
    stageRow("CH17", "Payoff", routes.map((route) => `EV_CH17_RESULT_${route.toUpperCase()}`), ch17Payoff, "Paid gate responsibility is recorded and carried into the hearing."),
    stageRow("CH18", "Hook", ["EV_CH18_ENTRY"], ch18Hook, "CH17 paid responsibility is read back when the public hearing opens."),
    stageRow("CH18", "Decision", ["EV_CH18_HEARING", "EV_CH18_VOTE"], ch18Decision, "Procedure and three verdict seeds are separate irreversible decisions."),
    stageRow("CH18", "Payoff", routes.map((route) => `EV_CH18_RESULT_${route.toUpperCase()}`).concat("EV_CH19_VERDICT_DRAFT"), ch18Payoff, "Hearing procedure and seed are carried into every CH19 draft branch."),
    stageRow("CH19", "Hook", ["EV_CH19_ENTRY", "EV_CH19_ROUTE"], ch19Hook, "The political confrontation opens with CH18 evidence and no re-negotiation promise."),
    stageRow("CH19", "Decision", ["EV_CH19_VERDICT_DRAFT"], ch19Decision, "Each seed locks one irreversible execution key."),
    stageRow("CH19", "Payoff", routes.map((route) => `EV_CH19_RESULT_${route.toUpperCase()}`).concat("EV_CH20_ROUTE"), ch19Payoff, "Each result previews and confirms the matching CH20 execution lock."),
    stageRow("CH20", "Hook", ["EV_CH20_ENTRY", "EV_CH20_RECALL_P1", "EV_CH20_RECALL_P2", "EV_CH20_RECALL_P3"], ch20Hook, "P1-P3 lineage returns in a fixed recall chain before final execution."),
    stageRow("CH20", "Decision", ["EV_CH20_ROUTE", "EV_CH20_VERDICT"], ch20Decision, "Only the CH19-locked route is confirmed before one of five verdicts is executed."),
    stageRow("CH20", "Payoff", ["EV_CH20_VERDICT", "ending_matrix", "runtime ending playback"], ch20Payoff, "Five endings preserve exact order and distinct epilogue/audio/voice keys; playback is ad-free.")
  ];

  const p4Score = (state.scorecard.parts ?? []).find((part) => part.part_id === "P4") ?? {};
  const p4Seal = (state.seals.seals ?? []).find((seal) => seal.part_id === "P4") ?? {};
  const evidenceBoundary = state.wave12.human_immersion_proven === false
    && state.wave12.human_audio_listening_proven === false
    && state.wave12.physical_device_proven === false
    && state.wave12.release_go_allowed === false
    && state.finale.human_visual_quality_proven === false
    && state.finale.human_listening_proven === false
    && state.finale.release_go_allowed === false
    && Number(p4Score.release_evidence_score ?? 0) < 950
    && p4Score.release_go_allowed === false
    && p4Seal.seal_state === "draft"
    && p4Seal.go_status === "NO_GO";
  const closeoutRegression = state.wave12.pass === true
    && state.wave12.status === "automatic_part4_closeout_contract_passed_human_play_pending"
    && state.finale.pass === true
    && (state.wave12.checks ?? []).every((check) => check.pass === true);

  const checks = [
    { id: "P4-3STAGE-001", pass: stages.length === 15 && stages.every((stage) => stage.pass), detail: `chapter stage rows ${stages.filter((stage) => stage.pass).length}/15` },
    { id: "P4-3STAGE-002", pass: ch16Hook && ch16Decision && ch16Payoff, detail: "CH16 successor authority has distinct handoff, mandate, and Shin Dogyeom payoff stages" },
    { id: "P4-3STAGE-003", pass: ch17Hook && ch17Decision && ch17Payoff, detail: `CH17 gate capacity/manifest/actual/overflow=${gateFacts.capacity}/${gateFacts.manifest}/${gateFacts.actual}/${gateFacts.over}` },
    { id: "P4-3STAGE-004", pass: ch18Hook && ch18Decision && ch18Payoff, detail: "CH18 procedure and verdict seed are consumed by every CH19 draft branch" },
    { id: "P4-3STAGE-005", pass: ch19Hook && ch19Decision && ch19Payoff, detail: "CH19 irreversible lock preview is confirmed by the matching CH20 route" },
    { id: "P4-3STAGE-006", pass: ch20Hook && ch20Decision && endingOrderAndBindingPass, detail: `CH20 ending IDs/order and unique epilogue/audio/voice bindings=${endingBindings.length}` },
    { id: "P4-3STAGE-007", pass: endingPlaybackAdBlocked, detail: "CH20 result/gallery media or voice-sensitive playback sets cutscene state and rejects ad_eligible=true" },
    { id: "P4-3STAGE-008", pass: closeoutRegression, detail: "existing Wave12 12/12 closeout and CH20 finale audits remain passing inputs" },
    { id: "P4-3STAGE-009", pass: evidenceBoundary, detail: `human/listening/device/950/release remain false/pending; current score=${p4Score.release_evidence_score ?? 0}; seal=${p4Seal.seal_state ?? "missing"}` },
    { id: "P4-3STAGE-010", pass: true, detail: "audit is read-only against content/runtime inputs and does not claim T-115 completion" }
  ];
  return {
    pass: checks.every((check) => check.pass),
    stages,
    checks,
    metrics: {
      gate_facts: gateFacts,
      ending_ids: endingIds,
      ending_bindings: endingBindings,
      ending_playback_ad_blocked: endingPlaybackAdBlocked,
      ending_playback_diagnostics: playbackDiagnostics,
      release_evidence_score: Number(p4Score.release_evidence_score ?? 0),
      seal_state: p4Seal.seal_state ?? "missing"
    }
  };
}

const mutationDefinitions = [
  {
    id: "ch16_succession_payoff",
    expected_check: "P4-3STAGE-002",
    mutate(state) {
      event(state, "CH16", "EV_CH16_RESULT_ORDER").on_enter_effects = [];
    }
  },
  {
    id: "ch17_gate_capacity",
    expected_check: "P4-3STAGE-003",
    mutate(state) {
      effects(event(state, "CH17", "EV_CH17_ENTRY")).find((effect) => effect.target === "p4.gate_capacity_limit").value = 121;
    }
  },
  {
    id: "ch18_hearing_carry",
    expected_check: "P4-3STAGE-004",
    mutate(state) {
      const target = choice(state, "CH19", "EV_CH19_VERDICT_DRAFT", "ch19_draft_witness");
      target.effects = target.effects.filter((effect) => effect.target !== "flag:p4.hearing_callback_floor");
    }
  },
  {
    id: "ch19_lock_preview",
    expected_check: "P4-3STAGE-005",
    mutate(state) {
      event(state, "CH19", "EV_CH19_RESULT_SOLIDARITY").on_enter_effects = [];
    }
  },
  {
    id: "ch20_ending_order",
    expected_check: "P4-3STAGE-006",
    mutate(state) {
      state.chapters.CH20.ending_matrix.reverse();
    }
  },
  {
    id: "ch20_ending_media_binding",
    expected_check: "P4-3STAGE-006",
    mutate(state) {
      const first = choice(state, "CH20", "EV_CH20_VERDICT", "ch20_verdict_order");
      effects(first).find((effect) => effect.target === "p4.ending_audio_key").value = "p4_end_gate_broken";
    }
  },
  {
    id: "ending_playback_ad",
    expected_check: "P4-3STAGE-007",
    mutate(state) {
      const before = state.appSource;
      state.appSource = before.replace("mediaPlaybackActive ||", "false ||");
      if (state.appSource === before) {
        throw new Error("ending-playback media mutation did not alter App.tsx");
      }
    }
  },
  {
    id: "ending_voice_screen_binding",
    expected_check: "P4-3STAGE-007",
    mutate(state) {
      const before = state.appSource;
      state.appSource = before.replace(
        /\)\s*&&\s*endingVoiceSensitive/u,
        ") && false"
      );
      if (state.appSource === before) {
        throw new Error("ending voice screen-binding mutation did not alter App.tsx");
      }
    }
  },
  {
    id: "false_release_proof",
    expected_check: "P4-3STAGE-009",
    mutate(state) {
      state.wave12.human_immersion_proven = true;
      state.wave12.release_go_allowed = true;
    }
  }
];

function runMutation(definition) {
  const state = cloneState();
  definition.mutate(state);
  const result = evaluate(state);
  const expected = result.checks.find((check) => check.id === definition.expected_check);
  return {
    id: definition.id,
    expected_check: definition.expected_check,
    caught: result.pass === false && expected?.pass === false
  };
}

const baseResult = evaluate(baseState);
const negativeMutations = mutationDefinitions.map(runMutation);

if (selfTest) {
  const id = selfTest.slice("--self-test-".length).replaceAll("-", "_");
  const result = negativeMutations.find((entry) => entry.id === id);
  if (!result) throw new Error(`Unknown self-test: ${selfTest}`);
  if (!result.caught) {
    console.error(`[part4-chapter-three-stage] negative mutation escaped: ${result.id}`);
    process.exit(1);
  }
  console.log(`[part4-chapter-three-stage] negative mutation detected: ${result.id}`);
  process.exit(0);
}

const pass = baseResult.pass && negativeMutations.every((entry) => entry.caught);
const generatedAt = new Date().toISOString();
const report = {
  schema: "donggrol.part4.chapter_three_stage_audit.v1",
  generated_at: generatedAt,
  approval_ref: "APR-026",
  task_id: "T-115-preflight-review",
  pass,
  status: pass ? "automatic_part4_three_stage_preflight_passed_t115_pending" : "part4_three_stage_preflight_failed",
  t115_complete: false,
  content_mutation_performed: false,
  chapter_order: chapterIds,
  stage_contract: ["Hook", "Decision", "Payoff"],
  stages: baseResult.stages,
  checks: baseResult.checks,
  metrics: baseResult.metrics,
  evidence_boundary: {
    human_immersion_proven: false,
    human_listening_proven: false,
    physical_device_proven: false,
    score_950_proven: false,
    release_go_allowed: false,
    reason: "automatic preflight cannot create human, listening, device, 950, or release proof"
  },
  negative_mutations: negativeMutations,
  source_hashes: {
    ...Object.fromEntries(chapterIds.map((chapterId) => [chapterPaths[chapterId].slice(root.length + 1).replaceAll("\\", "/"), sha256File(chapterPaths[chapterId])])),
    "docs/ops/PART4_WAVE12_CLOSEOUT.json": sha256File(sourcePaths.wave12),
    "docs/ops/PART4_CH20_FINALE_AUDIT.json": sha256File(sourcePaths.finale),
    "packages/app-runtime/src/App.tsx": sha256File(sourcePaths.app),
    "packages/app-runtime/src/toss/surfaceState.ts": sha256File(sourcePaths.surface),
    "schemas/toss-surface-state.schema.json": sha256File(sourcePaths.surfaceSchema)
  }
};

if (!noWrite) {
  const jsonPath = path.join(root, "docs", "ops", "PART4_CHAPTER_THREE_STAGE_AUDIT.json");
  const markdownPath = path.join(root, "docs", "ops", "PART4_CHAPTER_THREE_STAGE_AUDIT.md");
  fs.writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  fs.writeFileSync(markdownPath, `${[
    "# Part 4 Chapter Three-Stage Preflight Audit",
    "",
    "- approval/task: APR-026 / T-115 preflight REVIEW",
    `- pass: ${pass}`,
    `- status: ${report.status}`,
    "- T-115 complete: false",
    "- content mutation: false",
    "- human/listening/device/950/release: false / false / false / false / false",
    `- negative mutations: ${negativeMutations.filter((entry) => entry.caught).length}/${negativeMutations.length}`,
    "",
    "## Chapter stages",
    "",
    "| Chapter | Stage | Pass | Events | Detail |",
    "| --- | --- | --- | --- | --- |",
    ...baseResult.stages.map((stage) => `| ${stage.chapter_id} | ${stage.stage} | ${stage.pass} | ${stage.event_ids.join(", ")} | ${stage.detail} |`),
    "",
    "## Checks",
    "",
    "| Check | Pass | Detail |",
    "| --- | --- | --- |",
    ...baseResult.checks.map((check) => `| ${check.id} | ${check.pass} | ${check.detail} |`),
    "",
    "## Negative mutations",
    "",
    "| Mutation | Expected check | Caught |",
    "| --- | --- | --- |",
    ...negativeMutations.map((entry) => `| ${entry.id} | ${entry.expected_check} | ${entry.caught} |`),
    ""
  ].join("\n")}\n`, "utf8");
}

console.log(`[part4-chapter-three-stage] pass=${pass} stages=${baseResult.stages.filter((stage) => stage.pass).length}/15 checks=${baseResult.checks.filter((check) => check.pass).length}/${baseResult.checks.length} mutations=${negativeMutations.filter((entry) => entry.caught).length}/${negativeMutations.length} t115=false`);
if (!pass) {
  console.error(JSON.stringify({
    failed_stages: baseResult.stages.filter((stage) => !stage.pass).map((stage) => `${stage.chapter_id}:${stage.stage}`),
    failed_checks: baseResult.checks.filter((check) => !check.pass).map((check) => ({ id: check.id, detail: check.detail })),
    ending_playback_diagnostics: baseResult.metrics.ending_playback_diagnostics
  }, null, 2));
}
if (!pass) process.exit(1);
