import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const targetPath = path.join(root, "scripts", "lib", "part2-4-release-score-promotion.mjs");
const expectedSha256 = "4a42f485880ad4cc9a30a77a2bf854270f4fd7764a66d4d4a4e3616bc35c9e73";
const apply = process.argv.includes("--apply");

function sha256(bytes) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

function replaceOnce(source, before, after, label) {
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) {
    throw new Error(`${label}: expected exactly one source anchor`);
  }
  return `${source.slice(0, first)}${after}${source.slice(first + before.length)}`;
}

const beforeBytes = fs.readFileSync(targetPath);
const beforeSha256 = sha256(beforeBytes);
if (beforeSha256 !== expectedSha256) throw new Error(`frozen SHA drift: ${beforeSha256}`);

let next = beforeBytes.toString("utf8");
next = replaceOnce(
  next,
  `const REQUIRED_LANES = [
  "audio", "visual", "blind_playtest", "physical_device", "web_pwa", "toss_webview",
  "toss_ad_blackout", "save_restore", "hardware_back"
];`,
  `const REQUIRED_LANES = [
  "audio", "visual", "blind_playtest", "physical_device", "web_pwa", "toss_webview",
  "toss_ad_blackout", "save_restore", "hardware_back"
];
const REVALIDATED_INSPECTOR_AUTHORITY = Symbol("revalidated_accountable_evidence_only");`,
  "authority_symbol"
);
next = replaceOnce(
  next,
  `export function computeReleaseScorecard(data, options = {}) {
  const expectedPartId = options.partId ?? data?.part_id;
  const expectedBinding = options.expectedSourceBinding;
  const audit = options.evidenceAudit ?? {};
  const blockers = [];`,
  `export function computeReleaseScorecard(data, options = {}) {
  const expectedPartId = options.partId ?? data?.part_id;
  const expectedBinding = options.expectedSourceBinding;
  const audit = options.evidenceAudit ?? {};
  const authorityVerified = options.revalidatedAuthority === REVALIDATED_INSPECTOR_AUTHORITY;
  const blockers = [];
  if (!authorityVerified) blockers.push("revalidated_inspector_authority_required");`,
  "compute_authority"
);
next = replaceOnce(
  next,
  `  if (data?.release_go_allowed !== false || audit?.release_go_allowed !== false || audit?.public_go_allowed === true || audit?.app_go_allowed === true) {
    blockers.push("direct_go_forgery");
  }`,
  `  if (data?.release_go_allowed !== false
    || audit?.release_go_allowed !== false
    || audit?.public_go_allowed !== false
    || audit?.app_go_allowed !== false) {
    blockers.push("direct_go_forgery");
  }`,
  "go_exact_false"
);
next = replaceOnce(
  next,
  `  for (const laneId of REQUIRED_LANES) {
    if (audit?.human_evidence_lanes?.[laneId]?.proven !== true) blockers.push(\`lane_not_proven:\${laneId}\`);
  }`,
  `  for (const laneId of REQUIRED_LANES) {
    const lane = audit?.human_evidence_lanes?.[laneId];
    if (lane?.proven !== true) blockers.push(\`lane_not_proven:\${laneId}\`);
    if (!Array.isArray(lane?.evidence_ids) || lane.evidence_ids.length === 0
      || lane.evidence_ids.some((evidenceId) => typeof evidenceId !== "string" || evidenceId.trim().length < 8)) {
      blockers.push(\`lane_evidence_ids_invalid:\${laneId}\`);
    }
  }`,
  "lane_evidence_ids"
);
next = replaceOnce(
  next,
  `      score: score ?? 0,
      floor_proven: score !== null && score >= 48,
      human_evidence_proven: score !== null && score >= 48,
      physical_device_proven: ["950-15", "950-16", "950-17", "950-18", "950-19"].includes(id) && score !== null && score >= 48,
      release_score_contribution: score ?? 0,`,
  `      score: authorityVerified ? score ?? 0 : 0,
      non_authoritative_candidate_score: score ?? 0,
      floor_proven: authorityVerified && score !== null && score >= 48,
      human_evidence_proven: authorityVerified && score !== null && score >= 48,
      physical_device_proven: authorityVerified && ["950-15", "950-16", "950-17", "950-18", "950-19"].includes(id) && score !== null && score >= 48,
      release_score_contribution: authorityVerified ? score ?? 0 : 0,`,
  "item_authority"
);
next = replaceOnce(
  next,
  `  const total = items.reduce((sum, item) => sum + item.release_score_contribution, 0);
  const floorCount = items.filter((item) => item.floor_proven).length;
  if (items.length !== 20) blockers.push("exact_twenty_score_rows_required");
  if (floorCount !== 20) blockers.push(\`item_floor_not_proven:\${floorCount}/20\`);
  if (total < 950) blockers.push(\`release_score_below_950:\${total}\`);`,
  `  const total = items.reduce((sum, item) => sum + item.release_score_contribution, 0);
  const candidateTotal = items.reduce((sum, item) => sum + item.non_authoritative_candidate_score, 0);
  const floorCount = items.filter((item) => item.floor_proven).length;
  const candidateFloorCount = items.filter((item) => item.non_authoritative_candidate_score >= 48).length;
  if (items.length !== 20) blockers.push("exact_twenty_score_rows_required");
  if (candidateFloorCount !== 20) blockers.push(\`item_floor_not_proven:\${candidateFloorCount}/20\`);
  if (candidateTotal < 950) blockers.push(\`release_score_below_950:\${candidateTotal}\`);`,
  "candidate_totals"
);
next = replaceOnce(
  next,
  `    score_recomputed: uniqueBlockers.length === 0,
    item_count: items.length,
    items_floor_proven: floorCount,
    release_evidence_score: uniqueBlockers.length === 0 ? total : 0,
    release_gap_to_950: uniqueBlockers.length === 0 ? Math.max(0, 950 - total) : 950,
    all_items_48_plus_proven: uniqueBlockers.length === 0 && floorCount === 20,`,
  `    score_recomputed: authorityVerified && uniqueBlockers.length === 0,
    score_authority: authorityVerified ? "revalidated_accountable_evidence" : "projection_only_no_release_authority",
    item_count: items.length,
    items_floor_proven: floorCount,
    non_authoritative_candidate_score: candidateTotal,
    candidate_items_48_plus: candidateFloorCount,
    release_evidence_score: authorityVerified && uniqueBlockers.length === 0 ? total : 0,
    release_gap_to_950: authorityVerified && uniqueBlockers.length === 0 ? Math.max(0, 950 - total) : 950,
    all_items_48_plus_proven: authorityVerified && uniqueBlockers.length === 0 && floorCount === 20,`,
  "score_authority_output"
);
next = replaceOnce(
  next,
  `      expectedSourceBinding: accepted.audit.source_binding,
      evidenceAudit: reevaluated
    });`,
  `      expectedSourceBinding: accepted.audit.source_binding,
      evidenceAudit: reevaluated,
      revalidatedAuthority: REVALIDATED_INSPECTOR_AUTHORITY
    });`,
  "inspector_authority"
);
next = replaceOnce(
  next,
  `  return { data, sourceBinding, evidenceAudit };`,
  `  return { data, sourceBinding: structuredClone(sourceBinding), evidenceAudit };`,
  "fixture_alias"
);
next = replaceOnce(
  next,
  `  const valid = computeReleaseScorecard(base.data, { partId: "P2", expectedSourceBinding: base.sourceBinding, evidenceAudit: base.evidenceAudit });`,
  `  const valid = computeReleaseScorecard(base.data, {
    partId: "P2",
    expectedSourceBinding: base.sourceBinding,
    evidenceAudit: base.evidenceAudit,
    revalidatedAuthority: REVALIDATED_INSPECTOR_AUTHORITY
  });`,
  "selftest_valid_authority"
);
next = replaceOnce(
  next,
  `    ["stale-source", (fixture) => { fixture.data.source_binding.part_projection_sha256 = "e".repeat(64); }, "stale_source_fingerprint"],
    ["direct-go", (fixture) => { fixture.data.release_go_allowed = true; }, "direct_go_forgery"]`,
  `    ["stale-source", (fixture) => { fixture.data.source_binding = { ...fixture.data.source_binding, part_projection_sha256: "e".repeat(64) }; }, "stale_source_fingerprint"],
    ["direct-go", (fixture) => { fixture.data.release_go_allowed = true; }, "direct_go_forgery"],
    ["missing-public-go", (fixture) => { delete fixture.evidenceAudit.public_go_allowed; }, "direct_go_forgery"],
    ["missing-app-go", (fixture) => { delete fixture.evidenceAudit.app_go_allowed; }, "direct_go_forgery"],
    ["empty-lane-evidence", (fixture) => { fixture.evidenceAudit.human_evidence_lanes.audio.evidence_ids = []; }, "lane_evidence_ids_invalid:audio"]`,
  "selftest_cases"
);
next = replaceOnce(
  next,
  `    const result = computeReleaseScorecard(fixture.data, { partId: "P2", expectedSourceBinding: fixture.sourceBinding, evidenceAudit: fixture.evidenceAudit });`,
  `    const result = computeReleaseScorecard(fixture.data, {
      partId: "P2",
      expectedSourceBinding: fixture.sourceBinding,
      evidenceAudit: fixture.evidenceAudit,
      revalidatedAuthority: REVALIDATED_INSPECTOR_AUTHORITY
    });`,
  "selftest_case_authority"
);
next = replaceOnce(
  next,
  `  return { pass: true, tests: ["valid", ...cases.map(([name]) => name)], release_go_allowed: false };`,
  `  const injected = computeReleaseScorecard(base.data, {
    partId: "P2",
    expectedSourceBinding: base.sourceBinding,
    evidenceAudit: base.evidenceAudit
  });
  if (injected.pass
    || injected.release_evidence_score !== 0
    || injected.items.some((item) => item.human_evidence_proven || item.release_score_contribution !== 0)
    || !injected.blockers.includes("revalidated_inspector_authority_required")) {
    throw new Error("injected-audit authority self-test escaped");
  }
  return { pass: true, tests: ["valid", ...cases.map(([name]) => name), "injected-audit-no-authority"], release_go_allowed: false };`,
  "injected_audit_selftest"
);

const afterBytes = Buffer.from(next, "utf8");
if (apply) fs.writeFileSync(targetPath, afterBytes);
console.log(JSON.stringify({
  schema: "donggrol.apr029.release_score_authority_hardening.v1",
  mode: apply ? "apply" : "check",
  applied: apply,
  path: path.relative(root, targetPath).replaceAll(path.sep, "/"),
  before_bytes: beforeBytes.byteLength,
  before_sha256: beforeSha256,
  after_bytes: afterBytes.byteLength,
  after_sha256: sha256(afterBytes)
}, null, 2));
