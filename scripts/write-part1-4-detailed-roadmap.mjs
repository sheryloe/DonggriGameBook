import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const devDrive = path.resolve(root, "..", "..");
const ops = path.join(root, "docs", "ops");
const outJson = path.join(ops, "PART1_4_DETAILED_40_STEP_ROADMAP.json");
const outMd = path.join(ops, "PART1_4_DETAILED_40_STEP_ROADMAP.md");
const reviewRoot = path.join(
  devDrive,
  "storage",
  "codex-control",
  "reports",
  "DonggrolGameBook",
  "2026-07-16",
  "part-agent-wave-11-roadmap"
);

function readJson(absolutePath, required = true) {
  if (!fs.existsSync(absolutePath)) {
    if (required) throw new Error(`Required roadmap source is missing: ${absolutePath}`);
    return null;
  }
  return JSON.parse(fs.readFileSync(absolutePath, "utf8").replace(/^\uFEFF/u, ""));
}

function sha256File(absolutePath) {
  if (!fs.existsSync(absolutePath)) return null;
  return crypto.createHash("sha256").update(fs.readFileSync(absolutePath)).digest("hex");
}

function repoSource(id, name, required = true) {
  const absolutePath = path.join(ops, name);
  return {
    id,
    scope: "repo",
    path: `docs/ops/${name}`,
    required,
    present: fs.existsSync(absolutePath),
    sha256: sha256File(absolutePath)
  };
}

function reviewSource(partId) {
  const name = `${partId}_ROADMAP_REVIEW.md`;
  const absolutePath = path.join(reviewRoot, name);
  return {
    id: `agy_${partId.toLowerCase()}`,
    scope: "devdrive",
    path: `storage/codex-control/reports/DonggrolGameBook/2026-07-16/part-agent-wave-11-roadmap/${name}`,
    required: true,
    present: fs.existsSync(absolutePath),
    sha256: sha256File(absolutePath),
    model: "Gemini 3.1 Pro (High)",
    advisory_only: true
  };
}

const sourceArtifacts = [
  repoSource("execution_board", "PART1_4_950_EXECUTION_BOARD.json"),
  repoSource("scorecard", "PART1_4_950_SCORECARD_AUDIT.json"),
  repoSource("audio_pack", "PART2_4_AUDIO_PRODUCTION_PACK.json"),
  repoSource("audio_runtime", "PART2_4_AUDIO_RUNTIME_AUDIT.json"),
  repoSource("human_spine", "PART2_4_HUMAN_EVIDENCE_SPINE_AUDIT.json"),
  repoSource("campaign", "PART1_4_FULL_CAMPAIGN_REGRESSION.json"),
  repoSource("campaign_handoff", "PART1_4_CAMPAIGN_HANDOFF_AUDIT.json"),
  repoSource("visual_audit", "PART1_4_VISUAL_QUALITY_WORKBENCH_AUDIT.json"),
  repoSource("asset_audit", "PART1_4_ASSET_PRODUCTION_AUDIT.json"),
  repoSource("p1_doctor", "PART1_970_REAL_EVIDENCE_DOCTOR.json"),
  repoSource("p2_retention", "PART2_FIRST_TEN_MINUTE_RETENTION_AUDIT.json"),
  repoSource("p2_identity", "PART2_GAME_IDENTITY_AUDIT.json"),
  repoSource("p3_investigation", "PART3_FIRST_TEN_MINUTE_INVESTIGATION_AUDIT.json"),
  repoSource("p3_identity", "PART3_GAME_IDENTITY_AUDIT.json"),
  repoSource("p4_identity", "PART4_GAME_IDENTITY_AUDIT.json"),
  repoSource("p4_finale", "PART4_CH20_FINALE_AUDIT.json"),
  repoSource("p3_ch12", "PART3_CH12_CONTRADICTION_AUDIT.json", false),
  repoSource("p3_ch13", "PART3_CH13_ARCHIVE_LIMIT_AUDIT.json", false),
  repoSource("p3_ch14", "PART3_CH14_POWER_TRIAGE_AUDIT.json", false),
  repoSource("p3_ch15", "PART3_CH15_CLIMAX_PAYOFF_AUDIT.json", false),
  repoSource("p4_pre_verdict", "PART4_PRE_VERDICT_BUILDUP_AUDIT.json", false),
  ...["P1", "P2", "P3", "P4"].map(reviewSource)
];

for (const artifact of sourceArtifacts.filter((entry) => entry.required)) {
  if (!artifact.present || !artifact.sha256) throw new Error(`Required roadmap artifact is unavailable: ${artifact.path}`);
}

const executionBoard = readJson(path.join(ops, "PART1_4_950_EXECUTION_BOARD.json"));
const scorecard = readJson(path.join(ops, "PART1_4_950_SCORECARD_AUDIT.json"));
const audioPack = readJson(path.join(ops, "PART2_4_AUDIO_PRODUCTION_PACK.json"));
const audioRuntime = readJson(path.join(ops, "PART2_4_AUDIO_RUNTIME_AUDIT.json"));
const humanSpine = readJson(path.join(ops, "PART2_4_HUMAN_EVIDENCE_SPINE_AUDIT.json"));
const campaign = readJson(path.join(ops, "PART1_4_FULL_CAMPAIGN_REGRESSION.json"));
const campaignHandoff = readJson(path.join(ops, "PART1_4_CAMPAIGN_HANDOFF_AUDIT.json"));
const visualAudit = readJson(path.join(ops, "PART1_4_VISUAL_QUALITY_WORKBENCH_AUDIT.json"));
const assetAudit = readJson(path.join(ops, "PART1_4_ASSET_PRODUCTION_AUDIT.json"));
const p1Doctor = readJson(path.join(ops, "PART1_970_REAL_EVIDENCE_DOCTOR.json"));
const p2Retention = readJson(path.join(ops, "PART2_FIRST_TEN_MINUTE_RETENTION_AUDIT.json"));
const p3Investigation = readJson(path.join(ops, "PART3_FIRST_TEN_MINUTE_INVESTIGATION_AUDIT.json"));
const p4Finale = readJson(path.join(ops, "PART4_CH20_FINALE_AUDIT.json"));

const optionalAudits = Object.fromEntries(
  [
    ["p3_ch12", "PART3_CH12_CONTRADICTION_AUDIT.json"],
    ["p3_ch13", "PART3_CH13_ARCHIVE_LIMIT_AUDIT.json"],
    ["p3_ch14", "PART3_CH14_POWER_TRIAGE_AUDIT.json"],
    ["p3_ch15", "PART3_CH15_CLIMAX_PAYOFF_AUDIT.json"],
    ["p4_pre_verdict", "PART4_PRE_VERDICT_BUILDUP_AUDIT.json"]
  ].map(([id, name]) => [id, readJson(path.join(ops, name), false)])
);

const expectedBgmCounts = { P2: 7, P3: 5, P4: 12 };
const visualKeys = {
  CH01: "bg_ch01_yeouido_ash_primary",
  CH02: "bg_ch02_flooded_market_primary",
  CH03: "bg_ch03_jamsil_vertical_primary",
  CH04: "bg_ch04_munjeong_logistics_primary",
  CH05: "bg_ch05_pangyo_server_primary",
  CH06: "bg_ch06_southern_gate_collapse_primary",
  CH07: "bg_ch07_red_corridor_sprint_primary",
  CH08: "bg_ch08_broker_midnight_market_primary",
  CH09: "bg_ch09_mooring_warehouse_pressure_primary",
  CH10: "bg_ch10_sunken_harbor_contract_primary",
  CH11: "bg_ch11_thousand_lane_relay_primary",
  CH12: "bg_ch12_bias_station_primary",
  CH13: "bg_ch13_white_log_archive_primary",
  CH14: "bg_ch14_medical_substation_primary",
  CH15: "bg_ch15_sealed_relay_corridor_primary",
  CH16: "bg_ch16_fracture_harbor_primary",
  CH17: "bg_ch17_sluice_corridor_primary",
  CH18: "bg_ch18_salt_station_judgement_primary",
  CH19: "bg_ch19_east_sea_outpost_primary",
  CH20: "bg_ch20_dokdo_gate_core_primary"
};

function partScore(partId) {
  const part = scorecard.parts.find((entry) => entry.part_id === partId);
  if (!part) throw new Error(`Missing scorecard Part: ${partId}`);
  return part;
}

function item(partId, itemId) {
  return partScore(partId).items.find((entry) => entry.id === itemId);
}

function candidateItemsReady(partId, itemIds) {
  return itemIds.every((itemId) => Number(item(partId, itemId)?.score ?? 0) >= 48);
}

function provenItemsReady(partId, itemIds) {
  return itemIds.every((itemId) => item(partId, itemId)?.floor_proven === true);
}

function releaseComplete(partId) {
  const part = partScore(partId);
  return part.item_count === 20 && part.items_floor_proven === 20 && part.all_items_48_plus_proven === true && part.release_evidence_score >= 950;
}

function acceptedHumanPart(partId) {
  const accepted = humanSpine.accepted_imports?.find((entry) => entry.part_id === partId);
  return accepted?.present === true && accepted?.valid === true;
}

function p1ExportReady(id) {
  return p1Doctor.export_status?.find((entry) => entry.id === id)?.ready === true;
}

function finaleCheck(id) {
  return p4Finale.checks?.find((entry) => entry.id === id)?.pass === true;
}

function partBgm(partId) {
  return (audioPack.bgm_tracks ?? []).filter((entry) => entry.part_id === partId);
}

function bgmReady(partId) {
  const tracks = partBgm(partId);
  return tracks.length === expectedBgmCounts[partId] && tracks.every((entry) => entry.technical_file?.state === "present");
}

function technicalAudioAssets(partId, collection) {
  return (audioPack[collection] ?? [])
    .filter((entry) => entry.part_id === partId)
    .map((entry) => ({
      asset_id: entry.asset_id,
      binding_target: `${entry.chapter_id}/${entry.event_id}`,
      state: entry.technical_file?.state ?? entry.status ?? "unknown",
      runtime_path: entry.runtime_path
    }));
}

function bgmAsset(assetId, purpose) {
  const entry = (audioPack.bgm_tracks ?? []).find((candidate) => candidate.asset_id === assetId);
  return entry
    ? {
        asset_id: entry.asset_id,
        binding_target: `${entry.chapter_id}/${entry.event_id}`,
        purpose,
        state: entry.technical_file?.state ?? entry.status,
        runtime_path: entry.runtime_path
      }
    : { asset_id: assetId, binding_target: "unresolved", purpose, state: "missing_manifest_entry" };
}

function visualAsset(chapterId, purpose) {
  return {
    asset_id: visualKeys[chapterId],
    binding_target: chapterId,
    purpose,
    state: "runtime_resolved_human_visual_review_pending"
  };
}

function emptyAssets(decision) {
  return { visuals: [], bgm: [], sfx: [], tts: [], generation_decision: decision };
}

function chapterAssets(chapterId, bgmId, purpose) {
  return {
    visuals: [visualAsset(chapterId, purpose)],
    bgm: bgmId ? [bgmAsset(bgmId, purpose)] : [],
    sfx: [],
    tts: [],
    generation_decision: "Visual exists and must be human-reviewed before replacement; missing BGM remains a production input, not listening proof."
  };
}

const definitions = {
  P1: [
    {
      title: "Freeze the official P1 baseline",
      objective: "Keep the 954 candidate score, 787 release score, twenty items, and four pending IDs reproducible from authoritative reports.",
      player_value: "Prevents quality claims from drifting while manual evidence is collected.",
      items: [], chapters: ["CH01", "CH05"], dependencies: [], pending: "in_progress",
      done: () => partScore("P1").item_count === 20 && executionBoard.pass === true,
      actions: ["Regenerate the scorecard, gap matrix, and execution board.", "Reject any candidate-to-release score substitution."],
      sources: ["docs/ops/PART1_4_950_SCORECARD_AUDIT.json", "docs/ops/PART1_4_950_EXECUTION_BOARD.json"],
      automatic: ["Exactly 20 items; candidate 954; release 787; pending IDs remain 950-05/14/17/20."],
      human: ["None; this stage is a baseline contract."],
      exit: "The current P1 baseline is hash-bound and all GO fields remain false.",
      next: "Preserve the baseline while closing only evidence-backed pending lanes.",
      assets: emptyAssets("No asset production belongs in the baseline stage.")
    },
    {
      title: "Lock CH01 hook and first-three-minute retention",
      objective: "Preserve the opening threat, readable early choices, and mobile pacing already proven by automatic audits.",
      player_value: "The player understands danger and makes a meaningful first decision without tutorial drag.",
      items: ["950-01", "950-02", "950-03"], chapters: ["CH01"], dependencies: ["P1-01"], pending: "in_progress",
      done: () => provenItemsReady("P1", ["950-01", "950-02", "950-03"]),
      actions: ["Re-run CH01 first-ten and mobile containment audits after shared-runtime edits.", "Keep early copy and choice labels regression-locked."],
      sources: ["docs/ops/PART1_CH01_FIRST10_AUDIT.json", "output/part1-mobile-cdp/summary.json"],
      automatic: ["Items 950-01/02/03 remain floor-proven at 48+."],
      human: ["Blind-play observation is collected later under fairness; it does not reopen this automatic gate by itself."],
      exit: "CH01 hook, retention, and clarity remain floor-proven after a production build.",
      next: "Monitor only for regressions while manual lanes proceed.",
      assets: { ...chapterAssets("CH01", null, "Opening ash-road threat and navigation readability"), generation_decision: "Existing CH01 art is resolved; no replacement is queued before human visual review." }
    },
    {
      title: "Lock authored agency and visible consequence receipts",
      objective: "Keep real split choices, authored outcomes, and downstream receipts visible across CH01-CH05.",
      player_value: "Choices feel owned because their gain, cost, risk, and later consequence remain legible.",
      items: ["950-04"], chapters: ["CH01", "CH05"], dependencies: ["P1-02"], pending: "in_progress",
      done: () => provenItemsReady("P1", ["950-04"]),
      actions: ["Re-run agency outcome and choice-receipt audits.", "Reject same-next convergence that erases authored consequences."],
      sources: ["docs/ops/PART1_AGENCY_OUTCOME_AUDIT.json", "docs/ops/PART1_4_950_SCORECARD_AUDIT.json"],
      automatic: ["950-04 remains floor-proven and outcome mappings stay complete."],
      human: ["Felt agency remains observable in the uncoached fairness session; automatic proof is not a human preference claim."],
      exit: "Every qualifying choice retains an authored consequence path and visible receipt.",
      next: "Use the locked choices in the uncoached fairness session.",
      assets: emptyAssets("No new asset is required for the already-resolved receipt UI.")
    },
    {
      title: "Close uncoached fairness and trust parity",
      objective: "Prove that no attractive option is secretly dominated and that players understand the countervailing value without coaching.",
      player_value: "Failure feels earned rather than arbitrary, preserving trust in later choices.",
      items: ["950-05"], chapters: ["CH01", "CH05"], dependencies: ["P1-03"], pending: "waiting_human_evidence",
      done: () => provenItemsReady("P1", ["950-05"]),
      actions: ["Run the current-fingerprint blind session without hints.", "Import only accountable observations through the guarded manual evidence path."],
      sources: ["docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json", "docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json"],
      automatic: ["Schema, hash, operator, duration, and false-GO guards pass."],
      human: ["A real player explains tradeoffs and reports no strictly inferior unlabeled choice."],
      exit: "Item 950-05 is accepted and floor-proven at 48+ from real-session evidence.",
      next: "Finish BGM, TTS, and device evidence before the consolidated manual import.",
      assets: emptyAssets("The fairness lane uses the current locked build; no synthetic evidence asset is allowed.")
    },
    {
      title: "Lock chapter variety, climax, atmosphere, NPC cadence, and replay payoff",
      objective: "Preserve the distinct CH01-CH05 rhythms and five ending motivations already proven automatically.",
      player_value: "The Part escalates instead of repeating one encounter template and invites a second route.",
      items: ["950-06", "950-07", "950-08", "950-09", "950-10"], chapters: ["CH01", "CH05"], dependencies: ["P1-03"], pending: "in_progress",
      done: () => provenItemsReady("P1", ["950-06", "950-07", "950-08", "950-09", "950-10"]),
      actions: ["Re-run narrative formula, boss-lock, NPC cadence, and replay audits.", "Keep ending and chapter identities regression-locked."],
      sources: ["docs/ops/PART1_NARRATIVE_FORMULA_950_AUDIT.json", "docs/ops/PART1_BOSS_LOCK_TEACHING_AUDIT.json"],
      automatic: ["Items 950-06 through 950-10 remain floor-proven."],
      human: ["Emotional payoff is observed in the final P1 session but is not needed to fabricate this automatic status."],
      exit: "All five identity/payoff items remain proven after full regression.",
      next: "Do not rewrite stable P1 content unless human evidence identifies a concrete defect.",
      assets: { visuals: ["CH02", "CH03", "CH04", "CH05"].map((id) => visualAsset(id, "Distinct chapter identity")), bgm: [], sfx: [], tts: [], generation_decision: "All runtime visuals resolve; replacement requires a human reject decision." }
    },
    {
      title: "Keep P1 technical audio and controls valid",
      objective: "Retain eight mapped BGM files, responsive SFX, nonblocking playback, and three-channel controls.",
      player_value: "Audio supports tension without blocking reading, navigation, or background recovery.",
      items: ["950-11", "950-12", "950-13", "950-15"], chapters: ["CH01", "CH05"], dependencies: ["P1-02"], pending: "in_progress",
      done: () => provenItemsReady("P1", ["950-11", "950-12", "950-13", "950-15"]),
      actions: ["Re-run P1 BGM system and mobile lifecycle audits.", "Keep hidden-page audio requests deferred until a user resume gesture."],
      sources: ["docs/ops/PART1_BGM_SYSTEM_AUDIT.json", "docs/ops/PART1_MOBILE_LIFECYCLE_AUDIT.json"],
      automatic: ["Eight mapped tracks, no unmapped cue, SFX response, and mixer controls pass."],
      human: ["Technical validity does not approve scene fit or voice performance."],
      exit: "Items 950-11/12/13/15 remain floor-proven with no lifecycle regression.",
      next: "Open the chronological listening console for real scene-fit evidence.",
      assets: { visuals: [], bgm: [{ asset_id: "p1_locked_8_track_set", binding_target: "CH01-CH05 chronological manifest", purpose: "Part-wide tension arc", state: "present_technical_human_context_pending" }], sfx: [], tts: [], generation_decision: "The eight supplied P1 tracks exist; do not regenerate before chronological listening." }
    },
    {
      title: "Close chronological BGM and 20-line TTS listening",
      objective: "Obtain accountable human scene-fit and voice-performance decisions in the required order.",
      player_value: "Music and narration reinforce the intended emotional arc instead of merely playing successfully.",
      items: ["950-14"], chapters: ["CH01", "CH05"], dependencies: ["P1-06"], pending: "waiting_human_evidence",
      done: () => p1ExportReady("BGM") && p1ExportReady("TTS"),
      actions: ["Human-listen all eight BGM tracks chronologically and export guarded JSON.", "After BGM acceptance, human-listen all twenty locked TTS lines and import the guarded export."],
      sources: ["docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html", "docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html", "docs/ops/PART1_970_REAL_EVIDENCE_DOCTOR.json"],
      automatic: ["Exports match current hashes, required durations, operator identity, and ordering constraints."],
      human: ["A real listener records scene fit for 8/8 BGM and performance scores for 20/20 TTS lines."],
      exit: "BGM and TTS export statuses are both ready; 950-14 can become floor-proven through the official closeout.",
      next: "Run the BGM console first; TTS remains locked until BGM closeout succeeds.",
      assets: { visuals: [], bgm: [{ asset_id: "p1_locked_8_track_set", binding_target: "chronological listening console", purpose: "Scene-fit approval", state: "human_listening_pending" }], sfx: [], tts: [{ asset_id: "p1_locked_20_line_set", binding_target: "TTS comparison console", purpose: "Voice performance approval", state: "human_listening_pending" }], generation_decision: "Regenerate only tracks or lines explicitly rejected by the accountable listener." }
    },
    {
      title: "Close physical Mobile, Web/PWA, and Toss behavior",
      objective: "Prove Back, audio lock/resume, lifecycle, storage, and restore on real 360-430px targets.",
      player_value: "A phone interruption or Back gesture never destroys progress or traps the player.",
      items: ["950-17", "950-18", "950-19"], chapters: ["CH01", "CH05"], dependencies: ["P1-07"], pending: "waiting_human_evidence",
      done: () => p1ExportReady("MOBILE_TOSS"),
      actions: ["Run a real physical Web/PWA session at 360, 390, and 430px.", "Run the Toss-like WebView Back, background, storage, and restore challenge and hash-bind capture assets."],
      sources: ["docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html", "docs/ops/PART1_970_REAL_EVIDENCE_DOCTOR.json"],
      automatic: ["Capture export schema, asset hashes, challenge transcript, and no-false-GO checks pass."],
      human: ["Operator visually confirms layout, Back semantics, audio resume, and restored state on physical targets."],
      exit: "MOBILE_TOSS export status is ready and item 950-17 is eligible for official floor proof.",
      next: "Use physical capture only after P1 TTS closeout is accepted.",
      assets: emptyAssets("Screenshots and videos are evidence captures, not generated visual replacements.")
    },
    {
      title: "Recompute the official P1 950 release gate",
      objective: "Recompute only after all four pending item IDs have accepted evidence.",
      player_value: "The release label reflects the build players actually heard and used.",
      items: ["950-05", "950-14", "950-17", "950-20"], chapters: ["CH01", "CH05"], dependencies: ["P1-04", "P1-07", "P1-08"], pending: "waiting_prerequisite",
      done: () => releaseComplete("P1"),
      actions: ["Import the consolidated manual packet.", "Run Post-Manual 98, the official scorecard, release candidate, and completion-path audits in order."],
      sources: ["docs/ops/PART1_950_SCORECARD_AUDIT.json", "docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json"],
      automatic: ["All twenty items floor-proven, release evidence at least 950, and no false completion path."],
      human: ["All referenced listening, blind-play, and physical captures remain accountable and hash-current."],
      exit: "P1 release evidence is 950+ with 20/20 items proven at 48+.",
      next: "Do not recompute before every dependency is accepted.",
      assets: emptyAssets("No new production asset is created during score recomputation.")
    },
    {
      title: "Seal P1 boundary regression and campaign handoff",
      objective: "Verify save, ending, and CH05-to-CH06 lineage after P1 reaches its release gate.",
      player_value: "The player's P1 decisions survive into the next Part without corruption or duplication.",
      items: ["950-20"], chapters: ["CH05", "CH06"], dependencies: ["P1-09"], pending: "waiting_prerequisite",
      done: () => releaseComplete("P1") && campaign.automatic_campaign_regression_proven === true,
      actions: ["Re-run false-GO, persist/serialize/hydrate/apply, ending, and Part-boundary regressions.", "Keep human long-session 970 separate from automatic reachability."],
      sources: ["docs/ops/PART1_4_CAMPAIGN_HANDOFF_AUDIT.json", "docs/ops/PART1_4_FULL_CAMPAIGN_REGRESSION.json"],
      automatic: ["CH05-to-CH06 handoff and automatic campaign regression pass."],
      human: ["This stage does not claim the final CH01-CH20 human long session."],
      exit: "P1 is release-proven and its boundary regression passes without allowing final distribution GO.",
      next: "Advance to the cross-Part campaign gate only after P2-P4 also reach 950+.",
      assets: emptyAssets("No asset production belongs in the boundary regression stage.")
    }
  ],
  P2: [
    {
      title: "Freeze the P2 checkpoint-survival baseline",
      objective: "Keep the P2 candidate/release split and checkpoint, flood, queue, pursuit, and contract identity reproducible.",
      player_value: "Every later improvement strengthens a recognizable survival game rather than a generic story branch.",
      items: [], chapters: ["CH06", "CH10"], dependencies: [], pending: "in_progress",
      done: () => partScore("P2").item_count === 20 && executionBoard.pass === true,
      actions: ["Regenerate the scorecard and identity audit.", "Keep release evidence at zero until accepted human packets exist."],
      sources: ["docs/ops/PART2_GAME_IDENTITY_AUDIT.json", "docs/ops/PART1_4_950_EXECUTION_BOARD.json"],
      automatic: ["Twenty items, candidate 710, release 0, and all GO fields false."],
      human: ["None; baseline only."],
      exit: "P2 baseline and false-GO boundary are hash-current.",
      next: "Complete the CH06 player-retention floor.",
      assets: emptyAssets("No asset production belongs in the baseline stage.")
    },
    {
      title: "Raise CH06 flood-gate hook and retention to the candidate floor",
      objective: "Turn gate stability, queue pressure, and three pressure callbacks into a readable first-ten-minute survival problem.",
      player_value: "The opening teaches the core pressure loop through consequence, not exposition.",
      items: ["950-01", "950-02"], chapters: ["CH06"], dependencies: ["P2-01"], pending: "in_progress",
      done: () => candidateItemsReady("P2", ["950-01", "950-02"]) && p2Retention.pass === true,
      actions: ["Polish CH06 hook and route timing without removing weighted gate stability.", "Extend retention mutations whenever a callback or route anchor changes."],
      sources: ["docs/ops/PART2_FIRST_TEN_MINUTE_RETENTION_AUDIT.json", "private/content/data/chapters/ch06.json"],
      automatic: ["Retention audit remains green and items 950-01/02 reach candidate 48+."],
      human: ["Uncoached first-ten-minute retention is collected in P2-10 and remains unproven here."],
      exit: "CH06 950-01 and 950-02 are at least 48 candidate-only, with all retention mutations passing.",
      next: "Tune the first pressure exchange and test route comprehension before adding content volume.",
      assets: chapterAssets("CH06", "bgm_p2_checkpoint", "Submerged checkpoint pressure and gate instability")
    },
    {
      title: "Make CH07 pursuit choices visibly change the chase",
      objective: "Give speed, witness safety, and resource preservation distinct immediate and boss-facing consequences.",
      player_value: "The player owns the pursuit outcome instead of selecting flavor text that reconverges invisibly.",
      items: ["950-04", "950-05"], chapters: ["CH07"], dependencies: ["P2-02"], pending: "in_progress",
      done: () => candidateItemsReady("P2", ["950-04", "950-05"]),
      actions: ["Author CH07 pursuit callbacks and boss receipt lines for each real decision.", "Add dominated-choice and duplicate-consequence mutations."],
      sources: ["private/content/data/chapters/ch07.json", "docs/ops/PART2_4_CHOICE_CONSEQUENCE_HORIZON.json"],
      automatic: ["950-04/05 reach candidate 48+ and bounded decision signatures remain distinct."],
      human: ["A blind player can explain why each pursuit tradeoff was fair; proof is deferred to P2-10."],
      exit: "CH07 pursuit paths have distinct authored signatures, receipts, and boss consequences.",
      next: "Implement one full CH07 route before widening all variants.",
      assets: chapterAssets("CH07", "bgm_p2_red_corridor", "Clipped pursuit rhythm and corridor alarm pressure")
    },
    {
      title: "Differentiate CH08 blockade negotiation and NPC cadence",
      objective: "Make blockade passage a social-pressure chapter with authored speaker rhythm rather than another chase.",
      player_value: "NPC intent and status are readable under time pressure, increasing attachment and tactical clarity.",
      items: ["950-09"], chapters: ["CH08"], dependencies: ["P2-03"], pending: "in_progress",
      done: () => candidateItemsReady("P2", ["950-09"]),
      actions: ["Audit every CH08 speaker binding and fallback row.", "Give the broker/blockade exchange a cadence mutation that catches generic narration."],
      sources: ["private/content/data/chapters/ch08.json", "docs/ops/PART2_4_NPC_VOICE_INTEGRITY.json"],
      automatic: ["950-09 reaches candidate 48+, all speaker IDs resolve, and fallback dialogue does not increase."],
      human: ["Blind players distinguish the principal NPC voices without labels during P2-10."],
      exit: "CH08 has a social-pressure rhythm and NPC cadence distinct from CH07 pursuit.",
      next: "Replace the highest-frequency generic fallback lines first.",
      assets: chapterAssets("CH08", "bgm_p2_red_corridor", "Negotiation under pursuit spillover; CH07 track is an authored fallback")
    },
    {
      title: "Turn CH09 smoke warehouse into a replayable scavenge problem",
      objective: "Make air, visibility, inventory, and witness risk produce route-specific discoveries and later callbacks.",
      player_value: "A second run reveals a different solution instead of only alternate prose.",
      items: ["950-06", "950-08", "950-10"], chapters: ["CH09"], dependencies: ["P2-04"], pending: "in_progress",
      done: () => candidateItemsReady("P2", ["950-06", "950-08", "950-10"]),
      actions: ["Add mutually exclusive warehouse discoveries and later contract callbacks.", "Audit sensory repetition and replay payoff mutations."],
      sources: ["private/content/data/chapters/ch09.json", "docs/ops/PART2_GAME_IDENTITY_AUDIT.json"],
      automatic: ["950-06/08/10 reach candidate 48+ with distinct state signatures and callbacks."],
      human: ["Blind replay sessions confirm that the alternative route is discoverable and desirable."],
      exit: "CH09 offers at least two mechanically distinct discovery/payoff routes.",
      next: "Author the two route-exclusive warehouse findings and their CH10 receipts.",
      assets: chapterAssets("CH09", "bgm_p2_smoke_hold", "Choking warehouse resonance and constrained search")
    },
    {
      title: "Earn the CH10 sunken-harbor contract climax",
      objective: "Make the accumulated checkpoint, pursuit, NPC, and warehouse decisions alter the boss contract and five endings.",
      player_value: "The climax judges the run the player actually made and gives a concrete reason to replay.",
      items: ["950-07"], chapters: ["CH10"], dependencies: ["P2-05"], pending: "in_progress",
      done: () => candidateItemsReady("P2", ["950-07"]),
      actions: ["Author route-specific CH10 boss phases and result receipts.", "Add mutations for missing prior-choice callback, duplicate climax text, and ending collapse."],
      sources: ["private/content/data/chapters/ch10.json", "docs/ops/PART2_GAME_IDENTITY_AUDIT.json"],
      automatic: ["950-07 reaches candidate 48+, five endings remain deterministic, and climax callbacks are distinct."],
      human: ["Blind players identify why their contract result occurred without post-game explanation."],
      exit: "CH10 boss/result states visibly consume P2 decisions and remain distinct across endings.",
      next: "Implement the weakest boss/result branch first and compare it against the strongest branch.",
      assets: chapterAssets("CH10", "bgm_p2_sunken_contract", "Sinking hull, contract tension, and unresolved departure")
    },
    {
      title: "Lock P2 visual atmosphere without speculative replacement",
      objective: "Keep all runtime art resolved, remove production-note aesthetics, and replace only human-rejected scenes.",
      player_value: "Flood, pursuit, smoke, and harbor spaces remain legible and emotionally distinct on a phone.",
      items: ["950-08", "950-16"], chapters: ["CH06", "CH10"], dependencies: ["P2-06"], pending: "in_progress",
      done: () => candidateItemsReady("P2", ["950-08", "950-16"]) && visualAudit.pass === true,
      actions: ["Run the visual workbench on current hashes after content is locked.", "Generate a replacement only for a rejected scene with a fixed art key and binding target."],
      sources: ["docs/ops/PART1_4_VISUAL_QUALITY_WORKBENCH_AUDIT.json", "docs/ops/PART1_4_ASSET_PRODUCTION_AUDIT.json"],
      automatic: ["P2 runtime art paths remain 55/55 resolved and mobile containment passes."],
      human: ["A reviewer approves or rejects each P2 scene in the current-fingerprint workbench."],
      exit: "P2 visual candidate items reach 48+, all mappings resolve, and human rejects have bounded replacement tasks.",
      next: "Do not generate new graphics until chapter work is stable and a reviewer rejects a bound scene.",
      assets: { visuals: ["CH06", "CH07", "CH08", "CH09", "CH10"].map((id) => visualAsset(id, "P2 chapter atmosphere")), bgm: [], sfx: [], tts: [], generation_decision: "Missing visual queue is empty; replacements require a real reject decision." }
    },
    {
      title: "Produce and bind the seven P2 BGM tracks",
      objective: "Fill the exact seven manifest filenames while preserving technical SFX/Voice and the opt-in audio runtime.",
      player_value: "Each P2 pressure mode has a distinct sonic identity without masking text or speech.",
      items: ["950-11", "950-12", "950-13", "950-14", "950-15"], chapters: ["CH06", "CH10"], dependencies: ["P2-01"], pending: "waiting_external_input",
      done: () => bgmReady("P2") && audioRuntime.contract_integrity_ready === true,
      actions: ["Generate the seven exact batch-kit filenames.", "Run guarded import dry-run, then bind only accepted files; never count generation as listening proof."],
      sources: ["docs/ops/PART2_4_GEMINI_BGM_BATCH_KIT.md", "docs/ops/PART2_4_AUDIO_RUNTIME_AUDIT.json"],
      automatic: ["Seven P2 BGM, four P2 SFX, and twelve P2 Voice contracts pass file, duration, hash, manifest, and binding checks."],
      human: ["Scene-fit, mix, SFX weight, and voice performance remain pending until P2-10."],
      exit: "Seven P2 BGM files are present and technically bound; human listening remains explicitly false.",
      next: "Create the exact seven files from the existing batch prompts and dry-run the importer.",
      assets: { visuals: [], bgm: technicalAudioAssets("P2", "bgm_tracks"), sfx: technicalAudioAssets("P2", "sfx_cues"), tts: technicalAudioAssets("P2", "tts_lines"), generation_decision: "Generate seven missing BGM files now; review existing SFX/Voice before regenerating rejected candidates." }
    },
    {
      title: "Seal the CH10-to-CH11 campaign handoff contract",
      objective: "Persist only allowlisted P2 ending, relationship, and Part stats into P3.",
      player_value: "P2 decisions matter in P3 without leaking unrelated or malformed state.",
      items: ["950-19"], chapters: ["CH10", "CH11"], dependencies: ["P2-01"], pending: "in_progress",
      done: () => campaignHandoff.pass === true && campaign.automatic_campaign_regression_proven === true,
      actions: ["Re-run persist/serialize/validate/hydrate/apply tests.", "Reject malformed lineage, duplicate application, and nonallowlisted state."],
      sources: ["docs/ops/PART1_4_CAMPAIGN_HANDOFF_AUDIT.json", "docs/ops/PART1_4_FULL_CAMPAIGN_REGRESSION.json"],
      automatic: ["CH10-to-CH11 boundary and malformed-lineage mutations pass."],
      human: ["This technical handoff does not prove saved-session usability on a physical device."],
      exit: "P2 handoff is deterministic and fail-closed under all registered mutations.",
      next: "Keep the contract stable while P2 product work continues.",
      assets: emptyAssets("No asset production belongs in the handoff stage.")
    },
    {
      title: "Close P2 blind play, listening, visual, device, and 950 release proof",
      objective: "Accept accountable real-person evidence only after product, art, audio, and handoff dependencies are current.",
      player_value: "P2 ships only when its survival loop is understandable, fair, evocative, and reliable on real phones.",
      items: Array.from({ length: 20 }, (_, index) => `950-${String(index + 1).padStart(2, "0")}`), chapters: ["CH06", "CH10"], dependencies: ["P2-02", "P2-03", "P2-04", "P2-05", "P2-06", "P2-07", "P2-08", "P2-09"], pending: "waiting_prerequisite",
      done: () => releaseComplete("P2") && acceptedHumanPart("P2"),
      actions: ["Run three uncoached P2 sessions and human audio/visual review on current hashes.", "Run physical Web/PWA and Toss-like Back, lifecycle, storage, and restore sessions; import through the guarded evidence spine."],
      sources: ["docs/ops/PART2_4_HUMAN_EVIDENCE_SPINE_AUDIT.json", "docs/ops/PART1_4_950_SCORECARD_AUDIT.json"],
      automatic: ["Packet schema, hashes, durations, device modes, twenty item floors, and false-GO mutations pass."],
      human: ["Real players/listeners/reviewers approve P2 audio, visuals, agency, fairness, and physical-device behavior."],
      exit: "P2 has 20/20 floor-proven items and at least 950 release evidence; Part GO may become true, not campaign GO.",
      next: "Do not schedule release evidence sessions until stages P2-02 through P2-09 are current.",
      assets: emptyAssets("Screenshots, recordings, and listening exports are evidence captures, not generated proof.")
    }
  ],
  P3: [
    {
      title: "Lock CH11 investigation grammar and case integrity",
      objective: "Preserve three investigation methods, honest findings, bounded power/evidence/sacrifice state, and no P2 pressure bleed.",
      player_value: "P3 immediately feels like investigation and evidence custody, not another pursuit chapter.",
      items: ["950-01", "950-02", "950-03", "950-04"], chapters: ["CH11"], dependencies: [], pending: "in_progress",
      done: () => p3Investigation.pass === true,
      actions: ["Keep the 14 checks and twelve mutations in the full QA chain.", "Reject any later hardener that restores P2 queue-pressure ownership in CH11."],
      sources: ["docs/ops/PART3_FIRST_TEN_MINUTE_INVESTIGATION_AUDIT.json", "scripts/harden-part3-wave10-investigation.mjs"],
      automatic: ["Investigation audit passes 14/14 plus twelve mutations; case integrity renders correctly."],
      human: ["First-ten-minute retention, agency, and fairness remain unproven until P3-09."],
      exit: "CH11 investigation structure is deterministic and regression-locked without human-proof inflation.",
      next: "Build a different interaction verb for CH12.",
      assets: chapterAssets("CH11", "bgm_p3_frozen_relay", "Frozen relay, radio pulse, and evidence uncertainty")
    },
    {
      title: "Build CH12 contradiction cross-checking",
      objective: "Replace repeated route selection with pairing conflicting testimony and deciding which contradiction to publish.",
      player_value: "The player performs a concrete investigative act and accepts the cost of exposing uncertain evidence.",
      items: ["950-06", "950-08"], chapters: ["CH12"], dependencies: ["P3-01"], pending: "in_progress",
      done: () => optionalAudits.p3_ch12?.pass === true && candidateItemsReady("P3", ["950-06", "950-08"]),
      actions: ["Author contradiction pairs, a custody state, and route-specific finding receipts.", "Add mutations for duplicate testimony, no-cost publication, and hidden numeric effects."],
      sources: ["private/content/data/chapters/ch12.json", "docs/ops/PART3_CH12_CONTRADICTION_AUDIT.json"],
      automatic: ["New CH12 audit passes and items 950-06/08 reach candidate 48+."],
      human: ["Blind players can explain which contradiction they trusted and why; proof remains in P3-09."],
      exit: "CH12 has a tested contradiction mechanic that does not copy CH11's three-method menu.",
      next: "Implement one contradiction pair, its receipt, and its boss callback before expanding the chapter.",
      assets: chapterAssets("CH12", "bgm_p3_bias_evidence", "Corrupted testimony, tape flutter, and asymmetric sonar")
    },
    {
      title: "Build CH13 turn-limited white-archive extraction",
      objective: "Use a bounded search clock where every recovered record consumes time, power, or an escape margin.",
      player_value: "The player decides when enough evidence is enough, creating tension through voluntary withdrawal.",
      items: ["950-06", "950-10"], chapters: ["CH13"], dependencies: ["P3-02"], pending: "in_progress",
      done: () => optionalAudits.p3_ch13?.pass === true && candidateItemsReady("P3", ["950-06", "950-10"]),
      actions: ["Add a bounded archive-turn budget and route-exclusive records.", "Mutate infinite-search, free-withdrawal, duplicate-record, and forced-ledger cases."],
      sources: ["private/content/data/chapters/ch13.json", "docs/ops/PART3_CH13_ARCHIVE_LIMIT_AUDIT.json"],
      automatic: ["Archive budget audit passes; items 950-06/10 reach candidate 48+."],
      human: ["Replay sessions show that different withdrawal points create desirable alternate runs."],
      exit: "CH13 offers a finite, replayable extraction decision with no dead end.",
      next: "Define the minimum safe exit and two mutually exclusive high-value records.",
      assets: chapterAssets("CH13", "bgm_p3_white_archive", "Data frost, cold piano clusters, and near-silent search pressure")
    },
    {
      title: "Build CH14 medical power triage",
      objective: "Force power allocation between treatment, testimony preservation, transmission, and escape capacity.",
      player_value: "Sacrifice is a visible systems decision with a human face, not a hidden stat subtraction.",
      items: ["950-04", "950-05", "950-09"], chapters: ["CH14"], dependencies: ["P3-03"], pending: "in_progress",
      done: () => optionalAudits.p3_ch14?.pass === true && candidateItemsReady("P3", ["950-04", "950-05", "950-09"]),
      actions: ["Author a zero-sum power board and named NPC consequences.", "Add underflow, hidden-cost, equal-outcome, and generic-speaker mutations."],
      sources: ["private/content/data/chapters/ch14.json", "docs/ops/PART3_CH14_POWER_TRIAGE_AUDIT.json"],
      automatic: ["Power triage audit passes; items 950-04/05/09 reach candidate 48+."],
      human: ["Blind players understand who paid each cost and judge the options as harsh but fair."],
      exit: "CH14 has a bounded zero-sum triage system with distinct NPC and downstream outcomes.",
      next: "Implement the power board with one named consequence per allocation target.",
      assets: chapterAssets("CH14", "bgm_p3_power_sacrifice", "Transformer hum, medical alarms, and visible sacrifice pressure")
    },
    {
      title: "Make CH15 settle evidence, power, and sacrifice in the climax",
      objective: "Convert the accumulated investigation record into distinct boss phases, public findings, and five endings.",
      player_value: "The finale answers what the investigation was for and makes earlier restraint or sacrifice matter.",
      items: ["950-07", "950-09", "950-10"], chapters: ["CH15"], dependencies: ["P3-04"], pending: "in_progress",
      done: () => optionalAudits.p3_ch15?.pass === true && candidateItemsReady("P3", ["950-07", "950-09", "950-10"]),
      actions: ["Author evidence-tier and sacrifice-tier boss/result callbacks.", "Add mutations for unconditional witness protection, equal endings, missing NPC closure, and replay collapse."],
      sources: ["private/content/data/chapters/ch15.json", "docs/ops/PART3_CH15_CLIMAX_PAYOFF_AUDIT.json"],
      automatic: ["CH15 climax audit passes, five endings remain deterministic, and 950-07/09/10 reach candidate 48+."],
      human: ["Blind players can connect their ending to evidence custody and sacrifice choices."],
      exit: "CH15 visibly settles all three P3 budgets through distinct climax and result states.",
      next: "Start with the weakest existing ending callback and make its causal chain explicit.",
      assets: { ...chapterAssets("CH15", "bgm_p3_power_sacrifice", "Sealed relay climax and cumulative sacrifice"), generation_decision: "CH15 currently uses the authored CH14 power-sacrifice fallback; add a fifth P3 BGM only if the versioned manifest is intentionally expanded." }
    },
    {
      title: "Approve or replace P3 visuals after mechanics lock",
      objective: "Review investigation spaces for readability and replace only scenes rejected against current content hashes.",
      player_value: "Contradictions, archive limits, triage, and climax states are visually distinguishable on mobile.",
      items: ["950-08", "950-16"], chapters: ["CH11", "CH15"], dependencies: ["P3-05"], pending: "waiting_human_evidence",
      done: () => candidateItemsReady("P3", ["950-08", "950-16"]) && acceptedHumanPart("P3") && visualAudit.pass === true,
      actions: ["Regenerate the visual workbench after CH12-CH15 hashes stabilize.", "Create replacements only for human-rejected art keys and re-run source/build hash parity."],
      sources: ["docs/ops/PART1_4_VISUAL_QUALITY_WORKBENCH_AUDIT.json", "docs/ops/PART1_4_ASSET_PRODUCTION_AUDIT.json"],
      automatic: ["P3 runtime art remains 55/55 resolved and mobile containment passes."],
      human: ["A reviewer approves or rejects each P3 scene for composition, legibility, and chapter identity."],
      exit: "P3 visual items reach candidate 48+, mappings resolve, and all reviewer rejects are replaced and reapproved.",
      next: "Finish CH12-CH15 mechanics before requesting visual approval.",
      assets: { visuals: ["CH11", "CH12", "CH13", "CH14", "CH15"].map((id) => visualAsset(id, "P3 investigation-space identity")), bgm: [], sfx: [], tts: [], generation_decision: "Missing visual queue is empty; defer generation until a current-fingerprint human reject exists." }
    },
    {
      title: "Produce and bind the five P3 BGM tracks",
      objective: "Create the exact frozen-relay, bias-evidence, white-archive, power-sacrifice, and sealed-relay climax files and preserve technical SFX/Voice.",
      player_value: "Each investigation verb has a distinct sonic rhythm while leaving space for reading and speech.",
      items: ["950-11", "950-12", "950-13", "950-14", "950-15"], chapters: ["CH11", "CH15"], dependencies: ["P3-01"], pending: "waiting_external_input",
      done: () => bgmReady("P3") && audioRuntime.contract_integrity_ready === true,
      actions: ["Generate the five exact batch-kit filenames.", "Dry-run the guarded importer; preserve generated-file versus human-listening separation."],
      sources: ["docs/ops/PART2_4_GEMINI_BGM_BATCH_KIT.md", "docs/ops/PART2_4_AUDIO_RUNTIME_AUDIT.json"],
      automatic: ["Five P3 BGM plus four SFX and eleven Voice contracts pass file, duration, hash, manifest, and binding checks."],
      human: ["Investigation scene fit, mix, SFX weight, and voice performance remain pending until P3-09."],
      exit: "Five P3 BGM files are technically present and bound; human listening remains false.",
      next: "Generate the five named files from the batch kit and run importer dry-run.",
      assets: { visuals: [], bgm: technicalAudioAssets("P3", "bgm_tracks"), sfx: technicalAudioAssets("P3", "sfx_cues"), tts: technicalAudioAssets("P3", "tts_lines"), generation_decision: "Generate five missing BGM files; regenerate SFX/Voice only after accountable rejection." }
    },
    {
      title: "Prove P3 physical mobile and Toss lifecycle behavior",
      objective: "Exercise investigation state, audio, Back, backgrounding, storage, and restore on real targets.",
      player_value: "A long evidence session survives interruption without losing custody or power decisions.",
      items: ["950-16", "950-17", "950-18", "950-19"], chapters: ["CH11", "CH15"], dependencies: ["P3-06", "P3-07"], pending: "waiting_human_evidence",
      done: () => acceptedHumanPart("P3") && releaseComplete("P3"),
      actions: ["Run physical Web/PWA and Toss-like sessions at 360-430px.", "Verify Back, audio resume gesture, long-session memory, save, and restore with current packet hashes."],
      sources: ["docs/ops/PART3_HUMAN_EVIDENCE_TEMPLATE.json", "docs/ops/PART2_4_HUMAN_EVIDENCE_SPINE_AUDIT.json"],
      automatic: ["Packet schema, asset hashes, device modes, and lifecycle mutations pass."],
      human: ["Operator confirms real-device layout, Back semantics, audio lifecycle, and restored investigation state."],
      exit: "P3 physical evidence is accepted for both Web/PWA and Toss-like modes.",
      next: "Schedule only after mechanics, visual packet, and audio inputs are current.",
      assets: emptyAssets("Physical screenshots and recordings are evidence, not generated graphics.")
    },
    {
      title: "Close P3 blind investigation, audio, visual, and replay proof",
      objective: "Validate comprehension, fairness, NPC distinction, emotional payoff, and replay desire with real players.",
      player_value: "The investigation is understandable without coaching and worth replaying for a different evidence strategy.",
      items: ["950-04", "950-05", "950-07", "950-08", "950-09", "950-10", "950-11", "950-12", "950-13", "950-14"], chapters: ["CH11", "CH15"], dependencies: ["P3-02", "P3-03", "P3-04", "P3-05", "P3-06", "P3-07"], pending: "waiting_human_evidence",
      done: () => acceptedHumanPart("P3") && partScore("P3").items_floor_proven === 20,
      actions: ["Run three uncoached P3 sessions with route diversity.", "Human-review all P3 audio and visuals and import the current-fingerprint packet."],
      sources: ["docs/ops/PART3_HUMAN_EVIDENCE_TEMPLATE.json", "docs/ops/PART2_4_HUMAN_EVIDENCE_SPINE_AUDIT.json"],
      automatic: ["No duplicate session, stale hash, short duration, placeholder, or false-GO packet is accepted."],
      human: ["Players explain evidence choices, accept costs as fair, distinguish NPCs, and express a concrete replay motive."],
      exit: "P3 human packet is accepted and all human-quality lanes are eligible for floor proof.",
      next: "Do not coach route comprehension during the sessions.",
      assets: emptyAssets("Listening and playtest recordings are evidence captures, not synthetic proof.")
    },
    {
      title: "Recompute P3 950 and seal the CH15-to-CH16 boundary",
      objective: "Grant Part completion only after twenty proven items, 950 release evidence, and a passing boundary regression.",
      player_value: "P3 ends cleanly and carries only valid evidence, sacrifice, relationship, and ending lineage into P4.",
      items: Array.from({ length: 20 }, (_, index) => `950-${String(index + 1).padStart(2, "0")}`), chapters: ["CH15", "CH16"], dependencies: ["P3-08", "P3-09"], pending: "waiting_prerequisite",
      done: () => releaseComplete("P3") && acceptedHumanPart("P3") && campaign.automatic_campaign_regression_proven === true,
      actions: ["Recompute the scorecard only after accepted evidence imports.", "Re-run CH15-to-CH16 persist/serialize/hydrate/apply and false-GO regressions."],
      sources: ["docs/ops/PART1_4_950_SCORECARD_AUDIT.json", "docs/ops/PART1_4_FULL_CAMPAIGN_REGRESSION.json"],
      automatic: ["20/20 floor proof, release 950+, deterministic handoff, and negative campaign mutations pass."],
      human: ["All accepted P3 listening, visual, blind-play, and device evidence remains hash-current."],
      exit: "P3 reaches 950+ and its Part boundary passes; campaign release remains blocked.",
      next: "Advance to campaign 970 only after every other Part also reaches its release gate.",
      assets: emptyAssets("No new asset is created during final score and boundary computation.")
    }
  ],
  P4: [
    {
      title: "Freeze the P4 verdict baseline and evidence boundary",
      objective: "Keep candidate 707, release 0, five endings, and all final GO fields honest while finale work continues.",
      player_value: "The final Part is judged by earned payoff and real-device proof, not by deterministic branching alone.",
      items: [], chapters: ["CH16", "CH20"], dependencies: [], pending: "in_progress",
      done: () => partScore("P4").item_count === 20 && executionBoard.pass === true,
      actions: ["Regenerate P4 score and identity reports.", "Reject any attempt to count finale determinism as emotional or human proof."],
      sources: ["docs/ops/PART4_GAME_IDENTITY_AUDIT.json", "docs/ops/PART1_4_950_EXECUTION_BOARD.json"],
      automatic: ["Twenty items, candidate 707, release 0, five endings, and all GO fields false."],
      human: ["None; baseline only."],
      exit: "P4 baseline is current and no automatic finale result can unlock release.",
      next: "Strengthen the CH16-CH19 pre-verdict arc.",
      assets: emptyAssets("No asset production belongs in the baseline stage.")
    },
    {
      title: "Make CH16-CH19 earn the verdict",
      objective: "Escalate fracture, sluice, salt-station judgment, and outpost drafting through visible cumulative verdict pressure.",
      player_value: "CH20 feels like the consequence of four chapters rather than a detached ending menu.",
      items: ["950-01", "950-02", "950-06", "950-08", "950-09"], chapters: ["CH16", "CH19"], dependencies: ["P4-01"], pending: "in_progress",
      done: () => optionalAudits.p4_pre_verdict?.pass === true && candidateItemsReady("P4", ["950-01", "950-02", "950-06", "950-08", "950-09"]),
      actions: ["Author one unique verdict-pressure verb and NPC consequence per CH16-CH19 chapter.", "Add mutations for flat escalation, missing callback, generic speaker, and premature CH20 reveal."],
      sources: ["private/content/data/chapters/ch16.json", "private/content/data/chapters/ch19.json", "docs/ops/PART4_PRE_VERDICT_BUILDUP_AUDIT.json"],
      automatic: ["Pre-verdict audit passes and linked candidate items reach 48+."],
      human: ["Blind players can predict that their decisions will constrain the verdict without seeing all endings."],
      exit: "CH16-CH19 form a tested escalation arc with distinct chapter verbs and callbacks.",
      next: "Implement the CH16 verdict seed and CH19 callback first, then fill CH17-CH18.",
      assets: { visuals: ["CH16", "CH17", "CH18", "CH19"].map((id) => visualAsset(id, "Pre-verdict escalation")), bgm: [bgmAsset("bgm_p4_fracture_harbor", "CH16 fracture seed"), bgmAsset("bgm_p4_outpost_draft", "CH19 verdict drafting")], sfx: [], tts: [], generation_decision: "All four chapter visuals resolve; two pre-verdict BGM files remain production inputs." }
    },
    {
      title: "Keep the cumulative decision ledger visible",
      objective: "Show the latest real decisions and evolving verdict seed without counting forced confirmations.",
      player_value: "The player sees what the finale remembers and can anticipate the cost of the next choice.",
      items: ["950-03", "950-04"], chapters: ["CH16", "CH20"], dependencies: ["P4-01"], pending: "in_progress",
      done: () => finaleCheck("P4-FINALE-008"),
      actions: ["Keep the decision ledger and verdict widget visible at CH16 horizon, CH19 draft, and CH20 verdict.", "Reject forced/conditional ledger inflation and hidden numeric costs."],
      sources: ["docs/ops/PART4_CH20_FINALE_AUDIT.json", "docs/ops/PART2_4_CHOICE_CONSEQUENCE_HORIZON.json"],
      automatic: ["Dynamic verdict widget and bounded real-decision ledger pass registered mutations."],
      human: ["Ledger comprehension and felt agency remain pending until P4-09."],
      exit: "The verdict seed and last four real decisions remain visible and mutation-safe.",
      next: "Preserve this contract while pre-verdict content changes.",
      assets: emptyAssets("The existing runtime widget is sufficient; no decorative graphic is needed.")
    },
    {
      title: "Lock CH19 execution into the matching CH20 route",
      objective: "Ensure the CH19 commitment deterministically selects a matching route, state, and result without secret overrides.",
      player_value: "The final commitment is legible and cannot be silently replaced by a different verdict.",
      items: ["950-04", "950-05"], chapters: ["CH19", "CH20"], dependencies: ["P4-03"], pending: "in_progress",
      done: () => finaleCheck("P4-FINALE-005"),
      actions: ["Keep execution-lock selection and route/result keys deterministic.", "Run mutations for mismatched route, hidden cost, missing fallback, and save/restore drift."],
      sources: ["docs/ops/PART4_CH20_FINALE_AUDIT.json", "private/content/data/chapters/ch19.json"],
      automatic: ["CH19 execution lock selects the matching CH20 route, state, result, art, and music keys."],
      human: ["Fairness and emotional acceptance remain pending until P4-09."],
      exit: "CH19-to-CH20 lock remains deterministic through save/restore and all registered mutations.",
      next: "Use the locked route contract as the target for pre-verdict callbacks.",
      assets: chapterAssets("CH19", "bgm_p4_outpost_draft", "Outpost drafting and irreversible commitment")
    },
    {
      title: "Preserve CH20 campaign recall and five ending determinants",
      objective: "Recall bounded P1-P3 lineage before the verdict and retain five deterministic P4 endings.",
      player_value: "The campaign acknowledges the whole journey without turning prior Parts into decorative cameos.",
      items: ["950-10", "950-19"], chapters: ["CH20"], dependencies: ["P4-04"], pending: "in_progress",
      done: () => campaign.automatic_campaign_regression_proven === true && (campaign.recall?.assets ?? []).every((entry) => entry.pass) && finaleCheck("P4-FINALE-006"),
      actions: ["Re-run recall-chain, lineage, ending-priority, and save determinism audits.", "Reject missing recall, extra secret state, ending collapse, and duplicate apply."],
      sources: ["docs/ops/PART1_4_FULL_CAMPAIGN_REGRESSION.json", "docs/ops/PART4_CH20_FINALE_AUDIT.json"],
      automatic: ["Three campaign recalls, five P4 endings, and save determinism pass."],
      human: ["Emotional payoff remains unproven until a real campaign/finale session."],
      exit: "CH20 automatically recalls P1-P3 and resolves all five endings deterministically without false GO.",
      next: "Keep recall compact while strengthening pre-verdict emotional setup.",
      assets: { visuals: [{ asset_id: "ch20_recall_p1/p2/p3", binding_target: "CH20 recall chain", purpose: "Campaign memory", state: "source_build_hash_parity_passed" }], bgm: [], sfx: [], tts: [], generation_decision: "Recall assets already resolve; no replacement is needed without human rejection." }
    },
    {
      title: "Differentiate the five endings and six route/result states",
      objective: "Give each ending distinct causal text, visual state, NPC closure, and audiovisual identity earned by CH16-CH19.",
      player_value: "The finale resolves the chosen ethic and offers a meaningful alternate ending to pursue.",
      items: ["950-07", "950-09", "950-10"], chapters: ["CH20"], dependencies: ["P4-02", "P4-05"], pending: "in_progress",
      done: () => candidateItemsReady("P4", ["950-07", "950-09", "950-10"]) && finaleCheck("P4-FINALE-001") && finaleCheck("P4-FINALE-002"),
      actions: ["Strengthen ending-specific witness, order, solidarity, archive, and receiver closure.", "Add mutations for duplicate result copy, missing NPC closure, and identical ending motivation."],
      sources: ["docs/ops/PART4_CH20_FINALE_AUDIT.json", "private/content/data/chapters/ch20.json"],
      automatic: ["Six route/result states remain distinct and items 950-07/09/10 reach candidate 48+."],
      human: ["Players identify the emotional and ethical difference between endings without reading condition tables."],
      exit: "All five endings and six route/result states have distinct causal, visual, NPC, and replay identities.",
      next: "Compare the weakest ending against the strongest and close the largest payoff gap.",
      assets: { visuals: [{ asset_id: "ch20_route_order/witness/solidarity", binding_target: "CH20 route states", purpose: "Verdict commitment", state: "source_build_hash_parity_passed_human_review_pending" }, { asset_id: "ch20_result_order/witness/solidarity", binding_target: "CH20 result states", purpose: "Verdict consequence", state: "source_build_hash_parity_passed_human_review_pending" }, { asset_id: "ending_p4_five_state_set", binding_target: "P4 ending results", purpose: "Ending identity", state: "runtime_resolved_human_review_pending" }], bgm: [], sfx: [], tts: [], generation_decision: "Existing finale visuals resolve; replacement follows a current-fingerprint human rejection only." }
    },
    {
      title: "Produce and bind the twelve P4 BGM tracks",
      objective: "Fill CH16-CH20, pre-verdict, core, and route/result music bindings while preserving technical SFX/Voice.",
      player_value: "The finale changes sonic identity with the actual verdict and result instead of reusing one generic climax loop.",
      items: ["950-11", "950-12", "950-13", "950-14", "950-15"], chapters: ["CH16", "CH20"], dependencies: ["P4-01"], pending: "waiting_external_input",
      done: () => bgmReady("P4") && audioRuntime.contract_integrity_ready === true,
      actions: ["Generate the twelve exact batch-kit filenames.", "Dry-run guarded import and verify every route/result binding; generated files remain listening-unproven."],
      sources: ["docs/ops/PART2_4_GEMINI_BGM_BATCH_KIT.md", "docs/ops/PART4_CH20_FINALE_AUDIT.json"],
      automatic: ["Twelve P4 BGM plus ten SFX and seventeen Voice contracts pass file, duration, hash, manifest, and binding checks."],
      human: ["Finale mix, route contrast, SFX weight, and voice performance remain pending until P4-09."],
      exit: "Twelve P4 BGM files are technically present and all finale bindings resolve; human listening remains false.",
      next: "Generate the exact twelve files from the batch kit and run importer dry-run before apply.",
      assets: { visuals: [], bgm: technicalAudioAssets("P4", "bgm_tracks"), sfx: technicalAudioAssets("P4", "sfx_cues"), tts: technicalAudioAssets("P4", "tts_lines"), generation_decision: "Generate twelve missing BGM files; review existing SFX/Voice before any regeneration." }
    },
    {
      title: "Remove structural deja vu and lock finale freshness",
      objective: "Ensure CH16-CH20 do not repeat P2 pressure or P3 investigation templates and that each boss escalates toward verdict.",
      player_value: "The final Part feels like culmination, not a fourth reskin of the same event loop.",
      items: ["950-06", "950-07", "950-08", "950-09", "950-10"], chapters: ["CH16", "CH20"], dependencies: ["P4-02", "P4-06"], pending: "in_progress",
      done: () => candidateItemsReady("P4", ["950-06", "950-07", "950-08", "950-09", "950-10"]),
      actions: ["Audit chapter verbs, boss/result signatures, NPC cadence, sensory motifs, and replay motives against P2/P3.", "Add cross-Part duplicate-structure and duplicate-copy mutations."],
      sources: ["docs/ops/PART4_GAME_IDENTITY_AUDIT.json", "docs/ops/PART4_CH20_FINALE_AUDIT.json"],
      automatic: ["P4 identity/payoff candidate items reach 48+ and cross-Part duplication mutations pass."],
      human: ["Blind players describe P4 as verdict/cumulative consequence play rather than chase or investigation replay."],
      exit: "Items 950-06 through 950-10 reach candidate 48+ with distinct Part and chapter signatures.",
      next: "Use the pre-verdict audit to find the most repetitive chapter transition first.",
      assets: emptyAssets("Freshness is a content/system gate; decorative generation cannot solve it alone.")
    },
    {
      title: "Close P4 long-session, emotional, listening, visual, and device proof",
      objective: "Run the finale on real phones with accountable players after pre-verdict, endings, visuals, and audio are current.",
      player_value: "The campaign finale is comprehensible, emotionally earned, stable under interruption, and worth replaying.",
      items: ["950-04", "950-05", "950-07", "950-08", "950-09", "950-10", "950-11", "950-12", "950-13", "950-14", "950-16", "950-17", "950-18", "950-19"], chapters: ["CH16", "CH20"], dependencies: ["P4-06", "P4-07", "P4-08"], pending: "waiting_human_evidence",
      done: () => acceptedHumanPart("P4") && partScore("P4").items_floor_proven === 20,
      actions: ["Run three uncoached P4/finale sessions and human audio/visual review.", "Run physical Web/PWA and Toss-like Back, lifecycle, memory, storage, ending repeatability, and restore tests."],
      sources: ["docs/ops/PART4_HUMAN_EVIDENCE_TEMPLATE.json", "docs/ops/PART2_4_HUMAN_EVIDENCE_SPINE_AUDIT.json"],
      automatic: ["Current-fingerprint packet, duration, device, ending, asset-hash, and false-GO guards pass."],
      human: ["Players understand the verdict cause, feel CH16-CH19 earned it, distinguish endings, approve audio/visuals, and complete physical-device flows."],
      exit: "P4 human packet is accepted and every human-quality/device lane is eligible for floor proof.",
      next: "Schedule only after P4-02, P4-06, P4-07, and P4-08 are current.",
      assets: emptyAssets("Long-session captures are real evidence and must never be generated.")
    },
    {
      title: "Recompute P4 950 and hold campaign release for 970",
      objective: "Grant P4 completion only after twenty proven items, 950 release evidence, and final boundary regression.",
      player_value: "The final Part is release-ready without pretending the full campaign long-session gate is already passed.",
      items: Array.from({ length: 20 }, (_, index) => `950-${String(index + 1).padStart(2, "0")}`), chapters: ["CH16", "CH20"], dependencies: ["P4-09"], pending: "waiting_prerequisite",
      done: () => releaseComplete("P4") && acceptedHumanPart("P4") && campaign.automatic_campaign_regression_proven === true,
      actions: ["Recompute the P4 scorecard after accepted evidence imports.", "Re-run finale, ending, save/restore, campaign recall, and false-final-GO regressions."],
      sources: ["docs/ops/PART1_4_950_SCORECARD_AUDIT.json", "docs/ops/PART1_4_FULL_CAMPAIGN_REGRESSION.json"],
      automatic: ["20/20 floor proof, release 950+, deterministic five endings, and campaign mutations pass."],
      human: ["All accepted P4 listening, visual, blind-play, emotional, and device evidence remains hash-current."],
      exit: "P4 reaches 950+; final Web/PWA/Toss/campaign GO remains false until the CH01-CH20 human 970 gate passes.",
      next: "Run the continuous campaign session only after P1-P4 are all release-proven.",
      assets: emptyAssets("No new asset is created during final score computation.")
    }
  ]
};

function buildPart(partId, partDefinitions) {
  const built = [];
  for (let index = 0; index < partDefinitions.length; index += 1) {
    const definition = partDefinitions[index];
    const stageId = `${partId}-${String(index + 1).padStart(2, "0")}`;
    const dependenciesReady = definition.dependencies.every((id) => built.find((entry) => entry.stage_id === id)?.complete === true);
    const conditionMet = Boolean(definition.done());
    const complete = dependenciesReady && conditionMet;
    const status = complete ? "complete" : dependenciesReady ? definition.pending : "waiting_prerequisite";
    built.push({
      stage_id: stageId,
      step: index + 1,
      owner: `dg-${partId.toLowerCase()}-director`,
      title: definition.title,
      objective: definition.objective,
      player_value_hypothesis: definition.player_value,
      status,
      complete,
      work_can_progress: dependenciesReady,
      dependencies: definition.dependencies,
      chapters: definition.chapters,
      scorecard_item_ids: definition.items,
      implementation_actions: definition.actions,
      asset_plan: definition.assets,
      verification: {
        automatic: definition.automatic,
        human_or_physical: definition.human
      },
      source_refs: definition.sources,
      exit_condition: definition.exit,
      next_action: definition.next,
      proof_boundary: "Automatic checks, builds, AGY reviews, generated assets, and browser emulation cannot substitute for required human or physical evidence."
    });
  }
  const score = partScore(partId);
  return {
    part_id: partId,
    chapter_range: score.chapter_range,
    candidate_product_score: score.candidate_product_score,
    release_evidence_score: score.release_evidence_score,
    release_gap_to_950: Math.max(0, 950 - Number(score.release_evidence_score ?? 0)),
    items_floor_proven: score.items_floor_proven,
    pending_item_ids: score.pending_item_ids,
    current_stage: built.find((entry) => !entry.complete && entry.work_can_progress)?.stage_id ?? built.find((entry) => !entry.complete)?.stage_id ?? `${partId}-10`,
    completed_stage_count: built.filter((entry) => entry.complete).length,
    stages: built
  };
}

const parts = Object.entries(definitions).map(([partId, partDefinitions]) => buildPart(partId, partDefinitions));
const allStages = parts.flatMap((part) => part.stages);
const requiredSourcesReady = sourceArtifacts.filter((entry) => entry.required).every((entry) => entry.present && entry.sha256);
const releaseReady = parts.every((part) => part.items_floor_proven === 20 && part.release_evidence_score >= 950);
const report = {
  schema: "donggrol.part1_4.detailed_40_step_roadmap.v2",
  generated_at: new Date().toISOString(),
  status: "goal_active_release_blocked",
  integrity_pass: parts.length === 4 && allStages.length === 40 && parts.every((part) => part.stages.length === 10) && requiredSourcesReady,
  immutable_target: {
    part_count: 4,
    steps_per_part: 10,
    scorecard_items_per_part: 20,
    item_floor: 48,
    part_release_floor: 950,
    campaign_release_floor: 970,
    full_release_target: "Web/PWA",
    toss_target: "1-3 minute vertical slice until physical Back/audio/lifecycle/storage/restore proof passes"
  },
  proof_contract: {
    candidate_is_release: false,
    generated_asset_is_human_proof: false,
    agy_review_is_human_proof: false,
    browser_emulation_is_physical_proof: false,
    build_success_is_release_proof: false,
    final_go_requires_all_parts_and_campaign: true
  },
  source_artifacts: sourceArtifacts,
  parallel_directors: parts.map((part) => ({
    persona_id: `dg-${part.part_id.toLowerCase()}-director`,
    part_id: part.part_id,
    current_stage: part.current_stage,
    write_policy: "read-only review; IMPLEMENT owns verified repository changes",
    review_source_id: `agy_${part.part_id.toLowerCase()}`
  })),
  asset_decision: {
    missing_runtime_visuals: assetAudit.parts?.reduce((sum, part) => sum + (part.missing?.length ?? 0), 0) ?? 0,
    new_visual_generation_now: false,
    visual_reason: "All runtime art paths resolve; generate replacements only after a current-fingerprint human reject.",
    p2_p4_bgm_present: audioRuntime.present_files?.bgm ?? 0,
    p2_p4_bgm_required: audioRuntime.required_files?.bgm ?? 24,
    p2_p4_sfx_present: audioRuntime.present_files?.sfx ?? 0,
    p2_p4_sfx_required: audioRuntime.required_files?.sfx ?? 18,
    p2_p4_tts_present: audioRuntime.present_files?.voice ?? 0,
    p2_p4_tts_required: audioRuntime.required_files?.voice ?? 40,
    audio_human_listening_proven: audioRuntime.human_listening_proven === true,
    total_voice_deliverables_required: 66,
    voice_anchors_required: 54,
    supplemental_scene_voice_required: 12,
    current_voice_deliverables_present: 6,
    remaining_voice_deliverables: 60,
    production_action: "Generate the exact 24 missing BGM filenames and the remaining 60 Voice deliverables in the guarded order P4 11 -> P3 11 -> P2 24 -> P1 14; listen before scoring. Preserve the 18 technical SFX unless an accountable human reject requires regeneration."
  },
  score_summary: Object.fromEntries(parts.map((part) => [part.part_id, {
    candidate: part.candidate_product_score,
    release: part.release_evidence_score,
    release_gap: part.release_gap_to_950,
    floor_proven: `${part.items_floor_proven}/20`,
    stages_complete: `${part.completed_stage_count}/10`,
    current_stage: part.current_stage
  }])),
  parts,
  totals: {
    stages: allStages.length,
    stages_complete: allStages.filter((entry) => entry.complete).length,
    stages_in_progress: allStages.filter((entry) => entry.status === "in_progress").length,
    stages_waiting_external_input: allStages.filter((entry) => entry.status === "waiting_external_input").length,
    stages_waiting_human_evidence: allStages.filter((entry) => entry.status === "waiting_human_evidence").length,
    stages_waiting_prerequisite: allStages.filter((entry) => entry.status === "waiting_prerequisite").length,
    floor_proven_items: scorecard.parts.reduce((sum, part) => sum + part.items_floor_proven, 0),
    total_items: 80
  },
  campaign_gate: {
    automatic_regression_proven: campaign.automatic_campaign_regression_proven === true,
    human_long_session_proven: campaign.human_long_session_proven === true,
    physical_device_proven: campaign.physical_device_proven === true,
    campaign_970_proven: campaign.campaign_970_proven === true
  },
  all_parts_release_ready: releaseReady,
  web_pwa_release_go_allowed: releaseReady && campaign.campaign_970_proven === true && campaign.web_pwa_release_go_allowed === true,
  toss_release_go_allowed: releaseReady && campaign.campaign_970_proven === true && campaign.toss_release_go_allowed === true,
  release_go_allowed: releaseReady && campaign.campaign_970_proven === true && campaign.release_go_allowed === true
};

fs.mkdirSync(ops, { recursive: true });
fs.writeFileSync(outJson, `${JSON.stringify(report, null, 2)}\n`, "utf8");

const md = [
  "# P1-P4 Detailed 40-Step Completion Roadmap",
  "",
  `- integrity: ${report.integrity_pass}`,
  `- status: ${report.status}`,
  `- target: every Part 20/20 at 48+, every Part 950+, campaign 970+`,
  `- current floor proof: ${report.totals.floor_proven_items}/80`,
  `- completed stages: ${report.totals.stages_complete}/40`,
  `- Web/PWA release GO: ${report.web_pwa_release_go_allowed}`,
  `- Toss release GO: ${report.toss_release_go_allowed}`,
  "",
  "## Current Part State",
  "",
  "| Part | Candidate | Release | Floor proof | Stages | Current stage |",
  "| --- | ---: | ---: | ---: | ---: | --- |",
  ...parts.map((part) => `| ${part.part_id} | ${part.candidate_product_score} | ${part.release_evidence_score} | ${part.items_floor_proven}/20 | ${part.completed_stage_count}/10 | ${part.current_stage} |`),
  "",
  "## Asset Decision",
  "",
  `- runtime visual gaps: ${report.asset_decision.missing_runtime_visuals}`,
  `- create new visuals now: ${report.asset_decision.new_visual_generation_now}`,
  `- P2-P4 BGM: ${report.asset_decision.p2_p4_bgm_present}/${report.asset_decision.p2_p4_bgm_required}`,
  `- P2-P4 SFX: ${report.asset_decision.p2_p4_sfx_present}/${report.asset_decision.p2_p4_sfx_required}`,
  `- P2-P4 Voice: ${report.asset_decision.p2_p4_tts_present}/${report.asset_decision.p2_p4_tts_required}`,
  `- human listening: ${report.asset_decision.audio_human_listening_proven}`,
  `- action: ${report.asset_decision.production_action}`,
  ""
];

for (const part of parts) {
  md.push(`## ${part.part_id} Ten Stages`, "", "| Stage | Objective | Status | Dependencies | Exit |", "| --- | --- | --- | --- | --- |", ...part.stages.map((stage) => `| ${stage.stage_id} | ${stage.title} | ${stage.status} | ${stage.dependencies.join(", ") || "none"} | ${stage.exit_condition} |`), "");
  for (const stage of part.stages) {
    const assetCount = stage.asset_plan.visuals.length + stage.asset_plan.bgm.length + stage.asset_plan.sfx.length + stage.asset_plan.tts.length;
    md.push(
      `### ${stage.stage_id} ${stage.title}`,
      "",
      `- player value: ${stage.player_value_hypothesis}`,
      `- status: ${stage.status}; work now: ${stage.work_can_progress}`,
      `- scorecard items: ${stage.scorecard_item_ids.join(", ") || "baseline only"}`,
      `- implementation: ${stage.implementation_actions.join(" / ")}`,
      `- automatic proof: ${stage.verification.automatic.join(" / ")}`,
      `- human or physical proof: ${stage.verification.human_or_physical.join(" / ")}`,
      `- assets: ${assetCount} bound entries; ${stage.asset_plan.generation_decision}`,
      `- next: ${stage.next_action}`,
      ""
    );
  }
}

md.push(
  "## Proof Boundary",
  "",
  "Generated BGM, SFX, TTS, graphics, AGY reviews, browser viewport checks, builds, and automatic reachability are production or technical evidence only. They do not become human listening, visual approval, felt agency, fairness, physical-device, campaign 970, or release GO proof.",
  ""
);
fs.writeFileSync(outMd, `${md.join("\n")}\n`, "utf8");

console.log(`[part1-4-detailed-roadmap] parts=${parts.length} stages=${allStages.length} complete=${report.totals.stages_complete} integrity=${report.integrity_pass} release=NO-GO`);
if (!report.integrity_pass) process.exit(1);
