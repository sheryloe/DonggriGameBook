import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const packetPath = "docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.json";
const jsonOutput = path.join(outputDir, "PART1_POST_MANUAL_GEMINI_PROMPT.json");
const mdOutput = path.join(outputDir, "PART1_POST_MANUAL_GEMINI_PROMPT.md");

const requiredLenses = [
  "executive_game_director",
  "narrative_storyline_director",
  "systems_gameplay_director",
  "ux_mobile_director",
  "release_qa_director",
  "gemini_technical_reviewer",
];

async function readJson(relativePath) {
  const text = await readFile(path.join(root, relativePath), "utf8");
  return JSON.parse(text.replace(/^\uFEFF/u, ""));
}

function markdown(plan) {
  return [
    "# Part 1 Post-Manual Gemini/Director 98+ Prompt Plan",
    "",
    `- generated_at: ${plan.generated_at}`,
    `- ready_for_post_manual_review: ${plan.ready_for_post_manual_review}`,
    `- input_packet: \`${plan.input_packet}\``,
    `- required_output: \`${plan.required_output_artifact}\``,
    `- usage_log: \`${plan.usage_log_artifact}\``,
    "",
    "## Hard Stop",
    "",
    plan.hard_stop_rule,
    "",
    "## Commands",
    "",
    "Flash quick scan:",
    "",
    "```powershell",
    plan.commands.flash_preferred,
    plan.commands.flash_fallback,
    "```",
    "",
    "Pro final review:",
    "",
    "```powershell",
    plan.commands.pro_final,
    "```",
    "",
    "## Required Output Artifacts",
    "",
    ...plan.required_output_files.map((item) => `- \`${item}\``),
    "",
    "## Usage Log Contract",
    "",
    "Each Gemini run must append one entry to `docs/ops/PART1_GEMINI_USAGE_LOG.json` with:",
    "",
    ...plan.usage_log_required_fields.map((item) => `- \`${item}\``),
    "",
    plan.usage_unavailable_policy,
    "",
    "## Required Lenses",
    "",
    ...plan.required_lenses.map((item) => `- \`${item}\``),
    "",
    "## Evidence Anchors",
    "",
    ...plan.evidence_anchors.map((item) => `- ${item}`),
    "",
    "## Review Source Fingerprint",
    "",
    "```json",
    JSON.stringify(plan.review_source_fingerprint, null, 2),
    "```",
    "",
    "## Prompt",
    "",
    "```text",
    plan.review_prompt,
    "```",
    "",
  ].join("\n");
}

const packet = await readJson(packetPath);
const plan = {
  schema: "donggrol.part1.post_manual_gemini_prompt_plan.v1",
  generated_at: new Date().toISOString(),
  ready_for_post_manual_review: packet.ready_for_post_manual_review === true,
  input_packet: packetPath,
  required_output_artifact: "docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json",
  usage_log_artifact: "docs/ops/PART1_GEMINI_USAGE_LOG.json",
  hard_stop_rule:
    "If ready_for_post_manual_review is false, do not run Gemini Flash/Pro post-manual final review and do not claim Public GO.",
  commands: {
    flash_preferred:
      "gemini -m gemini-3-flash-preview --approval-mode plan --skip-trust < docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.md > docs/ops/PART1_GEMINI_FLASH_DIRECTOR_98_POST_MANUAL.md 2> docs/ops/PART1_GEMINI_FLASH_DIRECTOR_98_POST_MANUAL.err.txt",
    flash_fallback:
      "# If the CLI rejects gemini-3-flash-preview, retry with gemini-2.5-flash and record the fallback in the usage log.",
    pro_final:
      "gemini -m gemini-3.1-pro-preview --approval-mode plan --skip-trust < docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.md > docs/ops/PART1_GEMINI_PRO_DIRECTOR_98_POST_MANUAL.md 2> docs/ops/PART1_GEMINI_PRO_DIRECTOR_98_POST_MANUAL.err.txt",
  },
  required_output_files: [
    "docs/ops/PART1_GEMINI_FLASH_DIRECTOR_98_POST_MANUAL.md",
    "docs/ops/PART1_GEMINI_FLASH_DIRECTOR_98_POST_MANUAL.err.txt",
    "docs/ops/PART1_GEMINI_FLASH_DIRECTOR_98_POST_MANUAL.meta.json",
    "docs/ops/PART1_GEMINI_PRO_DIRECTOR_98_POST_MANUAL.md",
    "docs/ops/PART1_GEMINI_PRO_DIRECTOR_98_POST_MANUAL.err.txt",
    "docs/ops/PART1_GEMINI_PRO_DIRECTOR_98_POST_MANUAL.meta.json",
    "docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json",
  ],
  usage_log_required_fields: [
    "run_id",
    "model",
    "prompt_scope",
    "input_artifact",
    "output_artifact",
    "error_artifact",
    "meta_artifact",
    "started_at",
    "ended_at",
    "cli_version",
    "exit_code",
    "usage",
  ],
  usage_log_run_id_templates: [
    "part1-gemini-flash-director-98-post-manual-<YYYYMMDD-HHMMSS>",
    "part1-gemini-pro-director-98-post-manual-<YYYYMMDD-HHMMSS>",
  ],
  usage_unavailable_policy:
    "If the Gemini CLI does not expose token usage, record usage.status as usage_unavailable while preserving run_id, model, prompt_scope, artifacts, times, cli_version, and exit_code.",
  required_lenses: requiredLenses,
  no_additional_lenses: true,
  evidence_anchors: [
    "automatic QA: PART1_PUBLIC_TEST_GATE_AUDIT.json, PART1_COMPLETION_PATH_AUDIT.json, AUTO-001 references",
    "human TTS: MANUAL-001 in PART1_MANUAL_PUBLIC_TEST_STATUS.json with 20/20 scores, average >= 90, critical defect 0",
    "TTS regen/waiver: MANUAL-002 and workbench/export/import decision rows",
    "physical mobile/audio: MANUAL-003, 360-430px first-three-minute score, audio unlock pass, screenshot/video SHA-256",
    "current director/council review: PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json",
    "release freshness: PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json",
  ],
  review_source_fingerprint: packet.review_source_fingerprint ?? null,
  review_prompt: packet.review_prompt,
};

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(plan, null, 2)}\n`, "utf8");
await writeFile(mdOutput, markdown(plan), "utf8");

console.log(
  JSON.stringify(
    {
      schema: plan.schema,
      ready_for_post_manual_review: plan.ready_for_post_manual_review,
      usage_log_artifact: plan.usage_log_artifact,
      required_output_artifact: plan.required_output_artifact,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);
