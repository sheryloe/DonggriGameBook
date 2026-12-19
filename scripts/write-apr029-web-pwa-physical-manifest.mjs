import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { buildPartEvidenceContext } from "./part2-4-accountable-evidence-v2.mjs";

const root = process.cwd();
const reportsRoot = path.resolve(root, "..", "..", "storage", "codex-control", "reports", "DonggrolGameBook");
const largeEvidenceRoot = path.resolve("E:\\DonggriPlatform_Asset\\evidence\\DonggrolGameBook");
const supportedParts = new Set(["P2", "P3", "P4"]);

function parseArgs(argv) {
  const args = { partId: null, evidenceRoot: "G", confirm: false, apply: false, selfTest: false };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--part") args.partId = String(argv[++index] ?? "").toUpperCase();
    else if (token === "--evidence-root") args.evidenceRoot = String(argv[++index] ?? "").toUpperCase();
    else if (token === "--confirm-technical-manifest") args.confirm = true;
    else if (token === "--apply") args.apply = true;
    else if (token === "--self-test-all") args.selfTest = true;
    else throw new Error(`Unknown argument: ${token}`);
  }
  return args;
}

function stable(value) {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]));
  }
  return value;
}

function sha256Bytes(bytes) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

function validateManifest(manifest, expected) {
  const errors = [];
  if (manifest.schema !== "donggrol.web_pwa_physical_manifest.v1"
    || manifest.purpose !== "web_pwa_physical") errors.push("manifest_contract_mismatch");
  if (manifest.part_id !== expected.partId
    || manifest.source_projection_sha256 !== expected.sourceProjectionSha256
    || JSON.stringify(manifest.source_binding) !== JSON.stringify(expected.sourceBinding)) errors.push("source_binding_mismatch");
  if (manifest.serving?.mode !== "bounded_lan_web_pwa"
    || manifest.serving?.host !== "0.0.0.0"
    || manifest.serving?.command !== expected.command
    || manifest.serving?.build_performed !== false) errors.push("serving_contract_mismatch");
  if (manifest.device_contract?.viewport_width_min_px !== 360
    || manifest.device_contract?.viewport_width_max_px !== 430
    || manifest.device_contract?.minimum_session_seconds !== 300
    || manifest.device_contract?.toss_bottom_ad_present !== false
    || manifest.device_contract?.safe_area_observation_required !== true) errors.push("device_contract_mismatch");
  if (manifest.physical_device_observed !== false
    || manifest.human_evidence_created !== false
    || manifest.score_contribution !== 0
    || manifest.bundle_eligible !== false
    || manifest.release_go_allowed !== false) errors.push("false_human_or_go_state");
  return errors;
}

function buildManifest(partId, context, generatedAt) {
  const numericPart = Number(partId.slice(1));
  return {
    schema: "donggrol.web_pwa_physical_manifest.v1",
    generated_at: generatedAt,
    purpose: "web_pwa_physical",
    part_id: partId,
    source_projection_sha256: context.source_binding.part_projection_sha256,
    source_binding: context.source_binding,
    serving: {
      mode: "bounded_lan_web_pwa",
      host: "0.0.0.0",
      command: `npm run dev:part${numericPart} -- --host 0.0.0.0`,
      build_performed: false,
      deploy_performed: false
    },
    device_contract: {
      viewport_width_min_px: 360,
      viewport_width_max_px: 430,
      minimum_session_seconds: 300,
      platform_mode: "web_pwa",
      toss_bottom_ad_present: false,
      safe_area_observation_required: true,
      evidence_required: ["device_identity", "viewport", "session_duration", "save_restore", "safe_area"]
    },
    physical_device_observed: false,
    human_evidence_created: false,
    score_contribution: 0,
    bundle_eligible: false,
    release_go_allowed: false
  };
}

function selfTest() {
  const sourceBinding = {
    mode: "part_projection_no_volatile_timestamps_v1",
    part_id: "P2",
    part_projection_sha256: "a".repeat(64),
    shared_contract_sha256: "b".repeat(64)
  };
  const expected = {
    partId: "P2",
    sourceProjectionSha256: sourceBinding.part_projection_sha256,
    sourceBinding,
    command: "npm run dev:part2 -- --host 0.0.0.0"
  };
  const base = buildManifest("P2", { source_binding: sourceBinding }, "2026-08-02T00:00:00.000Z");
  if (validateManifest(base, expected).length) throw new Error("web_pwa_physical positive self-test failed");
  const mutations = [
    ["wrong_purpose", (value) => { value.purpose = "evidence_only"; }, "manifest_contract_mismatch"],
    ["source_drift", (value) => { value.source_projection_sha256 = "c".repeat(64); }, "source_binding_mismatch"],
    ["wrong_part", (value) => { value.part_id = "P3"; }, "source_binding_mismatch"],
    ["unbounded_host", (value) => { value.serving.host = "*"; }, "serving_contract_mismatch"],
    ["false_observation", (value) => { value.physical_device_observed = true; }, "false_human_or_go_state"],
    ["false_go", (value) => { value.release_go_allowed = true; }, "false_human_or_go_state"]
  ];
  for (const [name, mutate, expectedError] of mutations) {
    const value = structuredClone(base);
    mutate(value);
    if (!validateManifest(value, expected).includes(expectedError)) throw new Error(`web_pwa_physical negative escaped:${name}`);
  }
  console.log(`[apr029-web-pwa-physical] self-test PASS negatives=${mutations.length} human=false releaseGo=false`);
}

const args = parseArgs(process.argv.slice(2));
if (args.selfTest) {
  selfTest();
  process.exit(0);
}
if (!supportedParts.has(args.partId)) throw new Error("--part must be P2, P3, or P4");
if (!["G", "E"].includes(args.evidenceRoot)) throw new Error("--evidence-root must be G or E");
if (args.apply && !args.confirm) throw new Error("--confirm-technical-manifest is required with --apply");

const generatedAt = new Date().toISOString();
const context = buildPartEvidenceContext(args.partId, root, generatedAt);
const manifest = buildManifest(args.partId, context, generatedAt);
const expected = {
  partId: args.partId,
  sourceProjectionSha256: context.source_binding.part_projection_sha256,
  sourceBinding: context.source_binding,
  command: manifest.serving.command
};
const validationErrors = validateManifest(manifest, expected);
if (validationErrors.length) throw new Error(`web_pwa_physical manifest invalid:${validationErrors.join("|")}`);

const selectedRoot = args.evidenceRoot === "G" ? reportsRoot : largeEvidenceRoot;
const timestampId = generatedAt.replace(/[-:.]/gu, "");
const attemptId = `${timestampId}-${context.source_binding.part_projection_sha256.slice(0, 12)}`;
const destination = path.join(
  selectedRoot,
  "APR029",
  "web-pwa-physical",
  args.partId,
  context.source_binding.part_projection_sha256,
  attemptId
);
if (fs.existsSync(destination)) throw new Error(`web_pwa_physical destination must be fresh:${destination}`);

const plan = {
  schema: "donggrol.web_pwa_physical_manifest_plan.v1",
  generated_at: generatedAt,
  part_id: args.partId,
  source_projection_sha256: context.source_binding.part_projection_sha256,
  destination,
  evidence_root: args.evidenceRoot,
  manifest,
  technical_only: true,
  human_evidence_created: false,
  score_contribution: 0,
  release_go_allowed: false,
  apply_requested: args.apply
};
if (!args.apply) {
  console.log(JSON.stringify(plan, null, 2));
  process.exit(0);
}

fs.mkdirSync(destination, { recursive: true });
const manifestPath = path.join(destination, "web-pwa-physical-manifest.json");
const manifestBytes = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`, "utf8");
fs.writeFileSync(manifestPath, manifestBytes, { flag: "wx" });
const manifestSha256 = sha256Bytes(manifestBytes);
const assetId = `web_pwa_manifest_${args.partId.toLowerCase()}_${manifestSha256.slice(0, 12)}`;
const fragment = {
  schema: "donggrol.accountable_evidence_asset_fragment.v1",
  generated_at: generatedAt,
  part_id: args.partId,
  evidence_assets: [{
    asset_id: assetId,
    absolute_path: path.resolve(manifestPath),
    sha256: manifestSha256,
    bytes: manifestBytes.byteLength,
    media_type: "application/json",
    captured_at: generatedAt,
    lane_ids: ["physical_device"]
  }],
  technical_build: {
    purpose: "web_pwa_physical",
    source_fingerprint: context.source_binding.part_projection_sha256,
    manifest_evidence_asset_id: assetId
  },
  human_observation_fields_populated: false,
  score_contribution: 0,
  release_go_allowed: false
};
const fragmentPath = path.join(destination, "accountable-evidence-assets.fragment.json");
fs.writeFileSync(fragmentPath, `${JSON.stringify(fragment, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
console.log(`[apr029-web-pwa-physical] part=${args.partId} root=${args.evidenceRoot} human=false releaseGo=false destination=${destination}`);
