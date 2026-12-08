import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const docPath = "docs/ops/PART1_POST_MANUAL_CLOSEOUT_RUNBOOK.md";
const auditJsonOut = path.join(root, "docs", "ops", "PART1_POST_MANUAL_CLOSEOUT_RUNBOOK_AUDIT.json");
const auditMdOut = path.join(root, "docs", "ops", "PART1_POST_MANUAL_CLOSEOUT_RUNBOOK_AUDIT.md");
const selfTestMissingHumanScoreGuard = process.argv.includes("--self-test-missing-human-score-guard");

const requiredSnippets = [
  "docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html",
  "runtime 음성과 Chatterbox 후보를 모두 듣는다",
  "증거 파일 선택으로 SHA-256을 자동 계산한다",
  "docs/ops/manual-evidence-assets/",
  "npm run ops:part1:manual-workbench",
  "npm run qa:part1:manual-workbench",
  "npm run ops:part1:manual-session",
  "npm run qa:part1:manual-session",
  "docs/ops/PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK.md",
  "npm run ops:part1:manual-go-kit",
  "npm run qa:part1:manual-go-kit",
  "docs/ops/PART1_MANUAL_GO_KIT.html",
  "manual_score_autofill_allowed=false",
  "npm run dev:part1 -- --host 0.0.0.0",
  "npm run ops:part1:evidence-assets",
  "npm run qa:part1:evidence-assets",
  "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
  "mobile.evidence_asset_file",
  "mobile.screenshot_sha256",
  "mobile.video_sha256",
  "firstThreeScore",
  "first_three_minute_score",
  "WORKBENCH-023",
  'document.getElementById("firstThreeScore").value',
  "asset manifest의 실제 파일 해시와 일치",
  "npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
  "decision=go",
  "public_test_ready=true",
  "npm run qa:part1:gates",
  "npm run qa:part1:manual-proof",
  "npm run qa:part1:goal-blockers",
  "Public GO를 선언하지 않는다",
  "npm run ops:part1:post-manual-review-packet",
  "npm run ops:part1:post-manual-gemini-prompt",
  "npm run qa:part1:post-manual-gemini-prompt",
  "npm run qa:part1:post-manual-gemini-review-runner",
  "docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.md",
  "usage_unavailable",
  "docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json",
  "review_source_fingerprint",
  "PART1_MANUAL_PUBLIC_TEST_STATUS.json",
  "PART1_PUBLIC_TEST_GATE_AUDIT.json",
  "PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
  "PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json",
  "npm run qa:part1:post-manual-template",
  "node scripts/verify-part1-post-manual-98-status.mjs --self-test-stale-review-fingerprint",
  "npm run qa:part1:post-manual-98",
  "npm run qa:part1:post-manual-closeout-chain",
  "npm run ops:part1:post-manual-closeout-chain -- --execute --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
  "npm run qa:part1:98-chain",
  "npm run qa:part1:completion-path",
  "completion_proven=true",
  "goal_achieved=true",
  "real_goal_achieved=true",
  "Git commit, push, reset, stash, clean, delete, deploy",
];

const forbiddenSnippets = [
  "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html",
  "PART1_MANUAL_EVIDENCE_FILLED.template.json",
  "Mojibake sample marker",
  "Public GO??",
  "Broken Korean sample marker",
];

function hasNoMojibake(text) {
  return !/[\uFFFD\u4E00-\u9FFF\uF900-\uFAFF\u00C2\u00C3\u00EA\u00EB\u00EC\u00ED\u00F0]/u.test(text);
}

function boolKo(value) {
  return value ? "통과" : "실패";
}

function markdown(report) {
  return [
    "# Part 1 Post-Manual Closeout Runbook Audit",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 결과: ${boolKo(report.pass)}`,
    `- 필수 문구: ${report.required_pass}/${report.required_total}`,
    `- 금지 문구 발견: ${report.forbidden_hits.length}`,
    `- 깨진 표면 문구: ${report.mojibake_free ? "없음" : "있음"}`,
    `- Public GO 허용: ${report.public_go_allowed}`,
    "",
    "## 필수 문구",
    "",
    "| snippet | pass |",
    "| --- | --- |",
    ...report.required_snippets.map((item) => `| ${item.snippet.replaceAll("|", "/")} | ${item.pass} |`),
    "",
    "## 금지 문구",
    "",
    "| snippet | hit |",
    "| --- | --- |",
    ...(report.forbidden_checks.length > 0
      ? report.forbidden_checks.map((item) => `| ${item.snippet.replaceAll("|", "/")} | ${item.hit} |`)
      : ["| none | false |"]),
    "",
    "## 판정",
    "",
    report.pass
      ? "- closeout runbook은 workbench-first 수동 증거 입력, asset hash handoff, post-manual 98+ 재판정, 최종 QA 체인, Public GO 금지선을 정상 한국어로 설명한다."
      : "- closeout runbook에 누락 또는 금지 문구가 있다.",
    "",
  ].join("\n");
}

const text = await readFile(path.join(root, docPath), "utf8");
const auditedText = selfTestMissingHumanScoreGuard
  ? text
      .replaceAll("firstThreeScore", "firstThreeScore_REMOVED_BY_SELF_TEST")
      .replaceAll("first_three_minute_score", "first_three_minute_score_REMOVED_BY_SELF_TEST")
      .replaceAll("WORKBENCH-023", "WORKBENCH-023_REMOVED_BY_SELF_TEST")
  : text;
const requiredChecks = requiredSnippets.map((snippet) => ({ snippet, pass: auditedText.includes(snippet) }));
const forbiddenChecks = forbiddenSnippets.map((snippet) => ({ snippet, hit: text.includes(snippet) })).filter((item) => item.hit);
const mojibakeFree = hasNoMojibake(auditedText);

const report = {
  schema: "donggrol.part1.post_manual_closeout_runbook_audit.v5",
  generated_at: new Date().toISOString(),
  pass: requiredChecks.every((item) => item.pass) && forbiddenChecks.length === 0 && mojibakeFree,
  self_test_missing_human_score_guard: selfTestMissingHumanScoreGuard,
  expected_rejected: selfTestMissingHumanScoreGuard
    ? requiredChecks.some((item) => !item.pass && /firstThreeScore|first_three_minute_score|WORKBENCH-023/u.test(item.snippet))
    : null,
  doc: docPath,
  checks: requiredChecks.length + forbiddenSnippets.length + 1,
  failed: requiredChecks.filter((item) => !item.pass).length + forbiddenChecks.length + (mojibakeFree ? 0 : 1),
  required_total: requiredChecks.length,
  required_pass: requiredChecks.filter((item) => item.pass).length,
  failed_required_snippets: requiredChecks.filter((item) => !item.pass).map((item) => item.snippet),
  required_snippets: requiredChecks,
  forbidden_checks: forbiddenChecks,
  forbidden_hits: forbiddenChecks.map((item) => item.snippet),
  mojibake_free: mojibakeFree,
  public_go_allowed: false,
  note: "이 감사는 post-manual closeout runbook이 workbench-first 실제 수동 증거, asset hash handoff, post-manual 98+ 재판정, 최종 QA 체인, Public GO 금지선을 정상 한국어로 설명하는지 확인한다. Public GO 자체를 증명하지는 않는다.",
};

if (!selfTestMissingHumanScoreGuard) {
  await mkdir(path.dirname(auditJsonOut), { recursive: true });
  await writeFile(auditJsonOut, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(auditMdOut, markdown(report), "utf8");
}

console.log(JSON.stringify({
  pass: report.pass,
  self_test_missing_human_score_guard: report.self_test_missing_human_score_guard,
  expected_rejected: report.expected_rejected,
  required: `${report.required_pass}/${report.required_total}`,
  failed_required_snippets: report.failed_required_snippets,
  forbidden_hits: report.forbidden_hits.length,
  mojibake_free: report.mojibake_free,
  public_go_allowed: report.public_go_allowed,
  json: selfTestMissingHumanScoreGuard ? null : path.relative(root, auditJsonOut),
  markdown: selfTestMissingHumanScoreGuard ? null : path.relative(root, auditMdOut),
}, null, 2));

if (selfTestMissingHumanScoreGuard) {
  if (!report.expected_rejected) process.exitCode = 1;
} else if (!report.pass) {
  process.exitCode = 1;
}
