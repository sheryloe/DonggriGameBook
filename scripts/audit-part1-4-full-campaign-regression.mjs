import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { build } from "esbuild";

const root = process.cwd();
const selfTest = process.argv.find((argument) => argument.startsWith("--self-test-")) ?? null;
const writeReport = !process.argv.includes("--no-write");
const expectedChapterOrder = Array.from({ length: 20 }, (_, index) => `CH${String(index + 1).padStart(2, "0")}`);
const endingChapterIds = ["CH05", "CH10", "CH15", "CH20"];
const recallEventIds = ["EV_CH20_RECALL_P1", "EV_CH20_RECALL_P2", "EV_CH20_RECALL_P3"];
const recallArtKeys = ["ch20_recall_p1", "ch20_recall_p2", "ch20_recall_p3"];

function readJson(relativePath) {
  return JSON.parse(fs.readFileSync(path.join(root, relativePath), "utf8"));
}

function sha256File(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

function sha256Value(value) {
  return crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function clone(value) {
  return structuredClone(value);
}

async function importBundledModule(relativePath) {
  const result = await build({
    entryPoints: [path.join(root, relativePath)],
    bundle: true,
    platform: "node",
    format: "esm",
    write: false,
    logLevel: "silent"
  });
  const source = result.outputFiles[0].text;
  return import(`data:text/javascript;base64,${Buffer.from(source).toString("base64")}#${sha256Value(source)}`);
}

const pack = readJson(path.join("public", "runtime-content", "game-content-pack.json"));
const audioManifest = readJson(path.join("public", "runtime-content", "part2-4-audio-manifest.json"));
const p1BgmAudit = readJson(path.join("docs", "ops", "PART1_BGM_SYSTEM_AUDIT.json"));
const p24AudioAudit = readJson(path.join("docs", "ops", "PART2_4_AUDIO_RUNTIME_AUDIT.json"));
const humanEvidenceSpine = readJson(path.join("docs", "ops", "PART2_4_HUMAN_EVIDENCE_SPINE_AUDIT.json"));
const recallAssetReport = readJson(path.join("docs", "ops", "PART4_CAMPAIGN_RECALL_ASSETS.json"));
const artOverrides = readJson(path.join("packages", "app-runtime", "src", "assets", "runtimeArtOverrides.json"));
const sharedStoreSource = fs.readFileSync(path.join(root, "packages", "app-runtime", "src", "store", "gameStore.ts"), "utf8");
const rewardSource = fs.readFileSync(path.join(root, "packages", "app-runtime", "src", "engine", "rewards.ts"), "utf8");
const sharedAudioSource = fs.readFileSync(path.join(root, "packages", "app-runtime", "src", "engine", "soundManager.ts"), "utf8");
const p1StoreSource = fs.readFileSync(path.join(root, "apps", "part1", "src", "store", "gameStore.ts"), "utf8");
const p1AudioSource = fs.readFileSync(path.join(root, "apps", "part1", "src", "utils", "audio.ts"), "utf8");
const p1HandoffSource = fs.readFileSync(path.join(root, "apps", "part1", "src", "utils", "campaignHandoff.ts"), "utf8");

const [handoffModule, audioModule] = await Promise.all([
  importBundledModule(path.join("packages", "app-runtime", "src", "services", "campaignHandoff.ts")),
  importBundledModule(path.join("packages", "app-runtime", "src", "audio", "runtimeAudioManifest.ts"))
]);

function getPartId(chapterId) {
  const number = Number(chapterId.slice(2));
  if (number <= 5) return "P1";
  if (number <= 10) return "P2";
  if (number <= 15) return "P3";
  return "P4";
}

function eventEdges(chapter, event) {
  const targets = [
    event.next_event_id,
    event.fail_event_id,
    event.combat?.fail_event_id,
    event.combat?.setback_event_id,
    ...(event.choices ?? []).flatMap((choice) => [choice.next_event_id, choice.next_node_id])
  ].filter(Boolean);
  const expanded = [];
  for (const target of targets) {
    const node = chapter.nodes_by_id?.[target] ?? chapter.nodes.find((candidate) => candidate.node_id === target);
    if (node) expanded.push(...(node.event_ids ?? []));
    else expanded.push(target);
  }
  return [...new Set(expanded)];
}

function auditChapterGraph(chapterId) {
  const chapter = pack.chapters[chapterId];
  const entryNode = chapter.nodes_by_id?.[chapter.entry_node_id]
    ?? chapter.nodes.find((node) => node.node_id === chapter.entry_node_id);
  const starts = [...(entryNode?.event_ids ?? [])];
  const adjacency = new Map(chapter.events.map((event) => [event.event_id, eventEdges(chapter, event)]));
  const visited = new Set(starts);
  const queue = [...starts];
  while (queue.length > 0) {
    const current = queue.shift();
    for (const target of adjacency.get(current) ?? []) {
      if (adjacency.has(target) && !visited.has(target)) {
        visited.add(target);
        queue.push(target);
      }
    }
  }
  const terminalIds = [...visited].flatMap((eventId) => (adjacency.get(eventId) ?? []).filter((target) => target.startsWith("END_")));
  return {
    chapter_id: chapterId,
    entry_event_ids: starts,
    reachable_event_count: visited.size,
    total_event_count: chapter.events.length,
    boss_event_id: chapter.boss_event_id,
    boss_reachable: visited.has(chapter.boss_event_id),
    terminal_ids: [...new Set(terminalIds)],
    pass: starts.length > 0 && visited.has(chapter.boss_event_id) && terminalIds.length > 0
  };
}

function runtimeFor({ chapterId, nextChapterId, endingId, stats = {}, flags = {}, lineage = null, seed }) {
  return {
    current_chapter_id: chapterId,
    stats: clone(stats),
    flags: clone(flags),
    chapter_outcome: nextChapterId ? {
      campaign_complete: true,
      next_chapter_id: nextChapterId,
      ending_id: endingId
    } : null,
    part1_carry_flags: null,
    campaign_lineage: lineage ? clone(lineage) : null,
    run_seed: seed
  };
}

function roundTrip(value, mutate = false) {
  const restored = JSON.parse(JSON.stringify(value));
  if (mutate && restored && typeof restored === "object") delete restored.campaign_lineage;
  return restored;
}

function createMemoryStorage() {
  const values = new Map();
  return {
    get length() { return values.size; },
    clear() { values.clear(); },
    getItem(key) { return values.has(String(key)) ? values.get(String(key)) : null; },
    key(index) { return [...values.keys()][index] ?? null; },
    removeItem(key) { values.delete(String(key)); },
    setItem(key, value) { values.set(String(key), String(value)); }
  };
}

function hydrateThroughStorage(record, runtime, targetPartId) {
  const storage = createMemoryStorage();
  const hadWindow = Object.prototype.hasOwnProperty.call(globalThis, "window");
  const previousWindow = globalThis.window;
  try {
    globalThis.window = { localStorage: storage };
    const persisted = handoffModule.persistCampaignHandoffRecord(record);
    const raw = storage.getItem(handoffModule.CAMPAIGN_HANDOFF_STORAGE_KEY);
    const hydrated = handoffModule.hydrateCampaignHandoff(runtime, targetPartId);
    return { persisted, raw, hydrated, error: null };
  } catch (error) {
    return {
      persisted: false,
      raw: storage.getItem(handoffModule.CAMPAIGN_HANDOFF_STORAGE_KEY),
      hydrated: runtime,
      error: error instanceof Error ? error.message : String(error)
    };
  } finally {
    if (hadWindow) globalThis.window = previousWindow;
    else delete globalThis.window;
  }
}

const p1Stats = {
  "route.truth": "truth",
  "route.compassion": "rescue",
  "route.control": "bypass",
  "route.underworld": "none",
  "route.strain": 4,
  "trust.npc_kim_ara": 3,
  "secret.should_not_cross": 11
};
const p1Flags = {
  ch05_kim_ara_alive: true,
  part1_hidden_evidence_ch05: true,
  part1_evidence_bundle_complete: true,
  rescued_writer: true,
  left_writer: false,
  baek_dohyeong_network_disabled: true,
  baek_dohyeong_resolved_p1: true,
  baek_dohyeong_detained: true,
  baek_dohyeong_expelled: false,
  baek_ledger_seized: true,
  baek_forge_destroyed: false,
  p2_selection_prefix_clue: true
};
const p1CreatedAt = "2026-07-16T00:00:00.000Z";
const p1Lineage = handoffModule.createCampaignLineageSnapshot({
  previous: null,
  sourcePartId: "P1",
  endingId: "P1_END_MIRROR_WITNESS",
  carryoverKeys: pack.chapters.CH05.carryover_keys,
  stats: p1Stats,
  flags: p1Flags,
  createdAt: p1CreatedAt
});
const p1Record = {
  schema: "donggrol.campaign_handoff.v1",
  record_id: "P1:CH05:campaign-regression:P1_END_MIRROR_WITNESS",
  source_part_id: "P1",
  source_chapter_id: "CH05",
  target_part_id: "P2",
  target_chapter_id: "CH06",
  ending_id: "P1_END_MIRROR_WITNESS",
  carryover_keys: [...pack.chapters.CH05.carryover_keys],
  stats: { ...p1Lineage.stats, ...p1Lineage.relationships },
  flags: { ...p1Lineage.flags },
  part1_carry_flags: null,
  campaign_lineage: p1Lineage,
  created_at: p1CreatedAt
};

const p2Base = runtimeFor({ chapterId: "CH06", stats: { "secret.should_not_cross": 0 }, seed: "campaign-p2" });
const p1Persistence = hydrateThroughStorage(p1Record, p2Base, "P2");
const p2Hydrated = p1Persistence.hydrated;
const p2Runtime = {
  ...p2Hydrated,
  current_chapter_id: "CH10",
  run_seed: "campaign-p2",
  stats: {
    ...p2Hydrated.stats,
    "route.current": "witness_chain",
    official_lane: 1,
    broker_lane: 1,
    witness_chain: 4,
    capacity_ethics: 3,
    harbor_force: 2,
    flood_pressure: 5,
    queue_pressure: 7,
    pursuit_meter: 2,
    stamp_auth: 3,
    "secret.should_not_cross": 22
  },
  flags: {
    ...p2Hydrated.flags,
    ch09_handoff_witness: true,
    ch10_ending_b: true
  },
  chapter_outcome: {
    campaign_complete: true,
    next_chapter_id: "CH11",
    ending_id: "P2_END_WITNESS_FERRY"
  }
};
if (selfTest === "--self-test-secret-leak") pack.chapters.CH10.carryover_keys.push("secret.should_not_cross");
const p2Record = handoffModule.createCampaignHandoffRecord(pack, p2Runtime, "P2");
const p2RecordRestored = roundTrip(p2Record);

const p3Base = runtimeFor({ chapterId: "CH11", stats: { "secret.should_not_cross": 0 }, seed: "campaign-p3" });
const p2Persistence = hydrateThroughStorage(p2RecordRestored, p3Base, "P3");
const p3Hydrated = p2Persistence.hydrated;
const p3Runtime = {
  ...p3Hydrated,
  current_chapter_id: "CH15",
  run_seed: "campaign-p3",
  stats: {
    ...p3Hydrated.stats,
    "route.current": "evidence_lane",
    "p3.route_access": 4,
    "p3.public_evidence": 5,
    "p3.medical_reserve": 2,
    "p3.power_margin": 3,
    "p3.sacrifice_load": 4,
    "secret.should_not_cross": 33
  },
  flags: {
    ...p3Hydrated.flags,
    ch15_evac_done: true,
    ch15_handoff_done: true,
    ch15_ending_e: true
  },
  chapter_outcome: {
    campaign_complete: true,
    next_chapter_id: "CH16",
    ending_id: "P3_END_SACRIFICE_CORRIDOR"
  }
};
const p3RecordCreated = handoffModule.createCampaignHandoffRecord(pack, p3Runtime, "P3");
const malformedLineageRecord = clone(p3RecordCreated);
delete malformedLineageRecord.campaign_lineage.ending_ids;
const malformedLineageProbe = hydrateThroughStorage(malformedLineageRecord, runtimeFor({ chapterId: "CH16", stats: { "secret.should_not_cross": 0 }, seed: "malformed-probe" }), "P4");
const p3Record = clone(p3RecordCreated);
if (selfTest === "--self-test-drop-lineage") p3Record.campaign_lineage = null;
const p3RecordRestored = roundTrip(p3Record, selfTest === "--self-test-save-loss");

const p4Base = runtimeFor({ chapterId: "CH16", stats: { "secret.should_not_cross": 0 }, seed: "campaign-p4" });
const p3Persistence = hydrateThroughStorage(p3RecordRestored, p4Base, "P4");
const p4Hydrated = p3Persistence.hydrated;
const p4RoundTrip = roundTrip(p4Hydrated, selfTest === "--self-test-save-loss");
const p4AppliedTwice = handoffModule.applyCampaignHandoffRecord(p4Hydrated, "P4", p3RecordRestored);
const wrongTargetResult = handoffModule.applyCampaignHandoffRecord(p4Base, "P2", p3RecordRestored);

function lookupState(key, state) {
  if (Object.prototype.hasOwnProperty.call(state.flags ?? {}, key)) return state.flags[key];
  return state.stats?.[key];
}

function evaluateAtom(atom, state) {
  const expression = atom.trim();
  if (!expression) return true;
  if (expression.startsWith("!flag:")) return !Boolean(state.flags?.[expression.slice(6)]);
  if (expression.startsWith("flag:")) return Boolean(state.flags?.[expression.slice(5)]);
  if (expression.startsWith("!") && !/[<>=]/u.test(expression.slice(1))) return !Boolean(lookupState(expression.slice(1), state));
  const comparison = expression.match(/^(.+?)(>=|<=|>|<|=)(.+)$/u);
  if (!comparison) return Boolean(lookupState(expression, state));
  const [, key, operator, expectedRaw] = comparison;
  const actual = lookupState(key.trim(), state);
  const expected = expectedRaw.trim();
  const actualNumber = Number(actual);
  const expectedNumber = Number(expected);
  if (operator === "=") {
    if (Number.isFinite(actualNumber) && Number.isFinite(expectedNumber)) return actualNumber === expectedNumber;
    return String(actual) === expected;
  }
  if (!Number.isFinite(actualNumber) || !Number.isFinite(expectedNumber)) return false;
  if (operator === ">=") return actualNumber >= expectedNumber;
  if (operator === "<=") return actualNumber <= expectedNumber;
  if (operator === ">") return actualNumber > expectedNumber;
  return actualNumber < expectedNumber;
}

function evaluateCondition(condition, state) {
  return String(condition).split("|").some((atom) => evaluateAtom(atom, state));
}

function matchingChoices(event, state) {
  return (event?.choices ?? []).filter((choice) => (choice.conditions ?? []).every((condition) => evaluateCondition(condition, state)));
}

function applyConditionAtom(atom, state) {
  const expression = atom.trim();
  if (expression.startsWith("flag:")) {
    state.flags[expression.slice(5)] = true;
    return;
  }
  if (expression.startsWith("!flag:")) {
    state.flags[expression.slice(6)] = false;
    return;
  }
  if (expression.startsWith("!") && !/[<>=]/u.test(expression.slice(1))) return;
  const comparison = expression.match(/^(.+?)(>=|<=|>|<|=)(.+)$/u);
  if (!comparison) {
    state.stats[expression] = true;
    return;
  }
  const [, rawKey, operator, rawValue] = comparison;
  const key = rawKey.trim();
  const value = rawValue.trim();
  const numeric = Number(value);
  if (operator === "=") state.stats[key] = Number.isFinite(numeric) && value !== "" ? numeric : value;
  if (operator === ">=") state.stats[key] = numeric;
  if (operator === "<=") state.stats[key] = numeric;
  if (operator === ">") state.stats[key] = numeric + 1;
  if (operator === "<") state.stats[key] = numeric - 1;
}

function witnessForEnding(ending) {
  const state = { stats: {}, flags: {} };
  for (const condition of ending.conditions ?? []) applyConditionAtom(String(condition).split("|")[0], state);
  return state;
}

function resolveEnding(chapter, state) {
  return [...(chapter.ending_matrix ?? [])]
    .filter((ending) => (ending.conditions ?? []).every((condition) => evaluateCondition(condition, state)))
    .sort((left, right) => Number(right.priority ?? 0) - Number(left.priority ?? 0))[0]?.ending_id ?? null;
}

if (selfTest === "--self-test-ending-nondeterminism") {
  pack.chapters.CH20.ending_matrix[0].conditions = [];
  pack.chapters.CH20.ending_matrix[0].priority = 999;
}
if (selfTest === "--self-test-audio-gap") {
  const gateCue = audioManifest.bgm.find((cue) => cue.cue_id === "cue_p4_gate_core");
  gateCue.chapter_fallback_ids = gateCue.chapter_fallback_ids.filter((chapterId) => chapterId !== "CH20");
}
if (selfTest === "--self-test-recall-skip") {
  pack.chapters.CH20.events_by_id.EV_CH20_ENTRY.choices[0].next_event_id = "EV_CH20_ROUTE";
}
if (selfTest === "--self-test-false-go") humanEvidenceSpine.release_go_allowed = true;

const chapterGraphs = expectedChapterOrder.map(auditChapterGraph);
const chapterOrderPass = JSON.stringify(pack.chapter_order) === JSON.stringify(expectedChapterOrder);

const lineage = p4Hydrated.campaign_lineage;
const lineageExpected = {
  completed_parts: ["P1", "P2", "P3"],
  ending_ids: {
    P1: "P1_END_MIRROR_WITNESS",
    P2: "P2_END_WITNESS_FERRY",
    P3: "P3_END_SACRIFICE_CORRIDOR"
  }
};
const cumulativeLineagePass = Boolean(lineage)
  && lineageExpected.completed_parts.every((partId) => lineage.completed_part_ids.includes(partId))
  && Object.entries(lineageExpected.ending_ids).every(([partId, endingId]) => lineage.ending_ids[partId] === endingId)
  && p4Hydrated.stats["trust.npc_kim_ara"] === 3
  && p4Hydrated.stats.queue_pressure === 7
  && p4Hydrated.stats["p3.public_evidence"] === 5
  && p4Hydrated.flags.ch05_kim_ara_alive === true
  && p4Hydrated.flags.rescued_writer === true
  && p4Hydrated.flags.baek_dohyeong_resolved_p1 === true
  && p4Hydrated.flags.baek_dohyeong_detained === true
  && p4Hydrated.flags.baek_ledger_seized === true
  && p4Hydrated.flags.p2_selection_prefix_clue === true;
const poisonedPrevious = clone(p3RecordCreated.campaign_lineage);
poisonedPrevious.stats["secret.should_not_cross"] = 99;
poisonedPrevious.flags["secret.flag"] = true;
const sanitizedPoisonedLineage = handoffModule.createCampaignLineageSnapshot({
  previous: poisonedPrevious,
  sourcePartId: "P4",
  endingId: null,
  carryoverKeys: ["secret.should_not_cross"],
  stats: { "secret.should_not_cross": 44 },
  flags: { "secret.flag": true },
  createdAt: "2026-07-16T00:03:00.000Z"
});
const secretExcluded = p1Record.stats["secret.should_not_cross"] === undefined
  && p2RecordRestored.stats["secret.should_not_cross"] === undefined
  && p3RecordRestored.stats["secret.should_not_cross"] === undefined
  && p4Hydrated.stats["secret.should_not_cross"] === 0
  && sanitizedPoisonedLineage.stats["secret.should_not_cross"] === undefined
  && sanitizedPoisonedLineage.flags["secret.flag"] === undefined
  && !p1HandoffSource.includes('"part1.ending_id": endingId');
const handoffGuardsPass = JSON.stringify(p4Hydrated) === JSON.stringify(p4AppliedTwice)
  && JSON.stringify(p4Base) === JSON.stringify(wrongTargetResult);

const saveSourceChecks = {
  shared_runtime_v3: sharedStoreSource.includes("version: 3") && /partialize:\s*\(state\)\s*=>\s*\(\{\s*runtime:\s*state\.runtime/u.test(sharedStoreSource),
  lineage_migrated: sharedStoreSource.includes("nextRuntime.campaign_lineage ??= null") && sharedStoreSource.includes("campaign_lineage: null"),
  lineage_cloned: rewardSource.includes("campaign_lineage: runtime.campaign_lineage ? structuredClone(runtime.campaign_lineage) : null"),
  p1_progress_persisted: ["stats: state.stats", "flags: state.flags", "inventory: state.inventory", "chapterProgress: state.chapterProgress", "battleState: null"].every((needle) => p1StoreSource.includes(needle))
};
const saveRoundTripPass = JSON.stringify(p4Hydrated) === JSON.stringify(p4RoundTrip)
  && sha256Value(p2Record) === sha256Value(p2RecordRestored)
  && sha256Value(p3Record) === sha256Value(p3RecordRestored)
  && [p1Persistence, p2Persistence, p3Persistence].every((result) => result.persisted && typeof result.raw === "string" && result.error === null)
  && malformedLineageProbe.persisted === true
  && malformedLineageProbe.error === null
  && JSON.stringify(malformedLineageProbe.hydrated) === JSON.stringify(runtimeFor({ chapterId: "CH16", stats: { "secret.should_not_cross": 0 }, seed: "malformed-probe" }))
  && Object.values(saveSourceChecks).every(Boolean);

const ch20 = pack.chapters.CH20;
const eventById = (eventId) => ch20.events_by_id?.[eventId] ?? ch20.events.find((event) => event.event_id === eventId);
const recallChain = [
  ["EV_CH20_ENTRY", "EV_CH20_RECALL_P1"],
  ["EV_CH20_RECALL_P1", "EV_CH20_RECALL_P2"],
  ["EV_CH20_RECALL_P2", "EV_CH20_RECALL_P3"],
  ["EV_CH20_RECALL_P3", "EV_CH20_ROUTE"]
];
const recallChainPass = recallChain.every(([eventId, nextId]) => (eventById(eventId)?.choices ?? []).every((choice) => choice.next_event_id === nextId));
const inheritedRecallState = { stats: p4Hydrated.stats, flags: p4Hydrated.flags };
const inheritedRecallMatches = recallEventIds.map((eventId) => matchingChoices(eventById(eventId), inheritedRecallState));
const standaloneRecallMatches = recallEventIds.map((eventId) => matchingChoices(eventById(eventId), { stats: {}, flags: {} }));
const expectedRecallChoiceIds = [
  "ch20_recall_p1_trusted_alive",
  "ch20_recall_p2_witness_ferry",
  "ch20_recall_p3_sacrifice"
];
const recallSelectionPass = inheritedRecallMatches.every((matches, index) => matches.length === 1 && matches[0].choice_id === expectedRecallChoiceIds[index])
  && standaloneRecallMatches.every((matches) => matches.length === 1 && matches[0].choice_id.endsWith("_standalone"))
  && inheritedRecallMatches.every((matches) => matches[0].effects.some((effect) => effect.op === "add_stat"));

const endingAudits = endingChapterIds.flatMap((chapterId) => {
  const chapter = pack.chapters[chapterId];
  return chapter.ending_matrix.map((ending) => {
    const witness = witnessForEnding(ending);
    const first = resolveEnding(chapter, witness);
    const restored = JSON.parse(JSON.stringify(witness));
    const repeated = Array.from({ length: 3 }, () => resolveEnding(chapter, restored));
    return {
      chapter_id: chapterId,
      ending_id: ending.ending_id,
      priority: ending.priority,
      conditions_satisfied: ending.conditions.every((condition) => evaluateCondition(condition, witness)),
      resolved_ending_id: first,
      deterministic_after_save: repeated.every((endingId) => endingId === first),
      pass: first === ending.ending_id && repeated.every((endingId) => endingId === ending.ending_id)
    };
  });
});
const endingDeterminismPass = endingAudits.length === 20 && endingAudits.every((audit) => audit.pass);

const overrideByKey = new Map(artOverrides.mappings.flatMap((mapping) => mapping.runtime_art_keys.map((key) => [key, mapping])));
const reportAssetById = new Map(recallAssetReport.assets.map((asset) => [asset.asset_id, asset]));
const recallAssetAudits = recallArtKeys.map((artKey) => {
  const sourcePath = path.join(root, "public", "generated", "images", `${artKey}.svg`);
  const buildPath = path.join(root, "dist", "part4", "generated", "images", `${artKey}.svg`);
  const sourceExists = fs.existsSync(sourcePath);
  const buildExists = fs.existsSync(buildPath);
  const sourceText = sourceExists ? fs.readFileSync(sourcePath, "utf8") : "";
  const reportAsset = reportAssetById.get(artKey);
  const expectedSrc = `/generated/images/${artKey}.svg`;
  const pass = sourceExists && buildExists
    && !/<text\b/iu.test(sourceText)
    && reportAsset?.sha256 === sha256File(sourcePath)
    && sha256File(sourcePath) === sha256File(buildPath)
    && overrideByKey.get(artKey)?.src === expectedSrc
    && recallEventIds.some((eventId) => eventById(eventId)?.presentation?.art_key === artKey);
  return { art_key: artKey, source_exists: sourceExists, build_exists: buildExists, pass };
});

const audioCoverage = expectedChapterOrder.slice(5).map((chapterId) => {
  const partId = getPartId(chapterId);
  const chapter = pack.chapters[chapterId];
  const uncoveredEvents = chapter.events.filter((event) => !audioModule.resolveRuntimeAudioCues(audioManifest, partId, chapterId, event.event_id).bgmBinding).map((event) => event.event_id);
  return { part_id: partId, chapter_id: chapterId, event_count: chapter.events.length, uncovered_event_ids: uncoveredEvents, pass: uncoveredEvents.length === 0 };
});
const audioFileCounts = Object.fromEntries(["bgm", "sfx", "voice", "scene_voice"].map((channel) => [channel, audioManifest[channel].filter((binding) => {
  const runtimePath = binding.runtime_path.replace(/^\//u, "");
  return fs.existsSync(path.join(root, "public", runtimePath));
}).length]));
const p24AudioStructuralReady = p24AudioAudit.pass === true
  || (p24AudioAudit.structural_contract_ready === true
    && p24AudioAudit.honest_pending_ready === true
    && p24AudioAudit.generation_complete === false
    && p24AudioAudit.human_listening_proven === false
    && p24AudioAudit.voice_casting_proven === false
    && p24AudioAudit.release_go_allowed === false);
const audioBindingPass = audioCoverage.every((entry) => entry.pass)
  && p1BgmAudit.pass === true
  && p1BgmAudit.asset_count === 8
  && p24AudioStructuralReady
  && audioManifest.schema === "donggrol.runtime.part2_4_audio_manifest.v3"
  && audioManifest.bgm.length === 24
  && audioManifest.sfx.length === 18
  && audioManifest.voice.length === 40
  && audioManifest.scene_voice.length === 12
  && audioManifest.human_listening_approved === false
  && audioManifest.voice_casting_approved === false
  && audioManifest.release_go_allowed === false;
const lifecycleChecks = {
  shared_visibility: sharedAudioSource.includes("visibilitychange") && sharedAudioSource.includes("pagehide") && sharedAudioSource.includes("pageshow"),
  shared_gesture_resume: sharedAudioSource.includes("toggleFromUserGesture") && sharedAudioSource.includes("resume-required"),
  p1_visibility: p1AudioSource.includes("visibilitychange") && p1AudioSource.includes("pagehide") && p1AudioSource.includes("pageshow"),
  p1_gesture_resume: p1AudioSource.includes("resumeAudioAfterUserGesture") && p1AudioSource.includes("resume-required"),
  p1_pending_switch: p1AudioSource.includes("pendingStoryBgm = { src, volume }")
    && p1AudioSource.includes("startStoryBgm(pendingBgmRequest.src, pendingBgmRequest.volume)")
    && p1AudioSource.includes("pendingEmergencyHum = { src, volume }")
    && p1AudioSource.includes("startEmergencyHum(pendingHumRequest.src, pendingHumRequest.volume)")
};

const evidenceTruthPass = humanEvidenceSpine.pass === true
  && humanEvidenceSpine.human_evidence_proven === false
  && humanEvidenceSpine.release_go_allowed === false
  && recallAssetReport.human_visual_quality_proven === false
  && recallAssetReport.release_go_allowed === false
  && audioManifest.human_listening_approved === false
  && audioManifest.voice_casting_approved === false
  && audioManifest.release_go_allowed === false;

const checks = [
  { id: "CAMPAIGN-001", pass: chapterOrderPass && chapterGraphs.every((chapter) => chapter.pass), detail: `ordered chapters ${chapterGraphs.filter((chapter) => chapter.pass).length}/20 reach a boss and terminal` },
  { id: "CAMPAIGN-002", pass: cumulativeLineagePass, detail: "P1 relationships and P1/P2/P3 endings survive three Part boundaries" },
  { id: "CAMPAIGN-003", pass: secretExcluded, detail: "only allowlisted campaign state crosses Part boundaries" },
  { id: "CAMPAIGN-004", pass: handoffGuardsPass, detail: "handoff application is target-guarded and idempotent" },
  { id: "CAMPAIGN-005", pass: saveRoundTripPass, detail: `record/runtime JSON round trip and persistence source contract ${JSON.stringify(saveSourceChecks)}` },
  { id: "CAMPAIGN-006", pass: recallChainPass, detail: "CH20 entry visits P1, P2, and P3 recall scenes before the verdict route" },
  { id: "CAMPAIGN-007", pass: recallSelectionPass, detail: `inherited=${inheritedRecallMatches.map((matches) => matches[0]?.choice_id ?? "none").join(",")}; standalone paths remain exclusive` },
  { id: "CAMPAIGN-008", pass: endingDeterminismPass, detail: `priority-based ending resolution ${endingAudits.filter((audit) => audit.pass).length}/20 remains deterministic after save restore` },
  { id: "CAMPAIGN-009", pass: recallAssetAudits.every((asset) => asset.pass), detail: `CH20 recall source/build SVG hash parity ${recallAssetAudits.filter((asset) => asset.pass).length}/3` },
  { id: "CAMPAIGN-010", pass: audioBindingPass, detail: `P2-P4 structural fallback coverage ${audioCoverage.filter((entry) => entry.pass).length}/15; present/required BGM=${audioFileCounts.bgm}/24, SFX=${audioFileCounts.sfx}/18, Voice=${audioFileCounts.voice}/40, scene Voice=${audioFileCounts.scene_voice}/12; production/listening remains a separate release gate` },
  { id: "CAMPAIGN-011", pass: Object.values(lifecycleChecks).every(Boolean), detail: `background pause and gesture-resume guards ${JSON.stringify(lifecycleChecks)}` },
  { id: "CAMPAIGN-012", pass: evidenceTruthPass, detail: "automatic QA, prototypes, and generated art remain unable to assert human proof or release GO" }
];
const pass = checks.every((check) => check.pass);

const expectedNegativeCheck = {
  "--self-test-drop-lineage": "CAMPAIGN-002",
  "--self-test-save-loss": "CAMPAIGN-005",
  "--self-test-ending-nondeterminism": "CAMPAIGN-008",
  "--self-test-audio-gap": "CAMPAIGN-010",
  "--self-test-recall-skip": "CAMPAIGN-006",
  "--self-test-false-go": "CAMPAIGN-012",
  "--self-test-secret-leak": "CAMPAIGN-003"
};
if (selfTest) {
  const expectedCheck = expectedNegativeCheck[selfTest];
  const detected = expectedCheck && checks.find((check) => check.id === expectedCheck)?.pass === false;
  if (!detected) {
    console.error(`[full-campaign] negative mutation escaped or failed in the wrong lane: ${selfTest}`);
    process.exit(1);
  }
  console.log(`[full-campaign] negative mutation detected: ${selfTest} -> ${expectedCheck}`);
  process.exit(0);
}

const report = {
  schema: "donggrol.part1_4.full_campaign_regression.v1",
  generated_at: new Date().toISOString(),
  pass,
  status: pass ? "automatic_campaign_regression_passed_human_campaign_session_pending" : "automatic_campaign_regression_failed",
  checks,
  chapter_graphs: chapterGraphs,
  campaign_lineage: {
    expected: lineageExpected,
    actual_completed_part_ids: lineage?.completed_part_ids ?? [],
    actual_ending_ids: lineage?.ending_ids ?? {},
    retained_relationships: { "trust.npc_kim_ara": p4Hydrated.stats["trust.npc_kim_ara"] ?? null },
    retained_part_stats: { queue_pressure: p4Hydrated.stats.queue_pressure ?? null, "p3.public_evidence": p4Hydrated.stats["p3.public_evidence"] ?? null },
    secret_excluded: secretExcluded
  },
  recall: {
    chain: recallChain,
    inherited_choice_ids: inheritedRecallMatches.map((matches) => matches[0]?.choice_id ?? null),
    standalone_choice_ids: standaloneRecallMatches.map((matches) => matches[0]?.choice_id ?? null),
    assets: recallAssetAudits
  },
  ending_audits: endingAudits,
  audio: {
    coverage: audioCoverage,
    present_files: audioFileCounts,
    required_files: { bgm: 24, sfx: 18, voice: 40, scene_voice: 12 },
    p1_bgm_asset_count: p1BgmAudit.asset_count,
    human_listening_proven: false
  },
  automatic_campaign_regression_proven: pass,
  human_long_session_proven: false,
  physical_device_proven: false,
  campaign_970_proven: false,
  web_pwa_release_go_allowed: false,
  toss_release_go_allowed: false,
  release_go_allowed: false
};
if (writeReport) {
  fs.writeFileSync(path.join(root, "docs", "ops", "PART1_4_FULL_CAMPAIGN_REGRESSION.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  fs.writeFileSync(path.join(root, "docs", "ops", "PART1_4_FULL_CAMPAIGN_REGRESSION.md"), [
  "# P1-P4 Full Campaign Regression",
  "",
  `- automatic pass: ${pass}`,
  `- status: ${report.status}`,
  "- human long-session proof: false",
  "- physical-device proof: false",
  "- campaign 970 proof: false",
  "- release GO: false",
  "",
  "| Check | Pass | Detail |",
  "| --- | --- | --- |",
  ...checks.map((check) => `| ${check.id} | ${check.pass} | ${check.detail} |`),
  "",
  "| Part ending chapter | Deterministic endings |",
  "| --- | ---: |",
  ...endingChapterIds.map((chapterId) => `| ${chapterId} | ${endingAudits.filter((audit) => audit.chapter_id === chapterId && audit.pass).length}/5 |`),
  "",
  `> Automatic coverage does not replace a human CH01-CH20 long session, listening review, or physical-device evidence.`,
  ""
  ].join("\n"), "utf8");
}
console.log(`[full-campaign] pass=${pass} checks=${checks.filter((check) => check.pass).length}/${checks.length} chapters=${chapterGraphs.filter((chapter) => chapter.pass).length}/20 endings=${endingAudits.filter((audit) => audit.pass).length}/20 human=false release-go=false`);
if (!pass) process.exit(1);
