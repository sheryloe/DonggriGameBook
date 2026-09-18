import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const mode = process.argv.includes("--apply") ? "apply" : process.argv.includes("--check") ? "check" : null;
if (!mode) throw new Error("Use --check or --apply");

const expectedBefore = {
  "apps/toss/toss-build-contract.mjs": "36fd418caba83257a499ff5c85f9cdf7c692637c8713b55906b6a292917aa98f",
  "scripts/write-apr029-toss-evidence-build-contract.mjs": "44c0ea7b4e7c48b18f9ad4a2003872aefa523dc7cb266d03f76596af4f0517b3",
  "scripts/audit-apr029-toss-evidence-build-contract.mjs": "37e6c1e39a56dd1fe1ac9d659e064aed2d26cd9fa3e52b9d22e54d3cebd33b6b",
  "scripts/run-apr029-toss-evidence-build.mjs": "29d093ed89d306fd02a2c3cb9ac674bb02435c364ae1656093aedfbb56470a50",
  "scripts/bind-apr029-toss-evidence-build.mjs": "351441c0fcf03b49b9ff64bc2baf7aaaf14c8d2771810a51f3ac9ab099730e4d"
};

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function replaceOnce(source, before, after, label) {
  const first = source.indexOf(before);
  if (first < 0) throw new Error(label + ":before_missing");
  if (source.indexOf(before, first + before.length) >= 0) throw new Error(label + ":before_not_unique");
  return source.slice(0, first) + after + source.slice(first + before.length);
}

function replaceRangeOnce(source, start, end, replacement, label) {
  const startIndex = source.indexOf(start);
  if (startIndex < 0) throw new Error(label + ":start_missing");
  if (source.indexOf(start, startIndex + start.length) >= 0) throw new Error(label + ":start_not_unique");
  const endIndex = source.indexOf(end, startIndex + start.length);
  if (endIndex < 0) throw new Error(label + ":end_missing");
  return source.slice(0, startIndex) + replacement + source.slice(endIndex);
}

function transformBuildContract(source) {
  source = replaceOnce(
    source,
    'import { cp, mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";',
    'import { cp, lstat, mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";',
    "contract:fs-import"
  );
  source = replaceOnce(
    source,
    'import { dirname, join, relative, resolve, sep } from "node:path";',
    'import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";',
    "contract:path-import"
  );
  source = replaceOnce(
    source,
    'export const TOSS_TECHNICAL_BUILD_MANIFEST_SCHEMA = "donggrol.toss_technical_build_manifest.v1";',
    'export const TOSS_TECHNICAL_BUILD_MANIFEST_SCHEMA = "donggrol.toss_technical_build_manifest.v1";\nexport const TOSS_RUNTIME_ASSET_TARGET_TREE_SCHEMA = "donggrol.toss_runtime_asset_target_tree.v1";',
    "contract:tree-schema"
  );
  source = replaceOnce(
    source,
    "export function expectedTossEvidenceSourceFingerprint(registry, contract) {",
    "export function tossEvidenceSourceProjection(registry, contract) {",
    "contract:projection-name"
  );
  source = replaceOnce(
    source,
    "  const projection = contract.releasedParts.map((partId) => {",
    "  return contract.releasedParts.map((partId) => {",
    "contract:projection-return"
  );
  source = replaceOnce(
    source,
    '  });\n  return createHash("sha256").update(JSON.stringify(projection)).digest("hex");\n}\n\nexport function validateTossEvidenceBuildAuthority',
    `  });
}

export function expectedTossEvidenceSourceFingerprint(registry, contract) {
  const projection = tossEvidenceSourceProjection(registry, contract);
  return createHash("sha256").update(JSON.stringify(projection)).digest("hex");
}

function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, stableValue(value[key])]));
  }
  return value;
}

function sameStableValue(left, right) {
  return JSON.stringify(stableValue(left)) === JSON.stringify(stableValue(right));
}

export function currentTossEvidenceSourceDrift(registry, currentRegistry, contract) {
  const errors = [];
  if (registry?.schema !== "donggrol.part_completion_seal_registry.v1") return ["stored_registry_schema_invalid"];
  if (currentRegistry?.schema !== "donggrol.part_completion_seal_registry.v1") return ["current_registry_schema_invalid"];
  for (const partId of contract.releasedParts) {
    const storedSeal = registry.seals?.find((row) => row.part_id === partId);
    const currentSeal = currentRegistry.seals?.find((row) => row.part_id === partId);
    if (!storedSeal || !currentSeal) {
      errors.push(partId + ":seal_missing");
      continue;
    }
    for (const field of ["source_fingerprint", "manifest_hashes", "automatic_qa_hash"]) {
      if (!sameStableValue(storedSeal[field], currentSeal[field])) errors.push(partId + ":" + field);
    }
  }
  return errors;
}

export async function recomputeCurrentTossEvidenceSourceAuthority(workspaceRoot, registry, contract) {
  const { buildDraftRegistry } = await import("../../scripts/lib/wave12-part-completion-seals.mjs");
  const currentRegistry = buildDraftRegistry(workspaceRoot);
  return {
    currentRegistry,
    sourceFingerprint: expectedTossEvidenceSourceFingerprint(currentRegistry, contract),
    drift: currentTossEvidenceSourceDrift(registry, currentRegistry, contract)
  };
}

export async function assertCurrentTossEvidenceSourceAuthority(
  workspaceRoot,
  registry,
  contract,
  expectedFingerprint = null
) {
  const authority = await recomputeCurrentTossEvidenceSourceAuthority(workspaceRoot, registry, contract);
  if (authority.drift.length > 0) {
    throw new Error("toss_completion_seal_current_source_drift:" + authority.drift.join(","));
  }
  if (expectedFingerprint !== null && expectedFingerprint !== authority.sourceFingerprint) {
    throw new Error("toss_current_source_fingerprint_mismatch");
  }
  return authority;
}

export function validateTossEvidenceBuildAuthority`,
    "contract:current-source-authority"
  );
  source = replaceOnce(
    source,
    '  const sourceFingerprint = String(environment.TOSS_SOURCE_FINGERPRINT ?? "").trim().toLowerCase();\n  return validateTossTechnicalBundleAuthority(registry, contract, sourceFingerprint);',
    `  const sourceFingerprint = String(environment.TOSS_SOURCE_FINGERPRINT ?? "").trim().toLowerCase();
  await assertCurrentTossEvidenceSourceAuthority(
    workspaceRoot,
    registry,
    contract,
    sourceFingerprint
  );
  return validateTossTechnicalBundleAuthority(registry, contract, sourceFingerprint);`,
    "contract:build-authority"
  );

  const copyStart = "export async function copyRuntimeAssetClosure(workspaceRoot, outRoot, releasedParts, options = {}) {";
  const copyIndex = source.indexOf(copyStart);
  if (copyIndex < 0 || source.indexOf(copyStart, copyIndex + copyStart.length) >= 0) {
    throw new Error("contract:copy-tail-boundary");
  }
  const replacement = `function runtimeAssetTargetPath(outRoot, rowPath) {
  const publicPath = String(rowPath ?? "").replace(/^\\/+/, "");
  const segments = publicPath.split("/");
  if (!publicPath || segments.some((segment) => !segment || segment === "." || segment === "..")) {
    throw new Error("toss_runtime_asset_target_path_invalid:" + rowPath);
  }
  const root = resolve(outRoot);
  const targetPath = resolve(root, ...segments);
  const relativePath = relative(root, targetPath);
  if (relativePath === "" || relativePath === ".." || relativePath.startsWith(".." + sep) || isAbsolute(relativePath)) {
    throw new Error("toss_runtime_asset_target_outside_outdir:" + publicPath);
  }
  return targetPath;
}

function assertRuntimeAssetClosureShape(closure) {
  if (closure?.schema !== "donggrol.toss_runtime_asset_closure.v2"
    || !Array.isArray(closure.allowed_parts)
    || !Array.isArray(closure.rows)
    || closure.files !== closure.rows.length
    || closure.bytes !== closure.rows.reduce((sum, row) => sum + Number(row.bytes ?? 0), 0)) {
    throw new Error("toss_runtime_asset_closure_shape_invalid");
  }
}

export async function describeRuntimeAssetTargetTree(outRoot, closure) {
  assertRuntimeAssetClosureShape(closure);
  const rows = [];
  for (const row of closure.rows) {
    const targetPath = runtimeAssetTargetPath(outRoot, row.path);
    if (!existsSync(targetPath)) throw new Error("toss_runtime_asset_target_missing:" + row.path);
    const info = await lstat(targetPath);
    if (info.isSymbolicLink() || !info.isFile()) {
      throw new Error("toss_runtime_asset_target_not_plain_file:" + row.path);
    }
    rows.push({ path: row.path, bytes: info.size, sha256: await sha256(targetPath) });
  }
  return {
    schema: TOSS_RUNTIME_ASSET_TARGET_TREE_SCHEMA,
    allowed_parts: closure.allowed_parts,
    source_closure_sha256: sha256Text(serializedJson(closure)),
    files: rows.length,
    bytes: rows.reduce((sum, row) => sum + row.bytes, 0),
    rows
  };
}

export function validateRuntimeAssetTargetTree(closure, targetTree) {
  assertRuntimeAssetClosureShape(closure);
  if (targetTree?.schema !== TOSS_RUNTIME_ASSET_TARGET_TREE_SCHEMA
    || !sameStableValue(targetTree.allowed_parts, closure.allowed_parts)
    || targetTree.source_closure_sha256 !== sha256Text(serializedJson(closure))
    || targetTree.files !== closure.files
    || targetTree.bytes !== closure.bytes
    || !Array.isArray(targetTree.rows)
    || targetTree.rows.length !== closure.rows.length) {
    throw new Error("toss_runtime_asset_target_tree_contract_mismatch");
  }
  for (let index = 0; index < closure.rows.length; index += 1) {
    const sourceRow = closure.rows[index];
    const targetRow = targetTree.rows[index];
    if (targetRow?.path !== sourceRow.path
      || targetRow?.bytes !== sourceRow.bytes
      || targetRow?.sha256 !== sourceRow.sha256) {
      throw new Error("toss_runtime_asset_target_tree_row_mismatch:" + sourceRow.path);
    }
  }
  return true;
}

export async function rehashRuntimeAssetTargetTree(outRoot, closure, targetTreeManifest = null) {
  const observed = await describeRuntimeAssetTargetTree(outRoot, closure);
  validateRuntimeAssetTargetTree(closure, observed);
  if (targetTreeManifest !== null && !sameStableValue(targetTreeManifest, observed)) {
    throw new Error("toss_runtime_asset_target_tree_manifest_mismatch");
  }
  return observed;
}

export async function copyRuntimeAssetClosure(workspaceRoot, outRoot, releasedParts, options = {}) {
  const publicRoot = resolve(workspaceRoot, "public");
  const closure = await describeRuntimeAssetClosure(workspaceRoot, releasedParts, options);
  for (const row of closure.rows) {
    const publicPath = row.path.slice(1);
    const sourcePath = resolve(publicRoot, ...publicPath.split("/"));
    const targetPath = runtimeAssetTargetPath(outRoot, row.path);
    const sourceInfo = await stat(sourcePath);
    const sourceSha256 = await sha256(sourcePath);
    if (!sourceInfo.isFile() || sourceInfo.size !== row.bytes || sourceSha256 !== row.sha256) {
      throw new Error("toss_runtime_asset_source_drift_during_copy:" + row.path);
    }
    await mkdir(dirname(targetPath), { recursive: true });
    await cp(sourcePath, targetPath, { force: true });
    const targetInfo = await lstat(targetPath);
    const targetSha256 = targetInfo.isFile() && !targetInfo.isSymbolicLink()
      ? await sha256(targetPath)
      : null;
    if (!targetInfo.isFile()
      || targetInfo.isSymbolicLink()
      || targetInfo.size !== row.bytes
      || targetSha256 !== row.sha256) {
      throw new Error("toss_runtime_asset_copy_verification_failed:" + row.path);
    }
  }

  const manifestRoot = resolve(outRoot, "runtime-content");
  await mkdir(manifestRoot, { recursive: true });
  const closureText = serializedJson(closure);
  await writeFile(resolve(manifestRoot, "toss-runtime-asset-closure.json"), closureText, "utf8");
  const targetTree = await rehashRuntimeAssetTargetTree(outRoot, closure);
  await writeFile(
    resolve(manifestRoot, "toss-runtime-asset-target-tree.json"),
    serializedJson(targetTree),
    "utf8"
  );
  return closure;
}
`;
  return source.slice(0, copyIndex) + replacement;
}

function transformWriter(source) {
  source = replaceOnce(
    source,
    "  expectedTossEvidenceSourceFingerprint,",
    "  recomputeCurrentTossEvidenceSourceAuthority,",
    "writer:authority-import"
  );
  source = replaceOnce(
    source,
    "  const sourceFingerprint = expectedTossEvidenceSourceFingerprint(registry, contract);",
    "  const sourceAuthority = await recomputeCurrentTossEvidenceSourceAuthority(root, registry, contract);\n  const sourceFingerprint = sourceAuthority.sourceFingerprint;",
    "writer:current-fingerprint"
  );
  source = replaceOnce(
    source,
    "  try {\n    validateTossTechnicalBundleAuthority(registry, contract, sourceFingerprint);",
    "  try {\n    if (sourceAuthority.drift.length > 0) {\n      throw new Error(\"toss_completion_seal_current_source_drift:\" + sourceAuthority.drift.join(\",\"));\n    }\n    validateTossTechnicalBundleAuthority(registry, contract, sourceFingerprint);",
    "writer:fail-closed-drift"
  );
  return source;
}

function transformAudit(source) {
  source = replaceOnce(
    source,
    `  PART_IDS,
  expectedTossEvidenceSourceFingerprint,
  expectedTossTechnicalOutRoot,
  resolveTossBuildContract,
  validateTossTechnicalBundleAuthority`,
    `  PART_IDS,
  describeRuntimeAssetClosure,
  expectedTossTechnicalOutRoot,
  recomputeCurrentTossEvidenceSourceAuthority,
  resolveTossBuildContract,
  validateRuntimeAssetTargetTree,
  validateTossTechnicalBundleAuthority`,
    "audit:imports"
  );
  source = replaceOnce(
    source,
    'const noWrite = process.argv.includes("--no-write");',
    `const noWrite = process.argv.includes("--no-write");

if (mutation === "--self-test-source-projection") {
  const seal = registry.seals?.find((row) => row.part_id === "P2");
  if (!seal?.source_fingerprint?.files?.[0]) throw new Error("source projection self-test fixture missing");
  seal.source_fingerprint.files[0].sha256 = "f".repeat(64);
}

if (mutation === "--self-test-target-tree-same-size") {
  const closure = {
    schema: "donggrol.toss_runtime_asset_closure.v2",
    allowed_parts: ["P1"],
    files: 1,
    bytes: 4,
    rows: [{ path: "/generated/images/test.png", bytes: 4, sha256: "a".repeat(64) }]
  };
  const tree = {
    schema: "donggrol.toss_runtime_asset_target_tree.v1",
    allowed_parts: ["P1"],
    source_closure_sha256: crypto.createHash("sha256").update(JSON.stringify(closure, null, 2) + "\\n").digest("hex"),
    files: 1,
    bytes: 4,
    rows: [{ path: "/generated/images/test.png", bytes: 4, sha256: "b".repeat(64) }]
  };
  try {
    validateRuntimeAssetTargetTree(closure, tree);
  } catch (error) {
    if (!String(error.message).startsWith("toss_runtime_asset_target_tree_row_mismatch:")) throw error;
    console.log("[toss-evidence-build-audit] APR-029 negative detected target-tree-same-size");
    process.exit(0);
  }
  throw new Error("--self-test-target-tree-same-size escaped APR-029 evidence-build validation");
}`,
    "audit:self-tests"
  );
  source = replaceOnce(
    source,
    'import fs from "node:fs";',
    'import crypto from "node:crypto";\nimport fs from "node:fs";',
    "audit:crypto"
  );
  const loop = `const partResults = [];
for (const row of report.parts) {
  const releasedParts = PART_IDS.slice(0, PART_IDS.indexOf(row.part_id) + 1);
  const buildContract = resolveTossBuildContract({
    TOSS_BUILD_PURPOSE: "evidence_only",
    TOSS_AD_MODE: "test",
    TOSS_RELEASE_PARTS: releasedParts.join(",")
  });
  const sourceAuthority = await recomputeCurrentTossEvidenceSourceAuthority(root, registry, buildContract);
  const fingerprint = sourceAuthority.sourceFingerprint;
  const expectedPath = expectedTossTechnicalOutRoot(buildContract, fingerprint);
  const expectedExecutionAuditPath = path.join(path.dirname(expectedPath), "toss-evidence-build-execution-audit.json");
  const expectedSizeClosurePath = path.join(expectedPath, "runtime-content", "toss-evidence-build-size-closure.json");
  let authorityPass = false;
  try {
    if (sourceAuthority.drift.length > 0) {
      throw new Error("toss_completion_seal_current_source_drift:" + sourceAuthority.drift.join(","));
    }
    validateTossTechnicalBundleAuthority(registry, buildContract, fingerprint);
    authorityPass = true;
  } catch {
    authorityPass = false;
  }
  const audioRows = ["bgm", "sfx", "voice", "scene_voice"].flatMap((channel) =>
    (audio[channel] ?? []).filter((entry) => releasedParts.includes(entry.part_id))
  );
  const present = audioRows.filter(isTechnicalAudioPresent).length;
  let closurePreview = null;
  try {
    closurePreview = await describeRuntimeAssetClosure(root, releasedParts, { requireCompleteAudio: false });
  } catch {
    closurePreview = null;
  }
  const previewPass = closurePreview !== null
    && row.expected_runtime_asset_files === closurePreview.files
    && row.expected_runtime_asset_bytes === closurePreview.bytes
    && row.expected_runtime_asset_bytes > 0
    && row.expected_runtime_asset_bytes <= EVIDENCE_ONLY_MAX_BYTES;
  const expectedAllowed = authorityPass
    && present === audioRows.length
    && previewPass
    && !fs.existsSync(expectedPath)
    && !fs.existsSync(expectedExecutionAuditPath);
  const pass = JSON.stringify(row.released_parts) === JSON.stringify(releasedParts)
    && row.build_purpose === "evidence_only"
    && row.technical_only === true
    && row.test_ad_group_id === "ait-ad-test-banner-id"
    && row.production_ad_allowed === false
    && row.source_fingerprint === fingerprint
    && sourceAuthority.drift.length === 0
    && path.resolve(row.staging_path) === expectedPath
    && path.resolve(row.execution_audit_path) === expectedExecutionAuditPath
    && path.resolve(row.size_closure_path) === expectedSizeClosurePath
    && row.evidence_only_max_bytes === EVIDENCE_ONLY_MAX_BYTES
    && row.final_ait_90_mib_gate_applied === false
    && row.cumulative_audio_present === present
    && row.cumulative_audio_required === audioRows.length
    && previewPass
    && row.build_allowed === expectedAllowed
    && row.score_contribution === 0
    && row.bundle_eligible === false
    && row.completion_seal_contribution === false
    && row.release_go_allowed === false;
  partResults.push({
    part_id: row.part_id,
    pass,
    source_projection_current: sourceAuthority.drift.length === 0,
    source_projection_drift: sourceAuthority.drift,
    authority_pass: authorityPass,
    audio_present: present,
    audio_required: audioRows.length,
    expected_build_allowed: expectedAllowed,
    evidence_only_max_bytes: row.evidence_only_max_bytes,
    expected_runtime_asset_files: row.expected_runtime_asset_files,
    observed_runtime_asset_files: closurePreview?.files ?? 0,
    expected_runtime_asset_bytes: row.expected_runtime_asset_bytes,
    observed_runtime_asset_bytes: closurePreview?.bytes ?? 0,
    final_ait_90_mib_gate_applied: row.final_ait_90_mib_gate_applied
  });
}

`;
  source = replaceRangeOnce(
    source,
    "const partResults = report.parts.map((row) => {",
    "const expectedState =",
    loop,
    "audit:part-loop"
  );
  source = replaceOnce(
    source,
    '  { id: "TOSS-EVIDENCE-007", pass: isTechnicalAudioPresent({ generated: true, technical_file: { state: "present_unreviewed", bytes: 45, sha256: "a".repeat(64) } }) && !isTechnicalAudioPresent({ generated: true, technical_file: { state: "unknown", bytes: 45, sha256: "a".repeat(64) } }), detail: "present_unreviewed is technical presence while unknown states fail closed" }',
    '  { id: "TOSS-EVIDENCE-007", pass: isTechnicalAudioPresent({ generated: true, technical_file: { state: "present_unreviewed", bytes: 45, sha256: "a".repeat(64) } }) && !isTechnicalAudioPresent({ generated: true, technical_file: { state: "unknown", bytes: 45, sha256: "a".repeat(64) } }), detail: "present_unreviewed is technical presence while unknown states fail closed" },\n  { id: "TOSS-EVIDENCE-008", pass: partResults.every((row) => row.source_projection_current && row.expected_runtime_asset_files === row.observed_runtime_asset_files && row.expected_runtime_asset_bytes === row.observed_runtime_asset_bytes), detail: "current source projections and runtime closure bytes are independently recomputed and exact" }',
    "audit:currentness-check"
  );
  return source;
}

function transformRunner(source) {
  source = replaceOnce(
    source,
    'import { spawnSync } from "node:child_process";',
    `import { spawnSync } from "node:child_process";
import {
  assertCurrentTossEvidenceSourceAuthority,
  rehashRuntimeAssetTargetTree,
  resolveTossBuildContract
} from "../apps/toss/toss-build-contract.mjs";`,
    "runner:imports"
  );
  source = replaceOnce(
    source,
    'if (part.evidence_only_max_bytes !== EVIDENCE_ONLY_MAX_BYTES || part.final_ait_90_mib_gate_applied !== false) {',
    `const registry = JSON.parse(fs.readFileSync(path.join(root, part.completion_registry_path), "utf8"));
const buildContract = resolveTossBuildContract({
  TOSS_BUILD_PURPOSE: "evidence_only",
  TOSS_AD_MODE: "test",
  TOSS_RELEASE_PARTS: part.released_parts.join(",")
});
await assertCurrentTossEvidenceSourceAuthority(root, registry, buildContract, part.source_fingerprint);
if (part.evidence_only_max_bytes !== EVIDENCE_ONLY_MAX_BYTES || part.final_ait_90_mib_gate_applied !== false) {`,
    "runner:source-preflight"
  );
  source = replaceOnce(
    source,
    'if (result.status !== 0) throw new Error(`evidence_build_process_failed:${result.status}`);',
    'if (result.status !== 0) throw new Error(`evidence_build_process_failed:${result.status}`);\nawait assertCurrentTossEvidenceSourceAuthority(root, registry, buildContract, part.source_fingerprint);',
    "runner:source-postflight"
  );
  source = replaceOnce(
    source,
    'const runtimeClosurePath = path.join(part.staging_path, "runtime-content", "toss-runtime-asset-closure.json");',
    'const runtimeClosurePath = path.join(part.staging_path, "runtime-content", "toss-runtime-asset-closure.json");\nconst runtimeTreePath = path.join(part.staging_path, "runtime-content", "toss-runtime-asset-target-tree.json");',
    "runner:tree-path"
  );
  source = replaceOnce(
    source,
    'if (!fs.existsSync(runtimeClosurePath)) throw new Error("evidence_build_runtime_closure_missing");',
    'if (!fs.existsSync(runtimeClosurePath)) throw new Error("evidence_build_runtime_closure_missing");\nif (!fs.existsSync(runtimeTreePath)) throw new Error("evidence_build_runtime_target_tree_missing");',
    "runner:tree-exists"
  );
  source = replaceOnce(
    source,
    'const runtimeClosure = JSON.parse(fs.readFileSync(runtimeClosurePath, "utf8"));',
    'const runtimeClosure = JSON.parse(fs.readFileSync(runtimeClosurePath, "utf8"));\nconst runtimeTree = JSON.parse(fs.readFileSync(runtimeTreePath, "utf8"));',
    "runner:tree-read"
  );
  source = replaceOnce(
    source,
    '  || runtimeClosure.files <= 0\n  || runtimeClosure.bytes <= 0) {',
    '  || runtimeClosure.files <= 0\n  || runtimeClosure.bytes <= 0\n  || runtimeClosure.files !== part.expected_runtime_asset_files\n  || runtimeClosure.bytes !== part.expected_runtime_asset_bytes) {',
    "runner:closure-exact"
  );
  source = replaceOnce(
    source,
    '  throw new Error("evidence_build_runtime_closure_contract_mismatch");\n}\n\nconst beforeSizeClosureBytes',
    '  throw new Error("evidence_build_runtime_closure_contract_mismatch");\n}\nawait rehashRuntimeAssetTargetTree(part.staging_path, runtimeClosure, runtimeTree);\n\nconst beforeSizeClosureBytes',
    "runner:tree-rehash"
  );
  source = replaceOnce(
    source,
    'const runtimeClosureFact = fileFact(runtimeClosurePath);',
    'const runtimeClosureFact = fileFact(runtimeClosurePath);\nconst runtimeTreeFact = fileFact(runtimeTreePath);',
    "runner:tree-fact"
  );
  source = replaceOnce(
    source,
    '  runtime_asset_closure: runtimeClosureFact,',
    '  runtime_asset_closure: runtimeClosureFact,\n  runtime_asset_target_tree: runtimeTreeFact,',
    "runner:audit-tree"
  );
  return source;
}

function transformBinder(source) {
  source = replaceOnce(
    source,
    `  PART_IDS,
  expectedTossEvidenceSourceFingerprint,
  expectedTossTechnicalOutRoot,
  resolveTossBuildContract`,
    `  PART_IDS,
  assertCurrentTossEvidenceSourceAuthority,
  expectedTossTechnicalOutRoot,
  rehashRuntimeAssetTargetTree,
  resolveTossBuildContract,
  validateRuntimeAssetTargetTree`,
    "binder:imports"
  );
  source = replaceOnce(
    source,
    "  const { part, manifest, runtimeClosure, sizeClosure, audit, facts, observedBuildBytes } = input;",
    "  const { part, manifest, runtimeClosure, runtimeTree, observedRuntimeTree, sizeClosure, audit, facts, observedBuildBytes } = input;",
    "binder:input"
  );
  source = replaceOnce(
    source,
    '    || runtimeClosure.bytes <= 0) errors.push("runtime_closure_mismatch");',
    `    || runtimeClosure.bytes <= 0
    || runtimeClosure.files !== part.expected_runtime_asset_files
    || runtimeClosure.bytes !== part.expected_runtime_asset_bytes) errors.push("runtime_closure_mismatch");
  try {
    validateRuntimeAssetTargetTree(runtimeClosure, runtimeTree);
  } catch {
    errors.push("runtime_tree_manifest_mismatch");
  }
  if (JSON.stringify(runtimeTree) !== JSON.stringify(observedRuntimeTree)) {
    errors.push("runtime_tree_target_mismatch");
  }`,
    "binder:tree-validation"
  );
  source = replaceOnce(
    source,
    '    || !sameFact(audit.runtime_asset_closure, facts.runtimeClosure)\n    || !sameFact(audit.size_closure, facts.sizeClosure))',
    '    || !sameFact(audit.runtime_asset_closure, facts.runtimeClosure)\n    || !sameFact(audit.runtime_asset_target_tree, facts.runtimeTree)\n    || !sameFact(audit.size_closure, facts.sizeClosure))',
    "binder:audit-tree-fact"
  );
  source = replaceOnce(
    source,
    '    evidence_only_max_bytes: EVIDENCE_ONLY_MAX_BYTES\n  };',
    '    evidence_only_max_bytes: EVIDENCE_ONLY_MAX_BYTES,\n    expected_runtime_asset_files: 1,\n    expected_runtime_asset_bytes: 4\n  };',
    "binder:self-part"
  );
  source = replaceOnce(
    source,
    "    sizeClosure: { path:",
    '    runtimeTree: { path: `${part.staging_path}\\runtime-content\\toss-runtime-asset-target-tree.json`, bytes: 250, sha256: "e".repeat(64) },\n    sizeClosure: { path:',
    "binder:self-facts"
  );
  source = replaceOnce(
    source,
    '  const runtimeClosure = { schema: "donggrol.toss_runtime_asset_closure.v2", allowed_parts: part.released_parts, files: 2, bytes: 9_000 };',
    `  const runtimeClosure = {
    schema: "donggrol.toss_runtime_asset_closure.v2",
    allowed_parts: part.released_parts,
    files: 1,
    bytes: 4,
    rows: [{ path: "/generated/images/test.png", bytes: 4, sha256: "1".repeat(64) }]
  };
  const runtimeTree = {
    schema: "donggrol.toss_runtime_asset_target_tree.v1",
    allowed_parts: part.released_parts,
    source_closure_sha256: sha256Bytes(Buffer.from(JSON.stringify(runtimeClosure, null, 2) + "\\n")),
    files: 1,
    bytes: 4,
    rows: structuredClone(runtimeClosure.rows)
  };
  const observedRuntimeTree = structuredClone(runtimeTree);`,
    "binder:self-tree"
  );
  source = replaceOnce(
    source,
    'runtime_asset_closure: facts.runtimeClosure, size_closure:',
    'runtime_asset_closure: facts.runtimeClosure, runtime_asset_target_tree: facts.runtimeTree, size_closure:',
    "binder:self-audit-tree"
  );
  source = replaceOnce(
    source,
    "  const base = { part, manifest, runtimeClosure, sizeClosure, audit, facts, observedBuildBytes };",
    "  const base = { part, manifest, runtimeClosure, runtimeTree, observedRuntimeTree, sizeClosure, audit, facts, observedBuildBytes };",
    "binder:self-base"
  );
  source = replaceOnce(
    source,
    '    ["hash_drift", (value) => {\n      value.audit.manifest = { ...value.audit.manifest, sha256: "e".repeat(64) };\n    }, "execution_audit_hash_mismatch"]',
    '    ["hash_drift", (value) => {\n      value.audit.manifest = { ...value.audit.manifest, sha256: "e".repeat(64) };\n    }, "execution_audit_hash_mismatch"],\n    ["same_size_target_mutation", (value) => {\n      value.observedRuntimeTree.rows[0].sha256 = "f".repeat(64);\n    }, "runtime_tree_target_mismatch"]',
    "binder:self-same-size"
  );
  source = replaceOnce(
    source,
    'const expectedFingerprint = expectedTossEvidenceSourceFingerprint(registry, buildContract);\nconst expectedStaging',
    'const sourceAuthority = await assertCurrentTossEvidenceSourceAuthority(root, registry, buildContract, part.source_fingerprint);\nconst expectedFingerprint = sourceAuthority.sourceFingerprint;\nconst expectedStaging',
    "binder:source-authority"
  );
  source = replaceOnce(
    source,
    'const runtimeClosurePath = path.join(part.staging_path, "runtime-content", "toss-runtime-asset-closure.json");',
    'const runtimeClosurePath = path.join(part.staging_path, "runtime-content", "toss-runtime-asset-closure.json");\nconst runtimeTreePath = path.join(part.staging_path, "runtime-content", "toss-runtime-asset-target-tree.json");',
    "binder:tree-path"
  );
  source = replaceOnce(
    source,
    "for (const filePath of [manifestPath, runtimeClosurePath, sizeClosurePath, auditPath]) {",
    "for (const filePath of [manifestPath, runtimeClosurePath, runtimeTreePath, sizeClosurePath, auditPath]) {",
    "binder:tree-required"
  );
  source = replaceOnce(
    source,
    '  runtimeClosure: fileFact(runtimeClosurePath),\n  sizeClosure:',
    '  runtimeClosure: fileFact(runtimeClosurePath),\n  runtimeTree: fileFact(runtimeTreePath),\n  sizeClosure:',
    "binder:tree-fact"
  );
  source = replaceOnce(
    source,
    'const runtimeClosure = JSON.parse(fs.readFileSync(runtimeClosurePath, "utf8"));\nconst sizeClosure',
    'const runtimeClosure = JSON.parse(fs.readFileSync(runtimeClosurePath, "utf8"));\nconst runtimeTree = JSON.parse(fs.readFileSync(runtimeTreePath, "utf8"));\nconst observedRuntimeTree = await rehashRuntimeAssetTargetTree(part.staging_path, runtimeClosure, runtimeTree);\nconst sizeClosure',
    "binder:tree-rehash"
  );
  source = replaceOnce(
    source,
    "const errors = validateDocuments({ part, manifest, runtimeClosure, sizeClosure, audit, facts, observedBuildBytes });",
    "const errors = validateDocuments({ part, manifest, runtimeClosure, runtimeTree, observedRuntimeTree, sizeClosure, audit, facts, observedBuildBytes });",
    "binder:validate-input"
  );
  source = replaceOnce(
    source,
    '  [runtimeClosurePath, "toss-runtime-asset-closure.json"],\n  [sizeClosurePath,',
    '  [runtimeClosurePath, "toss-runtime-asset-closure.json"],\n  [runtimeTreePath, "toss-runtime-asset-target-tree.json"],\n  [sizeClosurePath,',
    "binder:copy-tree"
  );
  return source;
}

const transforms = {
  "apps/toss/toss-build-contract.mjs": transformBuildContract,
  "scripts/write-apr029-toss-evidence-build-contract.mjs": transformWriter,
  "scripts/audit-apr029-toss-evidence-build-contract.mjs": transformAudit,
  "scripts/run-apr029-toss-evidence-build.mjs": transformRunner,
  "scripts/bind-apr029-toss-evidence-build.mjs": transformBinder
};

const results = [];
for (const [relativePath, transform] of Object.entries(transforms)) {
  const absolutePath = path.join(root, ...relativePath.split("/"));
  const original = fs.readFileSync(absolutePath);
  const beforeSha256 = sha256(original);
  if (beforeSha256 !== expectedBefore[relativePath]) {
    throw new Error(relativePath + ":before_sha256_drift:" + beforeSha256);
  }
  const originalText = original.toString("utf8");
  const newline = originalText.includes("\r\n") ? "\r\n" : "\n";
  const normalized = originalText.replace(/\r\n/gu, "\n");
  const transformed = transform(normalized);
  if (transformed === normalized) throw new Error(relativePath + ":no_change");
  const outputText = newline === "\r\n" ? transformed.replace(/\n/gu, "\r\n") : transformed;
  const output = Buffer.from(outputText, "utf8");
  if (mode === "apply") fs.writeFileSync(absolutePath, output);
  results.push({ path: relativePath, before_sha256: beforeSha256, after_sha256: sha256(output), bytes: output.byteLength });
}

console.log(JSON.stringify({ schema: "donggrol.apr029_toss_source_target_hardening_apply.v1", mode, files: results }, null, 2));
