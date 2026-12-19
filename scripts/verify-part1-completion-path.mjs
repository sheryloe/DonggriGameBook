import { mkdir, readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_COMPLETION_PATH_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_COMPLETION_PATH_AUDIT.md");

function runStep(id, title, args, options = {}) {
  const result = spawnSync(process.execPath, args, { cwd: root, encoding: "utf8", shell: false });
  const stdout = result.stdout ?? "";
  const stderr = result.stderr ?? "";
  const exitCode = typeof result.status === "number" ? result.status : 1;
  const parsed = parseLastJson(stdout);
  const expectedExitCodes = options.expectedExitCodes ?? [0];
  const status = expectedExitCodes.includes(exitCode) ? "pass" : "fail";
  return {
    id,
    title,
    command: `${process.execPath} ${args.join(" ")}`,
    status,
    exit_code: exitCode,
    parsed,
    stdout_tail: status === "fail" ? tail(stdout) : "",
    stderr_tail: status === "fail" ? tail(stderr) : "",
  };
}

function parseLastJson(text) {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const start = trimmed.lastIndexOf("\n{");
  const jsonText = start >= 0 ? trimmed.slice(start + 1) : trimmed;
  try {
    return JSON.parse(jsonText);
  } catch {
    return null;
  }
}

function tail(text, max = 1200) {
  const value = String(text ?? "").trim();
  return value.length > max ? value.slice(-max) : value;
}

async function readJson(relativePath) {
  const text = await readFile(path.join(root, relativePath), "utf8");
  return JSON.parse(text.replace(/^\uFEFF/u, ""));
}

function summary(step) {
  const parsed = step.parsed ?? {};
  if (step.id === "PATH-000") return `sddApproval=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed}, approval=${parsed.required_approval}`;
  if (step.id === "PATH-000A") return `packet=${parsed.schema}, ttsLines=${parsed.tts_lines}, auto=${parsed.auto_gates}, manual=${parsed.manual_gates}`;
  if (step.id === "PATH-001") return `checks=${parsed.checks}, audio=${parsed.audio}, scoreFieldSets=${parsed.scoreFieldSets}`;
  if (step.id === "PATH-002") return `valid=${parsed.valid_structure}, ready=${parsed.public_test_ready}, gates=${JSON.stringify(parsed.gates)}`;
  if (step.id === "PATH-003") return `expectedRejected=${parsed.expected_rejected}, ready=${parsed.public_test_ready}, errors=${parsed.errors}, warnings=${parsed.warnings}`;
  if (step.id === "PATH-003D") return `lowTtsAverageRejected=${parsed.expected_rejected}, ready=${parsed.public_test_ready}, errors=${parsed.errors}, warnings=${parsed.warnings}, gates=${JSON.stringify(parsed.gates)}`;
  if (step.id === "PATH-003E") return `criticalTtsDefectRejected=${parsed.expected_rejected}, ready=${parsed.public_test_ready}, errors=${parsed.errors}, warnings=${parsed.warnings}, gates=${JSON.stringify(parsed.gates)}`;
  if (step.id === "PATH-003F") return `regenerationNoNotesRejected=${parsed.expected_rejected}, ready=${parsed.public_test_ready}, errors=${parsed.errors}, warnings=${parsed.warnings}, gates=${JSON.stringify(parsed.gates)}`;
  if (step.id === "PATH-003G") return `regenerationUnknownDecisionRejected=${parsed.expected_rejected}, ready=${parsed.public_test_ready}, errors=${parsed.errors}, warnings=${parsed.warnings}, gates=${JSON.stringify(parsed.gates)}`;
  if (step.id === "PATH-003H") return `mobileLowScoreRejected=${parsed.expected_rejected}, ready=${parsed.public_test_ready}, errors=${parsed.errors}, warnings=${parsed.warnings}, gates=${JSON.stringify(parsed.gates)}`;
  if (step.id === "PATH-003I") return `mobileAudioFailRejected=${parsed.expected_rejected}, ready=${parsed.public_test_ready}, errors=${parsed.errors}, warnings=${parsed.warnings}, gates=${JSON.stringify(parsed.gates)}`;
  if (step.id === "PATH-003J") return `mobileViewportRejected=${parsed.expected_rejected}, ready=${parsed.public_test_ready}, errors=${parsed.errors}, warnings=${parsed.warnings}, gates=${JSON.stringify(parsed.gates)}`;
  if (step.id === "PATH-003K") return `unlinkedAssetRejected=${parsed.expected_rejected}, ready=${parsed.public_test_ready}, errors=${parsed.errors}, warnings=${parsed.warnings}, gates=${JSON.stringify(parsed.gates)}`;
  if (step.id === "PATH-003L") return `stalePacketRejected=${parsed.expected_rejected}, ready=${parsed.public_test_ready}, errors=${parsed.errors}, warnings=${parsed.warnings}, gates=${JSON.stringify(parsed.gates)}`;
  if (step.id === "PATH-003M") return `futureTimestampRejected=${parsed.expected_rejected}, ready=${parsed.public_test_ready}, errors=${parsed.errors}, warnings=${parsed.warnings}, gates=${JSON.stringify(parsed.gates)}`;
  if (step.id === "PATH-003N") return `reverseTimestampRejected=${parsed.expected_rejected}, ready=${parsed.public_test_ready}, errors=${parsed.errors}, warnings=${parsed.warnings}, gates=${JSON.stringify(parsed.gates)}`;
  if (step.id === "PATH-003J5") return `missingChallengeRejected=${parsed.expected_rejected}, challenge=${parsed.manual_session_challenge_pass}, errors=${parsed.errors}`;
  if (step.id === "PATH-003J6") return `staleChallengeRejected=${parsed.expected_rejected}, challenge=${parsed.manual_session_challenge_pass}, errors=${parsed.errors}`;
  if (step.id === "PATH-003J7") return `challengeNotVisibleRejected=${parsed.expected_rejected}, challenge=${parsed.manual_session_challenge_pass}, errors=${parsed.errors}`;
  if (step.id === "PATH-003J8") return `challengeAssetBindingRejected=${parsed.expected_rejected}, assetBinding=${parsed.manual_session_challenge_asset_binding_pass}, errors=${parsed.errors}`;
  if (step.id === "PATH-003J9") return `staleChallengePacketRejected=${parsed.expected_rejected}, challengeFresh=${parsed.manual_session_challenge_freshness_pass}, errors=${parsed.errors}`;
  if (step.id === "PATH-018E2") return `assetProofTemplates=${parsed.status}, templates=${parsed.template_count}, assets=${parsed.asset_count}, publicGo=${parsed.public_go_allowed}`;
  if (step.id === "PATH-018E3") return `assetProofTemplateAudit=${parsed.pass}, templates=${parsed.template_count}, failed=${JSON.stringify(parsed.failed)}`;
  if (step.id === "PATH-018E4") return `assetProofTemplateAutofillRejected=${parsed.expected_self_test_rejected}, failed=${JSON.stringify(parsed.failed)}`;
  if (step.id === "PATH-018E5") return `assetProofTemplateFalseGoRejected=${parsed.expected_self_test_rejected}, failed=${JSON.stringify(parsed.failed)}`;
  if (step.id === "PATH-018E6") return `assetProofBinder=${parsed.status}, writeRequested=${parsed.write_requested}, writes=${parsed.writes_completed_proof_sidecars}, publicGo=${parsed.public_go_allowed}`;
  if (step.id === "PATH-018E7") return `assetProofBinderAudit=${parsed.pass}, status=${parsed.status}, failed=${JSON.stringify(parsed.failed)}`;
  if (step.id === "PATH-018E8") return `assetProofBinderMissingConfirmRejected=${parsed.pass}, errors=${parsed.errors?.join?.("/") ?? parsed.errors}`;
  if (step.id === "PATH-018E9") return `assetProofBinderMissingPhraseRejected=${parsed.pass}, errors=${parsed.errors?.join?.("/") ?? parsed.errors}`;
  if (step.id === "PATH-018E10") return `assetProofBinderFalseGoRejected=${parsed.expected_self_test_rejected}, failed=${JSON.stringify(parsed.failed)}`;
  if (step.id === "PATH-003B") return `manualImporterContract=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed}`;
  if (step.id === "PATH-003B2") return `packet=${parsed.schema}, ttsLines=${parsed.tts_lines}, auto=${parsed.auto_gates}, manual=${parsed.manual_gates}`;
  if (step.id === "PATH-003B3") return `goalBoard=${parsed.verdict}, automatic=${parsed.automatic_done}, blockers=${parsed.pending_blocker_count}`;
  if (step.id === "PATH-003C") return `koreanOpsAfterImporter=${parsed.pass}, files=${parsed.files_checked}, findings=${parsed.files_with_findings}, missingSnippets=${parsed.missing_snippets}`;
  if (step.id === "PATH-004") return `selfTestPass=${parsed.pass}, errors=${parsed.errors}, warnings=${parsed.warnings}`;
  if (step.id === "PATH-004B") return `contractSchema=${parsed.input_schema}, lenses=${parsed.required_lenses?.length}, minFlash=${parsed.score_contract?.flash_score_minimum}, minPro=${parsed.score_contract?.pro_score_minimum}`;
  if (step.id === "PATH-004C") return `template=${parsed.schema}, lenses=${parsed.required_lenses}, target=${parsed.target_output_artifact}`;
  if (step.id === "PATH-004D") return `templateAudit=${parsed.pass}, checks=${parsed.checks}, misuseRejected=${parsed.misuse_rejected}`;
  if (step.id === "PATH-004D2") return `templateSixLensPolicyRejected=${parsed.expected_rejected}, pass=${parsed.pass}, rejected=${parsed.rejected_check}`;
  if (step.id === "PATH-004E") return `closeoutRunbook=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed}, mojibake=${parsed.mojibake_findings}`;
  if (step.id === "PATH-004E2") return `closeoutHumanScoreGuardRejected=${parsed.expected_rejected}, pass=${parsed.pass}, failed=${parsed.failed_required_snippets?.join?.("/") ?? ""}`;
  if (step.id === "PATH-004E3") return `closeoutChain=${parsed.pass}, execute=${parsed.execute}, pre=${parsed.pre_review_steps}, post=${parsed.post_review_steps}, publicGo=${parsed.public_go_allowed}`;
  if (step.id === "PATH-004F") return `unexpectedLensRejected=${parsed.expected_rejected}, pass=${parsed.pass}, errors=${parsed.errors}, warnings=${parsed.warnings}`;
  if (step.id === "PATH-004G") return `manifestFiles=${parsed.files}, json=${parsed.json}`;
  if (step.id === "PATH-004H") return `releaseFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, guardians=${parsed.missing_guardian_files}`;
  if (step.id === "PATH-005") return `selfTestGoal=${parsed.goal_achieved}, ready=${parsed.public_test_ready}`;
  if (step.id === "PATH-005B") return `goalReleaseStaleRejected=${parsed.expected_rejected}, goal=${parsed.goal_achieved}, ready=${parsed.public_test_ready}, fail=${parsed.fail}`;
  if (step.id === "PATH-006") return `readyForReview=${parsed.ready_for_post_manual_review}, output=${parsed.output_artifact}`;
  if (step.id === "PATH-006B") return `reviewPacketAudit=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed}, readyForReview=${parsed.ready_for_post_manual_review}`;
  if (step.id === "PATH-006C") return `reviewPacketStaleFingerprintRejected=${parsed.expected_rejected}, pass=${parsed.pass}, rejected=${parsed.rejected_check}`;
  if (step.id === "PATH-006D") return `reviewPacketExtraLensPolicyRejected=${parsed.expected_rejected}, pass=${parsed.pass}, rejected=${parsed.rejected_check}`;
  if (step.id === "PATH-006E") return `geminiPrompt=${parsed.ready_for_post_manual_review}, output=${parsed.required_output_artifact}, usage=${parsed.usage_log_artifact}`;
  if (step.id === "PATH-006F") return `geminiPromptAudit=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed}, readyForReview=${parsed.ready_for_post_manual_review}`;
  if (step.id === "PATH-006G") return `geminiPromptUsageContractRejected=${parsed.expected_rejected}, pass=${parsed.pass}, rejected=${parsed.rejected_check}`;
  if (step.id === "PATH-006H") return `geminiReviewRunner=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed?.join?.("/") ?? parsed.failed}, publicGo=${parsed.public_go_allowed}`;
  if (step.id === "PATH-007") return `currentPostManualPass=${parsed.pass}, errors=${parsed.errors}, manualPass=${parsed.manual_pass}, gateReady=${parsed.gate_ready}`;
  if (step.id === "PATH-008") return `ready=${parsed.public_test_ready}, releaseGo=${parsed.release_go_pass}, releaseFresh=${parsed.release_candidate_fresh}, pass=${parsed.gate_counts?.pass}, tracked=${parsed.gate_counts?.tracked}, fail=${parsed.gate_counts?.fail}`;
  if (step.id === "PATH-008B") return `forgedManualStatusRejected=${parsed.expected_rejected}, ready=${parsed.public_test_ready}, releaseGo=${parsed.release_go_pass}, gates=${JSON.stringify(parsed.manual_gate_statuses)}`;
  if (step.id === "PATH-008C") return `releaseGoInconsistentRejected=${parsed.expected_rejected}, ready=${parsed.public_test_ready}, publicGateReady=${parsed.public_gate_ready}, releaseGoFreshness=${parsed.release_go_allowed_by_freshness}`;
  if (step.id === "PATH-008D") return `manifestFiles=${parsed.files}, json=${parsed.json}`;
  if (step.id === "PATH-008E") return `releaseFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, guardians=${parsed.missing_guardian_files}`;
  if (step.id === "PATH-010") return `sourceRuntime=${parsed.pass}, checked=${parsed.checked_chapters}, failed=${parsed.failed_chapters}, order=${parsed.order_pass}`;
  if (step.id === "PATH-010A") return `ch01First10=${parsed.pass}, focused=${parsed.focused_events}/${parsed.focused_event_ids?.length}, choices=${parsed.choices}, lowSignal=${parsed.low_signal_choices}, truncatedLabels=${parsed.truncated_labels}`;
  if (step.id === "PATH-010A2") return `repeatPreviewRejected=${parsed.expected_rejected}, pass=${parsed.pass}, failedChecks=${parsed.failed_checks?.join?.("/")}`;
  if (step.id === "PATH-010A3") return `lowSignalRejected=${parsed.expected_rejected}, pass=${parsed.pass}, failedChecks=${parsed.failed_checks?.join?.("/")}`;
  if (step.id === "PATH-010A4") return `truncatedLabelRejected=${parsed.expected_rejected}, pass=${parsed.pass}, failedChecks=${parsed.failed_checks?.join?.("/")}`;
  if (step.id === "PATH-010A5") return `agencyOutcomes=${parsed.pass}, splitChoices=${parsed.split_choices}, splitSourceEvents=${parsed.split_source_events}, outcomeEvents=${parsed.outcome_events}`;
  if (step.id === "PATH-010A6") return `agencySameNextRejected=${parsed.expected_rejected}, pass=${parsed.pass}, failedChecks=${parsed.failed_checks?.join?.("/")}`;
  if (step.id === "PATH-010A7") return `missingOutcomeRejected=${parsed.expected_rejected}, pass=${parsed.pass}, failedChecks=${parsed.failed_checks?.join?.("/")}`;
  if (step.id === "PATH-010A8") return `thinOutcomeRejected=${parsed.expected_rejected}, pass=${parsed.pass}, failedChecks=${parsed.failed_checks?.join?.("/")}`;
  if (step.id === "PATH-010A9") return `bossLock=${parsed.pass}, mainBossEvents=${parsed.main_boss_events}, aftermath=${parsed.aftermath_targets}, conditional=${parsed.conditional_choices}, requires=${parsed.required_connections}, lockedHints=${parsed.locked_hint_count}`;
  if (step.id === "PATH-010A10") return `bossAftermathRejected=${parsed.expected_rejected}, pass=${parsed.pass}, failedChecks=${parsed.failed_checks?.join?.("/")}`;
  if (step.id === "PATH-010A11") return `lockTeachingRejected=${parsed.expected_rejected}, pass=${parsed.pass}, failedChecks=${parsed.failed_checks?.join?.("/")}`;
  if (step.id === "PATH-010A12") return `repeatedBossCarryRejected=${parsed.expected_rejected}, pass=${parsed.pass}, failedChecks=${parsed.failed_checks?.join?.("/")}`;
  if (step.id === "PATH-010B") return `extraction=${parsed.pass}, p0=${parsed.p0Count}, p1=${parsed.p1Count}, sameNextMulti=${parsed.sameNextMulti}, sameNextStatOnly=${parsed.sameNextStatOnly}`;
  if (step.id === "PATH-010C") return `sameNextRegressionRejected=${parsed.expected_rejected}, pass=${parsed.pass}, rejected=${parsed.rejected_rules?.join?.("/")}`;
  if (step.id === "PATH-010D") return `conditionSafety=${parsed.pass}, unknown=${parsed.unknown_condition_count}, checks=${parsed.checks}, failed=${parsed.failed}`;
  if (step.id === "PATH-010E") return `unknownConditionRejected=${parsed.expected_rejected}, pass=${parsed.pass}, rejected=${parsed.rejected_condition}`;
  if (step.id === "PATH-011") return `goalScope=${parsed.pass}, checks=${parsed.checks}, fail=${parsed.fail}, manualEvidenceRequired=${parsed.manual_evidence_required}`;
  if (step.id === "PATH-011A") return `ch01First10RepeatScopeRejected=${parsed.expected_rejected}, pass=${parsed.pass}, failedScopes=${parsed.failed_scope_ids?.join?.("/")}`;
  if (step.id === "PATH-011A2") return `sameNextScopeRejected=${parsed.expected_rejected}, pass=${parsed.pass}, failedScopes=${parsed.failed_scope_ids?.join?.("/")}`;
  if (step.id === "PATH-011B") return `bossAftermathScopeRejected=${parsed.expected_rejected}, pass=${parsed.pass}, failedScopes=${parsed.failed_scope_ids?.join?.("/")}`;
  if (step.id === "PATH-011C") return `lockedRouteTeachingScopeRejected=${parsed.expected_rejected}, pass=${parsed.pass}, failedScopes=${parsed.failed_scope_ids?.join?.("/")}`;
  if (step.id === "PATH-012") return `geminiDirector=${parsed.pass}, proRuns=${parsed.pro_runs}, flashRuns=${parsed.flash_runs}, required=${parsed.passed_runs}/${parsed.required_runs}`;
  if (step.id === "PATH-012A") return `genericScopeRejected=${parsed.expected_rejected}, geminiDirector=${parsed.pass}, required=${parsed.passed_runs}/${parsed.required_runs}, scopeEnforced=${parsed.scope_enforced}, evidenceAnchorEnforced=${parsed.evidence_anchor_enforced}`;
  if (step.id === "PATH-012B") return `geminiUsage=${parsed.pass}, proRuns=${parsed.pro_runs}, flashRuns=${parsed.flash_runs}, required=${parsed.passed_runs}/${parsed.required_runs}, failedChecks=${parsed.failed_checks}`;
  if (step.id === "PATH-012C") return `evaluationCurrentness=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed}, publicGo=${parsed.public_go_allowed}`;
  if (step.id === "PATH-012D") return `staleCurrentCouncilRejected=${parsed.expected_rejected}, pass=${parsed.pass}, failed=${parsed.failed}, publicGo=${parsed.public_go_allowed}`;
  if (step.id === "PATH-013") return `koreanSurface=${parsed.pass}, files=${parsed.files_checked}, findings=${parsed.files_with_findings}, findingCount=${parsed.finding_count}`;
  if (step.id === "PATH-013B") return `releaseReviewSurface=${parsed.pass}, checks=${parsed.checks?.length ?? parsed.checks}, failed=${parsed.checks?.filter?.((item) => item.status !== "pass").length ?? parsed.failed}`;
  if (step.id === "PATH-013C") return `goalBoard=${parsed.verdict}, automatic=${parsed.automatic_done}, blockers=${parsed.pending_blocker_count}`;
  if (step.id === "PATH-013D") return `packet=${parsed.schema}, ttsLines=${parsed.tts_lines}, auto=${parsed.auto_gates}, manual=${parsed.manual_gates}`;
  if (step.id === "PATH-014") return `koreanOps=${parsed.pass}, files=${parsed.files_checked}, findings=${parsed.files_with_findings}, missingSnippets=${parsed.missing_snippets}`;
  if (step.id === "PATH-014D") return `koreanOpsMojibakeRejected=${parsed.expected_rejected}, pass=${parsed.pass}, findings=${parsed.findings?.length ?? 0}`;
  if (step.id === "PATH-014C") return `conservativeScoreKorean=${parsed.pass}, score=${parsed.score}, minCategory=${parsed.minCategory}, minReviewer=${parsed.minReviewer}, failed=${parsed.failed}`;
  if (step.id === "PATH-014B") return `manualDocsPreserve=${parsed.pass}, checks=${parsed.checks?.length}, failed=${parsed.failed}`;
  if (step.id === "PATH-014E") return `mobileLifecycle=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed}, audio=${JSON.stringify(parsed.by_area?.audio ?? {})}`;
  if (step.id === "PATH-015") return `mobileCdp=${parsed.pass}, viewport=${parsed.viewportWidth}, overflow=${parsed.horizontalOverflow}, unlocks=${parsed.audio?.unlockSuccesses}, final=${parsed.finalScreen}`;
  if (step.id === "PATH-015A") return `tossFeasibility=${parsed.pass}, candidate=${parsed.toss_inapp_candidate}, physical=${parsed.physical_toss_proven}, item95017=${parsed.scorecard_950_17_status}`;
  if (step.id === "PATH-016") return `tts20=${parsed.pass}, ready=${parsed.summary?.pass}/${parsed.summary?.total}, humanListening=${parsed.summary?.human_listening_required}`;
  if (step.id === "PATH-018C2G") return `ttsConsole=${parsed.schema}, rows=${parsed.rows}, publicGo=${parsed.public_go_allowed}, autofill=${parsed.manual_score_autofill_allowed}`;
  if (step.id === "PATH-018C2H") return `ttsConsoleAudit=${parsed.pass}, status=${parsed.status}, rows=${parsed.rows}, failed=${parsed.failed}`;
  if (step.id === "PATH-018C2I") return `ttsConsoleAutofillRejected=${parsed.expected_rejected}, errors=${parsed.errors?.length}`;
  if (step.id === "PATH-018C2J") return `ttsConsoleFalseGoRejected=${parsed.expected_rejected}, errors=${parsed.errors?.length}`;
  if (step.id === "PATH-018C2K") return `ttsConsoleStalePacketRejected=${parsed.expected_rejected}, errors=${parsed.errors?.length}`;
  if (step.id === "PATH-018C2L") return `ttsConsoleOwnerClaimRejected=${parsed.expected_rejected}, errors=${parsed.errors?.length}`;
  if (step.id === "PATH-018C2M") return `ttsConsoleNetworkWriteRejected=${parsed.expected_rejected}, errors=${parsed.errors?.length}`;
  if (step.id === "PATH-017") return `packet=${parsed.schema}, ttsLines=${parsed.tts_lines}, auto=${parsed.auto_gates}, manual=${parsed.manual_gates}`;
  if (step.id === "PATH-018") return `packetAudit=${parsed.pass}, checks=${parsed.checks}, audio=${parsed.audio}, scoreFields=${parsed.scoreFieldSets}`;
  if (step.id === "PATH-018A1") return `challenge=${parsed.challenge_phrase}, nonce=${parsed.challenge_nonce}`;
  if (step.id === "PATH-018A2") return `challengeAudit=${parsed.pass}, failed=${parsed.failed?.join?.("/") ?? parsed.failed}`;
  if (step.id === "PATH-018A8") return `mobileConsole=${parsed.status}, assetCount=${parsed.asset_count}, publicGo=${parsed.public_go_allowed}, ready=${parsed.ready_for_manual_import}, physical=${parsed.physical_toss_proven}`;
  if (step.id === "PATH-018A9") return `mobileConsoleAudit=${parsed.pass}, status=${parsed.status}, failed=${parsed.failed?.join?.("/") ?? parsed.failed}`;
  if (step.id === "PATH-018A10") return `mobileConsoleAutofillRejected=${parsed.expected_rejected}, status=${parsed.status}, errors=${parsed.errors?.join?.("/") ?? parsed.errors}`;
  if (step.id === "PATH-018A11") return `mobileConsoleFalseGoRejected=${parsed.expected_rejected}, status=${parsed.status}, errors=${parsed.errors?.join?.("/") ?? parsed.errors}`;
  if (step.id === "PATH-018A12") return `mobileConsoleStaleChallengeRejected=${parsed.expected_rejected}, status=${parsed.status}, errors=${parsed.errors?.length ?? 0}`;
  if (step.id === "PATH-018A13") return `mobileConsoleManualCaptureUrlRejected=${parsed.expected_rejected}, status=${parsed.status}, errors=${parsed.errors?.length ?? 0}`;
  if (step.id === "PATH-018A14") return `mobileConsoleNetworkWriteRejected=${parsed.expected_rejected}, status=${parsed.status}, errors=${parsed.errors?.length ?? 0}`;
  if (step.id === "PATH-018A15") return `mobileExportAudit=${parsed.pass}, status=${parsed.status}, present=${parsed.export_present}, ready=${parsed.export_ready_for_filled_evidence}`;
  if (step.id === "PATH-018A16") return `mobileExportValid=${parsed.pass}, status=${parsed.status}, ready=${parsed.export_ready_for_filled_evidence}`;
  if (step.id === "PATH-018A17") return `mobileExportStaleChallengeRejected=${parsed.expected_rejected}, errors=${parsed.errors?.join?.("/") ?? parsed.errors}`;
  if (step.id === "PATH-018A18") return `mobileExportShortSessionRejected=${parsed.expected_rejected}, errors=${parsed.errors?.join?.("/") ?? parsed.errors}`;
  if (step.id === "PATH-018A19") return `mobileExportLowScoreRejected=${parsed.expected_rejected}, errors=${parsed.errors?.join?.("/") ?? parsed.errors}`;
  if (step.id === "PATH-018A20") return `mobileExportAssetUnboundRejected=${parsed.expected_rejected}, errors=${parsed.errors?.join?.("/") ?? parsed.errors}`;
  if (step.id === "PATH-018A21") return `mobileExportFalseGoRejected=${parsed.expected_rejected}, errors=${parsed.errors?.join?.("/") ?? parsed.errors}`;
  if (step.id === "PATH-018A22") return `mobileExportThinNotesRejected=${parsed.expected_rejected}, errors=${parsed.errors?.join?.("/") ?? parsed.errors}`;
  if (step.id === "PATH-018A23") return `mobileExportInvalidHashRejected=${parsed.expected_rejected}, errors=${parsed.errors?.join?.("/") ?? parsed.errors}`;
  if (step.id === "PATH-018A24") return `mobileApply=${parsed.pass}, status=${parsed.status}, export=${parsed.export_present}, ttsReady=${parsed.tts_filled_evidence_ready}, writes=${parsed.output_written}`;
  if (step.id === "PATH-018A25") return `mobileApplyValidSelfTest=${parsed.pass}, status=${parsed.status}, outputReady=${parsed.output_public_test_ready}`;
  if (step.id === "PATH-018A26") return `mobileApplyNoTtsSelfTest=${parsed.pass}, status=${parsed.status}, outputReady=${parsed.output_public_test_ready}`;
  if (step.id === "PATH-018A27") return `mobileApplyInvalidAuditRejected=${parsed.pass}, status=${parsed.status}, errors=${parsed.errors?.join?.("/") ?? parsed.errors}`;
  if (step.id === "PATH-018A28") return `mobileApplyFalseGoRejected=${parsed.pass}, status=${parsed.status}, errors=${parsed.errors?.join?.("/") ?? parsed.errors}`;
  if (step.id === "PATH-018B") return `filledTemplate=${parsed.template_only}, rows=${parsed.rows}, ready=${parsed.public_test_ready}`;
  if (step.id === "PATH-018C") return `filledTemplateAudit=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed}, publicGo=${parsed.public_go_allowed}`;
  if (step.id === "PATH-018C1") return `manualWorkbench=${parsed.schema}, lines=${parsed.lines}, runtime=${parsed.runtime_ready}, chatterbox=${parsed.chatterbox_ready}`;
  if (step.id === "PATH-018C2") return `manualWorkbenchAudit=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed?.join?.("/") ?? parsed.failed}`;
  if (step.id === "PATH-018C2A") return `ttsExportTemplate=${parsed.schema}, rows=${parsed.rows}, decided=${parsed.decided_rows}, ready=${parsed.ready_for_manual_import}`;
  if (step.id === "PATH-018C2B") return `ttsExportTemplateAudit=${parsed.pass}, status=${parsed.status}, rows=${parsed.rows}, scored=${parsed.scored_rows}`;
  if (step.id === "PATH-018C2C") return `ttsExportTemplateAutofillRejected=${parsed.expected_rejected}, status=${parsed.status}, errors=${parsed.errors?.join?.("/") ?? parsed.errors}`;
  if (step.id === "PATH-018C2D") return `ttsExportTemplateFalseGoRejected=${parsed.expected_rejected}, status=${parsed.status}, errors=${parsed.errors?.join?.("/") ?? parsed.errors}`;
  if (step.id === "PATH-018C2E") return `ttsExportTemplateStalePacketRejected=${parsed.expected_rejected}, status=${parsed.status}, errors=${parsed.errors?.join?.("/") ?? parsed.errors}`;
  if (step.id === "PATH-018C2F") return `ttsExportTemplateOwnerClaimRejected=${parsed.expected_rejected}, status=${parsed.status}, errors=${parsed.errors?.join?.("/") ?? parsed.errors}`;
  if (step.id === "PATH-018C3") return `ttsHumanListeningExport=${parsed.status}, present=${parsed.export_present}, ready=${parsed.export_ready_for_apply}, publicGo=${parsed.public_go_allowed}`;
  if (step.id === "PATH-018C4") return `ttsHumanListeningMissingDecisionRejected=${parsed.pass}, status=${parsed.status}, errors=${parsed.errors?.join?.("/") ?? parsed.errors}`;
  if (step.id === "PATH-018C5") return `ttsHumanListeningStalePacketRejected=${parsed.pass}, status=${parsed.status}, errors=${parsed.errors?.join?.("/") ?? parsed.errors}`;
  if (step.id === "PATH-018C6") return `ttsHumanListeningLowAverageRejected=${parsed.pass}, status=${parsed.status}, errors=${parsed.errors?.join?.("/") ?? parsed.errors}`;
  if (step.id === "PATH-018C7") return `ttsHumanListeningNoOwnerRejected=${parsed.pass}, status=${parsed.status}, errors=${parsed.errors?.join?.("/") ?? parsed.errors}`;
  if (step.id === "PATH-018C8") return `ttsHumanListeningFalseGoRejected=${parsed.pass}, status=${parsed.status}, errors=${parsed.errors?.join?.("/") ?? parsed.errors}`;
  if (step.id === "PATH-018D") return `assetManifestFiles=${parsed.files}, screenshots=${parsed.screenshots}, videos=${parsed.videos}, readyForHash=${parsed.ready_for_manual_003_hash_entry}`;
  if (step.id === "PATH-018E") return `assetAudit=${parsed.pass}, files=${parsed.files}, screenshots=${parsed.screenshots}, videos=${parsed.videos}, publicGo=${parsed.public_go_allowed}`;
  if (step.id === "PATH-018F") return `assetNegativeRejected=${parsed.expected_rejected}, pass=${parsed.pass}, rejected=${parsed.rejected_checks?.join?.("/")}`;
  if (step.id === "PATH-018G") return `assetInvalidHashRejected=${parsed.expected_rejected}, pass=${parsed.pass}, rejected=${parsed.rejected_checks?.join?.("/")}`;
  if (step.id === "PATH-018G2") return `manualEvidenceDoctor=${parsed.pass}, status=${parsed.status}, importReady=${parsed.import_ready}, realReady=${parsed.real_evidence_ready}, missing=${parsed.missing?.length ?? 0}, errors=${parsed.errors?.length ?? 0}`;
  if (step.id === "PATH-018G3") return `manualIntake=${parsed.status}, filled=${parsed.filled_exists}, importAllowed=${parsed.import_allowed_now}, doctor=${parsed.doctor_status}`;
  if (step.id === "PATH-018G4") return `manualIntakeAudit=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed?.join?.("/") ?? parsed.failed}, publicGo=${parsed.public_go_allowed}`;
  if (step.id === "PATH-018G5") return `manualIntakeForgedReadyRejected=${parsed.expected_self_test_rejected}, pass=${parsed.pass}, failed=${parsed.failed?.join?.("/") ?? parsed.failed}`;
  if (step.id === "PATH-018G6") return `manualIntakeBoard=${parsed.status}, pending=${parsed.pending_scorecard_items?.join?.("/") ?? parsed.pending_scorecard_items}, readyInput=${parsed.ready_for_operator_input_count}, waitingAssets=${parsed.waiting_for_asset_count}, writes=${parsed.writes_filled_evidence}`;
  if (step.id === "PATH-018G7") return `manualIntakeBoardAudit=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed?.join?.("/") ?? parsed.failed}, publicGo=${parsed.public_go_allowed}`;
  if (step.id === "PATH-018G8") return `manualIntakeBoardFalseGoRejected=${parsed.expected_self_test_rejected}, pass=${parsed.pass}, failed=${parsed.failed?.join?.("/") ?? parsed.failed}`;
  if (step.id === "PATH-018G9") return `manualIntakeBoardMissingFieldRejected=${parsed.expected_self_test_rejected}, pass=${parsed.pass}, failed=${parsed.failed?.join?.("/") ?? parsed.failed}`;
  if (step.id === "PATH-018H") return `koreanOpsAfterPacket=${parsed.pass}, files=${parsed.files_checked}, findings=${parsed.files_with_findings}, missingSnippets=${parsed.missing_snippets}`;
  if (step.id === "PATH-018I") return `goalScopeAfterPacket=${parsed.pass}, checks=${parsed.checks}, fail=${parsed.fail}, manualEvidenceRequired=${parsed.manual_evidence_required}`;
  if (step.id === "PATH-018J") return `evaluationCurrentnessAfterPacket=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed}, publicGo=${parsed.public_go_allowed}`;
  if (step.id === "PATH-018K") return `manualSession=${parsed.schema}, pending=${parsed.pending_blocker_count}, runtime=${parsed.runtime_ready}, chatterbox=${parsed.chatterbox_ready}`;
  if (step.id === "PATH-018L") return `manualSessionAudit=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed?.join?.("/") ?? parsed.failed}, publicGo=${parsed.public_go_allowed}`;
  if (step.id === "PATH-018M") return `manualGoKit=${parsed.schema}, runtime=${parsed.runtime_ready}, chatterbox=${parsed.chatterbox_ready}, publicGo=${parsed.public_go_allowed}`;
  if (step.id === "PATH-018N") return `manualGoKitAudit=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed?.join?.("/") ?? parsed.failed}, publicGo=${parsed.public_go_allowed}`;
  if (step.id === "PATH-018O") return `manualGoKitAutofillRejected=${parsed.self_test_autofill}, pass=${parsed.pass}, failed=${parsed.failed?.join?.("/") ?? parsed.failed}`;
  if (step.id === "PATH-019") return `manualProof=${parsed.pass}, readyForFilledEvidence=${parsed.ready_for_filled_evidence}, publicGoProven=${parsed.public_go_proven}, pending=${parsed.pending}`;
  if (step.id === "PATH-019D") return `manualProofMissingFollowUpRejected=${parsed.expected_rejected}, missing=${parsed.missing_follow_up_commands?.join?.("/") ?? ""}`;
  if (step.id === "PATH-019E") return `manualProofWrongFollowUpOrderRejected=${parsed.expected_rejected}, orderReady=${parsed.follow_up_order_ready}, orderFailures=${parsed.follow_up_order_failures?.join?.("/") ?? ""}`;
  if (step.id === "PATH-019A") return `releaseManifest=${parsed.json}, files=${parsed.files}`;
  if (step.id === "PATH-019A2") return `candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, manifestCoverage=${parsed.manifest_coverage_fresh}, releaseGo=${parsed.release_go_allowed}`;
  if (step.id === "PATH-019A3") return `completionEvidence=${parsed.audit_pass}, automatic=${parsed.automatic_requirements_pass}, proven=${parsed.completion_proven}, pendingExternal=${parsed.pending_external_count}, missingOrFailed=${parsed.missing_or_failed_count}`;
  if (step.id === "PATH-019A4") return `objective=${parsed.pass}, automatic=${parsed.automatic_objective_pass}, completion=${parsed.completion_proven}, publicGo=${parsed.public_go_allowed}, pendingExternal=${parsed.pending_external}`;
  if (step.id === "PATH-019B") return `goalBlockers=${parsed.pass}, automatic=${parsed.automatic_objective_pass}, pending=${parsed.pending_blockers}, completion=${parsed.completion_proven}`;
  if (step.id === "PATH-019C") return `forgedCompletionRejected=${parsed.expected_rejected}, artifacts=${parsed.completion_artifacts_proven}, pending=${parsed.pending_blockers}, completion=${parsed.completion_proven}, publicGo=${parsed.public_go_allowed}`;
  if (step.id === "PATH-020") return `manifestFiles=${parsed.files}, json=${parsed.json}`;
  if (step.id === "PATH-021") return `candidateFresh=${parsed.candidate_fresh}, coreFresh=${parsed.core_files_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, manifestCoverage=${parsed.manifest_coverage_fresh}, missingGuardians=${parsed.missing_guardian_files}, coreDrift=${parsed.core_file_drift}, evidenceDrift=${parsed.evidence_file_drift}, gitStatusFresh=${parsed.git_status_fresh}`;
  if (step.id === "PATH-021C") return `missingGuardianRejected=${parsed.expected_rejected}, omitted=${parsed.omitted_guardian}, candidateFresh=${parsed.candidate_fresh}, manifestCoverage=${parsed.manifest_coverage_fresh}, missingGuardians=${parsed.missing_guardian_files}`;
  if (step.id === "PATH-021D") return `evidenceDriftRejected=${parsed.expected_rejected}, drifted=${parsed.drifted_file}, candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, evidenceDrift=${parsed.evidence_file_drift}`;
  if (step.id === "PATH-021E") return `importerDriftRejected=${parsed.expected_rejected}, drifted=${parsed.drifted_file}, importerDrift=${parsed.importer_drift}, candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, evidenceDrift=${parsed.evidence_file_drift}`;
  if (step.id === "PATH-021E-KO") return `koreanOpsDriftRejected=${parsed.expected_rejected}, drifted=${parsed.drifted_file}, koreanOpsDrift=${parsed.korean_ops_drift}, candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, evidenceDrift=${parsed.evidence_file_drift}`;
  if (step.id === "PATH-021E-SDD") return `sddEvidenceDriftRejected=${parsed.expected_rejected}, drifted=${parsed.drifted_file}, sddEvidenceDrift=${parsed.sdd_evidence_drift}, candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, evidenceDrift=${parsed.evidence_file_drift}`;
  if (step.id === "PATH-021E-HANDOFF") return `sddHandoffDriftRejected=${parsed.expected_rejected}, drifted=${parsed.drifted_file}, sddHandoffDrift=${parsed.sdd_handoff_drift}, candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, evidenceDrift=${parsed.evidence_file_drift}`;
  if (step.id === "PATH-021F") return `assetManifestDriftRejected=${parsed.expected_rejected}, drifted=${parsed.drifted_file}, assetManifestDrift=${parsed.asset_manifest_drift}, candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, evidenceDrift=${parsed.evidence_file_drift}`;
  if (step.id === "PATH-021K") return `mobileCdpSummaryDriftRejected=${parsed.expected_rejected}, drifted=${parsed.drifted_file}, mobileCdpSummaryDrift=${parsed.mobile_cdp_summary_drift}, candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, evidenceDrift=${parsed.evidence_file_drift}`;
  if (step.id === "PATH-021G") return `manualStatusDriftRejected=${parsed.expected_rejected}, drifted=${parsed.drifted_file}, manualStatusDrift=${parsed.manual_status_drift}, candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, evidenceDrift=${parsed.evidence_file_drift}`;
  if (step.id === "PATH-021G-IMPORT") return `manualImportAuditDriftRejected=${parsed.expected_rejected}, drifted=${parsed.drifted_file}, candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, evidenceDrift=${parsed.evidence_file_drift}`;
  if (step.id === "PATH-021H") return `postManualReviewPacketDriftRejected=${parsed.expected_rejected}, drifted=${parsed.drifted_file}, postManualReviewPacketDrift=${parsed.post_manual_review_packet_drift}, candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, evidenceDrift=${parsed.evidence_file_drift}`;
  if (step.id === "PATH-021I") return `manualEvidencePacketDriftRejected=${parsed.expected_rejected}, drifted=${parsed.drifted_file}, manualEvidencePacketDrift=${parsed.manual_evidence_packet_drift}, candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, evidenceDrift=${parsed.evidence_file_drift}`;
  if (step.id === "PATH-021J") return `releaseGoPositivePath=${parsed.expected_allowed}, allowed=${parsed.release_go_allowed}, candidateFresh=${parsed.candidate_fresh}, requirements=${JSON.stringify(parsed.release_go_requirements)}`;
  if (step.id === "PATH-020B") return `manifestFiles=${parsed.files}, json=${parsed.json}`;
  if (step.id === "PATH-021B") return `candidateFresh=${parsed.candidate_fresh}, coreFresh=${parsed.core_files_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, manifestCoverage=${parsed.manifest_coverage_fresh}, missingGuardians=${parsed.missing_guardian_files}, coreDrift=${parsed.core_file_drift}, evidenceDrift=${parsed.evidence_file_drift}, gitStatusFresh=${parsed.git_status_fresh}`;
  if (step.id === "PATH-021C2") return `missingGuardianRejected=${parsed.expected_rejected}, omitted=${parsed.omitted_guardian}, candidateFresh=${parsed.candidate_fresh}, manifestCoverage=${parsed.manifest_coverage_fresh}, missingGuardians=${parsed.missing_guardian_files}`;
  if (step.id === "PATH-021D2") return `evidenceDriftRejected=${parsed.expected_rejected}, drifted=${parsed.drifted_file}, candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, evidenceDrift=${parsed.evidence_file_drift}`;
  if (step.id === "PATH-021E2") return `importerDriftRejected=${parsed.expected_rejected}, drifted=${parsed.drifted_file}, importerDrift=${parsed.importer_drift}, candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, evidenceDrift=${parsed.evidence_file_drift}`;
  if (step.id === "PATH-021E2-KO") return `koreanOpsDriftRejected=${parsed.expected_rejected}, drifted=${parsed.drifted_file}, koreanOpsDrift=${parsed.korean_ops_drift}, candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, evidenceDrift=${parsed.evidence_file_drift}`;
  if (step.id === "PATH-021E2-SDD") return `sddEvidenceDriftRejected=${parsed.expected_rejected}, drifted=${parsed.drifted_file}, sddEvidenceDrift=${parsed.sdd_evidence_drift}, candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, evidenceDrift=${parsed.evidence_file_drift}`;
  if (step.id === "PATH-021E2-HANDOFF") return `sddHandoffDriftRejected=${parsed.expected_rejected}, drifted=${parsed.drifted_file}, sddHandoffDrift=${parsed.sdd_handoff_drift}, candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, evidenceDrift=${parsed.evidence_file_drift}`;
  if (step.id === "PATH-021F2") return `assetManifestDriftRejected=${parsed.expected_rejected}, drifted=${parsed.drifted_file}, assetManifestDrift=${parsed.asset_manifest_drift}, candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, evidenceDrift=${parsed.evidence_file_drift}`;
  if (step.id === "PATH-021K2") return `mobileCdpSummaryDriftRejected=${parsed.expected_rejected}, drifted=${parsed.drifted_file}, mobileCdpSummaryDrift=${parsed.mobile_cdp_summary_drift}, candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, evidenceDrift=${parsed.evidence_file_drift}`;
  if (step.id === "PATH-021G2") return `manualStatusDriftRejected=${parsed.expected_rejected}, drifted=${parsed.drifted_file}, manualStatusDrift=${parsed.manual_status_drift}, candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, evidenceDrift=${parsed.evidence_file_drift}`;
  if (step.id === "PATH-021G2-IMPORT") return `manualImportAuditDriftRejected=${parsed.expected_rejected}, drifted=${parsed.drifted_file}, candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, evidenceDrift=${parsed.evidence_file_drift}`;
  if (step.id === "PATH-021H2") return `postManualReviewPacketDriftRejected=${parsed.expected_rejected}, drifted=${parsed.drifted_file}, postManualReviewPacketDrift=${parsed.post_manual_review_packet_drift}, candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, evidenceDrift=${parsed.evidence_file_drift}`;
  if (step.id === "PATH-021I2") return `manualEvidencePacketDriftRejected=${parsed.expected_rejected}, drifted=${parsed.drifted_file}, manualEvidencePacketDrift=${parsed.manual_evidence_packet_drift}, candidateFresh=${parsed.candidate_fresh}, evidenceFresh=${parsed.evidence_files_fresh}, evidenceDrift=${parsed.evidence_file_drift}`;
  if (step.id === "PATH-021J2") return `releaseGoPositivePath=${parsed.expected_allowed}, allowed=${parsed.release_go_allowed}, candidateFresh=${parsed.candidate_fresh}, requirements=${JSON.stringify(parsed.release_go_requirements)}`;
  if (step.id === "PATH-022") return `completionEvidence=${parsed.audit_pass}, automatic=${parsed.automatic_requirements_pass}, completion=${parsed.completion_proven}, pendingExternal=${parsed.pending_external_count}, missing=${parsed.missing_or_failed_count}`;
  if (step.id === "PATH-023") return `finalGoal=${parsed.goal_achieved}, ready=${parsed.public_test_ready}, valid=${parsed.automation_valid}, pass=${parsed.pass}, tracked=${parsed.tracked}, fail=${parsed.fail}`;
  if (step.id === "PATH-023A") return `finalGoalReleaseStaleRejected=${parsed.expected_rejected}, goal=${parsed.goal_achieved}, ready=${parsed.public_test_ready}, fail=${parsed.fail}`;
  if (step.id === "PATH-023E") return `finalGoalUnexpectedLensRejected=${parsed.expected_rejected}, goal=${parsed.goal_achieved}, ready=${parsed.public_test_ready}, fail=${parsed.fail}`;
  if (step.id === "PATH-023B") return `finalGoalBlockers=${parsed.pass}, automatic=${parsed.automatic_objective_pass}, pending=${parsed.pending_blockers}, completion=${parsed.completion_proven}`;
  if (step.id === "PATH-023F") return `finalForgedCompletionRejected=${parsed.expected_rejected}, artifacts=${parsed.completion_artifacts_proven}, pending=${parsed.pending_blockers}, completion=${parsed.completion_proven}, publicGo=${parsed.public_go_allowed}`;
  if (step.id === "PATH-023C") return `objectiveAudit=${parsed.pass}, automatic=${parsed.automatic_objective_pass}, pending=${parsed.pending_external}, completion=${parsed.completion_proven}`;
  if (step.id === "PATH-023D") return `objectiveReleaseStaleRejected=${parsed.expected_rejected}, pass=${parsed.pass}, completion=${parsed.completion_proven}, missing=${parsed.missing_or_failed}`;
  if (step.id === "PATH-023G") return `objectiveKoreanReadback=${parsed.pass}, files=${parsed.files_checked}, failed=${parsed.failed}, publicGo=${parsed.public_go_allowed}`;
  if (step.id === "PATH-023H") return `objectiveKoreanMojibakeRejected=${parsed.expected_rejected}, findings=${parsed.rejected_findings?.join?.("/")}`;
  if (step.id === "PATH-024") return `evidenceOrder=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed}`;
  if (step.id === "PATH-024B") return `postManifestClosureRejected=${parsed.expected_rejected}, evidenceOrder=${parsed.pass}, failed=${parsed.failed}`;
  if (step.id === "PATH-025") return `postManualReviewPacket=${parsed.ready_for_post_manual_review}, output=${parsed.output_artifact}`;
  if (step.id === "PATH-025B") return `postManualReviewPacketAudit=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed}, readyForReview=${parsed.ready_for_post_manual_review}`;
  if (step.id === "PATH-025C") return `postManualReviewPacketStaleFingerprintRejected=${parsed.expected_rejected}, pass=${parsed.pass}, rejected=${parsed.rejected_check}`;
  if (step.id === "PATH-025D") return `postManualGeminiPrompt=${parsed.ready_for_post_manual_review}, output=${parsed.required_output_artifact}, usage=${parsed.usage_log_artifact}`;
  if (step.id === "PATH-025E") return `postManualGeminiPromptAudit=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed}, readyForReview=${parsed.ready_for_post_manual_review}`;
  if (step.id === "PATH-025F") return `postManualGeminiPromptUsageContractRejected=${parsed.expected_rejected}, pass=${parsed.pass}, rejected=${parsed.rejected_check}`;
  if (step.id === "PATH-025G") return `postManualGeminiReviewRunner=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed?.join?.("/") ?? parsed.failed}, publicGo=${parsed.public_go_allowed}`;
  if (step.id === "PATH-026") return `postManualPass=${parsed.pass}, errors=${parsed.errors}, manualPass=${parsed.manual_pass}, gateReady=${parsed.gate_ready}`;
  if (step.id === "PATH-027") return `postManualGatesReady=${parsed.public_test_ready}, releaseGo=${parsed.release_go_pass}, releaseFresh=${parsed.release_candidate_fresh}, pass=${parsed.gate_counts?.pass}, tracked=${parsed.gate_counts?.tracked}, fail=${parsed.gate_counts?.fail}`;
  if (step.id === "PATH-028") return `manualProofAfterPostManual=${parsed.pass}, readyForFilledEvidence=${parsed.ready_for_filled_evidence}, publicGoProven=${parsed.public_go_proven}, pending=${parsed.pending}`;
  if (step.id === "PATH-028E") return `manualProofAfterPostManualMissingFollowUpRejected=${parsed.expected_rejected}, missing=${parsed.missing_follow_up_commands?.join?.("/") ?? ""}`;
  if (step.id === "PATH-028F") return `manualProofAfterPostManualWrongFollowUpOrderRejected=${parsed.expected_rejected}, orderReady=${parsed.follow_up_order_ready}, orderFailures=${parsed.follow_up_order_failures?.join?.("/") ?? ""}`;
  if (step.id === "PATH-028B") return `postManualTemplateAfterGates=${parsed.schema}, lenses=${parsed.required_lenses}, target=${parsed.target_output_artifact}`;
  if (step.id === "PATH-028C") return `postManualTemplateAuditAfterGates=${parsed.pass}, checks=${parsed.checks}, misuseRejected=${parsed.misuse_rejected}`;
  if (step.id === "PATH-028D") return `postManualCloseoutAfterGates=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed}, mojibake=${parsed.mojibake_findings}`;
  if (step.id === "PATH-028D2") return `postManualCloseoutHumanScoreGuardAfterGatesRejected=${parsed.expected_rejected}, pass=${parsed.pass}, failed=${parsed.failed_required_snippets?.join?.("/") ?? ""}`;
  if (step.id === "PATH-028D3") return `postManualCloseoutChainAfterGates=${parsed.pass}, execute=${parsed.execute}, pre=${parsed.pre_review_steps}, post=${parsed.post_review_steps}, publicGo=${parsed.public_go_allowed}`;
  if (step.id === "PATH-028D4") return `postManualGeminiPromptRefreshAfterGates=${parsed.ready_for_post_manual_review}, output=${parsed.required_output_artifact}, usage=${parsed.usage_log_artifact}`;
  if (step.id === "PATH-028D5") return `postManualGeminiPromptAuditAfterGates=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed}, readyForReview=${parsed.ready_for_post_manual_review}`;
  if (step.id === "PATH-028D8") return `postManualGeminiReviewRunnerAfterGates=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed?.join?.("/") ?? parsed.failed}, publicGo=${parsed.public_go_allowed}`;
  if (step.id === "PATH-028D6") return `manualSessionAfterGates=${parsed.schema}, pending=${parsed.pending_blocker_count}, runtime=${parsed.runtime_ready}, chatterbox=${parsed.chatterbox_ready}`;
  if (step.id === "PATH-028D7") return `manualSessionAuditAfterGates=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed?.join?.("/") ?? parsed.failed}, publicGo=${parsed.public_go_allowed}`;
  if (step.id === "PATH-028D9") return `manualIntakeBoardAfterGates=${parsed.status}, pending=${parsed.pending_scorecard_items?.join?.("/") ?? parsed.pending_scorecard_items}, readyInput=${parsed.ready_for_operator_input_count}, waitingAssets=${parsed.waiting_for_asset_count}, writes=${parsed.writes_filled_evidence}`;
  if (step.id === "PATH-028D10") return `manualIntakeBoardAuditAfterGates=${parsed.pass}, checks=${parsed.checks}, failed=${parsed.failed?.join?.("/") ?? parsed.failed}, publicGo=${parsed.public_go_allowed}`;
  return JSON.stringify(parsed);
}

function statusKo(status) {
  if (status === "pass") return "통과 (pass)";
  if (status === "fail") return "실패 (fail)";
  if (status === "tracked") return "추적 중 (tracked)";
  return String(status ?? "");
}

function boolKo(value) {
  return value ? "예 (true)" : "아니오 (false)";
}

function titleKo(title) {
  return String(title ?? "")
    .replaceAll("manual evidence", "수동 증거")
    .replaceAll("manual mobile evidence", "수동 모바일 증거")
    .replaceAll("post-manual", "수동 증거 후")
    .replaceAll("current public gates", "현재 공개 테스트 게이트")
    .replaceAll("public gates", "공개 테스트 게이트")
    .replaceAll("Release GO", "출시 GO")
    .replaceAll("Public GO", "공개 테스트 GO")
    .replaceAll("current", "현재")
    .replaceAll("final", "최종")
    .replaceAll("audit", "감사")
    .replaceAll("refresh", "갱신")
    .replaceAll("positive path", "성공 경로")
    .replaceAll("negative self-test", "거부 self-test")
    .replaceAll("self-test", "self-test");
}

function markdown(report) {
  return [
    "# Part 1 완료 경로 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 종합 상태: ${report.overall_status}`,
    `- 자동 경로 통과: ${boolKo(report.automatic_path_pass)}`,
    `- 출시 GO 통과: ${boolKo(report.release_go_pass)}`,
    `- 실제 목표 완료: ${boolKo(report.real_goal_achieved)}`,
    `- 공개 테스트 준비: ${boolKo(report.public_test_ready)}`,
    "",
    "## 단계",
    "",
    "| 단계 | 상태 | 종료 코드 | 요약 |",
    "|---|---|---:|---|",
    ...report.steps.map((step) => `| ${step.id} ${titleKo(step.title)} | ${statusKo(step.status)} | ${step.exit_code} | ${summary(step).replaceAll("|", "/")} |`),
    "",
    "## 남은 조건",
    "",
    ...report.remaining.map((item) => `- ${item}`),
    "",
  ].join("\n");
}

const steps = [
  runStep("PATH-000", "SDD approval ledger and active continuation gate", ["scripts/audit-part1-sdd-approval-ledger.mjs"]),
  runStep("PATH-000A", "manual evidence packet refresh before structural/browser audit", ["scripts/write-part1-manual-evidence-packet.mjs"]),
  runStep("PATH-001", "manual evidence packet structural/browser audit", ["scripts/audit-part1-manual-evidence-packet.mjs"]),
  runStep("PATH-002", "manual evidence importer accepts valid fixture", ["scripts/import-part1-manual-evidence.mjs", "--self-test"]),
  runStep("PATH-003", "manual evidence importer rejects invalid fixture", ["scripts/import-part1-manual-evidence.mjs", "--self-test-invalid"]),
  runStep("PATH-003D", "manual evidence importer rejects low TTS average fixture", ["scripts/import-part1-manual-evidence.mjs", "--self-test-low-tts-average"]),
  runStep("PATH-003E", "manual evidence importer rejects critical TTS defect fixture", ["scripts/import-part1-manual-evidence.mjs", "--self-test-critical-tts-defect"]),
  runStep("PATH-003F", "manual evidence importer rejects regeneration selected without notes", ["scripts/import-part1-manual-evidence.mjs", "--self-test-regeneration-no-notes"]),
  runStep("PATH-003G", "manual evidence importer rejects unknown regeneration decision", ["scripts/import-part1-manual-evidence.mjs", "--self-test-regeneration-unknown-decision"]),
  runStep("PATH-003H", "manual evidence importer rejects low mobile first-three-minute score", ["scripts/import-part1-manual-evidence.mjs", "--self-test-mobile-low-score"]),
  runStep("PATH-003I", "manual evidence importer rejects mobile audio unlock failure", ["scripts/import-part1-manual-evidence.mjs", "--self-test-mobile-audio-fail"]),
  runStep("PATH-003J", "manual evidence importer rejects mobile viewport out of range", ["scripts/import-part1-manual-evidence.mjs", "--self-test-mobile-viewport-out-of-range"]),
  runStep("PATH-003J2", "manual evidence importer rejects rubber-stamped TTS rows", ["scripts/import-part1-manual-evidence.mjs", "--self-test-rubber-stamped-tts"]),
  runStep("PATH-003J3", "manual evidence importer rejects rubber-stamped mobile notes", ["scripts/import-part1-manual-evidence.mjs", "--self-test-rubber-stamped-mobile"]),
  runStep("PATH-003J4", "manual evidence importer rejects short first-three-minute mobile session", ["scripts/import-part1-manual-evidence.mjs", "--self-test-short-mobile-session"]),
  runStep("PATH-003J5", "manual evidence importer rejects missing session challenge", ["scripts/import-part1-manual-evidence.mjs", "--self-test-missing-challenge"]),
  runStep("PATH-003J6", "manual evidence importer rejects stale session challenge", ["scripts/import-part1-manual-evidence.mjs", "--self-test-stale-challenge"]),
  runStep("PATH-003J7", "manual evidence importer rejects session challenge not visible in capture", ["scripts/import-part1-manual-evidence.mjs", "--self-test-challenge-not-visible"]),
  runStep("PATH-003J8", "manual evidence importer rejects challenge not bound to screenshot/video asset transcript", ["scripts/import-part1-manual-evidence.mjs", "--self-test-challenge-asset-missing"]),
  runStep("PATH-003J9", "manual evidence importer rejects stale challenge packet even when evidence and asset transcript match it", ["scripts/import-part1-manual-evidence.mjs", "--self-test-stale-challenge-packet"]),
  runStep("PATH-003K", "manual evidence importer rejects unlinked mobile evidence asset", ["scripts/import-part1-manual-evidence.mjs", "--self-test-unlinked-asset"]),
  runStep("PATH-003L", "manual evidence importer rejects stale source packet", ["scripts/import-part1-manual-evidence.mjs", "--self-test-stale-packet"]),
  runStep("PATH-003M", "manual evidence importer rejects future timestamp evidence", ["scripts/import-part1-manual-evidence.mjs", "--self-test-future-timestamp"]),
  runStep("PATH-003N", "manual evidence importer rejects reverse timestamp evidence", ["scripts/import-part1-manual-evidence.mjs", "--self-test-reverse-timestamp"]),
  runStep("PATH-003B", "manual evidence importer contract audit", ["scripts/audit-part1-manual-evidence-importer-contract.mjs"]),
  runStep("PATH-003B2", "manual evidence packet refresh before Korean ops audit", ["scripts/write-part1-manual-evidence-packet.mjs"]),
  runStep("PATH-003B3", "goal execution board refresh before Korean ops audit", ["scripts/write-part1-98-goal-execution-board.mjs"]),
  runStep("PATH-003C", "Korean ops text audit after importer contract refresh", ["scripts/audit-part1-korean-ops-text.mjs"]),
  runStep("PATH-004", "post-manual 98 verifier positive path", ["scripts/verify-part1-post-manual-98-status.mjs", "--self-test-all-ready"]),
  runStep("PATH-004B", "post-manual 98 status contract", ["scripts/verify-part1-post-manual-98-status.mjs", "--contract"]),
  runStep("PATH-004C", "post-manual 98 status template refresh", ["scripts/write-part1-post-manual-status-template.mjs"]),
  runStep("PATH-004D", "post-manual 98 status template misuse audit", ["scripts/audit-part1-post-manual-status-template.mjs"]),
  runStep("PATH-004D2", "post-manual status template exact six-lens policy negative self-test", ["scripts/audit-part1-post-manual-status-template.mjs", "--self-test-missing-six-lens-policy"]),
  runStep("PATH-004E", "post-manual closeout runbook audit", ["scripts/audit-part1-post-manual-closeout-runbook.mjs"]),
  runStep("PATH-004E2", "post-manual closeout rejects missing human-score guard", [
    "scripts/audit-part1-post-manual-closeout-runbook.mjs",
    "--self-test-missing-human-score-guard",
  ]),
  runStep("PATH-004E3", "post-manual closeout chain dry-run audit", [
    "scripts/run-part1-post-manual-closeout-chain.mjs",
    "--audit",
  ]),
  runStep("PATH-004F", "post-manual 98 verifier rejects unexpected extra lens", ["scripts/verify-part1-post-manual-98-status.mjs", "--self-test-unexpected-lens"]),
  runStep("PATH-004G", "release-candidate manifest refresh before goal positive self-test", ["scripts/write-part1-release-candidate-manifest.mjs"]),
  runStep("PATH-004H", "release-candidate freshness before goal positive self-test", ["scripts/verify-part1-release-candidate-freshness.mjs"]),
  runStep("PATH-005", "goal verifier positive path", ["scripts/verify-part1-goal-completion-v2.mjs", "--self-test-all-ready"]),
  runStep("PATH-005B", "goal verifier rejects stale release freshness positive-looking path", ["scripts/verify-part1-goal-completion-v2.mjs", "--self-test-release-stale"]),
  runStep("PATH-006", "post-manual review packet refresh", ["scripts/write-part1-post-manual-review-packet.mjs"]),
  runStep("PATH-006B", "post-manual review packet artifact contract audit", ["scripts/audit-part1-post-manual-review-packet.mjs"]),
  runStep("PATH-006C", "post-manual review packet stale fingerprint negative self-test", ["scripts/audit-part1-post-manual-review-packet.mjs", "--self-test-stale-fingerprint"]),
  runStep("PATH-006D", "post-manual review packet exact six-lens policy negative self-test", ["scripts/audit-part1-post-manual-review-packet.mjs", "--self-test-missing-extra-lens-policy"]),
  runStep("PATH-006E", "post-manual Gemini prompt plan refresh", ["scripts/write-part1-post-manual-gemini-prompt.mjs"]),
  runStep("PATH-006F", "post-manual Gemini prompt plan audit", ["scripts/audit-part1-post-manual-gemini-prompt.mjs"]),
  runStep("PATH-006G", "post-manual Gemini prompt rejects missing usage-log contract", [
    "scripts/audit-part1-post-manual-gemini-prompt.mjs",
    "--self-test-missing-usage-log-contract",
  ]),
  runStep("PATH-006H", "post-manual Gemini review runner contract audit", ["scripts/audit-part1-post-manual-gemini-review-runner.mjs"]),
  runStep("PATH-007", "current post-manual 98 audit", ["scripts/verify-part1-post-manual-98-status.mjs"]),
  runStep("PATH-008", "current public gates", ["scripts/verify-part1-public-gates-v2.mjs"]),
  runStep("PATH-008B", "public gate rejects forged manual pass status", ["scripts/verify-part1-public-gates-v2.mjs", "--self-test-forged-manual-status"]),
  runStep("PATH-008C", "public gate rejects release-go inconsistent state", ["scripts/verify-part1-public-gates-v2.mjs", "--self-test-release-go-inconsistent"]),
  runStep("PATH-008D", "release-candidate manifest refresh before current goal audit", ["scripts/write-part1-release-candidate-manifest.mjs"]),
  runStep("PATH-008E", "release-candidate freshness before current goal audit", ["scripts/verify-part1-release-candidate-freshness.mjs"]),
  runStep("PATH-010", "source-runtime sync audit", ["scripts/audit-part1-source-runtime-sync.mjs"]),
  runStep("PATH-010A", "CH01 first 10 minute focused choice audit", ["scripts/audit-part1-ch01-first10.mjs"]),
  runStep("PATH-010A2", "CH01 first 10 repeat preview negative self-test", ["scripts/audit-part1-ch01-first10.mjs", "--self-test-repeat-preview"]),
  runStep("PATH-010A3", "CH01 first 10 low signal negative self-test", ["scripts/audit-part1-ch01-first10.mjs", "--self-test-low-signal"]),
  runStep("PATH-010A4", "CH01 first 10 truncated label negative self-test", ["scripts/audit-part1-ch01-first10.mjs", "--self-test-truncated-label"]),
  runStep("PATH-010A5", "same-next agency outcome split audit", ["scripts/audit-part1-agency-outcomes.mjs"]),
  runStep("PATH-010A6", "same-next agency outcome regression negative self-test", ["scripts/audit-part1-agency-outcomes.mjs", "--self-test-same-next-regression"]),
  runStep("PATH-010A7", "missing agency outcome negative self-test", ["scripts/audit-part1-agency-outcomes.mjs", "--self-test-missing-outcome"]),
  runStep("PATH-010A8", "thin agency outcome negative self-test", ["scripts/audit-part1-agency-outcomes.mjs", "--self-test-thin-outcome"]),
  runStep("PATH-010A9", "boss aftermath and locked route teaching audit", ["scripts/audit-part1-boss-lock-teaching.mjs"]),
  runStep("PATH-010A10", "missing boss aftermath negative self-test", ["scripts/audit-part1-boss-lock-teaching.mjs", "--self-test-missing-boss-aftermath"]),
  runStep("PATH-010A11", "missing locked route teaching negative self-test", ["scripts/audit-part1-boss-lock-teaching.mjs", "--self-test-missing-lock-teaching"]),
  runStep("PATH-010A12", "repeated boss carry-line negative self-test", ["scripts/audit-part1-boss-lock-teaching.mjs", "--self-test-repeated-boss-carry"]),
  runStep("PATH-010B", "strict extraction and same-next audit", ["scripts/audit-part1-extraction-quality.mjs"]),
  runStep("PATH-010C", "same-next regression negative self-test", ["scripts/audit-part1-extraction-quality.mjs", "--self-test-same-next-regression"]),
  runStep("PATH-010D", "condition safety and unknown-condition lock audit", ["scripts/audit-part1-condition-safety.mjs"]),
  runStep("PATH-010E", "unknown-condition rejection negative self-test", ["scripts/audit-part1-condition-safety.mjs", "--self-test-unknown-condition"]),
  runStep("PATH-011", "goal scope coverage audit", ["scripts/audit-part1-goal-scope-coverage.mjs"]),
  runStep("PATH-011A", "goal scope CH01 first-10 repeat negative self-test", ["scripts/audit-part1-goal-scope-coverage.mjs", "--self-test-ch01-first10-repeat"]),
  runStep("PATH-011A2", "goal scope same-next regression negative self-test", ["scripts/audit-part1-goal-scope-coverage.mjs", "--self-test-same-next-scope-regression"]),
  runStep("PATH-011B", "goal scope boss aftermath negative self-test", ["scripts/audit-part1-goal-scope-coverage.mjs", "--self-test-missing-boss-aftermath"]),
  runStep("PATH-011C", "goal scope locked route teaching negative self-test", ["scripts/audit-part1-goal-scope-coverage.mjs", "--self-test-missing-locked-route-teaching"]),
  runStep("PATH-012", "Gemini and director 98 evidence audit", ["scripts/audit-part1-gemini-director-evidence.mjs"]),
  runStep("PATH-012A", "Gemini and director generic-scope negative self-test", ["scripts/audit-part1-gemini-director-evidence.mjs", "--self-test-generic-scope"]),
  runStep("PATH-012B", "Gemini usage and artifact evidence audit", ["scripts/audit-part1-gemini-usage-evidence.mjs"]),
  runStep("PATH-012C", "current evaluation authority audit", ["scripts/audit-part1-evaluation-currentness.mjs"]),
  runStep("PATH-012D", "current evaluation authority stale council negative self-test", ["scripts/audit-part1-evaluation-currentness.mjs", "--self-test-stale-current-council"]),
  runStep("PATH-013", "Korean surface audit across Part 1 ops and scripts", ["scripts/audit-part1-korean-surface.mjs"]),
  runStep("PATH-013B", "release review Korean/mobile evidence surface audit", ["scripts/audit-part1-release-review-surface.mjs"]),
  runStep("PATH-013C", "goal execution board refresh before Korean ops fixation", ["scripts/write-part1-98-goal-execution-board.mjs"]),
  runStep("PATH-013D", "manual evidence packet refresh before Korean ops fixation", ["scripts/write-part1-manual-evidence-packet.mjs"]),
  runStep("PATH-014", "Korean ops text audit before release candidate fixation", ["scripts/audit-part1-korean-ops-text.mjs"]),
  runStep("PATH-014D", "Korean ops mojibake negative self-test before release candidate fixation", ["scripts/audit-part1-korean-ops-text.mjs", "--self-test-mojibake"]),
  runStep("PATH-014C", "conservative 98+ score Korean evidence audit", ["scripts/audit-part1-conservative-score-korean.mjs"]),
  runStep("PATH-014B", "manual public-test status overwrite protection self-test", ["scripts/write-part1-manual-public-test-docs.mjs", "--self-test-preserve-status"]),
  runStep("PATH-014E", "mobile lifecycle and initial WebView audio gesture audit", ["scripts/audit-part1-mobile-lifecycle.mjs"]),
  runStep("PATH-015", "mobile CDP 390px audio preflight refresh", ["scripts/qa-part1-cdp-mobile-audio.mjs", "http://127.0.0.1:5173/"]),
  runStep("PATH-015A", "Toss/WebView in-app feasibility audit without physical-proof substitution", ["scripts/audit-part1-toss-inapp-feasibility.mjs"]),
  runStep("PATH-016", "TTS 20-line audio readiness refresh", ["scripts/audit-part1-tts-20line-readiness.mjs"]),
  runStep("PATH-016A", "TTS comparison packet refresh after current TTS readiness", ["scripts/write-part1-tts-comparison-packet.mjs"]),
  runStep("PATH-016B", "TTS comparison packet audit after refresh", ["scripts/audit-part1-tts-comparison-packet.mjs"]),
  runStep("PATH-017", "manual evidence packet refresh after current mobile/TTS preflights", ["scripts/write-part1-manual-evidence-packet.mjs"]),
  runStep("PATH-018", "manual evidence packet audit after refresh", ["scripts/audit-part1-manual-evidence-packet.mjs"]),
  runStep("PATH-018A1", "manual session challenge refresh before filled template", ["scripts/write-part1-manual-session-challenge.mjs"]),
  runStep("PATH-018A2", "manual session challenge audit before filled template", ["scripts/audit-part1-manual-session-challenge.mjs"]),
  runStep("PATH-018A3", "in-game manual capture challenge overlay data refresh", ["scripts/write-part1-manual-capture-overlay-data.mjs"]),
  runStep("PATH-018A4", "in-game manual capture challenge overlay audit", ["scripts/audit-part1-manual-capture-overlay.mjs"]),
  runStep("PATH-018A5", "manual capture overlay rejects stale challenge data", [
    "scripts/audit-part1-manual-capture-overlay.mjs",
    "--self-test-stale-challenge",
  ]),
  runStep("PATH-018A6", "manual capture overlay rejects always-on behavior", [
    "scripts/audit-part1-manual-capture-overlay.mjs",
    "--self-test-always-on",
  ]),
  runStep("PATH-018A7", "manual capture overlay rejects false Public GO", [
    "scripts/audit-part1-manual-capture-overlay.mjs",
    "--self-test-false-go",
  ]),
  runStep("PATH-018A8", "Mobile/Toss capture console refresh", [
    "scripts/write-part1-mobile-toss-capture-console.mjs",
  ]),
  runStep("PATH-018A9", "Mobile/Toss capture console audit", [
    "scripts/audit-part1-mobile-toss-capture-console.mjs",
  ]),
  runStep("PATH-018A10", "Mobile/Toss capture console rejects autofilled physical evidence", [
    "scripts/audit-part1-mobile-toss-capture-console.mjs",
    "--self-test-autofill",
  ]),
  runStep("PATH-018A11", "Mobile/Toss capture console rejects false Public GO", [
    "scripts/audit-part1-mobile-toss-capture-console.mjs",
    "--self-test-false-go",
  ]),
  runStep("PATH-018A12", "Mobile/Toss capture console rejects stale challenge", [
    "scripts/audit-part1-mobile-toss-capture-console.mjs",
    "--self-test-stale-challenge",
  ]),
  runStep("PATH-018A13", "Mobile/Toss capture console requires manualCapture=1 URLs", [
    "scripts/audit-part1-mobile-toss-capture-console.mjs",
    "--self-test-missing-manual-capture",
  ]),
  runStep("PATH-018A14", "Mobile/Toss capture console rejects network/write surfaces", [
    "scripts/audit-part1-mobile-toss-capture-console.mjs",
    "--self-test-network-write",
  ]),
  runStep("PATH-018A15", "Mobile/Toss capture export audit before filled evidence import", [
    "scripts/audit-part1-mobile-toss-capture-export.mjs",
  ]),
  runStep("PATH-018A16", "Mobile/Toss capture export valid fixture self-test", [
    "scripts/audit-part1-mobile-toss-capture-export.mjs",
    "--self-test-valid",
  ]),
  runStep("PATH-018A17", "Mobile/Toss capture export rejects stale challenge", [
    "scripts/audit-part1-mobile-toss-capture-export.mjs",
    "--self-test-stale-challenge",
  ]),
  runStep("PATH-018A18", "Mobile/Toss capture export rejects short physical session", [
    "scripts/audit-part1-mobile-toss-capture-export.mjs",
    "--self-test-short-session",
  ]),
  runStep("PATH-018A19", "Mobile/Toss capture export rejects low first-three-minute score", [
    "scripts/audit-part1-mobile-toss-capture-export.mjs",
    "--self-test-low-score",
  ]),
  runStep("PATH-018A20", "Mobile/Toss capture export rejects unbound asset proof", [
    "scripts/audit-part1-mobile-toss-capture-export.mjs",
    "--self-test-asset-unbound",
  ]),
  runStep("PATH-018A21", "Mobile/Toss capture export rejects false Public GO", [
    "scripts/audit-part1-mobile-toss-capture-export.mjs",
    "--self-test-false-go",
  ]),
  runStep("PATH-018A22", "Mobile/Toss capture export rejects thin operator notes", [
    "scripts/audit-part1-mobile-toss-capture-export.mjs",
    "--self-test-thin-notes",
  ]),
  runStep("PATH-018A23", "Mobile/Toss capture export rejects invalid screenshot/video hash", [
    "scripts/audit-part1-mobile-toss-capture-export.mjs",
    "--self-test-invalid-hash",
  ]),
  runStep("PATH-018A24", "Mobile/Toss capture apply guard current state", [
    "scripts/apply-part1-mobile-toss-capture-export.mjs",
  ]),
  runStep("PATH-018A25", "Mobile/Toss capture apply guard valid self-test", [
    "scripts/apply-part1-mobile-toss-capture-export.mjs",
    "--self-test-valid",
  ]),
  runStep("PATH-018A26", "Mobile/Toss capture apply guard waits for TTS filled evidence", [
    "scripts/apply-part1-mobile-toss-capture-export.mjs",
    "--self-test-no-tts",
  ]),
  runStep("PATH-018A27", "Mobile/Toss capture apply guard rejects invalid export audit", [
    "scripts/apply-part1-mobile-toss-capture-export.mjs",
    "--self-test-invalid-audit",
  ]),
  runStep("PATH-018A28", "Mobile/Toss capture apply guard rejects false Public GO export", [
    "scripts/apply-part1-mobile-toss-capture-export.mjs",
    "--self-test-false-go",
  ]),
  runStep("PATH-018B", "manual filled evidence template refresh", ["scripts/write-part1-manual-filled-template.mjs"]),
  runStep("PATH-018C", "manual filled evidence template audit", ["scripts/audit-part1-manual-filled-template.mjs"]),
  runStep("PATH-018C1", "manual evidence workbench refresh after current filled template", ["scripts/write-part1-manual-evidence-workbench.mjs"]),
  runStep("PATH-018C2", "manual evidence workbench audit after refresh", ["scripts/audit-part1-manual-evidence-workbench.mjs"]),
  runStep("PATH-018C2A", "TTS comparison export template refresh after current workbench", ["scripts/write-part1-tts-comparison-export-template.mjs"]),
  runStep("PATH-018C2B", "TTS comparison export template audit", ["scripts/audit-part1-tts-comparison-export-template.mjs"]),
  runStep("PATH-018C2C", "TTS comparison export template rejects autofilled scores", [
    "scripts/audit-part1-tts-comparison-export-template.mjs",
    "--self-test-autofill",
  ]),
  runStep("PATH-018C2D", "TTS comparison export template rejects false Public GO", [
    "scripts/audit-part1-tts-comparison-export-template.mjs",
    "--self-test-false-go",
  ]),
  runStep("PATH-018C2E", "TTS comparison export template rejects stale packet", [
    "scripts/audit-part1-tts-comparison-export-template.mjs",
    "--self-test-stale-packet",
  ]),
  runStep("PATH-018C2F", "TTS comparison export template rejects owner/export claims", [
    "scripts/audit-part1-tts-comparison-export-template.mjs",
    "--self-test-owner-claim",
  ]),
  runStep("PATH-018C2G", "TTS 20-line listening console refresh", ["scripts/write-part1-tts-listening-console.mjs"]),
  runStep("PATH-018C2H", "TTS 20-line listening console audit", ["scripts/audit-part1-tts-listening-console.mjs"]),
  runStep("PATH-018C2I", "TTS 20-line listening console rejects autofilled scores", [
    "scripts/audit-part1-tts-listening-console.mjs",
    "--self-test-autofill-score",
  ]),
  runStep("PATH-018C2J", "TTS 20-line listening console rejects false Public GO", [
    "scripts/audit-part1-tts-listening-console.mjs",
    "--self-test-false-go",
  ]),
  runStep("PATH-018C2K", "TTS 20-line listening console rejects stale packet", [
    "scripts/audit-part1-tts-listening-console.mjs",
    "--self-test-stale-packet",
  ]),
  runStep("PATH-018C2L", "TTS 20-line listening console rejects owner/export claims", [
    "scripts/audit-part1-tts-listening-console.mjs",
    "--self-test-owner-claim",
  ]),
  runStep("PATH-018C2M", "TTS 20-line listening console rejects network write surfaces", [
    "scripts/audit-part1-tts-listening-console.mjs",
    "--self-test-network-write",
  ]),
  runStep("PATH-018C3", "TTS human listening export audit without score substitution", ["scripts/audit-part1-tts-human-listening-export.mjs"]),
  runStep("PATH-018C4", "TTS human listening export rejects missing decisions", [
    "scripts/audit-part1-tts-human-listening-export.mjs",
    "--self-test-missing-decision",
  ]),
  runStep("PATH-018C5", "TTS human listening export rejects stale packet", [
    "scripts/audit-part1-tts-human-listening-export.mjs",
    "--self-test-stale-packet",
  ]),
  runStep("PATH-018C6", "TTS human listening export rejects low average", [
    "scripts/audit-part1-tts-human-listening-export.mjs",
    "--self-test-low-average",
  ]),
  runStep("PATH-018C7", "TTS human listening export rejects missing owner", [
    "scripts/audit-part1-tts-human-listening-export.mjs",
    "--self-test-no-owner",
  ]),
  runStep("PATH-018C8", "TTS human listening export rejects false Public GO", [
    "scripts/audit-part1-tts-human-listening-export.mjs",
    "--self-test-false-go",
  ]),
  runStep("PATH-018D", "manual mobile evidence asset hash manifest refresh", ["scripts/hash-part1-manual-evidence-assets.mjs"]),
  runStep("PATH-018E", "manual mobile evidence asset hash manifest audit", ["scripts/audit-part1-manual-evidence-assets.mjs"]),
  runStep("PATH-018E2", "manual mobile evidence asset proof-template refresh", ["scripts/write-part1-manual-evidence-asset-proof-templates.mjs"]),
  runStep("PATH-018E3", "manual mobile evidence asset proof-template audit", ["scripts/audit-part1-manual-evidence-asset-proof-templates.mjs"]),
  runStep("PATH-018E4", "manual mobile evidence asset proof-template autofill negative self-test", ["scripts/audit-part1-manual-evidence-asset-proof-templates.mjs", "--self-test-autofilled-proof"]),
  runStep("PATH-018E5", "manual mobile evidence asset proof-template false-GO negative self-test", ["scripts/audit-part1-manual-evidence-asset-proof-templates.mjs", "--self-test-false-go"]),
  runStep("PATH-018E6", "manual mobile evidence asset proof binder status refresh", ["scripts/bind-part1-manual-evidence-asset-proof.mjs"]),
  runStep("PATH-018E7", "manual mobile evidence asset proof binder audit", ["scripts/audit-part1-manual-evidence-asset-proof-binder.mjs"]),
  runStep("PATH-018E8", "manual mobile evidence asset proof binder rejects missing visual confirmation", ["scripts/bind-part1-manual-evidence-asset-proof.mjs", "--self-test-missing-confirm"]),
  runStep("PATH-018E9", "manual mobile evidence asset proof binder rejects missing challenge phrase", ["scripts/bind-part1-manual-evidence-asset-proof.mjs", "--self-test-missing-phrase"]),
  runStep("PATH-018E10", "manual mobile evidence asset proof binder rejects false Public GO", ["scripts/audit-part1-manual-evidence-asset-proof-binder.mjs", "--self-test-false-go"]),
  runStep("PATH-018F", "manual mobile evidence forged GO negative self-test", ["scripts/audit-part1-manual-evidence-assets.mjs", "--self-test-forged-public-go"]),
  runStep("PATH-018G", "manual mobile evidence invalid hash negative self-test", ["scripts/audit-part1-manual-evidence-assets.mjs", "--self-test-invalid-hash"]),
  runStep("PATH-018G2", "manual evidence doctor intake audit before import", ["scripts/audit-part1-manual-evidence-doctor.mjs"]),
  runStep("PATH-018G3", "manual evidence intake status refresh before import", ["scripts/write-part1-manual-evidence-intake-status.mjs"]),
  runStep("PATH-018G4", "manual evidence intake status audit before import", ["scripts/audit-part1-manual-evidence-intake-status.mjs"]),
  runStep("PATH-018G5", "manual evidence intake rejects forged ready state", [
    "scripts/audit-part1-manual-evidence-intake-status.mjs",
    "--self-test-forged-ready",
  ]),
  runStep("PATH-018G6", "manual evidence intake board refresh before import", [
    "scripts/write-part1-manual-evidence-intake-board.mjs",
  ]),
  runStep("PATH-018G7", "manual evidence intake board audit before import", [
    "scripts/audit-part1-manual-evidence-intake-board.mjs",
  ]),
  runStep("PATH-018G8", "manual evidence intake board rejects false GO and autofill", [
    "scripts/audit-part1-manual-evidence-intake-board.mjs",
    "--self-test-false-go",
  ]),
  runStep("PATH-018G9", "manual evidence intake board rejects missing doctor field", [
    "scripts/audit-part1-manual-evidence-intake-board.mjs",
    "--self-test-missing-field",
  ]),
  runStep("PATH-018H", "Korean ops text audit after refreshed packet artifacts", ["scripts/audit-part1-korean-ops-text.mjs"]),
  runStep("PATH-018I", "goal scope coverage after refreshed Korean ops and packet artifacts", ["scripts/audit-part1-goal-scope-coverage.mjs"]),
  runStep("PATH-018J", "current evaluation authority after refreshed goal scope", ["scripts/audit-part1-evaluation-currentness.mjs"]),
  runStep("PATH-018K", "manual evidence session runbook refresh after current evidence packet", ["scripts/write-part1-manual-session-runbook.mjs"]),
  runStep("PATH-018L", "manual evidence session runbook audit after current evidence packet", ["scripts/audit-part1-manual-session-runbook.mjs"]),
  runStep("PATH-018M", "manual GO kit refresh after current manual session", ["scripts/write-part1-manual-go-kit.mjs"]),
  runStep("PATH-018N", "manual GO kit audit after current manual session", ["scripts/audit-part1-manual-go-kit.mjs"]),
  runStep("PATH-018O", "manual GO kit rejects human/mobile score autofill", ["scripts/audit-part1-manual-go-kit.mjs", "--self-test-autofill"]),
  runStep("PATH-019", "manual proof readiness audit before release/post-manual fixation", ["scripts/audit-part1-manual-proof-readiness.mjs"]),
  runStep("PATH-019D", "manual proof readiness rejects missing follow-up command", [
    "scripts/audit-part1-manual-proof-readiness.mjs",
    "--self-test-missing-follow-up-command",
  ]),
  runStep("PATH-019E", "manual proof readiness rejects wrong follow-up command order", [
    "scripts/audit-part1-manual-proof-readiness.mjs",
    "--self-test-wrong-follow-up-order",
  ]),
  runStep("PATH-019A", "release-candidate manifest refresh before blocker audit", ["scripts/write-part1-release-candidate-manifest.mjs"]),
  runStep("PATH-019A2", "release-candidate freshness before blocker audit", ["scripts/verify-part1-release-candidate-freshness.mjs"]),
  runStep("PATH-019A3", "98+ completion evidence refresh before blocker audit", ["scripts/audit-part1-98-completion-evidence.mjs"]),
  runStep("PATH-019B", "goal blocker audit before release/post-manual fixation", ["scripts/audit-part1-goal-blockers.mjs"]),
  runStep("PATH-019C", "goal blocker rejects forged completion while blockers remain", ["scripts/audit-part1-goal-blockers.mjs", "--self-test-forged-completion-with-blockers"]),
  runStep("PATH-019A4", "objective requirements refresh after blocker audit", ["scripts/audit-part1-objective-requirements.mjs"]),
  runStep("PATH-020", "release-candidate manifest refresh after current gates", ["scripts/write-part1-release-candidate-manifest.mjs"]),
  runStep("PATH-021", "final release-candidate freshness audit", ["scripts/verify-part1-release-candidate-freshness.mjs"]),
  runStep("PATH-021C", "release-candidate guardian coverage negative self-test", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-missing-guardian"]),
  runStep("PATH-021D", "release-candidate evidence drift negative self-test", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-evidence-drift"]),
  runStep("PATH-021E", "release-candidate importer contract drift negative self-test", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-importer-drift"]),
  runStep("PATH-021E-KO", "release-candidate Korean ops audit drift negative self-test", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-korean-ops-drift"]),
  runStep("PATH-021E-SDD", "release-candidate SDD evidence drift negative self-test", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-sdd-evidence-drift"]),
  runStep("PATH-021E-HANDOFF", "release-candidate SDD handoff drift negative self-test", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-sdd-handoff-drift"]),
  runStep("PATH-021F", "release-candidate manual asset manifest drift negative self-test", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-asset-manifest-drift"]),
  runStep("PATH-021K", "release-candidate mobile CDP summary drift negative self-test", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-mobile-cdp-summary-drift"]),
  runStep("PATH-021G", "release-candidate manual public-test status drift negative self-test", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-manual-status-drift"]),
  runStep("PATH-021G-IMPORT", "release-candidate manual import audit drift negative self-test", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-manual-import-audit-drift"]),
  runStep("PATH-021H", "release-candidate post-manual review packet drift negative self-test", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-post-manual-review-packet-drift"]),
  runStep("PATH-021I", "release-candidate manual evidence packet drift negative self-test", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-manual-evidence-packet-drift"]),
  runStep("PATH-021J", "release-candidate GO positive path self-test", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-release-go-ready"]),
  runStep("PATH-025", "post-manual review packet refresh after current release freshness", ["scripts/write-part1-post-manual-review-packet.mjs"]),
  runStep("PATH-025B", "post-manual review packet artifact contract audit after current release freshness", ["scripts/audit-part1-post-manual-review-packet.mjs"]),
  runStep("PATH-025C", "post-manual review packet stale fingerprint negative self-test after current release freshness", ["scripts/audit-part1-post-manual-review-packet.mjs", "--self-test-stale-fingerprint"]),
  runStep("PATH-025D", "post-manual Gemini prompt plan refresh after current release freshness", ["scripts/write-part1-post-manual-gemini-prompt.mjs"]),
  runStep("PATH-025E", "post-manual Gemini prompt plan audit after current release freshness", ["scripts/audit-part1-post-manual-gemini-prompt.mjs"]),
  runStep("PATH-025F", "post-manual Gemini prompt rejects missing usage-log contract after current release freshness", [
    "scripts/audit-part1-post-manual-gemini-prompt.mjs",
    "--self-test-missing-usage-log-contract",
  ]),
  runStep("PATH-025G", "post-manual Gemini review runner contract audit after current release freshness", [
    "scripts/audit-part1-post-manual-gemini-review-runner.mjs",
  ]),
  runStep("PATH-026", "post-manual 98 audit after current release freshness", ["scripts/verify-part1-post-manual-98-status.mjs"]),
  runStep("PATH-027", "public gates after current post-manual 98 audit", ["scripts/verify-part1-public-gates-v2.mjs"]),
  runStep("PATH-028", "manual proof readiness after current post-manual and gates", ["scripts/audit-part1-manual-proof-readiness.mjs"]),
  runStep("PATH-028E", "manual proof readiness rejects missing follow-up command after current post-manual gates", [
    "scripts/audit-part1-manual-proof-readiness.mjs",
    "--self-test-missing-follow-up-command",
  ]),
  runStep("PATH-028F", "manual proof readiness rejects wrong follow-up command order after current post-manual gates", [
    "scripts/audit-part1-manual-proof-readiness.mjs",
    "--self-test-wrong-follow-up-order",
  ]),
  runStep("PATH-028B", "post-manual status template refresh after current post-manual gates", ["scripts/write-part1-post-manual-status-template.mjs"]),
  runStep("PATH-028C", "post-manual status template misuse audit after current post-manual gates", ["scripts/audit-part1-post-manual-status-template.mjs"]),
  runStep("PATH-028D", "post-manual closeout runbook audit after current post-manual gates", ["scripts/audit-part1-post-manual-closeout-runbook.mjs"]),
  runStep("PATH-028D2", "post-manual closeout rejects missing human-score guard after current post-manual gates", [
    "scripts/audit-part1-post-manual-closeout-runbook.mjs",
    "--self-test-missing-human-score-guard",
  ]),
  runStep("PATH-028D3", "post-manual closeout chain dry-run audit after current post-manual gates", [
    "scripts/run-part1-post-manual-closeout-chain.mjs",
    "--audit",
  ]),
  runStep("PATH-028D4", "post-manual Gemini prompt plan refresh after current post-manual gates", [
    "scripts/write-part1-post-manual-gemini-prompt.mjs",
  ]),
  runStep("PATH-028D5", "post-manual Gemini prompt plan audit after current post-manual gates", [
    "scripts/audit-part1-post-manual-gemini-prompt.mjs",
  ]),
  runStep("PATH-028D8", "post-manual Gemini review runner contract audit after current post-manual gates", [
    "scripts/audit-part1-post-manual-gemini-review-runner.mjs",
  ]),
  runStep("PATH-028D6", "manual evidence session runbook refresh after current post-manual gates", [
    "scripts/write-part1-manual-session-runbook.mjs",
  ]),
  runStep("PATH-028D7", "manual evidence session runbook audit after current post-manual gates", [
    "scripts/audit-part1-manual-session-runbook.mjs",
  ]),
  runStep("PATH-028D9", "manual evidence intake board refresh after current post-manual gates", [
    "scripts/write-part1-manual-evidence-intake-board.mjs",
  ]),
  runStep("PATH-028D10", "manual evidence intake board audit after current post-manual gates", [
    "scripts/audit-part1-manual-evidence-intake-board.mjs",
  ]),
  runStep("PATH-020B", "release-candidate manifest refresh after current post-manual gates", ["scripts/write-part1-release-candidate-manifest.mjs"]),
  runStep("PATH-021B", "release-candidate freshness after current post-manual gates", ["scripts/verify-part1-release-candidate-freshness.mjs"]),
  runStep("PATH-021C2", "release-candidate guardian coverage negative self-test after current post-manual gates", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-missing-guardian"]),
  runStep("PATH-021D2", "release-candidate evidence drift negative self-test after current post-manual gates", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-evidence-drift"]),
  runStep("PATH-021E2", "release-candidate importer contract drift negative self-test after current post-manual gates", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-importer-drift"]),
  runStep("PATH-021E2-KO", "release-candidate Korean ops audit drift negative self-test after current post-manual gates", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-korean-ops-drift"]),
  runStep("PATH-021E2-SDD", "release-candidate SDD evidence drift negative self-test after current post-manual gates", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-sdd-evidence-drift"]),
  runStep("PATH-021E2-HANDOFF", "release-candidate SDD handoff drift negative self-test after current post-manual gates", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-sdd-handoff-drift"]),
  runStep("PATH-021F2", "release-candidate manual asset manifest drift negative self-test after current post-manual gates", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-asset-manifest-drift"]),
  runStep("PATH-021K2", "release-candidate mobile CDP summary drift negative self-test after current post-manual gates", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-mobile-cdp-summary-drift"]),
  runStep("PATH-021G2", "release-candidate manual public-test status drift negative self-test after current post-manual gates", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-manual-status-drift"]),
  runStep("PATH-021G2-IMPORT", "release-candidate manual import audit drift negative self-test after current post-manual gates", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-manual-import-audit-drift"]),
  runStep("PATH-021H2", "release-candidate post-manual review packet drift negative self-test after current post-manual gates", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-post-manual-review-packet-drift"]),
  runStep("PATH-021I2", "release-candidate manual evidence packet drift negative self-test after current post-manual gates", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-manual-evidence-packet-drift"]),
  runStep("PATH-021J2", "release-candidate GO positive path self-test after current post-manual gates", ["scripts/verify-part1-release-candidate-freshness.mjs", "--self-test-release-go-ready"]),
  runStep("PATH-022", "98+ completion evidence matrix after current release freshness and preflights", ["scripts/audit-part1-98-completion-evidence.mjs"]),
  runStep("PATH-023", "final goal audit after current 98 evidence matrix", ["scripts/verify-part1-goal-completion-v2.mjs"]),
  runStep("PATH-023A", "final goal audit stale release freshness negative self-test", ["scripts/verify-part1-goal-completion-v2.mjs", "--self-test-release-stale"]),
  runStep("PATH-023E", "final goal audit unexpected post-manual lens negative self-test", ["scripts/verify-part1-goal-completion-v2.mjs", "--self-test-unexpected-lens"]),
  runStep("PATH-023B", "final goal blocker audit after current goal audit", ["scripts/audit-part1-goal-blockers.mjs"]),
  runStep("PATH-023F", "final goal blocker rejects forged completion while blockers remain", ["scripts/audit-part1-goal-blockers.mjs", "--self-test-forged-completion-with-blockers"]),
  runStep("PATH-023C", "objective requirements audit after final goal blocker audit", ["scripts/audit-part1-objective-requirements.mjs"]),
  runStep("PATH-023D", "objective requirements stale release freshness negative self-test", ["scripts/audit-part1-objective-requirements.mjs", "--self-test-release-stale"]),
  runStep("PATH-023G", "objective evidence Korean UTF-8 readback audit", ["scripts/audit-part1-objective-korean-readback.mjs"]),
  runStep("PATH-023H", "objective evidence Korean mojibake negative self-test", ["scripts/audit-part1-objective-korean-readback.mjs", "--self-test-mojibake"]),
  runStep("PATH-024", "evidence artifact order audit after final goal audit", ["scripts/audit-part1-evidence-order.mjs"]),
  runStep("PATH-024B", "evidence order rejects post-manifest closure files inside release manifest", [
    "scripts/audit-part1-evidence-order.mjs",
    "--self-test-post-manifest-closure-in-manifest",
  ]),
];

const [
  gateAudit,
  goalAudit,
  manualStatus,
  packetAudit,
  postManualAudit,
  releaseFreshness,
  koreanOpsAudit,
  koreanSurfaceAudit,
  releaseReviewSurfaceAudit,
  sourceRuntimeAudit,
  ch01First10Audit,
  agencyOutcomeAudit,
  bossLockTeachingAudit,
  conditionSafetyAudit,
  goalScopeAudit,
  completionEvidenceAudit,
  geminiDirectorAudit,
  geminiUsageAudit,
  evaluationCurrentnessAudit,
  manualProofAudit,
  goalBlockerAudit,
  objectiveRequirementsAudit,
  objectiveKoreanReadbackAudit,
  postManualCloseoutAudit,
  postManualReviewPacketAudit,
  postManualGeminiPromptAudit,
  postManualGeminiReviewRunnerAudit,
  manualIntakeStatusAudit,
  manualIntakeBoardAudit,
  manualSessionAudit,
  sddApprovalAudit,
] = await Promise.all([
  readJson("docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json"),
  readJson("docs/ops/PART1_GOAL_COMPLETION_AUDIT.json"),
  readJson("docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json"),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_PACKET_AUDIT.json"),
  readJson("docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json"),
  readJson("docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json"),
  readJson("docs/ops/PART1_KOREAN_OPS_TEXT_AUDIT.json"),
  readJson("docs/ops/PART1_KOREAN_SURFACE_AUDIT.json"),
  readJson("docs/ops/PART1_RELEASE_REVIEW_SURFACE_AUDIT.json"),
  readJson("docs/ops/PART1_SOURCE_RUNTIME_SYNC_AUDIT.json"),
  readJson("docs/ops/PART1_CH01_FIRST10_AUDIT.json"),
  readJson("docs/ops/PART1_AGENCY_OUTCOME_AUDIT.json"),
  readJson("docs/ops/PART1_BOSS_LOCK_TEACHING_AUDIT.json"),
  readJson("docs/ops/PART1_CONDITION_SAFETY_AUDIT.json"),
  readJson("docs/ops/PART1_GOAL_SCOPE_COVERAGE_AUDIT.json"),
  readJson("docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.json"),
  readJson("docs/ops/PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.json"),
  readJson("docs/ops/PART1_GEMINI_USAGE_EVIDENCE_AUDIT.json"),
  readJson("docs/ops/PART1_EVALUATION_CURRENTNESS_AUDIT.json"),
  readJson("docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.json"),
  readJson("docs/ops/PART1_GOAL_BLOCKER_AUDIT.json"),
  readJson("docs/ops/PART1_OBJECTIVE_REQUIREMENTS_AUDIT.json"),
  readJson("docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.json"),
  readJson("docs/ops/PART1_POST_MANUAL_CLOSEOUT_RUNBOOK_AUDIT.json"),
  readJson("docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET_AUDIT.json"),
  readJson("docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT_AUDIT.json"),
  readJson("docs/ops/PART1_POST_MANUAL_GEMINI_REVIEW_RUNNER_AUDIT.json"),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_STATUS_AUDIT.json"),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_BOARD_AUDIT.json"),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK_AUDIT.json"),
  readJson("docs/ops/PART1_SDD_APPROVAL_LEDGER_AUDIT.json"),
]);

const automaticPathPass = steps.every((step) => step.status === "pass");
const releaseGoPass = Boolean(
  goalAudit.goal_achieved === true &&
    gateAudit.public_test_ready === true &&
    manualStatus.public_test_ready === true &&
    manualStatus.decision === "go" &&
    postManualAudit.pass === true &&
    releaseFreshness.candidate_fresh === true &&
    koreanOpsAudit.pass === true &&
    koreanSurfaceAudit.pass === true &&
    releaseReviewSurfaceAudit.pass === true &&
    sourceRuntimeAudit.pass === true &&
    ch01First10Audit.pass === true &&
    agencyOutcomeAudit.pass === true &&
    bossLockTeachingAudit.pass === true &&
    conditionSafetyAudit.pass === true &&
    goalScopeAudit.pass === true &&
    geminiDirectorAudit.pass === true &&
    geminiUsageAudit.pass === true &&
    evaluationCurrentnessAudit.pass === true &&
    manualProofAudit.pass === true &&
    goalBlockerAudit.audit_pass === true &&
    goalBlockerAudit.completion_proven === true &&
    goalBlockerAudit.public_go_allowed === true &&
    Number(goalBlockerAudit.pending_blocker_count ?? 0) === 0 &&
    objectiveRequirementsAudit.audit_pass === true &&
    objectiveKoreanReadbackAudit.pass === true &&
    postManualCloseoutAudit.pass === true &&
    postManualReviewPacketAudit.pass === true &&
    postManualGeminiPromptAudit.pass === true &&
    postManualGeminiReviewRunnerAudit.pass === true &&
    manualIntakeStatusAudit.pass === true &&
    manualIntakeBoardAudit.pass === true &&
    manualSessionAudit.pass === true &&
    sddApprovalAudit.pass === true &&
    completionEvidenceAudit.completion_proven === true,
);

const remaining = [];
if (!sddApprovalAudit.pass) remaining.push("SDD approval ledger와 implement-start 기록이 현재 /goals continuation과 일치하지 않는다.");
if (!manualStatus.public_test_ready) remaining.push("MANUAL-001/002/003 실제 사람 청취/모바일 증거가 아직 pass/go가 아니다.");
if (!gateAudit.public_test_ready) remaining.push("수동 증거가 통과하기 전까지 공개 테스트 게이트 감사는 NO-GO 상태다.");
if (!postManualAudit.pass) remaining.push("수동 증거 후 98+ 감독단/Gemini 상태가 아직 증명되지 않았다.");
if (!koreanOpsAudit.pass) remaining.push("한국어 ops 문구 감사가 아직 통과하지 않았다.");
if (!koreanSurfaceAudit.pass) remaining.push("Part 1 ops/script 한국어 표면 감사가 아직 통과하지 않았다.");
if (!releaseReviewSurfaceAudit.pass) remaining.push("release review 화면의 한국어/모바일 증거 입력 표면 감사가 아직 통과하지 않았다.");
if (!sourceRuntimeAudit.pass) remaining.push("CH01~CH05 원본과 runtime pack 동기화 감사가 아직 통과하지 않았다.");
if (!ch01First10Audit.pass) remaining.push("CH01 첫 10분 선택지 반복/신호/미완성 라벨 감사가 아직 통과하지 않았다.");
if (!agencyOutcomeAudit.pass) remaining.push("same-next 체감 분기 결과 이벤트 감사가 아직 통과하지 않았다.");
if (!bossLockTeachingAudit.pass) remaining.push("보스 aftermath / 잠금 조건 안내 직접 감사가 아직 통과하지 않았다.");
if (!conditionSafetyAudit.pass) remaining.push("조건/잠금 경로 안전성 감사가 아직 통과하지 않았다.");
if (!manualProofAudit.pass) remaining.push("수동 증거 proof-readiness 감사가 아직 통과하지 않았다.");
if (!manualSessionAudit.pass) remaining.push("수동 증거 세션 runbook 감사가 아직 통과하지 않았다.");
if (!postManualCloseoutAudit.pass) remaining.push("수동 증거 후 closeout runbook 감사가 아직 통과하지 않았다.");
if (!postManualReviewPacketAudit.pass) remaining.push("수동 증거 후 98+ review packet 감사가 아직 통과하지 않았다.");
if (!postManualGeminiPromptAudit.pass) remaining.push("수동 증거 후 Gemini prompt/usage 계약 감사가 아직 통과하지 않았다.");
if (!postManualGeminiReviewRunnerAudit.pass) remaining.push("수동 증거 후 Gemini review runner 감사가 아직 통과하지 않았다.");
if (!manualIntakeStatusAudit.pass) remaining.push("수동 증거 intake status 감사가 아직 통과하지 않았다.");
if (!manualIntakeBoardAudit.pass) remaining.push("수동 증거 intake board 감사가 아직 통과하지 않았다.");
if (!goalScopeAudit.pass) remaining.push("목표 범위 커버리지 감사가 아직 통과하지 않았다.");
if (!geminiDirectorAudit.pass) remaining.push("Gemini/20년차 감독단 98+ 증거 감사가 아직 통과하지 않았다.");
if (!geminiUsageAudit.pass) remaining.push("Gemini usage log와 산출물 증거 감사가 아직 통과하지 않았다.");
if (!evaluationCurrentnessAudit.pass) remaining.push("현재 평가 권위 산출물 감사가 아직 통과하지 않았다.");
if (!goalBlockerAudit.audit_pass) remaining.push("목표 blocker 감사가 아직 통과하지 않았다.");
if (!objectiveRequirementsAudit.audit_pass) remaining.push("목표 요구사항 감사가 아직 통과하지 않았다.");
if (!objectiveKoreanReadbackAudit.pass) remaining.push("목표 증거 한국어 readback 감사가 아직 통과하지 않았다.");
if (!completionEvidenceAudit.audit_pass) remaining.push("98+ 완료 증거 매트릭스가 아직 자동 요구사항을 통과하지 않았다.");
if (!completionEvidenceAudit.completion_proven) remaining.push("98+ 완료 증거 매트릭스가 실제 공개 테스트 GO 완료를 아직 증명하지 못했다.");
if (!releaseFreshness.candidate_fresh) remaining.push("release candidate manifest가 현재 핵심 파일/Git 상태와 일치하지 않는다.");
if (!goalAudit.goal_achieved) remaining.push("현재 실제 상태에서 goal audit은 아직 완료가 아니다.");

const report = {
  schema: "donggrol.part1.completion_path_audit.v1",
  generated_at: new Date().toISOString(),
  overall_status: goalAudit.goal_achieved ? "complete" : automaticPathPass ? "path_verified_real_evidence_pending" : "path_has_failures",
  manual_evidence_boundary:
    "사람 청취와 실제 모바일/audio 증거가 없으면 공개 테스트 GO와 실제 목표 완료를 선언하지 않는다.",
  automatic_path_pass: automaticPathPass,
  release_go_pass: releaseGoPass,
  real_goal_achieved: goalAudit.goal_achieved === true,
  public_test_ready: gateAudit.public_test_ready === true,
  manual_public_test_ready: manualStatus.public_test_ready === true,
  packet_audit_pass: packetAudit.pass === true,
  post_manual_98_pass: postManualAudit.pass === true,
  korean_ops_text_pass: koreanOpsAudit.pass === true,
  conservative_score_korean_pass: steps.find((step) => step.id === "PATH-014C")?.parsed?.pass === true,
  korean_surface_pass: koreanSurfaceAudit.pass === true,
  release_review_surface_pass: releaseReviewSurfaceAudit.pass === true,
  source_runtime_sync_pass: sourceRuntimeAudit.pass === true,
  ch01_first10_pass: ch01First10Audit.pass === true,
  agency_outcome_pass: agencyOutcomeAudit.pass === true,
  boss_lock_teaching_pass: bossLockTeachingAudit.pass === true,
  condition_safety_pass: conditionSafetyAudit.pass === true,
  manual_proof_readiness_pass: manualProofAudit.pass === true,
  post_manual_closeout_pass: postManualCloseoutAudit.pass === true,
  post_manual_review_packet_pass: postManualReviewPacketAudit.pass === true,
  post_manual_gemini_prompt_pass: postManualGeminiPromptAudit.pass === true,
  post_manual_gemini_review_runner_pass: postManualGeminiReviewRunnerAudit.pass === true,
  manual_intake_status_pass: manualIntakeStatusAudit.pass === true,
  manual_intake_board_pass: manualIntakeBoardAudit.pass === true,
  sdd_approval_pass: sddApprovalAudit.pass === true,
  goal_scope_coverage_pass: goalScopeAudit.pass === true,
  gemini_director_evidence_pass: geminiDirectorAudit.pass === true,
  gemini_usage_evidence_pass: geminiUsageAudit.pass === true,
  evaluation_currentness_pass: evaluationCurrentnessAudit.pass === true,
  goal_blocker_audit_pass: goalBlockerAudit.audit_pass === true,
  goal_blocker_completion_proven: goalBlockerAudit.completion_proven === true,
  goal_blocker_public_go_allowed: goalBlockerAudit.public_go_allowed === true,
  goal_blocker_pending_count: goalBlockerAudit.pending_blocker_count ?? null,
  objective_requirements_audit_pass: objectiveRequirementsAudit.audit_pass === true,
  objective_requirements_pending_external_count: objectiveRequirementsAudit.pending_external_count ?? null,
  objective_korean_readback_pass: objectiveKoreanReadbackAudit.pass === true,
  completion_evidence_pass: completionEvidenceAudit.audit_pass === true,
  completion_evidence_proven: completionEvidenceAudit.completion_proven === true,
  evidence_order_pass: steps.find((step) => step.id === "PATH-024")?.parsed?.pass === true,
  release_candidate_fresh: releaseFreshness.candidate_fresh === true,
  manual_docs_preserve_pass: steps.find((step) => step.id === "PATH-014B")?.parsed?.pass === true,
  steps,
  remaining,
  artifacts: {
    json: "docs/ops/PART1_COMPLETION_PATH_AUDIT.json",
    markdown: "docs/ops/PART1_COMPLETION_PATH_AUDIT.md",
  },
};

report.manual_evidence_boundary =
  "사람 TTS 청취와 실제 모바일/audio 증거가 없으면 공개 테스트 GO와 실제 목표 완료를 선언하지 않는다.";

function readableMarkdown(report) {
  return [
    "# Part 1 완료 경로 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 종합 상태: ${report.overall_status}`,
    `- 자동 경로 통과: ${boolKo(report.automatic_path_pass)}`,
    `- 출시 GO 통과: ${boolKo(report.release_go_pass)}`,
    `- 실제 목표 완료: ${boolKo(report.real_goal_achieved)}`,
    `- 공개 테스트 준비: ${boolKo(report.public_test_ready)}`,
    "",
    "## 단계",
    "",
    "| 단계 | 상태 | 종료 코드 | 요약 |",
    "|---|---|---:|---|",
    ...report.steps.map((step) => `| ${step.id} ${titleKo(step.title)} | ${statusKo(step.status)} | ${step.exit_code} | ${summary(step).replaceAll("|", "/")} |`),
    "",
    "## 남은 조건",
    "",
    ...report.remaining.map((item) => `- ${item}`),
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, readableMarkdown(report), "utf8");

console.log(
  JSON.stringify(
    {
      overall_status: report.overall_status,
      automatic_path_pass: report.automatic_path_pass,
      release_go_pass: report.release_go_pass,
      real_goal_achieved: report.real_goal_achieved,
      public_test_ready: report.public_test_ready,
      korean_ops_text_pass: report.korean_ops_text_pass,
      conservative_score_korean_pass: report.conservative_score_korean_pass,
      korean_surface_pass: report.korean_surface_pass,
      release_review_surface_pass: report.release_review_surface_pass,
      manual_docs_preserve_pass: report.manual_docs_preserve_pass,
      source_runtime_sync_pass: report.source_runtime_sync_pass,
      ch01_first10_pass: report.ch01_first10_pass,
      agency_outcome_pass: report.agency_outcome_pass,
      boss_lock_teaching_pass: report.boss_lock_teaching_pass,
      condition_safety_pass: report.condition_safety_pass,
      manual_proof_readiness_pass: report.manual_proof_readiness_pass,
      post_manual_closeout_pass: report.post_manual_closeout_pass,
      post_manual_review_packet_pass: report.post_manual_review_packet_pass,
      post_manual_gemini_prompt_pass: report.post_manual_gemini_prompt_pass,
      post_manual_gemini_review_runner_pass: report.post_manual_gemini_review_runner_pass,
      manual_intake_status_pass: report.manual_intake_status_pass,
      manual_intake_board_pass: report.manual_intake_board_pass,
      sdd_approval_pass: report.sdd_approval_pass,
      goal_scope_coverage_pass: report.goal_scope_coverage_pass,
      gemini_director_evidence_pass: report.gemini_director_evidence_pass,
      gemini_usage_evidence_pass: report.gemini_usage_evidence_pass,
      evaluation_currentness_pass: report.evaluation_currentness_pass,
      goal_blocker_audit_pass: report.goal_blocker_audit_pass,
      goal_blocker_completion_proven: report.goal_blocker_completion_proven,
      goal_blocker_public_go_allowed: report.goal_blocker_public_go_allowed,
      goal_blocker_pending_count: report.goal_blocker_pending_count,
      objective_requirements_audit_pass: report.objective_requirements_audit_pass,
      objective_requirements_pending_external_count: report.objective_requirements_pending_external_count,
      objective_korean_readback_pass: report.objective_korean_readback_pass,
      completion_evidence_pass: report.completion_evidence_pass,
      completion_evidence_proven: report.completion_evidence_proven,
      remaining: report.remaining.length,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!automaticPathPass) process.exitCode = 1;
