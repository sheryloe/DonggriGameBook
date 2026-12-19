import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const pack = JSON.parse(fs.readFileSync(path.join(root, "docs/ops/PART2_4_AUDIO_PRODUCTION_PACK.json"), "utf8"));
const content = JSON.parse(fs.readFileSync(path.join(root, "public/runtime-content/game-content-pack.json"), "utf8"));
const selfTest = process.argv.find((value) => value.startsWith("--self-test-")) ?? null;
const parts = ["P2", "P3", "P4"];
const expected = {
  bgm: { P2: 7, P3: 5, P4: 12 },
  sfx: { P2: 4, P3: 4, P4: 10 },
  voice: { P2: 12, P3: 11, P4: 17 },
  scene_voice: { P2: 12, P3: 0, P4: 0 }
};

if (selfTest === "--self-test-false-generated") {
  pack.bgm_tracks[0].generated = true;
  pack.bgm_tracks[0].technical_file = { state: "missing", bytes: 0, sha256: null };
} else if (selfTest === "--self-test-false-human") {
  pack.bgm_tracks[0].human_listening_approved = true;
} else if (selfTest === "--self-test-count-drift") {
  pack.bgm_tracks.pop();
} else if (selfTest) {
  throw new Error(`Unknown self-test: ${selfTest}`);
}

const channels = {
  bgm: pack.bgm_tracks ?? [],
  sfx: pack.sfx_cues ?? [],
  voice: pack.tts_lines ?? [],
  scene_voice: pack.scene_voice_lines ?? []
};
const countPass = Object.entries(channels).every(([channel, rows]) =>
  parts.every((partId) => rows.filter((row) => row.part_id === partId).length === expected[channel][partId]));
const bindingsValid = [...channels.bgm, ...channels.sfx, ...channels.voice].every((item) =>
  item.event_id === null || content.chapters[item.chapter_id]?.events.some((event) => event.event_id === item.event_id));
const generatedFactsValid = [...channels.bgm, ...channels.sfx, ...channels.voice].every((item) =>
  item.generated !== true || (item.technical_file?.state === "present_unreviewed"
    && item.technical_file?.bytes > 0
    && /^[a-f0-9]{64}$/u.test(String(item.technical_file?.sha256 ?? ""))));
const approvalBoundaryValid = [...channels.bgm, ...channels.sfx, ...channels.voice].every((item) =>
  item.human_listening_approved === false && item.release_approved === false)
  && [...channels.voice, ...channels.scene_voice].every((item) => item.casting_approved === false)
  && pack.release_go_allowed === false
  && pack.human_listening_required === true;
const uniqueAssets = new Set(Object.values(channels).flat().map((item) => item.asset_id)).size === 94;
const ch10Routes = [
  channels.bgm.find((item) => item.asset_id === "bgm_p2_sunken_contract"),
  channels.bgm.find((item) => item.asset_id === "bgm_p2_broker_wake"),
  channels.bgm.find((item) => item.asset_id === "bgm_p2_witness_ferry")
];
const ch10RoutePass = ch10Routes.every(Boolean)
  && ch10Routes[0].chapter_fallback_ids?.includes("CH10")
  && ch10Routes[1].event_id === "EV_CH10_RESULT_BROKER"
  && ch10Routes[2].event_id === "EV_CH10_RESULT_WITNESS"
  && new Set(ch10Routes.map((item) => item.asset_id)).size === 3
  && new Set(ch10Routes.map((item) => item.runtime_path)).size === 3;

const checks = [
  { id: "AUD-001", pass: countPass, detail: "independent counts BGM 24, SFX 18, Voice anchors 40, P2 supplemental scene Voice 12" },
  { id: "AUD-002", pass: bindingsValid, detail: "all event-bearing rows resolve to authored events" },
  { id: "AUD-003", pass: generatedFactsValid, detail: "generated=true requires present bytes and exact SHA256 facts" },
  { id: "AUD-004", pass: approvalBoundaryValid, detail: "technical generation cannot fabricate listening, casting, release, or GO" },
  { id: "AUD-005", pass: uniqueAssets, detail: "all 94 runtime audio rows have unique asset IDs" },
  { id: "AUD-006", pass: ch10RoutePass, detail: "CH10 official fallback, broker exact, and witness exact BGM assets are distinct" }
];
const pass = checks.every((check) => check.pass);
if (selfTest) {
  if (pass) process.exit(1);
  console.log(`[part2-4-audio-pack] negative ${selfTest.slice(12)} detected`);
  process.exit(0);
}
const report = {
  schema: "donggrol.part2_4.audio_production_pack_audit.v3",
  generated_at: new Date().toISOString(),
  pass,
  counts: Object.fromEntries(Object.entries(channels).map(([channel, rows]) => [channel, rows.length])),
  human_listening_approved: false,
  release_go_allowed: false,
  checks
};
fs.writeFileSync(path.join(root, "docs/ops/PART2_4_AUDIO_PRODUCTION_PACK_AUDIT.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
console.log(`[part2-4-audio-pack] audit=${pass} checks=${checks.filter((check) => check.pass).length}/${checks.length} BGM/SFX/Voice=${channels.bgm.length}/${channels.sfx.length}/${channels.voice.length}`);
if (!pass) process.exit(1);
