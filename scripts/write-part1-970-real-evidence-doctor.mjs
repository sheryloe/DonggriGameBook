import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "docs", "ops");
const jsonOut = path.join(outDir, "PART1_970_REAL_EVIDENCE_DOCTOR.json");
const mdOut = path.join(outDir, "PART1_970_REAL_EVIDENCE_DOCTOR.md");

async function readJson(relativePath, fallback = null) {
  try {
    return JSON.parse(await fs.readFile(path.join(root, relativePath), "utf8"));
  } catch {
    return fallback;
  }
}

function bool(value) {
  return value === true;
}

function statusOf(audit, fallback = "missing") {
  return audit?.status ?? (audit ? "present" : fallback);
}

function lane(scorecard, id) {
  return (scorecard?.items ?? []).find((item) => item.id === id) ?? {};
}

function command(phase, value, unblocks = []) {
  return { phase, command: value, unblocks };
}

const bgmEvidenceSessionCommand =
  "run npm run ops:part1:bgm-operator-open-packet, open docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.html, run npm run qa:part1:bgm-operator-open-packet, then run npm run ops:part1:bgm-evidence-session, open docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html, run npm run qa:part1:bgm-evidence-session, then open docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html, run npm run qa:part1:bgm-technical-preflight, open docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html, export/download PART1_BGM_CHRONO_LISTENING_EXPORT.json, then run npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening so the closeout runner checks default download candidates, imports the real export, audits it, and reruns the real evidence doctor, then npm run qa:part1:bgm-evidence-closeout";

const bgmEvidenceSessionLadderCommand =
  "npm run ops:part1:bgm-operator-open-packet, then open docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.html, then npm run qa:part1:bgm-operator-open-packet, then npm run ops:part1:bgm-evidence-session, then open docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html, then npm run qa:part1:bgm-evidence-session, then open docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html, then npm run qa:part1:bgm-technical-preflight, then open docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html, then npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening, then npm run qa:part1:bgm-evidence-closeout";

const ttsEvidenceCloseoutCommand =
  "run npm run ops:part1:tts-evidence-closeout, open docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html, export/download PART1_TTS_20LINE_COMPARISON_EXPORT.json, then run npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening so the runner checks default download candidates, imports the real export, audits it, applies validated TTS, and reruns the real evidence doctor";

const ttsEvidenceCloseoutLadderCommand =
  "npm run ops:part1:tts-evidence-closeout, then open docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html, then npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening, which internally runs npm run ops:part1:import-tts-listening, npm run qa:part1:tts-human-listening-export, and npm run ops:part1:apply-tts-comparison when the real export is valid, then npm run qa:part1:tts-evidence-closeout";

const mobileTossEvidenceCloseoutCommand =
  "run npm run ops:part1:mobile-toss-evidence-closeout, open docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html, run a real 360-430px physical/Toss-like session, save screenshot/video assets under docs/ops/manual-evidence-assets/, run npm run ops:part1:evidence-assets, then run npm run ops:part1:evidence-asset-proof-bind with --asset, --visible-text, --operator, --note, and --confirm-visual after real visual inspection, export/download PART1_MOBILE_TOSS_CAPTURE_EXPORT.json, then run npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture so the runner checks default download candidates, imports the real export, audits it, applies validated Mobile/Toss fields only after TTS filled evidence is ready, and reruns the real evidence doctor";

const mobileTossEvidenceCloseoutLadderCommand =
  "npm run ops:part1:mobile-toss-evidence-closeout, then open docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html, then npm run ops:part1:evidence-assets, then npm run ops:part1:evidence-asset-proof-bind with the real asset/challenge transcript, then npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture, which internally runs npm run ops:part1:import-mobile-toss-capture, npm run qa:part1:mobile-toss-capture-export, and npm run ops:part1:apply-mobile-toss-capture when TTS and Mobile/Toss evidence are valid, then npm run qa:part1:mobile-toss-evidence-closeout";

function chooseNext({ bgm, tts, mobile, mobileApply, importAudit, postManual, scorecard, completion }) {
  if (!bool(bgm?.export_present)) {
    return {
      id: "create_bgm_context_export",
      title: "BGM 8-track context export",
      command: bgmEvidenceSessionCommand,
      lifts_score_directly: false,
      why: "BGM is context-only, but the agreed 10-step order puts it before TTS scoring to catch mood/timing clashes.",
    };
  }
  if (!bool(tts?.export_ready_for_apply)) {
    return {
      id: "create_tts_human_export",
      title: "TTS 20-line human listening export",
      command: ttsEvidenceCloseoutCommand,
      lifts_score_directly: true,
      why: "950-14 remains 40/50 until real listening evidence validates.",
    };
  }
  if (statusOf(mobileApply) === "waiting_for_tts_filled_evidence") {
    return {
      id: "apply_validated_tts",
      title: "Apply validated TTS into filled evidence",
      command: "npm run ops:part1:apply-tts-comparison",
      lifts_score_directly: false,
      why: "Mobile/Toss apply guard will not write filled evidence until validated TTS readiness exists.",
    };
  }
  if (!bool(mobile?.export_ready_for_filled_evidence)) {
    return {
      id: "create_mobile_toss_export",
      title: "Physical Mobile/Toss-like capture export",
      command: mobileTossEvidenceCloseoutCommand,
      lifts_score_directly: true,
      why: "950-17 remains pending until physical-device/WebView behavior is proven.",
    };
  }
  if (statusOf(mobileApply) !== "applied" && !bool(mobileApply?.writes_filled_evidence)) {
    return {
      id: "apply_mobile_toss_export",
      title: "Apply validated Mobile/Toss export",
      command: "npm run ops:part1:apply-mobile-toss-capture",
      lifts_score_directly: false,
      why: "Validated mobile fields must be merged through the apply guard before import.",
    };
  }
  if (!bool(importAudit?.public_test_ready)) {
    return {
      id: "import_filled_evidence",
      title: "Import filled manual evidence",
      command: "npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
      lifts_score_directly: true,
      why: "Manual gates must be imported before post-manual review can honestly lift 950-05.",
    };
  }
  if (!bool(postManual?.post_manual_98_pass ?? postManual?.pass)) {
    return {
      id: "run_post_manual_review",
      title: "Post-manual 98+ value review",
      command: "npm run qa:part1:post-manual-98 -- --require-ready",
      lifts_score_directly: true,
      why: "950-05 stays pending until the post-manual value/trust review passes from real evidence.",
    };
  }
  if (!bool(scorecard?.all_items_48_plus_proven)) {
    return {
      id: "rerun_scorecard",
      title: "Rerun 20-item scorecard",
      command: "npm run qa:part1:950-scorecard",
      lifts_score_directly: true,
      why: "All 20 items must be floor-proven before final closure can be claimed.",
    };
  }
  if (!bool(completion?.real_goal_achieved)) {
    return {
      id: "run_final_completion_path",
      title: "Final closure and completion path",
      command: "npm run qa:part1:completion-path",
      lifts_score_directly: false,
      why: "950-20 closes only when final closure and completion path agree.",
    };
  }
  return {
    id: "none",
    title: "No remaining action",
    command: "",
    lifts_score_directly: false,
    why: "All evidence appears complete; run the completion audit before marking the goal complete.",
  };
}

function renderMarkdown(report) {
  return [
    "# Part 1 970 Real Evidence Doctor",
    "",
    `- generated_at: ${report.generated_at}`,
    `- status: ${report.status}`,
    `- current_total: ${report.score_math.current_total}/1000`,
    `- items_floor_proven: ${report.score_math.items_floor_proven}/20`,
    `- projected_total_at_manual_floor: ${report.score_math.projected_total_at_manual_floor}/1000`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- real_goal_achieved: ${report.real_goal_achieved}`,
    "",
    "## Next Action",
    "",
    `- id: ${report.next_unblocked_action.id}`,
    `- title: ${report.next_unblocked_action.title}`,
    `- command: \`${report.next_unblocked_action.command}\``,
    `- why: ${report.next_unblocked_action.why}`,
    "",
    "## Remaining Lanes",
    "",
    "| id | current | floor proven | blocker | next |",
    "| --- | ---: | --- | --- | --- |",
    ...report.lane_diagnosis.map(
      (item) => `| ${item.id} | ${item.current_score}/50 | ${item.floor_proven} | ${item.blocker} | ${item.next_action} |`,
    ),
    "",
    "## Export Status",
    "",
    "| export | status | present | ready | target |",
    "| --- | --- | --- | --- | --- |",
    ...report.export_status.map((item) => `| ${item.id} | ${item.status} | ${item.present} | ${item.ready} | ${item.target} |`),
    "",
    "## Command Ladder",
    "",
    ...report.command_ladder.map((item, index) => `${index + 1}. ${item.phase}: \`${item.command}\``),
    "",
  ].join("\n");
}

await fs.mkdir(outDir, { recursive: true });

const [kickoff, scorecard, bgm, tts, mobile, mobileApply, importAudit, postManual, finalClosure, completion, releaseFreshness] =
  await Promise.all([
    readJson("docs/ops/PART1_970_MANUAL_EVIDENCE_KICKOFF.json", {}),
    readJson("docs/ops/PART1_950_SCORECARD_AUDIT.json", {}),
    readJson("docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE_AUDIT.json", {}),
    readJson("docs/ops/PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.json", {}),
    readJson("docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.json", {}),
    readJson("docs/ops/PART1_MOBILE_TOSS_CAPTURE_APPLY_AUDIT.json", {}),
    readJson("docs/ops/PART1_MANUAL_EVIDENCE_IMPORT_AUDIT.json", {}),
    readJson("docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json", {}),
    readJson("docs/ops/PART1_FINAL_EVIDENCE_CLOSURE_AUDIT.json", {}),
    readJson("docs/ops/PART1_COMPLETION_PATH_AUDIT.json", {}),
    readJson("docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json", {}),
  ]);

const next = chooseNext({ bgm, tts, mobile, mobileApply, importAudit, postManual, scorecard, completion });
const laneDiagnosis = [
  {
    id: "950-14",
    current_score: lane(scorecard, "950-14").score ?? 40,
    floor_proven: bool(lane(scorecard, "950-14").floor_proven),
    blocker: bool(tts?.export_ready_for_apply) ? "validated TTS export exists; apply/import still pending" : "real TTS listening export missing or invalid",
    next_action: bool(tts?.export_ready_for_apply) ? "npm run ops:part1:apply-tts-comparison" : "npm run qa:part1:tts-human-listening-export",
  },
  {
    id: "950-17",
    current_score: lane(scorecard, "950-17").score ?? 47,
    floor_proven: bool(lane(scorecard, "950-17").floor_proven),
    blocker: bool(mobile?.export_ready_for_filled_evidence)
      ? "validated Mobile/Toss export exists; apply/import still pending"
      : "real physical Mobile/Toss-like export missing or invalid",
    next_action: bool(mobile?.export_ready_for_filled_evidence)
      ? "npm run ops:part1:apply-mobile-toss-capture"
      : "npm run ops:part1:mobile-toss-evidence-closeout, then open docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html, run real capture, bind hashed proof assets, then npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture. Use an explicit --input only after intentionally selecting an exact numbered browser download",
  },
  {
    id: "950-05",
    current_score: lane(scorecard, "950-05").score ?? 40,
    floor_proven: bool(lane(scorecard, "950-05").floor_proven),
    blocker: bool(postManual?.post_manual_98_pass ?? postManual?.pass)
      ? "post-manual review appears ready; rerun scorecard"
      : "post-manual value review must wait for imported real manual evidence",
    next_action: "npm run qa:part1:post-manual-98 -- --require-ready",
  },
  {
    id: "950-20",
    current_score: lane(scorecard, "950-20").score ?? 40,
    floor_proven: bool(lane(scorecard, "950-20").floor_proven),
    blocker: bool(completion?.real_goal_achieved) ? "completion appears ready; verify goal audit" : "final closure/completion path still waiting for real evidence",
    next_action: "npm run qa:part1:completion-path",
  },
];

const report = {
  schema: "donggrol.part1.970_real_evidence_doctor.v1",
  generated_at: new Date().toISOString(),
  pass: true,
  status: "real_evidence_pending",
  public_go_allowed: false,
  app_go_allowed: false,
  release_go_allowed: false,
  manual_score_autofill_allowed: false,
  real_goal_achieved: false,
  completion_proven: false,
  source_kickoff_generated_at: kickoff.generated_at ?? "",
  score_math: {
    current_total: scorecard.conservative_total ?? kickoff.score_math?.current_total ?? 954,
    projected_total_at_manual_floor: kickoff.score_math?.projected_total_at_manual_floor ?? 979,
    items_floor_proven: scorecard.items_floor_proven ?? 16,
    all_items_48_plus_proven: bool(scorecard.all_items_48_plus_proven),
    manual_only_items_below_floor: scorecard.manual_only_items_below_floor ?? 4,
  },
  next_unblocked_action: next,
  lane_diagnosis: laneDiagnosis,
  export_status: [
    {
      id: "BGM",
      status: statusOf(bgm),
      present: bool(bgm?.export_present),
      ready: bool(bgm?.export_ready_context_only),
      target: bgm?.export_path ?? "docs/ops/PART1_BGM_CHRONO_LISTENING_EXPORT.json",
    },
    {
      id: "TTS",
      status: statusOf(tts),
      present: bool(tts?.export_present),
      ready: bool(tts?.export_ready_for_apply),
      target: tts?.export_path ?? "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.json",
    },
    {
      id: "MOBILE_TOSS",
      status: statusOf(mobile),
      present: bool(mobile?.export_present),
      ready: bool(mobile?.export_ready_for_filled_evidence),
      target: mobile?.export_path ?? "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT.json",
    },
  ],
  command_ladder: [
    command("Kickoff surface", "open docs/ops/PART1_970_MANUAL_EVIDENCE_KICKOFF.html", ["operator starts evidence run"]),
    command("BGM context", bgmEvidenceSessionLadderCommand, ["BGM context only"]),
    command("TTS evidence closeout", ttsEvidenceCloseoutLadderCommand, ["950-14", "filled evidence TTS readiness"]),
    command("Apply TTS fallback", "npm run ops:part1:apply-tts-comparison", ["filled evidence TTS readiness"]),
    command("Asset hash", "npm run ops:part1:evidence-assets", ["proof sidecars"]),
    command("Asset bind", "npm run ops:part1:evidence-asset-proof-bind", ["physical proof binding"]),
    command("Mobile/Toss evidence closeout", mobileTossEvidenceCloseoutLadderCommand, ["950-17", "950-20"]),
    command("Apply mobile", "npm run ops:part1:apply-mobile-toss-capture", ["filled evidence mobile readiness"]),
    command("Import evidence", "npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json", ["manual gates"]),
    command("Post-manual review", "npm run qa:part1:post-manual-98 -- --require-ready", ["950-05"]),
    command("Scorecard", "npm run qa:part1:950-scorecard", ["20/20 floor proof"]),
    command("Completion", "npm run qa:part1:completion-path", ["950-20", "goal audit"]),
  ],
  status_inputs: {
    kickoff_status: statusOf(kickoff),
    bgm_status: statusOf(bgm),
    tts_status: statusOf(tts),
    mobile_status: statusOf(mobile),
    mobile_apply_status: statusOf(mobileApply),
    manual_import_public_test_ready: bool(importAudit?.public_test_ready),
    post_manual_status: statusOf(postManual),
    final_closure_pass: bool(finalClosure?.pass),
    completion_path_status: statusOf(completion),
    release_candidate_fresh: bool(releaseFreshness?.candidate_fresh),
  },
  no_fabrication_policy: [
    "This doctor only diagnoses current evidence state.",
    "It must not create or alter BGM/TTS/Mobile operator exports.",
    "It must not lift scores, fill manual evidence, or mark Public GO/app GO/release GO.",
    "It must keep completion false until scorecard, final closure, release freshness, and completion path prove the goal.",
  ],
  artifacts: {
    json: "docs/ops/PART1_970_REAL_EVIDENCE_DOCTOR.json",
    markdown: "docs/ops/PART1_970_REAL_EVIDENCE_DOCTOR.md",
  },
};

await fs.writeFile(jsonOut, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await fs.writeFile(mdOut, renderMarkdown(report), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      status: report.status,
      current_total: report.score_math.current_total,
      items_floor_proven: report.score_math.items_floor_proven,
      next_action: report.next_unblocked_action.id,
      public_go_allowed: report.public_go_allowed,
      real_goal_achieved: report.real_goal_achieved,
      json: report.artifacts.json,
      markdown: report.artifacts.markdown,
    },
    null,
    2,
  ),
);
