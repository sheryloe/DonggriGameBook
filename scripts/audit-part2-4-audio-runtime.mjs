import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import {
  assertRuntimeAudioManifest,
  normalizeRuntimeAudioManifest,
  resolveRuntimeAudioCues
} from "../packages/app-runtime/src/audio/runtimeAudioManifest.ts";

const root = process.cwd();
const manifestPath = path.join(root, "public", "runtime-content", "part2-4-audio-manifest.json");
const contentPath = path.join(root, "public", "runtime-content", "game-content-pack.json");
const managerPath = path.join(root, "packages", "app-runtime", "src", "engine", "soundManager.ts");
const controllerPath = path.join(root, "packages", "app-runtime", "src", "components", "RuntimeAudioController.tsx");
const reportJsonPath = path.join(root, "docs", "ops", "PART2_4_AUDIO_RUNTIME_AUDIT.json");
const reportMdPath = path.join(root, "docs", "ops", "PART2_4_AUDIO_RUNTIME_AUDIT.md");
const allowPending = process.argv.includes("--allow-pending");

const mutation = [
  "--self-test-false-ready",
  "--self-test-false-go",
  "--self-test-speech-fallback",
  "--self-test-count-drift",
  "--self-test-ending-collision",
  "--self-test-registry-autoplay",
  "--self-test-ch10-route-bgm-collision",
  "--self-test-ch10-route-exact-binding-drop",
  "--self-test-scene-voice-count-drift"
].find((flag) => process.argv.includes(flag)) ?? null;

const readJson = (filePath) => JSON.parse(fs.readFileSync(filePath, "utf8"));
const sha256 = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");
const clone = (value) => JSON.parse(JSON.stringify(value));
const manifest = readJson(manifestPath);
const content = readJson(contentPath);

if (mutation === "--self-test-false-ready") {
  manifest.sfx[0].technical_file = { state: "present_unreviewed", bytes: 999, sha256: "f".repeat(64) };
}
if (mutation === "--self-test-false-go") manifest.release_go_allowed = true;
if (mutation === "--self-test-count-drift") manifest.bgm.pop();
if (mutation === "--self-test-scene-voice-count-drift") manifest.scene_voice.pop();
if (mutation === "--self-test-ending-collision") {
  const stateRows = manifest.voice.filter((row) => row.selection.kind === "state");
  stateRows[1].selection.state_value = stateRows[0].selection.state_value;
}
if (mutation === "--self-test-registry-autoplay") {
  const registry = manifest.voice.find((row) => row.selection.kind === "registry_interaction");
  registry.selection = { kind: "exact_event" };
  registry.event_id = "EV_CH17_ENTRY";
}
if (mutation === "--self-test-ch10-route-bgm-collision") {
  const broker = manifest.bgm.find((row) => row.asset_id === "bgm_p2_broker_wake");
  const witness = manifest.bgm.find((row) => row.asset_id === "bgm_p2_witness_ferry");
  witness.asset_id = broker.asset_id;
}
if (mutation === "--self-test-ch10-route-exact-binding-drop") {
  const witness = manifest.bgm.find((row) => row.asset_id === "bgm_p2_witness_ferry");
  witness.event_id = "EV_CH10_PREP";
}

let managerSource = `${fs.readFileSync(managerPath, "utf8")}\n${fs.readFileSync(controllerPath, "utf8")}`;
if (mutation === "--self-test-speech-fallback") managerSource += "\nspeechSynthesis.speak()";

function fileFact(runtimePath) {
  const absolutePath = path.join(root, "public", runtimePath.replace(/^\//u, ""));
  if (!fs.existsSync(absolutePath)) return { state: "missing", bytes: 0, sha256: null };
  const bytes = fs.readFileSync(absolutePath);
  return { state: "present_unreviewed", bytes: bytes.length, sha256: sha256(bytes) };
}

function contractFact(relativePath) {
  const absolutePath = path.join(root, relativePath.replaceAll("/", path.sep));
  if (!fs.existsSync(absolutePath)) return null;
  const bytes = fs.readFileSync(absolutePath);
  return { bytes: bytes.length, sha256: sha256(bytes) };
}

function countByPart(rows) {
  return Object.fromEntries(["P2", "P3", "P4"].map((partId) => [partId, rows.filter((row) => row.part_id === partId).length]));
}

function authoredEvent(chapterId, eventId) {
  return Boolean(content.chapters?.[chapterId]?.events?.some((event) => event.event_id === eventId));
}

function buildV1Fixture() {
  const missing = (folder, id) => ({
    asset_id: id,
    runtime_path: `/generated/audio/${folder}/legacy/${id}.wav`,
    loop: folder === "bgm",
    technical_file: { state: "missing", bytes: 0, sha256: null }
  });
  return {
    schema: "donggrol.runtime.part2_4_audio_manifest.v1",
    generated_at: "1970-01-01T00:00:00.000Z",
    release_go_allowed: false,
    human_listening_required: true,
    cues: Array.from({ length: 18 }, (_, index) => ({
      cue_id: `legacy_${index + 1}`,
      part_id: index < 4 ? "P2" : index < 8 ? "P3" : "P4",
      chapter_id: index === 0 ? "CH06" : `LEGACY_CH_${index + 1}`,
      chapter_fallback_ids: [index === 0 ? "CH06" : `LEGACY_CH_${index + 1}`],
      event_id: index === 0 ? "EV_CH06_ENTRY" : `EV_LEGACY_${index + 1}`,
      assets: {
        bgm: missing("bgm", `legacy_bgm_${index + 1}`),
        sfx: missing("sfx", `legacy_sfx_${index + 1}`),
        voice: missing("tts", `legacy_voice_${index + 1}`)
      }
    }))
  };
}

let schemaAccepted = false;
let schemaError = null;
try {
  assertRuntimeAudioManifest(manifest);
  schemaAccepted = true;
} catch (error) {
  schemaError = String(error?.message ?? error);
}

const channels = ["bgm", "sfx", "voice", "scene_voice"];
const allRows = channels.flatMap((channel) => (manifest[channel] ?? []).map((row) => ({ channel, row })));
const expectedCounts = {
  bgm: { total: 24, parts: { P2: 7, P3: 5, P4: 12 } },
  sfx: { total: 18, parts: { P2: 4, P3: 4, P4: 10 } },
  voice: { total: 40, parts: { P2: 12, P3: 11, P4: 17 } },
  scene_voice: { total: 12, parts: { P2: 12, P3: 0, P4: 0 } }
};
const countsMatch = channels.every((channel) => (manifest[channel] ?? []).length === expectedCounts[channel].total
  && JSON.stringify(countByPart(manifest[channel] ?? [])) === JSON.stringify(expectedCounts[channel].parts));
const sourceContractsMatch = Object.values(manifest.source_contracts ?? {}).every((descriptor) => {
  const actual = contractFact(descriptor.path);
  return actual && actual.bytes === descriptor.bytes && actual.sha256 === descriptor.sha256;
});
const technicalFactsMatch = allRows.every(({ row }) => JSON.stringify(row.technical_file) === JSON.stringify(fileFact(row.runtime_path)));
const uniquePaths = new Set(allRows.map(({ row }) => row.runtime_path)).size === allRows.length;
const pathsMatch = allRows.every(({ channel, row }) => row.runtime_path.startsWith("/generated/audio/" + (channel.endsWith("voice") ? "tts" : channel) + "/"));
const eventsResolve = (manifest.bgm ?? []).every((row) => authoredEvent(row.chapter_id, row.event_id))
  && (manifest.sfx ?? []).every((row) => authoredEvent(row.chapter_id, row.event_id))
  && (manifest.voice ?? []).every((row) => row.selection.kind === "registry_interaction"
    ? row.event_id === null
    : authoredEvent(row.chapter_id, row.event_id))
  && (manifest.scene_voice ?? []).every((row) => row.selection.kind === "exact_event" && authoredEvent(row.chapter_id, row.event_id));

const ch20Exact = schemaAccepted ? resolveRuntimeAudioCues(manifest, "P4", "CH20", "EV_CH20_RESULT_ORDER") : {};
const ch20Fallback = schemaAccepted ? resolveRuntimeAudioCues(manifest, "P4", "CH20", "EV_CH20_ENTRY") : {};
const ch10Official = schemaAccepted ? resolveRuntimeAudioCues(manifest, "P2", "CH10", "EV_CH10_RESULT_OFFICIAL") : {};
const ch10Broker = schemaAccepted ? resolveRuntimeAudioCues(manifest, "P2", "CH10", "EV_CH10_RESULT_BROKER") : {};
const ch10Witness = schemaAccepted ? resolveRuntimeAudioCues(manifest, "P2", "CH10", "EV_CH10_RESULT_WITNESS") : {};
const endingRows = (manifest.voice ?? []).filter((row) => row.selection?.kind === "state");
const endingSelections = schemaAccepted ? endingRows.map((row) => ({
  anchor_id: row.anchor_id,
  selected: resolveRuntimeAudioCues(manifest, "P4", "CH20", "EV_CH20_VERDICT", {
    state: { "p4.ending_voice_anchor": row.anchor_id }
  }).voiceBinding?.anchor_id ?? null
})) : [];
const noEndingState = schemaAccepted
  ? resolveRuntimeAudioCues(manifest, "P4", "CH20", "EV_CH20_VERDICT").voiceBinding
  : "schema-invalid";
const exactVoiceRow = (manifest.voice ?? []).find((row) => row.selection?.kind === "exact_event" && row.chapter_id === "CH18");
const exactVoiceResolution = schemaAccepted && exactVoiceRow
  ? resolveRuntimeAudioCues(manifest, "P4", exactVoiceRow.chapter_id, exactVoiceRow.event_id).voiceBinding
  : null;
const registryRow = (manifest.voice ?? []).find((row) => row.selection?.kind === "registry_interaction");
const registryNormal = schemaAccepted && registryRow
  ? resolveRuntimeAudioCues(manifest, registryRow.part_id, registryRow.chapter_id, "EV_NON_REGISTRY").voiceBinding
  : "schema-invalid";
const registryExplicit = schemaAccepted && registryRow
  ? resolveRuntimeAudioCues(manifest, registryRow.part_id, registryRow.chapter_id, "EV_NON_REGISTRY", { interactionNpcId: registryRow.speaker_id }).voiceBinding
  : null;

let v1MigrationPass = false;
try {
  const fixture = buildV1Fixture();
  assertRuntimeAudioManifest(fixture);
  const normalized = normalizeRuntimeAudioManifest(fixture);
  const resolved = resolveRuntimeAudioCues(fixture, "P2", "CH06", "EV_CH06_ENTRY");
  v1MigrationPass = normalized.source_schema.endsWith(".v1")
    && normalized.bgm.length === 18
    && normalized.sfx.length === 18
    && normalized.voice.length === 18
    && resolved.bgmBinding?.cue_id === "legacy_1";
} catch {
  v1MigrationPass = false;
}

const runtimeGuards = {
  explicitGesture: /toggleFromUserGesture/u.test(managerSource) && /enabled: false/u.test(managerSource),
  lifecycleResume: /visibilitychange/u.test(managerSource) && /pagehide/u.test(managerSource) && /resume-required/u.test(managerSource),
  persistedMix: /localStorage/u.test(managerSource) && /RuntimeAudioMix/u.test(managerSource),
  voiceDucking: /0\.34/u.test(managerSource),
  noSpeechFallback: !/speechSynthesis/u.test(managerSource),
  independentBindings: /bgmBinding/u.test(managerSource) && /sfxBinding/u.test(managerSource) && /voiceBinding/u.test(managerSource)
};
const generatedCounts = Object.fromEntries(channels.map((channel) => [channel, (manifest[channel] ?? []).filter((row) => row.technical_file?.state === "present_unreviewed").length]));
const sceneVoiceSelections = (manifest.scene_voice ?? []).map((row) => ({
  cue_id: row.cue_id,
  selected: schemaAccepted
    ? resolveRuntimeAudioCues(manifest, row.part_id, row.chapter_id, row.event_id).voiceBinding?.anchor_id ?? null
    : null
}));
const selectionPass = ch20Exact.bgmBinding?.asset_id === "bgm_p4_result_order"
  && ch20Fallback.bgmBinding?.asset_id === "bgm_p4_gate_core"
  && ch10Official.bgmBinding?.asset_id === "bgm_p2_sunken_contract"
  && ch10Broker.bgmBinding?.asset_id === "bgm_p2_broker_wake"
  && ch10Witness.bgmBinding?.asset_id === "bgm_p2_witness_ferry"
  && new Set([ch10Official.bgmBinding?.asset_id, ch10Broker.bgmBinding?.asset_id, ch10Witness.bgmBinding?.asset_id]).size === 3
  && endingSelections.length === 5
  && endingSelections.every((row) => row.selected === row.anchor_id)
  && noEndingState === null
  && exactVoiceResolution?.anchor_id === exactVoiceRow?.anchor_id
  && registryNormal === null
  && registryExplicit?.anchor_id === registryRow?.anchor_id
  && sceneVoiceSelections.length === 12
  && sceneVoiceSelections.every((row) => row.selected === row.cue_id);

const checks = [
  { id: "AUDIO-RUNTIME-001", pass: schemaAccepted && manifest.schema === "donggrol.runtime.part2_4_audio_manifest.v3", detail: schemaError ?? "v3 schema accepted with v1/v2 read compatibility" },
  { id: "AUDIO-RUNTIME-002", pass: countsMatch, detail: "independent counts BGM 24, SFX 18, Voice anchors 40, P2 supplemental scene Voice 12" },
  { id: "AUDIO-RUNTIME-003", pass: sourceContractsMatch && technicalFactsMatch, detail: "source and runtime bytes/SHA256 facts match" },
  { id: "AUDIO-RUNTIME-004", pass: uniquePaths && pathsMatch && eventsResolve, detail: "paths are unique and authored event bindings resolve" },
  { id: "AUDIO-RUNTIME-005", pass: selectionPass, detail: "BGM exact>fallback; Voice ending state > supplemental scene > exact anchor > registry; 12 scene cues resolve uniquely" },
  { id: "AUDIO-RUNTIME-006", pass: v1MigrationPass, detail: "v1 remains read-compatible and normalizes without becoming writable" },
  { id: "AUDIO-RUNTIME-007", pass: Object.values(runtimeGuards).every(Boolean), detail: `runtime guards ${JSON.stringify(runtimeGuards)}` },
  { id: "AUDIO-RUNTIME-008", pass: manifest.release_go_allowed === false, detail: "generation and technical import cannot raise release GO" }
];
const pass = checks.every((check) => check.pass);
const structuralContractReady = checks
  .filter((check) => check.id !== "AUDIO-RUNTIME-003")
  .every((check) => check.pass);
const honestPending = !pass
  && structuralContractReady
  && checks.find((check) => check.id === "AUDIO-RUNTIME-003")?.pass === false
  && manifest.generation_complete === false
  && manifest.human_listening_approved === false
  && manifest.voice_casting_approved === false
  && manifest.release_go_allowed === false;

if (mutation) {
  if (pass) process.exit(1);
  console.log(`[part2-4-audio-runtime] negative detected ${mutation.slice(12)}`);
  process.exit(0);
}

const report = {
  schema: "donggrol.part2_4.audio_runtime_audit.v3",
  generated_at: new Date().toISOString(),
  pass,
  contract_integrity_ready: pass,
  structural_contract_ready: structuralContractReady,
  honest_pending_ready: honestPending,
  generation_complete: Boolean(manifest.generation_complete),
  required_files: { bgm: 24, sfx: 18, voice: 40, scene_voice: 12 },
  present_files: generatedCounts,
  ending_selections: endingSelections,
  human_listening_proven: false,
  voice_casting_proven: false,
  release_go_allowed: false,
  checks
};
fs.writeFileSync(reportJsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
fs.writeFileSync(reportMdPath, [
  "# P2-P4 Audio Runtime Audit v3",
  "",
  `- contract pass: ${pass}`,
  `- generated files: BGM ${generatedCounts.bgm}/24, SFX ${generatedCounts.sfx}/18, voice ${generatedCounts.voice}/40`,
  "- human listening proven: false",
  "- voice casting proven: false",
  "- release GO: false",
  "",
  "| Check | Pass | Detail |",
  "| --- | --- | --- |",
  ...checks.map((check) => `| ${check.id} | ${check.pass} | ${check.detail} |`),
  ""
].join("\n"), "utf8");
console.log(`[part2-4-audio-runtime] pass=${pass} readiness=${honestPending || pass} bgm=${generatedCounts.bgm}/24 sfx=${generatedCounts.sfx}/18 voice=${generatedCounts.voice}/40 human-listening=false`);
if (!pass && !(allowPending && honestPending)) process.exit(1);
