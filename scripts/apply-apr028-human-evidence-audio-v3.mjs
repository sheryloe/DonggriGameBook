import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function rewrite(relativePath, transform) {
  const filePath = path.join(root, relativePath);
  const before = fs.readFileSync(filePath, "utf8");
  const after = transform(before);
  if (after === before) throw new Error(`No change produced for ${relativePath}`);
  fs.writeFileSync(filePath, after, "utf8");
  console.log(`[apr028-human-v3] updated ${relativePath}`);
}

function once(text, from, to, label) {
  const count = text.split(from).length - 1;
  if (count !== 1) throw new Error(`${label}: expected one match, got ${count}`);
  return text.replace(from, to);
}

rewrite("scripts/part2-4-human-evidence.mjs", (source) => {
  let next = source;
  next = once(next,
    'export const OPERATOR_DECLARATION = "본인은 위 증거를 직접 수행하고 기록했으며 자동 생성 평가가 아님을 확인합니다.";',
    'export const OPERATOR_DECLARATION = "본인은 이 증거를 실제로 직접 수행하고 기록했으며 자동 생성 평가가 아님을 확인합니다.";',
    "operator declaration");
  next = once(next,
    'export const DEVICE_CHECK_IDS = [\n  "mobile_layout",\n  "no_horizontal_overflow",\n  "hardware_back",\n  "background_audio_pause",\n  "resume_requires_gesture",\n  "save_restore",\n  "audio_unlock",\n  "container_exit"\n];',
    'export const DEVICE_CHECK_IDS = [\n  "mobile_layout",\n  "no_horizontal_overflow",\n  "hardware_back",\n  "background_audio_pause",\n  "resume_requires_gesture",\n  "save_restore",\n  "audio_unlock",\n  "container_exit"\n];\nexport const TOSS_DEVICE_CHECK_IDS = [...DEVICE_CHECK_IDS, "toss_ad_callback", "ad_blackout"];\n\nfunction deviceCheckIds(platformMode) {\n  return platformMode === "toss_webview" ? TOSS_DEVICE_CHECK_IDS : DEVICE_CHECK_IDS;\n}',
    "Toss device checks");
  next = once(next,
    '  if (sources.audio_manifest.schema !== "donggrol.runtime.part2_4_audio_manifest.v2") {\n    throw new Error(`Human evidence requires audio manifest v2, got ${sources.audio_manifest.schema}`);\n  }\n  return ["bgm", "sfx", "voice"]',
    '  if (sources.audio_manifest.schema !== "donggrol.runtime.part2_4_audio_manifest.v3") {\n    throw new Error(`Human evidence requires audio manifest v3, got ${sources.audio_manifest.schema}`);\n  }\n  return ["bgm", "sfx", "voice", "scene_voice"]',
    "audio manifest v3");
  next = once(next,
    '        cue_id: binding.cue_id ?? binding.anchor_id,',
    '        cue_id: binding.cue_id ?? binding.anchor_id ?? binding.asset_id,',
    "audio cue identity");
  next = once(next,
    '        casting_decision: channel === "voice" ? "pending" : "not_applicable",',
    '        casting_decision: ["voice", "scene_voice"].includes(channel) ? "pending" : "not_applicable",',
    "scene voice casting template");
  next = once(next,
    '    checks: DEVICE_CHECK_IDS.map((checkId) => ({ check_id: checkId, pass: false, observed_at: "", note: "", evidence_asset_ids: [] })),',
    '    checks: deviceCheckIds(platformMode).map((checkId) => ({ check_id: checkId, pass: false, observed_at: "", note: "", evidence_asset_ids: [] })),',
    "mode-specific checks");
  next = once(next,
    '    if ((row.channel === "voice" && row.casting_decision !== "accept") || (row.channel !== "voice" && row.casting_decision !== "not_applicable")) {',
    '    if ((["voice", "scene_voice"].includes(row.channel) && row.casting_decision !== "accept") || (!["voice", "scene_voice"].includes(row.channel) && row.casting_decision !== "not_applicable")) {',
    "scene voice casting validation");
  next = once(next,
    '    const checks = Array.isArray(session.checks) ? session.checks : [];\n    const checkIds = checks.map((check) => check.check_id);\n    if (checks.length !== DEVICE_CHECK_IDS.length || new Set(checkIds).size !== DEVICE_CHECK_IDS.length || DEVICE_CHECK_IDS.some((id) => !checkIds.includes(id))) {',
    '    const checks = Array.isArray(session.checks) ? session.checks : [];\n    const expectedCheckIds = deviceCheckIds(session.platform_mode);\n    const checkIds = checks.map((check) => check.check_id);\n    if (checks.length !== expectedCheckIds.length || new Set(checkIds).size !== expectedCheckIds.length || expectedCheckIds.some((id) => !checkIds.includes(id))) {',
    "mode-specific validation");
  return next;
});

rewrite("schemas/part2-4-human-evidence.schema.json", (source) => once(source,
  '"enum": ["bgm", "sfx", "voice"]',
  '"enum": ["bgm", "sfx", "voice", "scene_voice"]',
  "schema audio channel"));

for (const relativePath of [
  "scripts/write-part2-4-human-evidence-kit.mjs",
  "scripts/audit-part2-4-human-evidence-spine.mjs"
]) {
  rewrite(relativePath, (source) => {
    let next = source.replaceAll('["bgm", "sfx", "voice"]', '["bgm", "sfx", "voice", "scene_voice"]');
    next = next.replaceAll("P2 23, P3 20, P4 39", "P2 35, P3 20, P4 39");
    next = next.replaceAll("{ P2: 23, P3: 20, P4: 39 }", "{ P2: 35, P3: 20, P4: 39 }");
    next = next.replaceAll("({ bgm: 24, sfx: 18, voice: 40 })", "({ bgm: 24, sfx: 18, voice: 40, scene_voice: 12 })");
    next = next.replaceAll("=== 82", "=== 94");
    next = next.replaceAll("82 independent rows", "94 independent rows");
    next = next.replaceAll("BGM 24, SFX 18, voice 40", "BGM 24, SFX 18, voice 40, scene voice 12");
    next = next.replaceAll("Audio rows (B/S/V)", "Audio rows (B/S/V/SV)");
    next = next.replaceAll("Missing (B/S/V)", "Missing (B/S/V/SV)");
    next = next.replaceAll("(${part.audio_rows_by_channel.bgm}/${part.audio_rows_by_channel.sfx}/${part.audio_rows_by_channel.voice})", "(${part.audio_rows_by_channel.bgm}/${part.audio_rows_by_channel.sfx}/${part.audio_rows_by_channel.voice}/${part.audio_rows_by_channel.scene_voice})");
    next = next.replaceAll("${part.missing_audio_rows_by_channel.bgm}/${part.missing_audio_rows_by_channel.sfx}/${part.missing_audio_rows_by_channel.voice}", "${part.missing_audio_rows_by_channel.bgm}/${part.missing_audio_rows_by_channel.sfx}/${part.missing_audio_rows_by_channel.voice}/${part.missing_audio_rows_by_channel.scene_voice}");
    if (next === source) throw new Error(`${relativePath}: expected legacy audio markers`);
    return next;
  });
}
