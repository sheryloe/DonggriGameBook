import fs from "node:fs";
import path from "node:path";
import {
  P1_CANARY_ACCEPTANCE_SCHEMA,
  P1_CANARY_REVIEW_SCHEMA,
  assertP1Canary,
  isInside,
  loadP1CanaryAuthority,
  loadP1CanarySession,
  p1CanaryPaths,
  sha256Bytes,
  validateP1CanaryReview,
} from "./lib/apr031-p1-voicebox-canary-authority.mjs";

const root = process.cwd();
const paths = p1CanaryPaths(root);
const templatePath = path.join(root, "docs", "ops", "APR031_P1_VOICEBOX_CANARY_LISTENING_EXPORT.template.json");
const statusJsonPath = path.join(root, "docs", "ops", "APR031_P1_VOICEBOX_CANARY_LISTENING_STATUS.json");
const statusMdPath = path.join(root, "docs", "ops", "APR031_P1_VOICEBOX_CANARY_LISTENING_STATUS.md");

function parseArgs(argv) {
  const args = { apply: false, confirm: false, selfTest: null };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--input") args.input = argv[++index];
    else if (token === "--apply") args.apply = true;
    else if (token === "--confirm-real-listening") args.confirm = true;
    else if (token === "--self-test") args.selfTest = argv[++index] ?? null;
    else throw new Error(`unknown_argument:${token}`);
  }
  return args;
}

function syntheticSession(authority) {
  const now = Date.now();
  const session = {
    schema: "donggrol.apr031.p1_voicebox_canary_review_session.v1",
    capture_session_id: "SELFTEST-VB-SESSION-8F31A2C4",
    challenge_nonce: "0123456789abcdef0123456789abcdef",
    issued_at: new Date(now - 60_000).toISOString(),
    expires_at: new Date(now + 60 * 60 * 1000).toISOString(),
    source_report_sha256: authority.report_sha256,
    source_manifest_sha256: authority.source_manifest_sha256,
    casting_manifest_sha256: authority.casting_manifest_sha256,
    human_listening_approved: false,
    release_go_allowed: false,
  };
  const bytes = Buffer.from(`${JSON.stringify(session, null, 2)}\n`, "utf8");
  return { session, bytes, sha256: sha256Bytes(bytes), file: "self-test" };
}

function playbackEvents(row, startMs) {
  const events = [{ sequence: 1, anchor_id: row.anchor_id, type: "play", wall_time_ms: startMs, media_time_seconds: 0, playback_rate: 1 }];
  let sequence = 2;
  let media = 0;
  while (media + 1 < row.expected_duration_seconds) {
    media += 1;
    events.push({ sequence, anchor_id: row.anchor_id, type: "timeupdate", wall_time_ms: startMs + media * 1000, media_time_seconds: media, playback_rate: 1 });
    sequence += 1;
  }
  events.push({ sequence, anchor_id: row.anchor_id, type: "ended", wall_time_ms: startMs + Math.ceil(row.expected_duration_seconds * 1000), media_time_seconds: row.expected_duration_seconds, playback_rate: 1 });
  return events;
}

function validSelfTestReview(authority, sessionAuthority) {
  const start = Date.parse(sessionAuthority.session.issued_at) + 2_000;
  let cursor = start;
  const rows = authority.rows.map((row, index) => {
    const events = playbackEvents(row, cursor);
    cursor = events.at(-1).wall_time_ms + 1_000;
    return {
      ...row,
      covered_playback_seconds: row.expected_duration_seconds,
      ended_observed: true,
      full_playback_completed: true,
      playback_events: events,
      korean_pronunciation: "pass",
      emotion_fit: "pass",
      role_conflict: "none",
      critical_defect_count: 0,
      critical_defect_notes: `${index + 1}번 파일은 클릭, 찢김, 과도한 무음 없이 끝까지 정상 재생되었습니다.`,
      scene_fit_notes: index === 0
        ? "첫 구조 방송의 책임감과 경계심이 낮은 톤에서 분명히 들렸습니다."
        : "전력 선택의 즉각적인 손실과 압박이 거친 호흡으로 분명히 구분되었습니다.",
      casting_notes: index === 0
        ? "윤해인의 침착한 기록관 역할과 Sohee 음색이 다른 인물과 충돌하지 않습니다."
        : "한소명의 현장 감독 역할과 Eric 음색이 윤해인과 확실히 구분됩니다.",
      decision: "keep",
    };
  });
  const flattened = rows.flatMap((row) => row.playback_events);
  return {
    schema: P1_CANARY_REVIEW_SCHEMA,
    template_only: false,
    self_test_fixture: true,
    evidence_id: "SELFTEST-VB-EVIDENCE-8F31A2C4",
    reviewer_id: "RVW-8F31A2C4D5E6",
    listening_device: "Self-test reference speaker",
    session_started_at: new Date(start).toISOString(),
    session_completed_at: new Date(cursor).toISOString(),
    actual_human_session_attested: true,
    capture_session_id: sessionAuthority.session.capture_session_id,
    challenge_nonce: sessionAuthority.session.challenge_nonce,
    playback_session_authority_sha256: sessionAuthority.sha256,
    source_report_sha256: authority.report_sha256,
    source_manifest_sha256: authority.source_manifest_sha256,
    casting_manifest_sha256: authority.casting_manifest_sha256,
    rows,
    playback_event_log_sha256: sha256Bytes(Buffer.from(JSON.stringify(flattened), "utf8")),
    human_listening_approved: false,
    casting_approved: false,
    p1_batch_14_allowed: false,
    release_approved: false,
    release_go_allowed: false,
  };
}

function runSelfTest(name, authority) {
  const allowed = new Set([
    "placeholder-reviewer", "prefixed-placeholder-reviewer", "synthetic-base-filled-review", "backdated-session",
    "short-playback", "coverage-without-events", "seek-to-end-coverage", "missing-ended", "pronunciation-fail",
    "emotion-fail", "role-conflict", "critical-defect", "duplicate-notes", "near-duplicate-notes",
    "stale-report", "source-manifest-drift", "casting-manifest-drift", "preset-drift", "self-promotion",
    "playback-log-hash", "session-challenge-drift", "technical-report-path-escape", "wrong-model-revision",
  ]);
  if (!allowed.has(name)) throw new Error(`unknown_self_test:${name}`);
  let rejected = false;
  let reason = null;
  try {
    if (["technical-report-path-escape", "wrong-model-revision"].includes(name)) {
      const report = structuredClone(authority.report);
      if (name === "technical-report-path-escape") report.rows[0].repo_file.path = "../../package.json";
      else report.model_revision = "forged-revision";
      const reportBytes = Buffer.from(`${JSON.stringify(report, null, 2)}\n`, "utf8");
      loadP1CanaryAuthority(root, { report, reportBytes });
    } else {
      const session = syntheticSession(authority);
      const review = validSelfTestReview(authority, session);
      if (name === "placeholder-reviewer") review.reviewer_id = "tester";
      else if (name === "prefixed-placeholder-reviewer") review.reviewer_id = "P1-LISTENER-001";
      else if (name === "synthetic-base-filled-review" || name === "coverage-without-events") review.rows[0].playback_events = [];
      else if (name === "backdated-session") review.session_started_at = new Date(Date.parse(session.session.issued_at) - 60_000).toISOString();
      else if (name === "short-playback") review.rows[0].playback_events.at(-1).media_time_seconds = 1;
      else if (name === "seek-to-end-coverage") review.rows[0].playback_events = [
        { sequence: 1, anchor_id: review.rows[0].anchor_id, type: "play", wall_time_ms: Date.parse(review.session_started_at), media_time_seconds: 0, playback_rate: 1 },
        { sequence: 2, anchor_id: review.rows[0].anchor_id, type: "ended", wall_time_ms: Date.parse(review.session_started_at) + 500, media_time_seconds: review.rows[0].expected_duration_seconds, playback_rate: 1 },
      ];
      else if (name === "missing-ended") review.rows[0].ended_observed = false;
      else if (name === "pronunciation-fail") review.rows[0].korean_pronunciation = "fail";
      else if (name === "emotion-fail") review.rows[0].emotion_fit = "fail";
      else if (name === "role-conflict") review.rows[0].role_conflict = "present";
      else if (name === "critical-defect") review.rows[0].critical_defect_count = 1;
      else if (name === "duplicate-notes") {
        review.rows[1].scene_fit_notes = review.rows[0].scene_fit_notes;
        review.rows[1].casting_notes = review.rows[0].casting_notes;
      } else if (name === "near-duplicate-notes") {
        review.rows[1].scene_fit_notes = `${review.rows[0].scene_fit_notes} 정말`;
        review.rows[1].casting_notes = `${review.rows[0].casting_notes} 확인`;
      } else if (name === "stale-report") review.source_report_sha256 = "0".repeat(64);
      else if (name === "source-manifest-drift") review.source_manifest_sha256 = "0".repeat(64);
      else if (name === "casting-manifest-drift") review.casting_manifest_sha256 = "0".repeat(64);
      else if (name === "preset-drift") review.rows[0].preset_voice_id = "Serena";
      else if (name === "self-promotion") review.p1_batch_14_allowed = true;
      else if (name === "playback-log-hash") review.playback_event_log_sha256 = "0".repeat(64);
      else if (name === "session-challenge-drift") review.challenge_nonce = "f".repeat(32);
      if (["synthetic-base-filled-review", "coverage-without-events", "seek-to-end-coverage", "short-playback"].includes(name)) {
        review.playback_event_log_sha256 = sha256Bytes(Buffer.from(JSON.stringify(review.rows.flatMap((row) => row.playback_events)), "utf8"));
      }
      validateP1CanaryReview(review, authority, session, { allowSelfTestFixture: true });
    }
  } catch (error) {
    rejected = true;
    reason = error.message;
  }
  console.log(JSON.stringify({ schema: "donggrol.apr031.p1_voicebox_canary_review_negative.v2", pass: rejected, case: name, mutation_rejected: rejected, reason, release_go_allowed: false }, null, 2));
  process.exit(rejected ? 0 : 1);
}

const args = parseArgs(process.argv.slice(2));
const authority = loadP1CanaryAuthority(root);
if (args.selfTest) runSelfTest(args.selfTest, authority);
assertP1Canary(typeof args.input === "string" && fs.existsSync(path.resolve(args.input)), "--input_must_reference_filled_review_json");
assertP1Canary(args.confirm === true, "--confirm-real-listening_is_required");
const inputPath = path.resolve(args.input);
assertP1Canary(inputPath !== path.resolve(templatePath), "blank_template_cannot_be_imported");
const inputBytes = fs.readFileSync(inputPath);
const review = JSON.parse(inputBytes.toString("utf8").replace(/^\uFEFF/u, ""));
const sessionAuthority = loadP1CanarySession(root, paths.session, { enforceExpiry: true });
validateP1CanaryReview(review, authority, sessionAuthority);
const attemptRoot = path.resolve(paths.attemptsRoot, review.evidence_id);
assertP1Canary(isInside(paths.attemptsRoot, attemptRoot), "evidence_attempt_path_escape");

const audit = {
  schema: P1_CANARY_ACCEPTANCE_SCHEMA,
  imported_at: new Date().toISOString(),
  pass: true,
  evidence_id: review.evidence_id,
  reviewer_id: review.reviewer_id,
  listening_device: review.listening_device,
  actual_human_session_attested: true,
  capture_session_id: review.capture_session_id,
  playback_session_authority_sha256: sessionAuthority.sha256,
  playback_event_log_sha256: review.playback_event_log_sha256,
  source_report_sha256: authority.report_sha256,
  source_manifest_sha256: authority.source_manifest_sha256,
  casting_manifest_sha256: authority.casting_manifest_sha256,
  review_export_sha256: sha256Bytes(inputBytes),
  row_count: authority.rows.length,
  accepted_anchor_ids: authority.rows.map((row) => row.anchor_id),
  accepted_wav_sha256: authority.rows.map((row) => row.expected_sha256),
  accepted_rows: authority.rows.map((row) => ({ anchor_id: row.anchor_id, speaker_id: row.speaker_id, preset_voice_id: row.preset_voice_id, text_sha256: row.text_sha256, wav_sha256: row.expected_sha256 })),
  human_listening_approved: true,
  casting_approved: true,
  p1_batch_14_allowed: true,
  release_approved: false,
  release_go_allowed: false,
};

if (args.apply) {
  assertP1Canary(!fs.existsSync(attemptRoot), `evidence_attempt_already_exists:${attemptRoot}`);
  assertP1Canary(!fs.existsSync(statusJsonPath) && !fs.existsSync(statusMdPath), "accepted_canary_status_must_be_fresh");
  fs.mkdirSync(attemptRoot, { recursive: true });
  fs.writeFileSync(path.join(attemptRoot, "operator-export.json"), inputBytes, { flag: "wx" });
  fs.writeFileSync(path.join(attemptRoot, "playback-session-authority.json"), sessionAuthority.bytes, { flag: "wx" });
  const auditBytes = Buffer.from(`${JSON.stringify(audit, null, 2)}\n`, "utf8");
  fs.writeFileSync(path.join(attemptRoot, "acceptance-audit.json"), auditBytes, { flag: "wx" });
  fs.writeFileSync(statusJsonPath, auditBytes, { flag: "wx" });
  fs.writeFileSync(statusMdPath, `${[
    "# APR-031 P1 Voicebox Canary Listening Status", "", `- evidence: \`${audit.evidence_id}\``,
    `- reviewer: \`${audit.reviewer_id}\``, `- playback event log: \`${audit.playback_event_log_sha256}\``,
    "- full listening: **approved by human attestation**", "- casting: **approved**", "- P1 14-line batch: **allowed**",
    "- release approval: false", "",
  ].join("\n")}\n`, { flag: "wx" });
}

console.log(JSON.stringify({ ...audit, mode: args.apply ? "apply" : "dry-run", state_changed: args.apply }, null, 2));
