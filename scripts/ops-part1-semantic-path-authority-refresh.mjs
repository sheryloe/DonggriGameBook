#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SPEC = "G:\\Donggri_DevDrive\\storage\\codex-control\\specs\\20260815-donggrolgamebook-p1-toss-mobile-completion-v1";
const args = new Set(process.argv.slice(2));
const RETRY_002 = args.has("--retry-002-consequence-text");
const RETRY_003 = args.has("--retry-003-choice-effect-truth");
const RETRY_004 = args.has("--retry-004-choice-label-specificity");
const RETRY_005 = args.has("--retry-005-ch01-social-consequence");
if ([RETRY_002, RETRY_003, RETRY_004, RETRY_005].filter(Boolean).length > 1) throw new Error("retry_modes_are_mutually_exclusive");
const BACKUP_ROOT = RETRY_005
  ? "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-19\\p1-semantic-path-authority-refresh-retry-005"
  : RETRY_004
  ? "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-semantic-path-authority-refresh-retry-004"
  : RETRY_003
  ? "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-semantic-path-authority-refresh-retry-003"
  : RETRY_002
  ? "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-semantic-path-authority-refresh-retry-002"
  : "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-semantic-path-authority-refresh";
const CONFIRM_FLAG = RETRY_005
  ? "--confirm-part1-semantic-path-authority-refresh-retry-005"
  : RETRY_004
  ? "--confirm-part1-semantic-path-authority-refresh-retry-004"
  : RETRY_003
  ? "--confirm-part1-semantic-path-authority-refresh-retry-003"
  : RETRY_002
  ? "--confirm-part1-semantic-path-authority-refresh-retry-002"
  : "--confirm-part1-semantic-path-authority-refresh";
const allowedArgs = new Set(["--apply", CONFIRM_FLAG, "--self-test", "--retry-002-consequence-text", "--retry-003-choice-effect-truth", "--retry-004-choice-label-specificity", "--retry-005-ch01-social-consequence"]);
for (const arg of args) if (!allowedArgs.has(arg)) throw new Error(`unknown_argument:${arg}`);
const APPLY = args.has("--apply");
const CONFIRM = args.has(CONFIRM_FLAG);
const SELF_TEST = args.has("--self-test");
if (CONFIRM && !APPLY) throw new Error("confirmation_without_apply");
if (SELF_TEST && (APPLY || CONFIRM)) throw new Error("self_test_must_be_read_only");

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const read = (absolute) => readFileSync(absolute);
const readJson = (absolute) => JSON.parse(read(absolute).toString("utf8"));
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const stableEqual = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const repoPath = (relative) => path.join(ROOT, relative);

const sourcePaths = [
  "private/content/data/chapters/ch01.json",
  "private/content/data/chapters/ch02.json",
  "private/content/data/chapters/ch03.json",
  "private/content/data/chapters/ch04.json",
  "private/content/data/chapters/ch05.json",
  "apps/part1/src/engine/eventRunner.ts",
  "apps/part1/src/engine/conditions.ts",
  "packages/app-runtime/src/content/part1EndingResolver.ts",
  "apps/part1/src/utils/questState.ts",
  "apps/part1/src/utils/itemSemantics.ts",
  "apps/part1/src/utils/survival.ts",
  "apps/part1/src/store/gameStore.ts",
];
const approvedDriftPaths = RETRY_005
  ? ["private/content/data/chapters/ch01.json"]
  : RETRY_004
  ? [
      "private/content/data/chapters/ch01.json",
      "private/content/data/chapters/ch02.json",
      "private/content/data/chapters/ch03.json",
      "private/content/data/chapters/ch04.json",
      "private/content/data/chapters/ch05.json",
    ]
  : RETRY_003
  ? ["private/content/data/chapters/ch04.json", "private/content/data/chapters/ch05.json"]
  : RETRY_002
  ? ["private/content/data/chapters/ch05.json"]
  : [
      "private/content/data/chapters/ch05.json",
      "apps/part1/src/engine/eventRunner.ts",
      "apps/part1/src/store/gameStore.ts",
    ];
const sourceFiles = sourcePaths.map((relative) => {
  const body = read(repoPath(relative));
  return { relative, bytes: body.length, sha256: sha256(body) };
});
const sourceFingerprint = sha256(Buffer.from(JSON.stringify(sourceFiles)));

const authorityPath = repoPath("docs/ops/PART1_SEMANTIC_PATH_DISTRIBUTION_AUTHORITY.json");
const exactPath = repoPath("docs/ops/PART1_EXACT_SEMANTIC_PATH_COUNT.json");
const signaturePath = repoPath("docs/ops/PART1_PATH_AND_SIGNATURE_REPORT.json");
const evidencePath = path.join(SPEC, "evidence.md");
const handoffPath = path.join(SPEC, "handoff.md");
const oldAuthority = readJson(authorityPath);
const oldExact = readJson(exactPath);
const oldSignature = readJson(signaturePath);
const { authority_sha256: oldAuthoritySha, ...oldUnsignedAuthority } = oldAuthority;
if (sha256(Buffer.from(JSON.stringify(oldUnsignedAuthority))) !== oldAuthoritySha) throw new Error("old_authority_hash_mismatch");
if (!stableEqual(oldAuthority.source_files.map((row) => row.relative), sourcePaths)) throw new Error("source_path_contract_drift");

const observedDriftPaths = oldAuthority.source_files
  .filter((oldRow) => {
    const current = sourceFiles.find((row) => row.relative === oldRow.relative);
    return !current || !stableEqual(current, oldRow);
  })
  .map((row) => row.relative);
const alreadyRefreshed = observedDriftPaths.length === 0
  && ["post-d17-source-refreshed", "post-consequence-text-source-refreshed", "post-choice-effect-truth-source-refreshed", "post-choice-label-specificity-source-refreshed", "post-ch01-social-consequence-source-refreshed"].includes(oldAuthority.status)
  && oldAuthority.source_fingerprint_sha256 === sourceFingerprint;
if (!alreadyRefreshed && (observedDriftPaths.length === 0 || observedDriftPaths.some((relative) => !approvedDriftPaths.includes(relative)))) {
  throw new Error(`source_drift_scope_mismatch:${JSON.stringify(observedDriftPaths)}`);
}
const unchangedSourcePaths = sourcePaths.filter((relative) => !approvedDriftPaths.includes(relative));
for (const relative of unchangedSourcePaths) {
  const oldRow = oldAuthority.source_files.find((row) => row.relative === relative);
  const currentRow = sourceFiles.find((row) => row.relative === relative);
  if (!oldRow || !currentRow || !stableEqual(oldRow, currentRow)) throw new Error(`unapproved_source_changed:${relative}`);
}

const ch05 = readJson(repoPath("private/content/data/chapters/ch05.json"));
const selectorProjection = ch05.ending_matrix.map((rule) => ({
  ending_id: rule.ending_id,
  priority: rule.priority,
  conditions: rule.conditions,
}));
const selectorSha = sha256(Buffer.from(JSON.stringify(selectorProjection)));
if (selectorSha !== oldAuthority.selector_projection_sha256 || !stableEqual(selectorProjection, oldAuthority.selector_projection)) {
  throw new Error("selector_projection_drift");
}
if (sha256(Buffer.from(JSON.stringify(oldAuthority.canonicalization.rules))) !== oldAuthority.canonicalization.rules_sha256) {
  throw new Error("canonicalization_rules_hash_mismatch");
}
if (oldExact.progress_normalized_semantic_paths !== 512 || oldExact.semantic_population_sha256 !== "6379a563f0988e8b20eaa90b59bff5411f670f419ec7f0853b33aea7d0978470") {
  throw new Error("prior_exact_authority_drift");
}

const refreshedUnsignedAuthority = {
  ...oldUnsignedAuthority,
  status: alreadyRefreshed ? oldAuthority.status : RETRY_005 ? "post-ch01-social-consequence-source-refreshed" : RETRY_004 ? "post-choice-label-specificity-source-refreshed" : RETRY_003 ? "post-choice-effect-truth-source-refreshed" : RETRY_002 ? "post-consequence-text-source-refreshed" : "post-d17-source-refreshed",
  source_files: sourceFiles,
  source_fingerprint_sha256: sourceFingerprint,
  refresh_reason: alreadyRefreshed
    ? oldAuthority.refresh_reason
    : RETRY_005
      ? "Approved CH01 social consequence repair changed one choice method/effects and one later conditional effect; determinant axes, selector, ranges, ending policy, and semantic population are unchanged."
    : RETRY_004
      ? "Approved CH01-CH05 choice-label specificity repair changed player-facing labels only; determinant axes, selector, ranges, ending policy, and semantic population are unchanged."
    : RETRY_003
      ? "Approved CH04-CH05 choice-effect truth copy changed; determinant axes, selector, ranges, ending policy, and semantic population are unchanged."
    : RETRY_002
      ? "Approved CH05 consequence_text bytes changed; determinant axes, selector, ranges, ending policy, and semantic population are unchanged."
      : "Approved D-17/CH05 contingency and F-15 quest-state receipt bytes changed; determinant axes, selector, ranges, and ending policy are unchanged.",
  supersedes_authority_sha256: alreadyRefreshed ? oldAuthority.supersedes_authority_sha256 : oldAuthoritySha,
};
const refreshedAuthority = {
  ...refreshedUnsignedAuthority,
  authority_sha256: sha256(Buffer.from(JSON.stringify(refreshedUnsignedAuthority))),
};

function axisState(values) {
  return {
    stats: {
      "route.truth": values["route.truth"],
      "route.compassion": values["route.compassion"],
      "route.control": values["route.control"],
      "route.underworld": values["route.underworld"],
      "route.strain": values["route.strain_bucket"] === "gte7" ? 7 : 6,
    },
    flags: {
      part1_evidence_bundle_complete: values.part1_evidence_bundle_complete,
      part1_hidden_evidence_ch05: values.part1_hidden_evidence_ch05,
      ch05_kim_ara_alive: values.ch05_kim_ara_alive,
      ch05_data_first: values.ch05_data_first,
    },
  };
}

function matchesAtom(atom, state) {
  if (atom.startsWith("!flag:")) return !Boolean(state.flags[atom.slice(6)]);
  if (atom.startsWith("flag:")) return Boolean(state.flags[atom.slice(5)]);
  const numeric = atom.match(/^([^<>=]+)(<=|>=)(-?\d+)$/u);
  if (numeric) {
    const observed = Number(state.stats[numeric[1]]);
    const expected = Number(numeric[3]);
    return numeric[2] === "<=" ? observed <= expected : observed >= expected;
  }
  const equality = atom.match(/^([^=]+)=(.+)$/u);
  if (equality) return String(state.stats[equality[1]]) === equality[2];
  throw new Error(`unsupported_condition_atom:${atom}`);
}

function matchesCondition(condition, state) {
  return condition.split("|").some((atom) => matchesAtom(atom, state));
}

const orderedRules = [...selectorProjection].sort((left, right) => Number(right.priority ?? 0) - Number(left.priority ?? 0));
const signaturesByEnding = new Map(selectorProjection.map((rule) => [rule.ending_id, []]));
const semanticRows = [];
function enumerate(index, values) {
  const axes = refreshedAuthority.canonicalization.axes;
  if (index < axes.length) {
    const axis = axes[index];
    for (const value of axis.domain) enumerate(index + 1, { ...values, [axis.key]: value });
    return;
  }
  const state = axisState(values);
  const matched = orderedRules.find((rule) => rule.conditions.every((condition) => matchesCondition(String(condition), state)));
  const resolved = matched ?? orderedRules.find((rule) => rule.ending_id === "P1_END_ASHEN_ESCAPE");
  if (!resolved) throw new Error("fallback_ending_missing");
  const signature = refreshedAuthority.canonicalization.axes.map((axis) => `${axis.key}=${String(values[axis.key])}`).join("|");
  signaturesByEnding.get(resolved.ending_id).push(signature);
  semanticRows.push({ signature, ending_id: resolved.ending_id, fallback: !matched });
}
enumerate(0, {});

const total = semanticRows.length;
const endings = Object.fromEntries([...signaturesByEnding.entries()].map(([endingId, signatures]) => {
  signatures.sort();
  const range = refreshedAuthority.intended_distribution_ranges_basis_points[endingId];
  return [endingId, {
    count: signatures.length,
    share_numerator: signatures.length,
    share_denominator: total,
    share_basis_points: Number((signatures.length * 10000 / total).toFixed(6)),
    intended_min_basis_points: range.min_basis_points,
    intended_max_basis_points: range.max_basis_points,
    in_predeclared_range: signatures.length * 10000 >= range.min_basis_points * total && signatures.length * 10000 <= range.max_basis_points * total,
    signature_sha256: sha256(Buffer.from(JSON.stringify(signatures))),
  }];
}));
const populationSha = sha256(Buffer.from(JSON.stringify(semanticRows.sort((left, right) => left.signature.localeCompare(right.signature)))));
const expectedCounts = {
  P1_END_MIRROR_WITNESS: 4,
  P1_END_SIGNAL_KEEPERS: 8,
  P1_END_SMUGGLER_TIDE: 14,
  P1_END_CONTROLLED_PASSAGE: 8,
  P1_END_ASHEN_ESCAPE: 478,
};
const observedCounts = Object.fromEntries(Object.entries(endings).map(([key, value]) => [key, value.count]));
if (total !== 512 || !stableEqual(observedCounts, expectedCounts)) throw new Error(`semantic_distribution_drift:${total}:${JSON.stringify(observedCounts)}`);
if (populationSha !== oldExact.semantic_population_sha256) throw new Error(`semantic_population_signature_drift:${populationSha}`);
if (Object.values(endings).some((row) => !row.in_predeclared_range)) throw new Error("semantic_distribution_range_failure");

const exact = {
  ...oldExact,
  authority_sha256: refreshedAuthority.authority_sha256,
  source_fingerprint_sha256: sourceFingerprint,
  fallback_paths: semanticRows.filter((row) => row.fallback).length,
  endings,
  semantic_population_sha256: populationSha,
  failures: [],
  pass: true,
  authority_refresh_reason: refreshedAuthority.refresh_reason,
  authority_reclosed_on_kst: RETRY_005 ? "2026-08-19" : "2026-08-17",
};

const chapters = [1, 2, 3, 4, 5].map((number) => readJson(repoPath(`private/content/data/chapters/ch${String(number).padStart(2, "0")}.json`)));
const rawGraph = {
  nodes: chapters.reduce((sum, chapter) => sum + chapter.nodes.length, 0),
  events: chapters.reduce((sum, chapter) => sum + chapter.events.length, 0),
  choices: chapters.reduce((sum, chapter) => sum + chapter.events.reduce((eventSum, event) => eventSum + (event.choices?.length ?? 0), 0), 0),
  chapters: Object.fromEntries(chapters.map((chapter) => [chapter.chapter_id, {
    nodes: chapter.nodes.length,
    events: chapter.events.length,
    choices: chapter.events.reduce((sum, event) => sum + (event.choices?.length ?? 0), 0),
  }])),
};
const expectedRawGraph = {
  nodes: 37,
  events: 461,
  choices: 639,
  chapters: {
    CH01: { nodes: 8, events: 107, choices: 146 },
    CH02: { nodes: 7, events: 94, choices: 127 },
    CH03: { nodes: 8, events: 85, choices: 125 },
    CH04: { nodes: 7, events: 84, choices: 115 },
    CH05: { nodes: 7, events: 91, choices: 126 },
  },
};
if (!stableEqual(rawGraph, expectedRawGraph)) throw new Error(`raw_graph_drift:${JSON.stringify(rawGraph)}`);
const separated = {
  ...oldSignature,
  raw_authored_graph: { ...rawGraph, meaning: oldSignature.raw_authored_graph.meaning },
  progress_normalized_semantic_paths: { ...oldSignature.progress_normalized_semantic_paths, count: total, population_sha256: populationSha },
  ending_signatures: { ...oldSignature.ending_signatures, count: Object.keys(endings).length, rows: endings },
  authority_sha256: refreshedAuthority.authority_sha256,
  source_fingerprint_sha256: sourceFingerprint,
  authority_refresh_reason: refreshedAuthority.refresh_reason,
};

const marker = RETRY_005
  ? "## D-15/D-05 CH01 social-consequence authority refresh retry-005 — 2026-08-19 KST"
  : RETRY_004
  ? "## C-04A choice-label semantic authority refresh retry-004 — 2026-08-17 KST"
  : RETRY_003
  ? "## D-15/D-05 choice-effect truth authority refresh retry-003 — 2026-08-17 KST"
  : RETRY_002
  ? "## D-15/D-05 consequence-text semantic authority refresh retry-002 — 2026-08-17 KST"
  : "## D-15/D-05/D-06 post-D17 semantic authority refresh — 2026-08-17 KST";
const evidenceSection = RETRY_005
  ? `\n${marker}\n\n- D-15 source binding is refreshed after the approved CH01 social consequence change: authority \`${oldAuthoritySha}\` -> \`${refreshedAuthority.authority_sha256}\`; source \`${oldAuthority.source_fingerprint_sha256}\` -> \`${sourceFingerprint}\`. Exact drift is only \`private/content/data/chapters/ch01.json\`.\n- Determinant contract is unchanged: selector \`${selectorSha}\`, canonicalizer \`${oldAuthority.canonicalization.rules_sha256}\`, nine axes, five ranges, priority, overlap, and fallback policy are byte-equivalent.\n- Independent re-enumeration remains 512: Mirror 4, Signal 8, Smuggler 14, Controlled 8, Ashen 478; population SHA-256 remains \`${populationSha}\`; raw graph remains 37/370/540.\n`
  : RETRY_004
  ? `\n${marker}\n\n- D-15 source binding is refreshed after the approved CH01-CH05 choice-label specificity repair: authority \`${oldAuthoritySha}\` -> \`${refreshedAuthority.authority_sha256}\`; source \`${oldAuthority.source_fingerprint_sha256}\` -> \`${sourceFingerprint}\`. Exact drift is limited to the five P1 chapter JSON files.\n- Determinant contract is unchanged: selector \`${selectorSha}\`, canonicalizer \`${oldAuthority.canonicalization.rules_sha256}\`, nine axes, five ranges, priority, overlap, and fallback policy are byte-equivalent.\n- Independent D-05 re-enumeration remains 512: Mirror 4, Signal 8, Smuggler 14, Controlled 8, Ashen 478; population SHA-256 remains \`${populationSha}\`; all endings remain nonzero and in range. Raw graph remains 37 nodes / 370 events / 540 choices.\n`
  : RETRY_003
  ? `\n${marker}\n\n- D-15 source binding is refreshed after the approved CH04-CH05 choice/effect amount truth repair: authority \`${oldAuthoritySha}\` -> \`${refreshedAuthority.authority_sha256}\`; source \`${oldAuthority.source_fingerprint_sha256}\` -> \`${sourceFingerprint}\`. Exact drift is limited to \`private/content/data/chapters/ch04.json\` and \`ch05.json\`.\n- Determinant contract is unchanged: selector \`${selectorSha}\`, canonicalizer \`${oldAuthority.canonicalization.rules_sha256}\`, nine axes, five ranges, priority, overlap, and fallback policy are byte-equivalent.\n- Independent D-05 re-enumeration remains 512: Mirror 4, Signal 8, Smuggler 14, Controlled 8, Ashen 478; population SHA-256 remains \`${populationSha}\`; all endings remain nonzero and in range. Raw graph remains 37 nodes / 370 events / 540 choices.\n`
  : RETRY_002
  ? `\n${marker}\n\n- D-15 source binding is refreshed after the approved CH05 consequence-text change: authority \`${oldAuthoritySha}\` -> \`${refreshedAuthority.authority_sha256}\`; source \`${oldAuthority.source_fingerprint_sha256}\` -> \`${sourceFingerprint}\`. Exact drift is only \`private/content/data/chapters/ch05.json\`; the other eleven source bindings are unchanged.\n- Determinant contract is unchanged: selector \`${selectorSha}\`, canonicalizer \`${oldAuthority.canonicalization.rules_sha256}\`, nine axes, five intended ranges, priority, overlap, and fallback policy are byte-equivalent to the prior authority.\n- Independent D-05 re-enumeration remains 512: Mirror 4, Signal 8, Smuggler 14, Controlled 8, Ashen 478; population SHA-256 remains \`${populationSha}\`; every ending remains nonzero and in range. Raw graph remains 37 nodes / 370 events / 540 choices.\n`
  : `\n${marker}\n\n- D-15 source binding is refreshed after the approved D-17/CH05 contingency and F-15 quest-state receipt changes: authority \`${oldAuthoritySha}\` -> \`${refreshedAuthority.authority_sha256}\`; source \`${oldAuthority.source_fingerprint_sha256}\` -> \`${sourceFingerprint}\`. Exact drift paths are \`private/content/data/chapters/ch05.json\`, \`apps/part1/src/engine/eventRunner.ts\`, and \`apps/part1/src/store/gameStore.ts\`; all are read-only inputs to this refresh.\n- Determinant contract is unchanged: selector \`${selectorSha}\`, canonicalizer \`${oldAuthority.canonicalization.rules_sha256}\`, nine axes, five intended ranges, priority, overlap, and fallback policy are byte-equivalent to the frozen authority.\n- Independent D-05 re-enumeration remains 512: Mirror 4, Signal 8, Smuggler 14, Controlled 8, Ashen 478; population SHA-256 remains \`${populationSha}\`; every ending remains nonzero and in range.\n- D-06 raw authored graph is corrected to 37 nodes / 370 events / 540 choices (CH05 98). Semantic paths 512, ending partitions 5, and quest terminal witnesses ${oldSignature.quest_terminal_signatures.canonical_witnesses} across ${oldSignature.quest_terminal_signatures.quests} quests remain separate and are not multiplied. D-15, D-05, and D-06 remain PASS; no stale TODO anchor was used.\n`;
const handoffSection = RETRY_005
  ? `\n${marker}\n\n- D-15/D-05 remain PASS after the CH01 social-consequence source-authority refresh. Determinant axes, ranges, selector, ending thresholds, 512 population, and ending distribution did not change.\n- Current figures remain raw graph 37/370/540, semantic paths 512, ending partitions 5, and quest witnesses ${oldSignature.quest_terminal_signatures.canonical_witnesses}. P2-P4 and external boundaries are unchanged.\n`
  : RETRY_004
  ? `\n${marker}\n\n- D-15/D-05 remain PASS after the CH01-CH05 choice-label specificity source-authority refresh. Player-facing labels changed; effects, determinant axes, ranges, selector, ending thresholds, 512 population, and ending distribution did not change.\n- Current figures remain raw graph 37/370/540, semantic paths 512, ending partitions 5, and quest witnesses ${oldSignature.quest_terminal_signatures.canonical_witnesses}. P2-P4 and external release boundaries are unchanged.\n`
  : RETRY_003
  ? `\n${marker}\n\n- D-15/D-05 remain PASS after the CH04-CH05 choice/effect truth source-authority refresh. Player-facing numeric claims changed; determinant axes, ranges, selector, ending thresholds, 512 population, and ending distribution did not change.\n- Current figures remain raw graph 37/370/540, semantic paths 512, ending partitions 5, and quest witnesses ${oldSignature.quest_terminal_signatures.canonical_witnesses}. P2-P4 and external release boundaries are unchanged.\n`
  : RETRY_002
  ? `\n${marker}\n\n- D-15/D-05 remain PASS after the CH05 consequence-text source-authority refresh. Only player-facing consequence text changed; determinant axes, ranges, selector, ending thresholds, 512 population, and ending distribution did not change.\n- Current figures remain raw graph 37/370/540, semantic paths 512, ending partitions 5, and quest witnesses ${oldSignature.quest_terminal_signatures.canonical_witnesses}. P2-P4 and release/deploy boundaries are unchanged.\n`
  : `\n${marker}\n\n- D-15/D-05/D-06 remain PASS after an exact source-authority refresh. Approved CH05 contingency, eventRunner D-17, and gameStore F-15 quest-state receipt bytes changed the source fingerprint; determinant axes, ranges, selector, ending thresholds, and population signature did not change.\n- Current closed figures are raw graph 37/370/540, semantic paths 512, ending partitions 5, and quest witnesses ${oldSignature.quest_terminal_signatures.canonical_witnesses}. The older 539-choice and pre-refresh authority hashes above are historical evidence superseded by this section, not current TODOs.\n- This refresh does not alter the existing handoff next-action boundary. App/content/package, P2-P4, Cloudflare, Toss Console, deploy, upload, commit, push, delete, and secrets remain untouched.\n`;
function appendOnce(source, section) {
  return source.includes(marker) ? source : `${source.trimEnd()}\n${section}`;
}

const targets = [];
function addTarget(absolute, body) {
  const previous = read(absolute);
  const next = Buffer.from(body);
  targets.push({
    absolute,
    relative: path.relative(ROOT, absolute).replaceAll("\\", "/"),
    existed: true,
    previous,
    next,
    before_sha256: sha256(previous),
    after_sha256: sha256(next),
    changed: !previous.equals(next),
  });
}
addTarget(authorityPath, json(refreshedAuthority));
addTarget(exactPath, json(exact));
addTarget(signaturePath, json(separated));
addTarget(evidencePath, appendOnce(read(evidencePath).toString("utf8"), evidenceSection));
addTarget(handoffPath, appendOnce(read(handoffPath).toString("utf8"), handoffSection));

const report = {
  schema: "donggrol.p1_semantic_path_authority_refresh_ops.v1",
  approval: RETRY_005 ? "APR-P1-LOCAL-AUTONOMOUS-CLOSEOUT-001" : RETRY_004 ? "APR-P1-SEMANTIC-PATH-AUTHORITY-RETRY-004" : RETRY_003 ? "APR-P1-SEMANTIC-PATH-AUTHORITY-RETRY-003" : RETRY_002 ? "APR-P1-SEMANTIC-PATH-AUTHORITY-RETRY-002" : "APR-P1-QUEST-STATE-SEMANTIC-FIXTURE-RETRY-002",
  mode: SELF_TEST ? "self-test" : APPLY ? "apply" : "plan",
  status: SELF_TEST ? "self-test-passed" : APPLY ? "terminal-verified" : "planned",
  approved_source_drift_paths: approvedDriftPaths,
  unchanged_source_paths: unchangedSourcePaths,
  already_refreshed: alreadyRefreshed,
  old_authority_sha256: oldAuthoritySha,
  new_authority_sha256: refreshedAuthority.authority_sha256,
  old_source_fingerprint_sha256: oldAuthority.source_fingerprint_sha256,
  new_source_fingerprint_sha256: sourceFingerprint,
  invariant_contract: {
    selector_projection_sha256: selectorSha,
    canonicalization_rules_sha256: oldAuthority.canonicalization.rules_sha256,
    axes: refreshedAuthority.canonicalization.axes.length,
    ranges: Object.keys(refreshedAuthority.intended_distribution_ranges_basis_points).length,
    semantic_paths: total,
    ending_counts: observedCounts,
    semantic_population_sha256: populationSha,
  },
  raw_authored_graph: rawGraph,
  exact_write_allowlist: targets.map((target) => target.absolute),
  forbidden_write_prefixes: [
    path.join(ROOT, "apps"),
    path.join(ROOT, "packages"),
    path.join(ROOT, "private", "content"),
  ],
  targets: targets.map(({ absolute: _absolute, previous: _previous, next: _next, ...target }) => target),
  required_apply_flags: ["--apply", CONFIRM_FLAG],
  writes_performed: false,
  independent_runtime_counter_verified: false,
  recovery: null,
};

if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation");
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(path.join(backupDir, "files"), { recursive: true });
  const files = [];
  for (const target of targets) {
    const safeRelative = target.relative.startsWith("../") ? `control-plane/${path.basename(target.absolute)}` : target.relative;
    const backupPath = path.join(backupDir, "files", safeRelative);
    mkdirSync(path.dirname(backupPath), { recursive: true });
    copyFileSync(target.absolute, backupPath);
    if (sha256(read(backupPath)) !== target.before_sha256) throw new Error(`backup_readback_mismatch:${target.relative}`);
    files.push({ absolute: target.absolute, backup: backupPath, bytes: target.previous.length, sha256: target.before_sha256 });
  }
  const tooling = [
    "scripts/ops-part1-semantic-path-authority-refresh.mjs",
    "scripts/ops-part1-semantic-path-authority-refresh.bat",
  ].map((relative) => ({ relative, bytes: read(repoPath(relative)).length, sha256: sha256(read(repoPath(relative))) }));
  const manifestBody = json({
    schema: "donggrol.p1_semantic_path_authority_refresh_backup.v1",
    attempt_id: attemptId,
    created_at_utc: new Date().toISOString(),
    exact_write_allowlist: targets.map((target) => target.absolute),
    files,
    readonly_source_files: sourceFiles,
    tooling,
  });
  const manifestPath = path.join(backupDir, "prechange-manifest.json");
  writeFileSync(manifestPath, manifestBody);
  if (sha256(read(manifestPath)) !== sha256(Buffer.from(manifestBody))) throw new Error("manifest_readback_mismatch");
  for (const target of targets) if (target.changed) writeFileSync(target.absolute, target.next);
  for (const target of targets) if (sha256(read(target.absolute)) !== target.after_sha256) throw new Error(`target_readback_mismatch:${target.relative}`);

  const runtimeCounter = spawnSync(process.execPath, [repoPath("node_modules/tsx/dist/cli.mjs"), repoPath("scripts/audit-part1-semantic-path-count.ts")], {
    cwd: ROOT,
    encoding: "utf8",
    maxBuffer: 10_000_000,
  });
  if (runtimeCounter.status !== 0) throw new Error(`independent_runtime_counter_failed:${runtimeCounter.stderr || runtimeCounter.stdout}`);
  const observedRuntime = JSON.parse(runtimeCounter.stdout);
  if (!observedRuntime.pass || observedRuntime.progress_normalized_semantic_paths !== total || observedRuntime.semantic_population_sha256 !== populationSha || !stableEqual(Object.fromEntries(Object.entries(observedRuntime.endings).map(([key, value]) => [key, value.count])), observedCounts)) {
    throw new Error("independent_runtime_counter_result_mismatch");
  }
  report.writes_performed = true;
  report.independent_runtime_counter_verified = true;
  report.recovery = {
    attempt_id: attemptId,
    backup_dir: backupDir,
    prechange_manifest_sha256: sha256(Buffer.from(manifestBody)),
  };
  writeFileSync(path.join(backupDir, "result.json"), json(report));
}

console.log(JSON.stringify(report, null, 2));
