import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OPS = path.join(ROOT, "docs", "ops");
const OUT_JSON = path.join(OPS, "PART2_4_CURRENT_PRODUCT_SCORE_AUDIT.json");
const OUT_MD = path.join(OPS, "PART2_4_CURRENT_PRODUCT_SCORE_AUDIT.md");
const SELF_TEST = process.argv.find((arg) => arg.startsWith("--self-test-"))?.slice("--self-test-".length) ?? null;

const ITEM_TITLES = [
  "First 30-second hook", "First 3-minute retention", "Choice clarity", "Felt agency",
  "Fairness and trust parity", "Chapter variety", "Boss and climax freshness", "Horror atmosphere",
  "NPC voice and text cadence", "Replay motivation", "BGM fit", "BGM variety and distribution",
  "SFX weight and responsiveness", "TTS human listening readiness", "Audio controls", "Mobile layout",
  "Toss/WebView back behavior", "Background lifecycle", "Saved-session resume",
  "Release evidence and no-false-GO boundary"
];

const BASELINE_SCORES = {
  P2: [40, 38, 44, 40, 25, 39, 35, 42, 40, 40, 0, 0, 0, 0, 5, 42, 0, 0, 40, 0],
  P3: [39, 37, 44, 40, 25, 38, 35, 42, 40, 40, 0, 0, 0, 0, 5, 42, 0, 0, 40, 0],
  P4: [42, 40, 45, 42, 25, 41, 40, 43, 42, 38, 0, 0, 0, 0, 5, 42, 0, 0, 40, 0]
};

// These are current-evidence ceilings, not target scores or release contributions.
const CURRENT_CANDIDATE_CEILINGS = {
  P2: [46, 45, 48, 46, 45, 45, 42, 45, 45, 46, 0, 0, 36, 32, 48, 46, 0, 47, 48, 0],
  P3: [46, 45, 48, 46, 45, 44, 42, 44, 45, 45, 0, 0, 36, 32, 48, 45, 0, 47, 48, 0],
  P4: [44, 42, 48, 46, 43, 46, 46, 45, 44, 47, 0, 0, 36, 32, 48, 45, 0, 47, 48, 0]
};

const SOURCE_SPECS = {
  choice: "PART2_4_CHOICE_CONSEQUENCE_HORIZON.json",
  rules: "PART2_3_GAMEPLAY_RULES_AUDIT.json",
  p2Identity: "PART2_GAME_IDENTITY_AUDIT.json",
  p2Retention: "PART2_FIRST_TEN_MINUTE_RETENTION_AUDIT.json",
  p3Identity: "PART3_GAME_IDENTITY_AUDIT.json",
  p3Investigation: "PART3_FIRST_TEN_MINUTE_INVESTIGATION_AUDIT.json",
  p4Identity: "PART4_GAME_IDENTITY_AUDIT.json",
  assets: "PART1_4_ASSET_PRODUCTION_AUDIT.json",
  visual: "PART1_4_VISUAL_QUALITY_WORKBENCH_AUDIT.json",
  audio: "PART2_4_AUDIO_RUNTIME_AUDIT.json",
  nodeMap: "PART2_4_NODE_MAP_LAYOUT_AUDIT.json",
  campaign: "PART1_4_FULL_CAMPAIGN_REGRESSION.json",
  korean: "PART1_4_KOREAN_CONTEXT_AUDIT.json",
  finale: "PART4_CH20_FINALE_AUDIT.json"
};

const IDENTITY_SOURCE = { P2: "p2Identity", P3: "p3Identity", P4: "p4Identity" };
const IDENTITY_COPY_CHECK = { P2: "P2-ID-006", P3: "P3-ID-006", P4: "P4-ID-006" };
const IDENTITY_ENDING_CHECK = { P2: "P2-ID-008", P3: "P3-ID-004", P4: "P4-ID-005" };
const IDENTITY_BOSS_CHECK = { P2: "P2-ID-003", P3: "P3-ID-002", P4: "P4-ID-002" };
const IDENTITY_VARIETY_CHECK = { P2: "P2-ID-005", P3: "P3-ID-003", P4: "P4-ID-003" };

const COMMON_RUBRIC = [
  {
    evidence_level: "automatic_content_structure_plus_manual_gate",
    human_quality_gate: true,
    remaining_gate: "Blind first-30-second playtest with distinct observations."
  },
  {
    evidence_level: "automatic_content_structure_plus_manual_gate",
    human_quality_gate: true,
    remaining_gate: "Blind three-minute retention session and abandonment evidence."
  },
  {
    evidence_level: "automatic_implementation_candidate",
    human_quality_gate: false,
    remaining_gate: "Accepted release packet must confirm readability on target devices."
  },
  {
    evidence_level: "automatic_state_consequence_plus_manual_gate",
    human_quality_gate: true,
    remaining_gate: "Blind players must report agency without coaching."
  },
  {
    evidence_level: "automatic_rule_safety_plus_manual_gate",
    human_quality_gate: true,
    remaining_gate: "Blind fairness and player-trust review."
  },
  {
    evidence_level: "automatic_identity_structure_plus_manual_gate",
    human_quality_gate: true,
    remaining_gate: "Human pacing and repetition review across all five chapters."
  },
  {
    evidence_level: "automatic_boss_structure_plus_manual_gate",
    human_quality_gate: true,
    remaining_gate: "Human climax freshness and payoff review."
  },
  {
    evidence_level: "resolved_art_and_copy_plus_manual_gate",
    human_quality_gate: true,
    remaining_gate: "Human visual and atmosphere approval on target displays."
  },
  {
    evidence_level: "korean_integrity_and_copy_structure_plus_manual_gate",
    human_quality_gate: true,
    remaining_gate: "Human NPC voice, cadence, and casting review."
  },
  {
    evidence_level: "automatic_ending_structure_plus_manual_gate",
    human_quality_gate: true,
    remaining_gate: "Blind replay-intent and ending-payoff evidence."
  },
  {
    evidence_level: "missing_required_bgm",
    human_quality_gate: true,
    remaining_gate: "Generate, import, and human-listen to the bound BGM files."
  },
  {
    evidence_level: "missing_required_bgm",
    human_quality_gate: true,
    remaining_gate: "Human review of BGM variety, transitions, and distribution."
  },
  {
    evidence_level: "technical_audio_candidate_unlistened",
    human_quality_gate: true,
    remaining_gate: "Human SFX weight, mix, and responsiveness listening."
  },
  {
    evidence_level: "technical_voice_prototype_unlistened",
    human_quality_gate: true,
    remaining_gate: "Human TTS listening and final voice casting."
  },
  {
    evidence_level: "automatic_implementation_candidate",
    human_quality_gate: false,
    remaining_gate: "Physical-device control and gesture-resume confirmation."
  },
  {
    evidence_level: "automatic_responsive_layout_plus_physical_gate",
    human_quality_gate: true,
    remaining_gate: "360-430px physical-device visual and interaction review."
  },
  {
    evidence_level: "missing_physical_toss_evidence",
    human_quality_gate: true,
    remaining_gate: "Physical Toss/WebView Back session with hashed capture."
  },
  {
    evidence_level: "automatic_lifecycle_guard_plus_physical_gate",
    human_quality_gate: true,
    remaining_gate: "Physical background, interruption, and user-resume session."
  },
  {
    evidence_level: "automatic_implementation_candidate",
    human_quality_gate: false,
    remaining_gate: "Accepted target-device save/restore packet."
  },
  {
    evidence_level: "release_evidence_absent",
    human_quality_gate: true,
    remaining_gate: "All guarded human evidence packets and no-false-GO completion path."
  }
];

function evidenceRefs(partId, index) {
  const identity = IDENTITY_SOURCE[partId];
  const itemId = `950-${String(index + 1).padStart(2, "0")}`;
  const byItem = {
    "950-01": {
      P2: ["choice:CHOICE-HORIZON-006", "p2Identity:P2-ID-002", "p2Retention:P2-RET-001", "p2Retention:P2-RET-002", "p2Retention:P2-RET-003", "p2Retention:P2-RET-004"],
      P3: ["choice:CHOICE-HORIZON-007", "p3Identity:P3-ID-001", "p3Investigation:P3-INV-001", "p3Investigation:P3-INV-002", "p3Investigation:P3-INV-003", "p3Investigation:P3-INV-004"],
      P4: ["p4Identity:P4-ID-003", "finale:P4-FINALE-005"]
    },
    "950-02": { common: [`${identity}:${IDENTITY_BOSS_CHECK[partId]}`, `${identity}:${IDENTITY_ENDING_CHECK[partId]}`], P2: ["p2Identity:P2-ID-003", "p2Identity:P2-ID-008", "p2Retention:P2-RET-005", "p2Retention:P2-RET-006", "p2Retention:P2-RET-007", "p2Retention:P2-RET-008", "p2Retention:P2-RET-011", "p2Retention:P2-RET-012", "p2Retention:P2-RET-013"], P3: ["p3Identity:P3-ID-002", "p3Identity:P3-ID-004", "p3Investigation:P3-INV-005", "p3Investigation:P3-INV-006", "p3Investigation:P3-INV-007", "p3Investigation:P3-INV-011", "p3Investigation:P3-INV-012", "p3Investigation:P3-INV-013"] },
    "950-03": { common: ["choice:CHOICE-HORIZON-001", "choice:CHOICE-HORIZON-002", "choice:CHOICE-HORIZON-003", "choice:CHOICE-HORIZON-008"] },
    "950-04": { common: ["choice:CHOICE-HORIZON-004", "choice:CHOICE-HORIZON-005", "choice:CHOICE-HORIZON-009", "choice:CHOICE-HORIZON-012"], P2: ["choice:CHOICE-HORIZON-004", "choice:CHOICE-HORIZON-005", "choice:CHOICE-HORIZON-009", "choice:CHOICE-HORIZON-012", "p2Retention:P2-RET-006", "p2Retention:P2-RET-007", "p2Retention:P2-RET-011"], P3: ["choice:CHOICE-HORIZON-004", "choice:CHOICE-HORIZON-005", "choice:CHOICE-HORIZON-009", "choice:CHOICE-HORIZON-012", "p3Investigation:P3-INV-005", "p3Investigation:P3-INV-006", "p3Investigation:P3-INV-007", "p3Investigation:P3-INV-013"] },
    "950-05": {
      P2: ["choice:CHOICE-HORIZON-011", "rules:P2-RULE-005", "rules:P2-RULE-010", "p2Retention:P2-RET-004", "p2Retention:P2-RET-005", "p2Retention:P2-RET-008", "p2Retention:P2-RET-012", "p2Retention:P2-RET-013"],
      P3: ["rules:P3-RULE-009", "rules:P3-RULE-010", "p3Investigation:P3-INV-009", "p3Investigation:P3-INV-010", "p3Investigation:P3-INV-012", "p3Investigation:P3-INV-013", "p3Investigation:P3-INV-014"],
      P4: ["p4Identity:P4-ID-003", "p4Identity:P4-ID-004"]
    },
    "950-06": { common: [`${identity}:${IDENTITY_VARIETY_CHECK[partId]}`, `${identity}:${IDENTITY_COPY_CHECK[partId]}`] },
    "950-07": { common: [`${identity}:${IDENTITY_BOSS_CHECK[partId]}`], P4: ["p4Identity:P4-ID-002", "finale:P4-FINALE-005", "finale:P4-FINALE-006"] },
    "950-08": { common: ["assets:pass", "visual:VISUAL-WB-002", "visual:VISUAL-WB-003"] },
    "950-09": { common: ["korean:pass", `${identity}:${IDENTITY_COPY_CHECK[partId]}`], P2: ["korean:pass", "p2Identity:P2-ID-006", "p2Retention:P2-RET-009"], P3: ["korean:pass", "p3Identity:P3-ID-006", "p3Investigation:P3-INV-008"] },
    "950-10": { common: [`${identity}:${IDENTITY_ENDING_CHECK[partId]}`, "campaign:CAMPAIGN-008", "choice:CHOICE-HORIZON-012"] },
    "950-11": { common: ["audio:pass", "audio:present_bgm_0", "audio:human_listening_false"] },
    "950-12": { common: ["audio:pass", "audio:present_bgm_0", "audio:human_listening_false"] },
    "950-13": { common: ["audio:AUDIO-RUNTIME-005", "audio:present_sfx_18", "audio:human_listening_false"] },
    "950-14": { common: ["audio:AUDIO-RUNTIME-002", "audio:required_voice_40_scene_12", "audio:present_voice_6_scene_0", "audio:human_listening_false"] },
    "950-15": { common: ["audio:AUDIO-RUNTIME-004", "audio:AUDIO-RUNTIME-007"] },
    "950-16": { common: ["nodeMap:NODE-MAP-002", "nodeMap:NODE-MAP-005", "assets:pass", "campaign:physical_device_false"] },
    "950-17": { common: ["campaign:physical_device_false", "campaign:release_go_false"] },
    "950-18": { common: ["audio:AUDIO-RUNTIME-004", "campaign:CAMPAIGN-011", "campaign:physical_device_false"] },
    "950-19": { common: ["campaign:CAMPAIGN-002", "campaign:CAMPAIGN-005", "campaign:CAMPAIGN-008"] },
    "950-20": { common: ["audio:AUDIO-RUNTIME-007", "campaign:CAMPAIGN-012", "campaign:release_go_false"] }
  };
  return byItem[itemId]?.[partId] ?? byItem[itemId]?.common ?? [];
}

function readSource(sourceId, fileName) {
  const absolutePath = path.join(OPS, fileName);
  const raw = fs.readFileSync(absolutePath, "utf8").replace(/^\uFEFF/u, "");
  return {
    source_id: sourceId,
    path: path.relative(ROOT, absolutePath).replaceAll("\\", "/"),
    sha256: crypto.createHash("sha256").update(raw).digest("hex"),
    data: JSON.parse(raw)
  };
}

const sources = Object.fromEntries(Object.entries(SOURCE_SPECS).map(([sourceId, fileName]) => [sourceId, readSource(sourceId, fileName)]));

function signalPass(reference) {
  const [sourceId, signalId] = reference.split(":");
  const source = sources[sourceId]?.data;
  if (!source) return false;
  if (signalId === "pass") return source.pass === true;
  if (signalId === "present_bgm_0") return source.present_files?.bgm === 0;
  if (signalId === "present_sfx_18") return source.present_files?.sfx === 18;
  if (signalId === "required_voice_40_scene_12") return source.required_files?.voice === 40 && source.required_files?.scene_voice === 12;
  if (signalId === "present_voice_6_scene_0") return source.present_files?.voice === 6 && source.present_files?.scene_voice === 0;
  if (signalId === "human_listening_false") return source.human_listening_proven === false;
  if (signalId === "physical_device_false") return source.physical_device_proven === false;
  if (signalId === "release_go_false") return source.release_go_allowed === false;
  return source.checks?.some((check) => check.id === signalId && check.pass === true) === true;
}

function makePart(partId) {
  const items = ITEM_TITLES.map((title, index) => {
    const id = `950-${String(index + 1).padStart(2, "0")}`;
    const baseline = BASELINE_SCORES[partId][index];
    const scoreCap = CURRENT_CANDIDATE_CEILINGS[partId][index];
    const rubric = COMMON_RUBRIC[index];
    const refs = evidenceRefs(partId, index);
    return {
      id,
      title,
      score: scoreCap,
      max_score: 50,
      baseline_score: baseline,
      implementation_uplift: scoreCap - baseline,
      current_evidence_cap: scoreCap,
      status: scoreCap >= 48 ? "candidate_floor_reached_release_proof_open" : scoreCap === 0 ? "required_evidence_absent" : "implementation_backed_below_floor",
      evidence_level: rubric.evidence_level,
      evidence_refs: refs,
      evidence_refs_pass: refs.every(signalPass),
      human_quality_gate: rubric.human_quality_gate,
      remaining_gate: rubric.remaining_gate,
      human_evidence_proven: false,
      physical_device_proven: false,
      floor_proven: false,
      release_score_contribution: 0
    };
  });
  const candidateScore = items.reduce((sum, item) => sum + item.score, 0);
  return {
    part_id: partId,
    item_count: items.length,
    candidate_product_score: candidateScore,
    candidate_gap_to_950: Math.max(0, 950 - candidateScore),
    items_at_candidate_floor: items.filter((item) => item.score >= 48).length,
    items_floor_proven: 0,
    release_evidence_score: 0,
    release_gap_to_950: 950,
    human_evidence_proven: false,
    physical_device_proven: false,
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false,
    items
  };
}

function validate(report) {
  const errors = [];
  const expectedParts = ["P2", "P3", "P4"];
  if (report.parts.length !== 3 || report.parts.map((part) => part.part_id).join(",") !== expectedParts.join(",")) errors.push("exactly P2, P3, and P4 are required");

  for (const source of report.source_files) {
    const absolutePath = path.join(ROOT, source.path);
    const raw = fs.readFileSync(absolutePath, "utf8").replace(/^\uFEFF/u, "");
    const actualSha = crypto.createHash("sha256").update(raw).digest("hex");
    if (source.sha256 !== actualSha) errors.push(`${source.source_id}: stale source hash`);
    if (sources[source.source_id]?.data?.pass !== true) errors.push(`${source.source_id}: source audit must pass`);
  }

  const audio = sources.audio.data;
  const campaign = sources.campaign.data;
  if (audio.required_files?.bgm !== 24
    || audio.required_files?.sfx !== 18
    || audio.required_files?.voice !== 40
    || audio.required_files?.scene_voice !== 12
    || audio.present_files?.bgm !== 0
    || audio.present_files?.sfx !== 18
    || audio.present_files?.voice !== 6
    || audio.present_files?.scene_voice !== 0
    || audio.generation_complete !== false) errors.push("audio v3 required/present file-state contract changed; rescore explicitly");
  if (audio.human_listening_proven !== false || campaign.physical_device_proven !== false) errors.push("human or physical evidence state changed; use guarded evidence recomputation");

  for (const part of report.parts) {
    if (part.item_count !== 20 || part.items.length !== 20) errors.push(`${part.part_id}: exactly 20 items are required`);
    const itemTotal = part.items.reduce((sum, item) => sum + item.score, 0);
    if (itemTotal !== part.candidate_product_score) errors.push(`${part.part_id}: item total does not match candidate score`);
    if (part.items_at_candidate_floor !== part.items.filter((item) => item.score >= 48).length) errors.push(`${part.part_id}: candidate-floor count mismatch`);
    if (part.release_evidence_score !== 0 || part.items_floor_proven !== 0) errors.push(`${part.part_id}: protected release evidence changed`);
    if (part.human_evidence_proven || part.physical_device_proven) errors.push(`${part.part_id}: false human or physical proof`);
    if (part.public_go_allowed || part.app_go_allowed || part.release_go_allowed) errors.push(`${part.part_id}: technical-only GO detected`);

    for (const item of part.items) {
      if (item.score < 0 || item.score > 50 || item.score > item.current_evidence_cap) errors.push(`${part.part_id}/${item.id}: score exceeds current evidence cap`);
      if (item.implementation_uplift !== item.score - item.baseline_score) errors.push(`${part.part_id}/${item.id}: uplift arithmetic mismatch`);
      if (!item.evidence_refs_pass || item.evidence_refs.length === 0) errors.push(`${part.part_id}/${item.id}: required evidence references do not pass`);
      if (item.human_quality_gate && item.score >= 48) errors.push(`${part.part_id}/${item.id}: false human-quality uplift to candidate floor`);
      if (item.floor_proven || item.release_score_contribution !== 0) errors.push(`${part.part_id}/${item.id}: release contribution mutation detected`);
    }

    for (const id of ["950-11", "950-12"]) {
      const item = part.items.find((entry) => entry.id === id);
      if (item?.score !== 0) errors.push(`${part.part_id}/${id}: missing BGM must remain zero`);
    }
    if (part.items.find((item) => item.id === "950-17")?.score !== 0) errors.push(`${part.part_id}/950-17: missing physical Toss evidence must remain zero`);
  }
  return errors;
}

let report = {
  schema: "donggrol.part2_4.current_product_score_audit.v4",
  generated_at: new Date().toISOString(),
  pass: false,
  status: "implementation_candidate_scored_release_evidence_unchanged",
  score_semantics: {
    candidate_product_score: "sum of 20 freshness-bound implementation candidate items",
    current_evidence_cap: "maximum candidate value allowed by current automatic and technical evidence",
    release_evidence_score: "protected floor-proven contribution; currently zero for P2-P4",
    go_rule: "candidate scores never authorize GO"
  },
  source_files: Object.values(sources).map(({ source_id, path: sourcePath, sha256 }) => ({ source_id, path: sourcePath, sha256 })),
  release_score_mutation_performed: false,
  human_listening_proven: false,
  physical_device_proven: false,
  public_go_allowed: false,
  app_go_allowed: false,
  release_go_allowed: false,
  parts: ["P2", "P3", "P4"].map(makePart),
  errors: []
};

if (SELF_TEST === "human-uplift") {
  const item = report.parts[0].items.find((entry) => entry.id === "950-11");
  item.score = 48;
  item.current_evidence_cap = 48;
  item.implementation_uplift = 48;
  report.parts[0].candidate_product_score = report.parts[0].items.reduce((sum, entry) => sum + entry.score, 0);
}
if (SELF_TEST === "stale-source") report.source_files[0].sha256 = "0".repeat(64);
if (SELF_TEST === "release-contribution") report.parts[1].items[2].release_score_contribution = 48;
if (SELF_TEST === "over-cap") report.parts[2].items[0].score = report.parts[2].items[0].current_evidence_cap + 1;
if (SELF_TEST === "technical-go") report.parts[0].release_go_allowed = true;

report.errors = validate(report);
report.pass = report.errors.length === 0;

if (SELF_TEST) {
  if (report.pass) {
    console.error(`[part2-4-current-product-score] self-test ${SELF_TEST} was not detected`);
    process.exit(1);
  }
  console.log(`[part2-4-current-product-score] self-test ${SELF_TEST} detected: ${report.errors.join("; ")}`);
  process.exit(0);
}

fs.writeFileSync(OUT_JSON, `${JSON.stringify(report, null, 2)}\n`, "utf8");
const lines = [
  "# P2-P4 Current Product Score Audit",
  "",
  `- pass: ${report.pass}`,
  "- release evidence: P2 0, P3 0, P4 0",
  "- human listening proven: false",
  "- physical device proven: false",
  "- public/app/release GO: false",
  "",
  "| Part | Candidate | Candidate gap | Candidate-floor items | Floor-proven items | Release gap |",
  "| --- | ---: | ---: | ---: | ---: | ---: |",
  ...report.parts.map((part) => `| ${part.part_id} | ${part.candidate_product_score} | ${part.candidate_gap_to_950} | ${part.items_at_candidate_floor}/20 | ${part.items_floor_proven}/20 | ${part.release_gap_to_950} |`),
  "",
  ...report.parts.flatMap((part) => [
    `## ${part.part_id}`,
    "",
    "| Item | Baseline | Candidate | Cap | Uplift | Remaining gate |",
    "| --- | ---: | ---: | ---: | ---: | --- |",
    ...part.items.map((item) => `| ${item.id} ${item.title} | ${item.baseline_score} | ${item.score} | ${item.current_evidence_cap} | ${item.implementation_uplift} | ${item.remaining_gate} |`),
    ""
  ])
];
fs.writeFileSync(OUT_MD, `${lines.join("\n")}\n`, "utf8");
console.log(`[part2-4-current-product-score] pass=${report.pass} ${report.parts.map((part) => `${part.part_id}=${part.candidate_product_score}/release0`).join(" ")}`);
if (!report.pass) process.exit(1);
