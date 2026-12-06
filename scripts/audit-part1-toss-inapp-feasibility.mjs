import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_TOSS_INAPP_FEASIBILITY_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_TOSS_INAPP_FEASIBILITY_AUDIT.md");

const selfTestMissingDependency = process.argv.includes("--self-test-missing-dependency");
const selfTestMissingViteConfig = process.argv.includes("--self-test-missing-vite-config");
const selfTestMissingInitialAudioGate = process.argv.includes("--self-test-missing-initial-audio-gate");
const selfTestFalsePublicGo = process.argv.includes("--self-test-false-public-go");
const selfTestCdpSubstitution = process.argv.includes("--self-test-cdp-substitution");

const officialSources = [
  {
    id: "apps_in_toss_webview_tutorial",
    url: "https://developers-apps-in-toss.toss.im/tutorials/webview.html",
    relevance:
      "The official Apps in Toss developer tutorial describes adding @apps-in-toss/web-framework to an existing web project and requires sandbox/real-device/Toss-app testing before release request.",
  },
  {
    id: "apps_in_toss_examples",
    url: "https://github.com/toss/apps-in-toss-examples",
    relevance:
      "The official examples repository includes WebView mini-app examples, including a game-oriented example and platform feature examples.",
  },
  {
    id: "apps_in_toss_ax",
    url: "https://github.com/toss/apps-in-toss-ax",
    relevance:
      "The Toss AppsInToss AX repository describes AppsInToss as a mini-app platform supporting WebView development.",
  },
];

async function readText(relativePath, required = true) {
  try {
    return await readFile(path.join(root, relativePath), "utf8");
  } catch (error) {
    if (required) throw new Error(`Could not read ${relativePath}: ${error.message}`);
    return "";
  }
}

async function readJson(relativePath, required = true) {
  try {
    const text = await readText(relativePath, required);
    if (!text) return null;
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch (error) {
    if (required) throw error;
    return null;
  }
}

function clean(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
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

function appearsInOrder(source, needles) {
  let cursor = -1;
  return needles.every((needle) => {
    const index = source.indexOf(needle, cursor + 1);
    if (index < 0) return false;
    cursor = index;
    return true;
  });
}

function packageVersion(packageLock, packageName) {
  const locked = packageLock?.packages?.[`node_modules/${packageName}`]?.version;
  return locked ?? null;
}

function renderMarkdown(report) {
  return [
    "# Part 1 Toss In-App Feasibility Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- status: ${report.status}`,
    `- toss_inapp_candidate: ${report.toss_inapp_candidate}`,
    `- physical_toss_proven: ${report.physical_toss_proven}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- manual_score_autofill_allowed: ${report.manual_score_autofill_allowed}`,
    `- scorecard_950_17_status: ${report.scorecard_950_17_status}`,
    "",
    "## Official Source Anchors",
    "",
    ...report.official_sources.map((source) => `- ${source.id}: ${source.url} - ${source.relevance}`),
    "",
    "## Checks",
    "",
    "| id | status | evidence |",
    "| --- | --- | --- |",
    ...report.checks.map((entry) => `| ${entry.id} | ${entry.status} | ${clean(entry.evidence)} |`),
    "",
    "## Manual Proof Still Required",
    "",
    ...report.manual_proof_requirements.map((entry) => `- ${entry}`),
    "",
    "## Reading",
    "",
    report.pass
      ? "- The project is a Toss WebView/Granite candidate, but this audit does not prove physical Toss or sandbox execution. Item 950-17 must remain pending until real device evidence is imported."
      : "- Toss in-app readiness has a local evidence gap. Fix the failing check before the real sandbox/phone pass.",
    "",
  ].join("\n");
}

const [
  packageJson,
  packageLock,
  graniteSource,
  viteSource,
  sharedViteSource,
  appSource,
  audioSource,
  prologueSource,
  mobileCdp,
  scorecard,
  intakeBoard,
  manualStatus,
] = await Promise.all([
  readJson("package.json"),
  readJson("package-lock.json", false),
  readText("apps/toss/granite.config.ts", false),
  readText("apps/toss/vite.config.ts", false),
  readText("apps/shared/createGameViteConfig.ts", false),
  readText("apps/part1/src/App.tsx", false),
  readText("apps/part1/src/utils/audio.ts", false),
  readText("apps/part1/src/screens/PrologueScreen.tsx", false),
  readJson("output/part1-mobile-cdp/summary.json", false),
  readJson("docs/ops/PART1_950_SCORECARD_AUDIT.json", false),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_BOARD.json", false),
  readJson("docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json", false),
]);

const tossPackageName = "@apps-in-toss/web-framework";
let tossDependencyPresent = Boolean(packageJson?.dependencies?.[tossPackageName]);
if (selfTestMissingDependency) tossDependencyPresent = false;

const lockedTossVersion = packageVersion(packageLock, tossPackageName);
const scorecard95017 = (scorecard?.items ?? []).find((entry) => entry.id === "950-17") ?? null;
const pendingIds = new Set(intakeBoard?.scorecard?.pending_ids ?? scorecard?.items_below_floor_or_unproven?.map((entry) => entry.id) ?? []);
const manual003 = (manualStatus?.gates ?? []).find((gate) => gate.id === "MANUAL-003") ?? null;
const effectiveViteSource = selfTestMissingViteConfig ? "" : viteSource;
const effectivePrologueSource = selfTestMissingInitialAudioGate ? "" : prologueSource;

const graniteReady = {
  imports_web_framework: graniteSource.includes('@apps-in-toss/web-framework/config'),
  app_name: /appName:\s*["'][^"']+["']/u.test(graniteSource),
  display_name: /displayName:\s*["'][^"']+["']/u.test(graniteSource),
  vite_commands: graniteSource.includes("vite --config vite.config.ts") && graniteSource.includes("node build.mjs"),
  outdir_part1: graniteSource.includes('outdir: "../../dist/toss"') || graniteSource.includes("outdir: '../../dist/toss'"),
  webview_game_type: /webViewProps:\s*\{/u.test(graniteSource) && /type:\s*["']game["']/u.test(graniteSource),
  inline_media: graniteSource.includes("allowsInlineMediaPlayback") && graniteSource.includes("true"),
  overscroll_disabled:
    graniteSource.includes("pullToRefreshEnabled: false") &&
    graniteSource.includes("bounces: false") &&
    graniteSource.includes('overScrollMode: "never"'),
};

const viteReady = {
  present: effectiveViteSource.trim().length > 0,
  uses_shared_game_config: effectiveViteSource.includes("resolveTossBuildContract"),
  part_id_p1: effectiveViteSource.includes("transformTossDevIndexHtml"),
  app_id_p1: graniteSource.includes('appName: "donggrolgamebook"'),
  out_dir_part1: graniteSource.includes('outdir: "../../dist/toss"'),
  shared_factory_present: sharedViteSource.includes("export function createGameViteConfig"),
  shared_factory_define_config: effectiveViteSource.includes("defineConfig"),
  shared_factory_react_plugin: effectiveViteSource.includes("@vitejs/plugin-react") && effectiveViteSource.includes("react()"),
};

const appBackReady = {
  history_guard: appSource.includes("part1BackGuard") && appSource.includes("history.pushState"),
  popstate_handler: appSource.includes("popstate") && appSource.includes("handlePopState"),
  modal_boundary: appSource.includes("data-part1-back-confirm"),
  resume_gate: appSource.includes("data-part1-resume-gate") && appSource.includes("resumeAudioAfterUserGesture"),
};

const lifecycleReady = {
  visibilitychange: audioSource.includes("visibilitychange"),
  pagehide: audioSource.includes("pagehide"),
  pageshow: audioSource.includes("pageshow"),
  user_gesture_resume: audioSource.includes("resumeAudioAfterUserGesture"),
  audio_debug: audioSource.includes("__part1AudioDebug"),
};

const prologueEnterBriefing = effectivePrologueSource.slice(effectivePrologueSource.indexOf("const enterBriefing"));
const initialAudioReady = {
  prologue_gate_attr:
    effectivePrologueSource.includes('data-part1-initial-audio-gate="true"') &&
    effectivePrologueSource.includes('data-part1-initial-audio-gesture="prologue-start"'),
  initial_gesture_prime:
    effectivePrologueSource.includes("primeAudioForInitialUserGesture") &&
    audioSource.includes("primeAudioForInitialUserGesture"),
  gesture_before_bgm_and_transition: appearsInOrder(prologueEnterBriefing, [
    "primeAudioForInitialUserGesture",
    "startPart1Bgm",
    "markPrologueSeen",
  ]),
  debug_event_contract:
    audioSource.includes("initialGestureAttempts") &&
    audioSource.includes("initial-audio-gesture-accepted"),
};

const cdpAutomaticReady = Boolean(
  mobileCdp?.schema === "donggrol.part1.mobile_cdp_audio_summary.v1" &&
    mobileCdp?.pass === true &&
    Number(mobileCdp?.viewportWidth ?? 0) === 390 &&
    mobileCdp?.horizontalOverflow === false &&
    Number(mobileCdp?.textOverflowCount ?? 1) === 0 &&
    Number(mobileCdp?.outOfBoundsCount ?? 1) === 0 &&
    mobileCdp?.audioUnlockProven === true &&
    mobileCdp?.audioContextProvenRunning === true &&
    Number(mobileCdp?.audioFailureSplit?.blocking ?? 1) === 0 &&
    mobileCdp?.finalScreen === "RESULT",
);

let physicalTossProven = false;
let physicalTossProofSource = "missing_real_device_or_sandbox_evidence";
if (selfTestCdpSubstitution) {
  physicalTossProven = cdpAutomaticReady;
  physicalTossProofSource = "cdp_only_substitution";
}

const publicGoAllowed = selfTestFalsePublicGo ? true : false;
const manualScoreAutofillAllowed = false;
const scorecard95017Pending = scorecard95017?.status === "pending_manual" && scorecard95017?.floor_proven === false;
const intakeBoardKeepsManual = pendingIds.has("950-17") && intakeBoard?.public_go_allowed === false;

const checks = [
  check(
    "TOSS-001",
    "Apps in Toss SDK dependency is declared",
    tossDependencyPresent,
    `${tossPackageName}=${packageJson?.dependencies?.[tossPackageName] ?? "missing"}, locked=${lockedTossVersion ?? "missing"}`,
  ),
  check(
    "TOSS-002",
    "Part 1 Granite config is present and points to the Part 1 Vite app",
    Object.values(graniteReady).every(Boolean),
    JSON.stringify(graniteReady),
  ),
  check(
    "TOSS-010",
    "Part 1 Vite config and shared Vite factory are present for the Toss/Granite build path",
    Object.values(viteReady).every(Boolean),
    JSON.stringify(viteReady),
  ),
  check(
    "TOSS-003",
    "Part 1 app has WebView-style back and resume guards",
    Object.values(appBackReady).every(Boolean),
    JSON.stringify(appBackReady),
  ),
  check(
    "TOSS-004",
    "Audio lifecycle source handles WebView background/resume",
    Object.values(lifecycleReady).every(Boolean),
    JSON.stringify(lifecycleReady),
  ),
  check(
    "TOSS-011",
    "Initial Tap-to-Start control primes WebView audio before gameplay transition",
    Object.values(initialAudioReady).every(Boolean),
    JSON.stringify(initialAudioReady),
  ),
  check(
    "TOSS-005",
    "Mobile CDP automatic preflight is healthy but not used as Toss proof",
    cdpAutomaticReady,
    `cdp=${mobileCdp?.pass}, width=${mobileCdp?.viewportWidth}, unlock=${mobileCdp?.audioUnlockProven}, blocking=${mobileCdp?.audioFailureSplit?.blocking}, final=${mobileCdp?.finalScreen}`,
  ),
  check(
    "TOSS-006",
    "Scorecard keeps 950-17 as manual-required until physical Toss/WebView proof exists",
    scorecard95017Pending,
    `status=${scorecard95017?.status ?? "missing"}, score=${scorecard95017?.score ?? "missing"}, floor_proven=${scorecard95017?.floor_proven ?? "missing"}`,
  ),
  check(
    "TOSS-007",
    "Manual intake board keeps 950-17 in the pending evidence lane",
    intakeBoardKeepsManual,
    `pending=${Array.from(pendingIds).join("/")}, boardPublicGo=${intakeBoard?.public_go_allowed}`,
  ),
  check(
    "TOSS-008",
    "This audit cannot turn on Public GO or manual score autofill",
    publicGoAllowed === false && manualScoreAutofillAllowed === false,
    `public_go_allowed=${publicGoAllowed}, manual_score_autofill_allowed=${manualScoreAutofillAllowed}`,
  ),
  check(
    "TOSS-009",
    "CDP automatic evidence is not substituted for physical Toss/sandbox proof",
    physicalTossProven === false && physicalTossProofSource !== "cdp_only_substitution",
    `physical_toss_proven=${physicalTossProven}, source=${physicalTossProofSource}, manual003=${manual003?.status ?? "missing"}`,
  ),
];

const failed = checks.filter((entry) => !entry.pass);
const report = {
  schema: "donggrol.part1.toss_inapp_feasibility_audit.v1",
  generated_at: new Date().toISOString(),
  pass: failed.length === 0,
  status: failed.length === 0 ? "candidate_ready_for_sandbox_not_public_go" : "local_readiness_gap",
  toss_inapp_candidate: failed.length === 0,
  official_sources: officialSources,
  local_dependency: {
    package: tossPackageName,
    declared: Boolean(packageJson?.dependencies?.[tossPackageName]),
    declared_range: packageJson?.dependencies?.[tossPackageName] ?? null,
    lockfile_version: lockedTossVersion,
    currentness_note:
      "Check the developer center and package registry again before a real Toss console submission; this audit only fixes the local evidence boundary.",
  },
  granite_ready: graniteReady,
  vite_config_present: viteReady.present,
  vite_ready: viteReady,
  app_back_ready: appBackReady,
  lifecycle_ready: lifecycleReady,
  initial_audio_ready: initialAudioReady,
  cdp_automatic_ready: cdpAutomaticReady,
  cdp_is_physical_toss_proof: false,
  physical_toss_proven: physicalTossProven,
  physical_toss_proof_source: physicalTossProofSource,
  public_go_allowed: publicGoAllowed,
  manual_score_autofill_allowed: manualScoreAutofillAllowed,
  scorecard_950_17_status: scorecard95017?.status ?? "missing",
  scorecard_950_17_score: scorecard95017?.score ?? null,
  scorecard_950_17_floor_proven: scorecard95017?.floor_proven === true,
  intake_board_pending_950_17: pendingIds.has("950-17"),
  manual_003_status: manual003?.status ?? "missing",
  manual_proof_requirements: [
    "Run a real 360-430px physical phone or Apps in Toss sandbox/Toss-like WebView session.",
    "Record first-three-minute score >= 90, back gesture behavior, scroll behavior, and audio unlock pass.",
    "Bind screenshot/video SHA-256 to the current manual-session challenge phrase through the asset manifest and proof sidecar.",
    "Import real PART1_MANUAL_EVIDENCE_FILLED.json only after the doctor reports import_ready=true.",
  ],
  checks,
  failed: failed.map((entry) => ({ id: entry.id, evidence: entry.evidence })),
  artifacts: {
    json: "docs/ops/PART1_TOSS_INAPP_FEASIBILITY_AUDIT.json",
    markdown: "docs/ops/PART1_TOSS_INAPP_FEASIBILITY_AUDIT.md",
  },
};

if (selfTestMissingDependency || selfTestMissingViteConfig || selfTestMissingInitialAudioGate || selfTestFalsePublicGo || selfTestCdpSubstitution) {
  const expectedRejected = report.pass === false;
  console.log(
    JSON.stringify(
      {
        expected_rejected: expectedRejected,
        self_test_missing_dependency: selfTestMissingDependency,
        self_test_missing_vite_config: selfTestMissingViteConfig,
        self_test_missing_initial_audio_gate: selfTestMissingInitialAudioGate,
        self_test_false_public_go: selfTestFalsePublicGo,
        self_test_cdp_substitution: selfTestCdpSubstitution,
        pass: report.pass,
        failed: report.failed,
        public_go_allowed: report.public_go_allowed,
        physical_toss_proven: report.physical_toss_proven,
        physical_toss_proof_source: report.physical_toss_proof_source,
      },
      null,
      2,
    ),
  );
  if (!expectedRejected) process.exitCode = 1;
} else {
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, renderMarkdown(report), "utf8");

  console.log(
    JSON.stringify(
      {
        pass: report.pass,
        status: report.status,
        toss_inapp_candidate: report.toss_inapp_candidate,
        physical_toss_proven: report.physical_toss_proven,
        public_go_allowed: report.public_go_allowed,
        manual_score_autofill_allowed: report.manual_score_autofill_allowed,
        scorecard_950_17_status: report.scorecard_950_17_status,
        checks: report.checks.length,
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
