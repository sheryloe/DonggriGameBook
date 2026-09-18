import crypto from "node:crypto";
import { access, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const assetRoot = path.join(outputDir, "manual-evidence-assets");
const manifestPath = path.join(outputDir, "PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json");
const challengePath = path.join(outputDir, "PART1_MANUAL_SESSION_CHALLENGE.json");
const jsonOut = path.join(outputDir, "PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER.json");
const mdOut = path.join(outputDir, "PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER.md");

function parseArgs(argv) {
  const args = {
    asset: "",
    visibleText: "",
    visibleTextFile: "",
    operator: "",
    note: "",
    confirmVisual: false,
    dryRun: false,
    selfTest: "",
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--asset") args.asset = argv[++index] ?? "";
    else if (token === "--visible-text") args.visibleText = argv[++index] ?? "";
    else if (token === "--visible-text-file") args.visibleTextFile = argv[++index] ?? "";
    else if (token === "--operator") args.operator = argv[++index] ?? "";
    else if (token === "--note") args.note = argv[++index] ?? "";
    else if (token === "--confirm-visual") args.confirmVisual = true;
    else if (token === "--dry-run") args.dryRun = true;
    else if (token === "--self-test-valid") args.selfTest = "valid";
    else if (token === "--self-test-missing-confirm") args.selfTest = "missing-confirm";
    else if (token === "--self-test-missing-phrase") args.selfTest = "missing-phrase";
    else if (token === "--self-test-outside-asset-dir") args.selfTest = "outside-asset-dir";
    else throw new Error(`Unknown argument: ${token}`);
  }
  return args;
}

async function readJson(filePath, fallback = null) {
  try {
    const text = await readFile(filePath, "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function sha256(filePath) {
  const buffer = await readFile(filePath);
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function rel(filePath) {
  return path.relative(root, filePath).replaceAll(path.sep, "/");
}

function normalizeRelative(input) {
  if (!input) return "";
  return rel(path.resolve(root, input));
}

function isWithin(child, parent) {
  const relative = path.relative(parent, child);
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function proofTargetFor(assetFile) {
  return `${assetFile}.proof.json`;
}

function normalizeText(value) {
  return String(value ?? "").replace(/\s+/gu, " ").trim();
}

function markdown(report) {
  const lines = [
    "# Part 1 Manual Evidence Asset Proof Binder",
    "",
    `- generated_at: ${report.generated_at}`,
    `- status: ${report.status}`,
    `- pass: ${report.pass}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- manual_score_autofill_allowed: ${report.manual_score_autofill_allowed}`,
    `- writes_completed_proof_sidecars: ${report.writes_completed_proof_sidecars}`,
    `- operator_input_required: ${report.operator_input_required}`,
    `- challenge_phrase: ${report.challenge.challenge_phrase || "(missing)"}`,
    `- manifest_asset_count: ${report.manifest.asset_count}`,
    `- selected_asset: ${report.selected_asset || "(none)"}`,
    `- sidecar_file: ${report.sidecar_file || "(none)"}`,
    "",
    "## Usage",
    "",
    "- Default run is status-only and writes no proof sidecar.",
    "- After a real operator visually inspects a screenshot/video, run this command with `--asset`, `--visible-text`, `--operator`, `--note`, and `--confirm-visual`.",
    "- The visible text must contain the current challenge phrase exactly.",
    "- Existing sidecars are not overwritten.",
    "- This binder records an operator visual claim. It does not perform OCR/video validation and does not open Public GO.",
    "",
    "## Example",
    "",
    "```powershell",
    "npm run ops:part1:evidence-asset-proof-bind -- --asset docs/ops/manual-evidence-assets/session.png --visible-text \"DGB-P1-...\" --operator \"operator name\" --note \"Observed phrase on physical phone capture after real visual inspection.\" --confirm-visual",
    "```",
    "",
    "## Validation",
    "",
    `- pass: ${report.validation.pass}`,
    ...(report.validation.errors.length > 0 ? report.validation.errors.map((item) => `- error: ${item}`) : ["- error: none"]),
    ...(report.validation.warnings.length > 0 ? report.validation.warnings.map((item) => `- warning: ${item}`) : ["- warning: none"]),
    "",
  ];
  return lines.join("\n");
}

function fixture(mode) {
  const challenge = {
    challenge_nonce: "1234567890ABCDEF",
    challenge_phrase: "DGB-P1-1234567890ABCDEF",
    challenge_source_hash: "b".repeat(64),
  };
  const assetFile =
    mode === "outside-asset-dir"
      ? "docs/ops/not-manual-assets/session.png"
      : "docs/ops/manual-evidence-assets/session.png";
  const manifest = {
    schema: "donggrol.part1.manual_evidence_asset_manifest.v1",
    files: [
      {
        file: "docs/ops/manual-evidence-assets/session.png",
        kind: "screenshot",
        sha256: "a".repeat(64),
        bytes: 1234,
      },
    ],
  };
  return {
    challenge,
    manifest,
    args: {
      asset: assetFile,
      visibleText:
        mode === "missing-phrase"
          ? "Physical capture text without the active phrase."
          : `Physical phone capture shows ${challenge.challenge_phrase} in the game view.`,
      operator: "self-test",
      note: "Self-test note from a real visual inspection path.",
      confirmVisual: mode !== "missing-confirm",
      dryRun: true,
    },
  };
}

async function validate(args, manifest, challenge, options = {}) {
  const errors = [];
  const warnings = [];
  const files = Array.isArray(manifest?.files) ? manifest.files : [];
  const proofAssets = files.filter((item) => ["screenshot", "video"].includes(item.kind));
  const challengePhrase = String(challenge?.challenge_phrase ?? "").trim();
  const challengeNonce = String(challenge?.challenge_nonce ?? "").trim();
  const challengeHash = String(challenge?.challenge_source_hash ?? "").trim();
  const writeRequested = Boolean(args.asset);
  const selectedAsset = writeRequested ? normalizeRelative(args.asset) : "";
  const selectedFullPath = selectedAsset ? path.join(root, selectedAsset) : "";
  const selectedEntry = selectedAsset ? files.find((item) => item.file === selectedAsset) : null;
  const proofSidecar = selectedAsset ? proofTargetFor(selectedAsset) : "";
  const proofSidecarFullPath = proofSidecar ? path.join(root, proofSidecar) : "";
  const visibleText = normalizeText(args.visibleText);
  const operator = normalizeText(args.operator);
  const note = normalizeText(args.note);
  const skipFilesystem = options.skipFilesystem === true;

  if (!challengePhrase || !challengeNonce || !/^[a-f0-9]{64}$/iu.test(challengeHash)) {
    errors.push("current manual session challenge is missing or malformed");
  }

  if (!writeRequested) {
    return {
      pass: errors.length === 0,
      status: proofAssets.length > 0 ? "waiting_for_asset_selection" : "waiting_for_assets",
      write_requested: false,
      selected_asset: "",
      sidecar_file: "",
      errors,
      warnings,
    };
  }

  if (!selectedAsset || !selectedEntry) errors.push(`selected asset is not in current manifest: ${selectedAsset || "(missing)"}`);
  if (selectedFullPath && !isWithin(selectedFullPath, assetRoot)) {
    errors.push("selected asset must be under docs/ops/manual-evidence-assets");
  }
  if (selectedEntry && !["screenshot", "video"].includes(selectedEntry.kind)) {
    errors.push(`selected asset kind must be screenshot or video: ${selectedEntry.kind}`);
  }
  if (selectedEntry && !/^[a-f0-9]{64}$/iu.test(String(selectedEntry.sha256 ?? ""))) {
    errors.push("selected asset manifest entry must include a valid SHA-256");
  }

  if (!args.confirmVisual) errors.push("--confirm-visual is required after real visual inspection");
  if (!visibleText.includes(challengePhrase)) errors.push("visible text transcript must contain the current challenge phrase exactly");
  if (operator.length < 2) errors.push("--operator is required");
  if (note.length < 12) errors.push("--note must describe the visual inspection");

  if (!skipFilesystem && selectedFullPath) {
    try {
      const info = await stat(selectedFullPath);
      if (!info.isFile()) errors.push("selected asset path is not a file");
      const actualHash = await sha256(selectedFullPath);
      if (selectedEntry?.sha256 && actualHash !== selectedEntry.sha256) {
        errors.push("selected asset SHA-256 no longer matches the current manifest");
      }
    } catch {
      errors.push(`selected asset file is not readable: ${selectedAsset}`);
    }
    if (await exists(proofSidecarFullPath)) {
      errors.push(`proof sidecar already exists and will not be overwritten: ${proofSidecar}`);
    }
  }

  return {
    pass: errors.length === 0,
    status: errors.length === 0 ? "ready_to_write_operator_sidecar" : "invalid_operator_input",
    write_requested: true,
    selected_asset: selectedAsset,
    sidecar_file: proofSidecar,
    manifest_entry: selectedEntry ?? null,
    visible_text_transcript: visibleText,
    operator,
    note,
    challenge_phrase: challengePhrase,
    challenge_nonce: challengeNonce,
    challenge_source_hash: challengeHash,
    errors,
    warnings,
  };
}

function sidecarFor(validation) {
  return {
    schema: "donggrol.part1.manual_evidence_asset_proof.v1",
    template_only: false,
    generated_at: new Date().toISOString(),
    proof_generated_by: "scripts/bind-part1-manual-evidence-asset-proof.mjs",
    asset_file: validation.selected_asset,
    asset_kind: validation.manifest_entry.kind,
    asset_sha256: validation.manifest_entry.sha256,
    current_challenge_phrase: validation.challenge_phrase,
    current_challenge_nonce: validation.challenge_nonce,
    current_challenge_source_hash: validation.challenge_source_hash,
    challenge_phrase_visible: true,
    operator_visual_ack: true,
    visible_text_transcript: validation.visible_text_transcript,
    challenge_phrase_transcript: validation.challenge_phrase,
    operator_name: validation.operator,
    operator_note: validation.note,
    operator_input_claim: true,
    public_go_allowed: false,
    manual_score_autofill_allowed: false,
    requires_post_manual_review: true,
    safety:
      "This sidecar records an operator visual claim for a hashed asset. It does not perform OCR/video validation and does not open Public GO by itself.",
  };
}

async function buildReport(args, manifest, challenge, options = {}) {
  const validation = await validate(args, manifest, challenge, options);
  let sidecarFile = validation.sidecar_file ?? "";
  let wroteSidecar = false;
  let sidecarSha256 = null;

  if (validation.pass && validation.write_requested && !args.dryRun && !options.skipFilesystem) {
    const sidecar = sidecarFor(validation);
    const fullPath = path.join(root, validation.sidecar_file);
    await mkdir(path.dirname(fullPath), { recursive: true });
    const text = `${JSON.stringify(sidecar, null, 2)}\n`;
    await writeFile(fullPath, text, { encoding: "utf8", flag: "wx" });
    wroteSidecar = true;
    sidecarSha256 = crypto.createHash("sha256").update(text).digest("hex");
    validation.status = "sidecar_written_operator_claim";
  }

  return {
    schema: "donggrol.part1.manual_evidence_asset_proof_binder.v1",
    generated_at: new Date().toISOString(),
    pass: validation.errors.length === 0,
    status: validation.status,
    public_go_allowed: false,
    manual_score_autofill_allowed: false,
    operator_input_required: true,
    write_requested: validation.write_requested,
    dry_run: args.dryRun === true,
    writes_completed_proof_sidecars: wroteSidecar,
    operator_visual_claim_written: wroteSidecar,
    selected_asset: validation.selected_asset,
    sidecar_file: sidecarFile,
    sidecar_sha256: sidecarSha256,
    challenge: {
      artifact: rel(challengePath),
      challenge_nonce: challenge?.challenge_nonce ?? "",
      challenge_phrase: challenge?.challenge_phrase ?? "",
      challenge_source_hash: challenge?.challenge_source_hash ?? "",
    },
    manifest: {
      artifact: rel(manifestPath),
      schema: manifest?.schema ?? null,
      asset_count: Array.isArray(manifest?.files) ? manifest.files.filter((item) => ["screenshot", "video"].includes(item.kind)).length : 0,
    },
    validation,
    artifacts: {
      json: rel(jsonOut),
      markdown: rel(mdOut),
    },
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.visibleTextFile) {
    args.visibleText = await readFile(path.resolve(root, args.visibleTextFile), "utf8");
  }

  if (args.selfTest) {
    const data = fixture(args.selfTest);
    const report = await buildReport(data.args, data.manifest, data.challenge, { skipFilesystem: true });
    const expectedValid = args.selfTest === "valid";
    const ok = expectedValid ? report.pass === true : report.pass === false && report.validation.errors.length > 0;
    console.log(
      JSON.stringify(
        {
          self_test: args.selfTest,
          pass: ok,
          expected_valid: expectedValid,
          report_pass: report.pass,
          status: report.status,
          errors: report.validation.errors,
          public_go_allowed: report.public_go_allowed,
          writes_completed_proof_sidecars: report.writes_completed_proof_sidecars,
        },
        null,
        2,
      ),
    );
    if (!ok) process.exitCode = 1;
    return;
  }

  const [manifest, challenge] = await Promise.all([readJson(manifestPath, {}), readJson(challengePath, {})]);
  const report = await buildReport(args, manifest, challenge);
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOut, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOut, markdown(report), "utf8");

  console.log(
    JSON.stringify(
      {
        schema: report.schema,
        pass: report.pass,
        status: report.status,
        public_go_allowed: report.public_go_allowed,
        manual_score_autofill_allowed: report.manual_score_autofill_allowed,
        write_requested: report.write_requested,
        dry_run: report.dry_run,
        writes_completed_proof_sidecars: report.writes_completed_proof_sidecars,
        selected_asset: report.selected_asset || null,
        sidecar_file: report.sidecar_file || null,
        errors: report.validation.errors.length,
        json: report.artifacts.json,
        markdown: report.artifacts.markdown,
      },
      null,
      2,
    ),
  );

  if (!report.pass) process.exitCode = 1;
}

await main();
