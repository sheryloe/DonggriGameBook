import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const packagePath = path.join(root, "package.json");
const setupPath = path.join(root, "scripts", "setup-wave12-voicebox-cuda.mjs");
const voiceBatPath = path.join(root, "scripts", "run-apr028-voicebox-batch.bat");
const tossBatPath = path.join(root, "scripts", "run-apr028-toss-evidence-build.bat");

const expected = {
  plan: "node scripts/generate-apr028-voicebox-batch.mjs --batch B1_P4_REMAINING_11 --plan",
  generate: "cmd.exe /d /c scripts\\run-apr028-voicebox-batch.bat --batch B1_P4_REMAINING_11 --generate --confirm-batch",
  toss: "cmd.exe /d /c scripts\\run-apr028-toss-evidence-build.bat"
};

function inspectBat(filePath) {
  const bytes = fs.readFileSync(filePath);
  const text = bytes.toString("utf8");
  const hasOnlyCrLf = text.includes("\r\n") && !/(^|[^\r])\n/.test(text);
  return !bytes.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf]))
    && hasOnlyCrLf
    && /^@echo off\r$/m.test(text)
    && /^setlocal\r$/m.test(text)
    && /chcp 65001 >nul/.test(text)
    && /%ERRORLEVEL%/.test(text)
    && /exit \/b %TASK_EXIT%/.test(text);
}

function validate(scripts, setupSource) {
  const doctorStart = setupSource.indexOf('if (process.argv.includes("--doctor"))');
  const doctorEnd = setupSource.indexOf('if (process.argv.includes("--download-model"))', doctorStart);
  const doctorBlock = doctorStart >= 0 && doctorEnd > doctorStart
    ? setupSource.slice(doctorStart, doctorEnd)
    : "";
  return [
    { id: "CMD-001", pass: scripts["voicebox:apr028:batch-plan"] === expected.plan, detail: "B1 plan has an explicit batch selector" },
    { id: "CMD-002", pass: scripts["voicebox:apr028:batch-generate"] === expected.generate, detail: "Voice BAT path is literal and B1 generation is explicit" },
    { id: "CMD-003", pass: scripts["build:apr028:toss-evidence-only"] === expected.toss, detail: "Toss BAT path is literal" },
    { id: "CMD-004", pass: Object.values(scripts).every((value) => !/[\r\n]/.test(value)), detail: "package scripts contain no control-line breaks" },
    { id: "CMD-005", pass: doctorBlock.includes(", 120_000);"), detail: "Voicebox doctor allows bounded Turing import latency" },
    { id: "CMD-006", pass: inspectBat(voiceBatPath) && inspectBat(tossBatPath), detail: "BAT supervisors are UTF-8 no-BOM, CRLF, setlocal, and ERRORLEVEL-safe" }
  ];
}

const packageJson = JSON.parse(fs.readFileSync(packagePath, "utf8"));
const setupSource = fs.readFileSync(setupPath, "utf8");
const scripts = { ...packageJson.scripts };
const selfTest = process.argv.find((value) => value.startsWith("--self-test-"));

if (selfTest === "--self-test-cr-path") {
  scripts["voicebox:apr028:batch-generate"] = scripts["voicebox:apr028:batch-generate"].replace("scripts\\run", "scripts\rrun");
} else if (selfTest === "--self-test-missing-batch") {
  scripts["voicebox:apr028:batch-plan"] = "node scripts/generate-apr028-voicebox-batch.mjs --plan";
} else if (selfTest === "--self-test-short-doctor") {
  const mutated = setupSource.replace(", 120_000);", ");");
  const checks = validate(scripts, mutated);
  const detected = checks.some((row) => !row.pass);
  console.log(`[apr029-command-contract] negative=${selfTest} detected=${detected}`);
  process.exit(detected ? 0 : 1);
}

const checks = validate(scripts, setupSource);
if (selfTest) {
  const detected = checks.some((row) => !row.pass);
  console.log(`[apr029-command-contract] negative=${selfTest} detected=${detected}`);
  process.exit(detected ? 0 : 1);
}

const plan = spawnSync(process.execPath, ["scripts/generate-apr028-voicebox-batch.mjs", "--batch", "B1_P4_REMAINING_11", "--plan"], {
  cwd: root,
  encoding: "utf8",
  timeout: 20_000,
  windowsHide: true
});
let planPayload = null;
try {
  planPayload = JSON.parse(plan.stdout || "null");
} catch {
  planPayload = null;
}
checks.push({
  id: "CMD-007",
  pass: plan.status === 0
    && planPayload?.schema === "donggrol.voicebox_batch_plan.v1"
    && planPayload?.batch_id === "B1_P4_REMAINING_11"
    && planPayload?.rows?.length === 11
    && planPayload?.mutation_performed === false
    && planPayload?.release_go_allowed === false,
  detail: `B1 plan executes read-only with 11 rows (exit=${plan.status})`
});

const pass = checks.every((row) => row.pass);
console.log(JSON.stringify({ schema: "donggrol.apr029.executable_command_contract.v1", pass, checks, generation_performed: false, human_evidence_created: false, release_go_allowed: false }, null, 2));
process.exit(pass ? 0 : 1);
