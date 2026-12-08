import { mkdir, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_IMPORTER_CONTRACT_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_IMPORTER_CONTRACT_AUDIT.md");

function runNode(args) {
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    encoding: "utf8",
    shell: false,
  });
  const stdout = result.stdout ?? "";
  return {
    command: `${process.execPath} ${args.join(" ")}`,
    exit_code: typeof result.status === "number" ? result.status : 1,
    parsed: parseLastJson(stdout),
    stdout_tail: tail(stdout),
    stderr_tail: tail(result.stderr ?? ""),
  };
}

function parseLastJson(text) {
  const trimmed = String(text ?? "").trim();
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

function check(id, requirement, passed, evidence, artifact, errors = []) {
  return {
    id,
    status: passed ? "pass" : "fail",
    requirement,
    evidence,
    artifact,
    errors,
  };
}

const runs = {
  contract: runNode(["scripts/import-part1-manual-evidence.mjs", "--contract"]),
  valid: runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test"]),
  linkedAsset: runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-linked-asset"]),
  invalid: runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-invalid"]),
  templateOnly: runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-template-only"]),
  unlinkedAsset: runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-unlinked-asset"]),
  ttsComparisonMissing: runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-tts-comparison-missing"]),
  ttsFingerprintMismatch: runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-tts-fingerprint-mismatch"]),
  rubberStampedTts: runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-rubber-stamped-tts"]),
  rubberStampedMobile: runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-rubber-stamped-mobile"]),
  shortMobileSession: runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-short-mobile-session"]),
  missingChallenge: runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-missing-challenge"]),
  staleChallenge: runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-stale-challenge"]),
  staleChallengePacket: runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-stale-challenge-packet"]),
  challengeNotVisible: runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-challenge-not-visible"]),
  challengeAssetMissing: runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-challenge-asset-missing"]),
  stalePacket: runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-stale-packet"]),
  futureTimestamp: runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-future-timestamp"]),
  reverseTimestamp: runNode(["scripts/import-part1-manual-evidence.mjs", "--self-test-reverse-timestamp"]),
};

const rejectRuns = [
  ["invalid", runs.invalid],
  ["templateOnly", runs.templateOnly],
  ["unlinkedAsset", runs.unlinkedAsset],
  ["ttsComparisonMissing", runs.ttsComparisonMissing],
  ["ttsFingerprintMismatch", runs.ttsFingerprintMismatch],
  ["rubberStampedTts", runs.rubberStampedTts],
  ["rubberStampedMobile", runs.rubberStampedMobile],
  ["shortMobileSession", runs.shortMobileSession],
  ["missingChallenge", runs.missingChallenge],
  ["staleChallenge", runs.staleChallenge],
  ["staleChallengePacket", runs.staleChallengePacket],
  ["challengeNotVisible", runs.challengeNotVisible],
  ["challengeAssetMissing", runs.challengeAssetMissing],
  ["stalePacket", runs.stalePacket],
  ["futureTimestamp", runs.futureTimestamp],
  ["reverseTimestamp", runs.reverseTimestamp],
];

const checks = [
  check(
    "IMPORTER-001",
    "수동 증거 importer 계약은 TTS, runtime-vs-Chatterbox 비교 결정, regeneration, 실제 모바일/audio, asset manifest 조건을 명시한다.",
    runs.contract.exit_code === 0 &&
      runs.contract.parsed?.input_schema === "donggrol.part1.manual_evidence_export.v1" &&
      String(runs.contract.parsed?.pass_criteria?.tts_comparison ?? "").includes("PART1_TTS_20LINE_COMPARISON_PACKET.html") &&
      String(runs.contract.parsed?.pass_criteria?.tts_comparison ?? "").includes("runtime_audio_set_fingerprint") &&
      String(runs.contract.parsed?.pass_criteria?.tts_comparison ?? "").includes("runtime SHA-256") &&
      String(runs.contract.parsed?.pass_criteria?.substance_guard ?? "").includes("rubber-stamped") &&
      String(runs.contract.parsed?.pass_criteria?.session_challenge ?? "").includes("PART1_MANUAL_SESSION_CHALLENGE.json") &&
      String(runs.contract.parsed?.pass_criteria?.session_challenge ?? "").includes("asset manifest transcript") &&
      String(runs.contract.parsed?.pass_criteria?.mobile ?? "").includes("PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json") &&
      String(runs.contract.parsed?.pass_criteria?.mobile ?? "").includes("first_three_minute_completed_at") &&
      String(runs.contract.parsed?.safety ?? "").includes("does not create manual evidence"),
    `schema=${runs.contract.parsed?.input_schema}, hasTtsComparison=${String(runs.contract.parsed?.pass_criteria?.tts_comparison ?? "").includes("PART1_TTS_20LINE_COMPARISON_PACKET.html")}, hasRuntimeFingerprint=${String(runs.contract.parsed?.pass_criteria?.tts_comparison ?? "").includes("runtime_audio_set_fingerprint")}, hasRuntimeHash=${String(runs.contract.parsed?.pass_criteria?.tts_comparison ?? "").includes("runtime SHA-256")}, hasSubstance=${String(runs.contract.parsed?.pass_criteria?.substance_guard ?? "").includes("rubber-stamped")}, hasChallenge=${String(runs.contract.parsed?.pass_criteria?.session_challenge ?? "").includes("PART1_MANUAL_SESSION_CHALLENGE.json")}, hasAssetTranscript=${String(runs.contract.parsed?.pass_criteria?.session_challenge ?? "").includes("asset manifest transcript")}, hasMobileManifest=${String(runs.contract.parsed?.pass_criteria?.mobile ?? "").includes("PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json")}, hasMobileCompletion=${String(runs.contract.parsed?.pass_criteria?.mobile ?? "").includes("first_three_minute_completed_at")}`,
    "scripts/import-part1-manual-evidence.mjs",
  ),
  check(
    "IMPORTER-002",
    "완전한 self-test fixture는 dry-run에서 public_test_ready=true와 MANUAL-001/002/003 pass를 만든다.",
    runs.valid.exit_code === 0 &&
      runs.valid.parsed?.dry_run === true &&
      runs.valid.parsed?.public_test_ready === true &&
      runs.valid.parsed?.manual_session_challenge_pass === true &&
      runs.valid.parsed?.gates?.["MANUAL-001"] === "pass" &&
      runs.valid.parsed?.gates?.["MANUAL-002"] === "pass" &&
      runs.valid.parsed?.gates?.["MANUAL-003"] === "pass",
    `ready=${runs.valid.parsed?.public_test_ready}, dryRun=${runs.valid.parsed?.dry_run}, challenge=${runs.valid.parsed?.manual_session_challenge_pass}, gates=${JSON.stringify(runs.valid.parsed?.gates ?? {})}`,
    "scripts/import-part1-manual-evidence.mjs --self-test",
  ),
  check(
    "IMPORTER-003",
    "asset manifest에 연결된 모바일 screenshot/video hash fixture는 MANUAL-003 pass를 만든다.",
    runs.linkedAsset.exit_code === 0 &&
      runs.linkedAsset.parsed?.dry_run === true &&
      runs.linkedAsset.parsed?.public_test_ready === true &&
      runs.linkedAsset.parsed?.gates?.["MANUAL-003"] === "pass",
    `ready=${runs.linkedAsset.parsed?.public_test_ready}, manual003=${runs.linkedAsset.parsed?.gates?.["MANUAL-003"]}`,
    "scripts/import-part1-manual-evidence.mjs --self-test-linked-asset",
  ),
  check(
    "IMPORTER-004",
    "불완전/템플릿/미연결 asset/TTS 비교 결정 누락/TTS fingerprint 불일치/stale/future/reverse timestamp fixture는 모두 거부된다.",
    rejectRuns.every(([, run]) => run.exit_code === 0 && run.parsed?.expected_rejected === true),
    rejectRuns
      .map(([name, run]) => `${name}:exit=${run.exit_code},rejected=${run.parsed?.expected_rejected},errors=${run.parsed?.errors}`)
      .join("; "),
    "scripts/import-part1-manual-evidence.mjs",
    rejectRuns
      .filter(([, run]) => !(run.exit_code === 0 && run.parsed?.expected_rejected === true))
      .map(([name]) => `${name} fixture was not rejected`),
  ),
];

const report = {
  schema: "donggrol.part1.manual_evidence_importer_contract_audit.v1",
  generated_at: new Date().toISOString(),
  pass: checks.every((item) => item.status === "pass"),
  checks,
  runs,
};

function statusKo(status) {
  return status === "pass" ? "통과 (pass)" : "실패 (fail)";
}

function markdown() {
  return [
    "# Part 1 수동 증거 Importer 계약 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 결과: ${report.pass}`,
    "- 이 감사는 수동 증거를 만들지 않는다. importer가 사람이 채운 TTS 청취, 비교 결정, 모바일/audio, asset hash 증거만 GO 증거로 받아들이는지 dry-run self-test로 확인한다.",
    "",
    "## 검사 항목",
    "",
    "| ID | 상태 | 요구사항 | 증거 |",
    "|---|---|---|---|",
    ...checks.map((item) => `| ${item.id} | ${statusKo(item.status)} | ${item.requirement.replaceAll("|", "/")} | ${item.evidence.replaceAll("|", "/")} |`),
    "",
    "## 판정",
    "",
    report.pass
      ? "- importer 계약과 거부 self-test가 통과했다. 실제 GO는 여전히 사람이 채운 수동 증거와 asset hash가 들어온 뒤에만 가능하다."
      : "- importer 계약 또는 거부 self-test가 실패했다. 실제 수동 증거 import 전에 수정이 필요하다.",
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, markdown(), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      checks: checks.length,
      failed: checks.filter((item) => item.status !== "pass").length,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
