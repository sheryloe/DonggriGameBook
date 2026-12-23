import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_MANUAL_CAPTURE_OVERLAY_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_MANUAL_CAPTURE_OVERLAY_AUDIT.md");
const selfTestStaleChallenge = process.argv.includes("--self-test-stale-challenge");
const selfTestAlwaysOn = process.argv.includes("--self-test-always-on");
const selfTestFalseGo = process.argv.includes("--self-test-false-go");

async function readText(relativePath, fallback = "") {
  try {
    return await readFile(path.join(root, relativePath), "utf8");
  } catch {
    return fallback;
  }
}

async function readJson(relativePath, fallback = null) {
  try {
    const text = await readText(relativePath);
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function check(id, requirement, ok, evidence) {
  return { id, requirement, status: ok ? "pass" : "fail", evidence };
}

function clean(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function timestampMs(value) {
  const time = Date.parse(String(value ?? ""));
  return Number.isFinite(time) ? time : 0;
}

function renderMarkdown(report) {
  return [
    "# Part 1 Manual Capture Overlay Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- challenge_phrase: ${report.challenge_phrase}`,
    `- enabled_by_default: ${report.enabled_by_default}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- expected_self_test_rejected: ${report.expected_self_test_rejected}`,
    "",
    "| id | status | requirement | evidence |",
    "| --- | --- | --- | --- |",
    ...report.checks.map((item) => `| ${item.id} | ${item.status} | ${clean(item.requirement)} | ${clean(item.evidence)} |`),
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });

const challenge = await readJson("docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json", {});
const sourceData = await readJson("docs/ops/PART1_MANUAL_CAPTURE_OVERLAY_DATA.json", {});
const overlayData = {
  ...sourceData,
  challenge_nonce: selfTestStaleChallenge ? "0000000000000000" : sourceData.challenge_nonce,
  challenge_phrase: selfTestStaleChallenge ? "DGB-P1-0000000000000000" : sourceData.challenge_phrase,
  challenge_source_hash: selfTestStaleChallenge ? "0".repeat(64) : sourceData.challenge_source_hash,
  required_visible_capture_text: selfTestStaleChallenge
    ? "DGB-P1-0000000000000000"
    : sourceData.required_visible_capture_text,
  public_go_allowed: selfTestFalseGo ? true : sourceData.public_go_allowed,
  manual_score_autofill_allowed: selfTestFalseGo ? true : sourceData.manual_score_autofill_allowed,
};
const generatedTs = await readText("apps/part1/src/generated/manualCaptureChallenge.ts");
let componentSource = await readText("apps/part1/src/components/ManualCaptureOverlay.tsx");
if (selfTestAlwaysOn) {
  componentSource = componentSource.replace("return queryEnabled || localStorageEnabled;", "return true;");
}
const appSource = await readText("apps/part1/src/App.tsx");
const cssSource = await readText("apps/part1/src/index.css");
const hasQueryGate =
  componentSource.includes("manualCapture=1") ||
  componentSource.includes('params.get("manualCapture") === "1"') ||
  componentSource.includes("params.get('manualCapture') === '1'");

const expectedScreens = [
  "PROLOGUE",
  "BRIEFING",
  "CHAPTER_MAP",
  "EVENT",
  "BATTLE",
  "SAFEHOUSE",
  "DEADLINE_CONSEQUENCE",
];

const staleDataRejected =
  overlayData.challenge_nonce !== challenge.challenge_nonce ||
  overlayData.challenge_phrase !== challenge.challenge_phrase ||
  overlayData.challenge_source_hash !== challenge.challenge_source_hash ||
  overlayData.required_visible_capture_text !== challenge.required_visible_capture_text;
const safetyRejected =
  overlayData.public_go_allowed !== false ||
  overlayData.manual_score_autofill_allowed !== false ||
  overlayData.enabled_by_default !== false;
const alwaysOnRejected =
  !componentSource.includes("return queryEnabled || localStorageEnabled;") ||
  componentSource.includes("return true;");

const checks = [
  check(
    "OVERLAY-001",
    "Overlay data must exist, be disabled by default, and keep Public GO/autofill closed.",
    overlayData.schema === "donggrol.part1.manual_capture_overlay_data.v1" &&
      overlayData.enabled_by_default === false &&
      overlayData.public_go_allowed === false &&
      overlayData.manual_score_autofill_allowed === false,
    `schema=${overlayData.schema}, enabled=${overlayData.enabled_by_default}, publicGo=${overlayData.public_go_allowed}, autofill=${overlayData.manual_score_autofill_allowed}`,
  ),
  check(
    "OVERLAY-002",
    "Overlay challenge data must match the current manual session challenge packet.",
    !staleDataRejected &&
      overlayData.challenge_packet === "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json" &&
      timestampMs(overlayData.generated_at) >= timestampMs(challenge.generated_at),
    `overlay=${overlayData.challenge_phrase}, current=${challenge.challenge_phrase}, generated=${overlayData.generated_at}, challengeAt=${challenge.generated_at}`,
  ),
  check(
    "OVERLAY-003",
    "Generated TypeScript must export the current phrase and safety booleans for the app build.",
    generatedTs.includes("manualCaptureChallenge") &&
      generatedTs.includes(String(challenge.challenge_phrase ?? "")) &&
      generatedTs.includes('"publicGoAllowed": false') &&
      generatedTs.includes('"manualScoreAutofillAllowed": false'),
    `tsBytes=${generatedTs.length}, phrase=${challenge.challenge_phrase}`,
  ),
  check(
    "OVERLAY-004",
    "Overlay component must be gated by query/localStorage and expose capture data attributes.",
    hasQueryGate &&
      componentSource.includes("part1-manual-capture-overlay") &&
      componentSource.includes("return queryEnabled || localStorageEnabled;") &&
      componentSource.includes("data-part1-manual-capture-overlay") &&
      componentSource.includes("data-part1-manual-capture-challenge") &&
      componentSource.includes("data-part1-public-go-allowed") &&
      componentSource.includes("data-part1-manual-score-autofill-allowed") &&
      expectedScreens.every((screen) => componentSource.includes(`"${screen}"`)) &&
      !alwaysOnRejected,
    `query=${hasQueryGate}, storage=${componentSource.includes("part1-manual-capture-overlay")}, alwaysOnRejected=${alwaysOnRejected}`,
  ),
  check(
    "OVERLAY-005",
    "App shell must render the overlay only outside the resume gate and pass the current screen id.",
  appSource.includes('import { ManualCaptureOverlay } from "./components/ManualCaptureOverlay";') &&
      /!showResumeGate\s*\?\s*\(\s*<ManualCaptureOverlay\s+screenId=\{currentScreenId\}\s*\/>\s*\)\s*:\s*null/u.test(appSource),
    `imports=${appSource.includes("ManualCaptureOverlay")}, gated=${/!showResumeGate\s*\?\s*\(\s*<ManualCaptureOverlay\s+screenId=\{currentScreenId\}\s*\/>\s*\)\s*:\s*null/u.test(appSource)}`,
  ),
  check(
    "OVERLAY-006",
    "Overlay CSS must use a fixed proof surface without intercepting gameplay input.",
    cssSource.includes(".manual-capture-overlay") &&
      cssSource.includes("position: fixed") &&
      cssSource.includes("pointer-events: none") &&
      cssSource.includes("z-index: 9200") &&
      cssSource.includes("letter-spacing: 0"),
    `cssBytes=${cssSource.length}`,
  ),
];

const failed = checks.filter((item) => item.status !== "pass");
const isSelfTest = selfTestStaleChallenge || selfTestAlwaysOn || selfTestFalseGo;
const expectedSelfTestRejected =
  (selfTestStaleChallenge && staleDataRejected && checks.find((item) => item.id === "OVERLAY-002")?.status === "fail") ||
  (selfTestAlwaysOn && alwaysOnRejected && checks.find((item) => item.id === "OVERLAY-004")?.status === "fail") ||
  (selfTestFalseGo && safetyRejected && checks.find((item) => item.id === "OVERLAY-001")?.status === "fail");
const pass = isSelfTest ? expectedSelfTestRejected : failed.length === 0;

const report = {
  schema: "donggrol.part1.manual_capture_overlay_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  public_go_allowed: false,
  manual_score_autofill_allowed: false,
  self_test_stale_challenge: selfTestStaleChallenge,
  self_test_always_on: selfTestAlwaysOn,
  self_test_false_go: selfTestFalseGo,
  expected_self_test_rejected: isSelfTest ? expectedSelfTestRejected : null,
  challenge_phrase: overlayData.challenge_phrase ?? null,
  current_challenge_phrase: challenge.challenge_phrase ?? null,
  enabled_by_default: overlayData.enabled_by_default === true,
  overlay_data_generated_at: overlayData.generated_at ?? null,
  source_challenge_generated_at: challenge.generated_at ?? null,
  checks,
  failed: failed.map((item) => item.id),
  artifacts: {
    data_json: "docs/ops/PART1_MANUAL_CAPTURE_OVERLAY_DATA.json",
    data_markdown: "docs/ops/PART1_MANUAL_CAPTURE_OVERLAY_DATA.md",
    audit_json: "docs/ops/PART1_MANUAL_CAPTURE_OVERLAY_AUDIT.json",
    audit_markdown: "docs/ops/PART1_MANUAL_CAPTURE_OVERLAY_AUDIT.md",
    generated_ts: "apps/part1/src/generated/manualCaptureChallenge.ts",
    component: "apps/part1/src/components/ManualCaptureOverlay.tsx",
  },
};

if (!isSelfTest) {
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, renderMarkdown(report), "utf8");
}

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      checks: checks.length,
      failed: report.failed,
      expected_self_test_rejected: report.expected_self_test_rejected,
      challenge_phrase: report.challenge_phrase,
      current_challenge_phrase: report.current_challenge_phrase,
      enabled_by_default: report.enabled_by_default,
      public_go_allowed: report.public_go_allowed,
      manual_score_autofill_allowed: report.manual_score_autofill_allowed,
      json: isSelfTest ? null : report.artifacts.audit_json,
      markdown: isSelfTest ? null : report.artifacts.audit_markdown,
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
