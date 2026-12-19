import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const root = process.cwd();
const selfTest = process.argv.find((arg) => arg.startsWith("--self-test-")) ?? null;
const pack = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "game-content-pack.json"), "utf8"));
const serviceSource = fs.readFileSync(path.join(root, "packages", "app-runtime", "src", "services", "campaignHandoff.ts"), "utf8");
const storeSource = fs.readFileSync(path.join(root, "packages", "app-runtime", "src", "store", "gameStore.ts"), "utf8");
const survivalSource = fs.readFileSync(path.join(root, "apps", "part1", "src", "utils", "survival.ts"), "utf8");
const handoffSource = fs.readFileSync(path.join(root, "apps", "part1", "src", "utils", "campaignHandoff.ts"), "utf8");
const generatorSource = fs.readFileSync(path.join(root, "scripts", "generate-part1-enhancements.mjs"), "utf8");
const simulatorSource = fs.readFileSync(path.join(root, "scripts", "simulate_agents.mjs"), "utf8");
const previewManifest = JSON.parse(fs.readFileSync(path.join(root, "docs", "ops", "PART1_AUTHORED_PREVIEW_INVARIANCE.json"), "utf8"));
const canonContractSource = fs.readFileSync(path.join(root, "private", "story", "world", "story-bible", "CHAPTER_IMPLEMENTATION_CONTRACT.md"), "utf8");

const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const normalizedChapter = (chapter) => {
  const nodes = Array.isArray(chapter.nodes) ? chapter.nodes : [];
  const events = Array.isArray(chapter.events) ? chapter.events : [];
  return {
    ...chapter,
    objectives: Array.isArray(chapter.objectives) ? chapter.objectives : [],
    quest_tracks: Array.isArray(chapter.quest_tracks) ? chapter.quest_tracks : [],
    nodes,
    nodes_by_id: Object.fromEntries(nodes.map((node) => [node.node_id, node])),
    node_order: nodes.map((node) => node.node_id),
    events,
    events_by_id: Object.fromEntries(events.map((event) => [event.event_id, event])),
    event_order: Object.fromEntries(events.map((event, index) => [event.event_id, index])),
    ending_matrix: Array.isArray(chapter.ending_matrix) ? chapter.ending_matrix : []
  };
};

const ch05 = pack.chapters.CH05;
const mirror = ch05.ending_matrix.find((rule) => rule.ending_id === "P1_END_MIRROR_WITNESS");
const ashen = ch05.ending_matrix.find((rule) => rule.ending_id === "P1_END_ASHEN_ESCAPE");
const MIRROR_EVIDENCE_OR = "flag:part1_evidence_bundle_complete|flag:part1_hidden_evidence_ch05|campaign.P1.axis.record>=3";
const dataAccess = ch05.events.find((event) => event.event_id === "EV_CH05_DATA_ACCESS");
const seedBlock = dataAccess?.text?.scene_blocks?.find((block) => block.block_id === "EV_CH05_DATA_ACCESS_selection_schema");

if (selfTest === "--self-test-mirror" && mirror) {
  mirror.conditions = mirror.conditions.filter((condition) => condition !== MIRROR_EVIDENCE_OR);
}
if (selfTest === "--self-test-ashen" && ashen) {
  ashen.priority = 10;
  ashen.conditions = ["route.strain>=7|!flag:ch05_kim_ara_alive|!flag:part1_hidden_evidence_ch05"];
}
if (selfTest === "--self-test-reveal" && seedBlock) {
  seedBlock.lines.push("차문식 승인");
}
if (selfTest === "--self-test-baek") {
  const pier = pack.chapters.CH02.events.find((event) => event.event_id === "EV_CH02_PIER_BARGAIN");
  pier.on_enter_effects = [];
}
if (selfTest === "--self-test-runtime-index") {
  delete pack.chapters.CH01.events_by_id.EV_CH01_SIGNAL_RELAY_DEFENSE;
}

const failures = [];
const check = (condition, code) => {
  if (!condition) failures.push(code);
};

check(Boolean(mirror), "missing_mirror_ending");
check(Boolean(ashen), "missing_ashen_ending");
// 2026-09-06 ending matrix variant G (APR-DGB-P1-DEC-003, USER-20260906-P1-DECISIONS-001):
// mirror = evidence bundle OR hidden evidence OR campaign record, companion alive; ashen = strain>=7 AND companion dead.
check(
  mirror?.conditions?.includes(MIRROR_EVIDENCE_OR) &&
    mirror.conditions.includes("flag:ch05_kim_ara_alive") &&
    !mirror.conditions.includes("flag:part1_evidence_bundle_complete"),
  "mirror_full_evidence_contract_missing"
);
check(
  ashen?.conditions?.length === 2 &&
    ashen.conditions[0] === "route.strain>=7" &&
    ashen.conditions[1] === "!flag:ch05_kim_ara_alive",
  "ashen_collapse_condition_drift"
);
// r213 (USER-20261118-P1-R213-ENDING-PRIORITY-55): ashen escape is the lowest-priority rule (55), so any other ending whose own conditions
// hold wins over it; ashen is reached when only its own conditions hold or by the no-match fallback.
check(
  Number(ashen?.priority) === 55 &&
    Number(ashen?.priority) < Math.min(...ch05.ending_matrix.filter((rule) => rule.ending_id !== "P1_END_ASHEN_ESCAPE").map((rule) => Number(rule.priority))),
  "ashen_lowest_priority_drift"
);

const seedText = JSON.stringify(seedBlock ?? {});
const selectionFields = [
  ["identity_auth", "신원"],
  ["health_clear", "검역"],
  ["route_code", "경로"],
  ["capacity_slot", "수용량"],
];
for (const [field, playerLabel] of selectionFields) {
  check(canonContractSource.includes(`\`${field}\``), `missing_selection_field_contract:${field}`);
  check(seedText.includes(playerLabel), `missing_player_selection_field:${playerLabel}`);
  check(!seedText.includes(field), `internal_selection_field_exposed:${field}`);
}
check(seedText.includes("승인 해시") && seedText.includes("결재자 이름은 지워"), "anonymous_approval_seed_missing");
check(!seedText.includes("차문식") && !seedText.includes("Cha Munsik"), "main_villain_revealed_before_ch19");

for (let chapterNumber = 1; chapterNumber <= 5; chapterNumber += 1) {
  const chapterId = `CH${String(chapterNumber).padStart(2, "0")}`;
  const privateChapter = JSON.parse(fs.readFileSync(path.join(root, "private", "content", "data", "chapters", `ch${String(chapterNumber).padStart(2, "0")}.json`), "utf8"));
  check(JSON.stringify(pack.chapters[chapterId]) === JSON.stringify(normalizedChapter(privateChapter)), `runtime_private_chapter_drift:${chapterId}`);
  check(
    JSON.stringify(pack.chapters[chapterId].events_by_id) === JSON.stringify(Object.fromEntries(pack.chapters[chapterId].events.map((event) => [event.event_id, event]))),
    `runtime_event_index_stale:${chapterId}`
  );
}

const baekFallback = [
  { op: "set_flag", target: "flag:baek_forge_destroyed", value: true, meta: { if: "!flag:baek_dohyeong_resolved_p1" } },
  { op: "set_flag", target: "flag:baek_dohyeong_network_disabled", value: true, meta: { if: "!flag:baek_dohyeong_resolved_p1" } },
  { op: "clear_flag", target: "flag:baek_dohyeong_detained", meta: { if: "!flag:baek_dohyeong_resolved_p1" } },
  { op: "set_flag", target: "flag:baek_dohyeong_expelled", value: true, meta: { if: "!flag:baek_dohyeong_resolved_p1" } },
  { op: "set_flag", target: "flag:baek_dohyeong_resolved_p1", value: true, meta: { if: "!flag:baek_dohyeong_resolved_p1" } }
];
const pier = pack.chapters.CH02.events.find((event) => event.event_id === "EV_CH02_PIER_BARGAIN");
check(JSON.stringify(pier?.on_enter_effects ?? []) === JSON.stringify(baekFallback), "baek_bypass_not_resolved_at_pier");
const ledger = pack.chapters.CH02.events.find((event) => event.event_id === "EV_CH02_BLACKMARKET_LEDGER");
const takeTargets = new Set(ledger?.choices?.find((choice) => choice.choice_id === "ch02_ledger_take")?.effects?.map((effect) => effect.target));
const skipTargets = new Set(ledger?.choices?.find((choice) => choice.choice_id === "ch02_ledger_skip")?.effects?.map((effect) => effect.target));
for (const target of ["flag:baek_ledger_seized", "flag:p2_selection_prefix_clue", "flag:baek_dohyeong_network_disabled", "flag:baek_dohyeong_resolved_p1", "flag:baek_dohyeong_detained"]) check(takeTargets.has(target), `baek_take_flag_missing:${target}`);
for (const target of ["flag:baek_forge_destroyed", "flag:baek_dohyeong_network_disabled", "flag:baek_dohyeong_resolved_p1", "flag:baek_dohyeong_expelled"]) check(skipTargets.has(target), `baek_skip_flag_missing:${target}`);

for (let chapterNumber = 1; chapterNumber <= 4; chapterNumber += 1) {
  const chapterId = `CH${String(chapterNumber).padStart(2, "0")}`;
  const chapterText = JSON.stringify(pack.chapters[chapterId]);
  check(chapterText.includes(`flag:part1_evidence_ch0${chapterNumber}`), `missing_evidence_receipt:${chapterId}`);
}

for (const axis of ["record", "rescue", "order", "debt"]) {
  const key = `campaign.P1.axis.${axis}`;
  check(ch05.carryover_keys.includes(key), `missing_ch05_axis_carry:${key}`);
  check(serviceSource.includes(key), `missing_service_axis:${key}`);
}
check(serviceSource.includes("derivePart1CampaignAxes") && serviceSource.includes("part1CampaignAxisStats"), "axis_derivation_helpers_missing");
check(serviceSource.includes("hasCompletePart1Evidence"), "shared_evidence_helper_missing");
check(storeSource.includes("hasCompletePart1Evidence(runtime.flags)"), "runtime_evidence_derivation_missing");
check(storeSource.includes("derivePart1CampaignAxes(runtime.stats, runtime.flags)"), "runtime_axis_derivation_missing");
check(survivalSource.includes("hasCompletePart1Evidence(state.flags)"), "web_ending_evidence_derivation_missing");
check(handoffSource.includes("PART1_CAMPAIGN_AXIS_STAT_KEYS") && handoffSource.includes("part1CampaignAxisStats"), "web_handoff_axis_receipt_missing");
check(generatorSource.includes("ending_id: \"P1_END_ASHEN_ESCAPE\"") && generatorSource.includes("priority: 55"), "generator_ashen_authority_drift");
check(simulatorSource.includes("state.flags.part1_evidence_bundle_complete = [1, 2, 3, 4].every"), "simulator_evidence_derivation_missing");

const liveChoices = new Map();
let emptyOutcomePreviews = 0;
for (let chapterNumber = 1; chapterNumber <= 5; chapterNumber += 1) {
  const chapterId = `CH${String(chapterNumber).padStart(2, "0")}`;
  for (const event of pack.chapters[chapterId].events) {
    for (const choice of event.choices ?? []) {
      liveChoices.set(`${chapterId}/${event.event_id}/${choice.choice_id}`, choice);
      if (event.event_type === "outcome" && String(choice.preview ?? "").trim() === "") emptyOutcomePreviews += 1;
    }
  }
}
check(emptyOutcomePreviews === 213, `outcome_empty_preview_count:${emptyOutcomePreviews}`);
check(previewManifest.historical_count === 48 && previewManifest.choices?.length === 48, "authored_preview_manifest_count_drift");
check(previewManifest.id_projection_sha256 === "0bb4f49ee3f7ced9979ae786bdb6eb40e33b3e7fd97cd70221dc646f7d1ce9b8", "authored_preview_id_projection_drift");
const acceptedStringProjectionSha256 = sha256(Buffer.from(JSON.stringify((previewManifest.choices ?? []).map((row) => {
  const choice = liveChoices.get(`${row.chapter_id}/${row.event_id}/${row.choice_id}`);
  return [row.chapter_id, row.event_id, row.choice_id, choice?.preview];
})), "utf8"));
check(
  acceptedStringProjectionSha256 === previewManifest.accepted_string_projection_sha256,
  `authored_preview_string_projection_drift:${acceptedStringProjectionSha256}`,
);
let previewExceptions = 0;
let previewQualityRemediations = 0;
for (const row of previewManifest.choices ?? []) {
  const choice = liveChoices.get(`${row.chapter_id}/${row.event_id}/${row.choice_id}`);
  const currentHash = choice ? sha256(Buffer.from(String(choice.preview ?? ""), "utf8")) : null;
  check(Boolean(choice), `authored_preview_choice_missing:${row.choice_id}`);
  check(currentHash === row.accepted_preview_sha256, `authored_preview_hash_drift:${row.choice_id}`);
  if (row.status === "accepted_truth_repair_exception") previewExceptions += 1;
  if (row.status === "accepted_step02_quality_remediation") previewQualityRemediations += 1;
}
check(previewExceptions === 9, `authored_preview_exception_count:${previewExceptions}`);
check(previewQualityRemediations === 20, `authored_preview_quality_remediation_count:${previewQualityRemediations}`);

const expectedFailure = selfTest === "--self-test-mirror"
  ? "mirror_full_evidence_contract_missing"
  : selfTest === "--self-test-ashen"
    ? "ashen_collapse_condition_drift"
    : selfTest === "--self-test-reveal"
      ? "main_villain_revealed_before_ch19"
      : selfTest === "--self-test-baek"
        ? "baek_bypass_not_resolved_at_pier"
        : selfTest === "--self-test-runtime-index"
          ? "runtime_event_index_stale:CH01"
      : null;

if (expectedFailure) {
  const pass = failures.includes(expectedFailure);
  console.log(JSON.stringify({ pass, expected_rejected: true, self_test: selfTest, failures }, null, 2));
  if (!pass) process.exit(1);
} else {
  const result = {
    pass: failures.length === 0,
    failures,
    mirror_conditions: mirror?.conditions ?? [],
    ashen_priority: ashen?.priority ?? null,
    ashen_conditions: ashen?.conditions ?? [],
    selection_fields: 4,
    derived_axes: 4,
    authored_previews: { total: 48, unchanged: 19, truth_repair_exceptions: 9, step02_quality_remediations: 20 },
    outcome_empty_previews: emptyOutcomePreviews,
    runtime_private_chapters_equal: 5,
    baek_ch02_closure: "ledger-or-pier-fallback",
    p2_p4_mutations: 0
  };
  console.log(JSON.stringify(result, null, 2));
  if (!result.pass) process.exit(1);
}
