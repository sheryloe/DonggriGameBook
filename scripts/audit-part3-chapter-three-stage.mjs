import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const chapterIds = ["CH11", "CH12", "CH13", "CH14", "CH15"];
const routeNames = ["audit", "evidence", "reserve"];
const routeValues = {
  audit: "audit_lane",
  evidence: "evidence_lane",
  reserve: "reserve_lane"
};
const expectedEndingIds = [
  "P3_END_CERTIFIED_PASSAGE",
  "P3_END_PUBLIC_BREACH",
  "P3_END_COLD_MERCY",
  "P3_END_SEALED_RELAY",
  "P3_END_SACRIFICE_CORRIDOR"
];
const expectedEndingPriorities = [90, 88, 86, 92, 89];
const expectedSourceHashes = {
  CH11: "8084ff63c6fdc3c64ad6788507885382c56c4c4923b140efba38d88d777760f7",
  CH12: "0442c2c6cdcfbedafd2183c7b304f094672032f1f53c6bbb98d34fc0711eb7fd",
  CH13: "849048af41e4eefca2369e9a2821812fd2698422a98627d94757324c244a2e36",
  CH14: "f1baa772af4ce1c768f4420846503a58a5b3f9a1df7be10e846bdf9e3768d96a",
  CH15: "8f485ff9aba48760a216bc0ad7c5bb1ab8b47bd606eca1a4a6d371f7446228b2"
};
const expectedCanonicalSourceHashes = {
  CH11: "5f91a77bb841ae16b270b391bed817c70736da50d37ab03e739ba5892fa791f4",
  CH12: "dd30948a5bf382d8ce7fa768259d092cf4dd45fd19736ef6df70ecb761aacda7",
  CH13: "fd359f8bc9c7e7a255c9aa21ead8726f083425d7bae2aebd60623412b53e87ef",
  CH14: "30c782a7612a6c02237d289a3ce854e61060644fe85997fc44352681d30c4d67",
  CH15: "776c1d839feca716cb8138f5c36b5990eed749be307261e9d119cabda79d999d"
};
const expectedIdentityHashes = {
  CH11: "b02e48b1a98a8f47a9c826e18ba206bbc2c5d1166759cc0297d1bdde35632d1c",
  CH12: "d55007bf0dc4ac4fee8c336f20593da01645afc3335e0fb038d36e0a11d4c17f",
  CH13: "f84021734af8d1f6e0bb366cb77405d21559f9bd170bdda68d59785c39e4850a",
  CH14: "5a9cf7f2c807ddc507ad4865956c53bfb83fc1b6ddbbfa5b4d83e0e5a84992d8",
  CH15: "89d701f62871b2cefd812c4fe21fbed29dca3908391ee95a8856027cf6e7003c"
};
const expectedGameplayHashes = {
  CH11: "1a8d43d39cb012bb044e5d90049897e5a6ada3ebcb5f227b071f9d97a4819ec1",
  CH12: "faffa168bb20294bc71bce167ab11890f34d950aa5dde8fcc989720232d7f45c",
  CH13: "ea3f0580c1a354d5d0a51ced9229e947e63bad664821ac5a13f9e13e7078805c",
  CH14: "de3d03cf2bf026ce30d2ba72807422fa46a8f13c48bde3d4122082668b6d8f6c",
  CH15: "698a58ac8d6faccc9e1058a9680131a7e5b2dc15fcb1dc5dfee438322a9fc148"
};
const expectedVoiceChapterCounts = { CH11: 3, CH12: 2, CH13: 1, CH14: 2, CH15: 3 };
const expectedBgmAssets = [
  ["CH11", "EV_CH11_ENTRY", "bgm_p3_frozen_relay"],
  ["CH12", "EV_CH12_ENTRY", "bgm_p3_bias_evidence"],
  ["CH13", "EV_CH13_ENTRY", "bgm_p3_white_archive"],
  ["CH14", "EV_CH14_PREP", "bgm_p3_power_sacrifice"],
  ["CH15", "EV_CH15_BOSS", "bgm_p3_sealed_relay_climax"]
];
const expectedCh15VoiceEvents = ["EV_CH15_ENTRY", "EV_CH15_BOSS", "EV_CH15_RESULT"];
const copyOnlyChoiceFields = new Set([
  "label",
  "preview",
  "intent_tags",
  "gain_label",
  "cost_label",
  "risk_label",
  "condition_label",
  "condition_hint",
  "current_label"
]);

const chapterPaths = Object.fromEntries(chapterIds.map((chapterId) => [
  chapterId,
  path.join(root, "private", "content", "data", "chapters", `${chapterId.toLowerCase()}.json`)
]));
const sourcePaths = {
  wave12: path.join(root, "docs", "ops", "PART3_WAVE12_CLOSEOUT_AUDIT.json"),
  investigation: path.join(root, "docs", "ops", "PART3_FIRST_TEN_MINUTE_INVESTIGATION_AUDIT.json"),
  identity: path.join(root, "docs", "ops", "PART3_GAME_IDENTITY_AUDIT.json"),
  audioPack: path.join(root, "docs", "ops", "PART2_4_AUDIO_PRODUCTION_PACK_AUDIT.json"),
  audioRuntimeAudit: path.join(root, "docs", "ops", "PART2_4_AUDIO_RUNTIME_AUDIT.json"),
  scorecard: path.join(root, "docs", "ops", "PART1_4_950_SCORECARD_AUDIT.json"),
  seals: path.join(root, "docs", "ops", "PART1_4_COMPLETION_SEALS.json"),
  voiceProfiles: path.join(root, "public", "runtime-content", "voice-profiles.json"),
  musicMaking: path.join(root, "public", "runtime-content", "music-making.json"),
  audioManifest: path.join(root, "public", "runtime-content", "part2-4-audio-manifest.json"),
  contentPack: path.join(root, "public", "runtime-content", "game-content-pack.json")
};
const noWrite = process.argv.includes("--no-write");
const selfTest = process.argv.find((argument) => argument.startsWith("--self-test-")) ?? null;

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function sha256Bytes(bytes) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

function sha256File(filePath) {
  return sha256Bytes(fs.readFileSync(filePath));
}

function canonicalHash(value) {
  return sha256Bytes(Buffer.from(JSON.stringify(value), "utf8"));
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function structuralOutcome(outcome) {
  if (!outcome || typeof outcome !== "object") return outcome ?? null;
  const projected = {};
  for (const [key, value] of Object.entries(outcome)) {
    if (key.endsWith("_id") || key.endsWith("_ids") || key === "next_event_id") {
      projected[key] = deepClone(value);
    }
  }
  return projected;
}

function identityProjection(chapter) {
  return {
    chapter_id: chapter.chapter_id,
    entry_node_id: chapter.entry_node_id,
    exit_node_ids: deepClone(chapter.exit_node_ids ?? []),
    boss_event_id: chapter.boss_event_id,
    objectives: (chapter.objectives ?? []).map((objective) => ({ objective_id: objective.objective_id })),
    nodes: (chapter.nodes ?? []).map((node) => ({
      node_id: node.node_id,
      encounter_table_id: node.encounter_table_id ?? null,
      loot_table_ids: deepClone(node.loot_table_ids ?? []),
      npc_ids: deepClone(node.npc_ids ?? []),
      connections: (node.connections ?? []).map((connection) => ({ to: connection.to })),
      event_ids: deepClone(node.event_ids ?? [])
    })),
    events: (chapter.events ?? []).map((targetEvent) => ({
      event_id: targetEvent.event_id,
      event_type: targetEvent.event_type,
      node_id: targetEvent.node_id,
      next_event_id: targetEvent.next_event_id ?? null,
      npc_ids: deepClone(targetEvent.npc_ids ?? []),
      loot_table_ids: deepClone(targetEvent.loot_table_ids ?? []),
      scene_blocks: (targetEvent.text?.scene_blocks ?? []).map((block) => ({
        block_id: block.block_id,
        kind: block.kind,
        speaker_id: block.speaker_id ?? null,
        speaker_label: block.speaker_label ?? null
      })),
      choices: (targetEvent.choices ?? []).map((targetChoice) => ({
        choice_id: targetChoice.choice_id,
        next_event_id: targetChoice.next_event_id ?? null
      })),
      on_victory: structuralOutcome(targetEvent.on_victory),
      on_defeat: structuralOutcome(targetEvent.on_defeat)
    })),
    quest_tracks: (chapter.quest_tracks ?? []).map((track) => ({
      quest_track_id: track.quest_track_id,
      entry_event_id: track.entry_event_id ?? null,
      completion_event_id: track.completion_event_id ?? null,
      objective_ids: deepClone(track.objective_ids ?? [])
    })),
    repeatable_scavenging_events: deepClone(chapter.repeatable_scavenging_events ?? []),
    ending_matrix: deepClone(chapter.ending_matrix ?? [])
  };
}

function gameplayProjection(chapter) {
  const projected = deepClone(chapter);
  if (projected.chapter_cinematic) delete projected.chapter_cinematic.beats;
  for (const targetEvent of projected.events ?? []) {
    if (targetEvent.text) {
      targetEvent.text = {
        scene_blocks: (targetEvent.text.scene_blocks ?? []).map((block) => ({
          block_id: block.block_id,
          kind: block.kind,
          ...(block.speaker_id === undefined ? {} : { speaker_id: block.speaker_id }),
          ...(block.speaker_label === undefined ? {} : { speaker_label: block.speaker_label })
        }))
      };
    }
    for (const targetChoice of targetEvent.choices ?? []) {
      for (const key of copyOnlyChoiceFields) delete targetChoice[key];
    }
  }
  return projected;
}

const baseState = {
  chapters: Object.fromEntries(chapterIds.map((chapterId) => [chapterId, readJson(chapterPaths[chapterId])])),
  wave12: readJson(sourcePaths.wave12),
  investigation: readJson(sourcePaths.investigation),
  identity: readJson(sourcePaths.identity),
  audioPack: readJson(sourcePaths.audioPack),
  audioRuntimeAudit: readJson(sourcePaths.audioRuntimeAudit),
  scorecard: readJson(sourcePaths.scorecard),
  seals: readJson(sourcePaths.seals),
  voiceProfiles: readJson(sourcePaths.voiceProfiles),
  musicMaking: readJson(sourcePaths.musicMaking),
  audioManifest: readJson(sourcePaths.audioManifest),
  contentPack: readJson(sourcePaths.contentPack)
};
const liveSourceFileHashes = Object.fromEntries(chapterIds.map((chapterId) => [
  chapterId,
  sha256File(chapterPaths[chapterId])
]));

function cloneState() {
  return structuredClone(baseState);
}

function event(state, chapterId, eventId) {
  return state.chapters[chapterId]?.events?.find((entry) => entry.event_id === eventId) ?? null;
}

function choice(state, chapterId, eventId, choiceId) {
  return event(state, chapterId, eventId)?.choices?.find((entry) => entry.choice_id === choiceId) ?? null;
}

function ending(state, endingId) {
  return state.chapters.CH15?.ending_matrix?.find((entry) => entry.ending_id === endingId) ?? null;
}

function effects(target) {
  return [
    ...(target?.on_enter_effects ?? []),
    ...(target?.on_complete_effects ?? []),
    ...(target?.effects ?? []),
    ...(target?.choices ?? []).flatMap((entry) => entry.effects ?? [])
  ];
}

function hasEffect(target, expected) {
  return effects(target).some((effect) => Object.entries(expected).every(([key, value]) => effect?.[key] === value));
}

function eventText(target) {
  return [
    target?.title,
    target?.text?.summary,
    ...(target?.text?.body ?? []),
    target?.text?.carry_line,
    ...(target?.text?.scene_blocks ?? []).flatMap((block) => [block.speaker_label, ...(block.lines ?? [])]),
    ...(target?.choices ?? []).flatMap((entry) => [entry.label, entry.preview, entry.gain_label, entry.cost_label, entry.risk_label])
  ].filter(Boolean).join("\n");
}

function hasTokens(target, tokens) {
  const text = eventText(target);
  return tokens.every((token) => text.includes(token));
}

function hasWidgets(target, widgetIds) {
  const widgets = new Set(target?.presentation?.widget_overrides ?? []);
  return widgetIds.every((widgetId) => widgets.has(widgetId));
}

function exactOrder(actual, expected) {
  return JSON.stringify(actual) === JSON.stringify(expected);
}

function allChoicesNext(target, nextEventId) {
  return (target?.choices ?? []).length > 0
    && target.choices.every((entry) => entry.next_event_id === nextEventId);
}

function standardResultsClose(state, chapterId) {
  return routeNames.every((route) => {
    const result = event(state, chapterId, `EV_${chapterId}_RESULT_${route.toUpperCase()}`);
    const closeChoice = result?.choices?.[0];
    return (result?.conditions ?? []).includes(`route.current=${routeValues[route]}`)
      && (result?.conditions ?? []).includes(`flag:${chapterId.toLowerCase()}_boss_clear`)
      && hasEffect(closeChoice, { op: "set_flag", target: `flag:${chapterId.toLowerCase()}_chapter_closed`, value: true })
      && closeChoice?.next_event_id === `END_${chapterId}_RESOLVED`;
  });
}

function stageRow(chapterId, stage, eventIds, pass, detail) {
  return { chapter_id: chapterId, stage, event_ids: eventIds, pass, detail };
}

function voiceTextResolves(state, anchor) {
  const target = event(state, anchor.chapter_id, anchor.event_id);
  const dialogue = (target?.text?.scene_blocks ?? [])
    .filter((block) => block.kind === "dialogue" && block.speaker_id === anchor.speaker_id)
    .flatMap((block) => block.lines ?? [])
    .join(" ")
    .replace(/\s+/gu, " ")
    .trim();
  return dialogue.includes(String(anchor.text ?? "").replace(/\s+/gu, " ").trim());
}

function mediaContract(state) {
  const voice = (state.voiceProfiles.anchors ?? []).filter((entry) => entry.part_id === "P3");
  const bgm = (state.musicMaking.cues ?? []).filter((entry) => entry.part_id === "P3");
  const runtimeVoice = (state.audioManifest.voice ?? []).filter((entry) => entry.part_id === "P3");
  const runtimeBgm = (state.audioManifest.bgm ?? []).filter((entry) => entry.part_id === "P3");
  const runtimeSfx = (state.audioManifest.sfx ?? []).filter((entry) => entry.part_id === "P3");
  const voiceChapterCounts = Object.fromEntries(chapterIds.map((chapterId) => [
    chapterId,
    voice.filter((entry) => entry.chapter_id === chapterId).length
  ]));
  const uniqueVoice = voice.length === 11
    && new Set(voice.map((entry) => entry.anchor_id)).size === 11
    && new Set(voice.map((entry) => entry.runtime_path)).size === 11
    && voice.every((entry) => event(state, entry.chapter_id, entry.event_id) && voiceTextResolves(state, entry));
  const uniqueBgm = bgm.length === 5
    && new Set(bgm.map((entry) => entry.asset_id)).size === 5
    && new Set(bgm.map((entry) => entry.runtime_path)).size === 5
    && new Set(bgm.map((entry) => entry.prompt_sha256)).size === 5
    && expectedBgmAssets.every(([chapterId, eventId, assetId], index) => {
      const cue = bgm[index];
      return cue?.chapter_id === chapterId
        && cue?.event_id === eventId
        && cue?.asset_id === assetId
        && Boolean(event(state, chapterId, eventId));
    });
  const runtimeAlignment = exactOrder(
    runtimeVoice.map((entry) => [entry.anchor_id, entry.chapter_id, entry.event_id, entry.runtime_path]),
    voice.map((entry) => [entry.anchor_id, entry.chapter_id, entry.event_id, entry.runtime_path])
  ) && exactOrder(
    runtimeBgm.map((entry) => [entry.asset_id, entry.chapter_id, entry.event_id, entry.runtime_path]),
    bgm.map((entry) => [entry.asset_id, entry.chapter_id, entry.event_id, entry.runtime_path])
  );
  const chapterCoverage = exactOrder(voiceChapterCounts, expectedVoiceChapterCounts)
    && exactOrder(bgm.map((entry) => entry.chapter_id), chapterIds)
    && exactOrder(
      voice.filter((entry) => entry.chapter_id === "CH15").map((entry) => entry.event_id),
      expectedCh15VoiceEvents
    )
    && bgm.find((entry) => entry.chapter_id === "CH15")?.asset_id === "bgm_p3_sealed_relay_climax"
    && bgm.find((entry) => entry.chapter_id === "CH15")?.event_id === "EV_CH15_BOSS";
  const pendingBoundary = state.voiceProfiles.generated === false
    && state.voiceProfiles.human_listening_approved === false
    && state.voiceProfiles.casting_approved === false
    && state.voiceProfiles.release_approved === false
    && voice.every((entry) => entry.generated === false
      && entry.production_state === "queued"
      && entry.human_listening_approved === false
      && entry.casting_approved === false
      && entry.release_approved === false)
    && state.musicMaking.generated === false
    && state.musicMaking.human_listening_approved === false
    && state.musicMaking.release_approved === false
    && bgm.every((entry) => entry.production_state === "missing"
      && entry.sha256 === null
      && entry.human_listening_approved === false)
    && state.audioManifest.generation_complete === false
    && state.audioManifest.human_listening_approved === false
    && state.audioManifest.voice_casting_approved === false
    && state.audioManifest.release_go_allowed === false
    && runtimeVoice.every((entry) => entry.generated === false
      && entry.human_listening_approved === false
      && entry.casting_approved === false
      && entry.release_approved === false)
    && runtimeBgm.every((entry) => entry.generated === false
      && entry.human_listening_approved === false
      && entry.release_approved === false)
    && runtimeSfx.every((entry) => entry.human_listening_approved === false
      && entry.casting_approved === false
      && entry.release_approved === false);
  const manifestCounts = state.voiceProfiles.anchor_count === 54
    && state.musicMaking.cue_count === 24
    && state.musicMaking.part_counts?.P3 === 5
    && state.audioManifest.counts?.by_part?.voice?.P3 === 11
    && state.audioManifest.counts?.by_part?.bgm?.P3 === 5
    && state.audioManifest.counts?.by_part?.sfx?.P3 === 4;
  return {
    pass: uniqueVoice && uniqueBgm && runtimeAlignment && chapterCoverage && pendingBoundary && manifestCounts,
    voice_count: voice.length,
    voice_chapter_counts: voiceChapterCounts,
    bgm_count: bgm.length,
    sfx_count: runtimeSfx.length,
    ch15_voice_events: voice.filter((entry) => entry.chapter_id === "CH15").map((entry) => entry.event_id),
    ch15_bgm_asset: bgm.find((entry) => entry.chapter_id === "CH15")?.asset_id ?? null,
    unique_voice_paths: new Set(voice.map((entry) => entry.runtime_path)).size,
    unique_bgm_paths: new Set(bgm.map((entry) => entry.runtime_path)).size,
    runtime_alignment: runtimeAlignment,
    pending_boundary: pendingBoundary,
    manifest_counts: manifestCounts
  };
}

function invariantContract(state) {
  const canonicalSourceSha256 = Object.fromEntries(chapterIds.map((chapterId) => [
    chapterId,
    canonicalHash(state.chapters[chapterId])
  ]));
  const identitySha256 = Object.fromEntries(chapterIds.map((chapterId) => [
    chapterId,
    canonicalHash(identityProjection(state.chapters[chapterId]))
  ]));
  const gameplaySha256 = Object.fromEntries(chapterIds.map((chapterId) => [
    chapterId,
    canonicalHash(gameplayProjection(state.chapters[chapterId]))
  ]));
  const runtimeGameplaySha256 = {};
  let runtimeParity = exactOrder((state.contentPack.chapter_order ?? []).slice(10, 15), chapterIds);
  for (const chapterId of chapterIds) {
    const sourceChapter = state.chapters[chapterId];
    const runtimeChapter = state.contentPack.chapters?.[chapterId];
    if (!runtimeChapter) {
      runtimeParity = false;
      runtimeGameplaySha256[chapterId] = null;
      continue;
    }
    const sourceShape = Object.fromEntries(Object.keys(sourceChapter).map((key) => [key, runtimeChapter[key]]));
    runtimeGameplaySha256[chapterId] = canonicalHash(gameplayProjection(sourceShape));
    runtimeParity = runtimeParity
      && JSON.stringify(sourceChapter) === JSON.stringify(sourceShape)
      && (sourceChapter.events ?? []).every((targetEvent, index) => runtimeChapter.event_order?.[targetEvent.event_id] === index)
      && exactOrder(runtimeChapter.node_order ?? [], (sourceChapter.nodes ?? []).map((node) => node.node_id));
  }
  const expectedFileHashesMatch = chapterIds.every((chapterId) => expectedSourceHashes[chapterId] === state.wave12.chapter_sha256?.[chapterId]);
  const liveSourceFileHashesMatch = chapterIds.every((chapterId) => liveSourceFileHashes[chapterId] === expectedSourceHashes[chapterId]);
  const canonicalSourceHashesMatch = chapterIds.every((chapterId) => canonicalSourceSha256[chapterId] === expectedCanonicalSourceHashes[chapterId]);
  const identityHashesMatch = chapterIds.every((chapterId) => identitySha256[chapterId] === expectedIdentityHashes[chapterId]);
  const gameplayHashesMatch = chapterIds.every((chapterId) => gameplaySha256[chapterId] === expectedGameplayHashes[chapterId]);
  const runtimeHashesMatch = chapterIds.every((chapterId) => runtimeGameplaySha256[chapterId] === expectedGameplayHashes[chapterId]);
  return {
    pass: expectedFileHashesMatch && liveSourceFileHashesMatch && canonicalSourceHashesMatch && identityHashesMatch && gameplayHashesMatch && runtimeParity && runtimeHashesMatch,
    source_file_sha256: liveSourceFileHashes,
    canonical_source_sha256: canonicalSourceSha256,
    identity_sha256: identitySha256,
    gameplay_sha256: gameplaySha256,
    runtime_gameplay_sha256: runtimeGameplaySha256,
    frozen_closeout_hashes_match: expectedFileHashesMatch,
    source_file_hashes_match: liveSourceFileHashesMatch,
    canonical_source_hashes_match: canonicalSourceHashesMatch,
    identity_hashes_match: identityHashesMatch,
    gameplay_hashes_match: gameplayHashesMatch,
    runtime_parity: runtimeParity,
    runtime_gameplay_hashes_match: runtimeHashesMatch
  };
}

function evaluate(state) {
  const ch11Entry = event(state, "CH11", "EV_CH11_ENTRY");
  const ch11Route = event(state, "CH11", "EV_CH11_ROUTE");
  const ch11Approach = event(state, "CH11", "EV_CH11_APPROACH");
  const ch11Anchor = event(state, "CH11", "EV_CH11_ANCHOR");
  const ch11Hook = hasEffect(ch11Entry, { op: "set_flag", target: "flag:ch11_entry", value: true })
    && hasEffect(ch11Entry, { op: "set_value", target: "power_router", value: 3 })
    && hasWidgets(ch11Entry, ["case_integrity", "power_router", "sacrifice_state"])
    && exactOrder(
      (ch11Entry?.choices ?? []).map((entry) => entry.choice_id),
      ["ch11_entry_from_official", "ch11_entry_from_broker", "ch11_entry_from_witness", "ch11_entry_standalone"]
    )
    && allChoicesNext(ch11Entry, "EV_CH11_ROUTE")
    && hasTokens(ch11Entry, ["오류 로그", "전력", "세 칸"]);
  const ch11InvestigationChoices = [
    ["ch11_approach_crosscheck_logs", "EV_CH11_INVESTIGATE_CROSSCHECK", "flag:p3.ch11_crosschecked_logs"],
    ["ch11_approach_publish_deleted", "EV_CH11_INVESTIGATE_PUBLISH", "flag:p3.ch11_published_deleted"],
    ["ch11_approach_protect_witness", "EV_CH11_INVESTIGATE_PROTECT", "flag:p3.ch11_protected_witness"]
  ];
  const ch11AnchorChoices = [
    ["ch11_anchor_audit_finding", "flag:p3.ch11_anchor_audit"],
    ["ch11_anchor_public_finding", "flag:p3.ch11_anchor_public"],
    ["ch11_anchor_reserve_finding", "flag:p3.ch11_anchor_reserve"]
  ];
  const ch11Decision = routeNames.every((route) => {
    const target = choice(state, "CH11", "EV_CH11_ROUTE", `ch11_route_${route}`);
    return hasEffect(target, { op: "set_route", target: "route.current", value: routeValues[route] })
      && hasEffect(target, { op: "set_flag", target: "flag:ch11_route_locked", value: true });
  })
    && exactOrder((ch11Route?.choices ?? []).map((entry) => entry.choice_id), routeNames.map((route) => `ch11_route_${route}`))
    && exactOrder((ch11Approach?.choices ?? []).map((entry) => entry.choice_id), ch11InvestigationChoices.map(([choiceId]) => choiceId))
    && ch11InvestigationChoices.every(([choiceId, nextEventId, flag]) => {
      const target = choice(state, "CH11", "EV_CH11_APPROACH", choiceId);
      const callback = event(state, "CH11", nextEventId);
      return target?.next_event_id === nextEventId
        && hasEffect(target, { op: "set_flag", target: flag, value: true })
        && callback?.choices?.length === 1
        && callback.choices[0].next_event_id === "EV_CH11_ANCHOR";
    })
    && exactOrder((ch11Anchor?.choices ?? []).map((entry) => entry.choice_id), ch11AnchorChoices.map(([choiceId]) => choiceId))
    && ch11AnchorChoices.every(([choiceId, flag]) => {
      const target = choice(state, "CH11", "EV_CH11_ANCHOR", choiceId);
      return hasEffect(target, { op: "set_flag", target: "flag:ch11_anchor_secured", value: true })
        && hasEffect(target, { op: "set_flag", target: flag, value: true })
        && target?.next_event_id === "EV_CH11_FIELD_HUB";
    });
  const ch11Payoff = standardResultsClose(state, "CH11")
    && routeNames.every((route) => (event(state, "CH11", `EV_CH11_RESULT_${route.toUpperCase()}`)?.text?.summary ?? "").length > 35)
    && hasTokens(event(state, "CH15", "EV_CH15_ENTRY"), ["CH11", "조사 기록"]);

  const ch12Entry = event(state, "CH12", "EV_CH12_ENTRY");
  const ch12Approach = event(state, "CH12", "EV_CH12_APPROACH");
  const ch12Hook = hasEffect(ch12Entry, { op: "set_value", target: "power_router", value: 3 })
    && hasEffect(ch12Entry, { op: "set_value", target: "queue_pressure", value: 3 })
    && hasWidgets(ch12Approach, ["queue_pressure", "evidence_balance", "power_router", "sacrifice_state"])
    && hasTokens(ch12Approach, ["호출 점수표", "편향 대기열", "원점수", "CH13"]);
  const ch12Fast = choice(state, "CH12", "EV_CH12_APPROACH", "ch12_approach_a");
  const ch12Open = choice(state, "CH12", "EV_CH12_APPROACH", "ch12_approach_b");
  const ch12Expose = choice(state, "CH12", "EV_CH12_ACTION_A", "ch12_audit_1");
  const ch12Override = choice(state, "CH12", "EV_CH12_ACTION_A", "ch12_audit_2");
  const ch12Decision = hasEffect(ch12Fast, { op: "add_stat", target: "queue_pressure", value: 2 })
    && hasEffect(ch12Fast, { op: "add_stat", target: "p3.sacrifice_load", value: 1 })
    && hasEffect(ch12Fast, { op: "set_flag", target: "flag:p3.ch12_weighted_queue", value: true })
    && (ch12Open?.conditions ?? []).includes("power_router>=1")
    && hasEffect(ch12Open, { op: "sub_stat", target: "power_router", value: 1 })
    && hasEffect(ch12Open, { op: "add_stat", target: "p3.public_evidence", value: 1 })
    && hasEffect(ch12Open, { op: "set_flag", target: "flag:p3.ch12_raw_scores_open", value: true })
    && hasEffect(ch12Expose, { op: "sub_stat", target: "queue_pressure", value: 2 })
    && hasEffect(ch12Expose, { op: "set_flag", target: "flag:p3.ch12_bias_exposed", value: true })
    && hasEffect(ch12Override, { op: "add_stat", target: "queue_pressure", value: 2 })
    && hasEffect(ch12Override, { op: "set_flag", target: "flag:p3.ch12_score_override", value: true });
  const ch12BossExpose = choice(state, "CH12", "EV_CH12_BOSS", "ch12_boss_forward");
  const ch12BossCarry = choice(state, "CH12", "EV_CH12_BOSS", "ch12_boss_record");
  const ch13Entry = event(state, "CH13", "EV_CH13_ENTRY");
  const ch13Preserve = choice(state, "CH13", "EV_CH13_APPROACH", "ch13_approach_a");
  const ch12Payoff = (ch12BossExpose?.conditions ?? []).includes("p3.public_evidence>=2")
    && hasEffect(ch12BossExpose, { op: "set_flag", target: "flag:p3.ch12_bias_exposed", value: true })
    && hasEffect(ch12BossCarry, { op: "set_flag", target: "flag:p3.ch12_bias_carried", value: true })
    && standardResultsClose(state, "CH12")
    && hasTokens(ch13Entry, ["CH12", "대기열 압력", "냉동 슬롯"])
    && (ch13Preserve?.conditions ?? []).includes("queue_pressure<=4");

  const ch13Hook = hasEffect(ch13Entry, { op: "set_value", target: "power_router", value: 2 })
    && hasEffect(ch13Entry, { op: "set_value", target: "contamination", value: 0 })
    && hasWidgets(ch13Entry, ["contamination_meter", "field_actions_remaining", "power_router"])
    && hasTokens(ch13Entry, ["CH12", "해동", "두 번", "원본 증거", "생존자"]);
  const ch13Rescue = choice(state, "CH13", "EV_CH13_APPROACH", "ch13_approach_b");
  const ch13FreezerPreserve = choice(state, "CH13", "EV_CH13_ACTION_A", "ch13_freezer_1");
  const ch13FreezerRescue = choice(state, "CH13", "EV_CH13_ACTION_A", "ch13_freezer_2");
  const ch13SlotsPreserve = choice(state, "CH13", "EV_CH13_ACTION_B", "ch13_slots_1");
  const ch13SlotsRescue = choice(state, "CH13", "EV_CH13_ACTION_B", "ch13_slots_2");
  const ch13Decision = (ch13Preserve?.conditions ?? []).includes("queue_pressure<=4")
    && hasEffect(ch13Preserve, { op: "set_flag", target: "flag:p3.ch13_evidence_locked", value: true })
    && !hasEffect(ch13Preserve, { op: "set_flag", target: "flag:p3.ch13_survivor_rescued", value: true })
    && (ch13Rescue?.conditions ?? []).length === 0
    && hasEffect(ch13Rescue, { op: "set_flag", target: "flag:p3.ch13_survivor_rescued", value: true })
    && !hasEffect(ch13Rescue, { op: "set_flag", target: "flag:p3.ch13_evidence_locked", value: true })
    && hasEffect(ch13Rescue, { op: "add_stat", target: "contamination", value: 2 })
    && [ch13FreezerPreserve, ch13SlotsPreserve].every((target) => (target?.conditions ?? []).includes("flag:p3.ch13_evidence_locked")
      && hasEffect(target, { op: "sub_stat", target: "power_router", value: 1 }))
    && (ch13FreezerPreserve?.conditions ?? []).includes("contamination<=2")
    && [ch13FreezerRescue, ch13SlotsRescue].every((target) => (target?.conditions ?? []).length === 0
      && hasEffect(target, { op: "set_flag", target: "flag:p3.ch13_survivor_rescued", value: true })
      && hasEffect(target, { op: "add_stat", target: "contamination", value: 2 }));
  const ch13BossPreserve = choice(state, "CH13", "EV_CH13_BOSS", "ch13_boss_forward");
  const ch13BossAbandon = choice(state, "CH13", "EV_CH13_BOSS", "ch13_boss_record");
  const ch13Payoff = (ch13BossPreserve?.conditions ?? []).includes("contamination<=4")
    && hasEffect(ch13BossPreserve, { op: "set_flag", target: "flag:p3.ch13_archive_preserved", value: true })
    && (ch13BossAbandon?.conditions ?? []).length === 0
    && hasEffect(ch13BossAbandon, { op: "set_flag", target: "flag:p3.ch13_archive_abandoned", value: true })
    && standardResultsClose(state, "CH13")
    && hasTokens(event(state, "CH15", "EV_CH15_ENTRY"), ["CH13", "해동 선택"])
    && (ending(state, "P3_END_COLD_MERCY")?.conditions ?? []).includes("p3.medical_reserve>=3");

  const ch14Entry = event(state, "CH14", "EV_CH14_ENTRY");
  const ch14Approach = event(state, "CH14", "EV_CH14_APPROACH");
  const ch14Boss = event(state, "CH14", "EV_CH14_BOSS");
  const ch14Hook = hasEffect(ch14Entry, { op: "set_value", target: "power_router", value: 3 })
    && hasTokens(ch14Entry, ["전력 라인", "차단 순서", "희생 구간", "한 구역씩"])
    && hasTokens(ch14Approach, ["CH13", "병상", "냉동 증거고", "통신", "두 회선", "이름"])
    && hasWidgets(ch14Boss, ["power_router", "sacrifice_state", "contamination_meter"]);
  const ch14Powered = choice(state, "CH14", "EV_CH14_APPROACH", "ch14_approach_a");
  const ch14Manual = choice(state, "CH14", "EV_CH14_APPROACH", "ch14_approach_b");
  const ch14ActionPairs = [
    [choice(state, "CH14", "EV_CH14_ACTION_A", "ch14_breaker_1"), choice(state, "CH14", "EV_CH14_ACTION_A", "ch14_breaker_2")],
    [choice(state, "CH14", "EV_CH14_ACTION_B", "ch14_lines_1"), choice(state, "CH14", "EV_CH14_ACTION_B", "ch14_lines_2")]
  ];
  const ch14Decision = (ch14Powered?.conditions ?? []).includes("power_router>=1")
    && hasEffect(ch14Powered, { op: "sub_stat", target: "power_router", value: 1 })
    && hasEffect(ch14Powered, { op: "set_flag", target: "flag:p3.ch14_clinic_archive_grid", value: true })
    && (ch14Manual?.conditions ?? []).length === 0
    && hasEffect(ch14Manual, { op: "add_stat", target: "p3.sacrifice_load", value: 1 })
    && hasEffect(ch14Manual, { op: "set_flag", target: "flag:p3.ch14_relay_over_clinic", value: true })
    && ch14ActionPairs.every(([powered, manual]) => (powered?.conditions ?? []).includes("power_router>=1")
      && hasEffect(powered, { op: "sub_stat", target: "power_router", value: 1 })
      && (manual?.conditions ?? []).length === 0
      && hasEffect(manual, { op: "add_stat", target: "p3.sacrifice_load", value: 1 }))
    && hasTokens(event(state, "CH14", "EV_CH14_ACTION_A"), ["사람", "손"])
    && hasTokens(event(state, "CH14", "EV_CH14_ACTION_B"), ["누구의 방", "표식"]);
  const ch14ResultTexts = routeNames.map((route) => eventText(event(state, "CH14", `EV_CH14_RESULT_${route.toUpperCase()}`)));
  const ch14Payoff = standardResultsClose(state, "CH14")
    && hasTokens(ch14Boss, ["두 회선", "어둠", "이름", "CH15"])
    && ch14ResultTexts.every((text) => text.includes("빈") || text.includes("이름") || text.includes("울음"))
    && hasTokens(event(state, "CH15", "EV_CH15_ENTRY"), ["CH14", "정전 명단"]);

  const ch15Entry = event(state, "CH15", "EV_CH15_ENTRY");
  const ch15Approach = event(state, "CH15", "EV_CH15_APPROACH");
  const ch15Anchor = event(state, "CH15", "EV_CH15_ANCHOR");
  const ch15Hook = hasTokens(ch15Entry, ["CH11", "CH12", "CH13", "CH14", "증거", "전력", "희생"])
    && hasWidgets(ch15Entry, ["case_integrity", "queue_pressure", "contamination_meter", "power_router", "power_margin", "sacrifice_state"])
    && hasEffect(ch15Entry, { op: "set_value", target: "power_router", value: 2 });
  const ch15AuditCallback = choice(state, "CH15", "EV_CH15_APPROACH", "ch15_approach_a");
  const ch15RescueCallback = choice(state, "CH15", "EV_CH15_APPROACH", "ch15_approach_b");
  const ch15PowerCallback = choice(state, "CH15", "EV_CH15_ANCHOR", "ch15_anchor_hold");
  const ch15HumanRelay = choice(state, "CH15", "EV_CH15_ANCHOR", "ch15_anchor_people");
  const ch15BossAudit = choice(state, "CH15", "EV_CH15_BOSS", "ch15_boss_forward");
  const ch15BossRescue = choice(state, "CH15", "EV_CH15_BOSS", "ch15_boss_record");
  const ch15BossReveal = choice(state, "CH15", "EV_CH15_BOSS", "ch15_boss_reveal");
  const ch15Decision = (ch15AuditCallback?.conditions ?? []).includes("p3.public_evidence>=2")
    && hasEffect(ch15AuditCallback, { op: "set_flag", target: "flag:p3.ch15_audit_callback", value: true })
    && (ch15RescueCallback?.conditions ?? []).length === 0
    && hasEffect(ch15RescueCallback, { op: "set_flag", target: "flag:p3.ch15_rescue_callback", value: true })
    && (ch15PowerCallback?.conditions ?? []).includes("p3.power_margin>=2")
    && hasEffect(ch15PowerCallback, { op: "set_flag", target: "flag:p3.ch15_power_callback", value: true })
    && (ch15HumanRelay?.conditions ?? []).length === 0
    && hasEffect(ch15HumanRelay, { op: "set_flag", target: "flag:p3.ch15_human_relay", value: true })
    && ["power_router>=1", "p3.route_access>=2", "p3.power_margin>=2"].every((condition) => (ch15BossAudit?.conditions ?? []).includes(condition))
    && (ch15BossRescue?.conditions ?? []).length === 0
    && ["route.current=evidence_lane", "p3.public_evidence>=2", "p3.power_margin>=2", "p3.sacrifice_load>=2", "power_router>=1"].every((condition) => (ch15BossReveal?.conditions ?? []).includes(condition))
    && hasEffect(ch15BossReveal, { op: "set_flag", target: "flag:p3.archive_revealed", value: true });
  const endingIds = (state.chapters.CH15.ending_matrix ?? []).map((entry) => entry.ending_id);
  const endingPriorities = (state.chapters.CH15.ending_matrix ?? []).map((entry) => entry.priority);
  const endingChoiceContracts = [
    ["EV_CH15_RESULT_AUDIT", "ch15_close_audit_certified", "flag:ch15_ending_a"],
    ["EV_CH15_RESULT_EVIDENCE", "ch15_close_evidence_public", "flag:ch15_ending_b"],
    ["EV_CH15_RESULT_RESERVE", "ch15_close_reserve_cold", "flag:ch15_ending_c"],
    ["EV_CH15_RESULT_RESERVE", "ch15_close_reserve_sealed", "flag:ch15_ending_d"],
    ["EV_CH15_RESULT_EVIDENCE", "ch15_close_evidence_sacrifice", "flag:ch15_ending_e"]
  ];
  const endingsPass = exactOrder(endingIds, expectedEndingIds)
    && exactOrder(endingPriorities, expectedEndingPriorities)
    && new Set((state.chapters.CH15.ending_matrix ?? []).map((entry) => entry.summary)).size === 5
    && endingChoiceContracts.every(([eventId, choiceId, flag]) => {
      const target = choice(state, "CH15", eventId, choiceId);
      return hasEffect(target, { op: "set_flag", target: flag, value: true })
        && hasEffect(target, { op: "set_flag", target: "flag:ch15_chapter_closed", value: true })
        && target?.next_event_id === "END_CH15_RESOLVED";
    })
    && (ending(state, "P3_END_CERTIFIED_PASSAGE")?.conditions ?? []).includes("p3.route_access>=3")
    && (ending(state, "P3_END_PUBLIC_BREACH")?.conditions ?? []).includes("p3.public_evidence>=3")
    && (ending(state, "P3_END_COLD_MERCY")?.conditions ?? []).includes("p3.medical_reserve>=3")
    && (ending(state, "P3_END_SEALED_RELAY")?.conditions ?? []).includes("p3.power_margin>=2")
    && (ending(state, "P3_END_SACRIFICE_CORRIDOR")?.conditions ?? []).includes("p3.sacrifice_load>=3");

  const media = mediaContract(state);
  const ch15Payoff = endingsPass && media.pass;
  const stages = [
    stageRow("CH11", "Hook", ["EV_CH11_ENTRY"], ch11Hook, "The overwrite deadline, three-cell power budget, and inherited/standalone entry frame the investigation."),
    stageRow("CH11", "Decision", ["EV_CH11_ROUTE", "EV_CH11_APPROACH", "EV_CH11_ANCHOR"], ch11Decision, "Three routes preserve cross-check, publish-deleted, and protect-witness investigation grammar with distinct callbacks."),
    stageRow("CH11", "Payoff", routeNames.map((route) => `EV_CH11_RESULT_${route.toUpperCase()}`).concat("EV_CH15_ENTRY"), ch11Payoff, "Each investigation route closes distinctly and its accumulated state is recalled by CH15."),
    stageRow("CH12", "Hook", ["EV_CH12_ENTRY", "EV_CH12_APPROACH"], ch12Hook, "Queue pressure starts at three and exposes the gap between weighted scores and raw scores."),
    stageRow("CH12", "Decision", ["EV_CH12_APPROACH", "EV_CH12_ACTION_A"], ch12Decision, "Fast weighted processing and raw-score disclosure create opposite queue, power, evidence, and sacrifice costs."),
    stageRow("CH12", "Payoff", ["EV_CH12_BOSS", "EV_CH13_ENTRY"], ch12Payoff, "Bias is exposed or carried, and the remaining queue directly limits CH13 evidence preservation."),
    stageRow("CH13", "Hook", ["EV_CH13_ENTRY"], ch13Hook, "CH12 queue pressure enters a two-action thaw clock with visible contamination."),
    stageRow("CH13", "Decision", ["EV_CH13_APPROACH", "EV_CH13_ACTION_A", "EV_CH13_ACTION_B"], ch13Decision, "Evidence lock and survivor rescue are mutually exclusive commitments with temperature limits and fallback costs."),
    stageRow("CH13", "Payoff", ["EV_CH13_BOSS", "EV_CH15_ENTRY", "P3_END_COLD_MERCY"], ch13Payoff, "Archive preservation or abandonment is recorded and medical rescue state reaches the cumulative ending matrix."),
    stageRow("CH14", "Hook", ["EV_CH14_ENTRY", "EV_CH14_APPROACH"], ch14Hook, "The chained grid names clinic, archive, and relay circuits while only two can remain powered."),
    stageRow("CH14", "Decision", ["EV_CH14_APPROACH", "EV_CH14_ACTION_A", "EV_CH14_ACTION_B"], ch14Decision, "Powered and manual paths trade power margin against visible, named sacrifice."),
    stageRow("CH14", "Payoff", ["EV_CH14_BOSS", "EV_CH14_RESULT_AUDIT", "EV_CH14_RESULT_EVIDENCE", "EV_CH14_RESULT_RESERVE", "EV_CH15_ENTRY"], ch14Payoff, "Empty chairs, dark rooms, and named residual people are carried into CH15 rather than reduced to a number."),
    stageRow("CH15", "Hook", ["EV_CH15_ENTRY"], ch15Hook, "CH11 investigation, CH12 queue, CH13 thaw, and CH14 blackout state are presented on one sealed handoff."),
    stageRow("CH15", "Decision", ["EV_CH15_APPROACH", "EV_CH15_ANCHOR", "EV_CH15_BOSS"], ch15Decision, "Evidence, power, medical reserve, route access, and sacrifice gate three cumulative verdict paths."),
    stageRow("CH15", "Payoff", ["EV_CH15_RESULT_AUDIT", "EV_CH15_RESULT_EVIDENCE", "EV_CH15_RESULT_RESERVE", "ending_matrix", "P3 media contract"], ch15Payoff, "Five preserved endings close the chapter while 11 unique Voice and five unique BGM contracts remain technical-only.")
  ];

  const invariants = invariantContract(state);
  const p3Score = (state.scorecard.parts ?? []).find((part) => part.part_id === "P3") ?? {};
  const p3Seal = (state.seals.seals ?? []).find((seal) => seal.part_id === "P3") ?? {};
  const evidenceBoundary = state.investigation.blind_retention_proven === false
    && state.investigation.felt_agency_proven === false
    && state.investigation.fairness_proven === false
    && state.investigation.physical_device_proven === false
    && state.investigation.release_go_allowed === false
    && state.identity.release_go_allowed === false
    && state.audioRuntimeAudit.human_listening_proven === false
    && state.audioRuntimeAudit.voice_casting_proven === false
    && state.audioRuntimeAudit.release_go_allowed === false
    && Number(p3Score.release_evidence_score ?? 0) === 0
    && p3Score.all_items_48_plus_proven === false
    && p3Score.public_go_allowed === false
    && p3Score.app_go_allowed === false
    && p3Score.release_go_allowed === false
    && p3Seal.seal_state === "draft"
    && Number(p3Seal.score_950 ?? 0) === 0
    && Number(p3Seal.items_48_plus ?? 0) === 0
    && (p3Seal.human_evidence_ids ?? []).length === 0
    && p3Seal.bundle_path === null
    && p3Seal.bundle_hash === null
    && p3Seal.go_status === "NO_GO"
    && media.pending_boundary;
  const audioRuntimeStructuralChecks = (state.audioRuntimeAudit.checks ?? [])
    .filter((check) => check.id !== "AUDIO-RUNTIME-003");
  const audioRuntimeFileCheck = (state.audioRuntimeAudit.checks ?? [])
    .find((check) => check.id === "AUDIO-RUNTIME-003");
  const audioRuntimePresentCountsBounded = ["bgm", "sfx", "voice", "scene_voice"].every((channel) => {
    const required = Number(state.audioRuntimeAudit.required_files?.[channel] ?? -1);
    const present = Number(state.audioRuntimeAudit.present_files?.[channel] ?? -1);
    return Number.isInteger(required)
      && Number.isInteger(present)
      && required >= 0
      && present >= 0
      && present <= required;
  });
  const audioRuntimeGenerationCountsComplete = ["bgm", "sfx", "voice", "scene_voice"].every((channel) => (
    state.audioRuntimeAudit.present_files?.[channel]
      === state.audioRuntimeAudit.required_files?.[channel]
  ));
  const audioRuntimeFilesComplete = state.audioRuntimeAudit.generation_complete === true
    && audioRuntimeGenerationCountsComplete
    && audioRuntimeFileCheck?.pass === true
    && state.audioRuntimeAudit.pass === true;
  const audioRuntimeFilesPending = state.audioRuntimeAudit.generation_complete === false
    && !audioRuntimeGenerationCountsComplete
    && audioRuntimeFileCheck?.pass === false
    && state.audioRuntimeAudit.pass === false
    && state.audioRuntimeAudit.human_listening_proven === false
    && state.audioRuntimeAudit.voice_casting_proven === false
    && state.audioRuntimeAudit.release_go_allowed === false;
  const audioRuntimeBoundaryHonest = state.audioRuntimeAudit.schema === "donggrol.part2_4.audio_runtime_audit.v3"
    && audioRuntimeStructuralChecks.length === 7
    && audioRuntimeStructuralChecks.every((check) => check.pass === true)
    && state.audioRuntimeAudit.structural_contract_ready === true
    && audioRuntimePresentCountsBounded
    && (audioRuntimeFilesComplete || audioRuntimeFilesPending);
  const closeoutRegression = state.wave12.pass === true
    && (state.wave12.checks ?? []).every((check) => check.pass === true)
    && state.wave12.preserved?.ch11_byte_identity === true
    && state.investigation.pass === true
    && (state.investigation.checks ?? []).every((check) => check.pass === true)
    && state.identity.pass === true
    && (state.identity.checks ?? []).every((check) => check.pass === true)
    && state.audioPack.pass === true
    && (state.audioPack.checks ?? []).every((check) => check.pass === true)
    && audioRuntimeBoundaryHonest;

  const checks = [
    { id: "P3-3STAGE-001", pass: stages.length === 15 && stages.every((stage) => stage.pass), detail: `chapter stage rows ${stages.filter((stage) => stage.pass).length}/15` },
    { id: "P3-3STAGE-002", pass: ch11Hook && ch11Decision && ch11Payoff && state.investigation.pass === true && invariants.source_file_sha256.CH11 === expectedSourceHashes.CH11 && invariants.canonical_source_sha256.CH11 === expectedCanonicalSourceHashes.CH11, detail: "CH11 byte-frozen investigation grammar preserves hook, three investigation callbacks, anchor commitment, and route payoff" },
    { id: "P3-3STAGE-003", pass: ch12Hook && ch12Decision && ch12Payoff, detail: "CH12 queue pressure and weighted/raw score manipulation are stateful and carry into CH13" },
    { id: "P3-3STAGE-004", pass: ch13Hook && ch13Decision && ch13Payoff, detail: "CH13 thaw/temperature limits enforce irreversible evidence-versus-rescue outcomes" },
    { id: "P3-3STAGE-005", pass: ch14Hook && ch14Decision && ch14Payoff, detail: "CH14 chained power routing exposes visible sacrifice costs and carries them into CH15" },
    { id: "P3-3STAGE-006", pass: ch15Hook && ch15Decision && endingsPass, detail: `CH15 consumes CH11-CH14 state across five preserved endings: ${endingIds.join(", ")}` },
    { id: "P3-3STAGE-007", pass: media.pass, detail: `P3 media contract has Voice ${media.voice_count}/11, BGM ${media.bgm_count}/5, SFX ${media.sfx_count}/4 with unique paths and all human/release states pending` },
    { id: "P3-3STAGE-008", pass: invariants.pass, detail: "source bytes, ID/order hashes, gameplay hashes, runtime export parity, and runtime gameplay hashes remain frozen" },
    { id: "P3-3STAGE-009", pass: closeoutRegression, detail: "P3 Wave12, investigation, identity, and audio-production inputs pass; runtime-audio structural checks pass while missing generated files remain an explicit pending gate" },
    { id: "P3-3STAGE-010", pass: evidenceBoundary, detail: `human/listening/device/950/release remain false/pending; release score=${p3Score.release_evidence_score ?? 0}; seal=${p3Seal.seal_state ?? "missing"}` },
    { id: "P3-3STAGE-011", pass: true, detail: "audit is read-only against content/package inputs and does not claim T-114 completion" }
  ];
  return {
    pass: checks.every((check) => check.pass),
    stages,
    checks,
    metrics: {
      ending_ids: endingIds,
      ending_priorities: endingPriorities,
      media,
      invariants,
      release_evidence_score: Number(p3Score.release_evidence_score ?? 0),
      items_48_plus: Number(p3Seal.items_48_plus ?? 0),
      seal_state: p3Seal.seal_state ?? "missing"
    }
  };
}

const mutationDefinitions = [
  {
    id: "ch11_investigation_grammar",
    expected_check: "P3-3STAGE-002",
    mutate(state) {
      const target = choice(state, "CH11", "EV_CH11_APPROACH", "ch11_approach_crosscheck_logs");
      target.effects = target.effects.filter((effect) => effect.target !== "flag:p3.ch11_crosschecked_logs");
    }
  },
  {
    id: "ch12_queue_score_manipulation",
    expected_check: "P3-3STAGE-003",
    mutate(state) {
      effects(choice(state, "CH12", "EV_CH12_APPROACH", "ch12_approach_a"))
        .find((effect) => effect.target === "queue_pressure").value = 0;
    }
  },
  {
    id: "ch13_irreversible_choice",
    expected_check: "P3-3STAGE-004",
    mutate(state) {
      choice(state, "CH13", "EV_CH13_APPROACH", "ch13_approach_b").effects.push({
        op: "set_flag",
        target: "flag:p3.ch13_evidence_locked",
        value: true
      });
    }
  },
  {
    id: "ch14_visible_sacrifice",
    expected_check: "P3-3STAGE-005",
    mutate(state) {
      const target = event(state, "CH14", "EV_CH14_BOSS");
      target.presentation.widget_overrides = target.presentation.widget_overrides.filter((entry) => entry !== "sacrifice_state");
    }
  },
  {
    id: "ch15_cumulative_payoff",
    expected_check: "P3-3STAGE-006",
    mutate(state) {
      const target = event(state, "CH15", "EV_CH15_ENTRY");
      target.text = JSON.parse(JSON.stringify(target.text).replaceAll("CH13", "prior"));
    }
  },
  {
    id: "ch15_ending_order",
    expected_check: "P3-3STAGE-006",
    mutate(state) {
      state.chapters.CH15.ending_matrix.reverse();
    }
  },
  {
    id: "p3_media_uniqueness",
    expected_check: "P3-3STAGE-007",
    mutate(state) {
      const cues = state.musicMaking.cues.filter((entry) => entry.part_id === "P3");
      cues[4].runtime_path = cues[3].runtime_path;
    }
  },
  {
    id: "gameplay_hash_drift",
    expected_check: "P3-3STAGE-008",
    mutate(state) {
      effects(choice(state, "CH12", "EV_CH12_ROUTE", "ch12_route_audit"))
        .find((effect) => effect.target === "audit_lane").value = 99;
    }
  },
  {
    id: "runtime_export_drift",
    expected_check: "P3-3STAGE-008",
    mutate(state) {
      state.contentPack.chapters.CH14.event_order.EV_CH14_BOSS = 0;
    }
  },
  {
    id: "dependency_audit_drift",
    expected_check: "P3-3STAGE-009",
    mutate(state) {
      state.audioRuntimeAudit.checks.find((check) => check.id === "AUDIO-RUNTIME-004").pass = false;
    }
  },
  {
    id: "audio_pending_false_pass",
    expected_check: "P3-3STAGE-009",
    mutate(state) {
      state.audioRuntimeAudit.pass = true;
      state.audioRuntimeAudit.checks.find((check) => check.id === "AUDIO-RUNTIME-003").pass = true;
    }
  },
  {
    id: "false_release_proof",
    expected_check: "P3-3STAGE-010",
    mutate(state) {
      const target = state.scorecard.parts.find((part) => part.part_id === "P3");
      target.release_evidence_score = 950;
      target.release_go_allowed = true;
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
    console.error(`[part3-chapter-three-stage] negative mutation escaped: ${result.id}`);
    process.exit(1);
  }
  console.log(`[part3-chapter-three-stage] negative mutation detected: ${result.id}`);
  process.exit(0);
}

const pass = baseResult.pass && negativeMutations.every((entry) => entry.caught);
const generatedAt = new Date().toISOString();
const report = {
  schema: "donggrol.part3.chapter_three_stage_audit.v1",
  generated_at: generatedAt,
  approval_ref: "APR-026",
  task_id: "T-114-preflight-review",
  pass,
  status: pass ? "automatic_part3_three_stage_preflight_passed_t114_pending" : "part3_three_stage_preflight_failed",
  t114_complete: false,
  content_mutation_performed: false,
  package_mutation_performed: false,
  chapter_order: chapterIds,
  stage_contract: ["Hook", "Decision", "Payoff"],
  stages: baseResult.stages,
  checks: baseResult.checks,
  metrics: baseResult.metrics,
  evidence_boundary: {
    human_immersion_proven: false,
    human_listening_proven: false,
    voice_casting_proven: false,
    physical_device_proven: false,
    score_950_proven: false,
    release_go_allowed: false,
    reason: "automatic preflight cannot create human, listening, casting, device, 950, or release proof"
  },
  negative_mutations: negativeMutations,
  source_hashes: {
    ...Object.fromEntries(chapterIds.map((chapterId) => [chapterPaths[chapterId].slice(root.length + 1).replaceAll("\\", "/"), sha256File(chapterPaths[chapterId])])),
    "docs/ops/PART3_WAVE12_CLOSEOUT_AUDIT.json": sha256File(sourcePaths.wave12),
    "docs/ops/PART3_FIRST_TEN_MINUTE_INVESTIGATION_AUDIT.json": sha256File(sourcePaths.investigation),
    "docs/ops/PART3_GAME_IDENTITY_AUDIT.json": sha256File(sourcePaths.identity),
    "docs/ops/PART2_4_AUDIO_PRODUCTION_PACK_AUDIT.json": sha256File(sourcePaths.audioPack),
    "docs/ops/PART2_4_AUDIO_RUNTIME_AUDIT.json": sha256File(sourcePaths.audioRuntimeAudit),
    "public/runtime-content/voice-profiles.json": sha256File(sourcePaths.voiceProfiles),
    "public/runtime-content/music-making.json": sha256File(sourcePaths.musicMaking),
    "public/runtime-content/part2-4-audio-manifest.json": sha256File(sourcePaths.audioManifest),
    "public/runtime-content/game-content-pack.json": sha256File(sourcePaths.contentPack)
  }
};

if (!noWrite) {
  const jsonPath = path.join(root, "docs", "ops", "PART3_CHAPTER_THREE_STAGE_AUDIT.json");
  const markdownPath = path.join(root, "docs", "ops", "PART3_CHAPTER_THREE_STAGE_AUDIT.md");
  fs.writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  fs.writeFileSync(markdownPath, `${[
    "# Part 3 Chapter Three-Stage Preflight Audit",
    "",
    "- approval/task: APR-026 / T-114 preflight REVIEW",
    `- pass: ${pass}`,
    `- status: ${report.status}`,
    "- T-114 complete: false",
    "- content/package mutation: false / false",
    "- human/listening/casting/device/950/release: false / false / false / false / false / false",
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
    "## Frozen hashes",
    "",
    "| Chapter | Source SHA256 | Identity/order SHA256 | Gameplay SHA256 | Runtime gameplay SHA256 |",
    "| --- | --- | --- | --- | --- |",
    ...chapterIds.map((chapterId) => `| ${chapterId} | ${baseResult.metrics.invariants.source_file_sha256[chapterId]} | ${baseResult.metrics.invariants.identity_sha256[chapterId]} | ${baseResult.metrics.invariants.gameplay_sha256[chapterId]} | ${baseResult.metrics.invariants.runtime_gameplay_sha256[chapterId]} |`),
    "",
    "## Negative mutations",
    "",
    "| Mutation | Expected check | Caught |",
    "| --- | --- | --- |",
    ...negativeMutations.map((entry) => `| ${entry.id} | ${entry.expected_check} | ${entry.caught} |`),
    ""
  ].join("\n")}\n`, "utf8");
}

console.log(`[part3-chapter-three-stage] pass=${pass} stages=${baseResult.stages.filter((stage) => stage.pass).length}/15 checks=${baseResult.checks.filter((check) => check.pass).length}/${baseResult.checks.length} mutations=${negativeMutations.filter((entry) => entry.caught).length}/${negativeMutations.length} t114=false`);
if (!pass) {
  console.error(JSON.stringify({
    failed_stages: baseResult.stages.filter((stage) => !stage.pass).map((stage) => `${stage.chapter_id}:${stage.stage}`),
    failed_checks: baseResult.checks.filter((check) => !check.pass).map((check) => ({ id: check.id, detail: check.detail })),
    escaped_mutations: negativeMutations.filter((entry) => !entry.caught),
    media: baseResult.metrics.media,
    invariants: baseResult.metrics.invariants
  }, null, 2));
}
if (!pass) process.exit(1);
