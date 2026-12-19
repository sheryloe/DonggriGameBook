import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const manifestPath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json");
const challengePath = path.join(outputDir, "PART1_MANUAL_SESSION_CHALLENGE.json");
const jsonOut = path.join(outputDir, "PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES.json");
const mdOut = path.join(outputDir, "PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES.md");

async function readJson(filePath, fallback = null) {
  try {
    const text = await readFile(filePath, "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function relative(filePath) {
  return path.relative(root, filePath).replaceAll(path.sep, "/");
}

function isProofAsset(entry) {
  return Boolean(
    entry &&
      ["screenshot", "video"].includes(entry.kind) &&
      typeof entry.file === "string" &&
      /^[a-f0-9]{64}$/iu.test(String(entry.sha256 ?? "")),
  );
}

function proofTarget(assetFile) {
  return `${assetFile}.proof.json`;
}

function templateFor(entry, challenge) {
  return {
    schema: "donggrol.part1.manual_evidence_asset_proof.v1",
    template_only: true,
    asset_file: entry.file,
    asset_kind: entry.kind,
    asset_sha256: entry.sha256,
    target_proof_sidecar: proofTarget(entry.file),
    current_challenge_phrase: challenge.challenge_phrase ?? "",
    current_challenge_nonce: challenge.challenge_nonce ?? "",
    current_challenge_source_hash: challenge.challenge_source_hash ?? "",
    challenge_phrase_visible: false,
    operator_visual_ack: false,
    visible_text_transcript: "",
    challenge_phrase_transcript: "",
    operator_note: "",
    safety: [
      "Do not change template_only to false in this template artifact.",
      "Copy this object into the target <asset>.proof.json only after a real operator visually confirms the current challenge phrase in the screenshot/video.",
      "Set challenge_phrase_visible and operator_visual_ack to true only after that real visual check.",
      "Paste the visible on-screen text into visible_text_transcript; do not use this template as proof by itself.",
    ],
  };
}

function markdown(report) {
  const lines = [
    "# Part 1 Manual Evidence Asset Proof Templates",
    "",
    `- generated_at: ${report.generated_at}`,
    `- status: ${report.status}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- manual_score_autofill_allowed: ${report.manual_score_autofill_allowed}`,
    `- writes_completed_proof_sidecars: ${report.writes_completed_proof_sidecars}`,
    `- current_challenge_phrase: ${report.challenge.challenge_phrase}`,
    `- asset_count: ${report.asset_count}`,
    `- template_count: ${report.template_count}`,
    "",
    "## Rule",
    "",
    "- This artifact is a template pack only. It does not prove that a phrase is visible.",
    "- A real operator must inspect the screenshot/video, then create the target `<asset>.proof.json` manually.",
    "- To avoid JSON formatting mistakes after real visual inspection, prefer `npm run ops:part1:evidence-asset-proof-bind -- --asset <asset> --visible-text <transcript> --operator <name> --note <note> --confirm-visual`.",
    "- The template intentionally keeps `challenge_phrase_visible=false`, `operator_visual_ack=false`, and transcript fields blank.",
    "",
  ];

  if (report.templates.length === 0) {
    lines.push("## Waiting For Assets", "", "- Put real screenshot/video files under `docs/ops/manual-evidence-assets/`, then run `npm run ops:part1:evidence-assets` and this command again.", "");
    return lines.join("\n");
  }

  lines.push("## Templates", "");
  for (const item of report.templates) {
    lines.push(`### ${item.asset_file}`, "");
    lines.push(`- target_proof_sidecar: \`${item.target_proof_sidecar}\``);
    lines.push(`- asset_sha256: \`${item.asset_sha256}\``);
    lines.push("");
    lines.push("```json");
    lines.push(JSON.stringify(item, null, 2));
    lines.push("```", "");
  }
  return lines.join("\n");
}

const [manifest, challenge] = await Promise.all([
  readJson(manifestPath, {}),
  readJson(challengePath, {}),
]);

const files = Array.isArray(manifest.files) ? manifest.files : [];
const proofAssets = files.filter(isProofAsset);
const templates = proofAssets.map((entry) => templateFor(entry, challenge));

const report = {
  schema: "donggrol.part1.manual_evidence_asset_proof_templates.v1",
  generated_at: new Date().toISOString(),
  status: proofAssets.length > 0 ? "templates_ready" : "waiting_for_assets",
  public_go_allowed: false,
  manual_score_autofill_allowed: false,
  writes_completed_proof_sidecars: false,
  manifest: relative(manifestPath),
  challenge: {
    artifact: relative(challengePath),
    challenge_nonce: challenge.challenge_nonce ?? "",
    challenge_phrase: challenge.challenge_phrase ?? "",
    challenge_source_hash: challenge.challenge_source_hash ?? "",
  },
  asset_count: proofAssets.length,
  template_count: templates.length,
  proof_sidecar_targets: templates.map((item) => item.target_proof_sidecar),
  templates,
  next_step:
    templates.length > 0
      ? "After real visual inspection, copy the matching template object into its target <asset>.proof.json and fill the blank fields from the screenshot/video."
      : "Add real screenshot/video assets, run npm run ops:part1:evidence-assets, then rerun this template assistant.",
};

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOut, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOut, markdown(report), "utf8");

console.log(
  JSON.stringify(
    {
      schema: report.schema,
      status: report.status,
      public_go_allowed: report.public_go_allowed,
      manual_score_autofill_allowed: report.manual_score_autofill_allowed,
      writes_completed_proof_sidecars: report.writes_completed_proof_sidecars,
      asset_count: report.asset_count,
      template_count: report.template_count,
      challenge_phrase: report.challenge.challenge_phrase,
      json: relative(jsonOut),
      markdown: relative(mdOut),
    },
    null,
    2,
  ),
);
