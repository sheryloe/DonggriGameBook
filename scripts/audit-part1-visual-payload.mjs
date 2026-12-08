import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile, readdir, stat } from "node:fs/promises";
import { spawn } from "node:child_process";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(process.cwd());
const IMAGE_ROOT = path.join(ROOT, "public", "generated", "images");
const MANIFEST_ROOT = path.resolve(ROOT, "..", "..", "storage", "codex-control", "reports", "DonggrolGameBook");

async function resolveLatestManifestPath() {
  const dates = (await readdir(MANIFEST_ROOT, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && /^\d{4}-\d{2}-\d{2}$/u.test(entry.name))
    .map((entry) => entry.name)
    .sort((left, right) => right.localeCompare(left));
  for (const date of dates) {
    const candidate = path.join(MANIFEST_ROOT, date, "p1-cloudflare-staging-handoff", "upload-manifest.json");
    if (existsSync(candidate)) return candidate;
  }
  throw new Error("p1_cloudflare_upload_manifest_missing");
}

const JPEG_FILES = [
  "boss_p1_ch01_editing_room_infected.jpg",
  "p1_ch01_abandoned_broadcast_lobby.jpg",
  "p1_ch01_flooded_archive_room.jpg",
  "p1_ch01_rooftop_transmitter.jpg",
  "p1_ch01_yellow_radio_record_warning.jpg",
  "p1_survival_failure_human.jpg",
  "p1_survival_failure_infected.jpg",
];

const WEBP_FILES = [
  "bg_ch01_yeouido_ash_primary.webp",
  "bg_ch01_yeouido_ash_secondary.webp",
  "bg_ch02_flooded_market_primary.webp",
  "bg_ch02_flooded_market_secondary.webp",
  "bg_ch03_jamsil_vertical_primary.webp",
  "bg_ch03_jamsil_vertical_secondary.webp",
  "bg_ch04_munjeong_logistics_primary.webp",
  "bg_ch04_munjeong_logistics_secondary.webp",
  "bg_ch05_pangyo_server_primary.webp",
  "bg_ch05_pangyo_server_secondary.webp",
  "portrait_npc_ahn_bogyeong_ch03_anchor.webp",
  "portrait_npc_han_somyeong_ch04_anchor.webp",
  "portrait_npc_jung_noah_ch01_support.webp",
  "portrait_npc_jung_noah_ch02_anchor.webp",
  "portrait_npc_kim_ara_ch05_anchor.webp",
  "portrait_npc_ryu_seon_ch03_support.webp",
  "portrait_npc_seo_jinseo_ch02_support.webp",
  "portrait_npc_yoon_haein_ch01_anchor.webp",
  "portrait_npc_yoon_haein_ch04_support.webp",
  "portrait_npc_yoon_haein_ch05_support.webp",
  "poster_ch01_yeouido_ash.webp",
  "poster_ch02_flooded_market.webp",
  "poster_ch03_jamsil_vertical.webp",
  "poster_ch04_munjeong_logistics.webp",
  "poster_ch05_pangyo_server.webp",
  "teaser_ch01_entry.webp",
  "teaser_ch01_preclimax.webp",
  "teaser_ch01_pressure.webp",
  "teaser_ch02_entry.webp",
  "teaser_ch02_preclimax.webp",
  "teaser_ch02_pressure.webp",
  "teaser_ch03_entry.webp",
  "teaser_ch03_preclimax.webp",
  "teaser_ch03_pressure.webp",
  "teaser_ch04_entry.webp",
  "teaser_ch04_preclimax.webp",
  "teaser_ch04_pressure.webp",
  "teaser_ch05_entry.webp",
  "teaser_ch05_preclimax.webp",
  "teaser_ch05_pressure.webp",
  "threat_editing_aberration.webp",
  "threat_gate_mauler.webp",
  "threat_mirror_core_lines.webp",
  "threat_picker_prime.webp",
  "threat_sluice_sac_cheongeum.webp",
  "threat_vista_amalgam_glassgarden.webp",
];

const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

function run(executable, args) {
  return new Promise((resolve) => {
    const child = spawn(executable, args, { cwd: ROOT, windowsHide: true });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("error", (error) => resolve({ code: -1, stdout, stderr: `${stderr}${error.message}` }));
    child.on("close", (code) => resolve({ code: code ?? -1, stdout, stderr }));
  });
}

function audioDuration(text) {
  const match = text.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/u);
  return match ? Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3]) : null;
}

async function inspectAudio(ffmpeg, sourcePath, role) {
  const result = await run(ffmpeg, ["-hide_banner", "-nostdin", "-i", sourcePath, "-f", "null", "NUL"]);
  const stream = result.stderr.split(/\r?\n/u).find((line) => line.includes("Audio: mp3")) ?? "";
  const sampleRate = Number(stream.match(/(\d+) Hz/u)?.[1] ?? 0);
  const bitrate = Number(stream.match(/(\d+) kb\/s/u)?.[1] ?? 0);
  const channels = /stereo/u.test(stream) ? 2 : /mono/u.test(stream) ? 1 : 0;
  return {
    path: path.relative(ROOT, sourcePath).replaceAll("\\", "/"),
    role,
    duration_seconds: audioDuration(result.stderr),
    sample_rate_hz: sampleRate,
    channels,
    bitrate_kbps: bitrate,
    decode_ok: result.code === 0 && Boolean(audioDuration(result.stderr)),
  };
}

function audioRole(sourcePath) {
  if (sourcePath === "public/audio/story1.mp3" || sourcePath.includes("/audio/bgm/")) return "bgm";
  if (sourcePath.includes("/audio/sfx/")) return "sfx";
  if (sourcePath.includes("/audio/tts/")) return "tts";
  return "unknown";
}

function audioPass(row) {
  if (!row.decode_ok) return false;
  if (row.role === "tts") return row.channels === 1 && row.sample_rate_hz === 24000 && row.bitrate_kbps === 128;
  if (row.role === "bgm") return row.channels === 2 && row.sample_rate_hz === 44100 && row.bitrate_kbps >= 90 && row.bitrate_kbps <= 100;
  if (row.role === "sfx") return row.channels === 1 && row.sample_rate_hz === 44100 && row.bitrate_kbps >= 60 && row.bitrate_kbps <= 68;
  return false;
}

export async function runVisualPayloadAudit() {
  const failures = [];
  const manifestPath = await resolveLatestManifestPath();
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  let manifestBytes = 0;
  const formatCounts = {};
  const audioRows = [];

  for (const row of manifest.rows) {
    if (!row.source_path.startsWith("public/") || !row.object_key.startsWith(`${manifest.object_prefix}/`)) {
      failures.push(`manifest_boundary:${row.source_path}`);
      continue;
    }
    const source = path.resolve(ROOT, ...row.source_path.split("/"));
    const publicRoot = path.resolve(ROOT, "public");
    if (!source.startsWith(`${publicRoot}${path.sep}`) || !existsSync(source)) {
      failures.push(`manifest_missing:${row.source_path}`);
      continue;
    }
    const bytes = await readFile(source);
    manifestBytes += bytes.byteLength;
    if (bytes.byteLength !== row.bytes || sha256(bytes) !== row.sha256) failures.push(`manifest_integrity:${row.source_path}`);
    const extension = path.extname(row.source_path).slice(1).toLowerCase();
    formatCounts[extension] = (formatCounts[extension] ?? 0) + 1;
    if (extension === "mp3") audioRows.push({ source, source_path: row.source_path, role: audioRole(row.source_path) });
  }

  const closureRows = manifest.rows.map((row) => {
    const publicPath = row.source_path.slice("public".length);
    return { path: publicPath, url: publicPath, bytes: row.bytes, sha256: row.sha256 };
  });
  const closureSha256 = sha256(Buffer.from(JSON.stringify(closureRows)));
  if (manifest.files !== manifest.rows.length) failures.push("manifest_file_count");
  if (manifest.bytes !== manifestBytes) failures.push("manifest_byte_sum");
  if (manifest.closure_sha256 !== closureSha256) failures.push("manifest_closure_sha256");

  const allImages = (await readdir(IMAGE_ROOT)).sort();
  const groups = {
    backgrounds: allImages.filter((name) => /^bg_ch0[1-5]_.*\.webp$/u.test(name) && !/_v01\.webp$/u.test(name)),
    posters_teasers: allImages.filter((name) => /^(?:poster|teaser)_ch0[1-5]_.*\.webp$/u.test(name) && !/_v01\.webp$/u.test(name)),
    portraits: allImages.filter((name) => /^portrait_npc_.*_ch0[1-5]_(?:anchor|support)(?:_v01)?\.webp$/u.test(name)),
    busts: allImages.filter((name) => /^bust_.*\.png$/u.test(name)),
    threats_scenes: allImages.filter((name) => (
      /^(?:threat_(?:editing|mirror|picker|sluice|vista)|boss_p1|p1_ch0[1-5]_|p1_survival_).*(?:\.webp|\.jpe?g|\.png)$/u.test(name)
      && !/_v01\.(?:webp|jpe?g|png)$/u.test(name)
    )),
  };
  const groupCounts = Object.fromEntries(Object.entries(groups).map(([key, value]) => [key, value.length]));
  const visualTotal = Object.values(groupCounts).reduce((sum, count) => sum + count, 0);
  const expectedGroups = { backgrounds: 10, posters_teasers: 20, portraits: 20, busts: 10, threats_scenes: 25 };
  for (const [name, count] of Object.entries(expectedGroups)) if (groupCounts[name] !== count) failures.push(`visual_group:${name}:${groupCounts[name]}`);

  const jpegRows = [];
  for (const name of JPEG_FILES) {
    const source = path.join(IMAGE_ROOT, name);
    if (!existsSync(source)) { failures.push(`jpeg_missing:${name}`); continue; }
    const metadata = await sharp(source).metadata();
    const row = { name, format: metadata.format, width: metadata.width, height: metadata.height };
    jpegRows.push(row);
    if (metadata.format !== "jpeg" || metadata.width > 1280) failures.push(`jpeg_profile:${name}`);
  }

  const webpRows = [];
  for (const name of WEBP_FILES) {
    const source = path.join(IMAGE_ROOT, name);
    if (!existsSync(source)) { failures.push(`webp_missing:${name}`); continue; }
    const metadata = await sharp(source).metadata();
    const longEdge = Math.max(metadata.width ?? 0, metadata.height ?? 0);
    const row = { name, format: metadata.format, width: metadata.width, height: metadata.height, long_edge: longEdge };
    webpRows.push(row);
    if (metadata.format !== "webp" || longEdge > 1280) failures.push(`webp_profile:${name}`);
  }

  const bustRows = [];
  for (const name of groups.busts) {
    const source = path.join(IMAGE_ROOT, name);
    const metadata = await sharp(source).metadata();
    const row = { name, width: metadata.width, height: metadata.height, has_alpha: metadata.hasAlpha === true };
    bustRows.push(row);
    if (metadata.width !== 720 || metadata.height !== 1080 || metadata.hasAlpha !== true) failures.push(`bust_profile:${name}`);
  }
  const eventScreen = await readFile(path.join(ROOT, "apps", "part1", "src", "screens", "EventScreen.tsx"), "utf8");
  const bustMappings = [...eventScreen.matchAll(/npc_[a-z_]+:\s*"\/generated\/images\/(bust_[^"]+\.png)"/gu)].map((match) => match[1]);
  if (bustMappings.length !== 10 || bustMappings.some((name) => !existsSync(path.join(IMAGE_ROOT, name)))) failures.push("bust_runtime_mapping");

  const ffmpeg = (await import("ffmpeg-static")).default;
  const inspectedAudio = [];
  for (const row of audioRows) inspectedAudio.push(await inspectAudio(ffmpeg, row.source, row.role));
  for (const row of inspectedAudio) if (!audioPass(row)) failures.push(`audio_profile:${row.path}`);
  const audioCounts = Object.fromEntries(["tts", "bgm", "sfx"].map((role) => [role, inspectedAudio.filter((row) => row.role === role).length]));
  if (audioCounts.tts !== 1 || audioCounts.bgm !== 9 || audioCounts.sfx !== 6) failures.push("audio_role_count");

  const expectedFormats = { mp3: 16, svg: 10, webp: 75, jpg: 13, png: 11 };
  for (const [extension, count] of Object.entries(expectedFormats)) if (formatCounts[extension] !== count) failures.push(`manifest_format:${extension}:${formatCounts[extension] ?? 0}`);

  return {
    schema: "donggrol.p1_visual_payload_audit.v1",
    generated_at: new Date().toISOString(),
    pass: failures.length === 0,
    failures,
    manifest: {
      path: manifestPath,
      files: manifest.files,
      bytes: manifest.bytes,
      closure_sha256: manifest.closure_sha256,
      recomputed_closure_sha256: closureSha256,
      format_counts: formatCounts,
    },
    visuals: {
      groups: groupCounts,
      total: visualTotal,
      jpeg_profile: { files: jpegRows.length, max_width: Math.max(...jpegRows.map((row) => row.width ?? 0)), required_max_width: 1280 },
      webp_profile: { files: webpRows.length, max_long_edge: Math.max(...webpRows.map((row) => row.long_edge)), required_max_long_edge: 1280 },
      portraits: groupCounts.portraits,
      busts: bustRows.length,
      bust_runtime_mappings: bustMappings.length,
    },
    audio: { counts: audioCounts, files: inspectedAudio },
    mutations: 0,
    release_go_allowed: false,
  };
}

if (import.meta.url === `file:///${process.argv[1].replaceAll("\\", "/")}`) {
  const report = await runVisualPayloadAudit();
  console.log(JSON.stringify(report, null, 2));
  if (!report.pass) process.exitCode = 1;
}
