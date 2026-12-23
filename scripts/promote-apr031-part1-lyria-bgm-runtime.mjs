import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { validateStoredP1LyriaEvidence } from "./lib/apr031-p1-lyria-stored-evidence.mjs";

const root = process.cwd();
const manifestPath = path.join(root, "Music Making", "P1", "manifest.json");
const mappingPath = path.join(root, "apps", "part1", "src", "utils", "bgm.ts");
const statusJsonPath = path.join(root, "docs", "ops", "APR031_PART1_LYRIA_BGM_RUNTIME_PROMOTION_STATUS.json");
const statusMdPath = path.join(root, "docs", "ops", "APR031_PART1_LYRIA_BGM_RUNTIME_PROMOTION_STATUS.md");
const expectedIds = Array.from({ length: 8 }, (_, index) => `bgm${String(index + 1).padStart(2, "0")}`);

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}
function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/u, ""));
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function inside(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return relative !== "" && relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}
function parseArgs(argv) {
  const args = { mode: "plan", confirm: false, negative: null };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--plan") args.mode = "plan";
    else if (token === "--apply") args.mode = "apply";
    else if (token === "--confirm-eight-approved") args.confirm = true;
    else if (token === "--self-test") args.mode = "self-test";
    else if (token === "--negative") args.negative = argv[++index] ?? null;
    else throw new Error(`Unknown argument:${token}`);
  }
  return args;
}

function currentSrc(source, runtimeId) {
  return new RegExp(`${runtimeId}:\\s*\\{[\\s\\S]*?src:\\s*\"([^\"]+)\"`, "u").exec(source)?.[1] ?? null;
}

function selectedRows(manifest, mappingSource) {
  const publicRoot = path.resolve(root, "public");
  return expectedIds.map((runtimeId) => {
    const slot = (manifest.slots ?? []).find((row) => row.runtime_id === runtimeId);
    const selected = slot?.selected_master ?? null;
    const expectedSource = slot?.decision === "keep_baseline" ? "baseline" : slot?.decision === "promote_a" ? "A" : slot?.decision === "promote_b" ? "B" : null;
    const absolute = typeof selected?.repo_file === "string" ? path.resolve(root, ...selected.repo_file.split("/")) : null;
    const exists = Boolean(absolute) && inside(publicRoot, absolute) && fs.existsSync(absolute) && fs.statSync(absolute).isFile();
    const bytes = exists ? fs.readFileSync(absolute) : null;
    const evidenceBound = typeof selected?.review_export_sha256 === "string"
      && (manifest.human_state?.review_export_hashes ?? []).includes(selected.review_export_sha256)
      && typeof selected?.evidence_id === "string"
      && (manifest.human_state?.evidence_ids ?? []).includes(selected.evidence_id);
    const storedEvidence = selected ? validateStoredP1LyriaEvidence(root, manifest, slot) : { pass: false, reason: "selected_master_missing" };
    let approved = false;
    if (expectedSource === "baseline") {
      approved = slot?.baseline?.technical_status === "passed" && slot?.baseline?.rights_review_status === "reviewed";
    } else if (expectedSource === "A" || expectedSource === "B") {
      const variant = (slot?.variants ?? []).find((row) => row.variant_id === expectedSource);
      approved = variant?.generated === true
        && variant?.technical?.status === "passed"
        && variant?.technical?.sha256 === selected?.sha256
        && variant?.provenance?.rights_review_status === "reviewed"
        && variant?.synthid_observed === true
        && /^[a-f0-9]{64}$/u.test(String(variant?.synthid_evidence_sha256 ?? ""))
        && variant?.human_review?.decision === "approved"
        && variant?.human_review?.full_length_listened === true
        && variant?.human_review?.loop_three_cycle_pass === true
        && variant?.human_review?.scene_fit_pass === true
        && variant?.human_review?.tts_masking_pass === true
        && variant?.human_review?.critical_defect_count === 0
        && variant?.human_review?.evidence_id === selected?.evidence_id
        && variant?.human_review?.review_export_sha256 === selected?.review_export_sha256;
    }
    const expectedRuntimeSrc = typeof selected?.repo_file === "string" ? `/${selected.repo_file.replace(/^public\//u, "")}` : null;
    const observedRuntimeSrc = currentSrc(mappingSource, runtimeId);
    const baselineRuntimeSrc = typeof slot?.baseline?.file === "string" ? `/${slot.baseline.file.replace(/^public\//u, "")}` : null;
    return {
      runtime_id: runtimeId,
      selected,
      expected_source: expectedSource,
      expected_runtime_src: expectedRuntimeSrc,
      observed_runtime_src: observedRuntimeSrc,
      baseline_runtime_src: baselineRuntimeSrc,
      file_valid: exists && selected?.bytes === bytes?.length && selected?.sha256 === (bytes ? sha256(bytes) : null),
      evidence_bound: evidenceBound,
      evidence_current: storedEvidence.pass,
      evidence_error: storedEvidence.reason,
      human_and_rights_approved: approved,
      current_mapping_safe: observedRuntimeSrc === baselineRuntimeSrc || observedRuntimeSrc === expectedRuntimeSrc,
    };
  });
}

function readiness(manifest, rows) {
  const accepted = rows.filter((row) => row.expected_source && row.file_valid && row.evidence_bound && row.evidence_current && row.human_and_rights_approved && row.current_mapping_safe);
  const evidenceIds = new Set(rows.map((row) => row.selected?.evidence_id).filter(Boolean));
  const reviewHashes = new Set(rows.map((row) => row.selected?.review_export_sha256).filter(Boolean));
  const ready = manifest.schema === "donggrol.part1.lyria_bgm_candidate.v1"
    && manifest.part_id === "P1"
    && manifest.slots?.length === 8
    && accepted.length === 8
    && evidenceIds.size === 8
    && reviewHashes.size === 8
    && manifest.human_state?.accepted_slot_count === 8
    && manifest.human_state?.full_length_listening_complete === true
    && manifest.release_go_allowed === false;
  return { ready, accepted_count: accepted.length, evidence_id_count: evidenceIds.size, review_hash_count: reviewHashes.size };
}

function renderMapping(source, rows) {
  let output = source;
  let replacementCount = 0;
  for (const row of rows) {
    assert(typeof row.expected_runtime_src === "string", `${row.runtime_id} selected runtime source missing`);
    const expression = new RegExp(`(${row.runtime_id}:\\s*\\{[\\s\\S]*?src:\\s*)\"[^\"]+\"`, "u");
    assert(expression.test(output), `${row.runtime_id} mapping block missing`);
    output = output.replace(expression, `$1"${row.expected_runtime_src}"`);
    replacementCount += 1;
  }
  assert(replacementCount === 8 && expectedIds.every((id) => currentSrc(output, id) === rows.find((row) => row.runtime_id === id)?.expected_runtime_src), "runtime mapping render mismatch");
  return output;
}

function writeExclusive(file, bytes) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, bytes, { flag: "wx" });
}

const args = parseArgs(process.argv.slice(2));
const manifestBytes = fs.readFileSync(manifestPath);
const mappingBytes = fs.readFileSync(mappingPath);
const manifest = JSON.parse(manifestBytes.toString("utf8"));
const mappingSource = mappingBytes.toString("utf8");
const rows = selectedRows(manifest, mappingSource);
const gate = readiness(manifest, rows);

if (args.mode === "self-test") {
  const allowed = new Set([null, "partial-selection", "unsafe-mapping", "forged-file", "forged-evidence"]);
  if (!allowed.has(args.negative)) throw new Error(`unknown_negative_case:${args.negative}`);
  const mutated = structuredClone(rows);
  if (args.negative === "partial-selection") mutated[0].expected_source = null;
  else if (args.negative === "unsafe-mapping") mutated[0].current_mapping_safe = false;
  else if (args.negative === "forged-file") mutated[0].file_valid = false;
  else if (args.negative === "forged-evidence") mutated[0].evidence_current = false;
  const testGate = readiness(manifest, mutated);
  const pass = args.negative === null ? (!gate.ready && gate.accepted_count === 0) : !testGate.ready;
  console.log(JSON.stringify({ schema: "donggrol.apr031.p1_lyria_runtime_promotion_self_test.v1", pass, case: args.negative ?? "current-fail-closed", current: gate, mutation_ready: testGate.ready, release_go_allowed: false }, null, 2));
  process.exit(pass ? 0 : 1);
}

const preview = {
  schema: "donggrol.apr031.part1_lyria_bgm_runtime_promotion_status.v1",
  generated_at: new Date().toISOString(),
  mode: args.mode,
  eligible: gate.ready,
  accepted_slots: gate.accepted_count,
  evidence_id_count: gate.evidence_id_count,
  review_hash_count: gate.review_hash_count,
  mapping_before_sha256: sha256(mappingBytes),
  mapping_after_sha256: null,
  manifest_before_sha256: sha256(manifestBytes),
  manifest_after_sha256: null,
  runtime_mapping_changed: false,
  release_go_allowed: false,
};

if (args.mode === "plan") {
  if (gate.ready) preview.mapping_after_sha256 = sha256(Buffer.from(renderMapping(mappingSource, rows), "utf8"));
  console.log(JSON.stringify(preview, null, 2));
  process.exit(0);
}

assert(args.mode === "apply" && args.confirm === true, "--apply requires --confirm-eight-approved");
assert(gate.ready, `runtime promotion gate closed:${gate.accepted_count}/8`);
const targetMapping = renderMapping(mappingSource, rows);
const targetMappingBytes = Buffer.from(targetMapping, "utf8");
const targetMappingHash = sha256(targetMappingBytes);
const alreadyApplied = rows.every((row) => row.observed_runtime_src === row.expected_runtime_src
  && row.selected?.runtime_mapping_applied === true
  && row.selected?.runtime_mapping_hash === targetMappingHash);
assert(!alreadyApplied, "runtime promotion already applied");

const lockPath = `${manifestPath}.apr031.lock`;
let lock = null;
let journal = null;
try {
  lock = fs.openSync(lockPath, "wx");
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${targetMappingHash.slice(0, 10)}`;
  const attemptRoot = path.resolve(manifest.storage.staging_root, "runtime-promotion", attemptId);
  assert(inside(path.resolve(manifest.storage.staging_root), attemptRoot) && !fs.existsSync(attemptRoot), "runtime promotion attempt path invalid or already exists");
  fs.mkdirSync(attemptRoot, { recursive: true });
  journal = path.join(attemptRoot, "operation-journal.ndjson");
  writeExclusive(path.join(attemptRoot, "bgm.before.ts"), mappingBytes);
  writeExclusive(path.join(attemptRoot, "bgm.after.ts"), targetMappingBytes);
  writeExclusive(path.join(attemptRoot, "manifest.before.json"), manifestBytes);
  fs.writeFileSync(journal, `${JSON.stringify({ at: new Date().toISOString(), phase: "prepared", mapping_before_sha256: sha256(mappingBytes), mapping_after_sha256: targetMappingHash, manifest_before_sha256: sha256(manifestBytes) })}\n`, { encoding: "utf8", flag: "wx" });
  assert(sha256(fs.readFileSync(manifestPath)) === sha256(manifestBytes), "manifest CAS drift before promotion");
  assert(sha256(fs.readFileSync(mappingPath)) === sha256(mappingBytes), "runtime mapping CAS drift before promotion");
  const promotedManifest = structuredClone(manifest);
  for (const slot of promotedManifest.slots) {
    slot.selected_master.runtime_mapping_applied = true;
    slot.selected_master.runtime_mapping_hash = targetMappingHash;
  }
  const promotedManifestBytes = Buffer.from(`${JSON.stringify(promotedManifest, null, 2)}\n`, "utf8");
  writeExclusive(path.join(attemptRoot, "manifest.after.json"), promotedManifestBytes);
  const mappingTemp = `${mappingPath}.apr031.${process.pid}.tmp`;
  const manifestTemp = `${manifestPath}.apr031.${process.pid}.tmp`;
  writeExclusive(mappingTemp, targetMappingBytes);
  writeExclusive(manifestTemp, promotedManifestBytes);
  fs.renameSync(mappingTemp, mappingPath);
  fs.appendFileSync(journal, `${JSON.stringify({ at: new Date().toISOString(), phase: "mapping_committed", sha256: sha256(fs.readFileSync(mappingPath)) })}\n`, "utf8");
  fs.renameSync(manifestTemp, manifestPath);
  fs.appendFileSync(journal, `${JSON.stringify({ at: new Date().toISOString(), phase: "manifest_committed", sha256: sha256(fs.readFileSync(manifestPath)) })}\n`, "utf8");
  assert(sha256(fs.readFileSync(mappingPath)) === targetMappingHash, "runtime mapping post-commit hash mismatch");
  const verifiedManifest = readJson(manifestPath);
  assert(verifiedManifest.slots.every((slot) => slot.selected_master?.runtime_mapping_applied === true && slot.selected_master?.runtime_mapping_hash === targetMappingHash), "selected master runtime mapping binding mismatch");
  Object.assign(preview, {
    mapping_after_sha256: targetMappingHash,
    manifest_after_sha256: sha256(fs.readFileSync(manifestPath)),
    runtime_mapping_changed: true,
  });
  fs.writeFileSync(statusJsonPath, `${JSON.stringify(preview, null, 2)}\n`, "utf8");
  fs.writeFileSync(statusMdPath, `${[
    "# APR-031 P1 Lyria BGM Runtime Promotion",
    "",
    "- result: **PASS**",
    "- selected masters: 8/8",
    `- runtime mapping SHA-256: \`${targetMappingHash}\``,
    "- release GO: false",
    "",
  ].join("\n")}\n`, "utf8");
  fs.appendFileSync(journal, `${JSON.stringify({ at: new Date().toISOString(), phase: "completed", status_sha256: sha256(fs.readFileSync(statusJsonPath)) })}\n`, "utf8");
} catch (error) {
  if (journal && fs.existsSync(journal)) fs.appendFileSync(journal, `${JSON.stringify({ at: new Date().toISOString(), phase: "failed_closed", error: error.message, automatic_retry_allowed: false })}\n`, "utf8");
  throw error;
} finally {
  if (lock !== null) {
    fs.closeSync(lock);
    fs.unlinkSync(lockPath);
  }
}

console.log(JSON.stringify(preview, null, 2));
