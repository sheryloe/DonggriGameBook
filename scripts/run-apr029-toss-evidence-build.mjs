import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import {
  assertCurrentTossEvidenceSourceAuthority,
  rehashRuntimeAssetTargetTree,
  resolveTossBuildContract
} from "../apps/toss/toss-build-contract.mjs";
import {
  EVIDENCE_ONLY_MAX_BYTES,
  FINAL_AIT_MAX_BYTES,
  expectedEvidenceSizePolicy
} from "./lib/apr029-toss-evidence-contract.mjs";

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

function fileFact(filePath) {
  return {
    path: path.resolve(filePath),
    bytes: fs.statSync(filePath).size,
    sha256: sha256(filePath)
  };
}

function directoryBytes(directory) {
  let total = 0;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`evidence_build_reparse_or_symlink_forbidden:${entryPath}`);
    if (entry.isDirectory()) total += directoryBytes(entryPath);
    else if (entry.isFile()) total += fs.statSync(entryPath).size;
    else throw new Error(`evidence_build_unknown_entry_type:${entryPath}`);
  }
  return total;
}

function stableClosurePayload(baseBytes, draft) {
  let outputBytes = baseBytes;
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const payload = { ...draft, output_bytes: outputBytes, pass: outputBytes <= draft.max_bytes };
    const bytes = Buffer.byteLength(`${JSON.stringify(payload, null, 2)}\n`, "utf8");
    const next = baseBytes + bytes;
    if (next === outputBytes) return payload;
    outputBytes = next;
  }
  throw new Error("evidence_size_closure_did_not_stabilize");
}

const args = parseArgs(process.argv.slice(2));
if (!["P2", "P3", "P4"].includes(args.partId)) throw new Error("--part must be P2, P3, or P4");
if (!args.confirm || !args.apply) throw new Error("--confirm-evidence-only and --apply are both required");

const refresh = spawnSync(process.execPath, ["scripts/write-apr029-toss-evidence-build-contract.mjs"], {
  cwd: root,
  encoding: "utf8",
  windowsHide: true
});
if (refresh.status !== 0) throw new Error(`evidence_contract_refresh_failed:${refresh.stderr || refresh.stdout}`);
const contract = JSON.parse(fs.readFileSync(contractPath, "utf8"));
const part = contract.parts.find((row) => row.part_id === args.partId);
if (!part) throw new Error(`evidence_contract_part_missing:${args.partId}`);
if (part.build_allowed !== true) throw new Error(`evidence_build_failed_closed:${part.blockers.join("|")}`);
const registry = JSON.parse(fs.readFileSync(path.join(root, part.completion_registry_path), "utf8"));
const buildContract = resolveTossBuildContract({
  TOSS_BUILD_PURPOSE: "evidence_only",
  TOSS_AD_MODE: "test",
  TOSS_RELEASE_PARTS: part.released_parts.join(",")
});
await assertCurrentTossEvidenceSourceAuthority(root, registry, buildContract, part.source_fingerprint);
if (part.evidence_only_max_bytes !== EVIDENCE_ONLY_MAX_BYTES || part.final_ait_90_mib_gate_applied !== false) {
  throw new Error("evidence_build_size_contract_drift");
}
if (fs.existsSync(part.staging_path)) throw new Error(`evidence_build_staging_must_be_fresh:${part.staging_path}`);
if (fs.existsSync(part.execution_audit_path)) throw new Error(`evidence_build_execution_audit_must_be_fresh:${part.execution_audit_path}`);

const environment = {
  ...process.env,
  TOSS_BUILD_PURPOSE: "evidence_only",
  TOSS_AD_MODE: "test",
  TOSS_RELEASE_PARTS: part.released_parts.join(","),
  TOSS_EVIDENCE_PROJECTION_SHA256: part.source_fingerprint,
  TOSS_TECHNICAL_OUT_DIR: part.staging_path,
  TOSS_COMPLETION_SEAL_REGISTRY_PATH: path.join(root, part.completion_registry_path),
  TOSS_ENFORCE_90_MIB: "0",
  TOSS_EVIDENCE_MAX_BYTES: String(part.evidence_only_max_bytes)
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
await assertCurrentTossEvidenceSourceAuthority(root, registry, buildContract, part.source_fingerprint);

const manifestPath = path.join(part.staging_path, "runtime-content", "toss-technical-build-manifest.json");
const runtimeClosurePath = path.join(part.staging_path, "runtime-content", "toss-runtime-asset-closure.json");
const runtimeTreePath = path.join(part.staging_path, "runtime-content", "toss-runtime-asset-target-tree.json");
const sizeClosurePath = path.resolve(part.size_closure_path);
if (!fs.existsSync(manifestPath)) throw new Error("evidence_build_manifest_missing");
if (!fs.existsSync(runtimeClosurePath)) throw new Error("evidence_build_runtime_closure_missing");
if (!fs.existsSync(runtimeTreePath)) throw new Error("evidence_build_runtime_target_tree_missing");
if (fs.existsSync(sizeClosurePath)) throw new Error("evidence_build_size_closure_must_be_fresh");

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const runtimeClosure = JSON.parse(fs.readFileSync(runtimeClosurePath, "utf8"));
const runtimeTree = JSON.parse(fs.readFileSync(runtimeTreePath, "utf8"));
if (manifest.release_kind !== "evidence-only-technical-build"
  || manifest.evidence_only !== true
  || manifest.technical_only !== true
  || manifest.bundle_eligible !== false
  || manifest.ad_configuration_mode !== "test"
  || manifest.score_delta_from_ads !== 0
  || manifest.source_fingerprint !== part.source_fingerprint
  || JSON.stringify(manifest.allowed_parts) !== JSON.stringify(part.released_parts)) {
  throw new Error("evidence_build_manifest_contract_mismatch");
}
if (runtimeClosure.schema !== "donggrol.toss_runtime_asset_closure.v2"
  || JSON.stringify(runtimeClosure.allowed_parts) !== JSON.stringify(part.released_parts)
  || !Number.isSafeInteger(runtimeClosure.files)
  || !Number.isSafeInteger(runtimeClosure.bytes)
  || runtimeClosure.files <= 0
  || runtimeClosure.bytes <= 0
  || runtimeClosure.files !== part.expected_runtime_asset_files
  || runtimeClosure.bytes !== part.expected_runtime_asset_bytes) {
  throw new Error("evidence_build_runtime_closure_contract_mismatch");
}
await rehashRuntimeAssetTargetTree(part.staging_path, runtimeClosure, runtimeTree);

const beforeSizeClosureBytes = directoryBytes(part.staging_path);
const sizePolicy = expectedEvidenceSizePolicy(part.evidence_only_max_bytes);
const sizeClosure = stableClosurePayload(beforeSizeClosureBytes, {
  schema: "donggrol.toss_evidence_build_size_closure.v1",
  generated_at: new Date().toISOString(),
  purpose: "nondeployed_part_web_qa_evidence",
  part_id: args.partId,
  source_fingerprint: part.source_fingerprint,
  allowed_parts: part.released_parts,
  output_root: path.resolve(part.staging_path),
  runtime_asset_files: runtimeClosure.files,
  runtime_asset_bytes: runtimeClosure.bytes,
  bytes_before_size_closure: beforeSizeClosureBytes,
  max_bytes: sizePolicy.max_bytes,
  final_ait_max_bytes: FINAL_AIT_MAX_BYTES,
  final_ait_90_mib_gate_applied: false,
  technical_only: true,
  evidence_only: true,
  score_contribution: 0,
  bundle_eligible: false,
  release_go_allowed: false
});
fs.writeFileSync(sizeClosurePath, `${JSON.stringify(sizeClosure, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
const observedOutputBytes = directoryBytes(part.staging_path);
if (observedOutputBytes !== sizeClosure.output_bytes) throw new Error(`evidence_size_closure_byte_mismatch:${observedOutputBytes}/${sizeClosure.output_bytes}`);
if (sizeClosure.pass !== true || observedOutputBytes > part.evidence_only_max_bytes) {
  throw new Error(`evidence_build_exceeds_explicit_cap:${observedOutputBytes}/${part.evidence_only_max_bytes}`);
}

const manifestFact = fileFact(manifestPath);
const runtimeClosureFact = fileFact(runtimeClosurePath);
const runtimeTreeFact = fileFact(runtimeTreePath);
const sizeClosureFact = fileFact(sizeClosurePath);
const audit = {
  schema: "donggrol.toss_evidence_build_execution_audit.v1",
  lifecycle_revision: "APR-029",
  generated_at: new Date().toISOString(),
  part_id: args.partId,
  source_fingerprint: part.source_fingerprint,
  staging_path: path.resolve(part.staging_path),
  build_output_bytes: observedOutputBytes,
  evidence_only_max_bytes: part.evidence_only_max_bytes,
  final_ait_max_bytes: FINAL_AIT_MAX_BYTES,
  final_ait_90_mib_gate_applied: false,
  manifest: manifestFact,
  runtime_asset_closure: runtimeClosureFact,
  runtime_asset_target_tree: runtimeTreeFact,
  size_closure: sizeClosureFact,
  technical_only: true,
  evidence_only: true,
  score_contribution: 0,
  bundle_eligible: false,
  public_go_allowed: false,
  app_go_allowed: false,
  release_go_allowed: false
};
fs.mkdirSync(path.dirname(part.execution_audit_path), { recursive: true });
fs.writeFileSync(part.execution_audit_path, `${JSON.stringify(audit, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
console.log(`[toss-evidence-build] revision=APR-029 part=${args.partId} path=${part.staging_path} bytes=${observedOutputBytes}/${part.evidence_only_max_bytes} finalAit90=false releaseGo=false`);
