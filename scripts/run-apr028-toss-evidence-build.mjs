import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const contractPath = path.join(root, "docs", "ops", "APR028_TOSS_EVIDENCE_BUILD_CONTRACT.json");

function parseArgs(argv) {
  const args = { partId: null, confirm: false, apply: false };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--part") args.partId = String(argv[++index] ?? "").toUpperCase();
    else if (token === "--confirm-evidence-only") args.confirm = true;
    else if (token === "--apply") args.apply = true;
    else throw new Error(`Unknown argument: ${token}`);
  }
  return args;
}

function sha256(filePath) {
  return crypto.createHash("sha256").update(fs.readFileSync(filePath)).digest("hex");
}

const args = parseArgs(process.argv.slice(2));
if (!["P2", "P3", "P4"].includes(args.partId)) throw new Error("--part must be P2, P3, or P4");
if (!args.confirm || !args.apply) throw new Error("--confirm-evidence-only and --apply are both required");

const refresh = spawnSync(process.execPath, ["scripts/write-apr028-toss-evidence-build-contract.mjs"], {
  cwd: root,
  encoding: "utf8",
  windowsHide: true
});
if (refresh.status !== 0) throw new Error(`evidence_contract_refresh_failed:${refresh.stderr || refresh.stdout}`);
const contract = JSON.parse(fs.readFileSync(contractPath, "utf8"));
const part = contract.parts.find((row) => row.part_id === args.partId);
if (!part) throw new Error(`evidence_contract_part_missing:${args.partId}`);
if (part.build_allowed !== true) throw new Error(`evidence_build_failed_closed:${part.blockers.join("|")}`);
if (fs.existsSync(part.staging_path)) throw new Error(`evidence_build_staging_must_be_fresh:${part.staging_path}`);

const environment = {
  ...process.env,
  TOSS_BUILD_PURPOSE: "evidence_only",
  TOSS_AD_MODE: "test",
  TOSS_RELEASE_PARTS: part.released_parts.join(","),
  TOSS_EVIDENCE_PROJECTION_SHA256: part.source_fingerprint,
  TOSS_TECHNICAL_OUT_DIR: part.staging_path,
  TOSS_COMPLETION_SEAL_REGISTRY_PATH: path.join(root, part.completion_registry_path),
  TOSS_ENFORCE_90_MIB: "1"
};
const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
const result = spawnSync(npmCommand, ["run", "build", "--workspace", "@donggrol/toss"], {
  cwd: root,
  env: environment,
  encoding: "utf8",
  windowsHide: false,
  stdio: "inherit"
});
if (result.status !== 0) throw new Error(`evidence_build_process_failed:${result.status}`);

const manifestPath = path.join(part.staging_path, "runtime-content", "toss-technical-build-manifest.json");
if (!fs.existsSync(manifestPath)) throw new Error("evidence_build_manifest_missing");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
if (manifest.release_kind !== "evidence-only-technical-build"
  || manifest.evidence_only !== true
  || manifest.technical_only !== true
  || manifest.bundle_eligible !== false
  || manifest.ad_configuration_mode !== "test"
  || manifest.score_delta_from_ads !== 0
  || manifest.source_fingerprint !== part.source_fingerprint) {
  throw new Error("evidence_build_manifest_contract_mismatch");
}
const audit = {
  schema: "donggrol.toss_evidence_build_execution_audit.v1",
  generated_at: new Date().toISOString(),
  part_id: args.partId,
  source_fingerprint: part.source_fingerprint,
  staging_path: part.staging_path,
  manifest_path: path.relative(root, manifestPath).replaceAll(path.sep, "/"),
  manifest_sha256: sha256(manifestPath),
  technical_only: true,
  evidence_only: true,
  score_contribution: 0,
  bundle_eligible: false,
  release_go_allowed: false
};
fs.writeFileSync(path.join(part.staging_path, "runtime-content", "toss-evidence-build-execution-audit.json"), `${JSON.stringify(audit, null, 2)}\n`, "utf8");
console.log(`[toss-evidence-build] part=${args.partId} path=${part.staging_path} releaseGo=false`);
