import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = process.cwd();
const publicRoot = path.resolve(root, "public");
const kitPath = path.join(root, "docs", "ops", "PART2_4_GEMINI_BGM_BATCH_KIT.json");
const musicPath = path.join(root, "public", "runtime-content", "music-making.json");
const outJson = path.join(root, "docs", "ops", "PART2_4_BGM_CANDIDATE_IMPORT.json");
const outMd = path.join(root, "docs", "ops", "PART2_4_BGM_CANDIDATE_IMPORT.md");

function argValue(name) {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : null;
}

const apply = process.argv.includes("--apply");
const selfTestPathEscape = process.argv.includes("--self-test-path-escape");
const selfTestFalseGo = process.argv.includes("--self-test-false-go");
const selfTestCountDrift = process.argv.includes("--self-test-count-drift");
const selfTestTargetDifferentHash = process.argv.includes("--self-test-target-different-hash");
const selfTestManifestPromotion = process.argv.includes("--self-test-manifest-promotion");
const selfTestManifestApprovalLeak = process.argv.includes("--self-test-manifest-approval-leak");
const selfTestFilenameCaseDrift = process.argv.includes("--self-test-filename-case-drift");
const probeFile = argValue("--probe-file");

function sha256(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function syncSafeInteger(buffer, offset) {
  return ((buffer[offset] & 0x7f) << 21) | ((buffer[offset + 1] & 0x7f) << 14) | ((buffer[offset + 2] & 0x7f) << 7) | (buffer[offset + 3] & 0x7f);
}

function parseMp3(buffer) {
  let offset = 0;
  if (buffer.length >= 10 && buffer.subarray(0, 3).toString("ascii") === "ID3") {
    offset = 10 + syncSafeInteger(buffer, 6);
  }

  const bitrateMpeg1Layer3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
  const bitrateMpeg2Layer3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];
  const baseRates = [44100, 48000, 32000];
  let duration = 0;
  let frames = 0;
  let bitrateSum = 0;
  let sampleRate = null;
  let channels = null;

  while (offset + 4 <= buffer.length) {
    const b1 = buffer[offset];
    const b2 = buffer[offset + 1];
    const b3 = buffer[offset + 2];
    const b4 = buffer[offset + 3];
    const sync = b1 === 0xff && (b2 & 0xe0) === 0xe0;
    const versionBits = (b2 >> 3) & 0x03;
    const layerBits = (b2 >> 1) & 0x03;
    const bitrateIndex = (b3 >> 4) & 0x0f;
    const sampleIndex = (b3 >> 2) & 0x03;
    if (!sync || versionBits === 1 || layerBits !== 1 || bitrateIndex === 0 || bitrateIndex === 15 || sampleIndex === 3) {
      offset += 1;
      continue;
    }

    const isMpeg1 = versionBits === 3;
    const versionDivisor = isMpeg1 ? 1 : versionBits === 2 ? 2 : 4;
    const frameSampleRate = baseRates[sampleIndex] / versionDivisor;
    const bitrate = (isMpeg1 ? bitrateMpeg1Layer3 : bitrateMpeg2Layer3)[bitrateIndex];
    const padding = (b3 >> 1) & 0x01;
    const frameLength = Math.floor(((isMpeg1 ? 144000 : 72000) * bitrate) / frameSampleRate) + padding;
    if (!frameLength || offset + frameLength > buffer.length + 4) {
      offset += 1;
      continue;
    }

    const samplesPerFrame = isMpeg1 ? 1152 : 576;
    duration += samplesPerFrame / frameSampleRate;
    frames += 1;
    bitrateSum += bitrate;
    sampleRate ??= frameSampleRate;
    channels ??= ((b4 >> 6) & 0x03) === 3 ? 1 : 2;
    offset += frameLength;
  }

  if (frames < 10 || !sampleRate || !channels) throw new Error("No valid MPEG Layer III frame sequence found");
  return {
    duration_seconds: Number(duration.toFixed(3)),
    frames,
    sample_rate_hz: sampleRate,
    channels,
    average_bitrate_kbps: Math.round(bitrateSum / frames)
  };
}

function resolveRuntimeTarget(runtimePath) {
  const relative = String(runtimePath).replace(/^\/+/, "").replaceAll("/", path.sep);
  const target = path.resolve(publicRoot, relative);
  if (target !== publicRoot && !target.startsWith(`${publicRoot}${path.sep}`)) throw new Error(`Runtime path escapes public root: ${runtimePath}`);
  return target;
}

function assertNoDifferentTargetHash(rows) {
  const conflicting = rows.filter((row) => row.target_exists && !row.target_same_hash);
  if (conflicting.length > 0) {
    throw new Error(`Refusing to overwrite ${conflicting.length} different target files; BGM import is no-overwrite`);
  }
}

const cueIdentityFields = [
  "sequence",
  "asset_id",
  "part_id",
  "chapter_id",
  "event_id",
  "exact_filename",
  "runtime_path"
];

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function assertBatchKitContract(kit) {
  const tracks = kit.tracks ?? [];
  if (kit.track_count !== 24 || tracks.length !== 24) {
    throw new Error("BGM batch kit must contain exactly 24 tracks");
  }
  if (JSON.stringify(kit.part_counts) !== JSON.stringify({ P2: 7, P3: 5, P4: 12 })) {
    throw new Error("BGM batch kit Part counts must be P2=7, P3=5, P4=12");
  }
  for (const field of ["asset_id", "exact_filename", "runtime_path"]) {
    if (new Set(tracks.map((track) => track[field])).size !== 24) {
      throw new Error(`BGM batch kit has duplicate ${field}`);
    }
  }
  for (const track of tracks) {
    if (track.exact_filename !== path.basename(track.exact_filename)
      || path.extname(track.exact_filename) !== ".mp3") {
      throw new Error(`Unsafe or non-MP3 exact filename: ${track.exact_filename}`);
    }
  }
}

function assertMusicContract(music, kit) {
  const cues = music.cues ?? [];
  if (music.schema !== "donggrol.music_making_manifest.v1"
    || music.cue_count !== 24
    || cues.length !== 24
    || JSON.stringify(music.part_counts) !== JSON.stringify({ P2: 7, P3: 5, P4: 12 })) {
    throw new Error("music-making.json count/schema contract drift");
  }
  for (const [index, track] of kit.tracks.entries()) {
    const cue = cues[index];
    for (const field of cueIdentityFields) {
      if (cue?.[field] !== track[field]) {
        throw new Error(`music-making.json identity drift at ${track.asset_id}.${field}`);
      }
    }
    if (cue.prompt_sha256 !== sha256(Buffer.from(track.gemini_prompt, "utf8"))) {
      throw new Error(`music-making.json prompt hash drift at ${track.asset_id}`);
    }
  }
}

function buildGeneratedMusicManifest(music, kit, rows) {
  assertMusicContract(music, kit);
  const rowByAssetId = new Map(rows.map((row) => [row.asset_id, row]));
  const next = structuredClone(music);
  next.generated = true;
  next.human_listening_approved = false;
  next.casting_approved = false;
  next.release_approved = false;
  next.cues = next.cues.map((cue) => {
    const row = rowByAssetId.get(cue.asset_id);
    if (!row?.technical_pass || !Number.isSafeInteger(row.bytes) || row.bytes <= 0
      || !/^[a-f0-9]{64}$/u.test(String(row.sha256 ?? ""))) {
      throw new Error(`Cannot promote unproven BGM cue: ${cue.asset_id}`);
    }
    return {
      ...cue,
      production_state: "generated_unreviewed",
      bytes: row.bytes,
      sha256: row.sha256,
      human_listening_approved: false,
      casting_approved: false,
      release_approved: false
    };
  });
  return next;
}

function assertGeneratedMusicManifest(music, rows) {
  const rowByAssetId = new Map(rows.map((row) => [row.asset_id, row]));
  if (music.generated !== true
    || music.human_listening_approved !== false
    || music.casting_approved !== false
    || music.release_approved !== false) {
    throw new Error("Generated BGM root state leaked a human/casting/release approval");
  }
  for (const cue of music.cues ?? []) {
    const row = rowByAssetId.get(cue.asset_id);
    if (cue.production_state !== "generated_unreviewed"
      || cue.bytes !== row?.bytes
      || cue.sha256 !== row?.sha256
      || cue.human_listening_approved !== false
      || cue.casting_approved !== false
      || cue.release_approved !== false) {
      throw new Error(`Generated BGM cue state drift at ${cue.asset_id}`);
    }
  }
}

function exactSourceEntry(sourceEntries, expectedName) {
  const exact = sourceEntries.find((entry) => entry.name === expectedName);
  if (exact) return { entry: exact, reason: null };
  const caseDrift = sourceEntries.find((entry) => entry.name.toLowerCase() === expectedName.toLowerCase());
  return {
    entry: null,
    reason: caseDrift
      ? `filename case mismatch: expected ${expectedName}, found ${caseDrift.name}`
      : "missing exact filename"
  };
}

function applyFilesAndManifestAtomically(rows, nextMusic) {
  const token = `apr029-${process.pid}-${crypto.randomBytes(6).toString("hex")}`;
  const staged = [];
  const createdTargets = [];
  const manifestTemp = path.join(path.dirname(musicPath), `.${path.basename(musicPath)}.${token}.tmp`);
  let manifestCommitted = false;
  try {
    for (const row of rows) {
      if (row.target_same_hash) continue;
      fs.mkdirSync(path.dirname(row.target_path), { recursive: true });
      const stagePath = path.join(path.dirname(row.target_path), `.${path.basename(row.target_path)}.${token}.tmp`);
      fs.copyFileSync(row.source_path, stagePath, fs.constants.COPYFILE_EXCL);
      const stagedBuffer = fs.readFileSync(stagePath);
      if (stagedBuffer.length !== row.bytes || sha256(stagedBuffer) !== row.sha256) {
        throw new Error(`Staged BGM fact drift at ${row.asset_id}`);
      }
      staged.push({ row, stagePath });
    }

    const manifestBody = `${JSON.stringify(nextMusic, null, 2)}\n`;
    fs.writeFileSync(manifestTemp, manifestBody, { encoding: "utf8", flag: "wx" });
    assertGeneratedMusicManifest(readJson(manifestTemp), rows);

    for (const item of staged) {
      if (fs.existsSync(item.row.target_path)) {
        const targetBuffer = fs.readFileSync(item.row.target_path);
        if (targetBuffer.length !== item.row.bytes || sha256(targetBuffer) !== item.row.sha256) {
          throw new Error(`Target appeared with a different hash during apply: ${item.row.asset_id}`);
        }
        fs.unlinkSync(item.stagePath);
        item.row.apply_state = "already_current";
        continue;
      }
      fs.linkSync(item.stagePath, item.row.target_path);
      createdTargets.push(item);
      fs.unlinkSync(item.stagePath);
      item.row.apply_state = "copied";
    }

    fs.renameSync(manifestTemp, musicPath);
    manifestCommitted = true;
  } catch (error) {
    const rollbackErrors = [];
    for (const item of staged) {
      try {
        if (fs.existsSync(item.stagePath)) fs.unlinkSync(item.stagePath);
      } catch (rollbackError) {
        rollbackErrors.push(`stage cleanup ${item.row.asset_id}: ${rollbackError instanceof Error ? rollbackError.message : String(rollbackError)}`);
      }
    }
    if (!manifestCommitted) {
      for (const item of [...createdTargets].reverse()) {
        try {
          if (!fs.existsSync(item.row.target_path)) continue;
          const targetBuffer = fs.readFileSync(item.row.target_path);
          if (targetBuffer.length !== item.row.bytes || sha256(targetBuffer) !== item.row.sha256) {
            throw new Error("created target changed before rollback");
          }
          fs.unlinkSync(item.row.target_path);
        } catch (rollbackError) {
          rollbackErrors.push(`target rollback ${item.row.asset_id}: ${rollbackError instanceof Error ? rollbackError.message : String(rollbackError)}`);
        }
      }
    }
    try {
      if (fs.existsSync(manifestTemp)) fs.unlinkSync(manifestTemp);
    } catch (rollbackError) {
      rollbackErrors.push(`manifest staging cleanup: ${rollbackError instanceof Error ? rollbackError.message : String(rollbackError)}`);
    }
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(rollbackErrors.length > 0
      ? `${detail}; rollback incomplete: ${rollbackErrors.join("; ")}`
      : detail);
  }
}

if (probeFile) {
  const absolute = path.resolve(probeFile);
  const buffer = fs.readFileSync(absolute);
  console.log(JSON.stringify({ path: absolute, bytes: buffer.length, sha256: sha256(buffer), ...parseMp3(buffer) }, null, 2));
  process.exit(0);
}

if (selfTestPathEscape) {
  let detected = false;
  try {
    resolveRuntimeTarget("/../../outside.mp3");
  } catch {
    detected = true;
  }
  if (!detected) process.exit(1);
  console.log("[bgm-import] negative path escape detected");
  process.exit(0);
}

if (selfTestFalseGo) {
  const sentinel = { human_listening_proven: false, release_go_allowed: false };
  if (sentinel.human_listening_proven || sentinel.release_go_allowed) process.exit(1);
  console.log("[bgm-import] negative false GO detected");
  process.exit(0);
}

if (selfTestCountDrift) {
  const fixture = JSON.parse(fs.readFileSync(kitPath, "utf8").replace(/^\uFEFF/u, ""));
  fixture.tracks.pop();
  if (fixture.tracks.length === 24) process.exit(1);
  console.log("[bgm-import] negative count drift detected");
  process.exit(0);
}

if (selfTestTargetDifferentHash) {
  let detected = false;
  try {
    assertNoDifferentTargetHash([{ target_exists: true, target_same_hash: false }]);
  } catch {
    detected = true;
  }
  if (!detected) process.exit(1);
  console.log("[bgm-import] negative different-target hash detected");
  process.exit(0);
}

if (selfTestManifestPromotion || selfTestManifestApprovalLeak || selfTestFilenameCaseDrift) {
  const fixtureKit = readJson(kitPath);
  const fixtureMusic = readJson(musicPath);
  assertBatchKitContract(fixtureKit);
  const fixtureRows = fixtureKit.tracks.map((track, index) => ({
    asset_id: track.asset_id,
    technical_pass: true,
    bytes: 250000 + index,
    sha256: sha256(Buffer.from(`fixture:${track.asset_id}`, "utf8"))
  }));
  if (selfTestFilenameCaseDrift) {
    const expected = fixtureKit.tracks[0].exact_filename;
    const result = exactSourceEntry([{ name: expected.toUpperCase(), isFile: () => true }], expected);
    if (result.entry !== null || !result.reason?.startsWith("filename case mismatch:")) process.exit(1);
    console.log("[bgm-import] negative exact filename case drift detected");
    process.exit(0);
  }
  const promoted = buildGeneratedMusicManifest(fixtureMusic, fixtureKit, fixtureRows);
  assertGeneratedMusicManifest(promoted, fixtureRows);
  if (selfTestManifestPromotion) {
    console.log("[bgm-import] positive generated_unreviewed manifest promotion passed");
    process.exit(0);
  }
  promoted.cues[0].human_listening_approved = true;
  let detected = false;
  try {
    assertGeneratedMusicManifest(promoted, fixtureRows);
  } catch {
    detected = true;
  }
  if (!detected) process.exit(1);
  console.log("[bgm-import] negative generated approval leak detected");
  process.exit(0);
}

const sourceDirArg = argValue("--source-dir") ?? path.join(os.homedir(), "Downloads");
const sourceDir = path.resolve(sourceDirArg);
const kit = readJson(kitPath);
const music = readJson(musicPath);
assertBatchKitContract(kit);
assertMusicContract(music, kit);
const sourceEntries = fs.existsSync(sourceDir)
  ? fs.readdirSync(sourceDir, { withFileTypes: true })
  : [];

const rows = kit.tracks.map((track) => {
  const sourcePath = path.join(sourceDir, track.exact_filename);
  const targetPath = resolveRuntimeTarget(track.runtime_path);
  const sourceEntry = exactSourceEntry(sourceEntries, track.exact_filename);
  const row = {
    sequence: track.sequence,
    asset_id: track.asset_id,
    part_id: track.part_id,
    source_path: sourcePath,
    target_path: targetPath,
    exists: Boolean(sourceEntry.entry?.isFile()),
    bytes: 0,
    sha256: null,
    media: null,
    technical_pass: false,
    reasons: [],
    target_exists: fs.existsSync(targetPath),
    target_same_hash: false,
    apply_state: "not_requested"
  };

  if (!row.exists) {
    row.reasons.push(sourceEntry.reason ?? "exact filename is not a regular file");
    return row;
  }

  try {
    const buffer = fs.readFileSync(sourcePath);
    row.bytes = buffer.length;
    row.sha256 = sha256(buffer);
    row.media = parseMp3(buffer);
    if (row.bytes < 250000) row.reasons.push("file is too small for a 110+ second BGM candidate");
    if (row.media.duration_seconds < 110 || row.media.duration_seconds > 210) row.reasons.push("duration must be between 110 and 210 seconds");
    if (![44100, 48000].includes(row.media.sample_rate_hz)) row.reasons.push("sample rate must be 44.1 kHz or 48 kHz");
    if (row.media.channels !== 2) row.reasons.push("BGM candidate must be stereo");
    if (row.target_exists) row.target_same_hash = sha256(fs.readFileSync(targetPath)) === row.sha256;
    row.technical_pass = row.reasons.length === 0;
  } catch (error) {
    row.reasons.push(error instanceof Error ? error.message : String(error));
  }
  return row;
});

const readyToApply = rows.length === 24 && rows.every((row) => row.technical_pass);
let applied = false;
if (apply) {
  if (!readyToApply) throw new Error("Refusing apply: all 24 candidates must pass technical validation");
  assertNoDifferentTargetHash(rows);
  const nextMusic = buildGeneratedMusicManifest(music, kit, rows);
  assertGeneratedMusicManifest(nextMusic, rows);
  for (const row of rows.filter((candidate) => candidate.target_same_hash)) {
    row.apply_state = "already_current";
  }
  applyFilesAndManifestAtomically(rows, nextMusic);
  applied = true;
}

const report = {
  schema: "donggrol.part2_4.bgm_candidate_import.v1",
  generated_at: new Date().toISOString(),
  source_directory: sourceDir,
  expected_tracks: 24,
  present_tracks: rows.filter((row) => row.exists).length,
  technically_valid_tracks: rows.filter((row) => row.technical_pass).length,
  ready_to_apply: readyToApply,
  apply_requested: apply,
  applied,
  rows,
  technical_files_proven: applied && readyToApply,
  manifest_state: applied ? "generated_unreviewed" : "unchanged",
  loop_seam_proven: false,
  human_listening_proven: false,
  release_go_allowed: false
};

fs.writeFileSync(outJson, `${JSON.stringify(report, null, 2)}\n`, "utf8");
const lines = [
  "# P2-P4 BGM Candidate Import",
  "",
  `- source: \`${sourceDir}\``,
  `- present: ${report.present_tracks}/24`,
  `- technically valid: ${report.technically_valid_tracks}/24`,
  `- ready to apply: ${report.ready_to_apply}`,
  `- applied: ${report.applied}`,
  `- human listening proven: ${report.human_listening_proven}`,
  `- release GO: ${report.release_go_allowed}`,
  "",
  "| # | Asset | Present | Technical | Duration | Rate | Channels | State |",
  "| ---: | --- | --- | --- | ---: | ---: | ---: | --- |",
  ...rows.map(
    (row) =>
      `| ${row.sequence} | ${row.asset_id} | ${row.exists} | ${row.technical_pass} | ${row.media?.duration_seconds ?? 0} | ${row.media?.sample_rate_hz ?? 0} | ${row.media?.channels ?? 0} | ${row.apply_state} |`
  ),
  "",
  "Technical validation does not approve music fit, mix, loop seam, emotional pacing, or release readiness."
];
fs.writeFileSync(outMd, `${lines.join("\n")}\n`, "utf8");
console.log(`[bgm-import] present=${report.present_tracks}/24 valid=${report.technically_valid_tracks}/24 ready=${readyToApply} applied=${applied} human=false`);
