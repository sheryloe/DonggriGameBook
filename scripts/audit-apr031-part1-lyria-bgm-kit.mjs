import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020.js";

const root = process.cwd();
const manifestPath = path.join(root, "Music Making", "P1", "manifest.json");
const schemaPath = path.join(root, "schemas", "part1-lyria-bgm-candidate.schema.json");
const musicContractPath = path.join(root, "public", "runtime-content", "music-making.json");
const reportJsonPath = path.join(root, "docs", "ops", "APR031_PART1_LYRIA_BGM_KIT_AUDIT.json");
const reportMdPath = path.join(root, "docs", "ops", "APR031_PART1_LYRIA_BGM_KIT_AUDIT.md");

const EXPECTED_FINGERPRINT = "13810d39aa5e2a0eff2e99b64d0bd179a69edbbe0eacdb6225458779e72bb5e7";
const EXPECTED_IDS = Array.from({ length: 8 }, (_, index) => `bgm${String(index + 1).padStart(2, "0")}`);
const EXPECTED_RAW_ROOT = "E:\\DonggriPlatform_Asset\\generated-audio\\DonggrolGameBook\\p1-lyria3pro-202608";
const EXPECTED_STAGING_ROOT = `F:\\DonggriPlatform_Asset\\staging\\DonggrolGameBook\\${EXPECTED_FINGERPRINT}\\p1-audio`;
const EXPECTED_REPO_ROOT = "public/generated/audio/bgm/P1/lyria3pro-202608";

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function within(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return relative !== "" && relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function safeRelative(candidate) {
  if (typeof candidate !== "string" || candidate.includes("\\")) return false;
  const normalized = path.posix.normalize(candidate);
  return normalized === candidate && !normalized.startsWith("../") && !path.posix.isAbsolute(normalized);
}

function humanReviewIsEmpty(review) {
  return review?.full_length_listened === false
    && review?.loop_three_cycle_pass === false
    && review?.scene_fit_pass === false
    && review?.tts_masking_pass === false
    && review?.reviewer_id === null
    && review?.reviewed_at === null
    && [undefined, "pending"].includes(review?.decision)
    && [undefined, null].includes(review?.notes)
    && [undefined, null].includes(review?.evidence_id)
    && [undefined, null].includes(review?.review_export_sha256)
    && [undefined, null].includes(review?.covered_playback_seconds)
    && [undefined, null].includes(review?.ended_observed)
    && [undefined, null].includes(review?.loop_cycles_observed)
    && [undefined, null].includes(review?.critical_defect_count);
}

function humanReviewIsAttributable(review) {
  return review?.full_length_listened === true
    && review?.ended_observed === true
    && review?.loop_cycles_observed >= 3
    && review?.covered_playback_seconds >= 75
    && typeof review?.reviewer_id === "string"
    && review.reviewer_id.length >= 3
    && typeof review?.reviewed_at === "string"
    && ["approved", "rejected"].includes(review?.decision)
    && typeof review?.notes === "string"
    && review.notes.trim().length >= 20
    && typeof review?.evidence_id === "string"
    && review.evidence_id.length >= 6
    && /^[a-f0-9]{64}$/.test(review?.review_export_sha256 ?? "")
    && Number.isInteger(review?.critical_defect_count);
}

function humanReviewIsApproved(review) {
  return humanReviewIsAttributable(review)
    && review?.decision === "approved"
    && review?.loop_three_cycle_pass === true
    && review?.scene_fit_pass === true
    && review?.tts_masking_pass === true
    && review?.critical_defect_count === 0;
}

function validateManifest(manifest, schema) {
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  ajv.addFormat("date-time", {
    type: "string",
    validate(value) {
      return /^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(Date.parse(value));
    },
  });
  const validateSchema = ajv.compile(schema);
  const checks = [];
  const add = (id, pass, detail) => checks.push({ id, pass: Boolean(pass), detail });

  const schemaPass = validateSchema(manifest);
  add("schema-valid", schemaPass, schemaPass ? "draft-2020-12 schema accepted" : JSON.stringify(validateSchema.errors));
  add("source-fingerprint-fixed", manifest.source_fingerprint_sha256 === EXPECTED_FINGERPRINT, String(manifest.source_fingerprint_sha256));
  add(
    "provider-fixed",
    manifest.provider?.supervisor === "Antigravity CLI"
      && manifest.provider?.supervisor_model === "gemini-3.1-pro-high"
      && manifest.provider?.generation_surface === "Gemini app Lyria",
    JSON.stringify(manifest.provider),
  );
  add("provider-fallback-disabled", manifest.provider?.api_fallback_allowed === false && manifest.provider?.alternate_provider_allowed === false, JSON.stringify(manifest.provider));
  add(
    "storage-roots-fixed",
    manifest.storage?.raw_root === EXPECTED_RAW_ROOT
      && manifest.storage?.staging_root === EXPECTED_STAGING_ROOT
      && manifest.storage?.selected_repo_root === EXPECTED_REPO_ROOT,
    JSON.stringify(manifest.storage),
  );
  add("baseline-overwrite-disabled", manifest.storage?.baseline_overwrite_allowed === false, String(manifest.storage?.baseline_overwrite_allowed));

  const musicHash = sha256(fs.readFileSync(musicContractPath));
  add("p2-p4-contract-current", manifest.p2_p4_music_contract_sha256 === musicHash, `${manifest.p2_p4_music_contract_sha256} == ${musicHash}`);
  add(
    "eight-ordered-unique-slots",
    Array.isArray(manifest.slots)
      && manifest.slots.length === 8
      && new Set(manifest.slots.map((slot) => slot.runtime_id)).size === 8
      && manifest.slots.every((slot, index) => slot.slot === index + 1 && slot.runtime_id === EXPECTED_IDS[index]),
    Array.isArray(manifest.slots) ? manifest.slots.map((slot) => `${slot.slot}:${slot.runtime_id}`).join(",") : "not-array",
  );

  const promptHashes = [];
  const slotSelectionValidity = [];
  for (const [index, slot] of (manifest.slots ?? []).entries()) {
    const label = EXPECTED_IDS[index] ?? `slot-${index + 1}`;
    const baselineFile = slot.baseline?.file;
    const baselineAbsolute = typeof baselineFile === "string" ? path.resolve(root, ...baselineFile.split("/")) : "";
    const baselineRoot = path.resolve(root, "public", "generated", "audio", "bgm", "P1", "system");
    const baselineInside = Boolean(baselineAbsolute) && within(baselineRoot, baselineAbsolute);
    const baselineExists = baselineInside && fs.existsSync(baselineAbsolute);
    const baselineBytes = baselineExists ? fs.readFileSync(baselineAbsolute) : null;
    add(`${label}-baseline-boundary`, baselineInside, baselineFile ?? "missing");
    add(
      `${label}-baseline-current`,
      Boolean(baselineBytes) && slot.baseline?.bytes === baselineBytes.length && slot.baseline?.sha256 === sha256(baselineBytes),
      baselineBytes ? `${baselineBytes.length}/${sha256(baselineBytes)}` : "missing",
    );
    add(`${label}-baseline-immutable`, slot.baseline?.immutable === true && ["pending", "passed", "failed"].includes(slot.baseline?.technical_status) && ["pending", "reviewed", "rejected"].includes(slot.baseline?.rights_review_status), JSON.stringify(slot.baseline));

    const variants = slot.variants ?? [];
    add(`${label}-ab-pair`, variants.length === 2 && variants[0]?.variant_id === "A" && variants[1]?.variant_id === "B", variants.map((variant) => variant.variant_id).join(","));
    for (const variant of variants) {
      const baselineStem = path.posix.basename(slot.baseline?.file ?? "", ".mp3");
      const expectedFilename = `${baselineStem}__LYRIA3PRO_${variant.variant_id}_V01.mp3`;
      const expectedRawPath = `${slot.runtime_id}/${variant.variant_id}/${expectedFilename}`;
      const calculatedPromptHash = sha256(Buffer.from(variant.prompt ?? "", "utf8"));
      promptHashes.push(variant.prompt_sha256);
      add(`${label}-${variant.variant_id}-prompt-hash`, variant.prompt_sha256 === calculatedPromptHash, `${variant.prompt_sha256} == ${calculatedPromptHash}`);
      add(`${label}-${variant.variant_id}-exact-filename`, variant.exact_filename === expectedFilename, `${variant.exact_filename} == ${expectedFilename}`);
      add(`${label}-${variant.variant_id}-raw-path`, safeRelative(variant.raw_relative_path) && variant.raw_relative_path === expectedRawPath, `${variant.raw_relative_path} == ${expectedRawPath}`);
      add(
        `${label}-${variant.variant_id}-prompt-contract`,
        typeof variant.prompt === "string"
          && variant.prompt.includes("Instrumental only")
          && variant.prompt.includes("No vocals")
          && variant.prompt.includes("44.1 kHz")
          && variant.prompt.includes("at least 192 kbps")
          && variant.prompt.includes("first five seconds")
          && variant.prompt.includes("three continuous loop plays"),
        "instrumental/no-vocal/format/motif/loop clauses",
      );

      if (variant.generated === false) {
        const provenanceEmpty = Object.entries(variant.provenance ?? {}).every(([key, value]) => key === "rights_review_status" ? value === "pending" : value === null);
        const technical = variant.technical ?? {};
        const technicalEmpty = technical.status === "pending"
          && technical.structural_status === "pending"
          && technical.acoustic_status === "pending"
          && Object.entries(technical).filter(([key]) => !["status", "structural_status", "acoustic_status"].includes(key)).every(([, value]) => value === null);
        add(`${label}-${variant.variant_id}-pending-consistency`, provenanceEmpty && variant.synthid_observed === null && technicalEmpty && humanReviewIsEmpty(variant.human_review), JSON.stringify({ provenance: variant.provenance, synthid_observed: variant.synthid_observed, technical, human_review: variant.human_review }));
      } else {
        const provenance = variant.provenance ?? {};
        const technical = variant.technical ?? {};
        add(
          `${label}-${variant.variant_id}-generated-provenance`,
          typeof provenance.displayed_model === "string"
            && provenance.displayed_model.length > 0
            && typeof provenance.generated_at === "string"
            && typeof provenance.operator_session_id === "string"
            && provenance.operator_session_id.length >= 3
            && typeof provenance.source_url === "string"
            && provenance.source_url.startsWith("https://gemini.google.com/")
            && /^[a-f0-9]{64}$/.test(provenance.download_receipt_sha256 ?? "")
            && /^[a-f0-9]{64}$/.test(provenance.screenshot_sha256 ?? "")
            && typeof provenance.rights_basis_url === "string"
            && provenance.rights_basis_url.startsWith("https://")
            && ["pending", "reviewed"].includes(provenance.rights_review_status)
            && typeof technical.source_file === "string"
            && technical.bytes > 0
            && /^[a-f0-9]{64}$/.test(technical.sha256 ?? ""),
          JSON.stringify({ provenance, source_file: technical.source_file }),
        );
        add(
          `${label}-${variant.variant_id}-technical-contract`,
          technical.status !== "passed"
            || (technical.structural_status === "passed"
              && technical.acoustic_status === "passed"
              && technical.duration_seconds >= 75
              && technical.duration_seconds <= 135
              && technical.sample_rate_hz === 44100
              && technical.channels === 2
              && technical.average_bitrate_kbps >= 192),
          JSON.stringify(technical),
        );
        add(`${label}-${variant.variant_id}-human-not-forged`, humanReviewIsEmpty(variant.human_review) || (technical.status === "passed" && humanReviewIsAttributable(variant.human_review)), JSON.stringify({ technical: technical.status, human_review: variant.human_review }));
      }
    }

    add(`${label}-regen-bound`, slot.regeneration?.maximum_additional_pairs === 1 && [0, 1].includes(slot.regeneration?.used_pairs) && (slot.regeneration?.variants?.length ?? 0) <= 2, JSON.stringify(slot.regeneration));
    let selectionValid = slot.decision === "pending"
      ? slot.selected_master === null
      : ["regen", "failed_closed"].includes(slot.decision)
        ? slot.selected_master === null
        : false;
    if (["keep_baseline", "promote_a", "promote_b"].includes(slot.decision) && slot.selected_master) {
      const selected = slot.selected_master;
      const expectedSource = slot.decision === "keep_baseline" ? "baseline" : slot.decision === "promote_a" ? "A" : "B";
      const evidenceBound = (manifest.human_state?.review_export_hashes ?? []).includes(selected.review_export_sha256)
        && (manifest.human_state?.evidence_ids ?? []).includes(selected.evidence_id);
      if (expectedSource === "baseline") {
        const baselinePath = path.resolve(root, ...String(selected.repo_file).split("/"));
        const baselineBytesForSelection = fs.existsSync(baselinePath) ? fs.readFileSync(baselinePath) : null;
        selectionValid = selected.source === "baseline"
          && selected.repo_file === slot.baseline.file
          && slot.baseline.technical_status === "passed"
          && slot.baseline.rights_review_status === "reviewed"
          && Boolean(baselineBytesForSelection)
          && selected.bytes === baselineBytesForSelection?.length
          && selected.sha256 === (baselineBytesForSelection ? sha256(baselineBytesForSelection) : null)
          && evidenceBound;
      } else {
        const variant = variants.find((item) => item.variant_id === expectedSource);
        const selectedRoot = path.resolve(root, ...manifest.storage.selected_repo_root.split("/"));
        const selectedPath = path.resolve(root, ...String(selected.repo_file).split("/"));
        const selectedBytes = within(selectedRoot, selectedPath) && fs.existsSync(selectedPath) ? fs.readFileSync(selectedPath) : null;
        selectionValid = selected.source === expectedSource
          && variant?.technical?.status === "passed"
          && variant?.provenance?.rights_review_status === "reviewed"
          && variant?.synthid_observed === true
          && /^[a-f0-9]{64}$/.test(variant?.synthid_evidence_sha256 ?? "")
          && humanReviewIsApproved(variant?.human_review)
          && Boolean(selectedBytes)
          && selected.bytes === selectedBytes?.length
          && selected.sha256 === (selectedBytes ? sha256(selectedBytes) : null)
          && selected.sha256 === variant?.technical?.sha256
          && evidenceBound;
      }
      const runtimeMappingStateValid = (selected.runtime_mapping_applied === false && selected.runtime_mapping_hash === null)
        || (selected.runtime_mapping_applied === true && /^[a-f0-9]{64}$/u.test(selected.runtime_mapping_hash ?? ""));
      selectionValid = selectionValid && runtimeMappingStateValid;
    }
    slotSelectionValidity.push(selectionValid);
    add(`${label}-decision-consistency`, selectionValid, JSON.stringify({ decision: slot.decision, selected_master: slot.selected_master }));
  }

  add("prompt-hashes-unique", promptHashes.length === 16 && new Set(promptHashes).size === 16, `${new Set(promptHashes).size}/${promptHashes.length}`);
  const laterGenerated = (manifest.slots ?? []).slice(1).some((slot) => slot.variants?.some((variant) => variant.generated));
  const canaryClosed = manifest.slots?.[0]?.decision !== "pending" && slotSelectionValidity[0] === true;
  add("canary-before-batch", !laterGenerated || canaryClosed, JSON.stringify({ laterGenerated, bgm01Decision: manifest.slots?.[0]?.decision, selected: Boolean(manifest.slots?.[0]?.selected_master) }));

  const acceptedSlots = (manifest.slots ?? []).filter((slot, index) => slotSelectionValidity[index] === true && slot.selected_master !== null && ["keep_baseline", "promote_a", "promote_b"].includes(slot.decision)).length;
  add(
    "human-summary-consistent",
    manifest.human_state?.accepted_slot_count === acceptedSlots
      && (manifest.human_state?.review_export_hashes ?? []).length === acceptedSlots
      && (manifest.human_state?.evidence_ids ?? []).length === acceptedSlots
      && (manifest.human_state?.full_length_listening_complete !== true || (acceptedSlots === 8 && typeof manifest.human_state?.reviewer_id === "string")),
    `${manifest.human_state?.accepted_slot_count}/${acceptedSlots}`,
  );
  add("candidate-never-release-go", manifest.release_go_allowed === false, String(manifest.release_go_allowed));
  return { pass: checks.every((check) => check.pass), checks };
}

const schema = JSON.parse(fs.readFileSync(schemaPath, "utf8"));
const sourceManifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const negativeIndex = process.argv.indexOf("--negative");
const negative = negativeIndex >= 0 ? process.argv[negativeIndex + 1] : null;
const manifest = clone(sourceManifest);

function seedBaselineSelection(candidateManifest) {
  const slot = candidateManifest.slots[0];
  const reviewHash = "a".repeat(64);
  const evidenceId = "P1-BGM-BGM01-TEST-EVIDENCE";
  slot.baseline.technical_status = "passed";
  slot.baseline.rights_review_status = "reviewed";
  slot.decision = "keep_baseline";
  slot.selected_master = {
    source: "baseline",
    repo_file: slot.baseline.file,
    bytes: slot.baseline.bytes,
    sha256: slot.baseline.sha256,
    reviewer_id: "P1-HUMAN-TEST-001",
    accepted_at: "2026-08-06T00:00:00.000Z",
    evidence_id: evidenceId,
    review_export_sha256: reviewHash,
    runtime_mapping_applied: false,
    runtime_mapping_hash: null,
  };
  candidateManifest.human_state.accepted_slot_count = 1;
  candidateManifest.human_state.review_export_hashes = [reviewHash];
  candidateManifest.human_state.evidence_ids = [evidenceId];
}

if (negative === "baseline-hash") manifest.slots[0].baseline.sha256 = "0".repeat(64);
else if (negative === "prompt-hash") manifest.slots[0].variants[0].prompt_sha256 = "0".repeat(64);
else if (negative === "false-human") manifest.slots[0].variants[0].human_review.full_length_listened = true;
else if (negative === "slot-count") manifest.slots.pop();
else if (negative === "duplicate-slot") manifest.slots[1] = clone(manifest.slots[0]);
else if (negative === "p2-p4-drift") manifest.p2_p4_music_contract_sha256 = "0".repeat(64);
else if (negative === "path-escape") manifest.slots[0].variants[0].raw_relative_path = "../escape.mp3";
else if (negative === "api-fallback") manifest.provider.api_fallback_allowed = true;
else if (negative === "baseline-keep-when-failed") {
  seedBaselineSelection(manifest);
  manifest.slots[0].baseline.technical_status = "failed";
}
else if (negative === "selected-master-hash") {
  seedBaselineSelection(manifest);
  manifest.slots[0].selected_master.sha256 = "0".repeat(64);
}
else if (negative === "selected-master-source") {
  seedBaselineSelection(manifest);
  manifest.slots[0].selected_master.source = "A";
}
else if (negative === "selection-evidence-unbound") {
  seedBaselineSelection(manifest);
  manifest.human_state.review_export_hashes = [];
}
else if (negative !== null) throw new Error(`Unknown negative case: ${negative}`);

const result = validateManifest(manifest, schema);
if (negative !== null) {
  const rejected = !result.pass;
  console.log(JSON.stringify({ pass: rejected, mode: "negative", case: negative, mutation_rejected: rejected, failing_checks: result.checks.filter((check) => !check.pass) }, null, 2));
  process.exit(rejected ? 0 : 1);
}

const report = {
  schema: "donggrol.apr031.part1_lyria_bgm_kit_audit.v1",
  generated_at: new Date().toISOString(),
  pass: result.pass,
  manifest: path.relative(root, manifestPath).replaceAll("\\", "/"),
  checks_passed: result.checks.filter((check) => check.pass).length,
  checks_total: result.checks.length,
  generated_candidates: sourceManifest.slots.flatMap((slot) => slot.variants).filter((variant) => variant.generated).length,
  human_accepted_slots: sourceManifest.human_state.accepted_slot_count,
  release_go_allowed: false,
  checks: result.checks,
};
const failed = result.checks.filter((check) => !check.pass);
const markdown = [
  "# APR-031 P1 Lyria BGM Kit Audit",
  "",
  `- result: **${report.pass ? "PASS" : "FAIL"}**`,
  `- checks: ${report.checks_passed}/${report.checks_total}`,
  `- generated candidates: ${report.generated_candidates}/16`,
  `- human accepted slots: ${report.human_accepted_slots}/8`,
  "- release GO: false (candidate generation is never release evidence)",
  "",
  "## Failed checks",
  "",
  ...(failed.length > 0 ? failed.map((check) => `- ${check.id}: ${check.detail}`) : ["- none"]),
  "",
].join("\n");
fs.mkdirSync(path.dirname(reportJsonPath), { recursive: true });
fs.writeFileSync(reportJsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
fs.writeFileSync(reportMdPath, markdown, "utf8");
console.log(JSON.stringify(report, null, 2));
process.exit(report.pass ? 0 : 1);
