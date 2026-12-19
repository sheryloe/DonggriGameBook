import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const sourcePath = path.join(root, "docs", "ops", "PART2_4_AUDIO_PRODUCTION_PACK.json");
const outJson = path.join(root, "docs", "ops", "PART2_4_GEMINI_BGM_BATCH_KIT.json");
const outMd = path.join(root, "docs", "ops", "PART2_4_GEMINI_BGM_BATCH_KIT.md");

const raw = fs.readFileSync(sourcePath, "utf8").replace(/^\uFEFF/u, "");
const source = JSON.parse(raw);
const tracks = source.bgm_tracks ?? [];
if (tracks.length !== 24) throw new Error(`Expected 24 BGM tracks, received ${tracks.length}`);
if (new Set(tracks.map((track) => track.asset_id)).size !== tracks.length) throw new Error("BGM asset IDs must be unique");
if (new Set(tracks.map((track) => track.runtime_path)).size !== tracks.length) throw new Error("BGM runtime paths must be unique");
const orderedTracks = [...tracks].sort((left, right) => Number(left.sequence) - Number(right.sequence));
const existingKit = fs.existsSync(outJson) ? JSON.parse(fs.readFileSync(outJson, "utf8").replace(/^\uFEFF/u, "")) : { tracks: [] };
const existingByAsset = new Map((existingKit.tracks ?? []).map((track) => [track.asset_id, track]));

const continuity = {
  P2: "Keep a shared submerged diesel drone and corroded steel pulse, but give each track a distinct rhythm and room tone.",
  P3: "Keep a shared frozen radio carrier and glass-like high register, while changing evidence, archive, and power-sacrifice density.",
  P4: "Keep a shared salt-wind and gate-core resonance. The three finale routes must be recognizable within five seconds without becoming heroic."
};

const kitTracks = orderedTracks.map((track, index) => {
  const existing = existingByAsset.get(track.asset_id);
  const exactFilename = path.posix.basename(track.runtime_path);
  const targetSeconds = track.target_seconds ?? existing?.target_seconds ?? "120-180";
  const fallbackPrompt = [
    track.prompt.trim(),
    `Create exactly one ${targetSeconds}-second track.`,
    "The first and last bars must form a clean musical loop without a fade-out or hard impact at the seam.",
    "Reserve the center and upper-mid speech range for Korean TTS; keep transient SFX readable on mobile speakers.",
    "Deliver stereo MP3 at 44.1 kHz or 48 kHz. Do not add spoken words, vocal textures, lyrics, title callouts, or silence longer than two seconds.",
    `Use this exact output filename: ${exactFilename}`
  ].join(" ");
  const prompt = existing?.gemini_prompt?.includes(exactFilename) ? existing.gemini_prompt : fallbackPrompt;

  return {
    sequence: index + 1,
    asset_id: track.asset_id,
    part_id: track.part_id,
    chapter_id: track.chapter_id,
    event_id: track.event_id,
    exact_filename: exactFilename,
    runtime_path: track.runtime_path,
    target_seconds: targetSeconds,
    seamless_loop_required: Boolean(track.loop),
    continuity_note: existing?.continuity_note ?? continuity[track.part_id],
    gemini_prompt: prompt,
    technical_acceptance: existing?.technical_acceptance ?? {
      container: "MP3",
      channels: "stereo",
      sample_rate_hz: [44100, 48000],
      duration_seconds: { min: 110, max: 210 },
      no_clipping_review_required: true,
      loop_seam_human_review_required: true
    },
    production_state: track.technical_file?.state ?? "missing",
    sha256: track.technical_file?.sha256 ?? null,
    human_listening_proven: false
  };
});

const report = {
  ...existingKit,
  schema: "donggrol.part2_4.gemini_bgm_batch_kit.v1",
  generated_at: new Date().toISOString(),
  source: "docs/ops/PART2_4_AUDIO_PRODUCTION_PACK.json",
  source_sha256: crypto.createHash("sha256").update(raw).digest("hex"),
  track_count: kitTracks.length,
  part_counts: Object.fromEntries(["P2", "P3", "P4"].map((partId) => [partId, kitTracks.filter((track) => track.part_id === partId).length])),
  expected_source_directory_layout: "Place all 24 exact filenames in one source directory before running the import doctor.",
  import_command_template:
    "npm run ops:import-bgm-candidates:part2-4 -- --source-dir C:\\path\\to\\donggrol-bgm",
  apply_command_template:
    "npm run ops:import-bgm-candidates:part2-4 -- --source-dir C:\\path\\to\\donggrol-bgm --apply",
  tracks: kitTracks,
  human_listening_proven: false,
  release_go_allowed: false
};

fs.writeFileSync(outJson, `${JSON.stringify(report, null, 2)}\n`, "utf8");

const lines = [
  "# P2-P4 Gemini BGM Batch Kit",
  "",
  `- tracks: ${report.track_count}`,
  `- source sha256: \`${report.source_sha256}\``,
  `- human listening proven: ${report.human_listening_proven}`,
  `- release GO: ${report.release_go_allowed}`,
  "",
  "생성한 파일은 아래의 정확한 파일명으로 한 폴더에 모은다. 자동 기술 검사는 청취 승인이나 루프 품질 승인을 대신하지 않는다.",
  "",
  "| # | Part | Chapter | Asset | Exact filename | Target |",
  "| ---: | --- | --- | --- | --- | --- |",
  ...kitTracks.map(
    (track) =>
      `| ${track.sequence} | ${track.part_id} | ${track.chapter_id} | ${track.asset_id} | \`${track.exact_filename}\` | ${track.target_seconds}s |`
  ),
  ""
];

for (const partId of ["P2", "P3", "P4"]) {
  lines.push(`## ${partId}`);
  lines.push("");
  for (const track of kitTracks.filter((item) => item.part_id === partId)) {
    lines.push(`### ${String(track.sequence).padStart(2, "0")} ${track.asset_id}`);
    lines.push("");
    lines.push(`- output: \`${track.exact_filename}\``);
    lines.push(`- runtime: \`${track.runtime_path}\``);
    lines.push(`- continuity: ${track.continuity_note}`);
    lines.push("");
    lines.push("```text");
    lines.push(track.gemini_prompt);
    lines.push("```");
    lines.push("");
  }
}

lines.push("## Import");
lines.push("");
lines.push("```powershell");
lines.push(report.import_command_template);
lines.push(report.apply_command_template);
lines.push("```");
lines.push("");
lines.push("`--apply`는 24개 후보가 모두 기술 조건을 통과할 때만 동작한다. 기존 대상과 해시가 다르면 overwrite 없이 failed-closed로 중단한다.");

fs.writeFileSync(outMd, `${lines.join("\n")}\n`, "utf8");
console.log(`[gemini-bgm-kit] tracks=${report.track_count} P2=${report.part_counts.P2} P3=${report.part_counts.P3} P4=${report.part_counts.P4} human=false`);
