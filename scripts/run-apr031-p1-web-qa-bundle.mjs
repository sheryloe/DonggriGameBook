import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import archiver from "archiver";
import yauzl from "yauzl";
import {
  buildCompletionRegistry,
  bundleRootFor,
  comparableRegistry,
} from "./lib/wave12-part-completion-seals.mjs";
import {
  assertCurrentTossEvidenceSourceAuthority,
  expectedTossEvidenceSourceFingerprint,
  expectedTossTechnicalOutRoot,
  rehashRuntimeAssetTargetTree,
  resolveTossBuildContract,
} from "../apps/toss/toss-build-contract.mjs";

const root = process.cwd();
const registryPath = path.join(root, "docs", "ops", "PART1_4_COMPLETION_SEALS.json");
const maxBundleBytes = 90 * 1024 * 1024;

function parseArgs(argv) {
  const args = { mode: "plan", confirm: false, selfTest: null };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--plan") args.mode = "plan";
    else if (token === "--apply") args.mode = "apply";
    else if (token === "--confirm-p1-web-qa-bundle") args.confirm = true;
    else if (token === "--self-test") {
      args.mode = "self-test";
      args.selfTest = argv[++index] ?? "all";
    } else throw new Error(`Unknown argument: ${token}`);
  }
  return args;
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/u, ""));
}

function sha256Bytes(bytes) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

function sha256File(file) {
  return sha256Bytes(fs.readFileSync(file));
}

function inside(parent, candidate) {
  const relative = path.relative(path.resolve(parent), path.resolve(candidate));
  return relative !== "" && relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

function gateErrors(registry, currentMatches, bundleRoot, outputRoot, zipPath, auditPath, journalPath, pathExists = fs.existsSync) {
  const errors = [];
  const seal = registry?.seals?.find((row) => row.part_id === "P1");
  if (registry?.schema !== "donggrol.part_completion_seal_registry.v1") errors.push("registry_schema_invalid");
  if (currentMatches !== true) errors.push("registry_not_current");
  if (!registry?.bundle_generation_allowed_parts?.includes("P1")) errors.push("p1_not_bundle_generation_allowed");
  if (seal?.seal_state !== "bundle_eligible"
    || seal?.go_status !== "NO_GO"
    || seal?.bundle_path !== null
    || seal?.bundle_hash !== null
    || seal?.bundle_bytes !== 0
    || JSON.stringify(seal?.blockers) !== JSON.stringify(["web_qa_bundle_pending"])) {
    errors.push("p1_not_exact_bundle_eligible_state");
  }
  if (!inside(bundleRoot, outputRoot) || !inside(bundleRoot, zipPath)) errors.push("bundle_path_outside_fingerprint_root");
  if (!/^[a-f0-9]{64}$/u.test(String(seal?.source_fingerprint?.sha256 ?? ""))) errors.push("seal_source_fingerprint_invalid");
  for (const [id, artifact] of [["output", outputRoot], ["zip", zipPath], ["audit", auditPath], ["journal", journalPath]]) {
    if (pathExists(artifact)) errors.push(`fresh_${id}_already_exists`);
  }
  return errors;
}

function currentContext() {
  if (!fs.existsSync(registryPath)) throw new Error("completion_seal_registry_missing");
  const registry = readJson(registryPath);
  const current = buildCompletionRegistry(root, { previousRegistry: registry });
  const currentMatches = JSON.stringify(comparableRegistry(registry)) === JSON.stringify(comparableRegistry(current));
  const seal = registry.seals?.find((row) => row.part_id === "P1");
  const sealSourceFingerprint = String(seal?.source_fingerprint?.sha256 ?? "");
  const buildContract = resolveTossBuildContract({
    TOSS_BUILD_PURPOSE: "part_qa_bundle",
    TOSS_AD_MODE: "test",
    TOSS_RELEASE_PARTS: "P1",
  });
  const evidenceProjectionSha256 = expectedTossEvidenceSourceFingerprint(current, buildContract);
  const bundleRoot = bundleRootFor("P1", sealSourceFingerprint);
  const outputRoot = expectedTossTechnicalOutRoot(buildContract, sealSourceFingerprint);
  const zipPath = path.join(bundleRoot, "p1-web-qa-bundle.zip");
  const auditPath = path.join(outputRoot, "runtime-content", "p1-web-qa-bundle-execution-audit.json");
  const journalPath = path.join(bundleRoot, "p1-web-qa-bundle.journal.jsonl");
  const errors = gateErrors(registry, currentMatches, bundleRoot, outputRoot, zipPath, auditPath, journalPath);
  return {
    registry, current, currentMatches, seal, sealSourceFingerprint, evidenceProjectionSha256,
    bundleRoot, buildContract, outputRoot, zipPath, auditPath, journalPath, errors,
  };
}

function appendJournal(file, stage, detail = {}) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, `${JSON.stringify({ at: new Date().toISOString(), stage, ...detail })}\n`, "utf8");
}

function walkFiles(directory, relativeRoot = directory) {
  const rows = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`bundle_symlink_forbidden:${absolute}`);
    if (entry.isDirectory()) rows.push(...walkFiles(absolute, relativeRoot));
    else if (entry.isFile()) {
      const bytes = fs.readFileSync(absolute);
      rows.push({
        path: path.relative(relativeRoot, absolute).replaceAll(path.sep, "/"),
        bytes: bytes.byteLength,
        sha256: sha256Bytes(bytes),
      });
    } else throw new Error(`bundle_unknown_entry_type:${absolute}`);
  }
  return rows.sort((left, right) => left.path.localeCompare(right.path));
}

function validateBuiltTree(context) {
  const manifestPath = path.join(context.outputRoot, "runtime-content", "toss-technical-build-manifest.json");
  const closurePath = path.join(context.outputRoot, "runtime-content", "toss-runtime-asset-closure.json");
  const treePath = path.join(context.outputRoot, "runtime-content", "toss-runtime-asset-target-tree.json");
  for (const file of [manifestPath, closurePath, treePath]) {
    if (!fs.existsSync(file) || !fs.statSync(file).isFile()) throw new Error(`p1_web_qa_build_evidence_missing:${file}`);
  }
  const manifest = readJson(manifestPath);
  const closure = readJson(closurePath);
  const tree = readJson(treePath);
  if (manifest.release_kind !== "part-qa-technical-build"
    || manifest.technical_only !== true
    || manifest.evidence_only !== false
    || manifest.bundle_eligible !== false
    || manifest.ad_configuration_mode !== "test"
    || manifest.score_delta_from_ads !== 0
    || manifest.source_fingerprint !== context.sealSourceFingerprint
    || manifest.seal_source_fingerprint !== context.sealSourceFingerprint
    || manifest.evidence_projection_sha256 !== context.evidenceProjectionSha256
    || JSON.stringify(manifest.allowed_parts) !== JSON.stringify(["P1"])) {
    throw new Error("p1_web_qa_build_manifest_contract_mismatch");
  }
  if (closure.schema !== "donggrol.toss_runtime_asset_closure.v2"
    || JSON.stringify(closure.allowed_parts) !== JSON.stringify(["P1"])) {
    throw new Error("p1_web_qa_runtime_closure_contract_mismatch");
  }
  return { manifestPath, closurePath, treePath, manifest, closure, tree };
}

function validateP1ReleaseMedia(context, closure) {
  const closureByPath = new Map((closure.rows ?? []).map((row) => [row.path, row]));
  const lyria = readJson(path.join(root, "Music Making", "P1", "manifest.json"));
  const selectedBgm = [];
  if (lyria.human_state?.accepted_slot_count !== 8 || lyria.human_state?.full_length_listening_complete !== true) {
    throw new Error("p1_web_qa_lyria_human_state_incomplete");
  }
  for (const runtimeId of Array.from({ length: 8 }, (_, index) => `bgm${String(index + 1).padStart(2, "0")}`)) {
    const slot = (lyria.slots ?? []).find((row) => row.runtime_id === runtimeId);
    const master = slot?.selected_master;
    const publicPath = String(master?.repo_file ?? "").replace(/^public\//u, "");
    const absolute = path.resolve(root, "public", ...publicPath.split("/"));
    if (!master || !publicPath || !inside(path.join(root, "public"), absolute) || !fs.existsSync(absolute)) {
      throw new Error(`p1_web_qa_bgm_master_missing:${runtimeId}`);
    }
    const bytes = fs.readFileSync(absolute);
    const closureRow = closureByPath.get(`/${publicPath}`);
    if (bytes.byteLength !== master.bytes || sha256Bytes(bytes) !== master.sha256
      || closureRow?.bytes !== master.bytes || closureRow?.sha256 !== master.sha256) {
      throw new Error(`p1_web_qa_bgm_master_hash_mismatch:${runtimeId}`);
    }
    selectedBgm.push({ runtime_id: runtimeId, path: `/${publicPath}`, bytes: master.bytes, sha256: master.sha256 });
  }

  const voice = readJson(path.join(root, "public", "runtime-content", "voice-profiles.json"));
  const anchors = (voice.anchors ?? []).filter((row) => row.part_id === "P1");
  if (anchors.length !== 14) throw new Error(`p1_web_qa_voice_anchor_count:${anchors.length}/14`);
  const selectedVoice = anchors.map((row) => {
    const publicPath = String(row.runtime_path ?? "").replace(/^\/+/, "");
    const absolute = path.resolve(root, "public", ...publicPath.split("/"));
    if (row.generated !== true || row.human_listening_approved !== true || row.casting_approved !== true || row.release_approved !== true
      || !publicPath || !inside(path.join(root, "public"), absolute) || !fs.existsSync(absolute)) {
      throw new Error(`p1_web_qa_voice_not_approved:${row.anchor_id ?? "unknown"}`);
    }
    const bytes = fs.readFileSync(absolute);
    const observedSha256 = sha256Bytes(bytes);
    const closureRow = closureByPath.get(`/${publicPath}`);
    if (row.technical_file?.bytes !== bytes.byteLength || row.technical_file?.sha256 !== observedSha256
      || closureRow?.bytes !== bytes.byteLength || closureRow?.sha256 !== observedSha256) {
      throw new Error(`p1_web_qa_voice_hash_mismatch:${row.anchor_id ?? "unknown"}`);
    }
    return { anchor_id: row.anchor_id, path: `/${publicPath}`, bytes: bytes.byteLength, sha256: observedSha256 };
  });
  return { selected_bgm: selectedBgm, selected_voice: selectedVoice };
}

async function createZip(sourceRoot, zipPath) {
  await new Promise((resolvePromise, reject) => {
    const output = fs.createWriteStream(zipPath, { flags: "wx" });
    const archive = archiver("zip", { zlib: { level: 9 } });
    output.once("close", resolvePromise);
    output.once("error", reject);
    archive.once("warning", reject);
    archive.once("error", reject);
    archive.pipe(output);
    archive.directory(sourceRoot, false);
    archive.finalize().catch(reject);
  });
}

function assertSafeArchiveName(name, directory = false) {
  const candidate = directory ? name.replace(/\/+$/u, "") : name;
  const segments = candidate.split("/");
  if (!candidate || name.includes("\\") || name.startsWith("/") || /^[A-Za-z]:/u.test(name)
    || segments.some((segment) => !segment || segment === "." || segment === "..")) {
    throw new Error(`p1_web_qa_zip_entry_path_invalid:${name}`);
  }
  return candidate;
}

async function validateZipArchive(zipPath, expectedTree) {
  const expected = new Map(expectedTree.map((row) => [row.path, row]));
  const seen = new Set();
  return new Promise((resolvePromise, rejectPromise) => {
    yauzl.open(zipPath, { lazyEntries: true, decodeStrings: true, validateEntrySizes: true, strictFileNames: true }, (openError, zip) => {
      if (openError) return rejectPromise(openError);
      let settled = false;
      const fail = (error) => {
        if (settled) return;
        settled = true;
        try { zip.close(); } catch { /* best effort close */ }
        rejectPromise(error instanceof Error ? error : new Error(String(error)));
      };
      zip.on("error", fail);
      zip.on("entry", (entry) => {
        try {
          const isDirectory = entry.fileName.endsWith("/");
          const entryName = assertSafeArchiveName(entry.fileName, isDirectory);
          if (isDirectory) {
            zip.readEntry();
            return;
          }
          if (seen.has(entryName)) throw new Error(`p1_web_qa_zip_duplicate_entry:${entryName}`);
          if ((entry.generalPurposeBitFlag & 1) !== 0) throw new Error(`p1_web_qa_zip_encrypted_entry:${entryName}`);
          const unixMode = (entry.externalFileAttributes >>> 16) & 0xffff;
          if ((unixMode & 0xf000) === 0xa000) throw new Error(`p1_web_qa_zip_symlink_entry:${entryName}`);
          const expectedRow = expected.get(entryName);
          if (!expectedRow || entry.uncompressedSize !== expectedRow.bytes) throw new Error(`p1_web_qa_zip_tree_mismatch:${entryName}`);
          seen.add(entryName);
          zip.openReadStream(entry, (streamError, stream) => {
            if (streamError) return fail(streamError);
            const hash = crypto.createHash("sha256");
            let bytes = 0;
            stream.on("data", (chunk) => { bytes += chunk.byteLength; hash.update(chunk); });
            stream.on("error", fail);
            stream.on("end", () => {
              if (bytes !== expectedRow.bytes || hash.digest("hex") !== expectedRow.sha256) {
                fail(new Error(`p1_web_qa_zip_entry_hash_mismatch:${entryName}`));
                return;
              }
              zip.readEntry();
            });
          });
        } catch (error) {
          fail(error);
        }
      });
      zip.on("end", () => {
        if (settled) return;
        const missing = [...expected.keys()].filter((name) => !seen.has(name));
        if (missing.length > 0) return fail(new Error(`p1_web_qa_zip_entries_missing:${missing.slice(0, 5).join(",")}`));
        settled = true;
        resolvePromise({ files: seen.size, bytes: expectedTree.reduce((sum, row) => sum + row.bytes, 0) });
      });
      zip.readEntry();
    });
  });
}

function runSelfTest(name) {
  const baseSeal = {
    part_id: "P1", seal_state: "bundle_eligible", go_status: "NO_GO",
    bundle_path: null, bundle_hash: null, bundle_bytes: 0,
    blockers: ["web_qa_bundle_pending"], source_fingerprint: { sha256: "a".repeat(64) },
  };
  const registry = { schema: "donggrol.part_completion_seal_registry.v1", bundle_generation_allowed_parts: ["P1"], seals: [baseSeal] };
  const bundleRoot = `F:\\DonggriPlatform_Asset\\staging\\DonggrolGameBook\\qa-bundles\\P1\\${"a".repeat(64)}`;
  const outputRoot = path.join(bundleRoot, "toss-web");
  const zipPath = path.join(bundleRoot, "p1-web-qa-bundle.zip");
  const auditPath = path.join(outputRoot, "runtime-content", "audit.json");
  const journalPath = path.join(bundleRoot, "journal.jsonl");
  const cases = {
    eligible: [registry, true, () => false, true],
    draft: [{ ...registry, bundle_generation_allowed_parts: [], seals: [{ ...baseSeal, seal_state: "draft", blockers: ["human_evidence_pending"] }] }, true, () => false, false],
    forged_blocker: [{ ...registry, seals: [{ ...baseSeal, blockers: [] }] }, true, () => false, false],
    stale_registry: [registry, false, () => false, false],
    existing_artifact: [registry, true, (candidate) => candidate === zipPath, false],
  };
  const selected = name === "all" ? Object.entries(cases) : [[name, cases[name]]];
  if (selected.some(([, value]) => !value)) throw new Error(`unknown_self_test:${name}`);
  const results = selected.map(([id, [candidate, currentMatches, pathExists, expectedEligible]]) => {
    const errors = gateErrors(candidate, currentMatches, bundleRoot, outputRoot, zipPath, auditPath, journalPath, pathExists);
    return { id, expected_eligible: expectedEligible, observed_eligible: errors.length === 0, errors, pass: (errors.length === 0) === expectedEligible };
  });
  const unsafeNames = ["../escape", "/absolute", "C:/drive", "dir\\file", "dir//file"];
  const archiveNamePass = unsafeNames.every((candidate) => {
    try { assertSafeArchiveName(candidate); return false; } catch { return true; }
  }) && assertSafeArchiveName("runtime-content/manifest.json") === "runtime-content/manifest.json";
  results.push({ id: "archive_entry_contract", pass: archiveNamePass });
  const pass = results.every((row) => row.pass);
  console.log(JSON.stringify({ schema: "donggrol.apr031.p1_web_qa_bundle_self_test.v2", pass, results, release_go_allowed: false }, null, 2));
  process.exit(pass ? 0 : 1);
}

function plan() {
  const context = currentContext();
  console.log(JSON.stringify({
    schema: "donggrol.apr031.p1_web_qa_bundle_plan.v2",
    generated_at: new Date().toISOString(), mutation_performed: false,
    eligible: context.errors.length === 0, seal_state: context.seal?.seal_state ?? null,
    seal_source_fingerprint: context.sealSourceFingerprint || null,
    evidence_projection_sha256: context.evidenceProjectionSha256,
    output_root: context.outputRoot, bundle_path: context.zipPath,
    blockers: context.errors.length > 0 ? context.errors : [],
    current_release_blockers: context.seal?.blockers ?? [], release_go_allowed: false,
  }, null, 2));
}

async function applyBundle(args) {
  if (args.confirm !== true) throw new Error("--confirm-p1-web-qa-bundle is required with --apply");
  const context = currentContext();
  if (context.errors.length > 0) throw new Error(`p1_web_qa_bundle_failed_closed:${context.errors.join("|")}`);
  fs.mkdirSync(context.bundleRoot, { recursive: true });
  appendJournal(context.journalPath, "gate_passed", {
    seal_source_fingerprint: context.sealSourceFingerprint,
    evidence_projection_sha256: context.evidenceProjectionSha256,
  });

  const environment = {
    ...process.env,
    TOSS_BUILD_PURPOSE: "part_qa_bundle", TOSS_AD_MODE: "test", TOSS_RELEASE_PARTS: "P1",
    TOSS_SEAL_SOURCE_FINGERPRINT: context.sealSourceFingerprint,
    TOSS_EVIDENCE_PROJECTION_SHA256: context.evidenceProjectionSha256,
    TOSS_TECHNICAL_OUT_DIR: context.outputRoot,
    TOSS_COMPLETION_SEAL_REGISTRY_PATH: registryPath,
    TOSS_ENFORCE_90_MIB: "1",
  };
  const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
  const result = spawnSync(npmCommand, ["run", "build", "--workspace", "@donggrol/toss"], {
    cwd: root, env: environment, encoding: "utf8", windowsHide: true, stdio: "inherit",
  });
  if (result.status !== 0) throw new Error(`p1_web_qa_build_failed:${result.status}`);
  appendJournal(context.journalPath, "web_build_complete");

  await assertCurrentTossEvidenceSourceAuthority(root, context.registry, context.buildContract, context.evidenceProjectionSha256);
  const built = validateBuiltTree(context);
  await rehashRuntimeAssetTargetTree(context.outputRoot, built.closure, built.tree);
  const releaseMedia = validateP1ReleaseMedia(context, built.closure);
  const payloadTree = walkFiles(context.outputRoot);
  const bundleManifestPath = path.join(context.outputRoot, "runtime-content", "p1-web-qa-bundle-manifest.json");
  const bundleManifest = {
    schema: "donggrol.apr031.p1_web_qa_bundle_manifest.v2", generated_at: new Date().toISOString(), part_id: "P1",
    seal_source_fingerprint: context.sealSourceFingerprint,
    evidence_projection_sha256: context.evidenceProjectionSha256,
    preseal_completion_registry_sha256: sha256File(registryPath),
    build_manifest_sha256: sha256File(built.manifestPath),
    runtime_closure_sha256: sha256File(built.closurePath), runtime_target_tree_sha256: sha256File(built.treePath),
    selected_bgm: releaseMedia.selected_bgm, selected_voice: releaseMedia.selected_voice,
    payload_files_excluding_contract_documents: payloadTree,
    test_ad_only: true, deployed: false, staged_ait_created: false, release_go_allowed: false,
  };
  fs.writeFileSync(bundleManifestPath, `${JSON.stringify(bundleManifest, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
  const treeBeforeAudit = walkFiles(context.outputRoot);
  const audit = {
    schema: "donggrol.apr031.p1_web_qa_bundle_execution_audit.v2", generated_at: new Date().toISOString(),
    part_id: "P1", state: "archive_validation_pending", seal_state_before: "bundle_eligible",
    seal_source_fingerprint: context.sealSourceFingerprint,
    evidence_projection_sha256: context.evidenceProjectionSha256,
    output_root: context.outputRoot, bundle_path: context.zipPath,
    files_before_audit: treeBeforeAudit,
    bundle_manifest_sha256: sha256File(bundleManifestPath), test_ad_only: true,
    deployed: false, staged_ait_created: false, release_go_allowed: false,
  };
  fs.writeFileSync(context.auditPath, `${JSON.stringify(audit, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
  const finalTree = walkFiles(context.outputRoot);
  await createZip(context.outputRoot, context.zipPath);
  const archiveValidation = await validateZipArchive(context.zipPath, finalTree);
  const zipBytes = fs.statSync(context.zipPath).size;
  const zipSha256 = sha256File(context.zipPath);
  if (zipBytes <= 0 || zipBytes > maxBundleBytes) throw new Error(`p1_web_qa_bundle_size_invalid:${zipBytes}/${maxBundleBytes}`);
  appendJournal(context.journalPath, "archive_validated_ready_to_seal", {
    files: archiveValidation.files, uncompressed_bytes: archiveValidation.bytes,
    zip_bytes: zipBytes, zip_sha256: zipSha256,
  });

  const sealResult = spawnSync(process.execPath, [
    "scripts/write-wave12-part-completion-seals.mjs", "--seal-bundle", "P1",
    "--bundle-path", context.zipPath, "--bundle-hash", zipSha256,
  ], { cwd: root, encoding: "utf8", windowsHide: true });
  if (sealResult.status !== 0) throw new Error(`p1_web_qa_seal_failed:${sealResult.stderr || sealResult.stdout}`);
  const sealed = readJson(registryPath).seals?.find((row) => row.part_id === "P1");
  if (sealed?.seal_state !== "sealed" || sealed?.go_status !== "GO" || sealed?.bundle_hash !== zipSha256
    || path.resolve(sealed?.bundle_path ?? "") !== path.resolve(context.zipPath)) {
    throw new Error("p1_web_qa_seal_round_trip_mismatch");
  }
  console.log(JSON.stringify({
    schema: "donggrol.apr031.p1_web_qa_bundle_result.v2", part_id: "P1",
    seal_state: sealed.seal_state, go_status: sealed.go_status,
    bundle: { path: context.zipPath, bytes: zipBytes, sha256: zipSha256, files: archiveValidation.files },
    test_ad_only: true, deployed: false, staged_ait_created: false, release_go_allowed: false,
  }, null, 2));
}

const args = parseArgs(process.argv.slice(2));
if (args.mode === "self-test") runSelfTest(args.selfTest);
else if (args.mode === "plan") plan();
else if (args.mode === "apply") await applyBundle(args);
else throw new Error(`unsupported_mode:${args.mode}`);
