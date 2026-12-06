import fs from "node:fs";
import path from "node:path";
import { auditPcm16File, evaluatePcm16Metrics } from "./lib/pcm16-wav-audit.mjs";

const root = process.cwd();
const mutation = process.argv.find((arg) => arg.startsWith("--self-test-"))?.slice("--self-test-".length) ?? null;
const templatePath = path.join(root, "docs", "ops", "P4_VOICEBOX_SIX_LINE_CANARY_LISTENING_EXPORT.template.json");
const generatorPath = path.join(root, "scripts", "generate-apr028-voicebox-batch.mjs");
const template = JSON.parse(fs.readFileSync(templatePath, "utf8"));
const rows = template.rows.map((row) => {
  const filePath = path.join(root, ...String(row.repo_file).split("/"));
  return { id: row.anchor_id, ...auditPcm16File(filePath, { bytes: row.expected_bytes, sha256: row.expected_sha256 }) };
});

if (mutation) {
  const metrics = { ...rows[0].metrics };
  if (mutation === "silence") metrics.non_silent_ratio = 0;
  else if (mutation === "clipping") metrics.clipping_ratio = 0.25;
  else if (mutation === "dc-offset") metrics.dc_offset = 0.2;
  else if (mutation === "format") metrics.sample_rate_hz = 22050;
  else if (mutation === "hash") metrics.sha256 = "f".repeat(64);
  else if (mutation === "edge-silence") metrics.trailing_silence_seconds = 3;
  else throw new Error(`unknown mutation: ${mutation}`);
  const result = evaluatePcm16Metrics(metrics, { bytes: rows[0].metrics.bytes, sha256: rows[0].metrics.sha256 });
  if (result.pass) throw new Error(`${mutation} escaped acoustic validation`);
  console.log(`[apr029-voice-acoustic] negative mutation detected: ${mutation}`);
  process.exit(0);
}

const generatorSource = fs.readFileSync(generatorPath, "utf8");
const checks = {
  six_known_wavs_pass: rows.length === 6 && rows.every((row) => row.pass),
  generator_imports_shared_auditor: generatorSource.includes('from "./lib/pcm16-wav-audit.mjs"'),
  generator_audits_attempt_before_copy: generatorSource.indexOf("auditPcm16File(row.attempt_output") >= 0 && generatorSource.indexOf("auditPcm16File(row.attempt_output") < generatorSource.indexOf("fs.copyFileSync(row.attempt_output"),
  generator_audits_repo_after_copy: generatorSource.includes("auditPcm16File(row.repo_output"),
  generator_keeps_human_gate_false: generatorSource.includes('state: "technical_pass_human_review_pending"') && generatorSource.includes("human_listening_approved: false")
};
const pass = Object.values(checks).every(Boolean);
console.log(JSON.stringify({
  schema: "donggrol.apr029.voicebox_batch_acoustic_contract.v1",
  pass,
  checks,
  known_wav_count: rows.length,
  human_listening_approved: false,
  release_go_allowed: false
}, null, 2));
if (!pass) process.exit(1);
