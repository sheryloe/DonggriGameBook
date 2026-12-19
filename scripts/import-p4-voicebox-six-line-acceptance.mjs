import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const validatorPath = path.join(root, "scripts", "import-p4-voicebox-six-line-listening-export.mjs");
const acousticPath = path.join(root, "docs", "ops", "P4_VOICEBOX_SIX_LINE_CANARY_ACOUSTIC_AUDIT.json");
const voicePath = path.join(root, "public", "runtime-content", "voice-profiles.json");
const attemptsRoot = path.join(root, "docs", "ops", "attempts", "p4-voicebox-six-line-listening");
const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const readJson = (filePath) => JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));

function parseArgs(argv) {
  const args = { input: "", apply: false, selfTest: false };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--input") args.input = argv[++index] ?? "";
    else if (token === "--apply") args.apply = true;
    else if (token === "--self-test") args.selfTest = true;
    else throw new Error(`unknown argument ${token}`);
  }
  return args;
}

function classify(rows) {
  const rejected = [];
  for (const row of rows) {
    const assessment = row.assessment ?? {};
    const strictPass = assessment.korean_pronunciation === "pass"
      && assessment.emotion_fit === "pass"
      && assessment.role_conflict === "none"
      && assessment.critical_defect_count === 0
      && assessment.decision === "keep";
    if (!strictPass) rejected.push({
      anchor_id: row.anchor_id,
      pronunciation: assessment.korean_pronunciation,
      emotion: assessment.emotion_fit,
      role_conflict: assessment.role_conflict,
      critical_defect_count: assessment.critical_defect_count,
      decision: assessment.decision
    });
  }
  return {
    state: rejected.length === 0 ? "accepted_next_batch_allowed" : "valid_no_go_regeneration_required",
    human_listening_approved: rejected.length === 0,
    casting_approved: rejected.length === 0,
    next_batch_allowed: rejected.length === 0,
    rejected
  };
}

function selfTest() {
  const base = {
    anchor_id: "a",
    assessment: { korean_pronunciation: "pass", emotion_fit: "pass", role_conflict: "none", critical_defect_count: 0, decision: "keep" }
  };
  const accepted = classify(Array.from({ length: 6 }, (_, index) => ({ ...structuredClone(base), anchor_id: `a${index}` })));
  const reviewRows = Array.from({ length: 6 }, (_, index) => ({ ...structuredClone(base), anchor_id: `a${index}` }));
  reviewRows[0].assessment.korean_pronunciation = "review";
  const review = classify(reviewRows);
  const regenRows = Array.from({ length: 6 }, (_, index) => ({ ...structuredClone(base), anchor_id: `a${index}` }));
  regenRows[0].assessment.decision = "regen";
  const regen = classify(regenRows);
  const pass = accepted.next_batch_allowed === true
    && review.state === "valid_no_go_regeneration_required" && review.next_batch_allowed === false
    && regen.state === "valid_no_go_regeneration_required" && regen.next_batch_allowed === false;
  console.log(JSON.stringify({ schema: "donggrol.p4.voicebox_acceptance_import_self_test.v1", pass, accepted, review, regen }, null, 2));
  if (!pass) process.exit(1);
}

function validateExport(inputPath) {
  const result = spawnSync(process.execPath, [validatorPath, "--check", "--input", inputPath], {
    cwd: root,
    encoding: "utf8",
    windowsHide: true,
    maxBuffer: 8 * 1024 * 1024
  });
  let report = null;
  try { report = JSON.parse(result.stdout); } catch { /* handled below */ }
  if (result.status !== 0 || report?.pass !== true || report?.status !== "observation_export_validated_no_state_transition") {
    throw new Error(`read-only listening validator failed: ${result.stderr || result.stdout}`);
  }
  return report;
}

function attemptId(inputSha) {
  return `${new Date().toISOString().replace(/[-:]/gu, "").replace(/\.\d{3}Z$/u, "Z")}-${inputSha.slice(0, 12)}`;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.selfTest) return selfTest();
  if (!args.input) throw new Error("--input <actual operator export> is required");
  const inputPath = path.isAbsolute(args.input) ? args.input : path.resolve(root, args.input);
  const inputBytes = fs.readFileSync(inputPath);
  const inputSha = sha256(inputBytes);
  const exportData = JSON.parse(inputBytes.toString("utf8").replace(/^\uFEFF/u, ""));
  const validation = validateExport(inputPath);
  const acoustics = readJson(acousticPath);
  if (acoustics.pass !== true || acoustics.rows?.length !== 6) throw new Error("objective acoustic gate is not current/pass");
  const decision = classify(exportData.rows ?? []);
  const id = attemptId(inputSha);
  const attemptDir = path.join(attemptsRoot, id);
  const audit = {
    schema: "donggrol.p4.voicebox_six_line_acceptance_import.v1",
    imported_at: new Date().toISOString(),
    attempt_id: id,
    state: decision.state,
    input: { original_path: inputPath, bytes: inputBytes.length, sha256: inputSha },
    validator: { schema: validation.schema, pass: true, authority_sha256: validation.authority.manifest_sha256 },
    acoustic_audit: { path: path.relative(root, acousticPath).replaceAll(path.sep, "/"), pass: true, total_duration_seconds: acoustics.total_duration_seconds },
    operator: exportData.operator,
    row_count: exportData.rows.length,
    human_listening_approved: decision.human_listening_approved,
    casting_approved: decision.casting_approved,
    release_approved: false,
    next_batch_allowed: decision.next_batch_allowed,
    rejected_rows: decision.rejected,
    rows: exportData.rows.map((row) => ({
      anchor_id: row.anchor_id,
      selected_file_sha256: row.selected_file_sha256,
      full_playback_completed: row.full_playback_completed,
      assessment: row.assessment,
      accepted: !decision.rejected.some((candidate) => candidate.anchor_id === row.anchor_id)
    })),
    safety_boundary: { score_raised: false, release_go_allowed: false, bundle_allowed: false }
  };

  if (!args.apply) {
    console.log(JSON.stringify({ ...audit, preview_only: true, write_performed: false }, null, 2));
    return;
  }
  if (fs.existsSync(attemptDir)) throw new Error(`attempt collision ${attemptDir}`);
  fs.mkdirSync(attemptDir, { recursive: true });
  fs.writeFileSync(path.join(attemptDir, "operator-export.json"), inputBytes, { flag: "wx" });
  fs.writeFileSync(path.join(attemptDir, "acceptance-audit.json"), `${JSON.stringify(audit, null, 2)}\n`, { flag: "wx" });

  const voice = readJson(voicePath);
  const rowById = new Map(exportData.rows.map((row) => [row.anchor_id, row]));
  for (const anchor of voice.anchors) {
    const observed = rowById.get(anchor.anchor_id);
    if (!observed) continue;
    const accepted = !decision.rejected.some((candidate) => candidate.anchor_id === anchor.anchor_id);
    anchor.human_listening_approved = accepted;
    anchor.casting_approved = accepted;
    anchor.release_approved = false;
  }
  voice.human_listening_approved = voice.anchors.every((row) => row.human_listening_approved === true);
  voice.casting_approved = voice.anchors.every((row) => row.casting_approved === true);
  voice.release_approved = false;
  voice.p4_canary_acceptance_evidence = path.relative(root, path.join(attemptDir, "acceptance-audit.json")).replaceAll(path.sep, "/");
  voice.next_batch_allowed = decision.next_batch_allowed;
  voice.generation_status = decision.next_batch_allowed
    ? "p4_six_line_canary_human_accepted_next_batch_open"
    : "p4_six_line_canary_valid_no_go_regeneration_required";
  fs.writeFileSync(voicePath, `${JSON.stringify(voice, null, 2)}\n`, "utf8");

  if (!decision.next_batch_allowed) {
    const plan = {
      schema: "donggrol.p4.voicebox_canary_regeneration_plan.v1",
      created_at: new Date().toISOString(),
      source_acceptance_attempt: id,
      version: "v02",
      row_count: decision.rejected.length,
      automatic_retry_allowed: false,
      rows: decision.rejected.map((row) => ({
        ...row,
        output_policy: "versioned_subset_only_no_overwrite",
        target_suffix: ".v02.wav"
      }))
    };
    fs.writeFileSync(path.join(attemptDir, "regeneration-plan.json"), `${JSON.stringify(plan, null, 2)}\n`, { flag: "wx" });
  }
  console.log(JSON.stringify({ ...audit, preview_only: false, write_performed: true, attempt_path: attemptDir }, null, 2));
}

try { main(); } catch (error) {
  console.error(`[p4-voicebox-acceptance] ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
