import { readFile } from "node:fs/promises";

export const TOSS_PART_RUNTIME_MEDIA_SUBSET_SCHEMA =
  "donggrol.toss_part_runtime_media_subset.v2";
export const RUNTIME_AUDIO_SOURCE_SCHEMA =
  "donggrol.runtime.part2_4_audio_manifest.v3";
export const RUNTIME_MEDIA_PART_IDS = Object.freeze(["P2", "P3", "P4"]);

const CHANNELS = Object.freeze(["bgm", "sfx", "voice", "scene_voice"]);
const CHANNEL_FOLDERS = Object.freeze({ bgm: "bgm", sfx: "sfx", voice: "tts", scene_voice: "tts" });

function bgm(key, cueId, chapterId) {
  return { key, cue_id: cueId, chapter_id: chapterId };
}

function sfx(key, cueId, chapterId) {
  return { key, cue_id: cueId, chapter_id: chapterId };
}

function voice(key, chapterId) {
  return { key, chapter_id: chapterId };
}

function sceneVoice(key, chapterId) {
  return { key, chapter_id: chapterId };
}

function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  for (const child of Object.values(value)) deepFreeze(child);
  return Object.freeze(value);
}

export const PART_RUNTIME_MEDIA_SUBSET_CONTRACTS = deepFreeze({
  P2: {
    part_id: "P2",
    chapter_ids: ["CH06", "CH07", "CH08", "CH09", "CH10"],
    bgm: [
      bgm("bgm_p2_checkpoint", "cue_p2_checkpoint", "CH06"),
      bgm("bgm_p2_red_corridor", "cue_p2_red_corridor", "CH07"),
      bgm("bgm_p2_ledger_lock", "cue_p2_ledger_lock", "CH08"),
      bgm("bgm_p2_smoke_hold", "cue_p2_smoke_hold", "CH09"),
      bgm("bgm_p2_sunken_contract", "cue_p2_sunken_contract", "CH10"),
      bgm("bgm_p2_broker_wake", "cue_p2_broker_wake", "CH10"),
      bgm("bgm_p2_witness_ferry", "cue_p2_witness_ferry", "CH10")
    ],
    sfx: [
      sfx("sfx_p2_checkpoint_state", "cue_p2_checkpoint", "CH06"),
      sfx("sfx_p2_red_corridor_state", "cue_p2_red_corridor", "CH07"),
      sfx("sfx_p2_smoke_hold_state", "cue_p2_smoke_hold", "CH09"),
      sfx("sfx_p2_sunken_contract_state", "cue_p2_sunken_contract", "CH10")
    ],
    voice: [
      voice("tts_w11_003_seo_jinseo_ch10_entry", "CH10"),
      voice("tts_w11_011_do_jaeyoon_entry", "CH06"),
      voice("tts_w11_012_yoo_minha_registry", "CH06"),
      voice("tts_w11_013_sim_gyuseok_registry", "CH08"),
      voice("tts_w11_014_jang_taehun_registry", "CH07"),
      voice("tts_w11_015_bae_suhyeon_registry", "CH08"),
      voice("tts_w11_016_lee_soran_registry", "CH09"),
      voice("tts_w11_017_nam_jaewook_registry", "CH10"),
      voice("tts_w11_027_seo_jinseo_ch10_route", "CH10"),
      voice("tts_w11_028_seo_jinseo_ch10_official", "CH10"),
      voice("tts_w11_032_do_jaeyoon_route", "CH06"),
      voice("tts_w11_033_do_jaeyoon_official", "CH06")
    ],
    scene_voice: [
      sceneVoice("tts_apr028_p2_ch06_decision", "CH06"),
      sceneVoice("tts_apr028_p2_ch06_payoff", "CH06"),
      sceneVoice("tts_apr028_p2_ch07_hook", "CH07"),
      sceneVoice("tts_apr028_p2_ch07_decision", "CH07"),
      sceneVoice("tts_apr028_p2_ch07_payoff", "CH07"),
      sceneVoice("tts_apr028_p2_ch08_hook", "CH08"),
      sceneVoice("tts_apr028_p2_ch08_decision", "CH08"),
      sceneVoice("tts_apr028_p2_ch08_payoff", "CH08"),
      sceneVoice("tts_apr028_p2_ch09_hook", "CH09"),
      sceneVoice("tts_apr028_p2_ch09_decision", "CH09"),
      sceneVoice("tts_apr028_p2_ch09_payoff", "CH09"),
      sceneVoice("tts_apr028_p2_ch10_payoff", "CH10")
    ]
  },
  P3: {
    part_id: "P3",
    chapter_ids: ["CH11", "CH12", "CH13", "CH14", "CH15"],
    bgm: [
      bgm("bgm_p3_frozen_relay", "cue_p3_frozen_relay", "CH11"),
      bgm("bgm_p3_bias_evidence", "cue_p3_bias_evidence", "CH12"),
      bgm("bgm_p3_white_archive", "cue_p3_white_archive", "CH13"),
      bgm("bgm_p3_power_sacrifice", "cue_p3_power_sacrifice", "CH14"),
      bgm("bgm_p3_sealed_relay_climax", "cue_p3_sealed_relay_climax", "CH15")
    ],
    sfx: [
      sfx("sfx_p3_frozen_relay_state", "cue_p3_frozen_relay", "CH11"),
      sfx("sfx_p3_bias_evidence_state", "cue_p3_bias_evidence", "CH12"),
      sfx("sfx_p3_white_archive_state", "cue_p3_white_archive", "CH13"),
      sfx("sfx_p3_power_sacrifice_state", "cue_p3_power_sacrifice", "CH14")
    ],
    voice: [
      voice("tts_w11_018_park_isaac_entry", "CH11"),
      voice("tts_w11_019_nam_suryeon_entry", "CH12"),
      voice("tts_w11_020_oh_gyeongtae_entry", "CH13"),
      voice("tts_w11_034_park_isaac_route", "CH11"),
      voice("tts_w11_035_park_isaac_evidence", "CH11"),
      voice("tts_w11_036_nam_suryeon_anchor", "CH12"),
      voice("tts_w12_039_ahn_bogyeong_ch14_boss", "CH14"),
      voice("tts_w12_040_ahn_bogyeong_ch14_result", "CH14"),
      voice("tts_w12_041_nam_suryeon_ch15_entry", "CH15"),
      voice("tts_w12_042_nam_suryeon_ch15_boss", "CH15"),
      voice("tts_w12_043_nam_suryeon_ch15_result", "CH15")
    ],
    scene_voice: []
  },
  P4: {
    part_id: "P4",
    chapter_ids: ["CH16", "CH17", "CH18", "CH19", "CH20"],
    bgm: [
      bgm("bgm_p4_fracture_harbor", "cue_p4_fracture_harbor", "CH16"),
      bgm("bgm_p4_sluice_capacity", "cue_p4_sluice_capacity", "CH17"),
      bgm("bgm_p4_public_hearing", "cue_p4_public_hearing", "CH18"),
      bgm("bgm_p4_outpost_draft", "cue_p4_outpost_draft", "CH19"),
      bgm("bgm_p4_gate_core", "cue_p4_gate_core", "CH20"),
      bgm("bgm_p4_final_verdict", "cue_p4_final_verdict", "CH20"),
      bgm("bgm_p4_route_order", "cue_p4_route_order", "CH20"),
      bgm("bgm_p4_result_order", "cue_p4_result_order", "CH20"),
      bgm("bgm_p4_route_witness", "cue_p4_route_witness", "CH20"),
      bgm("bgm_p4_result_witness", "cue_p4_result_witness", "CH20"),
      bgm("bgm_p4_route_solidarity", "cue_p4_route_solidarity", "CH20"),
      bgm("bgm_p4_result_solidarity", "cue_p4_result_solidarity", "CH20")
    ],
    sfx: [
      sfx("sfx_p4_fracture_harbor_state", "cue_p4_fracture_harbor", "CH16"),
      sfx("sfx_p4_outpost_draft_state", "cue_p4_outpost_draft", "CH19"),
      sfx("sfx_p4_gate_core_state", "cue_p4_gate_core", "CH20"),
      sfx("sfx_p4_final_verdict_state", "cue_p4_final_verdict", "CH20"),
      sfx("sfx_p4_route_order_state", "cue_p4_route_order", "CH20"),
      sfx("sfx_p4_result_order_state", "cue_p4_result_order", "CH20"),
      sfx("sfx_p4_route_witness_state", "cue_p4_route_witness", "CH20"),
      sfx("sfx_p4_result_witness_state", "cue_p4_result_witness", "CH20"),
      sfx("sfx_p4_route_solidarity_state", "cue_p4_route_solidarity", "CH20"),
      sfx("sfx_p4_result_solidarity_state", "cue_p4_result_solidarity", "CH20")
    ],
    voice: [
      voice("tts_w11_021_shin_dogyeom_entry", "CH17"),
      voice("tts_w11_022_mo_eunjae_registry", "CH17"),
      voice("tts_w11_023_moon_rahee_registry", "CH17"),
      voice("tts_w11_024_cha_munsik_entry", "CH19"),
      voice("tts_w11_037_shin_dogyeom_route", "CH17"),
      voice("tts_w11_038_yoon_haein_ch19_route", "CH19"),
      voice("tts_w12_044_seo_jinseo_ch16_entry", "CH16"),
      voice("tts_w12_045_shin_dogyeom_ch16_succession", "CH16"),
      voice("tts_w12_046_yoon_haein_ch18_order", "CH18"),
      voice("tts_w12_047_yoon_haein_ch18_witness", "CH18"),
      voice("tts_w12_048_yoon_haein_ch18_solidarity", "CH18"),
      voice("tts_w12_049_cha_munsik_gate_warden_scene", "CH20"),
      voice("voice_p4_end_ordered_selection", "CH20"),
      voice("voice_p4_end_gate_broken", "CH20"),
      voice("voice_p4_end_witnessed_redesign", "CH20"),
      voice("voice_p4_end_archive_of_absence", "CH20"),
      voice("voice_p4_end_last_receiver", "CH20")
    ],
    scene_voice: []
  }
});

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fail(code, detail = "") {
  throw new Error(detail ? `${code}:${detail}` : code);
}

function contractFor(partId) {
  if (!RUNTIME_MEDIA_PART_IDS.includes(partId)) {
    fail("toss_runtime_media_subset_part_unsupported", String(partId ?? "missing"));
  }
  return PART_RUNTIME_MEDIA_SUBSET_CONTRACTS[partId];
}

function sameOrder(left, right) {
  return Array.isArray(left)
    && left.length === right.length
    && left.every((value, index) => value === right[index]);
}

function rowKey(channel, row) {
  if (channel === "voice") return row.anchor_id;
  if (channel === "scene_voice") return row.cue_id;
  return row.asset_id;
}

function assertTechnicalFile(value, partId, channel, key) {
  if (!isRecord(value)
    || (value.state !== "missing" && value.state !== "present_unreviewed")
    || !Number.isInteger(value.bytes)
    || value.bytes < 0) {
    fail("toss_runtime_media_subset_technical_file_invalid", `${partId}:${channel}:${key}`);
  }
  if (value.state === "missing" && (value.bytes !== 0 || value.sha256 !== null)) {
    fail("toss_runtime_media_subset_missing_file_state_invalid", `${partId}:${channel}:${key}`);
  }
  if (value.state === "present_unreviewed"
    && (value.bytes <= 0 || typeof value.sha256 !== "string" || !/^[a-f0-9]{64}$/u.test(value.sha256))) {
    fail("toss_runtime_media_subset_present_file_state_invalid", `${partId}:${channel}:${key}`);
  }
}

function assertRuntimePath(runtimePath, partId, channel, key) {
  if (typeof runtimePath !== "string"
    || !runtimePath.startsWith(`/generated/audio/${CHANNEL_FOLDERS[channel]}/`)) {
    fail("toss_runtime_media_subset_path_channel_invalid", `${partId}:${channel}:${key}`);
  }
  const partSegments = runtimePath
    .split("/")
    .map((segment) => segment.toLowerCase())
    .filter((segment) => /^p[2-4](?:-|$)/u.test(segment));
  const expected = partId.toLowerCase();
  if (partSegments.length === 0
    || partSegments.some((segment) => segment !== expected && !segment.startsWith(`${expected}-`))) {
    fail("toss_runtime_media_subset_path_part_leak", `${partId}:${channel}:${key}:${runtimePath}`);
  }
}

function assertVoiceSelection(row, partId, key) {
  if (!isRecord(row.selection)) {
    fail("toss_runtime_media_subset_voice_selection_invalid", `${partId}:${key}`);
  }
  if (row.selection.kind === "registry_interaction") {
    if (row.event_id !== null) {
      fail("toss_runtime_media_subset_voice_registry_event_invalid", `${partId}:${key}`);
    }
    return;
  }
  if (row.selection.kind === "exact_event") {
    if (typeof row.event_id !== "string") {
      fail("toss_runtime_media_subset_voice_exact_event_invalid", `${partId}:${key}`);
    }
    return;
  }
  if (row.selection.kind !== "state"
    || row.selection.state_key !== "p4.ending_voice_anchor"
    || row.selection.state_value !== key
    || typeof row.event_id !== "string") {
    fail("toss_runtime_media_subset_voice_state_selection_invalid", `${partId}:${key}`);
  }
}

function assertChannelRows(subset, contract, channel) {
  const rows = subset[channel];
  const expectedRows = contract[channel];
  if (!Array.isArray(rows)) {
    fail("toss_runtime_media_subset_channel_missing", `${contract.part_id}:${channel}`);
  }
  const expectedByKey = new Map(expectedRows.map((row) => [row.key, row]));
  const seen = new Set();
  const allowedChapters = new Set(contract.chapter_ids);

  for (const row of rows) {
    if (!isRecord(row)) {
      fail("toss_runtime_media_subset_row_invalid", `${contract.part_id}:${channel}`);
    }
    const key = rowKey(channel, row);
    if (typeof key !== "string" || !expectedByKey.has(key)) {
      fail("toss_runtime_media_subset_key_unexpected", `${contract.part_id}:${channel}:${String(key)}`);
    }
    if (seen.has(key)) {
      fail("toss_runtime_media_subset_key_duplicate", `${contract.part_id}:${channel}:${key}`);
    }
    seen.add(key);

    if (row.part_id !== contract.part_id) {
      fail("toss_runtime_media_subset_part_leak", `${contract.part_id}:${channel}:${key}:${String(row.part_id)}`);
    }
    const expectedRow = expectedByKey.get(key);
    if (row.chapter_id !== expectedRow.chapter_id || !allowedChapters.has(row.chapter_id)) {
      fail("toss_runtime_media_subset_chapter_leak", `${contract.part_id}:${channel}:${key}:${String(row.chapter_id)}`);
    }
    if (row.event_id !== null
      && (typeof row.event_id !== "string" || !row.event_id.startsWith(`EV_${row.chapter_id}_`))) {
      fail("toss_runtime_media_subset_event_chapter_leak", `${contract.part_id}:${channel}:${key}:${String(row.event_id)}`);
    }
    if (row.human_listening_approved !== false || row.release_approved !== false) {
      fail("toss_runtime_media_subset_row_evidence_not_pending", `${contract.part_id}:${channel}:${key}`);
    }
    assertTechnicalFile(row.technical_file, contract.part_id, channel, key);
    assertRuntimePath(row.runtime_path, contract.part_id, channel, key);

    if (channel === "voice" || channel === "scene_voice") {
      if (row.asset_id !== key || row.loop !== false || row.casting_approved !== false) {
        fail("toss_runtime_media_subset_voice_contract_invalid", contract.part_id + ":" + key);
      }
      if (channel === "scene_voice"
        && (row.anchor_id !== key
          || row.source_kind !== "supplemental_scene_line"
          || row.asset_source !== "supplemental_scene_line"
          || typeof row.source_block_id !== "string"
          || !/^[a-f0-9]{64}$/u.test(String(row.source_text_sha256 ?? "")))) {
        fail("toss_runtime_media_subset_scene_voice_contract_invalid", contract.part_id + ":" + key);
      }
      assertVoiceSelection(row, contract.part_id, key);
    } else {
      if (row.cue_id !== expectedRow.cue_id || row.loop !== (channel === "bgm")) {
        fail("toss_runtime_media_subset_cue_contract_invalid", `${contract.part_id}:${channel}:${key}`);
      }
      if (channel === "bgm") {
        if (!Array.isArray(row.chapter_fallback_ids)
          || row.chapter_fallback_ids.some((chapterId) => !allowedChapters.has(chapterId))) {
          fail("toss_runtime_media_subset_fallback_chapter_leak", `${contract.part_id}:${key}`);
        }
      }
    }
  }

  const missing = expectedRows.map((row) => row.key).filter((key) => !seen.has(key));
  if (missing.length > 0) {
    fail("toss_runtime_media_subset_key_missing", `${contract.part_id}:${channel}:${missing.join(",")}`);
  }
  if (rows.length !== expectedRows.length) {
    fail("toss_runtime_media_subset_count_mismatch", `${contract.part_id}:${channel}:${rows.length}/${expectedRows.length}`);
  }
}

export function assertPartScopedRuntimeMediaSubset(value, expectedPartId = undefined) {
  if (!isRecord(value)) fail("toss_runtime_media_subset_not_object");
  if (value.schema !== TOSS_PART_RUNTIME_MEDIA_SUBSET_SCHEMA
    || value.source_schema !== RUNTIME_AUDIO_SOURCE_SCHEMA) {
    fail("toss_runtime_media_subset_schema_invalid");
  }
  const partId = expectedPartId ?? value.part_id;
  const contract = contractFor(partId);
  if (value.part_id !== partId) {
    fail("toss_runtime_media_subset_root_part_mismatch", `${partId}:${String(value.part_id)}`);
  }
  if (!sameOrder(value.chapter_ids, contract.chapter_ids)) {
    fail("toss_runtime_media_subset_chapter_order_mismatch", partId);
  }
  if (typeof value.generated_at !== "string" || value.generated_at.length === 0) {
    fail("toss_runtime_media_subset_generated_at_invalid", partId);
  }
  const derivedGenerationComplete = CHANNELS.every((channel) =>
    Array.isArray(value[channel])
      && value[channel].every((row) => row?.technical_file?.state === "present_unreviewed")
  );
  if (value.generation_complete !== derivedGenerationComplete) {
    fail(
      "toss_runtime_media_subset_generation_state_mismatch",
      `${partId}:${String(value.generation_complete)}/${String(derivedGenerationComplete)}`
    );
  }
  if (value.human_listening_approved !== false
    || value.voice_casting_approved !== false
    || value.release_go_allowed !== false) {
    fail("toss_runtime_media_subset_evidence_boundary_invalid", partId);
  }
  if (!isRecord(value.counts)) {
    fail("toss_runtime_media_subset_counts_missing", partId);
  }
  for (const channel of CHANNELS) {
    if (value.counts[channel] !== contract[channel].length) {
      fail(
        "toss_runtime_media_subset_declared_count_mismatch",
        `${partId}:${channel}:${String(value.counts[channel])}/${contract[channel].length}`
      );
    }
    assertChannelRows(value, contract, channel);
  }
  return value;
}

export function createPartScopedRuntimeMediaSubset(sourceManifest, partId) {
  const contract = contractFor(partId);
  if (!isRecord(sourceManifest)
    || sourceManifest.schema !== RUNTIME_AUDIO_SOURCE_SCHEMA
    || !CHANNELS.every((channel) => Array.isArray(sourceManifest[channel]))) {
    fail("toss_runtime_media_subset_source_manifest_invalid", partId);
  }
  const selectedRows = Object.fromEntries(CHANNELS.map((channel) => [
    channel,
    sourceManifest[channel]
      .filter((row) => row?.part_id === partId)
      .map((row) => structuredClone(row))
  ]));
  const generationComplete = CHANNELS.every((channel) =>
    selectedRows[channel].every((row) => row?.technical_file?.state === "present_unreviewed")
  );
  const subset = {
    schema: TOSS_PART_RUNTIME_MEDIA_SUBSET_SCHEMA,
    source_schema: sourceManifest.schema,
    generated_at: sourceManifest.generated_at,
    part_id: partId,
    chapter_ids: [...contract.chapter_ids],
    counts: Object.fromEntries(CHANNELS.map((channel) => [
      channel,
      selectedRows[channel].length
    ])),
    generation_complete: generationComplete,
    human_listening_approved: sourceManifest.human_listening_approved,
    voice_casting_approved: sourceManifest.voice_casting_approved,
    release_go_allowed: sourceManifest.release_go_allowed,
    bgm: selectedRows.bgm,
    sfx: selectedRows.sfx,
    voice: selectedRows.voice,
    scene_voice: selectedRows.scene_voice
  };
  return assertPartScopedRuntimeMediaSubset(subset, partId);
}

export async function readPartScopedRuntimeMediaSubset(manifestPath, partId) {
  let sourceManifest;
  try {
    sourceManifest = JSON.parse(await readFile(manifestPath, "utf8"));
  } catch (error) {
    const reason = error instanceof Error ? error.name : "unknown";
    fail("toss_runtime_media_subset_source_read_failed", `${partId}:${reason}`);
  }
  return createPartScopedRuntimeMediaSubset(sourceManifest, partId);
}
