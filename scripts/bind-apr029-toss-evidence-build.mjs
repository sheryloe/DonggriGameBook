import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import {
  PART_IDS,
  assertCurrentTossEvidenceSourceAuthority,
  expectedTossTechnicalOutRoot,
  rehashRuntimeAssetTargetTree,
  resolveTossBuildContract,
  validateRuntimeAssetTargetTree
} from "../apps/toss/toss-build-contract.mjs";
import {
  EVIDENCE_ONLY_MAX_BYTES,
  FINAL_AIT_MAX_BYTES
} from "./lib/apr029-toss-evidence-contract.mjs";

const root = process.cwd();
const reportsRoot = path.resolve(root, "..", "..", "storage", "codex-control", "reports", "DonggrolGameBook");
const largeEvidenceRoot = path.resolve("E:\\DonggriPlatform_Asset\\evidence\\DonggrolGameBook");
const contractPath = path.join(root, "docs", "ops", "APR028_TOSS_EVIDENCE_BUILD_CONTRACT.json");
const registryPath = path.join(root, "docs", "ops", "PART1_4_COMPLETION_SEALS.json");

function parseArgs(argv) {
  const args = { partId: null, evidenceRoot: "G", confirm: false, apply: false, selfTest: false };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--part") args.partId = String(argv[++index] ?? "").toUpperCase();
    else if (token === "--evidence-root") args.evidenceRoot = String(argv[++index] ?? "").toUpperCase();
    else if (token === "--confirm-bind") args.confirm = true;
    else if (token === "--apply") args.apply = true;
    else if (token === "--self-test-all") args.selfTest = true;
    else throw new Error(`Unknown argument: ${token}`);
  }
  return args;
}

function sha256Bytes(bytes) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

function fileFact(filePath) {
  const bytes = fs.readFileSync(filePath);
  return { path: path.resolve(filePath), bytes: bytes.byteLength, sha256: sha256Bytes(bytes) };
}

function sameFact(left, right) {
  return path.resolve(left?.path ?? "") === path.resolve(right?.path ?? "")
    && left?.bytes === right?.bytes
    && left?.sha256 === right?.sha256;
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

function validateDocuments(input) {
  const errors = [];
  const { part, manifest, runtimeClosure, runtimeTree, observedRuntimeTree, sizeClosure, audit, facts, observedBuildBytes } = input;
  if (manifest.release_kind !== "evidence-only-technical-build"
    || manifest.evidence_only !== true
    || manifest.technical_only !== true
    || manifest.bundle_eligible !== false
    || manifest.ad_configuration_mode !== "test"
    || manifest.score_delta_from_ads !== 0) errors.push("technical_manifest_mode_mismatch");
  if (manifest.source_fingerprint !== part.source_fingerprint
    || JSON.stringify(manifest.allowed_parts) !== JSON.stringify(part.released_parts)) errors.push("technical_manifest_source_mismatch");
  if (manifest.release_go_allowed === true || manifest.public_go_allowed === true || manifest.app_go_allowed === true) errors.push("technical_manifest_false_go");
  if (runtimeClosure.schema !== "donggrol.toss_runtime_asset_closure.v2"
    || JSON.stringify(runtimeClosure.allowed_parts) !== JSON.stringify(part.released_parts)
    || runtimeClosure.files <= 0
    || runtimeClosure.bytes <= 0
    || runtimeClosure.files !== part.expected_runtime_asset_files
    || runtimeClosure.bytes !== part.expected_runtime_asset_bytes) errors.push("runtime_closure_mismatch");
  try {
    validateRuntimeAssetTargetTree(runtimeClosure, runtimeTree);
  } catch {
    errors.push("runtime_tree_manifest_mismatch");
  }
  if (JSON.stringify(runtimeTree) !== JSON.stringify(observedRuntimeTree)) {
    errors.push("runtime_tree_target_mismatch");
  }
  if (sizeClosure.schema !== "donggrol.toss_evidence_build_size_closure.v1"
    || sizeClosure.purpose !== "nondeployed_part_web_qa_evidence"
    || sizeClosure.part_id !== part.part_id
    || sizeClosure.source_fingerprint !== part.source_fingerprint
    || sizeClosure.max_bytes !== part.evidence_only_max_bytes
    || sizeClosure.final_ait_max_bytes !== FINAL_AIT_MAX_BYTES
    || sizeClosure.final_ait_90_mib_gate_applied !== false
    || sizeClosure.output_bytes !== observedBuildBytes
    || sizeClosure.pass !== true
    || observedBuildBytes > part.evidence_only_max_bytes
    || sizeClosure.release_go_allowed !== false) errors.push("size_closure_mismatch");
  if (audit.schema !== "donggrol.toss_evidence_build_execution_audit.v1"
    || audit.lifecycle_revision !== "APR-029"
    || audit.part_id !== part.part_id
    || audit.source_fingerprint !== part.source_fingerprint
    || path.resolve(audit.staging_path ?? "") !== path.resolve(part.staging_path)
    || audit.build_output_bytes !== observedBuildBytes
    || audit.evidence_only_max_bytes !== part.evidence_only_max_bytes
    || audit.final_ait_90_mib_gate_applied !== false
    || audit.technical_only !== true
    || audit.evidence_only !== true
    || audit.score_contribution !== 0
    || audit.bundle_eligible !== false
    || audit.release_go_allowed !== false) errors.push("execution_audit_mismatch");
  if (!sameFact(audit.manifest, facts.manifest)
    || !sameFact(audit.runtime_asset_closure, facts.runtimeClosure)
    || !sameFact(audit.runtime_asset_target_tree, facts.runtimeTree)
    || !sameFact(audit.size_closure, facts.sizeClosure)) errors.push("execution_audit_hash_mismatch");
  return errors;
}

function selfTest() {
  const sourceFingerprint = "a".repeat(64);
  const part = {
    part_id: "P2",
    released_parts: ["P1", "P2"],
    source_fingerprint: sourceFingerprint,
    staging_path: "F:\\DonggriPlatform_Asset\\staging\\DonggrolGameBook\\evidence-builds\\P2\\a\\toss-web",
    evidence_only_max_bytes: EVIDENCE_ONLY_MAX_BYTES,
    expected_runtime_asset_files: 1,
    expected_runtime_asset_bytes: 4
  };
  const facts = {
    manifest: { path: `${part.staging_path}\\runtime-content\\toss-technical-build-manifest.json`, bytes: 100, sha256: "b".repeat(64) },
    runtimeClosure: { path: `${part.staging_path}\\runtime-content\\toss-runtime-asset-closure.json`, bytes: 200, sha256: "c".repeat(64) },
    runtimeTree: { path: `${part.staging_path}\\runtime-content\\toss-runtime-asset-target-tree.json`, bytes: 250, sha256: "e".repeat(64) },
    sizeClosure: { path: `${part.staging_path}\\runtime-content\\toss-evidence-build-size-closure.json`, bytes: 300, sha256: "d".repeat(64) }
  };
  const observedBuildBytes = 10_000;
  const manifest = { release_kind: "evidence-only-technical-build", evidence_only: true, technical_only: true, bundle_eligible: false, ad_configuration_mode: "test", score_delta_from_ads: 0, source_fingerprint: sourceFingerprint, allowed_parts: part.released_parts };
  const runtimeClosure = {
    schema: "donggrol.toss_runtime_asset_closure.v2",
    allowed_parts: part.released_parts,
    files: 1,
    bytes: 4,
    rows: [{ path: "/generated/images/test.png", bytes: 4, sha256: "1".repeat(64) }]
  };
  const runtimeTree = {
    schema: "donggrol.toss_runtime_asset_target_tree.v1",
    allowed_parts: part.released_parts,
    source_closure_sha256: sha256Bytes(Buffer.from(JSON.stringify(runtimeClosure, null, 2) + "\n")),
    files: 1,
    bytes: 4,
    rows: structuredClone(runtimeClosure.rows)
  };
  const observedRuntimeTree = structuredClone(runtimeTree);
  const sizeClosure = { schema: "donggrol.toss_evidence_build_size_closure.v1", purpose: "nondeployed_part_web_qa_evidence", part_id: "P2", source_fingerprint: sourceFingerprint, max_bytes: EVIDENCE_ONLY_MAX_BYTES, final_ait_max_bytes: FINAL_AIT_MAX_BYTES, final_ait_90_mib_gate_applied: false, output_bytes: observedBuildBytes, pass: true, release_go_allowed: false };
  const audit = { schema: "donggrol.toss_evidence_build_execution_audit.v1", lifecycle_revision: "APR-029", part_id: "P2", source_fingerprint: sourceFingerprint, staging_path: part.staging_path, build_output_bytes: observedBuildBytes, evidence_only_max_bytes: EVIDENCE_ONLY_MAX_BYTES, final_ait_90_mib_gate_applied: false, manifest: facts.manifest, runtime_asset_closure: facts.runtimeClosure, runtime_asset_target_tree: facts.runtimeTree, size_closure: facts.sizeClosure, technical_only: true, evidence_only: true, score_contribution: 0, bundle_eligible: false, release_go_allowed: false };
  const base = { part, manifest, runtimeClosure, runtimeTree, observedRuntimeTree, sizeClosure, audit, facts, observedBuildBytes };
  if (validateDocuments(base).length) throw new Error("binder positive self-test failed");
  const mutations = [
    ["production_ad", (value) => { value.manifest.ad_configuration_mode = "production"; }, "technical_manifest_mode_mismatch"],
    ["source_drift", (value) => { value.manifest.source_fingerprint = "f".repeat(64); }, "technical_manifest_source_mismatch"],
    ["false_go", (value) => { value.manifest.release_go_allowed = true; }, "technical_manifest_false_go"],
    ["oversize", (value) => { value.sizeClosure.output_bytes = EVIDENCE_ONLY_MAX_BYTES + 1; }, "size_closure_mismatch"],
    ["hash_drift", (value) => {
      value.audit.manifest = { ...value.audit.manifest, sha256: "e".repeat(64) };
    }, "execution_audit_hash_mismatch"],
    ["same_size_target_mutation", (value) => {
      value.observedRuntimeTree.rows[0].sha256 = "f".repeat(64);
    }, "runtime_tree_target_mismatch"]
  ];
  for (const [name, mutate, expected] of mutations) {
    const value = structuredClone(base);
    mutate(value);
    if (!validateDocuments(value).includes(expected)) throw new Error(`binder negative escaped:${name}`);
  }
  console.log(`[apr029-toss-evidence-bind] self-test PASS negatives=${mutations.length} human=false releaseGo=false`);
}

const args = parseArgs(process.argv.slice(2));
if (args.selfTest) {
  selfTest();
  process.exit(0);
}
if (!["P2", "P3", "P4"].includes(args.partId)) throw new Error("--part must be P2, P3, or P4");
if (!["G", "E"].includes(args.evidenceRoot)) throw new Error("--evidence-root must be G or E");
if (args.apply && !args.confirm) throw new Error("--confirm-bind is required with --apply");

const contract = JSON.parse(fs.readFileSync(contractPath, "utf8"));
const registry = JSON.parse(fs.readFileSync(registryPath, "utf8"));
const part = contract.parts.find((row) => row.part_id === args.partId);
if (!part || contract.lifecycle_revision !== "APR-029") throw new Error("APR-029 evidence contract missing or stale");
if (part.evidence_only_max_bytes !== EVIDENCE_ONLY_MAX_BYTES || part.final_ait_90_mib_gate_applied !== false) throw new Error("evidence size contract drift");

const releasedParts = PART_IDS.slice(0, PART_IDS.indexOf(args.partId) + 1);
const buildContract = resolveTossBuildContract({ TOSS_BUILD_PURPOSE: "evidence_only", TOSS_AD_MODE: "test", TOSS_RELEASE_PARTS: releasedParts.join(",") });
const sourceAuthority = await assertCurrentTossEvidenceSourceAuthority(root, registry, buildContract, part.source_fingerprint);
const expectedFingerprint = sourceAuthority.sourceFingerprint;
const expectedStaging = expectedTossTechnicalOutRoot(buildContract, expectedFingerprint);
if (part.source_fingerprint !== expectedFingerprint || path.resolve(part.staging_path) !== expectedStaging) throw new Error("current source or staging fingerprint drift");

const manifestPath = path.join(part.staging_path, "runtime-content", "toss-technical-build-manifest.json");
const runtimeClosurePath = path.join(part.staging_path, "runtime-content", "toss-runtime-asset-closure.json");
const runtimeTreePath = path.join(part.staging_path, "runtime-content", "toss-runtime-asset-target-tree.json");
const sizeClosurePath = path.resolve(part.size_closure_path);
const auditPath = path.resolve(part.execution_audit_path);
for (const filePath of [manifestPath, runtimeClosurePath, runtimeTreePath, sizeClosurePath, auditPath]) {
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) throw new Error(`source evidence file missing:${filePath}`);
}

const facts = {
  manifest: fileFact(manifestPath),
  runtimeClosure: fileFact(runtimeClosurePath),
  runtimeTree: fileFact(runtimeTreePath),
  sizeClosure: fileFact(sizeClosurePath),
  executionAudit: fileFact(auditPath)
};
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const runtimeClosure = JSON.parse(fs.readFileSync(runtimeClosurePath, "utf8"));
const runtimeTree = JSON.parse(fs.readFileSync(runtimeTreePath, "utf8"));
const observedRuntimeTree = await rehashRuntimeAssetTargetTree(part.staging_path, runtimeClosure, runtimeTree);
const sizeClosure = JSON.parse(fs.readFileSync(sizeClosurePath, "utf8"));
const audit = JSON.parse(fs.readFileSync(auditPath, "utf8"));
const observedBuildBytes = directoryBytes(part.staging_path);
const errors = validateDocuments({ part, manifest, runtimeClosure, runtimeTree, observedRuntimeTree, sizeClosure, audit, facts, observedBuildBytes });
if (errors.length) throw new Error(`evidence source validation failed:${errors.join("|")}`);

const selectedRoot = args.evidenceRoot === "G" ? reportsRoot : largeEvidenceRoot;
const attemptId = `${String(audit.generated_at).replace(/[-:.]/gu, "").replace("Z", "Z")}-${facts.manifest.sha256.slice(0, 12)}`;
const destination = path.join(selectedRoot, "APR029", "toss-evidence-builds", args.partId, part.source_fingerprint, attemptId);
if (fs.existsSync(destination)) throw new Error(`evidence binding destination must be fresh:${destination}`);

const plan = {
  schema: "donggrol.toss_evidence_build_binding_plan.v1",
  generated_at: new Date().toISOString(),
  part_id: args.partId,
  source_fingerprint: part.source_fingerprint,
  source_staging_path: path.resolve(part.staging_path),
  destination,
  evidence_root: args.evidenceRoot,
  source_facts: facts,
  technical_only: true,
  human_evidence_created: false,
  score_contribution: 0,
  bundle_eligible: false,
  release_go_allowed: false,
  apply_requested: args.apply
};
if (!args.apply) {
  console.log(JSON.stringify(plan, null, 2));
  process.exit(0);
}

fs.mkdirSync(destination, { recursive: true });
const copies = [
  [manifestPath, "toss-technical-build-manifest.json"],
  [runtimeClosurePath, "toss-runtime-asset-closure.json"],
  [runtimeTreePath, "toss-runtime-asset-target-tree.json"],
  [sizeClosurePath, "toss-evidence-build-size-closure.json"],
  [auditPath, "toss-evidence-build-execution-audit.json"]
].map(([source, name]) => {
  const target = path.join(destination, name);
  fs.copyFileSync(source, target, fs.constants.COPYFILE_EXCL);
  const sourceFact = fileFact(source);
  const targetFact = fileFact(target);
  if (sourceFact.bytes !== targetFact.bytes || sourceFact.sha256 !== targetFact.sha256) throw new Error(`bound evidence copy mismatch:${name}`);
  return { name, source: sourceFact, target: targetFact };
});
const copiedManifest = copies.find((row) => row.name === "toss-technical-build-manifest.json").target;
const capturedAt = audit.generated_at;
const manifestAssetId = `toss_build_manifest_${args.partId.toLowerCase()}_${copiedManifest.sha256.slice(0, 12)}`;
const fragment = {
  schema: "donggrol.accountable_evidence_asset_fragment.v1",
  generated_at: new Date().toISOString(),
  part_id: args.partId,
  evidence_assets: copies.map((row) => ({
    asset_id: row.name === "toss-technical-build-manifest.json"
      ? manifestAssetId
      : `toss_build_${path.basename(row.name, ".json").replaceAll("-", "_")}_${row.target.sha256.slice(0, 12)}`,
    absolute_path: row.target.path,
    sha256: row.target.sha256,
    bytes: row.target.bytes,
    media_type: "application/json",
    captured_at: capturedAt,
    lane_ids: ["physical_device"]
  })),
  technical_build: {
    purpose: "evidence_only",
    source_fingerprint: part.source_fingerprint,
    manifest_evidence_asset_id: manifestAssetId
  },
  human_observation_fields_populated: false,
  score_contribution: 0,
  release_go_allowed: false
};
const binding = {
  ...plan,
  apply_requested: true,
  applied: true,
  copies,
  evidence_fragment_path: path.join(destination, "accountable-evidence-assets.fragment.json"),
  human_evidence_created: false,
  release_go_allowed: false
};
fs.writeFileSync(path.join(destination, "accountable-evidence-assets.fragment.json"), `${JSON.stringify(fragment, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
fs.writeFileSync(path.join(destination, "binding.json"), `${JSON.stringify(binding, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
console.log(`[apr029-toss-evidence-bind] part=${args.partId} files=${copies.length} root=${args.evidenceRoot} human=false releaseGo=false destination=${destination}`);
