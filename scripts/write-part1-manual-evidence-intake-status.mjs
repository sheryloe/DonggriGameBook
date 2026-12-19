import crypto from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_INTAKE_STATUS.json");
const mdOutput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_INTAKE_STATUS.md");

const filledPath = "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json";
const templatePath = "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.template.json";
const doctorPath = "docs/ops/PART1_MANUAL_EVIDENCE_DOCTOR.json";
const scorecardPath = "docs/ops/PART1_950_SCORECARD_AUDIT.json";
const workbenchPath = "docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html";
const runbookPath = "docs/ops/PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK.md";

const sourceArtifacts = [
  templatePath,
  doctorPath,
  scorecardPath,
  workbenchPath,
  runbookPath,
  "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
];

function repoPath(value) {
  return value.replaceAll("\\", "/");
}

async function snapshot(relativePath) {
  const fullPath = path.join(root, relativePath);
  try {
    const info = await stat(fullPath);
    const buffer = await readFile(fullPath);
    return {
      file: repoPath(relativePath),
      exists: true,
      bytes: info.size,
      sha256: crypto.createHash("sha256").update(buffer).digest("hex"),
    };
  } catch {
    return { file: repoPath(relativePath), exists: false, bytes: 0, sha256: null };
  }
}

async function readJsonDetailed(relativePath) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return { ok: true, value: JSON.parse(text.replace(/^\uFEFF/u, "")), error: null };
  } catch (error) {
    return { ok: false, value: null, error: `${error.name}: ${error.message}` };
  }
}

function stableHash(value) {
  return crypto.createHash("sha256").update(JSON.stringify(value ?? null)).digest("hex");
}

function fingerprintMatches(filled, template) {
  if (!filled?.source_fingerprint || !template?.source_fingerprint) return null;
  return stableHash(filled.source_fingerprint) === stableHash(template.source_fingerprint);
}

function pendingScorecardItems(scorecard) {
  return (scorecard?.items ?? [])
    .filter((item) => item?.floor_proven !== true)
    .map((item) => ({
      id: item.id,
      title: item.title,
      score: item.score,
      next_action: item.next_action,
    }));
}

function intakeStatus({ filledExists, filledJson, filledParseOk, sourceMatches, doctor }) {
  if (!filledExists) return "waiting_for_filled_file";
  if (!filledParseOk) return "filled_file_parse_error";
  if (filledJson?.template_only !== false) return "filled_file_is_template";
  if (sourceMatches !== true) return "filled_file_source_fingerprint_mismatch";
  if (doctor?.pass === true && doctor?.import_ready === true && doctor?.real_evidence_ready === true) {
    return "doctor_import_ready";
  }
  return "filled_file_needs_doctor_pass";
}

function renderMarkdown(report) {
  const pendingRows = report.scorecard.pending_items.map(
    (item) => `| ${item.id} | ${item.score} | ${item.title} | ${item.next_action ?? ""} |`,
  );
  const artifactRows = report.source_artifacts.map(
    (item) => `| ${item.file} | ${item.exists} | ${item.sha256 ?? "missing"} |`,
  );
  return [
    "# Part 1 수동 증거 Intake Status",
    "",
    `- generated_at: ${report.generated_at}`,
    `- status: ${report.status}`,
    `- filled_exists: ${report.filled_evidence.exists}`,
    `- filled_parse_ok: ${report.filled_evidence.parse_ok}`,
    `- filled_template_only: ${report.filled_evidence.template_only}`,
    `- source_fingerprint_matches_template: ${report.filled_evidence.source_fingerprint_matches_template}`,
    `- doctor_status: ${report.doctor.status}`,
    `- doctor_import_ready: ${report.doctor.import_ready}`,
    `- doctor_real_evidence_ready: ${report.doctor.real_evidence_ready}`,
    `- import_allowed_now: ${report.import_allowed_now}`,
    `- status_headline: ${report.scorecard.score_semantics.status_headline}`,
    `- release_evidence_score: ${report.scorecard.score_semantics.release_evidence_score}/1000`,
    `- conservative_total: ${report.scorecard.conservative_total}/1000 (${report.scorecard.score_semantics.conservative_total_usage})`,
    `- 공개 테스트 GO 허용: ${report.public_go_allowed}`,
    `- 수동 점수 자동 채움 허용: ${report.manual_score_autofill_allowed}`,
    "",
    "## 고정 입력 위치",
    "",
    `- 실제 수동 증거 파일: \`${report.target.filled_evidence_file}\``,
    `- 입력 템플릿: \`${report.target.template_file}\``,
    `- 워크벤치: \`${report.target.workbench}\``,
    `- 10단계 실행 런북: \`${report.target.runbook}\``,
    "",
    "다운로드 폴더는 스캔하지 않습니다. 작업자는 워크벤치에서 내보낸 JSON을 위의 실제 수동 증거 파일 경로에 직접 저장해야 합니다.",
    "",
    "## 다음 명령",
    "",
    ...report.next_commands.map((command) => `- \`${command}\``),
    "",
    "## 48점 이상 미증명 항목",
    "",
    "| id | score | title | next_action |",
    "| --- | ---: | --- | --- |",
    ...pendingRows,
    "",
    "## Source Artifacts",
    "",
    "| file | exists | sha256 |",
    "| --- | --- | --- |",
    ...artifactRows,
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });

const [filledSnapshot, templateSnapshot, doctorSnapshot, scorecardSnapshot, filledRead, templateRead, doctorRead, scorecardRead] =
  await Promise.all([
    snapshot(filledPath),
    snapshot(templatePath),
    snapshot(doctorPath),
    snapshot(scorecardPath),
    readJsonDetailed(filledPath),
    readJsonDetailed(templatePath),
    readJsonDetailed(doctorPath),
    readJsonDetailed(scorecardPath),
  ]);

const filledJson = filledRead.value;
const templateJson = templateRead.value;
const doctor = doctorRead.value ?? {};
const scorecard = scorecardRead.value ?? {};
const sourceMatches = fingerprintMatches(filledJson, templateJson);
const importAllowedNow =
  filledSnapshot.exists === true &&
  filledRead.ok === true &&
  filledJson?.template_only === false &&
  sourceMatches === true &&
  doctor.pass === true &&
  doctor.import_ready === true &&
  doctor.real_evidence_ready === true;
const status = intakeStatus({
  filledExists: filledSnapshot.exists,
  filledJson,
  filledParseOk: filledRead.ok,
  sourceMatches,
  doctor,
});

const fieldChecklist = doctor.field_checklist ?? [];
const report = {
  schema: "donggrol.part1.manual_evidence_intake_status.v1",
  generated_at: new Date().toISOString(),
  pass: true,
  status,
  public_go_allowed: false,
  manual_score_autofill_allowed: false,
  import_allowed_now: importAllowedNow,
  target: {
    filled_evidence_file: filledPath,
    template_file: templatePath,
    doctor: doctorPath,
    scorecard: scorecardPath,
    workbench: workbenchPath,
    runbook: runbookPath,
  },
  file_policy: {
    downloads_scanned: false,
    external_candidate_scan_policy:
      "다운로드 폴더와 임시 위치는 스캔하지 않는다. 실제 증거 JSON은 반드시 docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json 경로에 놓는다.",
  },
  filled_evidence: {
    ...filledSnapshot,
    parse_ok: filledRead.ok,
    parse_error: filledSnapshot.exists && !filledRead.ok ? filledRead.error : null,
    schema: filledJson?.schema ?? null,
    template_only: filledRead.ok ? filledJson?.template_only ?? null : null,
    public_test_ready: filledRead.ok ? filledJson?.public_test_ready === true : false,
    exported_at: filledJson?.exported_at ?? null,
    source_fingerprint_present: Boolean(filledJson?.source_fingerprint),
    source_fingerprint_matches_template: sourceMatches,
    source_fingerprint_sha256: filledJson?.source_fingerprint ? stableHash(filledJson.source_fingerprint) : null,
  },
  template: {
    ...templateSnapshot,
    parse_ok: templateRead.ok,
    schema: templateJson?.schema ?? null,
    template_only: templateJson?.template_only ?? null,
    source_fingerprint_sha256: templateJson?.source_fingerprint ? stableHash(templateJson.source_fingerprint) : null,
  },
  doctor: {
    ...doctorSnapshot,
    parse_ok: doctorRead.ok,
    status: doctor.status ?? "unknown",
    pass: doctor.pass === true,
    public_go_allowed: doctor.public_go_allowed === true,
    declared_public_test_ready: doctor.declared_public_test_ready === true,
    import_ready: doctor.import_ready === true,
    real_evidence_ready: doctor.real_evidence_ready === true,
    unsafe_false_ready_detected: doctor.unsafe_false_ready_detected === true,
    missing_count: (doctor.missing ?? []).length,
    errors_count: (doctor.errors ?? []).length,
    field_checklist_total: Number(doctor.field_checklist_total ?? fieldChecklist.length),
    field_checklist_pending: Number(
      doctor.field_checklist_pending ?? fieldChecklist.filter((item) => item.status !== "pass").length,
    ),
    field_checklist_pending_ids: fieldChecklist.filter((item) => item.status !== "pass").map((item) => item.id),
  },
  scorecard: {
    ...scorecardSnapshot,
    parse_ok: scorecardRead.ok,
    conservative_total: Number(scorecard.conservative_total ?? 0),
    score_assumption_guard_pass: scorecard.score_assumption_guard_pass === true,
    score_semantics: {
      status_headline: scorecard.score_semantics?.status_headline ?? "RELEASE BLOCKED: score semantics unavailable",
      release_evidence_score: Number(scorecard.score_semantics?.release_evidence_score ?? 0),
      release_evidence_meets_950: scorecard.score_semantics?.release_evidence_meets_950 === true,
      proven_score: Number(scorecard.score_semantics?.proven_score ?? 0),
      proven_score_max: Number(scorecard.score_semantics?.proven_score_max ?? 0),
      unverified_pending_score: Number(scorecard.score_semantics?.unverified_pending_score ?? 0),
      unverified_pending_score_max: Number(scorecard.score_semantics?.unverified_pending_score_max ?? 0),
      conservative_total_usage:
        scorecard.score_semantics?.conservative_total_usage ?? "product_value_tracking_not_release_readiness",
      pending_manual_ids:
        scorecard.score_semantics?.pending_manual_ids ?? pendingScorecardItems(scorecard).map((item) => item.id),
    },
    item_count: Number(scorecard.item_count ?? 0),
    items_floor_proven: Number(scorecard.items_floor_proven ?? 0),
    all_items_48_plus_proven: scorecard.all_items_48_plus_proven === true,
    pending_items: pendingScorecardItems(scorecard),
  },
  next_commands: [
    "npm run ops:part1:manual-workbench",
    "npm run ops:part1:manual-intake-status",
    "npm run qa:part1:manual-intake-status",
    "npm run ops:part1:manual-evidence-doctor",
    "npm run qa:part1:manual-evidence-doctor",
    "npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
    "npm run qa:part1:post-manual-98 -- --require-ready",
    "npm run qa:part1:950-scorecard",
    "npm run qa:part1:final-evidence-closure",
    "npm run qa:part1:completion-path",
  ],
  source_artifacts: await Promise.all(sourceArtifacts.map(snapshot)),
};

await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, renderMarkdown(report), "utf8");

console.log(
  JSON.stringify(
    {
      schema: report.schema,
      generated_at: report.generated_at,
      status: report.status,
      filled_exists: report.filled_evidence.exists,
      filled_parse_ok: report.filled_evidence.parse_ok,
      filled_template_only: report.filled_evidence.template_only,
      source_fingerprint_matches_template: report.filled_evidence.source_fingerprint_matches_template,
      doctor_status: report.doctor.status,
      doctor_import_ready: report.doctor.import_ready,
      doctor_real_evidence_ready: report.doctor.real_evidence_ready,
      doctor_field_checklist_pending: report.doctor.field_checklist_pending,
      import_allowed_now: report.import_allowed_now,
      release_evidence_score: report.scorecard.score_semantics.release_evidence_score,
      score_assumption_guard_pass: report.scorecard.score_assumption_guard_pass,
      pending_scorecard_items: report.scorecard.pending_items.map((item) => item.id),
      public_go_allowed: report.public_go_allowed,
      manual_score_autofill_allowed: report.manual_score_autofill_allowed,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);
