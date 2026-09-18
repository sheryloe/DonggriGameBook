import crypto from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "docs", "ops");
const jsonOut = path.join(outDir, "PART1_BGM_SYSTEM_AUDIT.json");
const mdOut = path.join(outDir, "PART1_BGM_SYSTEM_AUDIT.md");

const tracks = [
  {
    slot: 1,
    source: "Beneath_The_Concrete.mp3",
    title: "Beneath The Concrete",
    file: "public/generated/audio/bgm/P1/system/P1_BGM_01_BENEATH_THE_CONCRETE.mp3",
    sha256: "afd77a463ea7adc28b2c80a34ff8d8efc761db4333751c929f5345fdae7dfeab",
  },
  {
    slot: 2,
    source: "Terminal_Room_.mp3",
    title: "Terminal Room",
    file: "public/generated/audio/bgm/P1/system/P1_BGM_02_TERMINAL_ROOM.mp3",
    sha256: "191048a4ecec35e89824a208f2d7e18fae5d9c2d52bb9f9503d9e5f28ee89853",
  },
  {
    slot: 3,
    source: "Under_Observation.mp3",
    title: "Under Observation",
    file: "public/generated/audio/bgm/P1/system/P1_BGM_03_UNDER_OBSERVATION.mp3",
    sha256: "2bf2d81b91b148ea752a9656554ae697f54679036b37f7a9531f5690ca724667",
  },
  {
    slot: 4,
    source: "Hydraulic_Stalking.mp3",
    title: "Hydraulic Stalking",
    file: "public/generated/audio/bgm/P1/system/P1_BGM_04_HYDRAULIC_STALKING.mp3",
    sha256: "cff13cfd5bb0238ab094707e6871d3c529813c8f6b868c772585fcda12d27e52",
  },
  {
    slot: 5,
    source: "Quiet_at_Thirty_Stories.mp3",
    title: "Quiet at Thirty Stories",
    file: "public/generated/audio/bgm/P1/system/P1_BGM_05_QUIET_AT_THIRTY_STORIES.mp3",
    sha256: "92a6e70664a004102a8a4d87bb6f12ca8570ce0f2b3ef7f3ae1357f9d33235fe",
  },
  {
    slot: 6,
    source: "Beneath_the_Surface.mp3",
    title: "Beneath the Surface",
    file: "public/generated/audio/bgm/P1/system/P1_BGM_06_BENEATH_THE_SURFACE.mp3",
    sha256: "e7a5117c27b067a4066947e7506298d5a3574bc89e786c0d3c0c98598e34263c",
  },
  {
    slot: 7,
    source: "One_Quiet_Room.mp3",
    title: "One Quiet Room",
    file: "public/generated/audio/bgm/P1/system/P1_BGM_07_ONE_QUIET_ROOM.mp3",
    sha256: "444c6a8db81b564e039b8b2ed1a1e175e1263aad76f5ade27508a9ef3a17162a",
  },
  {
    slot: 8,
    source: "The_Midnight_Broadcast.mp3",
    title: "The Midnight Broadcast",
    file: "public/generated/audio/bgm/P1/system/P1_BGM_08_THE_MIDNIGHT_BROADCAST.mp3",
    sha256: "082bbb89dd2902fd8bdb8a59ddece77a8a833be480a9a4a7dfda97975df70620",
  },
];

async function readJson(relativePath) {
  return JSON.parse(await readFile(path.join(root, relativePath), "utf8"));
}

const immutableIndex = await readJson("packages/app-runtime/src/assets/part1ImmutableMediaIndex.json");
for (const track of tracks) {
  const runtimePath = `/${track.file.replace(/^public\//u, "")}`;
  const authority = immutableIndex.rows.find((row) => row.runtime_path === runtimePath);
  if (!authority) throw new Error(`bgm_not_in_current_immutable_index:${runtimePath}`);
  track.sha256 = authority.sha256;
}

async function sha256(relativePath) {
  const bytes = await readFile(path.join(root, relativePath));
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

async function inspectTrack(track) {
  try {
    const absolute = path.join(root, track.file);
    const [info, hash, bytes] = await Promise.all([
      stat(absolute),
      sha256(track.file),
      readFile(absolute),
    ]);
    const header = bytes.subarray(0, 3).toString("ascii");
    const mp3Like = header === "ID3" || bytes[0] === 0xff;
    return {
      ...track,
      exists: true,
      bytes: info.size,
      actual_sha256: hash,
      sha256_pass: hash === track.sha256,
      mp3_like: mp3Like,
      status: info.size > 0 && hash === track.sha256 && mp3Like ? "pass" : "fail",
    };
  } catch (error) {
    return {
      ...track,
      exists: false,
      bytes: 0,
      actual_sha256: null,
      sha256_pass: false,
      mp3_like: false,
      status: "fail",
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

function mappedMusicKeys(source) {
  const block = source.match(/const MUSIC_KEY_TRACK:[\s\S]*?\};/u)?.[0] ?? "";
  return new Set([...block.matchAll(/^\s*([a-z0-9_]+):/gmu)].map((match) => match[1]));
}

function bgmTrackSources(source) {
  return new Set([...source.matchAll(/src:\s*"([^"]+)"/gu)].map((match) => match[1]));
}

function trackReferenceCounts(source) {
  const counts = new Map(tracks.map((track) => [`bgm${String(track.slot).padStart(2, "0")}`, 0]));
  for (const match of source.matchAll(/"?(bgm\d{2})"?/gu)) {
    if (counts.has(match[1])) counts.set(match[1], (counts.get(match[1]) ?? 0) + 1);
  }
  return Object.fromEntries([...counts.entries()]);
}

const bgmSource = await readFile(path.join(root, "apps/part1/src/utils/bgm.ts"), "utf8");
const audioSource = await readFile(path.join(root, "apps/part1/src/utils/audio.ts"), "utf8");
const appSource = await readFile(path.join(root, "apps/part1/src/App.tsx"), "utf8");
const cssSource = await readFile(path.join(root, "apps/part1/src/index.css"), "utf8");
const mappedKeys = mappedMusicKeys(bgmSource);
const configuredSources = bgmTrackSources(bgmSource);

const musicKeyChecks = [];
for (const chapterId of ["ch01", "ch02", "ch03", "ch04", "ch05"]) {
  const chapter = await readJson(`private/content/data/chapters/${chapterId}.json`);
  const keys = [...new Set((chapter.events ?? []).map((event) => event.presentation?.music_key).filter(Boolean))].sort();
  for (const key of keys) {
    musicKeyChecks.push({
      chapter_id: chapter.chapter_id,
      music_key: key,
      mapped: mappedKeys.has(String(key)),
    });
  }
}

const screenFiles = [
  "apps/part1/src/screens/PrologueScreen.tsx",
  "apps/part1/src/screens/BriefingScreen.tsx",
  "apps/part1/src/screens/ChapterMapScreen.tsx",
  "apps/part1/src/screens/EventScreen.tsx",
  "apps/part1/src/screens/BattleScreen.tsx",
  "apps/part1/src/screens/SafehouseScreen.tsx",
  "apps/part1/src/screens/DeadlineConsequenceScreen.tsx",
  "apps/part1/src/screens/ResultScreen.tsx",
  "apps/part1/src/screens/FailureScreen.tsx",
];

const screenChecks = await Promise.all(screenFiles.map(async (file) => {
  const text = await readFile(path.join(root, file), "utf8");
  return {
    file,
    calls_startPart1Bgm: text.includes("startPart1Bgm"),
    imports_bgm: text.includes("../utils/bgm"),
  };
}));

const assetChecks = await Promise.all(tracks.map(inspectTrack));
const expectedSources = new Set(tracks.map((track) => `/${track.file.replace(/^public\//u, "")}`));
const missingConfiguredSources = [...expectedSources].filter((src) => !configuredSources.has(src));
const unmappedMusicKeys = musicKeyChecks.filter((check) => !check.mapped);
const failedAssets = assetChecks.filter((check) => check.status !== "pass");
const failedScreens = screenChecks.filter((check) => !check.calls_startPart1Bgm || !check.imports_bgm);
const slotOrderPass = tracks.every((track, index) => track.slot === index + 1);
const track_usage_counts = trackReferenceCounts(bgmSource);
const trackUsageTotal = Object.values(track_usage_counts).reduce((sum, count) => sum + count, 0);
const track_distribution = {
  used_tracks: Object.values(track_usage_counts).filter((count) => count > 0).length,
  total_references: trackUsageTotal,
  max_track_references: Math.max(...Object.values(track_usage_counts)),
  max_track_share: trackUsageTotal > 0 ? Math.max(...Object.values(track_usage_counts)) / trackUsageTotal : 0,
  counts: track_usage_counts,
};
const track_distribution_pass = track_distribution.used_tracks === 8 && track_distribution.max_track_share <= 0.42;
const audio_mixer_checks = {
  storage_key: audioSource.includes("part1-audio-mix-v1"),
  exports_get_set: audioSource.includes("export function getAudioMix") && audioSource.includes("export function setAudioMix"),
  channel_multiplier: audioSource.includes('channelVolume("bgm"') && audioSource.includes('channelVolume("sfx"') && audioSource.includes('channelVolume("voice"'),
  app_toggle: appSource.includes('data-part1-audio-mixer-toggle="true"'),
  app_sliders: (appSource.match(/type="range"/gu) ?? []).length >= 1 && appSource.includes("AudioChannel"),
  css_panel: cssSource.includes(".audio-mixer-panel") && cssSource.includes(".audio-mixer-row"),
};
const audio_mixer_pass = Object.values(audio_mixer_checks).every(Boolean);

const report = {
  schema: "donggrol.part1.bgm_system_audit.v1",
  generated_at: new Date().toISOString(),
  pass:
    slotOrderPass &&
    failedAssets.length === 0 &&
    unmappedMusicKeys.length === 0 &&
    failedScreens.length === 0 &&
    missingConfiguredSources.length === 0 &&
    track_distribution_pass &&
    audio_mixer_pass,
  scope: "Part 1 chronological 8-track BGM system",
  slot_order_pass: slotOrderPass,
  asset_count: assetChecks.length,
  failed_assets: failedAssets.length,
  music_key_count: musicKeyChecks.length,
  unmapped_music_keys: unmappedMusicKeys,
  screen_count: screenChecks.length,
  failed_screens: failedScreens,
  missing_configured_sources: missingConfiguredSources,
  track_distribution_pass,
  track_distribution,
  audio_mixer_pass,
  audio_mixer_checks,
  tracks: assetChecks,
  music_key_checks: musicKeyChecks,
  screen_checks: screenChecks,
};

function markdown() {
  return [
    "# Part 1 BGM System Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- scope: ${report.scope}`,
    `- slot_order_pass: ${report.slot_order_pass}`,
    `- assets: ${report.asset_count - report.failed_assets}/${report.asset_count}`,
    `- mapped_music_keys: ${report.music_key_count - report.unmapped_music_keys.length}/${report.music_key_count}`,
    `- screen_hooks: ${report.screen_count - report.failed_screens.length}/${report.screen_count}`,
    `- track_distribution_pass: ${report.track_distribution_pass}`,
    `- audio_mixer_pass: ${report.audio_mixer_pass}`,
    "",
    "## Chronological Tracks",
    "",
    "| slot | title | file | bytes | sha256 | status |",
    "|---:|---|---|---:|---|---|",
    ...report.tracks.map((track) => `| ${track.slot} | ${track.title} | ${track.file} | ${track.bytes} | ${track.actual_sha256 ?? "-"} | ${track.status} |`),
    "",
    "## Screen Hooks",
    "",
    "| file | imports bgm | calls startPart1Bgm |",
    "|---|---|---|",
    ...report.screen_checks.map((check) => `| ${check.file} | ${check.imports_bgm} | ${check.calls_startPart1Bgm} |`),
    "",
    report.unmapped_music_keys.length
      ? `## Unmapped Music Keys\n\n${report.unmapped_music_keys.map((check) => `- ${check.chapter_id}: ${check.music_key}`).join("\n")}\n`
      : "## Unmapped Music Keys\n\n- none\n",
    "## Track Distribution",
    "",
    "| track | references |",
    "|---|---:|",
    ...Object.entries(report.track_distribution.counts).map(([track, count]) => `| ${track} | ${count} |`),
    "",
    "## Audio Mixer",
    "",
    "| check | pass |",
    "|---|---|",
    ...Object.entries(report.audio_mixer_checks).map(([key, value]) => `| ${key} | ${value} |`),
    "",
  ].join("\n");
}

await mkdir(outDir, { recursive: true });
await writeFile(jsonOut, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOut, markdown(), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      asset_count: report.asset_count,
      failed_assets: report.failed_assets,
      music_key_count: report.music_key_count,
      unmapped_music_keys: report.unmapped_music_keys.length,
      screen_count: report.screen_count,
      failed_screens: report.failed_screens.length,
      track_distribution_pass: report.track_distribution_pass,
      audio_mixer_pass: report.audio_mixer_pass,
      json: path.relative(root, jsonOut),
      markdown: path.relative(root, mdOut),
    },
    null,
    2,
  ),
);

if (!report.pass) {
  process.exitCode = 1;
}
