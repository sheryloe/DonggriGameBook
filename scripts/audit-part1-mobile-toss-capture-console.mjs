import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const consolePath = "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.json";
const htmlPath = "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html";
const challengePath = "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json";
const overlayAuditPath = "docs/ops/PART1_MANUAL_CAPTURE_OVERLAY_AUDIT.json";
const scorecardPath = "docs/ops/PART1_950_SCORECARD_AUDIT.json";
const jsonOutput = path.join(outputDir, "PART1_MOBILE_TOSS_CAPTURE_CONSOLE_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_MOBILE_TOSS_CAPTURE_CONSOLE_AUDIT.md");
const defaultCloseoutCommand = "npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture";
const directImportCommand = "npm run ops:part1:import-mobile-toss-capture -- --confirm-real-capture";

function parseArgs(argv) {
  const args = { selfTest: "" };
  for (const token of argv) {
    if (token === "--self-test-autofill") args.selfTest = "autofill";
    else if (token === "--self-test-false-go") args.selfTest = "false-go";
    else if (token === "--self-test-stale-challenge") args.selfTest = "stale-challenge";
    else if (token === "--self-test-missing-manual-capture") args.selfTest = "missing-manual-capture";
    else if (token === "--self-test-network-write") args.selfTest = "network-write";
    else if (token === "--self-test-direct-import-routing") args.selfTest = "direct-import-routing";
    else if (token === "--self-test-missing-note-quality-guard") args.selfTest = "missing-note-quality-guard";
    else if (token === "--self-test-missing-accountability-guard") args.selfTest = "missing-accountability-guard";
  }
  return args;
}

async function readJson(relativePath, fallback = null) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

async function readText(relativePath, fallback = "") {
  try {
    return await readFile(path.join(root, relativePath), "utf8");
  } catch {
    return fallback;
  }
}

function check(id, title, pass, evidence) {
  return {
    id,
    title,
    status: pass ? "pass" : "fail",
    pass: Boolean(pass),
    evidence,
  };
}

function empty(value) {
  return value === "" || value === null || value === undefined;
}

function hasNetworkWriteSurface(html) {
  return [
    /\bfetch\s*\(/iu,
    /\bXMLHttpRequest\b/iu,
    /\bsendBeacon\s*\(/iu,
    /\blocalStorage\b/iu,
    /\bsessionStorage\b/iu,
    /\bindexedDB\b/iu,
    /\bpostMessage\s*\(/iu,
    /\bWebSocket\b/iu,
  ].some((pattern) => pattern.test(html));
}

function hasAutofillSurface(html) {
  return [
    /id=["']operator["'][^>]*\svalue=/iu,
    /id=["']deviceModel["'][^>]*\svalue=/iu,
    /id=["']viewportWidth["'][^>]*\svalue=["']\d/iu,
    /id=["']firstThreeScore["'][^>]*\svalue=["']\d/iu,
    /id=["']screenshotSha256["'][^>]*\svalue=/iu,
    /<option value=["']pass["'] selected/iu,
    /<option value=["']go["'] selected/iu,
    /<option value=["']true["'] selected/iu,
  ].some((pattern) => pattern.test(html));
}

function hasNoteQualityGuard(html) {
  return (
    /function\s+noteQuality\s*\(/iu.test(html) &&
    /function\s+concreteNote\s*\(/iu.test(html) &&
    /function\s+similarNoteIndexes\s*\(/iu.test(html) &&
    /function\s+meaningfulNoteTokens\s*\(/iu.test(html) &&
    /note_quality_guard_pass/iu.test(html) &&
    /concrete_note_fields/iu.test(html) &&
    /duplicate_note_fields/iu.test(html) &&
    /similar_note_fields/iu.test(html) &&
    /download\.disabled\s*=\s*!\s*data\.ready_for_manual_import/iu.test(html) &&
    /download blocked until complete/iu.test(html)
  );
}

function hasAccountabilityGuard(html) {
  return (
    /function\s+accountableIdentity\s*\(/iu.test(html) &&
    /accountable_identity_guard_pass/iu.test(html) &&
    /identityPlaceholderKeys/iu.test(html) &&
    /non-placeholder operator|accountable operator/iu.test(html) &&
    /download\.disabled\s*=\s*!\s*data\.ready_for_manual_import/iu.test(html)
  );
}

function mutateForSelfTest(consoleData, html, mode) {
  const next = structuredClone(consoleData);
  let nextHtml = html;
  if (mode === "autofill") {
    next.default_fields.operator = "self-test";
    next.default_fields.viewport_width = 390;
    next.default_fields.first_three_minute_score = 100;
    nextHtml = html.replace('id="firstThreeScore"', 'id="firstThreeScore" value="100"');
  } else if (mode === "false-go") {
    next.public_go_allowed = true;
    next.manual_score_autofill_allowed = true;
    next.ready_for_manual_import = true;
    next.physical_toss_proven = true;
    next.use_as_proof = true;
    next.writes_filled_evidence = true;
  } else if (mode === "stale-challenge") {
    next.challenge_phrase = "DGB-P1-STALE";
    next.challenge_source_hash = "0".repeat(64);
  } else if (mode === "missing-manual-capture") {
    next.primary_capture_url = next.primary_capture_url.replace(/[?&]manualCapture=1/u, "");
    next.capture_urls = next.capture_urls.map((url) => url.replace(/[?&]manualCapture=1/u, ""));
    nextHtml = html.replaceAll("manualCapture=1", "manualCapture=0");
  } else if (mode === "network-write") {
    nextHtml = `${html}\n<script>fetch('/mobile-proof',{method:'POST'});</script>`;
  } else if (mode === "direct-import-routing") {
    next.operator_rules = (next.operator_rules ?? []).map((rule) =>
      String(rule).includes("mobile-toss-evidence-closeout") ? directImportCommand : rule,
    );
    nextHtml = html.includes(defaultCloseoutCommand)
      ? html.replaceAll(defaultCloseoutCommand, directImportCommand)
      : `${html}\n<p>${directImportCommand}</p>`;
  } else if (mode === "missing-note-quality-guard") {
    next.export_contract = { ...(next.export_contract ?? {}) };
    next.export_contract.note_quality_guard_required = false;
    next.export_contract.duplicate_note_fields_required = 3;
    next.export_contract.similar_note_fields_required = 3;
    next.operator_rules = (next.operator_rules ?? []).filter((rule) => !/substantive|distinct|note/i.test(String(rule)));
    nextHtml = html
      .replace(" id=\"downloadJson\" disabled", " id=\"downloadJson\"")
      .replace("download.disabled=!data.ready_for_manual_import", "download.disabled=false")
      .replaceAll("note_quality_guard_pass", "note_quality_guard_removed")
      .replaceAll("concrete_note_fields", "concrete_note_fields_removed")
      .replaceAll("duplicate_note_fields", "duplicate_note_fields_removed")
      .replaceAll("similar_note_fields", "similar_note_fields_removed")
      .replace("function noteQuality(fields)", "function removedNoteQuality(fields)")
      .replace("function concreteNote(value)", "function removedConcreteNote(value)")
      .replace("function similarNoteIndexes(values)", "function removedSimilarNoteIndexes(values)")
      .replace("download blocked until complete", "download bypassed");
  } else if (mode === "missing-accountability-guard") {
    next.accountability_guard = { ...(next.accountability_guard ?? {}) };
    next.accountability_guard.enabled = false;
    next.accountability_guard.rejects_placeholder_identity = false;
    next.export_contract = { ...(next.export_contract ?? {}) };
    next.export_contract.accountable_identity_guard_required = false;
    next.operator_rules = (next.operator_rules ?? []).filter((rule) => !/accountable|placeholder|operator identity/i.test(String(rule)));
    nextHtml = html
      .replace("function accountableIdentity(value)", "function removedAccountableIdentity(value)")
      .replaceAll("accountable_identity_guard_pass", "removed_accountable_identity_guard_pass")
      .replaceAll("accountable operator", "removed operator")
      .replaceAll("non-placeholder operator", "removed operator")
      .replaceAll("identityPlaceholderKeys", "removedIdentityPlaceholderKeys");
  }
  return { consoleData: next, html: nextHtml };
}

function validateConsole({ consoleData, challenge, overlayAudit, scorecard, html }) {
  const errors = [];
  const warnings = [];
  const defaults = consoleData?.default_fields ?? {};
  const captureUrls = consoleData?.capture_urls ?? [];
  const pendingIds = (scorecard?.items ?? []).filter((item) => item.floor_proven !== true).map((item) => item.id);
  const scorecard95017 = (scorecard?.items ?? []).find((item) => item.id === "950-17") ?? null;
  const scorecard95020 = (scorecard?.items ?? []).find((item) => item.id === "950-20") ?? null;
  const blankTextFields = [
    "operator",
    "device_model",
    "os_browser",
    "webview_shell",
    "test_started_at",
    "audio_unlock_observed_at",
    "first_three_minute_completed_at",
    "visible_text_transcript",
    "evidence_asset_file",
    "screenshot_sha256",
    "video_sha256",
    "touch_response_notes",
    "first_three_minute_notes",
    "notes",
  ];
  const nonBlankDefaults = blankTextFields.filter((field) => !empty(defaults[field]));
  const nonPendingDefaults = ["back_behavior_result", "scroll_result", "audio_unlock_result", "public_test_decision"].filter(
    (field) => defaults[field] !== "pending",
  );
  const numericDefaultsPresent = ["viewport_width", "first_three_minute_score"].filter((field) => !empty(defaults[field]));
  const booleanDefaultsTrue = ["challenge_phrase_visible", "operator_visual_ack"].filter((field) => defaults[field] === true);
  const htmlNetworkWrite = hasNetworkWriteSurface(html);
  const htmlAutofill = hasAutofillSurface(html);
  const htmlHasChallenge = html.includes(consoleData.challenge_phrase ?? "");
  const htmlHasBuild = /id=["']buildJson["']/iu.test(html);
  const htmlHasCopy = /id=["']copyJson["']/iu.test(html) && /navigator\.clipboard\.writeText/iu.test(html);
  const htmlHasDownload =
    /id=["']downloadJson["']/iu.test(html) &&
    /PART1_MOBILE_TOSS_CAPTURE_EXPORT\.json/iu.test(html) &&
    /new Blob/iu.test(html);
  const operatorRulesText = (consoleData?.operator_rules ?? []).join("\n");
  const hasCloseoutRouting = operatorRulesText.includes(defaultCloseoutCommand) && String(html ?? "").includes(defaultCloseoutCommand);
  const hasDirectImportRouting = operatorRulesText.includes(directImportCommand) || String(html ?? "").includes(directImportCommand);
  const noteQualityGuard = hasNoteQualityGuard(html);
  const accountabilityGuard = hasAccountabilityGuard(html);
  const operatorRulesRequireSubstantiveNotes = /substantive|distinct|24 characters|5 words/iu.test(operatorRulesText);
  const operatorRulesRequireAccountableOperator = /accountable|non-placeholder|placeholder|operator identity/iu.test(operatorRulesText);
  const htmlFieldCount = (html.match(/<(?:input|select|textarea)\b/giu) ?? []).length;

  if (consoleData?.schema !== "donggrol.part1.mobile_toss_capture_console.v1") errors.push(`invalid schema: ${consoleData?.schema ?? "missing"}`);
  if (consoleData?.source_challenge !== challengePath) errors.push(`invalid source_challenge: ${consoleData?.source_challenge ?? "missing"}`);
  if (consoleData?.challenge_phrase !== challenge?.challenge_phrase) errors.push("console challenge phrase does not match current session challenge");
  if (consoleData?.challenge_source_hash !== challenge?.challenge_source_hash) {
    errors.push("console challenge source hash does not match current session challenge");
  }
  if (consoleData?.source_overlay_audit_pass !== true || overlayAudit?.pass !== true) errors.push("manual capture overlay audit must pass before console use");
  if (consoleData?.overlay_enabled_by_default !== false) errors.push("capture overlay must remain disabled by default");
  if (!String(consoleData?.primary_capture_url ?? "").includes("manualCapture=1")) errors.push("primary capture URL must include manualCapture=1");
  if (!Array.isArray(captureUrls) || captureUrls.length < 1 || captureUrls.some((url) => !String(url).includes("manualCapture=1"))) {
    errors.push("all capture URLs must include manualCapture=1");
  }
  if (consoleData?.viewport_min !== 360 || consoleData?.viewport_max !== 430) errors.push("viewport contract must remain 360-430");
  if (consoleData?.first_three_minute_score_min !== 90) errors.push("first three minute score threshold must remain 90");
  if (consoleData?.target_export_path !== "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT.json") {
    errors.push(`invalid target_export_path: ${consoleData?.target_export_path ?? "missing"}`);
  }
  if (consoleData?.target_filled_evidence_path !== "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json") {
    errors.push(`invalid target_filled_evidence_path: ${consoleData?.target_filled_evidence_path ?? "missing"}`);
  }
  if (consoleData?.template_only !== true) errors.push("console template_only must be true");
  if (consoleData?.use_as_proof !== false) errors.push("console use_as_proof must be false");
  if (consoleData?.ready_for_manual_import !== false) errors.push("console ready_for_manual_import must be false");
  if (consoleData?.physical_toss_proven !== false) errors.push("console physical_toss_proven must be false");
  if (consoleData?.public_go_allowed !== false) errors.push("console public_go_allowed must be false");
  if (consoleData?.manual_score_autofill_allowed !== false) errors.push("console manual_score_autofill_allowed must be false");
  if (consoleData?.writes_filled_evidence !== false) errors.push("console must not write filled evidence");
  if (consoleData?.writes_asset_sidecar !== false) errors.push("console must not write asset proof sidecars");
  if (nonBlankDefaults.length > 0) errors.push(`text defaults must be blank: ${nonBlankDefaults.join(",")}`);
  if (nonPendingDefaults.length > 0) errors.push(`result defaults must remain pending: ${nonPendingDefaults.join(",")}`);
  if (numericDefaultsPresent.length > 0) errors.push(`numeric defaults must be blank/null: ${numericDefaultsPresent.join(",")}`);
  if (booleanDefaultsTrue.length > 0) errors.push(`boolean proof defaults must be false: ${booleanDefaultsTrue.join(",")}`);
  if (htmlNetworkWrite) errors.push("HTML must not include network, storage, or message write surfaces");
  if (htmlAutofill) errors.push("HTML must not prefill operator fields, scores, pass/go decisions, or hashes");
  if (!hasCloseoutRouting) errors.push("Mobile/Toss console must expose the Mobile/Toss closeout runner as the default post-download route");
  if (hasDirectImportRouting) errors.push("Mobile/Toss console must not expose the direct capture importer as the default post-download route");
  if (consoleData?.export_contract?.note_quality_guard_required !== true) errors.push("Mobile/Toss export contract must require note_quality_guard");
  if (consoleData?.export_contract?.accountable_identity_guard_required !== true) {
    errors.push("Mobile/Toss export contract must require accountable identity guard");
  }
  if (Number(consoleData?.export_contract?.duplicate_note_fields_required ?? -1) !== 0) {
    errors.push("Mobile/Toss export contract must require zero duplicate note fields");
  }
  if (Number(consoleData?.export_contract?.similar_note_fields_required ?? -1) !== 0) {
    errors.push("Mobile/Toss export contract must require zero similar note fields");
  }
  if (!operatorRulesRequireSubstantiveNotes) errors.push("Mobile/Toss operator rules must require substantive distinct notes");
  if (!operatorRulesRequireAccountableOperator) {
    errors.push("Mobile/Toss operator rules must require accountable non-placeholder operator");
  }
  if (!noteQualityGuard) errors.push("Mobile/Toss HTML must keep the note-quality download guard");
  if (consoleData?.accountability_guard?.enabled !== true) errors.push("Mobile/Toss accountability guard must be enabled");
  if (consoleData?.accountability_guard?.field !== "mobile.operator") {
    errors.push("Mobile/Toss accountability guard must cover mobile.operator");
  }
  if (consoleData?.accountability_guard?.rejects_placeholder_identity !== true) {
    errors.push("Mobile/Toss accountability guard must reject placeholder identity");
  }
  if (consoleData?.accountability_guard?.public_go_allowed !== false) {
    errors.push("Mobile/Toss accountability guard must not allow Public GO");
  }
  if (consoleData?.accountability_guard?.manual_score_autofill_allowed !== false) {
    errors.push("Mobile/Toss accountability guard must not allow score autofill");
  }
  if (!accountabilityGuard) errors.push("Mobile/Toss HTML must keep the accountable operator download guard");
  if (!htmlHasChallenge) errors.push("HTML must display the current challenge phrase");
  if (!htmlHasBuild || !htmlHasCopy || !htmlHasDownload) errors.push("HTML must expose build, copy, and download controls");
  if (htmlFieldCount < 20) errors.push(`HTML must expose the full mobile evidence field set: ${htmlFieldCount}`);
  if (!pendingIds.includes("950-17") || scorecard95017?.floor_proven === true) {
    warnings.push("950-17 should stay pending until physical mobile/Toss proof is imported");
  }
  if (!pendingIds.includes("950-20") || scorecard95020?.floor_proven === true) {
    warnings.push("950-20 should stay pending until final closure proof is imported");
  }

  return {
    pass: errors.length === 0,
    errors,
    warnings,
    metrics: {
      capture_urls: captureUrls.length,
      capture_urls_with_manual_capture: captureUrls.filter((url) => String(url).includes("manualCapture=1")).length,
      blank_text_defaults: blankTextFields.length - nonBlankDefaults.length,
      non_blank_text_defaults: nonBlankDefaults.length,
      numeric_defaults_present: numericDefaultsPresent.length,
      boolean_defaults_true: booleanDefaultsTrue.length,
      html_field_count: htmlFieldCount,
      html_has_challenge: htmlHasChallenge,
      html_has_build: htmlHasBuild,
      html_has_copy: htmlHasCopy,
      html_has_download: htmlHasDownload,
      html_note_quality_guard: noteQualityGuard,
      html_accountability_guard: accountabilityGuard,
      operator_rules_require_substantive_notes: operatorRulesRequireSubstantiveNotes,
      operator_rules_require_accountable_operator: operatorRulesRequireAccountableOperator,
      accountability_guard_enabled: consoleData?.accountability_guard?.enabled === true,
      closeout_routing: hasCloseoutRouting,
      direct_import_routing: hasDirectImportRouting,
      html_network_write_surface: htmlNetworkWrite,
      html_autofill_surface: htmlAutofill,
      asset_count: Number(consoleData?.asset_count ?? 0),
      screenshot_count: Number(consoleData?.screenshot_count ?? 0),
      video_count: Number(consoleData?.video_count ?? 0),
    },
    scorecard_950_17_status: scorecard95017?.status ?? "missing",
    scorecard_950_17_floor_proven: scorecard95017?.floor_proven === true,
    scorecard_950_20_status: scorecard95020?.status ?? "missing",
    scorecard_950_20_floor_proven: scorecard95020?.floor_proven === true,
  };
}

function renderMarkdown(report) {
  return [
    "# Part 1 Mobile/Toss Capture Console Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- status: ${report.status}`,
    `- console_path: \`${report.console_path}\``,
    `- html_path: \`${report.html_path}\``,
    `- challenge_phrase: \`${report.challenge_phrase}\``,
    `- primary_capture_url: ${report.primary_capture_url}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- manual_score_autofill_allowed: ${report.manual_score_autofill_allowed}`,
    `- ready_for_manual_import: ${report.ready_for_manual_import}`,
    `- physical_toss_proven: ${report.physical_toss_proven}`,
    `- scorecard_950_17_status: ${report.scorecard_950_17_status}`,
    `- scorecard_950_20_status: ${report.scorecard_950_20_status}`,
    `- capture_urls_with_manual_capture: ${report.metrics.capture_urls_with_manual_capture}/${report.metrics.capture_urls}`,
    `- html_field_count: ${report.metrics.html_field_count}`,
    `- html_network_write_surface: ${report.metrics.html_network_write_surface}`,
    `- html_autofill_surface: ${report.metrics.html_autofill_surface}`,
    "",
    "## Checks",
    "",
    "| id | status | evidence |",
    "| --- | --- | --- |",
    ...report.checks.map((item) => `| ${item.id} | ${item.status} | ${String(item.evidence).replaceAll("|", "/")} |`),
    "",
    "## Errors",
    "",
    ...(report.errors.length ? report.errors.map((item) => `- ${item}`) : ["- none"]),
    "",
  ].join("\n");
}

async function buildReport(consoleDataInput = null, htmlInput = null) {
  const [consoleData, html, challenge, overlayAudit, scorecard] = await Promise.all([
    consoleDataInput ?? readJson(consolePath, {}),
    htmlInput ?? readText(htmlPath),
    readJson(challengePath, {}),
    readJson(overlayAuditPath, {}),
    readJson(scorecardPath, {}),
  ]);
  const validation = validateConsole({ consoleData, challenge, overlayAudit, scorecard, html });
  const checks = [
    check(
      "MOBILE-CONSOLE-001",
      "Console must stay non-proof, non-GO, and non-autofill by default.",
      consoleData.template_only === true &&
        consoleData.use_as_proof === false &&
        consoleData.ready_for_manual_import === false &&
        consoleData.physical_toss_proven === false &&
        consoleData.public_go_allowed === false &&
        consoleData.manual_score_autofill_allowed === false,
      `template=${consoleData.template_only}, proof=${consoleData.use_as_proof}, ready=${consoleData.ready_for_manual_import}, physical=${consoleData.physical_toss_proven}, go=${consoleData.public_go_allowed}, autofill=${consoleData.manual_score_autofill_allowed}`,
    ),
    check(
      "MOBILE-CONSOLE-002",
      "Capture URLs must include manualCapture=1 and current challenge phrase.",
      validation.metrics.capture_urls >= 1 &&
        validation.metrics.capture_urls_with_manual_capture === validation.metrics.capture_urls &&
        consoleData.primary_capture_url?.includes("manualCapture=1") &&
        consoleData.challenge_phrase === challenge.challenge_phrase,
      `urls=${validation.metrics.capture_urls_with_manual_capture}/${validation.metrics.capture_urls}, primary=${consoleData.primary_capture_url}, challenge=${consoleData.challenge_phrase}`,
    ),
    check(
      "MOBILE-CONSOLE-003",
      "Operator fields must start blank/pending/false.",
      validation.metrics.non_blank_text_defaults === 0 &&
        validation.metrics.numeric_defaults_present === 0 &&
        validation.metrics.boolean_defaults_true === 0,
      `nonBlank=${validation.metrics.non_blank_text_defaults}, numeric=${validation.metrics.numeric_defaults_present}, booleanTrue=${validation.metrics.boolean_defaults_true}`,
    ),
    check(
      "MOBILE-CONSOLE-004",
      "HTML must expose a draft export workflow without network/storage writes.",
      validation.metrics.html_has_challenge === true &&
        validation.metrics.html_has_build === true &&
        validation.metrics.html_has_copy === true &&
        validation.metrics.html_has_download === true &&
        validation.metrics.html_network_write_surface === false &&
        validation.metrics.html_autofill_surface === false,
      `challenge=${validation.metrics.html_has_challenge}, build=${validation.metrics.html_has_build}, copy=${validation.metrics.html_has_copy}, download=${validation.metrics.html_has_download}, network=${validation.metrics.html_network_write_surface}, autofill=${validation.metrics.html_autofill_surface}`,
    ),
    check(
      "MOBILE-CONSOLE-005",
      "Scorecard must keep 950-17 and 950-20 pending until real mobile evidence is imported.",
      validation.scorecard_950_17_floor_proven === false && validation.scorecard_950_20_floor_proven === false,
      `950-17=${validation.scorecard_950_17_status}/${validation.scorecard_950_17_floor_proven}, 950-20=${validation.scorecard_950_20_status}/${validation.scorecard_950_20_floor_proven}`,
    ),
    check(
      "MOBILE-CONSOLE-006",
      "Operator guidance routes through the Mobile/Toss evidence closeout runner, not the direct importer.",
      validation.metrics.closeout_routing === true && validation.metrics.direct_import_routing === false,
      `closeout=${validation.metrics.closeout_routing}, directImport=${validation.metrics.direct_import_routing}`,
    ),
    check(
      "MOBILE-CONSOLE-007",
      "Mobile/Toss export download remains locked behind substantive distinct notes.",
      consoleData.export_contract?.note_quality_guard_required === true &&
        Number(consoleData.export_contract?.duplicate_note_fields_required ?? -1) === 0 &&
        Number(consoleData.export_contract?.similar_note_fields_required ?? -1) === 0 &&
        validation.metrics.operator_rules_require_substantive_notes === true &&
        validation.metrics.html_note_quality_guard === true,
      `contract=${consoleData.export_contract?.note_quality_guard_required}, duplicateRequired=${consoleData.export_contract?.duplicate_note_fields_required}, similarRequired=${consoleData.export_contract?.similar_note_fields_required}, rules=${validation.metrics.operator_rules_require_substantive_notes}, html=${validation.metrics.html_note_quality_guard}`,
    ),
    check(
      "MOBILE-CONSOLE-008",
      "Mobile/Toss export download remains locked behind an accountable non-placeholder operator.",
      consoleData.export_contract?.accountable_identity_guard_required === true &&
        validation.metrics.accountability_guard_enabled === true &&
        validation.metrics.operator_rules_require_accountable_operator === true &&
        validation.metrics.html_accountability_guard === true,
      `contract=${consoleData.export_contract?.accountable_identity_guard_required}, guard=${validation.metrics.accountability_guard_enabled}, rules=${validation.metrics.operator_rules_require_accountable_operator}, html=${validation.metrics.html_accountability_guard}`,
    ),
  ];
  const allErrors = [...validation.errors, ...checks.filter((item) => !item.pass).map((item) => `${item.id}: ${item.evidence}`)];
  const failed = checks.filter((item) => !item.pass);
  return {
    schema: "donggrol.part1.mobile_toss_capture_console_audit.v1",
    generated_at: new Date().toISOString(),
    pass: allErrors.length === 0,
    status: allErrors.length === 0 ? "console_ready_for_operator_capture" : "console_invalid",
    console_path: consolePath,
    html_path: htmlPath,
    challenge_phrase: consoleData.challenge_phrase ?? "",
    primary_capture_url: consoleData.primary_capture_url ?? "",
    target_export_path: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT.json",
    public_go_allowed: false,
    manual_score_autofill_allowed: false,
    ready_for_manual_import: false,
    physical_toss_proven: false,
    scorecard_950_17_status: validation.scorecard_950_17_status,
    scorecard_950_17_floor_proven: validation.scorecard_950_17_floor_proven,
    scorecard_950_20_status: validation.scorecard_950_20_status,
    scorecard_950_20_floor_proven: validation.scorecard_950_20_floor_proven,
    metrics: validation.metrics,
    errors: allErrors,
    warnings: validation.warnings,
    checks,
    failed: failed.map((item) => ({ id: item.id, evidence: item.evidence })),
    artifacts: {
      json: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE_AUDIT.json",
      markdown: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE_AUDIT.md",
    },
  };
}

async function runSelfTest(mode) {
  const [consoleData, html] = await Promise.all([readJson(consolePath, {}), readText(htmlPath)]);
  const mutated = mutateForSelfTest(consoleData, html, mode);
  const report = await buildReport(mutated.consoleData, mutated.html);
  const ok = report.pass === false && report.errors.length > 0;
  console.log(
    JSON.stringify(
      {
        self_test: mode,
        pass: ok,
        expected_rejected: ok,
        report_pass: report.pass,
        status: report.status,
        errors: report.errors,
        metrics: report.metrics,
      },
      null,
      2,
    ),
  );
  if (!ok) process.exitCode = 1;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.selfTest) {
    await runSelfTest(args.selfTest);
    return;
  }
  const report = await buildReport();
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, renderMarkdown(report), "utf8");
  console.log(
    JSON.stringify(
      {
        pass: report.pass,
        status: report.status,
        challenge_phrase: report.challenge_phrase,
        capture_urls_with_manual_capture: report.metrics.capture_urls_with_manual_capture,
        capture_urls: report.metrics.capture_urls,
        public_go_allowed: report.public_go_allowed,
        manual_score_autofill_allowed: report.manual_score_autofill_allowed,
        ready_for_manual_import: report.ready_for_manual_import,
        physical_toss_proven: report.physical_toss_proven,
        scorecard_950_17_status: report.scorecard_950_17_status,
        failed: report.failed.length,
        json: report.artifacts.json,
        markdown: report.artifacts.markdown,
      },
      null,
      2,
    ),
  );
  if (!report.pass) process.exitCode = 1;
}

await main();
