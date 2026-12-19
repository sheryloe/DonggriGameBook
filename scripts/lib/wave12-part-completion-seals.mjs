import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { currentAcceptedEvidenceAudit } from "../part2-4-accountable-evidence-v2.mjs";
import { validateStoredP1LyriaEvidence } from "./apr031-p1-lyria-stored-evidence.mjs";

export const PART_RANGES = {
  P1: [1, 5],
  P2: [6, 10],
  P3: [11, 15],
  P4: [16, 20],
};

export const SEAL_STATES = ["draft", "bundle_eligible", "sealed"];
const EXPECTED_VOICE = { P1: 14, P2: 12, P3: 11, P4: 17 };
const EXPECTED_SCENE_VOICE = { P1: 0, P2: 12, P3: 0, P4: 0 };
const EXPECTED_BGM = { P2: 7, P3: 5, P4: 12 };
const BUNDLE_ROOT =
  "F:\\DonggriPlatform_Asset\\staging\\DonggrolGameBook\\qa-bundles";

export function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, stable(value[key])]),
    );
  }
  return value;
}

export function sha(value) {
  const input =
    typeof value === "string" || Buffer.isBuffer(value)
      ? value
      : JSON.stringify(stable(value));
  return createHash("sha256").update(input).digest("hex");
}

function readJson(filePath, fallback = null) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function descriptor(root, filePath) {
  const bytes = fs.readFileSync(filePath);
  return {
    path: path.relative(root, filePath).replaceAll(path.sep, "/"),
    bytes: bytes.byteLength,
    sha256: sha(bytes),
  };
}

function projectionDescriptor(root, filePath, partId, value) {
  const bytes = Buffer.from(JSON.stringify(stable(value)), "utf8");
  return {
    path: `${path.relative(root, filePath).replaceAll(path.sep, "/")}#${partId}-projection`,
    bytes: bytes.byteLength,
    sha256: sha(bytes),
  };
}

function recursiveDescriptors(root, relativeRoots) {
  const files = [];
  const visit = (absolute) => {
    if (!fs.existsSync(absolute)) return;
    for (const entry of fs.readdirSync(absolute, { withFileTypes: true })) {
      const child = path.join(absolute, entry.name);
      if (entry.isSymbolicLink()) throw new Error(`Runtime source symlink is forbidden in seal fingerprint: ${child}`);
      if (entry.isDirectory()) visit(child);
      else if (entry.isFile()) files.push(child);
    }
  };
  for (const relative of relativeRoots) {
    const absolute = path.resolve(root, ...relative.split("/"));
    if (fs.existsSync(absolute) && fs.statSync(absolute).isFile()) files.push(absolute);
    else visit(absolute);
  }
  return [...new Set(files)].sort((a, b) => a.localeCompare(b)).map((file) => descriptor(root, file));
}

function isInside(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return relative !== ""
    && relative !== ".."
    && !relative.startsWith(`..${path.sep}`)
    && !path.isAbsolute(relative);
}

function p1LyriaBgmBinding(root) {
  const manifestPath = path.join(root, "Music Making", "P1", "manifest.json");
  const runtimeMappingPath = path.join(root, "apps", "part1", "src", "utils", "bgm.ts");
  const manifest = readJson(manifestPath, {});
  const mappingSource = fs.existsSync(runtimeMappingPath)
    ? fs.readFileSync(runtimeMappingPath, "utf8")
    : "";
  const expectedIds = Array.from({ length: 8 }, (_, index) => `bgm${String(index + 1).padStart(2, "0")}`);
  const publicRoot = path.resolve(root, "public");
  const selectedFiles = [];
  const selectedEvidenceFiles = [];
  const selections = [];

  for (const runtimeId of expectedIds) {
    const slot = (manifest.slots ?? []).find((row) => row.runtime_id === runtimeId);
    const selected = slot?.selected_master ?? null;
    const expectedSource = slot?.decision === "keep_baseline"
      ? "baseline"
      : slot?.decision === "promote_a"
        ? "A"
        : slot?.decision === "promote_b"
          ? "B"
          : null;
    const selectedPath = typeof selected?.repo_file === "string"
      ? path.resolve(root, ...selected.repo_file.split("/"))
      : null;
    const selectedInsidePublic = Boolean(selectedPath) && isInside(publicRoot, selectedPath);
    const selectedDescriptor = selectedInsidePublic && fs.existsSync(selectedPath) && fs.statSync(selectedPath).isFile()
      ? descriptor(root, selectedPath)
      : null;
    if (selectedDescriptor) selectedFiles.push(selectedDescriptor);

    const evidenceBound = typeof selected?.review_export_sha256 === "string"
      && (manifest.human_state?.review_export_hashes ?? []).includes(selected.review_export_sha256)
      && typeof selected?.evidence_id === "string"
      && (manifest.human_state?.evidence_ids ?? []).includes(selected.evidence_id);
    let sourceApproved = false;
    const storedEvidence = selected ? validateStoredP1LyriaEvidence(root, manifest, slot) : { pass: false, descriptors: [], reason: "selected_master_missing" };
    if (storedEvidence.pass) selectedEvidenceFiles.push(...storedEvidence.descriptors);
    if (expectedSource === "baseline") {
      sourceApproved = slot?.baseline?.technical_status === "passed"
        && slot?.baseline?.rights_review_status === "reviewed";
    } else if (expectedSource === "A" || expectedSource === "B") {
      const variant = (slot?.variants ?? []).find((row) => row.variant_id === expectedSource);
      sourceApproved = variant?.generated === true
        && variant?.technical?.status === "passed"
        && variant?.provenance?.rights_review_status === "reviewed"
        && variant?.synthid_observed === true
        && /^[a-f0-9]{64}$/u.test(String(variant?.synthid_evidence_sha256 ?? ""))
        && variant?.human_review?.full_length_listened === true
        && variant?.human_review?.loop_three_cycle_pass === true
        && variant?.human_review?.scene_fit_pass === true
        && variant?.human_review?.tts_masking_pass === true
        && variant?.human_review?.decision === "approved"
        && variant?.human_review?.critical_defect_count === 0
        && variant?.human_review?.review_export_sha256 === selected?.review_export_sha256
        && variant?.human_review?.evidence_id === selected?.evidence_id;
    }

    const identityValid = selected?.source === expectedSource
      && Boolean(selectedDescriptor)
      && selected?.bytes === selectedDescriptor?.bytes
      && selected?.sha256 === selectedDescriptor?.sha256
      && evidenceBound
      && storedEvidence.pass
      && sourceApproved;
    const mappingMatch = new RegExp(`${runtimeId}:\\s*\\{[\\s\\S]*?src:\\s*\"([^\"]+)\"`, "u").exec(mappingSource);
    const expectedRuntimeSrc = typeof selected?.repo_file === "string"
      ? `/${selected.repo_file.replace(/^public\//u, "")}`
      : null;
    selections.push({
      runtime_id: runtimeId,
      decision: slot?.decision ?? null,
      source: selected?.source ?? null,
      repo_file: selected?.repo_file ?? null,
      bytes: selectedDescriptor?.bytes ?? null,
      sha256: selectedDescriptor?.sha256 ?? null,
      review_export_sha256: selected?.review_export_sha256 ?? null,
      evidence_id: selected?.evidence_id ?? null,
      evidence_current: storedEvidence.pass,
      evidence_error: storedEvidence.reason,
      selection_valid: identityValid,
      runtime_src: mappingMatch?.[1] ?? null,
      expected_runtime_src: expectedRuntimeSrc,
      runtime_mapping_valid: identityValid
        && mappingMatch?.[1] === expectedRuntimeSrc
        && selected?.runtime_mapping_applied === true
        && selected?.runtime_mapping_hash === descriptor(root, runtimeMappingPath).sha256,
    });
  }

  const reviewHashes = [...new Set(selections.map((row) => row.review_export_sha256).filter(Boolean))].sort();
  const evidenceIds = [...new Set(selections.map((row) => row.evidence_id).filter(Boolean))].sort();
  const manifestReady = manifest.schema === "donggrol.part1.lyria_bgm_candidate.v1"
    && manifest.part_id === "P1"
    && manifest.slots?.length === 8
    && selections.every((row) => row.selection_valid)
    && manifest.human_state?.full_length_listening_complete === true
    && manifest.human_state?.accepted_slot_count === 8
    && reviewHashes.length === 8
    && evidenceIds.length === 8
    && manifest.release_go_allowed === false;
  const runtimeMappingReady = manifestReady && selections.every((row) => row.runtime_mapping_valid);
  const manifestDescriptor = fs.existsSync(manifestPath) ? descriptor(root, manifestPath) : null;
  const runtimeMappingDescriptor = fs.existsSync(runtimeMappingPath) ? descriptor(root, runtimeMappingPath) : null;

  return {
    manifest_ready: manifestReady,
    runtime_mapping_ready: runtimeMappingReady,
    accepted_slots: selections.filter((row) => row.selection_valid).length,
    review_export_hashes: reviewHashes,
    evidence_ids: evidenceIds,
    selections,
    manifest_descriptor: manifestDescriptor,
    runtime_mapping_descriptor: runtimeMappingDescriptor,
    selected_file_descriptors: [...new Map(selectedFiles.map((row) => [row.path, row])).values()].sort((left, right) => left.path.localeCompare(right.path)),
    selected_evidence_descriptors: [...new Map(selectedEvidenceFiles.map((row) => [row.path, row])).values()].sort((left, right) => left.path.localeCompare(right.path)),
  };
}

function p1VoiceFileBinding(root, voiceRows) {
  const publicRoot = path.resolve(root, "public");
  const files = [];
  const rows = voiceRows.map((row) => {
    const runtimePath = String(row.runtime_path ?? "").replace(/^\/+/, "");
    const absolute = runtimePath ? path.resolve(publicRoot, ...runtimePath.split("/")) : null;
    const insidePublic = Boolean(absolute) && isInside(publicRoot, absolute);
    const fileDescriptor = insidePublic && fs.existsSync(absolute) && fs.statSync(absolute).isFile()
      ? descriptor(root, absolute)
      : null;
    const valid = row.generated === true
      && Boolean(fileDescriptor)
      && row.technical_file?.bytes === fileDescriptor?.bytes
      && row.technical_file?.sha256 === fileDescriptor?.sha256;
    if (fileDescriptor) files.push(fileDescriptor);
    return { anchor_id: row.anchor_id ?? null, valid };
  });
  return {
    ready: voiceRows.length === EXPECTED_VOICE.P1 && rows.every((row) => row.valid),
    rows,
    file_descriptors: [...new Map(files.map((row) => [row.path, row])).values()].sort((left, right) => left.path.localeCompare(right.path)),
  };
}

function latestApr030MobileEvidence(root) {
  const outputRoot = path.join(
    root,
    "output",
    "apr029-p1-toss-readback-mobile",
  );
  if (!fs.existsSync(outputRoot)) return null;
  const candidates = [];
  for (const entry of fs.readdirSync(outputRoot, { withFileTypes: true })) {
    if (
      !entry.isDirectory() ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z$/u.test(entry.name)
    ) {
      continue;
    }
    const summaryPath = path.join(outputRoot, entry.name, "summary.json");
    const candidate = {
      attemptId: entry.name,
      path: path.relative(root, summaryPath).replaceAll(path.sep, "/"),
      pass: false,
    };
    try {
      const summary = readJson(summaryPath, {});
      candidate.pass = summary.pass === true;
    } catch {
      // The newest incomplete attempt must fail closed instead of reusing old evidence.
    }
    candidates.push(candidate);
  }
  candidates.sort((left, right) =>
    right.attemptId.localeCompare(left.attemptId),
  );
  return candidates[0] ?? null;
}

function apr030AtmosphereAuthority(root) {
  const evaluationPath = path.join(
    root,
    "docs",
    "ops",
    "APR030_ATMOSPHERE_TECHNICAL_SELF_EVALUATION.json",
  );
  if (!fs.existsSync(evaluationPath)) {
    return { pass: false, reason: "apr030_evaluation_missing" };
  }
  const evaluation = readJson(evaluationPath, {});
  const sourceRows = (evaluation.source_fingerprint?.files ?? []).filter(
    (row) => row.path !== "docs/ops/PART1_4_COMPLETION_SEALS.json",
  );
  const currentRows = [];
  let sourcesCurrent = sourceRows.length >= 36;
  for (const expected of sourceRows) {
    const absolute = path.resolve(root, String(expected.path ?? ""));
    const relative = path.relative(root, absolute);
    if (
      relative === ".." ||
      relative.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relative) ||
      !fs.existsSync(absolute) ||
      !fs.statSync(absolute).isFile()
    ) {
      sourcesCurrent = false;
      continue;
    }
    const current = descriptor(root, absolute);
    currentRows.push(current);
    if (
      current.bytes !== expected.bytes ||
      current.sha256 !== expected.sha256
    ) {
      sourcesCurrent = false;
    }
  }
  const reportedMobilePath =
    evaluation.automated_play_surface?.toss_automated_evidence_path ?? null;
  const latestMobileEvidence = latestApr030MobileEvidence(root);
  const latestMobilePath = latestMobileEvidence?.path ?? null;
  const pass =
    evaluation.schema === "donggrol.apr030.technical_self_evaluation.v7" &&
    evaluation.technical_pass === true &&
    evaluation.release_pass === false &&
    Number(evaluation.atmosphere?.score_1000 ?? 0) >= 950 &&
    evaluation.atmosphere?.release_contribution === 0 &&
    evaluation.automated_play_surface?.toss_360_390_430_ad_stress === true &&
    evaluation.automated_play_surface
      ?.toss_automated_evidence_source_current === true &&
    evaluation.automated_play_surface?.toss_automated_screenshots_current ===
      true &&
    latestMobileEvidence?.pass === true &&
    reportedMobilePath === latestMobilePath &&
    sourcesCurrent;
  return {
    pass,
    reason: pass ? null : "apr030_evaluation_not_current",
    schema: evaluation.schema ?? null,
    technical_pass: evaluation.technical_pass === true,
    release_pass: evaluation.release_pass === true,
    score_1000: Number(evaluation.atmosphere?.score_1000 ?? 0),
    dimensions: evaluation.atmosphere?.dimensions ?? null,
    facts: {
      profiles_20: evaluation.atmosphere?.facts?.profiles_20 === true,
      shared_neutral_cues_suppressed:
        evaluation.atmosphere?.facts?.shared_neutral_cues_suppressed === true,
      audio_failure_propagates_to_recovery:
        evaluation.atmosphere?.facts?.audio_failure_propagates_to_recovery ===
        true,
      audio_retry_recovers_last_error:
        evaluation.atmosphere?.facts?.audio_retry_recovers_last_error === true,
      toss_mobile_geometry_current:
        evaluation.atmosphere?.facts?.toss_mobile_geometry_current === true,
    },
    mobile_evidence_path: reportedMobilePath,
    latest_mobile_evidence_path: latestMobilePath,
    latest_mobile_evidence_pass: latestMobileEvidence?.pass === true,
    source_files: currentRows,
  };
}

function chapterIds(partId) {
  const [first, last] = PART_RANGES[partId];
  return Array.from(
    { length: last - first + 1 },
    (_, index) => `CH${String(first + index).padStart(2, "0")}`,
  );
}

function sourceComparableRuntimeChapter(chapter, privateChapter) {
  if (!chapter) return null;
  const copy = structuredClone(chapter);
  for (const key of [
    "nodes_by_id",
    "node_order",
    "events_by_id",
    "event_order",
  ])
    delete copy[key];
  if (
    !Object.hasOwn(privateChapter ?? {}, "ending_matrix") &&
    Array.isArray(copy.ending_matrix) &&
    copy.ending_matrix.length === 0
  )
    delete copy.ending_matrix;
  return copy;
}

function partRows(rows, partId, ids) {
  return (rows ?? []).filter(
    (row) =>
      row.part_id === partId ||
      (row.parts ?? []).includes(partId) ||
      ids.includes(row.chapter_id) ||
      (row.chapters ?? []).some((chapterId) => ids.includes(chapterId)),
  );
}

function lane(proven = false, evidenceIds = []) {
  return {
    proven,
    evidence_ids: proven ? [...new Set(evidenceIds)].sort() : [],
  };
}

function p1AccountableHumanEvidence(root) {
  const pointerPath = path.join(root, "docs", "ops", "APR031_P1_ACCOUNTABLE_HUMAN_EVIDENCE_AUDIT.json");
  if (!fs.existsSync(pointerPath) || !fs.statSync(pointerPath).isFile()) return null;
  try {
    const pointerBytes = fs.readFileSync(pointerPath);
    const audit = JSON.parse(pointerBytes.toString("utf8").replace(/^\uFEFF/u, ""));
    if (audit.schema !== "donggrol.apr031.p1_accountable_human_evidence_audit.v1"
      || audit.part_id !== "P1"
      || audit.pass !== true
      || audit.accepted_for_part_seal !== true
      || audit.actual_human_sessions_attested !== true
      || audit.critical_defect_count !== 0
      || audit.release_go_allowed !== false
      || !/^[A-Za-z0-9][A-Za-z0-9._-]{11,95}$/u.test(String(audit.attempt_id ?? ""))) return null;
    const attemptRoot = path.resolve(root, "docs", "ops", "attempts", "apr031-p1-accountable-human-evidence", audit.attempt_id);
    const attemptAuditPath = path.join(attemptRoot, "audit.json");
    const operatorPath = path.join(attemptRoot, "operator-export.json");
    if (!isInside(path.resolve(root, "docs", "ops", "attempts", "apr031-p1-accountable-human-evidence"), attemptRoot)
      || !fs.existsSync(attemptAuditPath)
      || !fs.readFileSync(attemptAuditPath).equals(pointerBytes)
      || !fs.existsSync(operatorPath)
      || descriptor(root, operatorPath).sha256 !== audit.operator_export_sha256) return null;

    const bindingFiles = {
      scorecard: path.join(root, "docs", "ops", "PART1_4_950_SCORECARD_AUDIT.json"),
      campaign: path.join(root, "docs", "ops", "PART1_4_FULL_CAMPAIGN_REGRESSION.json"),
      voice: path.join(root, "public", "runtime-content", "voice-profiles.json"),
      visuals: path.join(root, "docs", "ops", "PART1_4_VISUAL_QUALITY_WORKBENCH.json"),
      media: path.join(root, "public", "runtime-content", "media-pack.json"),
      lyria: path.join(root, "Music Making", "P1", "manifest.json"),
    };
    if (Object.entries(bindingFiles).some(([key, file]) => !fs.existsSync(file) || audit.source_binding?.[`${key}_sha256`] !== descriptor(root, file).sha256)) return null;
    const laneIds = ["audio", "visual", "blind_playtest", "physical_device", "web_pwa", "toss_webview", "toss_ad_blackout", "save_restore", "hardware_back"];
    if (laneIds.some((id) => audit.human_evidence_lanes?.[id]?.proven !== true || !Array.isArray(audit.human_evidence_lanes[id].evidence_ids) || audit.human_evidence_lanes[id].evidence_ids.length === 0)) return null;
    const assets = new Map();
    const allowedRoots = [path.resolve(root, "docs", "ops", "attempts"), path.resolve("F:\\DonggriPlatform_Asset\\staging\\DonggrolGameBook"), path.resolve("E:\\DonggriPlatform_Asset\\generated-audio\\DonggrolGameBook")];
    for (const item of audit.evidence_assets ?? []) {
      const absolute = path.resolve(item.absolute_path ?? "");
      if (!/^[A-Za-z0-9][A-Za-z0-9._-]{5,95}$/u.test(String(item.evidence_id ?? ""))
        || !allowedRoots.some((allowed) => isInside(allowed, absolute))
        || !fs.existsSync(absolute)
        || !fs.statSync(absolute).isFile()) return null;
      const bytes = fs.readFileSync(absolute);
      if (bytes.byteLength !== item.bytes || sha(bytes) !== item.sha256 || assets.has(item.evidence_id)) return null;
      assets.set(item.evidence_id, item);
    }
    if (laneIds.some((id) => audit.human_evidence_lanes[id].evidence_ids.some((evidenceId) => !assets.has(evidenceId)))) return null;
    if (audit.media_counts?.bgm_full_listened !== 8 || audit.media_counts?.voice_full_listened !== 14 || audit.media_counts?.visual_exact_hash_approved !== 26) return null;
    const blind = audit.blind_sessions ?? [];
    if (blind.length !== 3
      || new Set(blind.map((row) => row.session_id)).size !== 3
      || new Set(blind.map((row) => row.tester_id)).size !== 3
      || blind.some((row) => row.duration_seconds < 600 || row.coached !== false || !assets.has(row.evidence_id))
      || new Set(blind.flatMap((row) => row.route_ids ?? [])).size < 2) return null;
    const devices = audit.device_sessions ?? [];
    const web = devices.find((row) => row.platform === "web_pwa");
    const toss = devices.find((row) => row.platform === "toss_webview");
    if (devices.length !== 2 || !web || !toss
      || devices.some((row) => row.duration_seconds < 300 || row.viewport_width < 360 || row.viewport_width > 430 || !assets.has(row.evidence_id))
      || toss.ad_blackout_pass !== true || toss.save_restore_pass !== true || toss.hardware_back_pass !== true) return null;
    return { audit, auditPath: pointerPath };
  } catch {
    return null;
  }
}

function humanEvidenceBinding(root, partId, partScore, humanSpine) {
  if (partId === "P1") {
    const accountable = p1AccountableHumanEvidence(root);
    const auditDescriptor = accountable ? descriptor(root, accountable.auditPath) : null;
    const ids = accountable ? [`P1:accountable-v1:${auditDescriptor.sha256}`] : [];
    return {
      ids,
      audit_descriptor: auditDescriptor,
      lanes: accountable?.audit.human_evidence_lanes ?? {
        audio: lane(false), visual: lane(false), blind_playtest: lane(false), physical_device: lane(false),
        web_pwa: lane(false), toss_webview: lane(false), toss_ad_blackout: lane(false), save_restore: lane(false), hardware_back: lane(false),
      },
    };
  }

  const accountable = currentAcceptedEvidenceAudit(root, partId);
  if (accountable) {
    const auditDescriptor = descriptor(root, accountable.auditPath);
    return {
      ids: [`${partId}:accountable-v2:${auditDescriptor.sha256}`],
      audit_descriptor: auditDescriptor,
      lanes: accountable.audit.human_evidence_lanes,
    };
  }

  const accepted = (humanSpine.accepted_imports ?? []).find(
    (row) => row.part_id === partId,
  );
  const acceptedPath = path.join(
    root,
    "docs",
    "ops",
    `${partId.replace("P", "PART")}_HUMAN_EVIDENCE_IMPORT_AUDIT.json`,
  );
  const imported = readJson(acceptedPath, {});
  const legacyAccepted =
    accepted?.present === true &&
    accepted?.valid === true &&
    fs.existsSync(acceptedPath) &&
    imported.pass === true &&
    imported.accepted_for_downstream_review === true &&
    imported.source_packet_fingerprint ===
      humanSpine.source_packet?.packet_fingerprint &&
    imported.release_go_allowed === false;
  return {
    ids: legacyAccepted
      ? [`${partId}:legacy-v1:${descriptor(root, acceptedPath).sha256}`]
      : [],
    audit_descriptor: legacyAccepted ? descriptor(root, acceptedPath) : null,
    lanes: {
      audio: lane(legacyAccepted),
      visual: lane(legacyAccepted),
      blind_playtest: lane(legacyAccepted),
      physical_device: lane(false),
      web_pwa: lane(false),
      toss_webview: lane(false),
      toss_ad_blackout: lane(false),
      save_restore: lane(false),
      hardware_back: lane(false),
    },
  };
}

function verifyBundle(partId, fingerprint, bundlePath, expectedHash = null) {
  if (!bundlePath)
    return {
      pass: false,
      reason: "bundle_missing",
      path: null,
      sha256: null,
      bytes: 0,
    };
  const expectedRoot = path.resolve(BUNDLE_ROOT, partId, fingerprint);
  const absolutePath = path.resolve(bundlePath);
  const relative = path.relative(expectedRoot, absolutePath);
  if (
    relative === "" ||
    relative.startsWith(`..${path.sep}`) ||
    relative === ".." ||
    path.isAbsolute(relative)
  ) {
    return {
      pass: false,
      reason: "bundle_path_outside_fingerprint_root",
      path: absolutePath,
      sha256: null,
      bytes: 0,
    };
  }
  if (!fs.existsSync(absolutePath) || !fs.statSync(absolutePath).isFile()) {
    return {
      pass: false,
      reason: "bundle_file_missing",
      path: absolutePath,
      sha256: null,
      bytes: 0,
    };
  }
  const bytes = fs.readFileSync(absolutePath);
  const actualHash = sha(bytes);
  if (expectedHash && actualHash !== expectedHash) {
    return {
      pass: false,
      reason: "bundle_hash_mismatch",
      path: absolutePath,
      sha256: actualHash,
      bytes: bytes.byteLength,
    };
  }
  return {
    pass: true,
    reason: null,
    path: absolutePath,
    sha256: actualHash,
    bytes: bytes.byteLength,
  };
}

function automaticQaProjection(
  root,
  partId,
  ids,
  partScore,
  campaign,
  atmosphereAuthority,
) {
  const ops = path.join(root, "docs", "ops");
  const typescriptPath = path.join(ops, "PART1_4_TYPESCRIPT_AUDIT.json");
  const partAuditPath =
    partId === "P1"
      ? path.join(ops, "PART1_FLOW_AUDIT.json")
      : path.join(
          ops,
          `${partId.replace("P", "PART")}_WAVE12_CLOSEOUT_AUDIT.json`,
        );
  return {
    scorecard_part: partScore,
    campaign_automatic: {
      pass: campaign.pass,
      checks: campaign.checks,
      chapter_graphs: (campaign.chapter_graphs ?? []).filter((row) =>
        ids.includes(row.chapter_id),
      ),
      ending_audits: (campaign.ending_audits ?? []).filter((row) =>
        ids.includes(row.chapter_id),
      ),
    },
    typescript_sha256: fs.existsSync(typescriptPath)
      ? descriptor(root, typescriptPath).sha256
      : null,
    part_audit_sha256: fs.existsSync(partAuditPath)
      ? descriptor(root, partAuditPath).sha256
      : null,
    apr030_atmosphere: atmosphereAuthority,
  };
}

export function buildCompletionRegistry(root, options = {}) {
  const runtime = path.join(root, "public", "runtime-content");
  const ops = path.join(root, "docs", "ops");
  const paths = {
    scorecard: path.join(ops, "PART1_4_950_SCORECARD_AUDIT.json"),
    campaign: path.join(ops, "PART1_4_FULL_CAMPAIGN_REGRESSION.json"),
    human: path.join(ops, "PART2_4_HUMAN_EVIDENCE_SPINE_AUDIT.json"),
    visuals: path.join(ops, "PART1_4_VISUAL_QUALITY_WORKBENCH.json"),
    pack: path.join(runtime, "game-content-pack.json"),
    assets: path.join(runtime, "runtime-asset-manifest.json"),
    media: path.join(runtime, "media-pack.json"),
    artOverrides: path.join(
      root,
      "packages",
      "app-runtime",
      "src",
      "assets",
      "runtimeArtOverrides.json",
    ),
    voice: path.join(runtime, "voice-profiles.json"),
    music: path.join(runtime, "music-making.json"),
    audio: path.join(runtime, "part2-4-audio-manifest.json"),
  };
  const missing = Object.values(paths).filter(
    (filePath) => !fs.existsSync(filePath),
  );
  if (missing.length > 0)
    throw new Error(`Completion seal inputs missing: ${missing.join(", ")}`);

  const scorecard = readJson(paths.scorecard);
  const campaign = readJson(paths.campaign);
  const human = readJson(paths.human);
  const visuals = readJson(paths.visuals);
  const pack = readJson(paths.pack);
  const assets = readJson(paths.assets);
  const media = readJson(paths.media);
  const artOverrides = readJson(paths.artOverrides);
  const voice = readJson(paths.voice);
  const music = readJson(paths.music);
  const audio = readJson(paths.audio);
  const atmosphereAuthority = apr030AtmosphereAuthority(root);
  const p1Lyria = p1LyriaBgmBinding(root);
  const previousByPart = new Map(
    (options.previousRegistry?.seals ?? []).map((seal) => [seal.part_id, seal]),
  );
  const runtimeChapters =
    pack.chapters && !Array.isArray(pack.chapters)
      ? pack.chapters
      : Object.fromEntries(
          (pack.chapters ?? []).map((chapter) => [
            chapter.chapter_id ?? chapter.id,
            chapter,
          ]),
        );

  const seals = Object.keys(PART_RANGES).map((partId) => {
    const ids = chapterIds(partId);
    const privatePaths = ids.map((chapterId) =>
      path.join(
        root,
        "private",
        "content",
        "data",
        "chapters",
        `${chapterId.toLowerCase()}.json`,
      ),
    );
    const absentPrivate = privatePaths.filter(
      (filePath) => !fs.existsSync(filePath),
    );
    if (absentPrivate.length > 0)
      throw new Error(`Private chapters missing: ${absentPrivate.join(", ")}`);
    const privateChapters = Object.fromEntries(
      ids.map((chapterId, index) => [chapterId, readJson(privatePaths[index])]),
    );
    const comparableRuntimeChapters = Object.fromEntries(
      ids.map((chapterId) => [
        chapterId,
        sourceComparableRuntimeChapter(
          runtimeChapters[chapterId],
          privateChapters[chapterId],
        ),
      ]),
    );
    const parity = ids.every(
      (chapterId) =>
        comparableRuntimeChapters[chapterId] &&
        sha(privateChapters[chapterId]) ===
          sha(comparableRuntimeChapters[chapterId]),
    );
    const partScore =
      (scorecard.parts ?? []).find((part) => part.part_id === partId) ?? {};
    const visualRows = partRows(visuals.items, partId, ids);
    const voiceRows = partRows(voice.anchors, partId, ids);
    const p1VoiceFiles = partId === "P1" ? p1VoiceFileBinding(root, voiceRows) : null;
    const musicRows = partRows(music.cues ?? music.tracks, partId, ids);
    const assetRows = [
      ...partRows(assets.mappings, partId, ids).map((row) => ({
        source: "mapping",
        ...row,
      })),
      ...partRows(assets.tasks, partId, ids).map((row) => ({
        source: "task",
        ...row,
      })),
      ...partRows(assets.asset_generation_queue, partId, ids).map((row) => ({
        source: "queue",
        ...row,
      })),
    ];
    const mediaRows = partRows(media.assets, partId, ids);
    const artOverrideRows = (artOverrides.mappings ?? []).filter((row) =>
      ids.includes(row.chapter_id),
    );
    const imageCandidatePath = path.join(
      ops,
      `WAVE12_${partId}_IMAGE_CANDIDATES.json`,
    );
    const imageCandidateDescriptor = fs.existsSync(imageCandidatePath)
      ? descriptor(root, imageCandidatePath)
      : null;
    const publicRoot = path.resolve(root, "public");
    const imageRelativePaths = [
      ...new Set(
        [
          ...mediaRows.map((row) => row.source_path),
          ...artOverrideRows.map(
            (row) => `public/${String(row.src ?? "").replace(/^\/+/, "")}`,
          ),
        ].filter(Boolean),
      ),
    ].sort();
    const imageFiles = imageRelativePaths.map((relativePath) => {
      const absolute = path.resolve(root, relativePath);
      const relativeToPublic = path.relative(publicRoot, absolute);
      if (
        relativeToPublic === ".." ||
        relativeToPublic.startsWith(`..${path.sep}`) ||
        path.isAbsolute(relativeToPublic)
      ) {
        throw new Error(
          `Runtime image outside public boundary: ${relativePath}`,
        );
      }
      if (!fs.existsSync(absolute) || !fs.statSync(absolute).isFile()) {
        throw new Error(`Runtime image missing: ${relativePath}`);
      }
      return descriptor(root, absolute);
    });
    const imageFileByPath = new Map(imageFiles.map((row) => [row.path, row]));
    for (const row of mediaRows) {
      const actual = imageFileByPath.get(
        String(row.source_path).replaceAll(path.sep, "/"),
      );
      if (
        !actual ||
        actual.bytes !== row.bytes ||
        actual.sha256 !== row.sha256
      ) {
        throw new Error(
          `Media-pack image bytes or SHA256 drift: ${partId}:${row.logical_id}`,
        );
      }
    }
    const audioRows =
      partId === "P1"
        ? []
        : ["bgm", "sfx", "voice", "scene_voice"].flatMap((channel) =>
            partRows(audio[channel], partId, ids).map((row) => ({
              __channel: channel,
              ...row,
            })),
          );
    const sceneVoiceRows = audioRows.filter(
      (row) => row.__channel === "scene_voice",
    );
    const humanEvidence = humanEvidenceBinding(root, partId, partScore, human);
    const evidenceIds = humanEvidence.ids;
    const score = Number(partScore.release_evidence_score ?? 0);
    const floorItems = Number(partScore.items_floor_proven ?? 0);
    const humanProjection = {
      spine_part:
        (human.parts ?? []).find((row) => row.part_id === partId) ?? null,
      accepted_import:
        (human.accepted_imports ?? []).find((row) => row.part_id === partId) ??
        null,
      evidence_ids: evidenceIds,
      evidence_lanes: humanEvidence.lanes,
    };
    const sourceFiles = [
      ...privatePaths.map((filePath) => descriptor(root, filePath)),
      projectionDescriptor(root, paths.pack, partId, comparableRuntimeChapters),
      projectionDescriptor(root, paths.assets, partId, assetRows),
      projectionDescriptor(root, paths.media, partId, mediaRows),
      projectionDescriptor(root, paths.artOverrides, partId, artOverrideRows),
      ...(imageCandidateDescriptor ? [imageCandidateDescriptor] : []),
      ...imageFiles,
      projectionDescriptor(root, paths.voice, partId, voiceRows),
      ...(p1VoiceFiles?.file_descriptors ?? []),
      projectionDescriptor(
        root,
        paths.music,
        partId,
        partId === "P1" ? [] : musicRows,
      ),
      ...(partId === "P1" && p1Lyria.manifest_descriptor
        ? [p1Lyria.manifest_descriptor]
        : []),
      ...(partId === "P1" && p1Lyria.runtime_mapping_descriptor
        ? [p1Lyria.runtime_mapping_descriptor]
        : []),
      ...(partId === "P1" ? p1Lyria.selected_file_descriptors : []),
      ...(partId === "P1" ? p1Lyria.selected_evidence_descriptors : []),
      projectionDescriptor(root, paths.audio, partId, audioRows),
      projectionDescriptor(root, paths.scorecard, partId, partScore),
      projectionDescriptor(root, paths.human, partId, humanProjection),
      ...(humanEvidence.audit_descriptor
        ? [humanEvidence.audit_descriptor]
        : []),
      projectionDescriptor(root, paths.visuals, partId, visualRows),
      ...(partId === "P1" ? recursiveDescriptors(root, [
        "apps/part1/src",
        "apps/toss/src",
        "packages/app-runtime/src",
        "apps/toss/build.mjs",
        "apps/toss/toss-build-contract.mjs",
        "apps/part1/package.json",
        "apps/toss/package.json",
        "package.json",
        "package-lock.json",
      ]) : []),
    ];
    const sourceFingerprint = {
      algorithm: "sha256-stable-path-content-v1",
      sha256: sha(sourceFiles),
      files: sourceFiles,
    };
    const blockers = [];

    if (!parity) blockers.push("private_runtime_content_parity_pending");
    if (floorItems !== 20) blockers.push(`items_48_plus:${floorItems}/20`);
    if (score < 950) blockers.push(`release_score:${score}/950`);
    if (evidenceIds.length === 0) blockers.push("human_evidence_pending");
    if (campaign.pass !== true) blockers.push("campaign_regression_pending");
    if (atmosphereAuthority.pass !== true)
      blockers.push("apr030_atmosphere_automatic_qa_pending");
    if (
      visualRows.length === 0 ||
      visualRows.some((row) => row.replacement_required === true)
    )
      blockers.push("visual_replacement_pending");
    if (
      visualRows.length === 0 ||
      visualRows.some((row) => row.human_visual_quality_proven !== true) ||
      mediaRows.length === 0 ||
      mediaRows.some((row) => row.human_visual_approval !== true)
    )
      blockers.push("visual_human_acceptance_pending");
    if (
      voiceRows.length !== EXPECTED_VOICE[partId] ||
      voiceRows.some((row) => row.generated !== true) ||
      (partId === "P1" && p1VoiceFiles?.ready !== true)
    )
      blockers.push("voice_generation_pending");
    if (
      voiceRows.length !== EXPECTED_VOICE[partId] ||
      voiceRows.some((row) => row.human_listening_approved !== true)
    )
      blockers.push("voice_listening_pending");
    if (
      voiceRows.length !== EXPECTED_VOICE[partId] ||
      voiceRows.some((row) => row.casting_approved !== true)
    )
      blockers.push("voice_casting_pending");
    if (
      voiceRows.length !== EXPECTED_VOICE[partId] ||
      voiceRows.some((row) => row.release_approved !== true)
    )
      blockers.push("voice_release_approval_pending");
    if (
      sceneVoiceRows.length !== EXPECTED_SCENE_VOICE[partId] ||
      sceneVoiceRows.some((row) => row.generated !== true)
    )
      blockers.push("scene_voice_generation_pending");
    if (
      sceneVoiceRows.length !== EXPECTED_SCENE_VOICE[partId] ||
      sceneVoiceRows.some((row) => row.human_listening_approved !== true)
    )
      blockers.push("scene_voice_listening_pending");
    if (
      sceneVoiceRows.length !== EXPECTED_SCENE_VOICE[partId] ||
      sceneVoiceRows.some((row) => row.casting_approved !== true)
    )
      blockers.push("scene_voice_casting_pending");
    if (
      sceneVoiceRows.length !== EXPECTED_SCENE_VOICE[partId] ||
      sceneVoiceRows.some((row) => row.release_approved !== true)
    )
      blockers.push("scene_voice_release_approval_pending");
    if (partId === "P1") {
      if (p1Lyria.manifest_ready !== true)
        blockers.push(`p1_lyria_bgm_selection_pending:${p1Lyria.accepted_slots}/8`);
      if (p1Lyria.manifest_ready === true && p1Lyria.runtime_mapping_ready !== true)
        blockers.push("p1_lyria_bgm_runtime_mapping_pending");
      const bgmItems = (partScore.items ?? []).filter((item) =>
        ["950-11", "950-12"].includes(item.id),
      );
      if (
        bgmItems.length !== 2 ||
        bgmItems.some((item) => item.floor_proven !== true)
      )
        blockers.push("bgm_listening_pending");
    } else {
      if (
        musicRows.length !== EXPECTED_BGM[partId] ||
        musicRows.some(
          (row) =>
            row.production_state !== "accepted" ||
            !/^[a-f0-9]{64}$/u.test(String(row.sha256 ?? "")),
        )
      ) {
        blockers.push("bgm_generation_pending");
      }
      if (
        musicRows.length !== EXPECTED_BGM[partId] ||
        musicRows.some((row) => row.human_listening_approved !== true)
      )
        blockers.push("bgm_listening_pending");
      if (music.release_approved !== true)
        blockers.push("bgm_release_approval_pending");
    }

    const uniqueBlockers = [...new Set(blockers)];
    let sealState = "draft";
    let bundlePath = null;
    let bundleHash = null;
    let bundleBytes = 0;
    let goStatus = "NO_GO";
    let finalBlockers = uniqueBlockers;

    if (uniqueBlockers.length === 0) {
      const previous = previousByPart.get(partId);
      const override =
        options.bundleOverride?.part_id === partId
          ? options.bundleOverride
          : null;
      const candidatePath =
        override?.bundle_path ??
        (previous?.seal_state === "sealed" ? previous.bundle_path : null);
      const candidateHash =
        override?.bundle_hash ??
        (previous?.seal_state === "sealed" ? previous.bundle_hash : null);
      const verification = verifyBundle(
        partId,
        sourceFingerprint.sha256,
        candidatePath,
        candidateHash,
      );
      if (verification.pass) {
        sealState = "sealed";
        bundlePath = verification.path;
        bundleHash = verification.sha256;
        bundleBytes = verification.bytes;
        goStatus = "GO";
        finalBlockers = [];
      } else {
        sealState = "bundle_eligible";
        finalBlockers = ["web_qa_bundle_pending"];
      }
    }

    return {
      schema: "donggrol.part_completion_seal.v1",
      generated_at: new Date().toISOString(),
      seal_state: sealState,
      part_id: partId,
      chapter_range: [ids[0], ids.at(-1)],
      source_fingerprint: sourceFingerprint,
      manifest_hashes: {
        content: sha({
          private: privateChapters,
          runtime: comparableRuntimeChapters,
        }),
        image: sha({
          visual: visualRows,
          runtime_assets: assetRows,
          media_assets: mediaRows,
          runtime_art_overrides: artOverrideRows,
          candidate_manifest: imageCandidateDescriptor,
          files: imageFiles,
        }),
        voice: sha({
          profiles: voiceRows,
          runtime: audioRows.filter((row) =>
            ["voice", "scene_voice"].includes(row.__channel),
          ),
        }),
        bgm: sha(
          partId === "P1"
            ? {
                lyria_candidate_manifest: p1Lyria.manifest_descriptor,
                selected_masters: p1Lyria.selections,
                selected_master_files: p1Lyria.selected_file_descriptors,
                selected_evidence_files: p1Lyria.selected_evidence_descriptors,
                review_export_hashes: p1Lyria.review_export_hashes,
                evidence_ids: p1Lyria.evidence_ids,
                runtime_mapping: p1Lyria.runtime_mapping_descriptor,
                manifest_ready: p1Lyria.manifest_ready,
                runtime_mapping_ready: p1Lyria.runtime_mapping_ready,
                score_items: (partScore.items ?? []).filter((item) =>
                  ["950-11", "950-12"].includes(item.id),
                ),
              }
            : {
                music: musicRows,
                runtime: audioRows.filter((row) => row.__channel === "bgm"),
              },
        ),
      },
      automatic_qa_hash: sha(
        automaticQaProjection(
          root,
          partId,
          ids,
          partScore,
          campaign,
          atmosphereAuthority,
        ),
      ),
      human_evidence_ids: evidenceIds,
      human_evidence_lanes: humanEvidence.lanes,
      score_950: score,
      items_48_plus: floorItems,
      bundle_path: bundlePath,
      bundle_hash: bundleHash,
      bundle_bytes: bundleBytes,
      go_status: goStatus,
      blockers: finalBlockers,
    };
  });

  const campaign970 = campaign.campaign_970_proven === true;
  const terminalParts = seals
    .filter((seal) => seal.seal_state === "sealed")
    .map((seal) => seal.part_id);
  const finalAitBlockers = [
    ...seals
      .filter((seal) => seal.seal_state !== "sealed")
      .map((seal) => `${seal.part_id}_not_sealed`),
    ...(campaign970 ? [] : ["campaign_970_pending"]),
  ];
  return {
    schema: "donggrol.part_completion_seal_registry.v1",
    generated_at: new Date().toISOString(),
    seal_mode: "three_state_guarded",
    pass:
      seals.length === 4 &&
      seals.every((seal) => SEAL_STATES.includes(seal.seal_state)),
    terminal_parts: terminalParts,
    bundle_generation_allowed_parts: seals
      .filter((seal) => seal.seal_state === "bundle_eligible")
      .map((seal) => seal.part_id),
    campaign_970_proven: campaign970,
    final_ait_blockers: finalAitBlockers,
    integrated_ait_generation_allowed: finalAitBlockers.length === 0,
    seals,
  };
}

export function buildDraftRegistry(root) {
  return buildCompletionRegistry(root);
}

export function comparableRegistry(registry) {
  const copy = structuredClone(registry);
  delete copy.generated_at;
  for (const seal of copy.seals ?? []) delete seal.generated_at;
  return stable(copy);
}

export function bundleRootFor(partId, fingerprint) {
  return path.resolve(BUNDLE_ROOT, partId, fingerprint);
}
