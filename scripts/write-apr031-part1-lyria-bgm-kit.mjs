import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const outputRoot = path.join(root, "Music Making", "P1");
const manifestPath = path.join(outputRoot, "manifest.json");
const promptsPath = path.join(outputRoot, "PROMPTS.md");
const readmePath = path.join(outputRoot, "README.md");
const p2p4MusicPath = path.join(root, "public", "runtime-content", "music-making.json");

const SOURCE_FINGERPRINT = "13810d39aa5e2a0eff2e99b64d0bd179a69edbbe0eacdb6225458779e72bb5e7";
const RAW_ROOT = "E:\\DonggriPlatform_Asset\\generated-audio\\DonggrolGameBook\\p1-lyria3pro-202608";
const STAGING_ROOT = `F:\\DonggriPlatform_Asset\\staging\\DonggrolGameBook\\${SOURCE_FINGERPRINT}\\p1-audio`;
const SELECTED_REPO_ROOT = "public/generated/audio/bgm/P1/lyria3pro-202608";

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

const slots = [
  {
    runtimeId: "bgm01",
    title: "Beneath The Concrete",
    primaryUse: "CH01 dead broadcast district plus P1-wide low-tension state",
    bpm: "68-76",
    baseline: "public/generated/audio/bgm/P1/system/P1_BGM_01_BENEATH_THE_CONCRETE.mp3",
    stem: "P1_BGM_01_BENEATH_THE_CONCRETE",
    scene: "A dead Seoul broadcast district under ash, scratched antennas, concrete wind tunnels, and a transmission that returns one beat late. The cue must also remain natural as the shared low-tension bed in later P1 exploration scenes.",
    a: "Field-recording-led industrial ambience: concrete resonance, cable scrape, ash wind, distant fire, and a fragile radio carrier.",
    b: "Restrained electronic radio tension: narrow-band carrier pulses, muted sub rhythm, detuned receiver tones, and cold open space.",
  },
  {
    runtimeId: "bgm02",
    title: "Terminal Room",
    primaryUse: "CH05 silent terminal and server lobby",
    bpm: "72-84",
    baseline: "public/generated/audio/bgm/P1/system/P1_BGM_02_TERMINAL_ROOM.mp3",
    stem: "P1_BGM_02_TERMINAL_ROOM",
    scene: "An immaculate but empty Pangyo control lobby where access gates repeat failed authentication and server fans answer instead of people.",
    a: "Diegetic machine room texture: server fans, printer faults, relay clicks, cooling ducts, and sterile fluorescent resonance.",
    b: "Restrained data pulse score: sparse bit patterns, low terminal hum, broken handshake motifs, and controlled digital tension.",
  },
  {
    runtimeId: "bgm03",
    title: "Under Observation",
    primaryUse: "surveillance, deadline, and failure pressure",
    bpm: "88-98",
    baseline: "public/generated/audio/bgm/P1/system/P1_BGM_03_UNDER_OBSERVATION.mp3",
    stem: "P1_BGM_03_UNDER_OBSERVATION",
    scene: "A player realizes the route is monitored while time, noise, injury, and contamination make every delayed choice visible.",
    a: "Close physical pressure: restrained heartbeat, breath-like low pulse, contact microphone knocks, and an approaching surveillance relay.",
    b: "Minimal electronic pressure: short repeating warning cell, narrowing stereo field, clipped telemetry, and no jump-scare impacts.",
  },
  {
    runtimeId: "bgm04",
    title: "Hydraulic Stalking",
    primaryUse: "combat, industrial pursuit, and bosses",
    bpm: "104-116",
    baseline: "public/generated/audio/bgm/P1/system/P1_BGM_04_HYDRAULIC_STALKING.mp3",
    stem: "P1_BGM_04_HYDRAULIC_STALKING",
    scene: "A pursuit through pumps, shutters, chains, and failing warehouse machinery where the threat is heard before it is seen.",
    a: "Physical industrial pursuit: chain percussion, hydraulic pump cycles, metal strain, shutter impacts, and asymmetric footfall gaps.",
    b: "Restrained industrial electronics: dry sequenced pulse, filtered machinery rhythm, controlled sub pressure, and deliberate SFX openings.",
  },
  {
    runtimeId: "bgm05",
    title: "Quiet At Thirty Stories",
    primaryUse: "CH03 glass bridge and high-rise exposure",
    bpm: "64-76",
    baseline: "public/generated/audio/bgm/P1/system/P1_BGM_05_QUIET_AT_THIRTY_STORIES.mp3",
    stem: "P1_BGM_05_QUIET_AT_THIRTY_STORIES",
    scene: "A high glass crossing over the Han River where wind reveals every exposed step and the river returns no sound.",
    a: "Exposed field texture: bridge wind, glass edge resonance, cable vibration, distant chassis strain, and deep vertical emptiness.",
    b: "Thin restrained drone: cold glass harmonics, narrow high tones, slow unstable pulse, and large silent-feeling space without actual silence.",
  },
  {
    runtimeId: "bgm06",
    title: "Beneath The Surface",
    primaryUse: "CH02 flooded market and sluice pressure",
    bpm: "78-90",
    baseline: "public/generated/audio/bgm/P1/system/P1_BGM_06_BENEATH_THE_SURFACE.mp3",
    stem: "P1_BGM_06_BENEATH_THE_SURFACE",
    scene: "A flooded Noryangjin market where black water climbs around shutters, contaminated goods, valves, and trapped survivors.",
    a: "Submerged percussion and rain: water on tarps, drain resonance, pump cavitation, shutter vibration, and an uneven rising pulse.",
    b: "Restrained electronic water pressure: low pump sequence, filtered droplets, corroded sonar fragments, and a tightening midrange rhythm.",
  },
  {
    runtimeId: "bgm07",
    title: "One Quiet Room",
    primaryUse: "safehouse, extraction, and consequence readback",
    bpm: "58-68",
    baseline: "public/generated/audio/bgm/P1/system/P1_BGM_07_ONE_QUIET_ROOM.mp3",
    stem: "P1_BGM_07_ONE_QUIET_ROOM",
    scene: "A temporary safe room after a costly escape, with rescued names, missing supplies, and consequences that cannot be repaired tonight.",
    a: "Fragile physical shelter: room tone, radiator clicks, distant weather, soft bowed metal, and one unresolved acoustic figure.",
    b: "Small radio warmth without comfort: weak carrier, muted tape flutter, sparse soft pulse, and an ending that remains open.",
  },
  {
    runtimeId: "bgm08",
    title: "The Midnight Broadcast",
    primaryUse: "CH01/CH05 bosses and dead-city broadcast climax",
    bpm: "82-94",
    baseline: "public/generated/audio/bgm/P1/system/P1_BGM_08_THE_MIDNIGHT_BROADCAST.mp3",
    stem: "P1_BGM_08_THE_MIDNIGHT_BROADCAST",
    scene: "A remote emergency broadcast binds the first signal mystery to the final terminal confrontation without offering heroic closure.",
    a: "Warning-carrier field score: distant broadcast spill, antenna resonance, emergency relay knocks, city wind, and restrained ceremonial weight.",
    b: "Remote electronic broadcast: coded pulse, detuned alert interval, narrow radio noise, slow pressure build, and unresolved transmission tail.",
  },
];

function promptFor(slot, variantId) {
  const variant = variantId === "A" ? slot.a : slot.b;
  const filename = `${slot.stem}__LYRIA3PRO_${variantId}_V01.mp3`;
  return [
    "Create exactly one instrumental background music track for a grounded Korean apocalypse mobile narrative game.",
    `Scene: ${slot.scene}`,
    `Variant ${variantId}: ${variant}`,
    `Tempo ${slot.bpm} BPM. Target 90-120 seconds; never shorter than 75 or longer than 135 seconds.`,
    "Establish one unmistakable scene motif within the first five seconds. Keep the center and upper-mid speech range sparse for Korean TTS, and keep transient gameplay SFX readable on phone speakers.",
    "The first and last bars must survive three continuous loop plays without a click, hard impact, fade-out, or sudden timbral break. Avoid meaningless silence longer than two seconds.",
    "Instrumental only. No vocals, choir, spoken words, vocal textures, lyrics, title callouts, EDM drop, triumphant resolution, copyrighted character reference, living artist name, or artist imitation.",
    "Deliver stereo MP3 at 44.1 kHz and at least 192 kbps. Aim for integrated loudness between -20 and -16 LUFS and peak no higher than -1 dBFS.",
    `Use this exact output filename: ${filename}`,
  ].join(" ");
}

function emptyTechnical() {
  return {
    status: "pending",
    structural_status: "pending",
    acoustic_status: "pending",
    source_file: null,
    bytes: null,
    sha256: null,
    duration_seconds: null,
    sample_rate_hz: null,
    channels: null,
    average_bitrate_kbps: null,
    integrated_lufs: null,
    peak_dbfs: null,
    maximum_silence_seconds: null,
  };
}

function emptyHumanReview() {
  return {
    full_length_listened: false,
    loop_three_cycle_pass: false,
    scene_fit_pass: false,
    tts_masking_pass: false,
    reviewer_id: null,
    reviewed_at: null,
    decision: "pending",
    notes: null,
    evidence_id: null,
    review_export_sha256: null,
    covered_playback_seconds: null,
    ended_observed: null,
    loop_cycles_observed: null,
    critical_defect_count: null,
  };
}

const manifestSlots = slots.map((slot, index) => {
  const baselinePath = path.join(root, ...slot.baseline.split("/"));
  const baseline = fs.readFileSync(baselinePath);
  const variants = ["A", "B"].map((variantId) => {
    const prompt = promptFor(slot, variantId);
    const exactFilename = `${slot.stem}__LYRIA3PRO_${variantId}_V01.mp3`;
    return {
      variant_id: variantId,
      generation_attempt: 1,
      exact_filename: exactFilename,
      raw_relative_path: `${slot.runtimeId}/${variantId}/${exactFilename}`,
      prompt,
      prompt_sha256: sha256(Buffer.from(prompt, "utf8")),
      generated: false,
      provenance: {
        displayed_model: null,
        generated_at: null,
        operator_session_id: null,
        source_url: null,
        download_receipt_sha256: null,
        screenshot_sha256: null,
        rights_basis_url: null,
        rights_review_status: "pending",
      },
      synthid_expected: true,
      synthid_observed: null,
      synthid_evidence_sha256: null,
      synthid_observation_method: null,
      synthid_observed_at: null,
      technical: emptyTechnical(),
      human_review: emptyHumanReview(),
    };
  });
  return {
    slot: index + 1,
    runtime_id: slot.runtimeId,
    title: slot.title,
    primary_use: slot.primaryUse,
    bpm: slot.bpm,
    baseline: {
      file: slot.baseline,
      bytes: baseline.length,
      sha256: sha256(baseline),
      technical_status: "pending",
      rights_review_status: "pending",
      immutable: true,
    },
    variants,
    regeneration: { maximum_additional_pairs: 1, used_pairs: 0, variants: [] },
    decision: "pending",
    selected_master: null,
  };
});

const p2p4MusicBytes = fs.readFileSync(p2p4MusicPath);
const manifest = {
  schema: "donggrol.part1.lyria_bgm_candidate.v1",
  part_id: "P1",
  generated_at: new Date().toISOString(),
  source_fingerprint_sha256: SOURCE_FINGERPRINT,
  p2_p4_music_contract_sha256: sha256(p2p4MusicBytes),
  provider: {
    supervisor: "Antigravity CLI",
    supervisor_model: "gemini-3.1-pro-high",
    generation_surface: "Gemini app Lyria",
    displayed_model_required: true,
    api_fallback_allowed: false,
    alternate_provider_allowed: false,
  },
  storage: {
    raw_root: RAW_ROOT,
    staging_root: STAGING_ROOT,
    selected_repo_root: SELECTED_REPO_ROOT,
    baseline_overwrite_allowed: false,
  },
  quality_contract: {
    target_seconds: "90-120",
    accepted_seconds: "75-135",
    sample_rate_hz: 44100,
    channels: 2,
    minimum_bitrate_kbps: 192,
    integrated_lufs: "-20..-16",
    peak_dbfs_max: -1,
    maximum_meaningless_silence_seconds: 2,
    distinct_motif_within_seconds: 5,
    loop_cycles: 3,
    instrumental_only: true,
    artist_imitation_allowed: false,
  },
  slots: manifestSlots,
  human_state: {
    full_length_listening_complete: false,
    reviewer_id: null,
    accepted_slot_count: 0,
    review_export_hashes: [],
    evidence_ids: [],
  },
  release_go_allowed: false,
};

const prompts = [
  "# P1 Lyria 3 Pro BGM A/B Prompt Kit",
  "",
  `- schema: \`${manifest.schema}\``,
  `- source fingerprint: \`${manifest.source_fingerprint_sha256}\``,
  "- generation order: bgm01 A -> bgm01 B -> technical check -> real full-track listening -> remaining slots",
  "- a successful generation is not listening, casting, score, seal, or release evidence",
  "",
];
for (const slot of manifest.slots) {
  prompts.push(`## ${slot.runtime_id} · ${slot.title}`);
  prompts.push("");
  prompts.push(`- use: ${slot.primary_use}`);
  prompts.push(`- baseline: \`${slot.baseline.file}\``);
  prompts.push(`- baseline SHA-256: \`${slot.baseline.sha256}\``);
  prompts.push("");
  for (const variant of slot.variants) {
    prompts.push(`### Variant ${variant.variant_id}`);
    prompts.push("");
    prompts.push(`- exact filename: \`${variant.exact_filename}\``);
    prompts.push(`- prompt SHA-256: \`${variant.prompt_sha256}\``);
    prompts.push("");
    prompts.push("```text");
    prompts.push(variant.prompt);
    prompts.push("```");
    prompts.push("");
  }
}

const readme = `# P1 Lyria A/B Workspace

This workspace compares Gemini app Lyria A/B candidates against eight immutable P1 baseline tracks.

1. Generate only \`bgm01\` A and B first.
2. Use the exact filenames and prompts in \`PROMPTS.md\`.
3. Import originals into the versioned, non-overwrite raw root: \`${RAW_ROOT}\`.
4. A technical pass does not grant human listening, scene-fit, loop, TTS-masking, score, seal, or release approval.
5. Do not fall back to Gemini API, Cloud Billing, Flash, or another generation provider.
6. Never overwrite files under \`public/generated/audio/bgm/P1/system\`.
`;

if (fs.existsSync(manifestPath)) {
  throw new Error(`Refusing to overwrite existing live candidate manifest: ${manifestPath}`);
}
fs.mkdirSync(outputRoot, { recursive: true });
fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
fs.writeFileSync(promptsPath, `${prompts.join("\n")}\n`, "utf8");
fs.writeFileSync(readmePath, readme, "utf8");

console.log(JSON.stringify({
  pass: true,
  schema: manifest.schema,
  slots: manifest.slots.length,
  variants: manifest.slots.reduce((sum, slot) => sum + slot.variants.length, 0),
  generated_candidates: 0,
  human_approved: 0,
  manifest: path.relative(root, manifestPath),
  prompts: path.relative(root, promptsPath),
}, null, 2));
