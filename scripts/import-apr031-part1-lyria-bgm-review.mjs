import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import Ajv2020 from "ajv/dist/2020.js";

const root = process.cwd();
const manifestPath = path.join(root, "Music Making", "P1", "manifest.json");
const schemaPath = path.join(root, "schemas", "part1-lyria-bgm-human-review.schema.json");
const helperPath = path.join(root, "scripts", "lib", "apr031_bgm_acoustic_audit.py");
const pythonPath = "F:\\DonggriPlatform_Asset\\tools\\voice\\Voicebox\\backend\\venv\\Scripts\\python.exe";
const statusJsonPath = path.join(root, "docs", "ops", "APR031_PART1_LYRIA_BGM_REVIEW_IMPORT_STATUS.json");
const statusMdPath = path.join(root, "docs", "ops", "APR031_PART1_LYRIA_BGM_REVIEW_IMPORT_STATUS.md");
const sessionPath = path.join(root, "docs", "ops", "APR031_PART1_LYRIA_BGM_REVIEW_SESSION.json");
const ttsAuthorityPath = path.join(root, "docs", "ops", "PART1_TTS_20LINE_AUDIO_READINESS.json");
const EXPECTED_ROLES = ["baseline", "A", "B"];
const PLACEHOLDER_REVIEWER = /^(test|tester|reviewer|operator|pending|unknown|anonymous|human)([-_. ]?\d+)?$/iu;
const RIGHTS_URLS = new Set([
  "https://support.google.com/gemini/answer/16901237",
  "https://ai.google.dev/gemini-api/docs/music-generation",
]);
const SESSION_SCHEMA = "donggrol.apr031.part1_lyria_bgm_review_session.v1";

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function parseArgs(argv) {
  const args = { apply: false, confirmRealListening: false, selfTest: null };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--apply") args.apply = true;
    else if (token === "--confirm-real-listening") args.confirmRealListening = true;
    else if (token === "--input") args.input = argv[++index];
    else if (token === "--rights-snapshot") args.rightsSnapshot = argv[++index];
    else if (token === "--self-test") args.selfTest = argv[++index];
    else throw new Error(`Unknown argument: ${token}`);
  }
  return args;
}

function within(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return relative !== "" && relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function isoValid(value) {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function compileSchema() {
  const schema = JSON.parse(fs.readFileSync(schemaPath, "utf8"));
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  ajv.addFormat("date-time", { type: "string", validate: isoValid });
  return ajv.compile(schema);
}

function analyze(file) {
  return JSON.parse(execFileSync(pythonPath, [helperPath, "--file", file], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 4 * 1024 * 1024,
  }));
}

function evidenceKind(bytes) {
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (bytes.length >= 12 && bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP") return "webp";
  if (bytes.length >= 5 && bytes.subarray(0, 5).toString("ascii") === "%PDF-") return "pdf";
  return null;
}

function loadTtsAuthority() {
  const bytes = fs.readFileSync(ttsAuthorityPath);
  const value = JSON.parse(bytes.toString("utf8").replace(/^\uFEFF/u, ""));
  assert(value.schema === "donggrol.part1.tts_20line_audio_readiness.v1" && value.pass === true && value.items?.length === 20, "P1 TTS masking authority is not current/complete");
  const rows = new Map();
  for (const item of value.items) {
    const file = path.resolve(root, ...String(item.relative_path ?? "").split("/"));
    assert(within(path.join(root, "public"), file) && fs.existsSync(file) && fs.statSync(file).isFile(), `TTS masking file missing:${item.runtime_event_id}`);
    const fileBytes = fs.readFileSync(file);
    assert(fileBytes.length === item.size_bytes && sha256(fileBytes) === item.sha256, `TTS masking file drift:${item.runtime_event_id}`);
    assert(!rows.has(item.runtime_event_id), `duplicate TTS masking anchor:${item.runtime_event_id}`);
    rows.set(item.runtime_event_id, { ...item, file });
  }
  return { bytes, sha256: sha256(bytes), rows };
}

function loadSession(expectedManifestHash, ttsAuthority, file = sessionPath, enforceExpiry = true) {
  assert(fs.existsSync(file) && fs.statSync(file).isFile(), "issued playback session authority is missing");
  const bytes = fs.readFileSync(file);
  const session = JSON.parse(bytes.toString("utf8").replace(/^\uFEFF/u, ""));
  assert(session.schema === SESSION_SCHEMA, "playback session schema drift");
  assert(/^[A-Za-z0-9][A-Za-z0-9._-]{5,95}$/u.test(String(session.capture_session_id ?? "")), "capture session ID invalid");
  assert(/^[a-f0-9]{32}$/u.test(String(session.challenge_nonce ?? "")), "playback challenge invalid");
  assert(isoValid(session.issued_at) && isoValid(session.expires_at) && Date.parse(session.issued_at) < Date.parse(session.expires_at), "playback session timestamps invalid");
  if (enforceExpiry) assert(Date.now() <= Date.parse(session.expires_at), "playback session expired");
  assert(session.source_manifest_sha256 === expectedManifestHash && session.tts_authority_sha256 === ttsAuthority.sha256, "playback session source authority drift");
  assert(session.human_listening_approved === false && session.release_go_allowed === false, "playback session cannot self-approve");
  return { session, bytes, sha256: sha256(bytes), file };
}

function validateBgmPlaybackEvents(proof, started, completed) {
  const events = proof.playback_events;
  assert(Array.isArray(events) && events.length >= 10, `${proof.role} raw BGM playback events are missing`);
  let previous = null;
  let active = false;
  let initialEnded = false;
  let initialCoverage = 0;
  let loopStartedAt = null;
  let loopStoppedAt = null;
  let loopWraps = 0;
  for (const [index, event] of events.entries()) {
    assert(event.sequence === index + 1 && event.role === proof.role, `${proof.role} playback event identity drift`);
    assert(["play", "timeupdate", "pause", "ended", "loop_start", "loop_wrap", "loop_stop"].includes(event.type), `${proof.role} playback event type rejected`);
    assert(event.playback_rate === 1 && Number.isFinite(event.wall_time_ms) && event.wall_time_ms >= started && event.wall_time_ms <= completed + 1000, `${proof.role} playback event timing/rate invalid`);
    assert(Number.isFinite(event.media_time_seconds) && event.media_time_seconds >= 0 && event.media_time_seconds <= proof.actual_duration_seconds + 0.5, `${proof.role} playback media time invalid`);
    if (previous) {
      assert(event.wall_time_ms >= previous.wall_time_ms, `${proof.role} playback wall clock reversed`);
      const mediaDelta = event.media_time_seconds - previous.media_time_seconds;
      const wallDelta = (event.wall_time_ms - previous.wall_time_ms) / 1000;
      if (event.type === "loop_start") {
        assert(initialEnded && event.media_time_seconds <= 0.5, `${proof.role} loop started before full playback`);
      } else if (event.type === "loop_wrap") {
        assert(loopStartedAt !== null && previous.media_time_seconds >= proof.actual_duration_seconds - 1 && event.media_time_seconds <= 0.5, `${proof.role} implausible loop wrap`);
        loopWraps += 1;
      } else {
        assert(mediaDelta >= -0.12, `${proof.role} seek/rewind detected`);
        if (active && mediaDelta > 0) assert(mediaDelta <= wallDelta * 1.4 + 0.6, `${proof.role} seek-to-end/rate jump detected`);
        if (!initialEnded && active && ["timeupdate", "pause", "ended"].includes(event.type)) initialCoverage += Math.max(0, mediaDelta);
      }
    }
    if (event.type === "play") active = true;
    if (event.type === "pause") active = false;
    if (event.type === "ended") {
      assert(event.media_time_seconds >= proof.actual_duration_seconds - 0.5, `${proof.role} ended before full length`);
      initialEnded = true;
      active = false;
    }
    if (event.type === "loop_start") loopStartedAt = event.wall_time_ms;
    if (event.type === "loop_stop") { loopStoppedAt = event.wall_time_ms; active = false; }
    previous = event;
  }
  const continuous = loopStartedAt !== null && loopStoppedAt !== null ? (loopStoppedAt - loopStartedAt) / 1000 : 0;
  assert(initialEnded && initialCoverage >= proof.actual_duration_seconds - 1, `${proof.role} raw full-playback coverage is short`);
  assert(loopWraps >= 3 && continuous >= proof.actual_duration_seconds * 3 - 3, `${proof.role} raw three-loop evidence is short`);
  assert(Math.abs(proof.covered_playback_seconds - initialCoverage) <= 0.75, `${proof.role} aggregate playback coverage is not bound to raw events`);
  assert(proof.ended_observed === true && proof.full_length_completed === true, `${proof.role} full-playback aggregate missing`);
  assert(proof.loop_cycles_observed === loopWraps && Math.abs(proof.continuous_loop_seconds - continuous) <= 1, `${proof.role} aggregate loop proof is not bound to raw events`);
}

function validateTtsPlaybackEvents(proof, ttsAuthority, started, completed) {
  assert(Array.isArray(proof.tts_playback_events) && proof.tts_playback_events.length >= 3, `${proof.role} raw TTS masking events are missing`);
  const grouped = new Map();
  for (const [index, event] of proof.tts_playback_events.entries()) {
    assert(event.sequence === index + 1 && event.role === proof.role, `${proof.role} TTS event identity drift`);
    const expected = ttsAuthority.rows.get(event.anchor_id);
    assert(expected && event.tts_sha256 === expected.sha256, `${proof.role} unknown or drifted TTS anchor:${event.anchor_id}`);
    assert(["play", "timeupdate", "pause", "ended"].includes(event.type) && event.playback_rate === 1 && event.bgm_playing === true, `${proof.role} TTS masking was not played over active BGM at normal speed`);
    assert(event.wall_time_ms >= started && event.wall_time_ms <= completed + 1000 && event.media_time_seconds >= 0 && event.media_time_seconds <= expected.duration_seconds + 0.5, `${proof.role} TTS event timing invalid`);
    const rows = grouped.get(event.anchor_id) ?? [];
    rows.push(event);
    grouped.set(event.anchor_id, rows);
  }
  assert(JSON.stringify([...grouped.keys()].sort()) === JSON.stringify([...proof.tts_anchor_ids].sort()), `${proof.role} TTS anchor list is not bound to raw playback`);
  for (const [anchorId, events] of grouped) {
    const expected = ttsAuthority.rows.get(anchorId);
    let active = false;
    let previous = null;
    let coverage = 0;
    let ended = false;
    for (const event of events) {
      if (previous) {
        assert(event.wall_time_ms >= previous.wall_time_ms && event.media_time_seconds - previous.media_time_seconds >= -0.08, `${proof.role}:${anchorId} TTS seek/reverse detected`);
        const wallDelta = (event.wall_time_ms - previous.wall_time_ms) / 1000;
        const mediaDelta = event.media_time_seconds - previous.media_time_seconds;
        if (active && mediaDelta > 0) {
          assert(mediaDelta <= wallDelta * 1.4 + 0.4, `${proof.role}:${anchorId} TTS rate jump detected`);
          coverage += mediaDelta;
        }
      }
      if (event.type === "play") active = true;
      if (event.type === "pause") active = false;
      if (event.type === "ended") { ended = true; active = false; }
      previous = event;
    }
    assert(ended && coverage >= expected.duration_seconds - 0.75, `${proof.role}:${anchorId} TTS masking playback is incomplete`);
  }
}

function assertCanaryOrder(manifest, slotId) {
  if (slotId === "bgm01") return;
  const canary = manifest.slots[0];
  assert(["keep_baseline", "promote_a", "promote_b"].includes(canary.decision) && canary.selected_master !== null, "bgm01 accepted master must close before reviewing bgm02..08");
}

function assertAccountability(review, expectedManifestHash, sessionAuthority, ttsAuthority) {
  assert(review.actual_human_session_attested === true, "actual human session attestation is required");
  assert(!PLACEHOLDER_REVIEWER.test(review.reviewer_id), "placeholder reviewer_id is forbidden");
  assert(review.source_manifest_sha256 === expectedManifestHash, "source manifest hash is stale");
  assert(review.rights_review.reviewer_id === review.reviewer_id, "rights reviewer must match listening reviewer");
  assert(RIGHTS_URLS.has(review.rights_review.authority_url), "rights authority must match an exact approved official contract URL");
  const started = Date.parse(review.session_started_at);
  const completed = Date.parse(review.session_completed_at);
  assert(started <= completed, "session completion precedes start");
  assert(completed <= Date.now() + 5 * 60 * 1000, "session completion is implausibly in the future");
  assert(started >= Date.parse(sessionAuthority.session.issued_at) - 1000 && completed <= Date.parse(sessionAuthority.session.expires_at), "review is outside the issued playback session");
  assert(review.capture_session_id === sessionAuthority.session.capture_session_id && review.challenge_nonce === sessionAuthority.session.challenge_nonce && review.playback_session_authority_sha256 === sessionAuthority.sha256, "playback session challenge/hash mismatch");
  assert(review.tts_authority_sha256 === ttsAuthority.sha256, "TTS masking authority hash drift");
  const roles = review.track_proofs.map((entry) => entry.role);
  assert(JSON.stringify(roles) === JSON.stringify(EXPECTED_ROLES), "track proofs must be ordered baseline,A,B exactly once");
  const expectedSource = review.decision === "keep_baseline" ? "baseline" : review.decision === "promote_a" ? "A" : review.decision === "promote_b" ? "B" : null;
  assert(review.selected_source === expectedSource, "decision and selected_source mismatch");
  const rationales = new Set();
  let requiredSessionSeconds = 0;
  for (const proof of review.track_proofs) {
    validateBgmPlaybackEvents(proof, started, completed);
    validateTtsPlaybackEvents(proof, ttsAuthority, started, completed);
    assert(proof.covered_playback_seconds >= proof.actual_duration_seconds - 1, `${proof.role} full playback coverage is short`);
    assert(proof.ended_observed === true && proof.full_length_completed === true, `${proof.role} ended/full-length proof missing`);
    assert(proof.loop_cycles_observed >= 3, `${proof.role} loop cycles below three`);
    assert(proof.continuous_loop_seconds >= proof.actual_duration_seconds * 3 - 2, `${proof.role} continuous loop coverage is short`);
    assert(proof.tts_anchor_ids.length > 0 && proof.tts_masking_note.trim().length >= 20, `${proof.role} TTS masking was not actually evaluated`);
    if (proof.role === expectedSource) {
      assert(proof.tts_masking_pass === true, `${proof.role} selected track TTS masking is not passed`);
      assert(proof.scene_fit_pass === true && proof.scene_fit_score >= 4, `${proof.role} selected track scene fit is below acceptance floor`);
      assert(proof.critical_defect_count === 0, `${proof.role} selected track has a critical defect`);
    }
    const rationaleKey = `${proof.scene_fit_rationale.trim().toLowerCase()}|${proof.tts_masking_note.trim().toLowerCase()}|${proof.notes.trim().toLowerCase()}`;
    assert(!rationales.has(rationaleKey), "track review notes must be substantive and unique");
    rationales.add(rationaleKey);
    requiredSessionSeconds += proof.actual_duration_seconds * 4;
  }
  const rawEvents = review.track_proofs.flatMap((proof) => [...proof.playback_events, ...proof.tts_playback_events]);
  assert(review.playback_event_log_sha256 === sha256(Buffer.from(JSON.stringify(rawEvents), "utf8")), "raw playback event log hash mismatch");
  assert((completed - started) / 1000 >= requiredSessionSeconds - 30, "session wall-clock is shorter than full plus three-loop playback evidence");
  assert(review.decision_rationale.trim().length >= 30, "decision rationale is too short");
  if (expectedSource === null) {
    assert(review.selected_file === null && review.selected_bytes === null && review.selected_sha256 === null, "regen cannot carry a selected master");
  } else {
    assert(typeof review.selected_file === "string" && review.selected_bytes > 0 && /^[a-f0-9]{64}$/.test(review.selected_sha256), "selected master identity is incomplete");
  }
}

function actualTrackRows(manifest, slot) {
  const rows = [];
  const baselineFile = path.resolve(root, ...slot.baseline.file.split("/"));
  const baselineBytes = fs.readFileSync(baselineFile);
  rows.push({ role: "baseline", file: slot.baseline.file, absolute: baselineFile, bytes: baselineBytes.length, sha256: sha256(baselineBytes), metrics: analyze(baselineFile) });
  for (const role of ["A", "B"]) {
    const variant = slot.variants.find((entry) => entry.variant_id === role);
    assert(variant?.generated === true && variant?.technical?.status === "passed", `${role} candidate is not technically passed`);
    assert(variant.provenance?.rights_review_status !== "rejected", `${role} rights were previously rejected`);
    assert(RIGHTS_URLS.has(variant.provenance?.rights_basis_url), `${role} candidate rights basis URL is not approved`);
    assert(variant.synthid_observed === true && /^[a-f0-9]{64}$/.test(variant.synthid_evidence_sha256 ?? ""), `${role} SynthID observation evidence is missing`);
    const evidenceRows = [
      ["download receipt", variant.provenance?.download_receipt_evidence_path, variant.provenance?.download_receipt_bytes, variant.provenance?.download_receipt_sha256, ["json", "png", "jpeg", "webp", "pdf"]],
      ["generation screenshot", variant.provenance?.generation_screenshot_evidence_path, variant.provenance?.screenshot_bytes, variant.provenance?.screenshot_sha256, ["png", "jpeg", "webp"]],
      ["SynthID evidence", variant.synthid_evidence_path, variant.synthid_evidence_bytes, variant.synthid_evidence_sha256, ["png", "jpeg", "webp", "pdf"]],
    ];
    for (const [label, file, expectedBytes, expectedSha256, allowedKinds] of evidenceRows) {
      const absoluteEvidence = path.resolve(String(file ?? ""));
      assert(within(path.resolve(manifest.storage.staging_root), absoluteEvidence) && fs.existsSync(absoluteEvidence) && fs.statSync(absoluteEvidence).isFile(), `${role} ${label} path missing/outside staging`);
      const evidenceBytes = fs.readFileSync(absoluteEvidence);
      assert(evidenceBytes.length === expectedBytes && sha256(evidenceBytes) === expectedSha256 && allowedKinds.includes(evidenceKind(evidenceBytes)), `${role} ${label} bytes/hash/type drifted`);
    }
    const absolute = path.resolve(variant.technical.source_file);
    const rawRoot = path.resolve(manifest.storage.raw_root);
    assert(within(rawRoot, absolute) && fs.existsSync(absolute), `${role} source path is missing or outside raw root`);
    const bytes = fs.readFileSync(absolute);
    assert(bytes.length === variant.technical.bytes && sha256(bytes) === variant.technical.sha256, `${role} source bytes/hash drifted`);
    rows.push({ role, file: variant.technical.source_file, absolute, bytes: bytes.length, sha256: sha256(bytes), metrics: analyze(absolute), variant });
  }
  return rows;
}

function bindReviewToActualFiles(review, actualRows) {
  for (const [index, expected] of actualRows.entries()) {
    const proof = review.track_proofs[index];
    assert(proof.role === expected.role, `${expected.role} proof order mismatch`);
    assert(proof.file === expected.file && proof.bytes === expected.bytes && proof.sha256 === expected.sha256, `${expected.role} file identity mismatch`);
    assert(Math.abs(proof.actual_duration_seconds - expected.metrics.duration_seconds) <= 1, `${expected.role} duration differs from decoded file`);
  }
  const selected = actualRows.find((row) => row.role === review.selected_source);
  if (selected) {
    assert(review.selected_file === selected.file && review.selected_bytes === selected.bytes && review.selected_sha256 === selected.sha256, "selected master does not match chosen track proof");
  }
}

function writeExclusiveBuffer(file, bytes) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const handle = fs.openSync(file, "wx");
  try {
    fs.writeFileSync(handle, bytes);
    fs.fsyncSync(handle);
  } finally {
    fs.closeSync(handle);
  }
  assert(sha256(fs.readFileSync(file)) === sha256(bytes), `post-write hash mismatch: ${file}`);
}

function runSelfTest(name, manifest) {
  const allowed = new Set(["placeholder-reviewer", "missing-attestation", "short-playback", "missing-ended", "loop-under-three", "duplicate-notes", "tts-not-tested", "selected-scene-fail", "selected-tts-fail", "defect-nonzero", "nonselected-defect-allowed", "stale-manifest", "decision-source-mismatch", "canary-bypass", "rights-pending", "session-challenge", "seek-jump", "tts-without-bgm", "event-log-hash"]);
  if (!allowed.has(name)) {
    console.error(JSON.stringify({ pass: false, case: name, reason: "unknown self-test" }));
    process.exit(2);
  }
  const duration = 90;
  const now = Date.now();
  const base = now - 1_090_000;
  const ttsFixture = { sha256: "c".repeat(64), rows: new Map([["P1_TEST_ANCHOR", { duration_seconds: 5, sha256: "d".repeat(64) }]]) };
  const sessionFixture = {
    session: {
      capture_session_id: "P1-BGM-SESSION-8F31A2C4",
      challenge_nonce: "e".repeat(32),
      issued_at: new Date(base - 60_000).toISOString(),
      expires_at: new Date(now + 60_000).toISOString(),
    },
    sha256: "f".repeat(64),
  };
  const bgmEvents = (role, offset) => {
    const at = (seconds) => base + (offset + seconds) * 1000;
    return [
      ["play", 0, 0], ["timeupdate", 45, 45], ["timeupdate", 89.8, 89.8], ["ended", 90, 90],
      ["loop_start", 0, 90.4], ["play", 0, 90.5], ["timeupdate", 89.8, 180], ["loop_wrap", 0, 180.4],
      ["timeupdate", 89.8, 270], ["loop_wrap", 0, 270.4], ["timeupdate", 89.8, 360], ["loop_wrap", 0, 360.4], ["loop_stop", 0, 360.5],
    ].map(([type, media, seconds], index) => ({ sequence: index + 1, role, type, wall_time_ms: at(seconds), media_time_seconds: media, playback_rate: 1 }));
  };
  const ttsEvents = (role, offset) => {
    const at = (seconds) => base + (offset + seconds) * 1000;
    return [["play", 0, 100], ["timeupdate", 4.8, 104.8], ["ended", 5, 105]].map(([type, media, seconds], index) => ({
      sequence: index + 1, role, anchor_id: "P1_TEST_ANCHOR", tts_sha256: "d".repeat(64), type,
      wall_time_ms: at(seconds), media_time_seconds: media, playback_rate: 1,
      bgm_media_time_seconds: 10 + media, bgm_playing: true,
    }));
  };
  const proof = (role, index) => ({
    role,
    file: `${role}.mp3`,
    bytes: 1000,
    sha256: role === "baseline" ? "1".repeat(64) : role === "A" ? "2".repeat(64) : "3".repeat(64),
    actual_duration_seconds: duration,
    covered_playback_seconds: duration,
    ended_observed: true,
    full_length_completed: true,
    loop_cycles_observed: 3,
    continuous_loop_seconds: 270.1,
    playback_events: bgmEvents(role, index * 362),
    scene_fit_score: 5,
    scene_fit_pass: true,
    scene_fit_rationale: `${role} 장면의 위험 신호와 공간 질감이 분명하게 구분되어 선택 압박을 유지했습니다.`,
    tts_anchor_ids: ["P1_TEST_ANCHOR"],
    tts_playback_events: ttsEvents(role, index * 362),
    tts_masking_pass: true,
    tts_masking_note: `${role} 트랙을 낮춘 상태에서도 한국어 대사의 자음과 감정선이 명료했습니다.`,
    critical_defect_count: 0,
    critical_defect_notes: "클릭, 끊김, 과도한 무음과 급격한 음색 변화가 없었습니다.",
    notes: `${role} 고유 모티프가 5초 안에 들리고 모바일 스피커에서도 리듬이 식별됐습니다.`,
  });
  const review = {
    reviewer_id: "P1-HUMAN-001",
    actual_human_session_attested: true,
    source_manifest_sha256: "a".repeat(64),
    rights_review: { reviewer_id: "P1-HUMAN-001", authority_url: "https://support.google.com/gemini/answer/16901237", decision: "approved" },
    session_started_at: new Date(base).toISOString(),
    session_completed_at: new Date(now).toISOString(),
    track_proofs: EXPECTED_ROLES.map(proof),
    capture_session_id: sessionFixture.session.capture_session_id,
    challenge_nonce: sessionFixture.session.challenge_nonce,
    playback_session_authority_sha256: sessionFixture.sha256,
    tts_authority_sha256: ttsFixture.sha256,
    decision: "promote_a",
    decision_rationale: "A 변형이 방송국 콘크리트 공간과 선택 압박을 가장 분명하게 전달해 최종 후보로 선택했습니다.",
    selected_source: "A",
    selected_file: "A.mp3",
    selected_bytes: 1000,
    selected_sha256: "2".repeat(64),
  };
  review.playback_event_log_sha256 = sha256(Buffer.from(JSON.stringify(review.track_proofs.flatMap((row) => [...row.playback_events, ...row.tts_playback_events])), "utf8"));
  if (name === "placeholder-reviewer") review.reviewer_id = review.rights_review.reviewer_id = "reviewer";
  else if (name === "missing-attestation") review.actual_human_session_attested = false;
  else if (name === "short-playback") review.track_proofs[0].covered_playback_seconds = 10;
  else if (name === "missing-ended") review.track_proofs[0].ended_observed = false;
  else if (name === "loop-under-three") review.track_proofs[0].loop_cycles_observed = 2;
  else if (name === "duplicate-notes") review.track_proofs[1] = { ...review.track_proofs[0], role: "A", file: "A.mp3", sha256: "2".repeat(64) };
  else if (name === "tts-not-tested") review.track_proofs[0].tts_anchor_ids = [];
  else if (name === "selected-scene-fail") review.track_proofs[1].scene_fit_pass = false;
  else if (name === "selected-tts-fail") review.track_proofs[1].tts_masking_pass = false;
  else if (name === "defect-nonzero") review.track_proofs[1].critical_defect_count = 1;
  else if (name === "nonselected-defect-allowed") review.track_proofs[2].critical_defect_count = 1;
  else if (name === "stale-manifest") review.source_manifest_sha256 = "b".repeat(64);
  else if (name === "decision-source-mismatch") review.selected_source = "B";
  else if (name === "rights-pending") review.rights_review.decision = "rejected";
  else if (name === "session-challenge") review.challenge_nonce = "0".repeat(32);
  else if (name === "seek-jump") review.track_proofs[0].playback_events[1].media_time_seconds = 89;
  else if (name === "tts-without-bgm") review.track_proofs[0].tts_playback_events[1].bgm_playing = false;
  else if (name === "event-log-hash") review.playback_event_log_sha256 = "0".repeat(64);
  let rejected = false;
  let reason = "";
  try {
    if (name === "canary-bypass") assertCanaryOrder(manifest, "bgm02");
    else {
      assertAccountability(review, "a".repeat(64), sessionFixture, ttsFixture);
      if (review.rights_review.decision !== "approved") throw new Error("rights review is not approved for promotion");
    }
  } catch (error) {
    rejected = true;
    reason = error.message;
  }
  const expectRejection = name !== "nonselected-defect-allowed";
  const pass = expectRejection ? rejected : !rejected;
  console.log(JSON.stringify({ pass, case: name, expected_rejection: expectRejection, mutation_rejected: rejected, reason }, null, 2));
  process.exit(pass ? 0 : 1);
}

const args = parseArgs(process.argv.slice(2));
const initialManifestBytes = fs.readFileSync(manifestPath);
const initialManifestHash = sha256(initialManifestBytes);
const manifest = JSON.parse(initialManifestBytes);
if (args.selfTest) runSelfTest(args.selfTest, manifest);
assert(typeof args.input === "string" && typeof args.rightsSnapshot === "string", "--input and --rights-snapshot are required");
assert(args.confirmRealListening === true, "--confirm-real-listening is required; blanket approval is not listening evidence");

const inputPath = path.resolve(args.input);
const rightsPath = path.resolve(args.rightsSnapshot);
assert(fs.existsSync(inputPath) && fs.statSync(inputPath).isFile(), "review input is missing");
assert(fs.existsSync(rightsPath) && fs.statSync(rightsPath).isFile(), "rights snapshot is missing");
const inputBytes = fs.readFileSync(inputPath);
const inputHash = sha256(inputBytes);
const review = JSON.parse(inputBytes);
const validate = compileSchema();
assert(validate(review), `review schema rejected: ${JSON.stringify(validate.errors)}`);
const ttsAuthority = loadTtsAuthority();
const sessionAuthority = loadSession(initialManifestHash, ttsAuthority);
assertAccountability(review, initialManifestHash, sessionAuthority, ttsAuthority);
assert(review.source_fingerprint_sha256 === manifest.source_fingerprint_sha256, "source fingerprint mismatch");
assertCanaryOrder(manifest, review.slot_id);
const slot = manifest.slots.find((entry) => entry.runtime_id === review.slot_id);
assert(slot, "unknown slot");
assert(slot.decision === "pending" && slot.selected_master === null, "slot review was already imported");
const actualRows = actualTrackRows(manifest, slot);
bindReviewToActualFiles(review, actualRows);

const rightsBytes = fs.readFileSync(rightsPath);
assert(path.basename(rightsPath) === review.rights_review.terms_snapshot_filename, "rights snapshot filename mismatch");
assert(rightsBytes.length === review.rights_review.terms_snapshot_bytes && sha256(rightsBytes) === review.rights_review.terms_snapshot_sha256, "rights snapshot bytes/hash mismatch");
assert(["png", "jpeg", "webp", "pdf"].includes(evidenceKind(rightsBytes)), "rights snapshot must be a real image/PDF capture, not free-form text");
const selectedRole = review.selected_source;
if (selectedRole === "baseline") {
  assert(slot.baseline.technical_status === "passed" && slot.baseline.rights_review_status === "reviewed", "baseline is not release-selectable under the APR-031 acoustic/rights contract");
} else if (selectedRole === "A" || selectedRole === "B") {
  assert(review.rights_review.decision === "approved", "rights review is not approved for promotion");
}

const lockPath = `${manifestPath}.apr031.lock`;
let lockHandle = null;
if (args.apply) {
  try {
    lockHandle = fs.openSync(lockPath, "wx");
    fs.writeFileSync(lockHandle, `${JSON.stringify({ pid: process.pid, operation: "human-review-import", input_sha256: inputHash, manifest_before_sha256: initialManifestHash, acquired_at: new Date().toISOString() })}\n`, "utf8");
  } catch (error) {
    throw new Error(`candidate manifest is locked; preserve and inspect ${lockPath}: ${error.message}`);
  }
}

try {
  let selectedRepoFile = null;
  let selectedRepoBytes = null;
  let selectedRepoHash = null;
  const evidenceRoot = path.resolve(manifest.storage.staging_root, "human-reviews", review.export_id);
  const evidenceInputPath = path.resolve(evidenceRoot, path.basename(inputPath));
  const evidenceRightsPath = path.resolve(evidenceRoot, "rights", path.basename(rightsPath));
  const evidenceSessionPath = path.resolve(evidenceRoot, "playback-session-authority.json");
  assert(within(path.resolve(manifest.storage.staging_root), evidenceInputPath), "review evidence path escaped staging root");
  assert(within(path.resolve(manifest.storage.staging_root), evidenceRightsPath), "rights evidence path escaped staging root");
  assert(within(path.resolve(manifest.storage.staging_root), evidenceSessionPath), "session evidence path escaped staging root");

  if (selectedRole === "A" || selectedRole === "B") {
    const selectedRow = actualRows.find((row) => row.role === selectedRole);
    const selectedRoot = path.resolve(root, ...manifest.storage.selected_repo_root.split("/"));
    const destination = path.resolve(selectedRoot, review.slot_id, selectedRow.variant.exact_filename);
    assert(within(selectedRoot, destination), "selected master path escaped repository root");
    selectedRepoFile = path.relative(root, destination).replaceAll("\\", "/");
    selectedRepoBytes = selectedRow.bytes;
    selectedRepoHash = selectedRow.sha256;
    if (args.apply) {
      assert(!fs.existsSync(destination), "selected master destination already exists; overwrite is forbidden");
      writeExclusiveBuffer(destination, fs.readFileSync(selectedRow.absolute));
    }
  } else if (selectedRole === "baseline") {
    selectedRepoFile = slot.baseline.file;
    selectedRepoBytes = slot.baseline.bytes;
    selectedRepoHash = slot.baseline.sha256;
  }

  const preview = {
    schema: "donggrol.apr031.part1_lyria_bgm_review_import_status.v1",
    generated_at: new Date().toISOString(),
    mode: args.apply ? "apply" : "dry-run",
    pass: true,
    slot_id: review.slot_id,
    review_export_sha256: inputHash,
    evidence_id: review.evidence_id,
    reviewer_id: review.reviewer_id,
    decision: review.decision,
    selected_source: selectedRole,
    selected_repo_file: selectedRepoFile,
    selected_sha256: selectedRepoHash,
    runtime_mapping_changed: false,
    human_evidence_imported: args.apply,
    release_go_allowed: false,
  };

  if (args.apply) {
    assert(!fs.existsSync(evidenceInputPath) && !fs.existsSync(evidenceRightsPath) && !fs.existsSync(evidenceSessionPath), "evidence destination already exists; reimport is forbidden");
    writeExclusiveBuffer(evidenceInputPath, inputBytes);
    writeExclusiveBuffer(evidenceRightsPath, rightsBytes);
    writeExclusiveBuffer(evidenceSessionPath, sessionAuthority.bytes);
    for (const role of ["A", "B"]) {
      const proof = review.track_proofs.find((entry) => entry.role === role);
      const variant = slot.variants.find((entry) => entry.variant_id === role);
      variant.provenance.rights_review_status = review.rights_review.decision === "approved" ? "reviewed" : "rejected";
      variant.human_review = {
        full_length_listened: proof.full_length_completed,
        loop_three_cycle_pass: proof.loop_cycles_observed >= 3 && proof.continuous_loop_seconds >= proof.actual_duration_seconds * 3 - 2,
        scene_fit_pass: proof.scene_fit_pass && proof.scene_fit_score >= 4,
        tts_masking_pass: proof.tts_masking_pass,
        reviewer_id: review.reviewer_id,
        reviewed_at: new Date(review.session_completed_at).toISOString(),
        decision: proof.scene_fit_pass && proof.tts_masking_pass && proof.critical_defect_count === 0 ? "approved" : "rejected",
        notes: `${proof.scene_fit_rationale} | ${proof.tts_masking_note} | ${proof.notes}`,
        evidence_id: review.evidence_id,
        review_export_sha256: inputHash,
        covered_playback_seconds: proof.covered_playback_seconds,
        ended_observed: proof.ended_observed,
        loop_cycles_observed: proof.loop_cycles_observed,
        critical_defect_count: proof.critical_defect_count,
      };
    }
    slot.decision = review.decision;
    slot.selected_master = selectedRole === null ? null : {
      source: selectedRole,
      repo_file: selectedRepoFile,
      bytes: selectedRepoBytes,
      sha256: selectedRepoHash,
      reviewer_id: review.reviewer_id,
      accepted_at: new Date(review.session_completed_at).toISOString(),
      evidence_id: review.evidence_id,
      review_export_sha256: inputHash,
      review_evidence_path: evidenceInputPath,
      rights_evidence_path: evidenceRightsPath,
      rights_evidence_sha256: sha256(rightsBytes),
      playback_session_evidence_path: evidenceSessionPath,
      playback_session_authority_sha256: sessionAuthority.sha256,
      playback_event_log_sha256: review.playback_event_log_sha256,
      tts_authority_sha256: ttsAuthority.sha256,
      source_manifest_before_sha256: initialManifestHash,
      runtime_mapping_applied: false,
      runtime_mapping_hash: null,
    };
    manifest.human_state.review_export_hashes ??= [];
    manifest.human_state.evidence_ids ??= [];
    if (slot.selected_master) {
      assert(!manifest.human_state.review_export_hashes.includes(inputHash), "review export was already imported");
      assert(!manifest.human_state.evidence_ids.includes(review.evidence_id), "evidence_id was already imported");
      manifest.human_state.review_export_hashes.push(inputHash);
      manifest.human_state.evidence_ids.push(review.evidence_id);
    }
    const accepted = manifest.slots.filter((entry) => entry.selected_master !== null && ["keep_baseline", "promote_a", "promote_b"].includes(entry.decision));
    manifest.human_state.accepted_slot_count = accepted.length;
    manifest.human_state.full_length_listening_complete = accepted.length === 8;
    const reviewers = [...new Set(accepted.map((entry) => entry.selected_master.reviewer_id))];
    manifest.human_state.reviewer_id = reviewers.length === 0 ? null : reviewers.length === 1 ? reviewers[0] : "multiple-reviewers";
    assert(sha256(fs.readFileSync(manifestPath)) === initialManifestHash, "manifest CAS drifted during human import");
    const tempManifest = `${manifestPath}.apr031.review.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tempManifest, `${JSON.stringify(manifest, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
    fs.renameSync(tempManifest, manifestPath);
    fs.writeFileSync(statusJsonPath, `${JSON.stringify(preview, null, 2)}\n`, "utf8");
    fs.writeFileSync(statusMdPath, [
      "# APR-031 P1 Lyria BGM Human Review Import",
      "",
      `- result: PASS`,
      `- slot: ${review.slot_id}`,
      `- decision: ${review.decision}`,
      `- selected source: ${selectedRole ?? "none"}`,
      `- review export SHA-256: ${inputHash}`,
      "- runtime mapping changed: no",
      "- release GO: false",
      "",
    ].join("\n"), "utf8");
  }
  console.log(JSON.stringify(preview, null, 2));
} finally {
  if (lockHandle !== null) {
    fs.closeSync(lockHandle);
    fs.unlinkSync(lockPath);
  }
}
