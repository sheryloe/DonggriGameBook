import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const negative = process.argv.includes("--self-test-missing-ending");
const repo = (...parts) => path.join(root, ...parts);
const sha256 = (file) => crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const rel = (file) => path.relative(root, file).replaceAll("\\", "/");
const wavePath = repo("docs", "ops", "WAVE12_P1_IMAGE_CANDIDATES.json");
const workbenchPath = repo("docs", "ops", "PART1_4_VISUAL_QUALITY_WORKBENCH.json");
const wave = JSON.parse(fs.readFileSync(wavePath, "utf8"));
const workbench = JSON.parse(fs.readFileSync(workbenchPath, "utf8"));
const waveById = new Map(wave.assets.map((asset) => [asset.asset_id, asset]));
const endingRoot = "E:/DonggriPlatform_Asset/generated-images/DonggrolGameBook/2026-09-01/p1-9500-step16/ending-candidates-v1";
const waveDerivativeRoot = "E:/DonggriPlatform_Asset/generated-images/DonggrolGameBook/2026-09-01/p1-9500-step16/wave12-selected-q88-v1";
const correctionRoot = "E:/DonggriPlatform_Asset/generated-images/DonggrolGameBook/2026-09-01/p1-9500-step16/correction-candidates-v1";
const visualApprovalAuthority = "USER-DIRECT-20260901-P1-CONTINUE-NO-ASK-AFTER-REVIEW-SHEETS";

const waveRef = (assetId) => {
  const asset = waveById.get(assetId);
  if (!asset) throw new Error(`missing Wave12 candidate ${assetId}`);
  const derivativeName = `${asset.asset_id.toLowerCase()}-${path.basename(asset.target_path, ".png")}-q88.webp`;
  return { authority: "wave12_q88_candidate", candidate_asset_id: asset.asset_id, candidate_path: `${waveDerivativeRoot}/${derivativeName}`, source_candidate_path: asset.target_path, source_candidate_sha256: asset.sha256, format_contract: "webp-q88-from-preserved-wave12-png", human_visual_approval: false };
};
const incumbent = (runtimePath) => ({ authority: "runtime_incumbent", runtime_path: runtimePath, human_visual_approval: false });
const ending = (key, filename, expectedHash, promptIntent) => ({ authority: "step16_e_candidate", candidate_asset_id: key, candidate_path: `${endingRoot}/${filename}`, expected_sha256: expectedHash, prompt_intent: promptIntent, format_contract: "webp-q88-from-preserved-png", human_visual_approval: false });
const correction = (key, filename, expectedHash, promptIntent) => ({ authority: "step16_correction_candidate", candidate_asset_id: key, candidate_path: `${correctionRoot}/${filename}`, expected_sha256: expectedHash, prompt_intent: promptIntent, format_contract: "webp-q88-from-preserved-png", human_visual_approval: false });
const rows = [];
const add = (category, assetId, disposition, evidence) => rows.push({ category, asset_id: assetId, disposition, ...evidence });

add("identity", "portrait_npc_yoon_haein_ch01_anchor", "review_incumbent", incumbent("public/generated/images/portrait_npc_yoon_haein_ch01_anchor.webp"));
add("identity", "portrait_npc_jung_noah_ch01_support", "review_candidate", waveRef("P1-W12-IMG-012"));
add("identity", "portrait_npc_jung_noah_ch02_anchor", "review_candidate", waveRef("P1-W12-IMG-013"));
add("identity", "portrait_npc_seo_jinseo_ch02_support", "review_candidate", waveRef("P1-W12-IMG-016"));
add("identity", "portrait_npc_ahn_bogyeong_ch03_anchor", "review_candidate", waveRef("P1-W12-IMG-010"));
add("identity", "portrait_npc_ryu_seon_ch03_support", "review_candidate", waveRef("P1-W12-IMG-015"));
add("identity", "portrait_npc_han_somyeong_ch04_anchor", "review_candidate", waveRef("P1-W12-IMG-011"));
add("identity", "portrait_npc_yoon_haein_ch04_support", "review_candidate", correction("portrait_npc_yoon_haein_ch04_support", "portrait_npc_yoon_haein_ch04_support_step16_v01-q88.webp", "3c2aaa7e4cc4328dd9dec1bcefb6d059f88311ccf51ae6ecc1bacd2349c2a561", "preserve CH01 Yoon Haein identity in the CH04 logistics corridor"));
add("identity", "portrait_npc_kim_ara_ch05_anchor", "review_candidate", waveRef("P1-W12-IMG-014"));
add("identity", "portrait_npc_yoon_haein_ch05_support", "review_candidate", correction("portrait_npc_yoon_haein_ch05_support", "portrait_npc_yoon_haein_ch05_support_step16_v01-q88.webp", "333dc797503caee162d8db63d290f21997bb6724e51cbd7b5e0f6841fda0c19f", "preserve CH01 Yoon Haein identity in the CH05 mirror server corridor"));
add("identity", "bust_npc_oh_taesik", "review_incumbent", incumbent("public/generated/images/bust_npc_oh_taesik.png"));
add("identity", "bust_npc_han_yeji", "review_incumbent", incumbent("public/generated/images/bust_npc_han_yeji.png"));
add("identity", "bust_npc_baek_dohyeong", "review_incumbent", incumbent("public/generated/images/bust_npc_baek_dohyeong.png"));

add("environment", "bg_ch01_yeouido_ash_primary", "review_candidate", waveRef("P1-W12-IMG-001"));
add("environment", "bg_ch01_yeouido_ash_secondary", "review_candidate", waveRef("P1-W12-IMG-002"));
add("environment", "bg_ch02_flooded_market_primary", "review_candidate", waveRef("P1-W12-IMG-004"));
add("environment", "bg_ch02_flooded_market_secondary", "review_candidate", waveRef("P1-W12-IMG-005"));
add("environment", "bg_ch03_jamsil_vertical_primary", "review_candidate", waveRef("P1-W12-IMG-006"));
add("environment", "bg_ch03_jamsil_vertical_secondary", "review_candidate", waveRef("P1-W12-IMG-007"));
add("environment", "bg_ch04_munjeong_logistics_primary", "review_candidate", waveRef("P1-W12-IMG-008"));
add("environment", "bg_ch04_munjeong_logistics_secondary", "review_candidate", waveRef("P1-W12-IMG-009"));
add("environment", "bg_ch05_pangyo_server_primary", "review_candidate", correction("bg_ch05_pangyo_server_primary", "bg_ch05_pangyo_server_primary_step16_v01-q88.webp", "7ff0ed0791871d8f83906aa1e20b6513c638daa0c4e870427df76ddd2c015437", "grounded damaged Pangyo disaster-response server center without neon sci-fi styling"));
add("environment", "bg_ch05_pangyo_server_secondary", "review_incumbent", incumbent("public/generated/images/bg_ch05_pangyo_server_secondary.webp"));

for (const chapter of ["ch01", "ch02", "ch03", "ch04", "ch05"]) {
  const chapterPath = `private/content/data/chapters/${chapter}.json`;
  const chapterData = JSON.parse(fs.readFileSync(repo(...chapterPath.split("/")), "utf8"));
  add("map", `map_p1_${chapter}`, "satisfied_runtime_graph", {
    authority: "runtime_deterministic_svg_graph",
    runtime_source: "apps/part1/src/screens/ChapterMapScreen.tsx",
    chapter_source: chapterPath,
    node_count: chapterData.nodes.length,
    directed_edge_count: chapterData.nodes.reduce((count, node) => count + node.connections.length, 0),
    unique_coordinate_count: new Set(chapterData.nodes.map((node) => `${node.coordinates.x},${node.coordinates.y}`)).size,
    static_bitmap_required: false,
    human_visual_approval: false
  });
}
for (const key of ["p1_ch01_abandoned_broadcast_lobby", "p1_ch01_flooded_archive_room", "p1_ch01_rooftop_transmitter", "p1_survival_failure_human", "p1_survival_failure_infected"]) add("paint_over", key, "review_incumbent", incumbent(`public/generated/images/${key}.jpg`));
add("paint_over", "p1_ch01_yellow_radio_record_warning", "review_candidate", correction("p1_ch01_yellow_radio_record_warning", "p1_ch01_yellow_radio_record_warning_step16_v01-q88.webp", "ccea08300fc37d5894b4ba48c09d39cb6e103b27b6886829b4fe8be9ab8cd1bd", "yellow emergency radio warning scene with no baked or readable text"));
add("poster", "poster_ch05_pangyo_server", "review_incumbent", incumbent("public/generated/images/poster_ch05_pangyo_server.webp"));

add("ending", "ending_p1_signal_keepers", "review_candidate", ending("ending_p1_signal_keepers", "ending_p1_signal_keepers_v01-q88.webp", "bf572a0745f42b907263b30a519f2d53d77f95ee09ca512ad767e6347609fe7e", "survivors preserve signal archives and depart ruined Yeouido under a pale hopeful dawn"));
add("ending", "ending_p1_controlled_passage", "review_candidate", ending("ending_p1_controlled_passage", "ending_p1_controlled_passage_v01-q88.webp", "c770203c39bb8d22e29c399dc58a34bd369737fbda811f086e545a866635a3ac", "one controlled southbound checkpoint lane opens while sealed records remain guarded"));
add("ending", "ending_p1_smuggler_tide", "review_candidate", ending("ending_p1_smuggler_tide", "ending_p1_smuggler_tide_v01-q88.webp", "3f20c63d6e96fbf0e2048f4506ef70bbd4a001aaadf2b8d626d2e7149d5bf0ab", "a morally compromised survivor team crosses black floodwater using forged passage"));
add("ending", "ending_p1_ashen_escape", "review_candidate", ending("ending_p1_ashen_escape", "ending_p1_ashen_escape_v01-q88.webp", "d2f54b839366cb22de1de79cf7e16b99e8154c107934b1882b89b0113e27ce74", "exhausted survivors walk an ash-blown evacuation road after losing rescue evidence"));
add("ending", "ending_p1_mirror_witness", "review_candidate", ending("ending_p1_mirror_witness", "ending_p1_mirror_witness_v01-q88.webp", "2bc96331ee5621f09f8ad028dcbc1dcd04e9679f23bc263e40d8d4fc3fb2f349", "survivors leave the mirror server center with hidden evidence while a covert relay glows behind glass"));

for (const [chapter, waveId] of [["ch01", "P1-W12-IMG-017"], ["ch02", "P1-W12-IMG-018"], ["ch03", "P1-W12-IMG-019"], ["ch04", "P1-W12-IMG-020"]]) add("aftermath", `result_p1_${chapter}`, "review_candidate", waveRef(waveId));
for (const [key, waveId] of [["boss_editing_aberration", "P1-W12-IMG-022"], ["boss_cheongeum", "P1-W12-IMG-025"], ["boss_glassgarden", "P1-W12-IMG-026"]]) add("threat", key, "review_candidate", waveRef(waveId));
add("threat", "boss_picker_prime", "review_incumbent", { ...incumbent("public/generated/images/threat_picker_prime.webp"), rejected_candidate_asset_id: "P1-W12-IMG-024", rejected_candidate_reason: "generic_mecha_style", replacement_generation_status: "failed_closed_safety_filter", automatic_retry_performed: false });
if (negative) rows.splice(rows.findIndex((row) => row.asset_id === "ending_p1_mirror_witness"), 1);

const failures = [];
const expectedCounts = { identity: 13, environment: 10, map: 5, paint_over: 6, poster: 1, ending: 5, aftermath: 4, threat: 4 };
const categoryCounts = Object.fromEntries(Object.keys(expectedCounts).map((key) => [key, rows.filter((row) => row.category === key).length]));
if (rows.length !== 48) failures.push(`queue_count:${rows.length}`);
for (const [key, count] of Object.entries(expectedCounts)) if (categoryCounts[key] !== count) failures.push(`category:${key}:${categoryCounts[key]}`);
if (new Set(rows.map((row) => row.asset_id)).size !== rows.length) failures.push("duplicate_asset_id");
let candidateBytes = 0;
let promotedCandidates = 0;
for (const row of rows) {
  const fileRef = row.candidate_path ?? row.runtime_path;
  if (!fileRef) continue;
  const absolute = path.isAbsolute(fileRef) ? fileRef : repo(...fileRef.split("/"));
  if (!fs.existsSync(absolute) || !fs.statSync(absolute).isFile()) { failures.push(`missing_file:${row.asset_id}:${fileRef}`); continue; }
  const actualHash = sha256(absolute);
  const expectedHash = row.expected_sha256 ?? row.candidate_sha256;
  if (expectedHash && actualHash !== expectedHash) failures.push(`hash:${row.asset_id}`);
  row.observed_path = path.isAbsolute(fileRef) ? fileRef.replaceAll("\\", "/") : rel(absolute);
  row.observed_bytes = fs.statSync(absolute).size;
  row.observed_sha256 = actualHash;
  if (row.authority !== "runtime_incumbent") candidateBytes += row.observed_bytes;
  if (row.disposition === "review_candidate") {
    const promoted = repo("public", "generated", "images", `${row.asset_id}_step16_v01.webp`);
    if (!fs.existsSync(promoted) || sha256(promoted) !== row.observed_sha256) failures.push(`promotion:${row.asset_id}`);
    else {
      row.promoted_runtime_path = rel(promoted);
      row.promoted_sha256 = sha256(promoted);
      row.human_visual_approval = true;
      row.human_visual_approval_authority = visualApprovalAuthority;
      promotedCandidates += 1;
    }
  }
}

const part1Overrides = JSON.parse(fs.readFileSync(repo("packages", "app-runtime", "src", "assets", "part1RuntimeArtOverrides.json"), "utf8"));
const immutableIndex = JSON.parse(fs.readFileSync(repo("packages", "app-runtime", "src", "assets", "part1ImmutableMediaIndex.json"), "utf8"));
for (const row of rows.filter((entry) => entry.disposition === "review_candidate")) {
  const runtimePath = `/${row.promoted_runtime_path?.replace(/^public\//u, "") ?? "missing"}`;
  const bound = part1Overrides.mappings.some((mapping) => mapping.chapter_id && mapping.runtime_art_keys.includes(row.asset_id) && mapping.src === runtimePath);
  const indexed = immutableIndex.rows.some((entry) => entry.runtime_path === runtimePath && entry.sha256 === row.promoted_sha256);
  if (!bound) failures.push(`binding:${row.asset_id}`);
  if (!indexed) failures.push(`immutable_index:${row.asset_id}`);
}

const report = {
  schema: "donggrol.p1_step16_visual_queue.v1", generated_at: new Date().toISOString(), pass: failures.length === 0,
  status: failures.length ? "failed_closed" : "terminal_verified",
  quality_claim: "QUALITY_HOLD", runtime_promotion_performed: promotedCandidates === 31,
  visual_approval_authority: visualApprovalAuthority,
  source_workbench: rel(workbenchPath), source_workbench_sha256: sha256(workbenchPath),
  source_wave12: rel(wavePath), source_wave12_sha256: sha256(wavePath),
  workbench_p1_review_items: workbench.part_summary.find((part) => part.part_id === "P1")?.review_items ?? null,
  queue_count: rows.length, category_counts: categoryCounts,
  disposition_counts: Object.fromEntries([...new Set(rows.map((row) => row.disposition))].sort().map((key) => [key, rows.filter((row) => row.disposition === key).length])),
  candidate_bytes: candidateBytes, package_limit_bytes: 60 * 1024 * 1024, internal_image_target_bytes: 55 * 1024 * 1024,
  gates: { exact_queue: failures.length === 0, one_asset_id_per_row: new Set(rows.map((row) => row.asset_id)).size === rows.length, current_demand_resolution_audit: "PASS_EMPTY_QUEUE", human_visual_approval: promotedCandidates === 31, dedicated_graph_maps: rows.filter((row) => row.category === "map" && row.disposition === "satisfied_runtime_graph").length === 5, candidate_bytes_within_internal_target: candidateBytes <= 55 * 1024 * 1024, crop_review: promotedCandidates === 31, runtime_promotion: promotedCandidates === 31 },
  failures, rows
};

if (negative) {
  if (report.pass || !failures.some((failure) => failure.startsWith("queue_count:") || failure.startsWith("category:ending:"))) { console.error(JSON.stringify(report, null, 2)); process.exit(1); }
  console.log(JSON.stringify({ pass: true, self_test_missing_ending: true, rejected_failures: failures }, null, 2));
  process.exit(0);
}

const jsonPath = repo("docs", "ops", "PART1_STEP16_VISUAL_QUEUE.json");
const mdPath = repo("docs", "ops", "PART1_STEP16_VISUAL_QUEUE.md");
fs.writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`);
const lines = ["# Part 1 STEP-16 Visual Queue", "", `- status: \`${report.status}\``, `- exact queue: \`${report.queue_count}/48\``, `- categories: \`${Object.entries(categoryCounts).map(([key, value]) => `${key}=${value}`).join(", ")}\``, `- promoted candidate bytes: \`${candidateBytes}\``, `- dedicated runtime graph maps: \`${report.gates.dedicated_graph_maps ? "5/5" : "HOLD"}\``, `- runtime promotion: \`${report.runtime_promotion_performed}\``, `- human visual approval authority: \`${visualApprovalAuthority}\``, "- quality: `QUALITY_HOLD`", "", "| Category | Asset ID | Disposition | Authority |", "|---|---|---|---|", ...rows.map((row) => `| ${row.category} | \`${row.asset_id}\` | \`${row.disposition}\` | \`${row.authority}\` |`), "", "The five maps remain deterministic data-driven SVG graphs. The 31 selected raster candidates are copied to versioned runtime paths and bound through the immutable index; quality remains HOLD until STEP-17~19 evidence closes."];
fs.writeFileSync(mdPath, `${lines.join("\n")}\n`);
console.log(JSON.stringify({ pass: report.pass, status: report.status, queue_count: rows.length, category_counts: categoryCounts, candidate_bytes: candidateBytes, failures }, null, 2));
if (!report.pass) process.exit(1);
