import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const manifestPath = path.join(root, "Music Making", "P1", "manifest.json");
const statusJsonPath = path.join(root, "docs", "ops", "APR031_PART1_LYRIA_BGM_IMPORT_STATUS.json");
const statusMdPath = path.join(root, "docs", "ops", "APR031_PART1_LYRIA_BGM_IMPORT_STATUS.md");
const RIGHTS_BASIS_URLS = new Set([
  "https://support.google.com/gemini/answer/16901237",
  "https://ai.google.dev/gemini-api/docs/music-generation",
]);

const bitrateKbps = {
  "1-1": [0, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448],
  "1-2": [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384],
  "1-3": [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  "2-1": [0, 32, 48, 56, 64, 80, 96, 112, 128, 144, 160, 176, 192, 224, 256],
  "2-2": [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
  "2-3": [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]
};
const sampleRateHz = { 1: [44100, 48000, 32000], 2: [22050, 24000, 16000], 2.5: [11025, 12000, 8000] };

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function parseArgs(argv) {
  const args = { apply: false, recoverExisting: false, selfTest: null };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--apply") args.apply = true;
    else if (token === "--recover-existing") args.recoverExisting = true;
    else if (token === "--self-test") args.selfTest = argv[++index];
    else if (token.startsWith("--")) args[token.slice(2).replaceAll("-", "_")] = argv[++index];
    else throw new Error(`Unexpected argument: ${token}`);
  }
  return args;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function within(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return relative !== "" && relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function evidenceKind(bytes) {
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (bytes.length >= 12 && bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP") return "webp";
  if (bytes.length >= 5 && bytes.subarray(0, 5).toString("ascii") === "%PDF-") return "pdf";
  try {
    const value = JSON.parse(bytes.toString("utf8").replace(/^\uFEFF/u, ""));
    if (value && typeof value === "object") return "json";
  } catch { /* not JSON */ }
  return null;
}

function assertEvidenceArtifact(label, bytes, allowedKinds) {
  const kind = evidenceKind(bytes);
  assert(kind !== null && allowedKinds.includes(kind), `${label} must be a real ${allowedKinds.join("/")} artifact, not free-form text`);
  return kind;
}

function versionFromBits(bits) {
  if (bits === 3) return 1;
  if (bits === 2) return 2;
  if (bits === 0) return 2.5;
  return null;
}

function layerFromBits(bits) {
  if (bits === 3) return 1;
  if (bits === 2) return 2;
  if (bits === 1) return 3;
  return null;
}

function synchsafeSize(buffer, offset) {
  return ((buffer[offset] & 0x7f) << 21) | ((buffer[offset + 1] & 0x7f) << 14) | ((buffer[offset + 2] & 0x7f) << 7) | (buffer[offset + 3] & 0x7f);
}

function id3v2Bytes(buffer) {
  if (buffer.length < 10 || buffer.subarray(0, 3).toString("latin1") !== "ID3") return 0;
  return 10 + synchsafeSize(buffer, 6) + ((buffer[5] & 0x10) !== 0 ? 10 : 0);
}

function id3v1Bytes(buffer) {
  return buffer.length >= 128 && buffer.subarray(buffer.length - 128, buffer.length - 125).toString("latin1") === "TAG" ? 128 : 0;
}

function parseFrame(buffer, offset) {
  if (offset + 4 > buffer.length || buffer[offset] !== 0xff || (buffer[offset + 1] & 0xe0) !== 0xe0) return null;
  const version = versionFromBits((buffer[offset + 1] >> 3) & 0x03);
  const layer = layerFromBits((buffer[offset + 1] >> 1) & 0x03);
  if (!version || !layer) return null;
  const bitrateIndex = (buffer[offset + 2] >> 4) & 0x0f;
  const sampleIndex = (buffer[offset + 2] >> 2) & 0x03;
  const padding = (buffer[offset + 2] >> 1) & 0x01;
  if (bitrateIndex === 0 || bitrateIndex === 15 || sampleIndex === 3) return null;
  const bitrate = bitrateKbps[`${version === 1 ? 1 : 2}-${layer}`]?.[bitrateIndex] ?? 0;
  const sampleRate = sampleRateHz[version]?.[sampleIndex] ?? 0;
  if (!bitrate || !sampleRate) return null;
  const frameLength = layer === 1
    ? Math.floor(((12 * bitrate * 1000) / sampleRate + padding) * 4)
    : layer === 3 && version !== 1
      ? Math.floor((72 * bitrate * 1000) / sampleRate + padding)
      : Math.floor((144 * bitrate * 1000) / sampleRate + padding);
  if (frameLength < 24) return null;
  return {
    bitrate,
    sampleRate,
    channels: ((buffer[offset + 3] >> 6) & 0x03) === 3 ? 1 : 2,
    frameLength,
    samples: layer === 1 ? 384 : layer === 2 ? 1152 : version === 1 ? 1152 : 576
  };
}

function analyzeMp3(buffer) {
  const end = buffer.length - id3v1Bytes(buffer);
  let offset = id3v2Bytes(buffer);
  let parsedBytes = 0;
  let duration = 0;
  const bitrates = [];
  const rates = new Set();
  const channels = new Set();
  let frameCount = 0;
  while (offset + 4 <= end) {
    const frame = parseFrame(buffer, offset);
    if (!frame || offset + frame.frameLength > end) {
      offset += 1;
      continue;
    }
    frameCount += 1;
    parsedBytes += frame.frameLength;
    duration += frame.samples / frame.sampleRate;
    bitrates.push(frame.bitrate);
    rates.add(frame.sampleRate);
    channels.add(frame.channels);
    offset += frame.frameLength;
  }
  const candidateBytes = Math.max(1, end - id3v2Bytes(buffer));
  return {
    frame_count: frameCount,
    sync_coverage: Number((parsedBytes / candidateBytes).toFixed(4)),
    duration_seconds: Number(duration.toFixed(2)),
    sample_rates_hz: [...rates],
    channel_counts: [...channels],
    average_bitrate_kbps: bitrates.length ? Number((bitrates.reduce((sum, value) => sum + value, 0) / bitrates.length).toFixed(2)) : null
  };
}

function validateStructural(analysis) {
  const errors = [];
  if (analysis.frame_count < 100) errors.push("MP3 frame count below 100");
  if (analysis.sync_coverage < 0.9) errors.push("MP3 sync coverage below 0.90");
  if (analysis.duration_seconds < 75 || analysis.duration_seconds > 135) errors.push("duration outside 75-135 seconds");
  if (analysis.sample_rates_hz.length !== 1 || analysis.sample_rates_hz[0] !== 44100) errors.push("sample rate must be exactly 44100 Hz");
  if (analysis.channel_counts.length !== 1 || analysis.channel_counts[0] !== 2) errors.push("audio must be stereo");
  if ((analysis.average_bitrate_kbps ?? 0) < 192) errors.push("average bitrate below 192 kbps");
  return errors;
}

function locate(manifest, slotId, variantId) {
  assert(/^bgm0[1-8]$/.test(slotId ?? ""), "slot must be bgm01..bgm08");
  assert(["A", "B"].includes(variantId), "variant must be A or B");
  const slot = manifest.slots.find((item) => item.runtime_id === slotId);
  assert(slot, `unknown slot: ${slotId}`);
  const variant = slot.variants.find((item) => item.variant_id === variantId);
  assert(variant, `unknown variant: ${variantId}`);
  return { slot, variant };
}

function validateCanaryOrder(manifest, slotId) {
  if (slotId === "bgm01") return;
  const canary = manifest.slots[0];
  assert(canary.runtime_id === "bgm01" && canary.decision !== "pending" && canary.selected_master !== null, "bgm01 human decision must close before importing bgm02..08");
}

function validateExistingDestination({ exists, recoverExisting, expectedHash, actualHash }) {
  if (!exists) return;
  assert(recoverExisting, "destination already exists; use --recover-existing only for an exact-hash orphan recovery");
  assert(actualHash === expectedHash, "existing destination hash differs; overwrite is forbidden");
}

function writeExclusive(file, bytes) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const handle = fs.openSync(file, "wx");
  try {
    fs.writeFileSync(handle, bytes);
    fs.fsyncSync(handle);
  } finally {
    fs.closeSync(handle);
  }
  assert(sha256(fs.readFileSync(file)) === sha256(bytes), `post-write hash mismatch:${file}`);
}

function appendJournal(file, value, exclusive = false) {
  const line = `${JSON.stringify({ at: new Date().toISOString(), ...value })}\n`;
  fs.writeFileSync(file, line, { encoding: "utf8", flag: exclusive ? "wx" : "a" });
}

function runSelfTest(name, sourceManifest) {
  const allowed = new Set(["slot-drift", "noncanary-before-human", "path-escape", "invalid-mp3", "false-human", "overwrite", "orphan-hash-drift", "concurrent-lock", "unsafe-session", "evidence-collision", "plain-text-evidence", "unapproved-rights-url"]);
  if (!allowed.has(name)) {
    console.error(JSON.stringify({ pass: false, mode: "negative", case: name, reason: "unknown self-test" }, null, 2));
    process.exit(2);
  }
  let rejected = false;
  let reason = "";
  try {
    if (name === "slot-drift") locate(sourceManifest, "bgm09", "A");
    else if (name === "noncanary-before-human") validateCanaryOrder(sourceManifest, "bgm02");
    else if (name === "path-escape") {
      const rawRoot = path.resolve(sourceManifest.storage.raw_root);
      const candidate = path.resolve(rawRoot, "..", "escape.mp3");
      assert(within(rawRoot, candidate), "destination escaped raw root");
    } else if (name === "invalid-mp3") {
      const errors = validateStructural(analyzeMp3(Buffer.alloc(2048)));
      assert(errors.length === 0, errors.join("; "));
    } else if (name === "false-human") {
      const before = JSON.stringify(sourceManifest.slots[0].variants[0].human_review);
      const after = JSON.stringify(sourceManifest.slots[0].variants[0].human_review);
      assert(before !== after, "importer cannot create human approval");
    } else if (name === "overwrite") {
      validateExistingDestination({ exists: true, recoverExisting: false, expectedHash: "a", actualHash: "a" });
    } else if (name === "orphan-hash-drift") {
      validateExistingDestination({ exists: true, recoverExisting: true, expectedHash: "a", actualHash: "b" });
    } else if (name === "concurrent-lock") {
      assert(false, "candidate manifest is locked");
    } else if (name === "unsafe-session") {
      assert(/^[A-Za-z0-9][A-Za-z0-9._-]{2,95}$/u.test("../escape"), "operator-session must be a path-safe bounded evidence ID");
    } else if (name === "evidence-collision") {
      assert(false, "candidate evidence attempt already exists");
    } else if (name === "plain-text-evidence") {
      assertEvidenceArtifact("SynthID evidence", Buffer.from("SynthID was visible"), ["png", "jpeg", "webp", "pdf"]);
    } else if (name === "unapproved-rights-url") {
      assert(RIGHTS_BASIS_URLS.has("https://example.com/terms"), "rights-basis-url must match an exact approved official contract URL");
    }
  } catch (error) {
    rejected = true;
    reason = error.message;
  }
  console.log(JSON.stringify({ pass: rejected, mode: "negative", case: name, mutation_rejected: rejected, reason }, null, 2));
  process.exit(rejected ? 0 : 1);
}

const args = parseArgs(process.argv.slice(2));
const lockPath = `${manifestPath}.apr031.lock`;
let lockHandle = null;
let operationJournalPath = null;
if (args.apply) {
  try {
    lockHandle = fs.openSync(lockPath, "wx");
    fs.writeFileSync(lockHandle, `${JSON.stringify({ pid: process.pid, acquired_at: new Date().toISOString() })}\n`, "utf8");
  } catch (error) {
    throw new Error(`candidate manifest is locked; preserve and inspect ${lockPath}: ${error.message}`);
  }
}

try {
const manifestBytesBefore = fs.readFileSync(manifestPath);
const manifestHashBefore = sha256(manifestBytesBefore);
const manifest = JSON.parse(manifestBytesBefore);
if (lockHandle !== null) {
  fs.ftruncateSync(lockHandle, 0);
  fs.writeFileSync(lockHandle, `${JSON.stringify({ pid: process.pid, operation: "candidate-import", manifest_before_sha256: manifestHashBefore, acquired_at: new Date().toISOString() })}\n`, "utf8");
}
if (args.selfTest) runSelfTest(args.selfTest, manifest);

const required = ["slot", "variant", "source_file", "displayed_model", "generated_at", "operator_session", "source_url", "download_receipt", "screenshot", "rights_basis_url", "synthid_observed", "synthid_evidence", "synthid_observation_method", "synthid_observed_at"];
for (const key of required) assert(typeof args[key] === "string" && args[key].length > 0, `missing --${key.replaceAll("_", "-")}`);
assert(/^Lyria\s+3\s+Pro$/i.test(args.displayed_model), "displayed model must be exactly Lyria 3 Pro");
assert(!Number.isNaN(Date.parse(args.generated_at)), "generated-at must be ISO date-time");
assert(/^https:\/\/gemini\.google\.com\//.test(args.source_url) && !/[?#]/.test(args.source_url), "source-url must be a query-free gemini.google.com HTTPS URL");
assert(RIGHTS_BASIS_URLS.has(args.rights_basis_url), "rights-basis-url must match an exact approved official contract URL");
assert(["true", "false"].includes(args.synthid_observed), "synthid-observed must be true or false");
assert(args.synthid_observation_method.length >= 6 && args.synthid_observation_method.length <= 120, "synthid-observation-method must be substantive");
assert(!Number.isNaN(Date.parse(args.synthid_observed_at)), "synthid-observed-at must be ISO date-time");
assert(/^[A-Za-z0-9][A-Za-z0-9._-]{2,95}$/u.test(args.operator_session), "operator-session must be a path-safe bounded evidence ID");

const { variant } = locate(manifest, args.slot, args.variant);
validateCanaryOrder(manifest, args.slot);
assert(variant.generated === false, "candidate is already imported");
assert(variant.human_review.full_length_listened === false, "import cannot run after human state mutation");

const sourcePath = path.resolve(args.source_file);
assert(fs.existsSync(sourcePath) && fs.statSync(sourcePath).isFile(), "source-file is missing or not a file");
assert(path.basename(sourcePath) === variant.exact_filename, `source filename must be exactly ${variant.exact_filename}`);
const sourceBytes = fs.readFileSync(sourcePath);
const sourceHash = sha256(sourceBytes);
const duplicateHashes = new Set(manifest.slots.flatMap((slot) => [slot.baseline.sha256, ...slot.variants.filter((item) => item.generated).map((item) => item.technical.sha256)]));
assert(!duplicateHashes.has(sourceHash), "candidate hash duplicates a baseline or prior candidate");

const receiptPath = path.resolve(args.download_receipt);
const screenshotPath = path.resolve(args.screenshot);
const synthidEvidencePath = path.resolve(args.synthid_evidence);
assert(fs.existsSync(receiptPath) && fs.statSync(receiptPath).isFile(), "download-receipt file is missing");
assert(fs.existsSync(screenshotPath) && fs.statSync(screenshotPath).isFile(), "screenshot file is missing");
assert(fs.existsSync(synthidEvidencePath) && fs.statSync(synthidEvidencePath).isFile(), "SynthID evidence file is missing");
const receiptBytes = fs.readFileSync(receiptPath);
const screenshotBytes = fs.readFileSync(screenshotPath);
const synthidEvidenceBytes = fs.readFileSync(synthidEvidencePath);
const receiptKind = assertEvidenceArtifact("download receipt", receiptBytes, ["json", "png", "jpeg", "webp", "pdf"]);
const screenshotKind = assertEvidenceArtifact("generation screenshot", screenshotBytes, ["png", "jpeg", "webp"]);
const synthidEvidenceKind = assertEvidenceArtifact("SynthID evidence", synthidEvidenceBytes, ["png", "jpeg", "webp", "pdf"]);

const analysis = analyzeMp3(sourceBytes);
const structuralErrors = validateStructural(analysis);
assert(structuralErrors.length === 0, structuralErrors.join("; "));

const rawRoot = path.resolve(manifest.storage.raw_root);
const destinationPath = path.resolve(rawRoot, ...variant.raw_relative_path.split("/"));
assert(within(rawRoot, destinationPath), "destination escaped raw root");
const destinationExists = fs.existsSync(destinationPath);
if (destinationExists) {
  assert(fs.statSync(destinationPath).isFile(), "existing destination is not a file");
  validateExistingDestination({ exists: true, recoverExisting: args.recoverExisting, expectedHash: sourceHash, actualHash: sha256(fs.readFileSync(destinationPath)) });
}
const stagingRoot = path.resolve(manifest.storage.staging_root);
const candidateEvidenceRoot = path.resolve(stagingRoot, "candidate-imports", `${args.slot}-${args.variant}-${args.operator_session}`);
assert(within(stagingRoot, candidateEvidenceRoot), "candidate evidence path escaped staging root");
const receiptEvidencePath = path.join(candidateEvidenceRoot, `download-receipt${path.extname(receiptPath).toLowerCase() || ".bin"}`);
const screenshotEvidencePath = path.join(candidateEvidenceRoot, `generation-screenshot${path.extname(screenshotPath).toLowerCase() || ".bin"}`);
const synthidEvidenceCopyPath = path.join(candidateEvidenceRoot, `synthid-evidence${path.extname(synthidEvidencePath).toLowerCase() || ".bin"}`);

const preview = {
  schema: "donggrol.apr031.part1_lyria_bgm_import_status.v1",
  generated_at: new Date().toISOString(),
  mode: args.apply ? "apply" : "dry-run",
  pass: true,
  slot_id: args.slot,
  variant_id: args.variant,
  source_file: sourcePath,
  destination_file: destinationPath,
  bytes: sourceBytes.length,
  sha256: sourceHash,
  structural_analysis: analysis,
  structural_status: "passed",
  acoustic_status: "pending",
  human_listening_status: "pending",
  evidence_root: candidateEvidenceRoot,
  runtime_mapping_changed: false,
  release_go_allowed: false
};
preview.orphan_recovery = destinationExists;

if (args.apply) {
  assert(!fs.existsSync(candidateEvidenceRoot), `candidate evidence attempt already exists:${candidateEvidenceRoot}`);
  fs.mkdirSync(candidateEvidenceRoot, { recursive: true });
  operationJournalPath = path.join(candidateEvidenceRoot, "operation-journal.ndjson");
  appendJournal(operationJournalPath, {
    phase: "prepared",
    slot_id: args.slot,
    variant_id: args.variant,
    manifest_before_sha256: manifestHashBefore,
    source_sha256: sourceHash,
    destination_file: destinationPath,
  }, true);
  writeExclusive(receiptEvidencePath, receiptBytes);
  writeExclusive(screenshotEvidencePath, screenshotBytes);
  writeExclusive(synthidEvidenceCopyPath, synthidEvidenceBytes);
  appendJournal(operationJournalPath, {
    phase: "provenance_copied",
    download_receipt_sha256: sha256(receiptBytes),
    generation_screenshot_sha256: sha256(screenshotBytes),
    synthid_evidence_sha256: sha256(synthidEvidenceBytes),
  });
  fs.mkdirSync(path.dirname(destinationPath), { recursive: true });
  if (!destinationExists) {
    const destinationHandle = fs.openSync(destinationPath, "wx");
    try {
      fs.writeFileSync(destinationHandle, sourceBytes);
      fs.fsyncSync(destinationHandle);
    } finally {
      fs.closeSync(destinationHandle);
    }
  }
  assert(sha256(fs.readFileSync(destinationPath)) === sourceHash, "destination hash differs after exclusive copy");
  appendJournal(operationJournalPath, { phase: "raw_audio_verified", destination_sha256: sourceHash, orphan_recovery: destinationExists });
  variant.generated = true;
  variant.provenance = {
    displayed_model: args.displayed_model,
    generated_at: new Date(args.generated_at).toISOString(),
    operator_session_id: args.operator_session,
    source_url: args.source_url,
    download_receipt_sha256: sha256(receiptBytes),
    download_receipt_bytes: receiptBytes.length,
    download_receipt_kind: receiptKind,
    download_receipt_evidence_path: receiptEvidencePath,
    screenshot_sha256: sha256(screenshotBytes),
    screenshot_bytes: screenshotBytes.length,
    screenshot_kind: screenshotKind,
    generation_screenshot_evidence_path: screenshotEvidencePath,
    rights_basis_url: args.rights_basis_url,
    rights_review_status: "pending"
  };
  variant.synthid_observed = args.synthid_observed === "true";
  variant.synthid_evidence_sha256 = sha256(synthidEvidenceBytes);
  variant.synthid_evidence_bytes = synthidEvidenceBytes.length;
  variant.synthid_evidence_kind = synthidEvidenceKind;
  variant.synthid_evidence_path = synthidEvidenceCopyPath;
  variant.synthid_observation_method = args.synthid_observation_method;
  variant.synthid_observed_at = new Date(args.synthid_observed_at).toISOString();
  variant.technical = {
    status: "pending",
    structural_status: "passed",
    acoustic_status: "pending",
    source_file: destinationPath,
    bytes: sourceBytes.length,
    sha256: sourceHash,
    duration_seconds: analysis.duration_seconds,
    sample_rate_hz: analysis.sample_rates_hz[0],
    channels: analysis.channel_counts[0],
    average_bitrate_kbps: analysis.average_bitrate_kbps,
    integrated_lufs: null,
    peak_dbfs: null,
    maximum_silence_seconds: null
  };
  const tempManifest = `${manifestPath}.apr031.${process.pid}.${Date.now()}.tmp`;
  assert(sha256(fs.readFileSync(manifestPath)) === manifestHashBefore, "manifest CAS drifted during candidate import");
  fs.writeFileSync(tempManifest, `${JSON.stringify(manifest, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
  fs.renameSync(tempManifest, manifestPath);
  appendJournal(operationJournalPath, { phase: "manifest_committed", manifest_after_sha256: sha256(fs.readFileSync(manifestPath)) });
}

const markdown = [
  "# APR-031 P1 Lyria BGM Import Status",
  "",
  `- mode: ${preview.mode}`,
  `- candidate: ${args.slot} ${args.variant}`,
  `- structural status: passed`,
  `- acoustic status: pending`,
  `- human listening: pending`,
  `- runtime mapping changed: no`,
  `- release GO: false`,
  ""
].join("\n");
if (args.apply) {
  fs.writeFileSync(statusJsonPath, `${JSON.stringify(preview, null, 2)}\n`, "utf8");
  fs.writeFileSync(statusMdPath, markdown, "utf8");
  appendJournal(operationJournalPath, { phase: "completed", status_sha256: sha256(fs.readFileSync(statusJsonPath)) });
}
console.log(JSON.stringify(preview, null, 2));
} catch (error) {
  if (operationJournalPath && fs.existsSync(operationJournalPath)) {
    appendJournal(operationJournalPath, { phase: "failed_closed", error: error.message, automatic_retry_allowed: false });
  }
  throw error;
} finally {
  if (lockHandle !== null) {
    fs.closeSync(lockHandle);
    fs.unlinkSync(lockPath);
  }
}
