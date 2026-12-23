#!/usr/bin/env node

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const repoRoot = path.resolve(import.meta.dirname, "..");
const backupRoot = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-14\\p1-canon-lock";
const previewAuthorityRoot = "G:\\Donggri_DevDrive\\storage\\codex-control\\reports\\DonggrolGameBook\\2026-08-09\\part1-previews\\backup";
const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes("--confirm-part1-canon-lock");

const targets = [
  "private/content/data/chapters/ch02.json",
  "private/content/data/chapters/ch05.json",
  "public/runtime-content/game-content-pack.json",
  "apps/part1/src/utils/survival.ts",
  "apps/part1/src/utils/campaignHandoff.ts",
  "packages/app-runtime/src/services/campaignHandoff.ts",
  "packages/app-runtime/src/store/gameStore.ts",
  "packages/app-runtime/src/index.ts",
  "packages/app-runtime/package.json",
  "scripts/test-part1-endings.ts",
  "scripts/generate-part1-enhancements.mjs",
  "scripts/simulate_agents.mjs",
  "package.json",
  "docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json",
  "docs/ops/PART1_NARRATIVE_SYSTEM_AUTHORITY_DRAFT.md",
  "docs/ops/PART1_P4_ANTAGONIST_ESCALATION_CONTRACT.md",
  "private/story/world/story-bible/README.md",
  "private/story/world/story-bible/CANON_APPENDIX_01_20.md",
  "private/story/world/story-bible/CHARACTER_NETWORK_01_20.md",
  "private/story/world/story-bible/PART_BIBLE_P3.md",
  "private/story/world/story-bible/PART_BIBLE_P4.md"
];

const axisKeys = [
  "campaign.P1.axis.record",
  "campaign.P1.axis.rescue",
  "campaign.P1.axis.order",
  "campaign.P1.axis.debt"
];

function read(relativePath) {
  return fs.readFileSync(path.resolve(repoRoot, relativePath));
}

function readMaybe(relativePath) {
  const absolutePath = path.resolve(repoRoot, relativePath);
  return fs.existsSync(absolutePath) ? fs.readFileSync(absolutePath) : Buffer.alloc(0);
}

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function attemptId() {
  return `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomUUID().slice(0, 8)}`;
}

function gitFingerprint() {
  const head = spawnSync("git", ["rev-parse", "HEAD"], { cwd: repoRoot, encoding: "utf8" });
  const status = spawnSync("git", ["status", "--porcelain=v1", "-z"], { cwd: repoRoot, encoding: "buffer" });
  if (head.status !== 0 || status.status !== 0) throw new Error("git_fingerprint_failed");
  return {
    head: head.stdout.trim(),
    status_entries: status.stdout.length === 0 ? 0 : status.stdout.toString("utf8").split("\0").filter(Boolean).length,
    status_sha256: sha256(status.stdout)
  };
}

function eolOf(source) {
  return source.includes("\r\n") ? "\r\n" : "\n";
}

function withEol(value, eol) {
  return value.replaceAll("\n", eol);
}

function replaceOnceOrKeep(source, expected, replacement, label) {
  const eol = eolOf(source);
  const before = withEol(expected, eol);
  const after = withEol(replacement, eol);
  if (source.includes(after)) return source;
  const first = source.indexOf(before);
  if (first < 0) throw new Error(`source_drift:${label}`);
  if (source.indexOf(before, first + before.length) >= 0) throw new Error(`ambiguous_anchor:${label}`);
  return `${source.slice(0, first)}${after}${source.slice(first + before.length)}`;
}

function appendSection(source, marker, section) {
  if (source.includes(marker)) return source;
  const eol = eolOf(source);
  return `${source.replace(/\s*$/u, "")}${eol}${eol}${withEol(section.trim(), eol)}${eol}`;
}

function patchCh02(chapter) {
  if (chapter.chapter_id !== "CH02") throw new Error("chapter_anchor_drift:CH02");
  const pier = chapter.events.find((event) => event.event_id === "EV_CH02_PIER_BARGAIN");
  if (!pier) throw new Error("missing_event:EV_CH02_PIER_BARGAIN");
  const fallback = [
    { op: "set_flag", target: "flag:baek_forge_destroyed", value: true, meta: { if: "!flag:baek_dohyeong_resolved_p1" } },
    { op: "set_flag", target: "flag:baek_dohyeong_network_disabled", value: true, meta: { if: "!flag:baek_dohyeong_resolved_p1" } },
    { op: "set_flag", target: "flag:baek_dohyeong_expelled", value: true, meta: { if: "!flag:baek_dohyeong_resolved_p1" } },
    { op: "set_flag", target: "flag:baek_dohyeong_resolved_p1", value: true, meta: { if: "!flag:baek_dohyeong_resolved_p1" } }
  ];
  pier.on_enter_effects ??= [];
  const existing = pier.on_enter_effects.filter((effect) => fallback.some((candidate) => candidate.target === effect.target));
  if (existing.length === 0) pier.on_enter_effects.push(...fallback);
  else if (JSON.stringify(existing) !== JSON.stringify(fallback)) throw new Error("baek_fallback_drift");
  return chapter;
}

function normalizeChapter(rawChapter) {
  const nodes = Array.isArray(rawChapter.nodes) ? rawChapter.nodes : [];
  const events = Array.isArray(rawChapter.events) ? rawChapter.events : [];
  return {
    ...rawChapter,
    objectives: Array.isArray(rawChapter.objectives) ? rawChapter.objectives : [],
    quest_tracks: Array.isArray(rawChapter.quest_tracks) ? rawChapter.quest_tracks : [],
    nodes,
    nodes_by_id: Object.fromEntries(nodes.map((node) => [node.node_id, node])),
    node_order: nodes.map((node) => node.node_id),
    events,
    events_by_id: Object.fromEntries(events.map((event) => [event.event_id, event])),
    event_order: Object.fromEntries(events.map((event, index) => [event.event_id, index])),
    ending_matrix: Array.isArray(rawChapter.ending_matrix) ? rawChapter.ending_matrix : []
  };
}

function patchCh05(chapter) {
  if (chapter.chapter_id !== "CH05") throw new Error("chapter_anchor_drift:CH05");
  const mirror = chapter.ending_matrix.find((rule) => rule.ending_id === "P1_END_MIRROR_WITNESS");
  const ashen = chapter.ending_matrix.find((rule) => rule.ending_id === "P1_END_ASHEN_ESCAPE");
  if (!mirror || !ashen) throw new Error("ending_anchor_missing");

  const expectedMirror = [
    "route.truth=truth",
    "route.compassion=rescue",
    "route.control=bypass",
    "flag:part1_hidden_evidence_ch05",
    "flag:ch05_kim_ara_alive"
  ];
  const lockedMirror = [
    "route.truth=truth",
    "route.compassion=rescue",
    "route.control=bypass",
    "flag:part1_evidence_bundle_complete",
    "flag:part1_hidden_evidence_ch05",
    "flag:ch05_kim_ara_alive"
  ];
  if (JSON.stringify(mirror.conditions) === JSON.stringify(expectedMirror)) mirror.conditions = lockedMirror;
  else if (JSON.stringify(mirror.conditions) !== JSON.stringify(lockedMirror)) throw new Error("mirror_condition_drift");

  const expectedAshen = ["route.strain>=7|!flag:ch05_kim_ara_alive|!flag:part1_hidden_evidence_ch05"];
  const lockedAshen = ["route.strain>=7|!flag:ch05_kim_ara_alive|!flag:part1_evidence_bundle_complete"];
  if (JSON.stringify(ashen.conditions) === JSON.stringify(expectedAshen)) ashen.conditions = lockedAshen;
  else if (JSON.stringify(ashen.conditions) !== JSON.stringify(lockedAshen)) throw new Error("ashen_condition_drift");
  if (ashen.priority === 10) ashen.priority = 110;
  else if (ashen.priority !== 110) throw new Error("ashen_priority_drift");

  for (const key of axisKeys) {
    if (!chapter.carryover_keys.includes(key)) chapter.carryover_keys.push(key);
  }

  const dataAccess = chapter.events.find((event) => event.event_id === "EV_CH05_DATA_ACCESS");
  if (!dataAccess) throw new Error("missing_event:EV_CH05_DATA_ACCESS");
  dataAccess.text.scene_blocks ??= [];
  const blockId = "EV_CH05_DATA_ACCESS_selection_schema";
  const expectedBlock = {
    block_id: blockId,
    kind: "system",
    lines: [
      "인증 열이 네 칸으로 펼쳐진다. 신원, 검역, 경로, 수용량. 네 항목 중 하나라도 비면 이름은 명단 밖으로 밀려난다.",
      "결재자 이름은 지워져 있다. 직책 코드 뒤에는 같은 승인 해시만 세 번 반복된다."
    ]
  };
  const existingBlock = dataAccess.text.scene_blocks.find((block) => block.block_id === blockId);
  if (!existingBlock) {
    const consequenceIndex = dataAccess.text.scene_blocks.findIndex((block) => block.block_id === "EV_CH05_DATA_ACCESS_lit_consequence");
    if (consequenceIndex < 0) throw new Error("missing_seed_insertion_anchor");
    dataAccess.text.scene_blocks.splice(consequenceIndex, 0, expectedBlock);
  } else if (JSON.stringify(existingBlock) !== JSON.stringify(expectedBlock)) {
    throw new Error("selection_schema_block_drift");
  }
  return chapter;
}

function transformService(source) {
  source = replaceOnceOrKeep(source,
`export const CAMPAIGN_HANDOFF_STORAGE_KEY = "donggrol:campaign-handoff:v1";

export interface CampaignHandoffRecord {`,
`export const CAMPAIGN_HANDOFF_STORAGE_KEY = "donggrol:campaign-handoff:v1";

export const PART1_CAMPAIGN_AXIS_STAT_KEYS = [
  "campaign.P1.axis.record",
  "campaign.P1.axis.rescue",
  "campaign.P1.axis.order",
  "campaign.P1.axis.debt"
] as const;

export interface Part1CampaignAxes {
  record: number;
  rescue: number;
  order: number;
  debt: number;
}

export function hasCompletePart1Evidence(flags: Record<string, FlagValue>): boolean {
  return [1, 2, 3, 4].every((chapter) => flags[\`part1_evidence_ch0\${chapter}\`] === true);
}

function truthy(value: unknown): number {
  return value === true ? 1 : 0;
}

export function derivePart1CampaignAxes(
  stats: Record<string, StatValue>,
  flags: Record<string, FlagValue>
): Part1CampaignAxes {
  const evidenceComplete = hasCompletePart1Evidence(flags);
  const record = truthy(stats["route.truth"] === "truth")
    + truthy(evidenceComplete)
    + truthy(flags.baek_ledger_seized === true && flags.p2_selection_prefix_clue === true);
  const rescue = truthy(stats["route.compassion"] === "rescue")
    + truthy(flags.ch05_kim_ara_alive === true)
    + truthy(flags.rescued_writer === true);
  const order = truthy(stats["route.control"] === "lock")
    + truthy(flags.ch05_data_first === true)
    + truthy(stats["route.truth"] === "silence");
  const debt = Math.max(0, Number(stats["route.strain"] ?? 0))
    + truthy(flags.ch05_kim_ara_alive !== true)
    + truthy(!evidenceComplete)
    + truthy(flags.left_writer === true)
    + truthy(stats["route.underworld"] === "forge");
  return { record, rescue, order, debt };
}

export function part1CampaignAxisStats(axes: Part1CampaignAxes): Record<string, number> {
  return {
    "campaign.P1.axis.record": axes.record,
    "campaign.P1.axis.rescue": axes.rescue,
    "campaign.P1.axis.order": axes.order,
    "campaign.P1.axis.debt": axes.debt
  };
}

export interface CampaignHandoffRecord {`,
    "service-axis-helper");

  source = replaceOnceOrKeep(source,
`  "p3.power_margin",
  "p3.sacrifice_load"
] as const;`,
`  "p3.power_margin",
  "p3.sacrifice_load",
  ...PART1_CAMPAIGN_AXIS_STAT_KEYS
] as const;`,
    "service-axis-keys");

  source = replaceOnceOrKeep(source,
`function isAllowedLineageStatKey(key: string): boolean {
  return CAMPAIGN_LINEAGE_STAT_KEY_SET.has(key) || /^campaign\\.P[1-4]\\.ending_id$/u.test(key);
}`,
`function isAllowedLineageStatKey(key: string): boolean {
  return CAMPAIGN_LINEAGE_STAT_KEY_SET.has(key)
    || /^campaign\\.P[1-4]\\.ending_id$/u.test(key)
    || /^campaign\\.P[1-4]\\.axis\\.(?:record|rescue|order|debt)$/u.test(key);
}`,
    "service-axis-validation");
  return source;
}

function transformRuntimeStore(source) {
  source = replaceOnceOrKeep(source,
`import { hydrateCampaignHandoff, persistCampaignHandoff } from "../services/campaignHandoff";`,
`import {
  derivePart1CampaignAxes,
  hasCompletePart1Evidence,
  hydrateCampaignHandoff,
  part1CampaignAxisStats,
  persistCampaignHandoff
} from "../services/campaignHandoff";`,
    "runtime-store-import");
  source = replaceOnceOrKeep(source,
`  const evidenceComplete =
    runtime.flags["part1_evidence_ch01"] === true &&
    runtime.flags["part1_evidence_ch02"] === true &&
    runtime.flags["part1_evidence_ch03"] === true &&
    runtime.flags["part1_evidence_ch04"] === true;

  runtime.flags["part1_evidence_bundle_complete"] = evidenceComplete;`,
`  const evidenceComplete = hasCompletePart1Evidence(runtime.flags);
  runtime.flags["part1_evidence_bundle_complete"] = evidenceComplete;
  Object.assign(runtime.stats, part1CampaignAxisStats(derivePart1CampaignAxes(runtime.stats, runtime.flags)));`,
    "runtime-store-evidence-axis");
  return source;
}

function transformIndex(source) {
  return replaceOnceOrKeep(source,
`  CAMPAIGN_HANDOFF_STORAGE_KEY,
  createCampaignLineageSnapshot,
  persistCampaignHandoffRecord
} from "./services/campaignHandoff";`,
`  CAMPAIGN_HANDOFF_STORAGE_KEY,
  PART1_CAMPAIGN_AXIS_STAT_KEYS,
  createCampaignLineageSnapshot,
  derivePart1CampaignAxes,
  hasCompletePart1Evidence,
  part1CampaignAxisStats,
  persistCampaignHandoffRecord
} from "./services/campaignHandoff";`,
    "runtime-index-axis-exports");
}

function transformRuntimePackage(source) {
  const packageJson = JSON.parse(source);
  packageJson.exports["./campaign-handoff"] = "./src/services/campaignHandoff.ts";
  return `${JSON.stringify(packageJson, null, 2)}\n`;
}

function transformSurvival(source) {
  const rootImport = `import { hasCompletePart1Evidence } from "@donggrol/app-runtime";`;
  const handoffImport = `import { hasCompletePart1Evidence } from "@donggrol/app-runtime/campaign-handoff";`;
  const endingImport = `import { resolvePart1EndingRule, type EndingMatrixRule } from "@donggrol/app-runtime/ending-resolver";`;
  if (source.includes(rootImport)) source = source.replace(rootImport, handoffImport);
  else source = replaceOnceOrKeep(source, endingImport, `${handoffImport}\n${endingImport}`, "survival-evidence-import");
  source = replaceOnceOrKeep(source,
`  const resolution = resolvePart1EndingRule(
    endingMatrix,
    (condition) => checkConditions([condition], state)
  );`,
`  const endingState = {
    ...state,
    flags: {
      ...state.flags,
      part1_evidence_bundle_complete: hasCompletePart1Evidence(state.flags)
    }
  };
  const resolution = resolvePart1EndingRule(
    endingMatrix,
    (condition) => checkConditions([condition], endingState)
  );`,
    "survival-evidence-derivation");
  return source;
}

function transformPart1Handoff(source) {
  source = replaceOnceOrKeep(source,
`  createCampaignLineageSnapshot,
  getPart1EndingDefinition,
  persistCampaignHandoffRecord,`,
`  PART1_CAMPAIGN_AXIS_STAT_KEYS,
  createCampaignLineageSnapshot,
  derivePart1CampaignAxes,
  getPart1EndingDefinition,
  hasCompletePart1Evidence,
  part1CampaignAxisStats,
  persistCampaignHandoffRecord,`,
    "part1-handoff-imports");
  source = replaceOnceOrKeep(source,
`const PART1_CARRYOVER_KEYS = [
  "route.truth",
  "route.compassion",
  "route.control",
  "route.underworld",
  "route.strain"
] as const;`,
`const PART1_CARRYOVER_KEYS = [
  "route.truth",
  "route.compassion",
  "route.control",
  "route.underworld",
  "route.strain"
] as const;

const PART1_HANDOFF_KEYS = [
  ...PART1_CARRYOVER_KEYS,
  ...PART1_CAMPAIGN_AXIS_STAT_KEYS
] as const;`,
    "part1-handoff-keyset");
  source = replaceOnceOrKeep(source,
`  const evidenceBundleComplete = Boolean(
    state.flags.part1_evidence_bundle_complete || state.flags.part1_hidden_evidence_ch05
  );`,
`  const evidenceBundleComplete = hasCompletePart1Evidence(state.flags);`,
    "part1-handoff-evidence-truth");
  source = replaceOnceOrKeep(source,
`  const relationshipStats = Object.fromEntries(`,
`  const axisStats = part1CampaignAxisStats(derivePart1CampaignAxes(routeStats, {
    ...state.flags,
    part1_evidence_bundle_complete: evidenceBundleComplete
  }));
  const relationshipStats = Object.fromEntries(`,
    "part1-handoff-axis-derivation");
  source = replaceOnceOrKeep(source,
`    carryoverKeys: [...PART1_CARRYOVER_KEYS],
    stats: { ...routeStats, ...relationshipStats },`,
`    carryoverKeys: [...PART1_HANDOFF_KEYS],
    stats: { ...routeStats, ...axisStats, ...relationshipStats },`,
    "part1-lineage-axis-stats");
  source = replaceOnceOrKeep(source,
`    carryover_keys: [...PART1_CARRYOVER_KEYS],`,
`    carryover_keys: [...PART1_HANDOFF_KEYS],`,
    "part1-record-axis-keys");
  return source;
}

function transformEndingTests(source) {
  source = replaceOnceOrKeep(source,
`const endingMatrix = chapter.ending_matrix;

function state`,
`const endingMatrix = chapter.ending_matrix;
const COMPLETE_EVIDENCE = {
  part1_evidence_ch01: true,
  part1_evidence_ch02: true,
  part1_evidence_ch03: true,
  part1_evidence_ch04: true,
};

function state`,
    "ending-test-evidence-fixture");
  source = source.replaceAll(
    "flags: { part1_hidden_evidence_ch05: true, ch05_kim_ara_alive: true },",
    "flags: { ...COMPLETE_EVIDENCE, part1_hidden_evidence_ch05: true, ch05_kim_ara_alive: true },"
  );
  source = replaceOnceOrKeep(source,
`    flags: { ch05_kim_ara_alive: true },`,
`    flags: { ...COMPLETE_EVIDENCE, ch05_kim_ara_alive: true },`,
    "ending-test-signal-evidence");
  source = replaceOnceOrKeep(source,
`  ["P1_END_SMUGGLER_TIDE", {
    stats: { "route.underworld": "forge", "route.control": "bypass" },
  }],`,
`  ["P1_END_SMUGGLER_TIDE", {
    stats: { "route.underworld": "forge", "route.control": "bypass" },
    flags: { ...COMPLETE_EVIDENCE, ch05_kim_ara_alive: true },
  }],`,
    "ending-test-smuggler-evidence");
  source = source.replaceAll(
    "flags: { ch05_data_first: true },",
    "flags: { ...COMPLETE_EVIDENCE, ch05_data_first: true, ch05_kim_ara_alive: true },"
  );
  source = replaceOnceOrKeep(source,
`const direct = resolvePart1EndingRule(`,
`const mirrorWithoutFullEvidence = state({
  stats: { "route.truth": "truth", "route.compassion": "rescue", "route.control": "bypass" },
  flags: { ...COMPLETE_EVIDENCE, part1_evidence_ch03: false, part1_hidden_evidence_ch05: true, ch05_kim_ara_alive: true },
});
check("거울 노선도 CH01~04 증거 하나가 비면 잿빛 탈출", selectPart1Ending(mirrorWithoutFullEvidence, endingMatrix).endingId === "P1_END_ASHEN_ESCAPE");

const mirrorWithCollapse = state({
  stats: { "route.truth": "truth", "route.compassion": "rescue", "route.control": "bypass", "route.strain": 7 },
  flags: { ...COMPLETE_EVIDENCE, part1_hidden_evidence_ch05: true, ch05_kim_ara_alive: true },
});
check("거울 조건과 겹쳐도 긴장 7이면 잿빛 탈출 우선", selectPart1Ending(mirrorWithCollapse, endingMatrix).endingId === "P1_END_ASHEN_ESCAPE");

const smugglerWithoutAra = state({
  stats: { "route.underworld": "forge", "route.control": "bypass" },
  flags: { ...COMPLETE_EVIDENCE, ch05_kim_ara_alive: false },
});
check("밀수 노선과 겹쳐도 김아라 상실이면 잿빛 탈출 우선", selectPart1Ending(smugglerWithoutAra, endingMatrix).endingId === "P1_END_ASHEN_ESCAPE");

const staleBundleTrue = state({
  stats: { "route.truth": "truth", "route.compassion": "rescue", "route.control": "bypass" },
  flags: { ...COMPLETE_EVIDENCE, part1_evidence_ch02: false, part1_evidence_bundle_complete: true, part1_hidden_evidence_ch05: true, ch05_kim_ara_alive: true },
});
check("stale bundle=true보다 CH01~04 원본 증거가 우선", selectPart1Ending(staleBundleTrue, endingMatrix).endingId === "P1_END_ASHEN_ESCAPE");

const staleBundleFalse = state({
  stats: { "route.truth": "truth", "route.compassion": "rescue", "route.control": "bypass" },
  flags: { ...COMPLETE_EVIDENCE, part1_evidence_bundle_complete: false, part1_hidden_evidence_ch05: true, ch05_kim_ara_alive: true },
});
check("stale bundle=false여도 CH01~04 원본 증거가 완성되면 거울의 증언", selectPart1Ending(staleBundleFalse, endingMatrix).endingId === "P1_END_MIRROR_WITNESS");

const direct = resolvePart1EndingRule(`,
    "ending-test-collapse-overrides");
  source = replaceOnceOrKeep(source,
`  (condition) => checkConditions([condition], priorityState)
);`,
`  (condition) => checkConditions([condition], {
    ...priorityState,
    flags: { ...priorityState.flags, part1_evidence_bundle_complete: true }
  })
);`,
    "ending-test-direct-derived-bundle");
  return source;
}

function transformEnhancementGenerator(source) {
  return replaceOnceOrKeep(source,
`    priority: 10,
    hint: "피로가 과도하게 쌓이거나 김아라를 놓치거나, 증거 수집에 실패하면 이 결말로 떨어진다.",
    conditions: ["route.strain>=7|!flag:ch05_kim_ara_alive|!flag:part1_evidence_bundle_complete"]`,
`    priority: 110,
    hint: "피로가 과도하게 쌓이거나 김아라를 놓치거나, 증거 수집에 실패하면 다른 노선보다 먼저 이 결말로 떨어진다.",
    conditions: ["route.strain>=7|!flag:ch05_kim_ara_alive|!flag:part1_evidence_bundle_complete"]`,
    "enhancement-generator-ashen-priority");
}

function transformSimulator(source) {
  return replaceOnceOrKeep(source,
`function resolveChapterEnding(chapterInfo, state, warnings) {
  const rules = [...toArray(chapterInfo.chapter.ending_matrix)].sort(`,
`function resolveChapterEnding(chapterInfo, state, warnings) {
  if (chapterInfo.chapterId === "CH05") {
    state.flags.part1_evidence_bundle_complete = [1, 2, 3, 4].every(
      (chapter) => state.flags[\`part1_evidence_ch0\${chapter}\`] === true
    );
  }
  const rules = [...toArray(chapterInfo.chapter.ending_matrix)].sort(`,
    "simulator-evidence-derivation");
}

const PREVIEW_BOILERPLATE = [
  /감수하고 .*노린다.*실패하면.*남는다/u,
  /무릅쓰는 대신.*챙긴다.*발목을 잡는다/u,
  /먼저 잡고 빠진다.*다만.*함께 남는다/u,
  /필요하다면.*받아들인다.*그만큼.*따라온다/u,
  /챙긴다\. 대신.*생기고.*커진다/u,
  /(을|를) 얻고 .*(을|를) 치른다\./u,
  /(을|를) (얻는다|치른다)\.( 이어서 |$)/u,
  /노선을 굳힌다\./u
];

const ROUTE_VALUES = {
  "route.truth": new Set(["truth", "silence", "probe", "witness", "forensics"]),
  "route.compassion": new Set(["rescue", "pragmatic"]),
  "route.control": new Set(["lock", "bypass", "push", "assault", "hold", "breach", "repurpose", "stabilize", "advance", "raid", "medical_priority", "survivor_priority", "logistics"]),
  "route.underworld": new Set(["forge", "clean", "force", "service", "broker"])
};
const PREVIEW_AXIS_TARGETS = new Set(["route.truth_score", "route.compassion_score", "route.control_score", "route.underworld_score", "route.strain"]);
const PREVIEW_STAT_TARGETS = new Set(["noise", "injury", "contamination", "carry_weight", "reserve_lane"]);
const PREVIEW_DIRECT_OPS = new Set(["grant_item", "remove_item", "grant_loot_table", "add_trust", "add_reputation"]);
const PREVIEW_AUTHORITY_HASHES = [
  "d3fef7b5653bb4dbadc3b9d8dcd1d70af0cb1fac20dd013602da784b15dce498",
  "8378ab746cdda83a2d6528137df538b1f94832b1f2739d260a1ff905f657be0b",
  "b7aca833974c30e5c6a12ce2c051c3e875385ac1ba6b5f4e5c01d90f3d06a39c",
  "b528f192c45eaf28b9df102775793c9aacc22036b597c07cbdd2ca17d7c0a13b",
  "c9312cb6268106c0672a3c178506d148e445a98c3a1b2afef4b6b0e07bdca18c"
];

function isMaterialPreviewChoice(choice) {
  return (choice.effects ?? []).some((effect) => {
    const target = String(effect.target ?? "");
    if (PREVIEW_DIRECT_OPS.has(effect.op)) return true;
    if (PREVIEW_AXIS_TARGETS.has(target) || PREVIEW_STAT_TARGETS.has(target)) return true;
    return (effect.op === "set_route" || effect.op === "set_value")
      && ROUTE_VALUES[target]?.has(String(effect.value ?? ""));
  });
}

function historicalPreviewRows() {
  const rows = [];
  const authoritySources = [];
  for (let chapterNumber = 1; chapterNumber <= 5; chapterNumber += 1) {
    const chapterId = `CH${String(chapterNumber).padStart(2, "0")}`;
    const authorityPath = path.join(previewAuthorityRoot, `ch${String(chapterNumber).padStart(2, "0")}.json`);
    const authorityBytes = fs.readFileSync(authorityPath);
    const authorityHash = sha256(authorityBytes);
    if (authorityHash !== PREVIEW_AUTHORITY_HASHES[chapterNumber - 1]) throw new Error(`preview_authority_hash_drift:${chapterId}`);
    authoritySources.push({ chapter_id: chapterId, path: authorityPath, sha256: authorityHash, bytes: authorityBytes.length });
    const chapter = JSON.parse(authorityBytes.toString("utf8"));
    for (const event of chapter.events ?? []) {
      for (const choice of event.choices ?? []) {
        const preview = String(choice.preview ?? "");
        if (preview && isMaterialPreviewChoice(choice) && !PREVIEW_BOILERPLATE.some((pattern) => pattern.test(preview))) {
          rows.push([chapterId, event.event_id, choice.choice_id, preview]);
        }
      }
    }
  }
  const rowProjection = sha256(Buffer.from(JSON.stringify(rows), "utf8"));
  const idProjection = sha256(Buffer.from(JSON.stringify(rows.map((row) => row.slice(0, 3))), "utf8"));
  if (rows.length !== 48 || rowProjection !== "b671f4f629525c2167e6205f9a79ba24cefa6bae4718f639b6fb032a7c577178" || idProjection !== "0bb4f49ee3f7ced9979ae786bdb6eb40e33b3e7fd97cd70221dc646f7d1ce9b8") {
    throw new Error(`preview_authority_projection_drift:${rows.length}:${rowProjection}:${idProjection}`);
  }
  return { rows, authoritySources, rowProjection, idProjection };
}

function buildPreviewManifest(chapters) {
  const historical = historicalPreviewRows();
  const live = new Map();
  for (const chapter of Object.values(chapters)) {
    for (const event of chapter.events ?? []) {
      for (const choice of event.choices ?? []) live.set(`${chapter.chapter_id}/${event.event_id}/${choice.choice_id}`, String(choice.preview ?? ""));
    }
  }
  const choices = historical.rows.map(([chapterId, eventId, choiceId, preview]) => {
    const key = `${chapterId}/${eventId}/${choiceId}`;
    if (!live.has(key)) throw new Error(`historical_preview_choice_missing:${key}`);
    const currentPreview = live.get(key);
    const historicalHash = sha256(Buffer.from(preview, "utf8"));
    const currentHash = sha256(Buffer.from(currentPreview, "utf8"));
    const exception = choiceId === "ch05_cooling_break";
    if (!exception && historicalHash !== currentHash) throw new Error(`historical_preview_changed:${key}`);
    if (exception && (historicalHash !== "edc034c44d59f4c9849c0cc0ef25833d1891b529ebaf42ba1db07f542496bfbb" || currentHash !== "4d001cb1307d943d6dbce1951085db4ffbefa3cca2f257534968aa26daf8327d")) {
      throw new Error(`truth_repair_exception_drift:${key}`);
    }
    return {
      chapter_id: chapterId,
      event_id: eventId,
      choice_id: choiceId,
      historical_preview_sha256: historicalHash,
      accepted_preview_sha256: currentHash,
      status: exception ? "accepted_truth_repair_exception" : "historical_hash_unchanged"
    };
  });
  const acceptedProjection = sha256(Buffer.from(JSON.stringify(historical.rows.map(([chapterId, eventId, choiceId]) => [chapterId, eventId, choiceId, live.get(`${chapterId}/${eventId}/${choiceId}`)])), "utf8"));
  if (acceptedProjection !== "d2f9c72655691c05329b39ed70572ed23ce2c411298bafbb0d0c0a038b6897e6") throw new Error(`accepted_preview_projection_drift:${acceptedProjection}`);
  return {
    schema: "donggrol.part1.authored_preview_invariance.v1",
    authority: "2026-08-09 first repair prechange backup",
    historical_count: 48,
    unchanged_count: 47,
    accepted_truth_repair_exception_count: 1,
    historical_string_projection_sha256: historical.rowProjection,
    accepted_string_projection_sha256: acceptedProjection,
    id_projection_sha256: historical.idProjection,
    authority_sources: historical.authoritySources,
    exceptions: [{ choice_id: "ch05_cooling_break", reason: "기존 미리보기가 실제 효과에 없는 기력·부상 위험을 약속하여 실제 소음 +3 효과 기준으로 사실성 수정" }],
    choices
  };
}

function transformAuthorityDocs(relativePath, source) {
  if (relativePath === "docs/ops/PART1_NARRATIVE_SYSTEM_AUTHORITY_DRAFT.md") {
    return appendSection(source, "## 11. 2026-08-14 사용자 승인 정본 잠금", `
## 11. 2026-08-14 사용자 승인 정본 잠금

- 승인: \`APR-P1-CANON-LOCK-002\`, 사용자 문구 \`7개 승인할게 가자\`.
- \`P1_END_ASHEN_ESCAPE\`는 \`route.strain>=7\`, 김아라 상실, CH01~CH04 증거 묶음 실패 중 하나라도 발생하면 다른 노선보다 먼저 판정한다.
- \`P1_END_MIRROR_WITNESS\`는 CH01~CH04 전체 증거, CH05 숨은 증거, 김아라 생존과 기존 truth/rescue/bypass 노선을 모두 요구한다.
- 공통 \`record/rescue/order/debt\`는 기존 노선을 바꾸지 않는 P1 handoff 파생 영수증이다.
- CH05는 네 필드 코드와 익명 승인 해시만 보여 준다. 차문식 이름과 얼굴은 CH19 전까지 공개하지 않는다.
`);
  }
  if (relativePath === "docs/ops/PART1_P4_ANTAGONIST_ESCALATION_CONTRACT.md") {
    return appendSection(source, "## 8. 2026-08-14 사용자 승인 장기 정본", `
## 8. 2026-08-14 사용자 승인 장기 정본

- 백도형의 물리적 역할은 CH02에서 끝나며 이후에는 장부·패스·피해자 명단·녹취로만 회수한다.
- 안보경은 CH15 희생으로 사망하며 가짜 죽음이나 부활을 쓰지 않는다.
- 류세온은 P3~P4에서 선별·질서 논리를 방어하는 마지막 인간 얼굴이다.
- P4 다섯 엔딩은 세 정치 결과와 두 누적 메타 렌즈로 해석한다. \`Archive of Absence\`는 단순 실패가 아니고 \`Last Receiver\`는 완전 성공이 아니다.
- 파트 간 \`record/rescue/order/debt\`는 로컬 route ID를 대체하지 않는 파생 handoff 축이다.
`);
  }
  if (relativePath === "private/story/world/story-bible/README.md") {
    source = replaceOnceOrKeep(source,
      "- 플레이어용 본문은 `3개 엔딩 선택지`를 모두 열어 두고, 정사는 별도 문서에서만 다룬다.",
      "- 플레이어용 본문은 P4의 `3개 정치 결말 + 2개 누적 메타 결말`을 모두 열어 두고, 기본 연속성은 별도 문서에서만 다룬다.",
      "story-readme-ending-count");
    return replaceOnceOrKeep(source,
      "- 엔딩은 본문에서 `선별 유지`, `선별 파괴`, `기록 공개 후 제한적 재설계` 3개를 모두 살아 있게 두고, 공식 정사는 `CANON_APPENDIX_01_20.md`에서만 선언한다.",
      "- 엔딩은 `선별 유지`, `선별 파괴`, `기록 공개 후 제한적 재설계`의 정치 결과 3개와 `부재자 보관실`, `마지막 수신자`의 누적 메타 렌즈 2개를 모두 살아 있게 둔다. 기본 연속성은 `CANON_APPENDIX_01_20.md`에서만 선언한다.",
      "story-readme-ending-authority");
  }
  if (relativePath === "private/story/world/story-bible/CANON_APPENDIX_01_20.md") {
    return appendSection(source, "## 플레이 가능 엔딩과 기본 연속성의 분리", `
## 플레이 가능 엔딩과 기본 연속성의 분리

- 플레이어 저장의 실제 엔딩이 최우선이다. 이 문서의 기본 연속성은 저장 없는 다음 파트 시작, 소설, 홍보물에만 사용한다.
- P4는 정치 결과 3개와 누적 메타 렌즈 2개의 다섯 엔딩을 가진다.
- \`부재자 보관실\`은 누락된 사람을 제도적으로 기억하는 렌즈이며 단순 실패가 아니다.
- \`마지막 수신자\`는 판결과 명단이 다른 공동체로 전달되는 렌즈이며 완전 성공이나 새 비밀 흑막을 뜻하지 않는다.
`);
  }
  if (relativePath === "private/story/world/story-bible/CHARACTER_NETWORK_01_20.md") {
    source = replaceOnceOrKeep(source,
      "| 백도형 | CH02 | CH05 흔적, CH08, CH10 | 위조 문서, 하위 통제자, 증언 매개 | 말단 관리인에서 포획 가능한 증언원으로 전환 | CH10 `생포 후 기록 증언 확보`로 확정 |",
      "| 백도형 | CH02 | CH05 흔적, CH08·CH10 증거 회수 | 위조 문서, 하위 통제자, 증거 매개 | 절차를 팔던 개인 악역의 책임을 CH02에서 종결 | CH02 구금 또는 추방. 이후 본인이 아니라 장부·패스·피해자 명단·녹취만 재등장 |",
      "character-network-baek-row");
    return replaceOnceOrKeep(source,
      "- `백도형`: CH10에서 생포 후 기록 증언 확보로 닫는다.",
      "- `백도형`: CH02에서 구금 또는 추방으로 물리적 역할을 닫고, CH05·08·10에서는 압수 증거만 회수한다.",
      "character-network-baek-close");
  }
  if (relativePath === "private/story/world/story-bible/PART_BIBLE_P3.md") {
    source = replaceOnceOrKeep(source,
      "| 증언 축 | 류세온 | 살아남은 증언과 대기열의 감정을 챕터마다 전면으로 끌어올리는 연결점 |",
      "| 질서 반대축 | 류세온 | 수용량과 계산된 질서를 옹호하며 안보경의 현장 책임과 끝까지 충돌하는 체제의 인간 얼굴 |",
      "part-bible-p3-ryu-row");
    source = replaceOnceOrKeep(source,
      "- 류세온은 기록과 군중 사이의 감정 압력을 끌어오는 존재로 기능하며, Part 4에서 공개 심판과 방송 국면으로 자연스럽게 넘어가는 감정 레일을 만든다.",
      "- 류세온은 기록과 군중의 감정 대변자가 아니다. 안보경의 구체적 희생 앞에서도 선별 질서를 방어하고, Part 4 공개 심판에서 그 논리가 인간의 얼굴로 다시 평가받게 한다.",
      "part-bible-p3-ryu-role");
    return appendSection(source, "## CH15 사망 정본", `
## CH15 사망 정본

- 안보경은 CH15에서 릴레이를 고정하고 사망한다. CH16 이후에는 렌치와 공구 가방, 바뀐 운영 규칙으로만 돌아온다.
- 생사 미확인 표현과 가짜 부활은 사용하지 않는다.
`);
  }
  if (relativePath === "private/story/world/story-bible/PART_BIBLE_P4.md") {
    source = replaceOnceOrKeep(source,
      "- 메인퀘스트: 최종 보딩 리스트와 카메라, 군중 흐름을 마지막으로 손대고 `세 가지 결말` 중 하나를 확정한다.",
      "- 메인퀘스트: 최종 보딩 리스트와 카메라, 군중 흐름을 마지막으로 손대고 `세 정치 결말 + 두 누적 메타 결말` 중 하나를 확정한다.",
      "part-bible-p4-ending-count");
    return replaceOnceOrKeep(source,
`### Ending C: Witnessed Redesign

- 방향: 공개 재설계
- 장면: 카메라가 켜진 상태에서 최종 리스트를 뜯어내고, 이름과 상태를 모두 앞에서 다시 읽는다.
- 감정: 가장 느리지만 가장 기억에 남는 결말
- 의미: 누가 살아남는가뿐 아니라, 어떤 절차가 정당한가를 끝까지 남긴다.

## 연출 원칙`,
`### Ending C: Witnessed Redesign

- 방향: 공개 재설계
- 장면: 카메라가 켜진 상태에서 최종 리스트를 뜯어내고, 이름과 상태를 모두 앞에서 다시 읽는다.
- 감정: 가장 느리지만 가장 기억에 남는 결말
- 의미: 누가 살아남는가뿐 아니라, 어떤 절차가 정당한가를 끝까지 남긴다.

### Ending D: Archive of Absence

- 방향: 누적 기록 렌즈
- 장면: 통과자 명단과 같은 크기의 부재자 서랍이 열리고 누락된 이름을 먼저 호명한다.
- 의미: 단순 실패가 아니라, 어떤 정치 결과에서도 삭제되지 않은 사람을 제도적으로 기억하는 결말이다.

### Ending E: Last Receiver

- 방향: 누적 전파 렌즈
- 장면: 판결문과 누락 명단이 관문 밖 마지막 수신자에게 도착하고 다른 공동체가 같은 질문을 읽기 시작한다.
- 의미: 완전 성공이나 새 흑막이 아니라 공개 기준을 둘러싼 다음 공동체 정치의 시작이다.

## 연출 원칙`,
      "part-bible-p4-meta-endings");
  }
  return source;
}

function buildMutations() {
  const mutations = new Map();

  const ch02Path = "private/content/data/chapters/ch02.json";
  const ch02 = patchCh02(JSON.parse(read(ch02Path).toString("utf8")));
  mutations.set(ch02Path, Buffer.from(`${JSON.stringify(ch02, null, 2)}\n`, "utf8"));

  const ch05Path = "private/content/data/chapters/ch05.json";
  const ch05 = patchCh05(JSON.parse(read(ch05Path).toString("utf8")));
  mutations.set(ch05Path, Buffer.from(`${JSON.stringify(ch05, null, 2)}\n`, "utf8"));

  const packPath = "public/runtime-content/game-content-pack.json";
  const pack = JSON.parse(read(packPath).toString("utf8"));
  const normalizedP1 = {};
  for (let chapterNumber = 1; chapterNumber <= 5; chapterNumber += 1) {
    const chapterId = `CH${String(chapterNumber).padStart(2, "0")}`;
    const privateChapter = chapterId === "CH02"
      ? ch02
      : chapterId === "CH05"
        ? ch05
        : JSON.parse(read(`private/content/data/chapters/ch${String(chapterNumber).padStart(2, "0")}.json`).toString("utf8"));
    normalizedP1[chapterId] = normalizeChapter(privateChapter);
    pack.chapters[chapterId] = normalizedP1[chapterId];
  }
  mutations.set(packPath, Buffer.from(`${JSON.stringify(pack, null, 2)}\n`, "utf8"));

  const transforms = new Map([
    ["apps/part1/src/utils/survival.ts", transformSurvival],
    ["apps/part1/src/utils/campaignHandoff.ts", transformPart1Handoff],
    ["packages/app-runtime/src/services/campaignHandoff.ts", transformService],
    ["packages/app-runtime/src/store/gameStore.ts", transformRuntimeStore],
    ["packages/app-runtime/src/index.ts", transformIndex],
    ["packages/app-runtime/package.json", transformRuntimePackage],
    ["scripts/test-part1-endings.ts", transformEndingTests],
    ["scripts/generate-part1-enhancements.mjs", transformEnhancementGenerator],
    ["scripts/simulate_agents.mjs", transformSimulator]
  ]);
  for (const [relativePath, transform] of transforms) {
    mutations.set(relativePath, Buffer.from(transform(read(relativePath).toString("utf8")), "utf8"));
  }

  const packagePath = "package.json";
  const packageJson = JSON.parse(read(packagePath).toString("utf8"));
  packageJson.scripts["ops:part1:canon-lock"] = "scripts\\ops-part1-canon-lock.bat";
  packageJson.scripts["qa:part1:canon-lock"] = "node scripts/audit-part1-canon-lock.mjs && node scripts/audit-part1-canon-lock.mjs --self-test-mirror && node scripts/audit-part1-canon-lock.mjs --self-test-ashen && node scripts/audit-part1-canon-lock.mjs --self-test-reveal && node scripts/audit-part1-canon-lock.mjs --self-test-baek && node scripts/audit-part1-canon-lock.mjs --self-test-runtime-index && npx tsx scripts/test-part1-campaign-axes.ts && npm run qa:part2-p4:narrative-invariance";
  if (!packageJson.scripts["qa:part1:content-guard"].includes("qa:part1:canon-lock")) {
    packageJson.scripts["qa:part1:content-guard"] += " && npm run qa:part1:canon-lock";
  }
  mutations.set(packagePath, Buffer.from(`${JSON.stringify(packageJson, null, 2)}\n`, "utf8"));

  const previewManifest = buildPreviewManifest(normalizedP1);
  mutations.set("docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json", Buffer.from(`${JSON.stringify(previewManifest, null, 2)}\n`, "utf8"));

  for (const relativePath of targets.filter((target) => target.endsWith(".md"))) {
    const source = read(relativePath).toString("utf8");
    mutations.set(relativePath, Buffer.from(transformAuthorityDocs(relativePath, source), "utf8"));
  }
  return mutations;
}

function chapterProjection(pack, first, last) {
  const subset = {};
  for (let chapterNumber = first; chapterNumber <= last; chapterNumber += 1) {
    const chapterId = `CH${String(chapterNumber).padStart(2, "0")}`;
    subset[chapterId] = pack.chapters[chapterId];
  }
  return sha256(Buffer.from(JSON.stringify(subset), "utf8"));
}

function previewProjection(pack) {
  const rows = [];
  for (let chapterNumber = 1; chapterNumber <= 5; chapterNumber += 1) {
    const chapterId = `CH${String(chapterNumber).padStart(2, "0")}`;
    for (const event of pack.chapters[chapterId].events) {
      for (const choice of event.choices ?? []) rows.push([chapterId, event.event_id, choice.choice_id, choice.preview ?? null]);
    }
  }
  return sha256(Buffer.from(JSON.stringify(rows), "utf8"));
}

function eventOrderProjection(pack) {
  const rows = [];
  for (let chapterNumber = 1; chapterNumber <= 5; chapterNumber += 1) {
    const chapterId = `CH${String(chapterNumber).padStart(2, "0")}`;
    rows.push([chapterId, pack.chapters[chapterId].events.map((event) => [event.event_id, (event.choices ?? []).map((choice) => choice.choice_id)])]);
  }
  return sha256(Buffer.from(JSON.stringify(rows), "utf8"));
}

function invariants() {
  const pack = JSON.parse(read("public/runtime-content/game-content-pack.json").toString("utf8"));
  return {
    p2_p4_projection_sha256: chapterProjection(pack, 6, 20),
    p1_choice_preview_sha256: previewProjection(pack),
    p1_event_choice_order_sha256: eventOrderProjection(pack)
  };
}

function rowsFor(mutations) {
  return targets.map((relativePath) => {
    const before = readMaybe(relativePath);
    const after = mutations.get(relativePath);
    if (!after) throw new Error(`mutation_missing:${relativePath}`);
    return {
      relative_path: relativePath,
      before_bytes: before.length,
      before_sha256: sha256(before),
      existed_before: before.length > 0,
      after_bytes: after.length,
      after_sha256: sha256(after),
      changed: !before.equals(after)
    };
  });
}

function writeBackup(rows) {
  const attempt = attemptId();
  const attemptRoot = path.join(backupRoot, attempt);
  for (const row of rows) {
    if (!row.existed_before) continue;
    const source = path.resolve(repoRoot, row.relative_path);
    const destination = path.resolve(attemptRoot, "files", row.relative_path);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(source, destination, fs.constants.COPYFILE_EXCL);
    const copy = fs.readFileSync(destination);
    if (copy.length !== row.before_bytes || sha256(copy) !== row.before_sha256) throw new Error(`backup_readback_failed:${row.relative_path}`);
  }
  const manifest = {
    schema: "donggrol.p1.canon_lock_backup.v1",
    attempt_id: attempt,
    created_at_utc: new Date().toISOString(),
    repo_root: repoRoot,
    fingerprint: gitFingerprint(),
    targets: rows
  };
  const manifestPath = path.join(attemptRoot, "manifest.prechange.json");
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  return { ...manifest, attempt_root: attemptRoot, manifest_path: manifestPath, manifest_sha256: sha256(fs.readFileSync(manifestPath)) };
}

function run(command, args) {
  const result = spawnSync(command, args, { cwd: repoRoot, encoding: "utf8", shell: false });
  if (result.status !== 0) throw new Error(`verification_failed:${command}:${args.join(" ")}:${result.stderr || result.stdout}`);
  return result.stdout.trim();
}

function runAudit() {
  const audit = JSON.parse(run(process.execPath, ["scripts/audit-part1-canon-lock.mjs"]));
  const tsxCli = path.resolve(repoRoot, "node_modules", "tsx", "dist", "cli.mjs");
  if (!fs.existsSync(tsxCli)) throw new Error(`missing_tsx_cli:${tsxCli}`);
  const axes = run(process.execPath, [tsxCli, "scripts/test-part1-campaign-axes.ts"]);
  const endings = run(process.execPath, [tsxCli, "scripts/test-part1-endings.ts"]);
  return { audit, axes, endings };
}

let attemptRoot = null;
try {
  if (apply && !confirmed) throw new Error("missing_confirmation:--confirm-part1-canon-lock");
  const mutations = buildMutations();
  const rows = rowsFor(mutations);
  const plan = {
    schema: "donggrol.p1.canon_lock_ops.v1",
    mode: apply ? "apply" : "plan",
    repo_root: repoRoot,
    backup_root: backupRoot,
    fingerprint: gitFingerprint(),
    target_count: rows.length,
    target_bytes: rows.reduce((sum, row) => sum + row.before_bytes, 0),
    changed_count: rows.filter((row) => row.changed).length,
    invariants: invariants(),
    targets: rows,
    required_apply_flags: ["--apply", "--confirm-part1-canon-lock"],
    excluded: ["CH06-CH20 JSON", "Toss", "Cloudflare", "TTS", "media", "git", "delete", "deploy"],
    writes_performed: false
  };
  if (!apply) {
    process.stdout.write(`${JSON.stringify(plan, null, 2)}\n`);
  } else {
    const backup = writeBackup(rows);
    attemptRoot = backup.attempt_root;
    const beforeInvariants = invariants();
    for (const row of rows) {
      if (row.changed) fs.writeFileSync(path.resolve(repoRoot, row.relative_path), mutations.get(row.relative_path));
    }
    const afterInvariants = invariants();
    for (const key of Object.keys(beforeInvariants)) {
      if (beforeInvariants[key] !== afterInvariants[key]) throw new Error(`protected_invariant_changed:${key}`);
    }
    const verification = runAudit();
    const afterRows = rowsFor(buildMutations());
    if (afterRows.some((row) => row.changed)) throw new Error("canon_lock_not_idempotent");
    const manifest = {
      schema: "donggrol.p1.canon_lock_apply.v1",
      status: "committed-precleanup",
      applied_at_utc: new Date().toISOString(),
      backup,
      before_invariants: beforeInvariants,
      after_invariants: afterInvariants,
      verification,
      after_targets: afterRows
    };
    const manifestPath = path.join(attemptRoot, "manifest.json");
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    process.stdout.write(`${JSON.stringify({ ...plan, writes_performed: true, backup, before_invariants: beforeInvariants, after_invariants: afterInvariants, verification, manifest_path: manifestPath, manifest_sha256: sha256(fs.readFileSync(manifestPath)) }, null, 2)}\n`);
  }
} catch (error) {
  if (attemptRoot) {
    const failure = {
      schema: "donggrol.p1.canon_lock_failure.v1",
      status: "failed-closed committed",
      failed_at_utc: new Date().toISOString(),
      error: error instanceof Error ? error.message : String(error)
    };
    fs.writeFileSync(path.join(attemptRoot, "failure.json"), `${JSON.stringify(failure, null, 2)}\n`, "utf8");
  }
  process.stderr.write(`${JSON.stringify({ pass: false, attempt_root: attemptRoot, error: error instanceof Error ? error.message : String(error) })}\n`);
  process.exitCode = 1;
}
