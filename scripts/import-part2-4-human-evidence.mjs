import fs from "node:fs";
import path from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import {
  DEVICE_CHECK_IDS,
  HUMAN_EVIDENCE_SCHEMA,
  OPERATOR_DECLARATION,
  PART_CONTRACTS,
  buildHumanEvidenceTemplate,
  buildSourcePacket,
  loadHumanEvidenceSources,
  sha256Buffer,
  validateHumanEvidence
} from "./part2-4-human-evidence.mjs";

const root = process.cwd();
const opsDir = path.join(root, "docs", "ops");
const kitPath = path.join(opsDir, "PART2_4_HUMAN_EVIDENCE_KIT.json");
const schemaPath = path.join(root, "schemas", "part2-4-human-evidence.schema.json");

function parseArgs(argv) {
  const args = {
    input: null,
    confirmRealEvidence: false,
    dryRun: false,
    replaceExisting: false,
    contract: false,
    selfTest: null
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--input") {
      if (!argv[index + 1]) throw new Error("--input requires a path");
      args.input = path.resolve(root, argv[index + 1]);
      index += 1;
    } else if (token === "--confirm-real-evidence") args.confirmRealEvidence = true;
    else if (token === "--dry-run") args.dryRun = true;
    else if (token === "--replace-existing") args.replaceExisting = true;
    else if (token === "--contract" || token === "--help") args.contract = true;
    else if (token.startsWith("--self-test-")) args.selfTest = token;
    else throw new Error(`Unknown argument: ${token}`);
  }
  return args;
}

function importerContract() {
  return {
    schema: "donggrol.part2_4.human_evidence_importer_contract.v1",
    command: "npm run ops:part2-4:import-human-evidence -- --input docs/ops/PARTx_HUMAN_EVIDENCE_FILLED.json --confirm-real-evidence",
    input_schema: HUMAN_EVIDENCE_SCHEMA,
    required_lanes: ["audio_listening", "blind_playtest", "visual_review", "physical_device"],
    hard_guards: [
      "current source packet fingerprint and all six source hashes",
      "explicit real-person operator declaration and CLI confirmation",
      "every current Part audio and visual row with exact file hashes",
      "full-duration listening and all human scores at least 48/50",
      "three independent no-coaching blind sessions",
      "physical Web/PWA and Toss WebView sessions at 360-430px",
      "hashed evidence files under the approved E evidence or grouped G reports roots",
      "no input or importer output can set public, app, or release GO"
    ],
    accepted_write: "docs/ops/PARTx_HUMAN_EVIDENCE_IMPORT_AUDIT.{json,md}",
    failed_attempt_write: "docs/ops/PART2_4_HUMAN_EVIDENCE_LAST_IMPORT_ATTEMPT.{json,md}",
    safety: "The importer validates operator-authored evidence. It does not create observations, change scorecards, or grant release GO."
  };
}

function schemaValidator() {
  const schema = JSON.parse(fs.readFileSync(schemaPath, "utf8"));
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  return { ajv, validate: ajv.compile(schema) };
}

function isoAt(offsetSeconds) {
  return new Date(Date.now() + offsetSeconds * 1000).toISOString();
}

function buildSelfTestFixture() {
  const current = loadHumanEvidenceSources(root);
  const bgm = current.audio_manifest.bgm.find((item) => item.part_id === "P2");
  const [firstSfx, secondSfx] = current.audio_manifest.sfx.filter((item) => item.part_id === "P2");
  const voice = current.audio_manifest.voice.find((item) => item.part_id === "P2");
  const p2Visual = current.visual_workbench.items.find((item) => item.parts?.includes("P2"));
  const syntheticSources = {
    ...current,
    audio_manifest: {
      ...current.audio_manifest,
      bgm: [{ ...bgm, asset_id: "selftest_bgm", cue_id: "selftest_bgm", runtime_path: firstSfx.runtime_path }],
      sfx: [{ ...firstSfx }],
      voice: [{ ...voice, asset_id: "selftest_voice", anchor_id: "selftest_voice", runtime_path: secondSfx.runtime_path }],
      scene_voice: []
    },
    visual_workbench: {
      ...current.visual_workbench,
      items: [p2Visual]
    }
  };
  const packet = buildSourcePacket(root, isoAt(-10800), syntheticSources);
  const expectedPacket = structuredClone(packet);
  const fixture = buildHumanEvidenceTemplate("P2", root, packet, syntheticSources);
  fixture.template_only = false;
  fixture.use_as_proof = true;
  fixture.operator = {
    operator_id: "qa-human-alpha",
    role: "qa",
    real_person_confirmation: true,
    declaration: OPERATOR_DECLARATION
  };
  fixture.exported_at = isoAt(-60);
  fixture.evidence_assets = [
    { asset_id: "audio-capture", absolute_path: "X:\\selftest\\audio.png", sha256: "1".repeat(64), bytes: 101, media_type: "image/png", captured_at: isoAt(-7200), lane_ids: ["audio_listening"] },
    { asset_id: "blind-capture", absolute_path: "X:\\selftest\\blind.mp4", sha256: "2".repeat(64), bytes: 202, media_type: "video/mp4", captured_at: isoAt(-5400), lane_ids: ["blind_playtest"] },
    { asset_id: "visual-capture", absolute_path: "X:\\selftest\\visual.png", sha256: "3".repeat(64), bytes: 303, media_type: "image/png", captured_at: isoAt(-4200), lane_ids: ["visual_review"] },
    { asset_id: "device-capture", absolute_path: "X:\\selftest\\device.mp4", sha256: "4".repeat(64), bytes: 404, media_type: "video/mp4", captured_at: isoAt(-3000), lane_ids: ["physical_device"] }
  ];

  const audio = fixture.lanes.audio_listening;
  const audioDuration = audio.rows.reduce((sum, row) => sum + row.duration_seconds, 0);
  audio.completed = true;
  audio.session_started_at = isoAt(-9000);
  audio.session_ended_at = new Date(Date.parse(audio.session_started_at) + (audioDuration + 90) * 1000).toISOString();
  audio.playback_device = "Wired reference headphones and a physical phone speaker";
  audio.evidence_asset_ids = ["audio-capture"];
  audio.rows.forEach((row, index) => {
    row.listened_seconds = row.duration_seconds;
    row.scores = { scene_fit: 49, clarity: 49, distinctiveness: 48, fatigue_control: 49, mobile_speaker_translation: 48 };
    row.decision = "accept";
    row.casting_decision = row.channel === "voice" ? "accept" : "not_applicable";
    row.notes = `Asset ${index + 1} kept the checkpoint consequence audible while preserving a distinct ${row.channel} role on the phone speaker.`;
  });
  audio.part_summary = {
    bgm_variety: 48,
    mix_readability: 49,
    voice_casting_consistency: 48,
    notes: "The three channel roles stayed separable during the checkpoint scene, and the cue transition left enough room for choice feedback on a phone speaker."
  };

  const routes = ["official-route", "broker-route", "official-recovery-route"];
  fixture.lanes.blind_playtest.completed = true;
  fixture.lanes.blind_playtest.sessions.forEach((session, sessionIndex) => {
    const start = Date.now() - (7000 - sessionIndex * 900) * 1000;
    session.participant_id = `participant-${["alpha", "bravo", "charlie"][sessionIndex]}`;
    session.facilitator_id = "facilitator-delta";
    session.no_coaching = true;
    session.facilitator_interventions = 0;
    session.started_at = new Date(start).toISOString();
    session.ended_at = new Date(start + 600 * 1000).toISOString();
    session.duration_seconds = 600;
    session.route_id = routes[sessionIndex];
    session.reached_ending_id = "not-reached-during-first-ten-minute-window";
    session.metrics.forEach((metric, metricIndex) => {
      metric.score = 48 + ((sessionIndex + metricIndex) % 3 > 0 ? 1 : 0);
      metric.note = `Participant ${sessionIndex + 1} linked ${metric.scorecard_id} to checkpoint state ${metricIndex + 1}, naming the visible route cost before choosing.`;
    });
    session.part_questions.forEach((question, questionIndex) => {
      question.score = 48 + ((sessionIndex + questionIndex) % 2);
      question.note = `Participant ${sessionIndex + 1} answered ${question.question_id} using a specific flood, queue, or route consequence seen in this run.`;
    });
    session.critical_blockers = [];
    session.session_observation = `Participant ${sessionIndex + 1} completed the opening without coaching, compared at least two checkpoint intentions, and explained why the selected route cost changed the next tactical expectation.`;
    session.evidence_asset_ids = ["blind-capture"];
  });

  fixture.lanes.visual_review.completed = true;
  fixture.lanes.visual_review.review_display = "Calibrated desktop display plus a 390px physical phone";
  fixture.lanes.visual_review.rows.forEach((row, index) => {
    row.scores = { composition: 49, readability: 49, originality: 48, mobile_legibility: 48 };
    row.decision = "approve";
    row.notes = `Visual ${index + 1} kept the checkpoint focal path legible at 390px and separated the route state from the surrounding flood texture.`;
    row.evidence_asset_ids = ["visual-capture"];
  });

  fixture.lanes.physical_device.completed = true;
  fixture.lanes.physical_device.sessions.forEach((session, sessionIndex) => {
    const start = Date.now() - (3600 - sessionIndex * 700) * 1000;
    session.is_physical_device = true;
    session.is_emulator = false;
    session.device_model = "Samsung Galaxy physical QA handset";
    session.os_version = "Android current stable build";
    session.browser_or_container = session.platform_mode === "web_pwa" ? "Chrome installed PWA" : "Toss test WebView container";
    session.viewport_width = 390;
    session.viewport_height = 844;
    session.started_at = new Date(start).toISOString();
    session.ended_at = new Date(start + 300 * 1000).toISOString();
    session.duration_seconds = 300;
    session.checks.forEach((check, checkIndex) => {
      check.pass = true;
      check.observed_at = new Date(start + (20 + checkIndex * 25) * 1000).toISOString();
      check.note = `${check.check_id} was exercised on the physical ${session.platform_mode} session and produced the expected visible state transition.`;
      check.evidence_asset_ids = ["device-capture"];
    });
    session.evidence_asset_ids = ["device-capture"];
  });

  const assetMap = new Map(fixture.evidence_assets.map((asset) => [asset.absolute_path, {
    bytes: asset.bytes,
    sha256: asset.sha256
  }]));
  const assetResolver = (_root, absolutePath) => {
    const asset = assetMap.get(absolutePath);
    return asset
      ? { allowed: true, exists: true, bytes: asset.bytes, sha256: asset.sha256 }
      : { allowed: false, exists: false, bytes: 0, sha256: "" };
  };
  return { fixture, packet: expectedPacket, sources: syntheticSources, assetResolver };
}

function runSelfTest(name) {
  const { fixture, packet, sources, assetResolver } = buildSelfTestFixture();
  let confirmRealEvidence = true;
  let resolver = assetResolver;
  if (name === "--self-test-template") fixture.template_only = true;
  else if (name === "--self-test-false-go") fixture.release_go_allowed = true;
  else if (name === "--self-test-missing-confirm") confirmRealEvidence = false;
  else if (name === "--self-test-stale-packet") fixture.source_packet.content_pack_sha256 = "f".repeat(64);
  else if (name === "--self-test-missing-hash") fixture.evidence_assets[0].sha256 = "0".repeat(64);
  else if (name === "--self-test-asset-outside") resolver = () => ({ allowed: false, exists: true, bytes: 101, sha256: "1".repeat(64) });
  else if (name === "--self-test-short-listening") fixture.lanes.audio_listening.rows[0].listened_seconds = 0;
  else if (name === "--self-test-low-score") fixture.lanes.blind_playtest.sessions[0].metrics[0].score = 47;
  else if (name === "--self-test-duplicate-notes") fixture.lanes.audio_listening.rows.forEach((row) => { row.notes = "Every row repeats this same generic observation without an asset-specific difference."; });
  else if (name === "--self-test-coached") fixture.lanes.blind_playtest.sessions[0].no_coaching = false;
  else if (name === "--self-test-short-session") fixture.lanes.blind_playtest.sessions[0].duration_seconds = 120;
  else if (name === "--self-test-emulator") fixture.lanes.physical_device.sessions[0].is_emulator = true;
  else if (name === "--self-test-missing-device-mode") fixture.lanes.physical_device.sessions = fixture.lanes.physical_device.sessions.filter((session) => session.platform_mode !== "toss_webview");
  else if (name === "--self-test-placeholder-operator") fixture.operator.operator_id = "tester";
  else if (name !== "--self-test-valid") throw new Error(`Unknown self-test: ${name}`);

  const { ajv, validate } = schemaValidator();
  const schemaPass = validate(fixture);
  const semantic = schemaPass
    ? validateHumanEvidence(fixture, { root, sources, packet, confirmRealEvidence, assetResolver: resolver })
    : { pass: false, errors: [{ lane: "schema", code: "schema_failure", detail: ajv.errorsText(validate.errors) }] };
  const shouldPass = name === "--self-test-valid";
  if (semantic.pass !== shouldPass) {
    console.error(`[part2-4-human-evidence-importer] self-test failed: ${name}`);
    console.error(JSON.stringify(semantic.errors, null, 2));
    process.exit(1);
  }
  console.log(`[part2-4-human-evidence-importer] ${shouldPass ? "valid fixture accepted" : `negative mutation detected: ${name}`}`);
}

function markdownFor(report) {
  return [
    `# ${report.part_id ?? "P2-P4"} Human Evidence Import Audit`,
    "",
    `- pass: ${report.pass}`,
    `- status: \`${report.status}\``,
    `- input SHA-256: \`${report.input_sha256 ?? "n/a"}\``,
    `- evidence assets: ${report.evidence_asset_count ?? 0}`,
    `- scorecard recompute allowed: ${report.scorecard_recompute_allowed}`,
    "- public/app/release GO: `false/false/false`",
    "",
    "| Lane | Pass | Errors |",
    "| --- | --- | ---: |",
    ...Object.entries(report.lanes ?? {}).map(([laneId, lane]) => `| ${laneId} | ${lane.pass} | ${lane.error_count} |`),
    "",
    ...(report.errors?.length
      ? ["## Rejection Reasons", "", ...report.errors.map((error) => `- \`${error.lane}/${error.code}\`: ${error.detail}`), ""]
      : ["All four human-evidence lanes passed guarded import. This is downstream scorecard input, not release approval.", ""])
  ].join("\n");
}

function writeAttempt(report) {
  const jsonPath = path.join(opsDir, "PART2_4_HUMAN_EVIDENCE_LAST_IMPORT_ATTEMPT.json");
  const mdPath = path.join(opsDir, "PART2_4_HUMAN_EVIDENCE_LAST_IMPORT_ATTEMPT.md");
  fs.writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  fs.writeFileSync(mdPath, `${markdownFor(report)}\n`, "utf8");
}

const args = parseArgs(process.argv.slice(2));
if (args.contract) {
  console.log(JSON.stringify(importerContract(), null, 2));
  process.exit(0);
}
if (args.selfTest) {
  runSelfTest(args.selfTest);
  process.exit(0);
}
if (!args.input) throw new Error("--input is required. Use --contract for the guarded importer contract.");
if (!fs.existsSync(args.input)) throw new Error(`Evidence input not found: ${args.input}`);
if (!fs.existsSync(kitPath)) throw new Error("Human evidence kit is missing. Run npm run ops:part2-4:human-evidence-kit first.");

const inputBytes = fs.readFileSync(args.input);
const data = JSON.parse(inputBytes.toString("utf8"));
const kit = JSON.parse(fs.readFileSync(kitPath, "utf8"));
const { ajv, validate } = schemaValidator();
const schemaPass = validate(data);
let semantic;
if (schemaPass) {
  semantic = validateHumanEvidence(data, {
    root,
    packet: kit.source_packet,
    confirmRealEvidence: args.confirmRealEvidence
  });
} else {
  semantic = {
    pass: false,
    status: "human_evidence_rejected",
    part_id: data?.part_id ?? null,
    lanes: {},
    evidence_asset_count: Array.isArray(data?.evidence_assets) ? data.evidence_assets.length : 0,
    errors: (validate.errors ?? []).map((error) => ({ lane: "schema", code: error.keyword, detail: `${error.instancePath || "/"} ${error.message}` })),
    accepted_for_downstream_review: false,
    scorecard_recompute_allowed: false,
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false
  };
}

const report = {
  schema: "donggrol.part2_4.human_evidence_import_audit.v1",
  generated_at: new Date().toISOString(),
  input_file: path.basename(args.input),
  input_sha256: sha256Buffer(inputBytes),
  operator_id: data?.operator?.operator_id ?? null,
  exported_at: data?.exported_at ?? null,
  ...semantic
};

if (!args.dryRun) {
  writeAttempt(report);
  if (report.pass) {
    const partLabel = report.part_id.replace("P", "PART");
    const acceptedJsonPath = path.join(opsDir, `${partLabel}_HUMAN_EVIDENCE_IMPORT_AUDIT.json`);
    const acceptedMdPath = path.join(opsDir, `${partLabel}_HUMAN_EVIDENCE_IMPORT_AUDIT.md`);
    if (fs.existsSync(acceptedJsonPath) && !args.replaceExisting) {
      const previous = JSON.parse(fs.readFileSync(acceptedJsonPath, "utf8"));
      if (previous.input_sha256 !== report.input_sha256) {
        throw new Error(`Accepted ${report.part_id} evidence already exists. Use --replace-existing only after reviewing the new real export.`);
      }
    }
    fs.writeFileSync(acceptedJsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    fs.writeFileSync(acceptedMdPath, `${markdownFor(report)}\n`, "utf8");
  }
}

console.log(`[part2-4-human-evidence-importer] part=${report.part_id ?? "unknown"} pass=${report.pass} errors=${report.errors.length} releaseGo=false`);
if (!report.pass) process.exit(1);
