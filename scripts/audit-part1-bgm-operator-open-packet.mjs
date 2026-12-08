import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const packetPath = "docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.json";
const auditJsonPath = "docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET_AUDIT.json";
const auditMdPath = "docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET_AUDIT.md";

function parseArgs(argv) {
  const modes = new Set();
  for (const token of argv) {
    if (token.startsWith("--self-test-")) modes.add(token.replace("--self-test-", ""));
  }
  return modes;
}

async function readJson(relativePath, fallback = {}) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function check(id, title, pass, evidence) {
  return { id, title, pass: Boolean(pass), status: pass ? "pass" : "fail", evidence };
}

function clean(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function renderMarkdown(report) {
  return [
    "# Part 1 BGM Operator Open Packet Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- status: ${report.status}`,
    `- self_tests: ${report.self_tests.join(", ") || "none"}`,
    `- expected_rejected: ${report.expected_rejected}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    "",
    "| id | status | evidence |",
    "| --- | --- | --- |",
    ...report.checks.map((item) => `| ${item.id} | ${item.status} | ${clean(item.evidence)} |`),
    "",
  ].join("\n");
}

function mutateForSelfTest(packet, modes) {
  const next = structuredClone(packet);
  if (modes.has("false-go")) {
    next.public_go_allowed = true;
    next.app_go_allowed = true;
    next.release_go_allowed = true;
    next.proof_claimed = true;
  }
  if (modes.has("playback-claim")) {
    next.browser_media_preflight.browser_playback_proven = true;
    next.browser_media_preflight.mode = "claimed_browser_playback_without_run";
  }
  if (modes.has("missing-console-link")) {
    next.open_targets = (next.open_targets ?? []).filter((target) => target.id !== "bgm-listening-console");
  }
  if (modes.has("stale-source")) {
    next.source_artifacts.bgm_console_audit_generated_at = "2000-01-01T00:00:00.000Z";
  }
  if (modes.has("missing-audio-binding")) {
    next.browser_media_preflight.html_audio_src_bindings = 7;
    next.browser_media_preflight.audio_binding_contract_enabled = false;
  }
  if (modes.has("missing-scene-fit-guard")) {
    next.browser_media_preflight.scene_fit_guard_enabled = false;
    next.browser_media_preflight.html_scene_fit_guard = false;
  }
  return next;
}

const selfTests = parseArgs(process.argv.slice(2));
const [sourcePacket, currentAction, launcher, consoleAudit, technicalPreflight, closeoutStatus, scorecard, packageJson] =
  await Promise.all([
    readJson(packetPath),
    readJson("docs/ops/PART1_REAL_EVIDENCE_CURRENT_ACTION.json"),
    readJson("docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.json"),
    readJson("docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE_AUDIT.json"),
    readJson("docs/ops/PART1_BGM_TECHNICAL_PREFLIGHT.json"),
    readJson("docs/ops/PART1_BGM_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json"),
    readJson("docs/ops/PART1_950_SCORECARD_AUDIT.json"),
    readJson("package.json"),
  ]);
const packet = mutateForSelfTest(sourcePacket, selfTests);
const openTargetIds = (packet.open_targets ?? []).map((target) => target.id);
const commandText = (packet.command_order ?? []).map((item) => `${item.command ?? ""} ${item.artifact ?? ""}`).join("\n");
const source = packet.source_artifacts ?? {};
const media = packet.browser_media_preflight ?? {};
const score = packet.score_boundary ?? {};
const exportPresence = packet.export_presence ?? {};
const packageScripts = packageJson.scripts ?? {};

const checks = [
  check(
    "BGM-OPEN-001",
    "Packet schema, status, and operator readiness match the current BGM-only waiting state.",
    packet.schema === "donggrol.part1.bgm_operator_open_packet.v1" &&
      packet.pass === true &&
      packet.status === "operator_open_packet_ready_waiting_for_real_bgm_export" &&
      packet.operator_can_start === true &&
      packet.current_action === "create_bgm_context_export" &&
      currentAction.doctor_next_action === "create_bgm_context_export",
    `schema=${packet.schema}, status=${packet.status}, operator=${packet.operator_can_start}, action=${packet.current_action}, doctor=${currentAction.doctor_next_action}`,
  ),
  check(
    "BGM-OPEN-002",
    "Packet cannot claim GO, score lift, proof, autofill, or final completion.",
    packet.public_go_allowed === false &&
      packet.app_go_allowed === false &&
      packet.release_go_allowed === false &&
      packet.manual_score_autofill_allowed === false &&
      packet.proof_claimed === false &&
      packet.score_lift_allowed === false &&
      packet.final_goal_proof_allowed === false,
    `public=${packet.public_go_allowed}, app=${packet.app_go_allowed}, release=${packet.release_go_allowed}, proof=${packet.proof_claimed}, lift=${packet.score_lift_allowed}, final=${packet.final_goal_proof_allowed}`,
  ),
  check(
    "BGM-OPEN-003",
    "Score boundary keeps release evidence below 950 and conservative tracking separate.",
    Number(score.release_evidence_score ?? 1000) < 950 &&
      score.release_evidence_meets_950 === false &&
      Number(score.conservative_total ?? 0) >= 950 &&
      /product_value_tracking_not_release_readiness/i.test(score.conservative_total_usage ?? "") &&
      score.all_items_48_plus_proven === false &&
      scorecard.all_items_48_plus_proven === false,
    `release=${score.release_evidence_score}, conservative=${score.conservative_total}, usage=${score.conservative_total_usage}, all=${score.all_items_48_plus_proven}`,
  ),
  check(
    "BGM-OPEN-004",
    "Source artifact timestamps are exact copies of the current upstream artifacts.",
    source.current_action_generated_at === currentAction.generated_at &&
      source.bgm_session_launcher_generated_at === launcher.generated_at &&
      source.bgm_console_audit_generated_at === consoleAudit.generated_at &&
      source.bgm_technical_preflight_generated_at === technicalPreflight.generated_at &&
      source.bgm_closeout_status_generated_at === closeoutStatus.generated_at &&
      source.scorecard_generated_at === scorecard.generated_at,
    `packetConsole=${source.bgm_console_audit_generated_at}, currentConsole=${consoleAudit.generated_at}`,
  ),
  check(
    "BGM-OPEN-005",
    "Static media readiness is based on BGM technical preflight, 8 bound console audio sources, scene-fit gated readiness, and playback-gated export readiness.",
    media.technical_preflight_pass === true &&
      Number(media.track_count ?? 0) === 8 &&
      Number(media.html_audio_controls ?? 0) === 8 &&
      Number(media.html_audio_src_bindings ?? 0) === 8 &&
      media.audio_binding_contract_enabled === true &&
      consoleAudit.console_metrics?.audio_binding_contract_enabled === true &&
      media.scene_fit_guard_enabled === true &&
      media.html_scene_fit_guard === true &&
      consoleAudit.console_metrics?.scene_fit_guard_enabled === true &&
      consoleAudit.console_metrics?.html_scene_fit_guard === true &&
      media.playback_observation_guard_enabled === true &&
      media.html_playback_observation_guard === true &&
      consoleAudit.console_metrics?.playback_observation_guard_enabled === true &&
      consoleAudit.console_metrics?.html_playback_observation_guard === true,
    `tech=${media.technical_preflight_pass}, tracks=${media.track_count}, audio=${media.html_audio_controls}, srcs=${media.html_audio_src_bindings}, contract=${media.audio_binding_contract_enabled}, sceneFit=${media.scene_fit_guard_enabled}, playback=${media.playback_observation_guard_enabled}`,
  ),
  check(
    "BGM-OPEN-006",
    "Open targets include the packet, current action, BGM launcher, run sheet, and listening console.",
    ["operator-open-packet", "current-action-cockpit", "bgm-evidence-session-launcher", "bgm-context-run-sheet", "bgm-listening-console"].every((id) =>
      openTargetIds.includes(id),
    ) &&
      (packet.open_targets ?? []).every((target) => target.exists === true && /^file:\/\//i.test(target.file_url ?? "")),
    `targets=${openTargetIds.join(",")}`,
  ),
  check(
    "BGM-OPEN-007",
    "Command order routes through packet QA, BGM session, listening console, and confirmed closeout.",
    /ops:part1:bgm-operator-open-packet/i.test(commandText) &&
      /qa:part1:bgm-operator-open-packet/i.test(commandText) &&
      /ops:part1:bgm-evidence-session/i.test(commandText) &&
      /PART1_BGM_CHRONO_LISTENING_CONSOLE\.html/i.test(commandText) &&
      /bgm-evidence-closeout -- --confirm-real-listening/i.test(commandText) &&
      /qa:part1:bgm-evidence-closeout/i.test(commandText),
    commandText,
  ),
  check(
    "BGM-OPEN-008",
    "Browser playback is not claimed by this static packet.",
    media.browser_playback_proven === false && /static_console_audio_binding_only/i.test(media.mode ?? ""),
    `mode=${media.mode}, playback=${media.browser_playback_proven}, playwright=${media.playwright_available}`,
  ),
  check(
    "BGM-OPEN-009",
    "No real export is present, so the packet remains a pre-export operator surface.",
    exportPresence.bgm?.repo_present === false &&
      exportPresence.bgm?.downloads_present === false &&
      closeoutStatus.status === "waiting_for_operator_download" &&
      closeoutStatus.target_export_present === false,
    `repo=${exportPresence.bgm?.repo_present}, downloads=${exportPresence.bgm?.downloads_present}, closeout=${closeoutStatus.status}`,
  ),
  check(
    "BGM-OPEN-010",
    "Package scripts expose the open packet and BGM session/closeout flow.",
    Boolean(packageScripts["ops:part1:bgm-operator-open-packet"]) &&
      Boolean(packageScripts["qa:part1:bgm-operator-open-packet"]) &&
      Boolean(packageScripts["qa:part1:bgm-operator-open-packet-negative"]) &&
      Boolean(packageScripts["ops:part1:bgm-evidence-session"]) &&
      Boolean(packageScripts["ops:part1:bgm-evidence-closeout"]),
    "package script presence",
  ),
];

const failed = checks.filter((item) => !item.pass);
const reportPass = failed.length === 0;
const selfTestMode = selfTests.size > 0;
const expectedRejected = selfTestMode ? !reportPass : null;
const pass = selfTestMode ? expectedRejected === true : reportPass;
const audit = {
  schema: "donggrol.part1.bgm_operator_open_packet_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  report_pass: reportPass,
  status: reportPass ? "bgm_operator_open_packet_ready" : "bgm_operator_open_packet_invalid",
  self_tests: [...selfTests],
  expected_rejected: expectedRejected,
  public_go_allowed: false,
  failed: failed.map((item) => item.id),
  checks,
  artifacts: {
    source_json: packetPath,
    json: auditJsonPath,
    markdown: auditMdPath,
  },
};

if (!selfTestMode) {
  await mkdir(outputDir, { recursive: true });
  await writeFile(path.join(root, auditJsonPath), `${JSON.stringify(audit, null, 2)}\n`, "utf8");
  await writeFile(path.join(root, auditMdPath), renderMarkdown(audit), "utf8");
}

console.log(
  JSON.stringify(
    {
      pass: audit.pass,
      status: audit.status,
      failed: audit.failed,
      expected_rejected: audit.expected_rejected,
      public_go_allowed: audit.public_go_allowed,
      json: audit.artifacts.json,
      markdown: audit.artifacts.markdown,
    },
    null,
    2,
  ),
);

if (!pass) process.exitCode = 1;
