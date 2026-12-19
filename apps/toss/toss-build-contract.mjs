import { createHash } from "node:crypto";
import { cp, lstat, mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";

export const TOSS_TECHNICAL_BUILD_MANIFEST_SCHEMA = "donggrol.toss_technical_build_manifest.v1";
export const TOSS_RUNTIME_ASSET_TARGET_TREE_SCHEMA = "donggrol.toss_runtime_asset_target_tree.v1";
export const TOSS_TEST_BANNER_ID = "ait-ad-test-banner-id";
export const PART_IDS = ["P1", "P2", "P3", "P4"];
export const TOSS_QA_STAGING_ROOT = resolve(
  "F:\\DonggriPlatform_Asset\\staging\\DonggrolGameBook\\qa-bundles"
);
export const TOSS_EVIDENCE_STAGING_ROOT = resolve(
  "F:\\DonggriPlatform_Asset\\staging\\DonggrolGameBook\\evidence-builds"
);

const PART_CHAPTER_IDS = {
  P1: ["CH01", "CH02", "CH03", "CH04", "CH05"],
  P2: ["CH06", "CH07", "CH08", "CH09", "CH10"],
  P3: ["CH11", "CH12", "CH13", "CH14", "CH15"],
  P4: ["CH16", "CH17", "CH18", "CH19", "CH20"]
};

export function resolveTossBuildContract(environment = process.env) {
  const adMode = String(environment.TOSS_AD_MODE ?? "test").trim().toLowerCase();
  const productionAdGroupId = String(environment.TOSS_BANNER_AD_GROUP_ID ?? "").trim();
  const buildPurpose = String(environment.TOSS_BUILD_PURPOSE ?? "part_qa_bundle").trim().toLowerCase();
  const evidenceOnly = buildPurpose === "evidence_only";
  if (!["part_qa_bundle", "evidence_only"].includes(buildPurpose)) {
    throw new Error(`toss_build_purpose_invalid:${buildPurpose}`);
  }
  if (!new Set(["disabled", "test", "production"]).has(adMode)) {
    throw new Error(`toss_ad_mode_invalid:${adMode}`);
  }
  if (adMode === "production" && !productionAdGroupId) {
    throw new Error("toss_production_ad_group_id_missing");
  }
  if (adMode === "production" && productionAdGroupId === TOSS_TEST_BANNER_ID) {
    throw new Error("toss_production_ad_group_id_is_test");
  }
  if (evidenceOnly && adMode !== "test") {
    throw new Error("toss_evidence_build_requires_test_ad");
  }

  const rawParts = String(environment.TOSS_RELEASE_PARTS ?? "P1")
    .split(",")
    .map((part) => part.trim().toUpperCase())
    .filter(Boolean);
  if (rawParts.length === 0 || new Set(rawParts).size !== rawParts.length) {
    throw new Error("toss_release_parts_empty_or_duplicate");
  }
  if (rawParts.some((part) => !PART_IDS.includes(part))) {
    throw new Error(`toss_release_part_unknown:${rawParts.join(",")}`);
  }
  const expected = PART_IDS.slice(0, rawParts.length);
  if (rawParts.some((part, index) => part !== expected[index])) {
    throw new Error(`toss_release_parts_not_cumulative:${rawParts.join(",")}`);
  }

  return {
    schema: TOSS_TECHNICAL_BUILD_MANIFEST_SCHEMA,
    releasedParts: rawParts,
    adMode,
    adGroupId: adMode === "test" ? TOSS_TEST_BANNER_ID : productionAdGroupId,
    buildPurpose,
    evidenceOnly,
    requiresReleaseManifest: adMode === "production"
  };
}

function sameWindowsPath(left, right) {
  return resolve(left).toLowerCase() === resolve(right).toLowerCase();
}

export function expectedTossTechnicalOutRoot(contract, sourceFingerprint) {
  const lastPartId = contract.releasedParts.at(-1);
  if (!lastPartId) throw new Error("toss_technical_build_has_no_released_part");
  const stagingRoot = contract.evidenceOnly ? TOSS_EVIDENCE_STAGING_ROOT : TOSS_QA_STAGING_ROOT;
  return resolve(stagingRoot, lastPartId, sourceFingerprint, "toss-web");
}

export function resolveTossTechnicalOutRoot(
  contract,
  environment = process.env,
  pathExists = existsSync
) {
  const variableName = contract.evidenceOnly
    ? "TOSS_EVIDENCE_PROJECTION_SHA256"
    : "TOSS_SEAL_SOURCE_FINGERPRINT";
  const sourceFingerprint = String(environment[variableName] ?? "").trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/u.test(sourceFingerprint)) {
    throw new Error(`toss_build_fingerprint_missing_or_invalid:${variableName}`);
  }

  const requested = String(environment.TOSS_TECHNICAL_OUT_DIR ?? "").trim();
  if (!requested) throw new Error("toss_technical_out_dir_required");
  const expected = expectedTossTechnicalOutRoot(contract, sourceFingerprint);
  if (!sameWindowsPath(requested, expected)) {
    throw new Error(`toss_technical_out_dir_outside_fresh_staging_contract:${requested}`);
  }
  if (pathExists(expected)) {
    throw new Error(`toss_technical_out_dir_must_not_exist:${expected}`);
  }
  return expected;
}

export function tossEvidenceSourceProjection(registry, contract) {
  if (registry?.schema !== "donggrol.part_completion_seal_registry.v1") {
    throw new Error("toss_completion_seal_registry_schema_invalid");
  }
  return contract.releasedParts.map((partId) => {
    const seal = registry.seals?.find((row) => row.part_id === partId);
    if (!seal) throw new Error(`toss_completion_seal_missing:${partId}`);
    return {
      part_id: partId,
      source_fingerprint_sha256: seal.source_fingerprint?.sha256 ?? null,
      manifest_hashes: seal.manifest_hashes ?? null,
      automatic_qa_hash: seal.automatic_qa_hash ?? null
    };
  });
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

export function validateTossEvidenceBuildAuthority(registry, contract, sourceFingerprint) {
  if (contract.evidenceOnly !== true || contract.adMode !== "test" || contract.adGroupId !== TOSS_TEST_BANNER_ID) {
    throw new Error("toss_evidence_build_contract_invalid");
  }
  const expectedFingerprint = expectedTossEvidenceSourceFingerprint(registry, contract);
  if (sourceFingerprint !== expectedFingerprint) throw new Error("toss_evidence_source_fingerprint_mismatch");
  const currentPartId = contract.releasedParts.at(-1);
  const currentSeal = registry.seals?.find((seal) => seal.part_id === currentPartId);
  if (currentSeal?.seal_state !== "draft"
    || currentSeal?.go_status !== "NO_GO"
    || currentSeal.bundle_path !== null
    || currentSeal.bundle_hash !== null
    || currentSeal.bundle_bytes !== 0) {
    throw new Error(`toss_evidence_build_requires_draft_no_go:${currentPartId}`);
  }
  return currentSeal;
}

export function validateTossTechnicalBundleAuthority(registry, contract, sourceFingerprint) {
  if (registry?.schema !== "donggrol.part_completion_seal_registry.v1") {
    throw new Error("toss_completion_seal_registry_schema_invalid");
  }
  if (contract.evidenceOnly === true) return validateTossEvidenceBuildAuthority(registry, contract, sourceFingerprint);
  const currentPartId = contract.releasedParts.at(-1);
  const currentSeal = registry.seals?.find((seal) => seal.part_id === currentPartId);
  if (!currentSeal) throw new Error(`toss_completion_seal_missing:${currentPartId}`);
  if (!registry.bundle_generation_allowed_parts?.includes(currentPartId)) {
    throw new Error(`toss_completion_seal_not_bundle_eligible:${currentPartId}`);
  }
  if (
    currentSeal.seal_state !== "bundle_eligible"
    || currentSeal.go_status !== "NO_GO"
    || currentSeal.bundle_path !== null
    || currentSeal.bundle_hash !== null
    || currentSeal.bundle_bytes !== 0
    || currentSeal.blockers?.length !== 1
    || currentSeal.blockers[0] !== "web_qa_bundle_pending"
  ) {
    throw new Error(`toss_completion_seal_state_invalid:${currentPartId}`);
  }
  if (currentSeal.source_fingerprint?.sha256 !== sourceFingerprint) {
    throw new Error(`toss_completion_seal_fingerprint_mismatch:${currentPartId}`);
  }

  for (const priorPartId of contract.releasedParts.slice(0, -1)) {
    const priorSeal = registry.seals?.find((seal) => seal.part_id === priorPartId);
    if (priorSeal?.seal_state !== "sealed" || priorSeal?.go_status !== "GO") {
      throw new Error(`toss_prior_part_not_sealed:${priorPartId}`);
    }
  }
  return currentSeal;
}

export async function assertTossTechnicalBundleAuthority(
  workspaceRoot,
  contract,
  environment = process.env
) {
  const expectedRegistryPath = resolve(workspaceRoot, "docs/ops/PART1_4_COMPLETION_SEALS.json");
  const requestedRegistryPath = String(environment.TOSS_COMPLETION_SEAL_REGISTRY_PATH ?? "").trim();
  if (!requestedRegistryPath || !sameWindowsPath(requestedRegistryPath, expectedRegistryPath)) {
    throw new Error("toss_completion_seal_registry_path_not_authoritative");
  }
  const registry = JSON.parse(await readFile(expectedRegistryPath, "utf8"));
  const evidenceProjectionSha256 = String(environment.TOSS_EVIDENCE_PROJECTION_SHA256 ?? "").trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/u.test(evidenceProjectionSha256)) {
    throw new Error("toss_evidence_projection_sha256_missing_or_invalid");
  }
  await assertCurrentTossEvidenceSourceAuthority(
    workspaceRoot,
    registry,
    contract,
    evidenceProjectionSha256
  );
  if (contract.evidenceOnly) {
    return validateTossTechnicalBundleAuthority(registry, contract, evidenceProjectionSha256);
  }
  const sealSourceFingerprint = String(environment.TOSS_SEAL_SOURCE_FINGERPRINT ?? "").trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/u.test(sealSourceFingerprint)) {
    throw new Error("toss_seal_source_fingerprint_missing_or_invalid");
  }
  return validateTossTechnicalBundleAuthority(registry, contract, sealSourceFingerprint);
}

const TOSS_GENERIC_ENTRY = "/src/main.tsx";
const TOSS_PART_ENTRY = "/src/part-main.tsx";
const TOSS_PART1_ENTRY = "/src/part1-main.tsx";

function replaceExactEntry(html, sourceEntry, errorCode) {
  const sourceEntryCount = html.split(sourceEntry).length - 1;
  if (sourceEntryCount !== 1) {
    throw new Error(`${errorCode}:${sourceEntryCount}`);
  }
  return html.replace(sourceEntry, TOSS_PART1_ENTRY);
}

export function transformTossPartEntryHtml(html, partId) {
  if (partId !== "P1") return html;
  return replaceExactEntry(html, TOSS_GENERIC_ENTRY, "toss_part_entry_source_count_invalid");
}

export function transformTossDevIndexHtml(html, originalUrl = "") {
  if (!/(?:\?|&)part=P1(?:&|$)/u.test(originalUrl)) return html;
  const requestPath = originalUrl.split("?", 1)[0] ?? "";
  return /(?:^|\/)part\.html$/u.test(requestPath)
    ? replaceExactEntry(html, TOSS_PART_ENTRY, "toss_dev_part_entry_source_count_invalid")
    : transformTossPartEntryHtml(html, "P1");
}

export function tossPartEntryPlugin(partId) {
  return {
    name: `donggrol-toss-${partId.toLowerCase()}-entry`,
    transformIndexHtml: {
      order: "pre",
      handler(html) {
        return transformTossPartEntryHtml(html, partId);
      }
    }
  };
}

function assertP1OnlyRuntimeClosure(releasedParts) {
  if (releasedParts.length !== 1 || releasedParts[0] !== "P1") {
    throw new Error(
      `toss_runtime_content_closure_for_later_parts_pending:${releasedParts.join(",")}`
    );
  }
}

export function releasedChapterIds(releasedParts) {
  return releasedParts.flatMap((partId) => PART_CHAPTER_IDS[partId] ?? []);
}

function collectReferenceTokens(value, target) {
  if (typeof value === "string") {
    target.add(value);
    const normalized = value.replace(/^(?:flag|item|loot|npc|enemy|encounter):/u, "");
    if (normalized !== value) target.add(normalized);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectReferenceTokens(item, target);
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value)) {
    target.add(key);
    collectReferenceTokens(child, target);
  }
}

function valueIsExplicitlyInRelease(value, chapterIds, releasedParts) {
  if (!value || typeof value !== "object") return false;
  if (Array.isArray(value)) {
    return value.some((item) => valueIsExplicitlyInRelease(item, chapterIds, releasedParts));
  }
  if (typeof value.chapter_id === "string" && chapterIds.has(value.chapter_id)) return true;
  if (typeof value.part_id === "string" && releasedParts.has(value.part_id)) return true;
  return false;
}

function filterRegistryClosure(sourcePack, roots, chapterIds, releasedParts) {
  const registryNames = [
    "stats_registry",
    "npcs",
    "enemies",
    "items",
    "loot_tables",
    "encounter_tables"
  ];
  const references = new Set();
  collectReferenceTokens(roots, references);
  const included = Object.fromEntries(registryNames.map((name) => [name, new Set()]));

  let changed = true;
  while (changed) {
    changed = false;
    for (const registryName of registryNames) {
      const registry = sourcePack[registryName] ?? {};
      for (const [id, value] of Object.entries(registry)) {
        if (included[registryName].has(id)) continue;
        if (
          references.has(id)
          || valueIsExplicitlyInRelease(value, chapterIds, releasedParts)
        ) {
          included[registryName].add(id);
          collectReferenceTokens(value, references);
          changed = true;
        }
      }
    }
  }

  return Object.fromEntries(registryNames.map((registryName) => [
    registryName,
    Object.fromEntries(
      Object.entries(sourcePack[registryName] ?? {})
        .filter(([id]) => included[registryName].has(id))
    )
  ]));
}

export function createReleasedGameContentPack(sourcePack, releasedParts) {
  const chapterIdList = releasedChapterIds(releasedParts);
  const chapterIds = new Set(chapterIdList);
  const releasedPartSet = new Set(releasedParts);
  const chapters = Object.fromEntries(
    Object.entries(sourcePack.chapters ?? {}).filter(([chapterId]) => chapterIds.has(chapterId))
  );
  const uiFlows = Object.fromEntries(
    Object.entries(sourcePack.ui_flows ?? {}).filter(([chapterId]) => chapterIds.has(chapterId))
  );
  const registries = filterRegistryClosure(
    sourcePack,
    { chapters, ui_flows: uiFlows },
    chapterIds,
    releasedPartSet
  );
  const manifestChapterPaths = (sourcePack.manifest?.ui?.chapters ?? []).filter((path) =>
    chapterIdList.some((chapterId) => String(path).toLowerCase().includes(chapterId.toLowerCase()))
  );

  return {
    ...sourcePack,
    manifest: {
      ...sourcePack.manifest,
      ui: {
        ...sourcePack.manifest?.ui,
        chapters: manifestChapterPaths
      }
    },
    resolved_paths: {
      ...sourcePack.resolved_paths,
      ui: Object.fromEntries(
        Object.entries(sourcePack.resolved_paths?.ui ?? {})
          .filter(([chapterId]) => chapterIds.has(chapterId))
      )
    },
    chapter_order: chapterIdList,
    chapters,
    ui_flows: uiFlows,
    ...registries,
    docs: {},
    content_aliases: [],
    asset_generation_queue: []
  };
}

export function createReleasedRuntimeAssetManifest(sourceManifest, releasedParts) {
  const chapterIds = new Set(releasedChapterIds(releasedParts));
  const releasedPartSet = new Set(releasedParts);
  const mappings = (sourceManifest.mappings ?? []).filter((mapping) =>
    chapterIds.has(mapping.chapter_id)
  );
  const tasks = (sourceManifest.tasks ?? []).filter((task) =>
    chapterIds.has(task.chapter_id) || releasedPartSet.has(task.part_id)
  );
  const knownArtKeys = new Set();
  for (const mapping of mappings) {
    if (mapping.runtime_art_key) knownArtKeys.add(mapping.runtime_art_key);
    if (mapping.art_key_final) knownArtKeys.add(mapping.art_key_final);
  }

  return {
    ...sourceManifest,
    known_art_keys: [...knownArtKeys].sort(),
    mappings,
    tasks,
    content_aliases: [],
    asset_generation_queue: []
  };
}

function serializedJson(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function sha256Text(value) {
  return createHash("sha256").update(value).digest("hex");
}

export async function writeReleasedRuntimeContentClosure(workspaceRoot, outRoot, releasedParts) {
  const runtimeContentSourceRoot = resolve(workspaceRoot, "public/runtime-content");
  const targetRoot = resolve(outRoot, "runtime-content");
  const definitions = [
    {
      name: "game-content-pack.json",
      transform: createReleasedGameContentPack
    },
    {
      name: "runtime-asset-manifest.json",
      transform: createReleasedRuntimeAssetManifest
    }
  ];
  const rows = [];
  await mkdir(targetRoot, { recursive: true });

  for (const definition of definitions) {
    const sourcePath = resolve(runtimeContentSourceRoot, definition.name);
    const sourceText = await readFile(sourcePath, "utf8");
    const outputText = serializedJson(definition.transform(JSON.parse(sourceText), releasedParts));
    const targetPath = resolve(targetRoot, definition.name);
    if (relative(outRoot, targetPath).startsWith("..")) {
      throw new Error(`toss_runtime_content_target_outside_outdir:${definition.name}`);
    }
    await writeFile(targetPath, outputText, "utf8");
    rows.push({
      path: `/runtime-content/${definition.name}`,
      bytes: Buffer.byteLength(outputText),
      sha256: sha256Text(outputText),
      source_sha256: sha256Text(sourceText)
    });
  }

  const closure = {
    schema: "donggrol.toss_runtime_content_closure.v1",
    allowed_parts: releasedParts,
    chapter_ids: releasedChapterIds(releasedParts),
    files: rows.length,
    bytes: rows.reduce((sum, row) => sum + row.bytes, 0),
    rows
  };
  const manifestText = serializedJson(closure);
  await writeFile(
    resolve(targetRoot, "toss-runtime-content-closure.json"),
    manifestText,
    "utf8"
  );
  return closure;
}

async function walkFiles(root) {
  const output = [];
  async function visit(path) {
    const info = await stat(path);
    if (info.isDirectory()) {
      for (const name of await readdir(path)) await visit(join(path, name));
      return;
    }
    output.push(path);
  }
  await visit(root);
  return output;
}

function collectStaticPublicPaths(source) {
  const paths = new Set();
  const pattern = /["'`]\/(generated\/(?:images|audio)\/[^"'`?#$]+|audio\/[^"'`?#$]+)/gu;
  for (const match of source.matchAll(pattern)) {
    if (/\.(?:png|jpe?g|webp|mp3|wav|ogg)$/iu.test(match[1])) paths.add(match[1]);
  }
  return paths;
}

function collectLocalProductionKeys(value, target) {
  if (Array.isArray(value)) {
    for (const item of value) collectLocalProductionKeys(item, target);
    return;
  }
  if (!value || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value)) {
    if (key === "art_key" && typeof child === "string" && /^p1_ch0[1-5]_/u.test(child)) {
      target.add(child);
    }
    collectLocalProductionKeys(child, target);
  }
}

export function validateApprovedP1VoiceAuthority(authority, immutableIndex) {
  if (authority?.schema !== "donggrol.part1.approved_voice_manifest.v1" || !Array.isArray(authority.cues)) throw new Error("toss_p1_approved_voice_authority_invalid");
  if (immutableIndex?.schema !== "donggrol.p1_immutable_media_index.v1" || !Array.isArray(immutableIndex.rows)) throw new Error("toss_p1_voice_immutable_index_invalid");
  const paths = new Set();
  for (const cue of authority.cues) {
    if (cue?.runtimeApproved !== true || !["user-human-listening", "user-batch-approval+machine-asr"].includes(cue?.approval?.transcriptVerifiedBy) || cue?.approval?.referenceCommercialRuntimeRightsConfirmed !== true) throw new Error("toss_p1_voice_approval_or_rights_missing");
    if (!/^\/generated\/audio\/tts\/P1\/CH0[1-5]\/[A-Za-z0-9_.-]+\.mp3$/u.test(String(cue.runtimePath ?? ""))) throw new Error("toss_p1_voice_path_invalid");
    if (paths.has(cue.runtimePath) || !Number.isInteger(cue.bytes) || cue.bytes <= 0 || !/^[a-f0-9]{64}$/u.test(String(cue.sha256 ?? ""))) throw new Error("toss_p1_voice_identity_invalid");
    const matches = immutableIndex.rows.filter((row) => row.runtime_path === cue.runtimePath);
    if (matches.length !== 1 || matches[0].bytes !== cue.bytes || matches[0].sha256 !== cue.sha256 || matches[0].mime !== "audio/mpeg") throw new Error("toss_p1_voice_immutable_index_mismatch");
    paths.add(cue.runtimePath);
  }
  return authority.cues;
}

async function approvedP1VoicePaths(workspaceRoot) {
  const authority = JSON.parse(await readFile(resolve(workspaceRoot, "apps/part1/src/content/approvedVoiceManifest.json"), "utf8"));
  const immutableIndex = JSON.parse(await readFile(resolve(workspaceRoot, "packages/app-runtime/src/assets/part1ImmutableMediaIndex.json"), "utf8"));
  const cues = validateApprovedP1VoiceAuthority(authority, immutableIndex);
  for (const cue of cues) {
    const sourcePath = resolve(workspaceRoot, "public", ...cue.runtimePath.slice(1).split("/"));
    const info = await stat(sourcePath);
    if (!info.isFile() || info.size !== cue.bytes || await sha256(sourcePath) !== cue.sha256) throw new Error("toss_p1_voice_source_mismatch:" + cue.runtimePath);
  }
  return new Set(cues.map((cue) => cue.runtimePath.slice(1)));
}

export async function collectP1RuntimeAssetPaths(workspaceRoot) {
  const publicRoot = resolve(workspaceRoot, "public");
  const sourceRoot = resolve(workspaceRoot, "apps/part1/src");
  const assetManifest = JSON.parse(
    await readFile(resolve(publicRoot, "runtime-content/runtime-asset-manifest.json"), "utf8")
  );
  const contentPack = JSON.parse(
    await readFile(resolve(publicRoot, "runtime-content/game-content-pack.json"), "utf8")
  );
  const paths = new Set();
  const approvedVoicePaths = await approvedP1VoicePaths(workspaceRoot);
  for (const publicPath of approvedVoicePaths) paths.add(publicPath);
  const manifestPathByKey = new Map();

  for (const mapping of assetManifest.mappings ?? []) {
    if (/^CH0[1-5]$/u.test(String(mapping.chapter_id ?? "")) && mapping.art_key_final) {
      const filename = String(mapping.filename_target ?? "").trim() || `${mapping.art_key_final}.webp`;
      const publicPath = `generated/images/${filename}`;
      paths.add(publicPath);
      if (mapping.runtime_art_key) manifestPathByKey.set(`${mapping.chapter_id}:${mapping.runtime_art_key}`, publicPath);
      manifestPathByKey.set(`${mapping.chapter_id}:${mapping.art_key_final}`, publicPath);
    }
  }

  const overridePath = resolve(workspaceRoot, "packages/app-runtime/src/assets/runtimeArtOverrides.json");
  const overridePathByKey = new Map();
  if (existsSync(overridePath)) {
    const overrides = JSON.parse(await readFile(overridePath, "utf8"));
    for (const mapping of overrides.mappings ?? []) {
      if (!/^CH0[1-5]$/u.test(String(mapping.chapter_id ?? "")) || typeof mapping.src !== "string") continue;
      const publicPath = mapping.src.replace(/^\/+/, "");
      paths.add(publicPath);
      for (const runtimeKey of mapping.runtime_art_keys ?? []) {
        overridePathByKey.set(`${mapping.chapter_id}:${runtimeKey}`, publicPath);
      }
    }
  }

  // .json 도 훑는다: 2026-09-05 speaker-visual lane 이 버스트 경로를 EventScreen.tsx 에서
  // apps/part1/src/content/speakerVisualAuthority.json 으로 옮긴 뒤, .ts/.tsx 만 훑던 이 열거기는 버스트 10장을
  // P1 폐쇄에서 빠뜨렸다(WI-131). collectStaticPublicPaths 는 따옴표 뒤의 미디어 확장자 경로만 잡으므로 JSON 에도 안전하다.
  const sourceFiles = (await walkFiles(sourceRoot)).filter((path) => /\.(?:ts|tsx|json)$/u.test(path));
  for (const sourcePath of sourceFiles) {
    const source = await readFile(sourcePath, "utf8");
    for (const publicPath of collectStaticPublicPaths(source)) {
      if (publicPath.startsWith("generated/audio/tts/P1/") && !approvedVoicePaths.has(publicPath)) throw new Error("toss_p1_unapproved_voice_path:" + publicPath);
      paths.add(publicPath);
    }
  }

  const chapterRows = Array.isArray(contentPack.chapters)
    ? contentPack.chapters
    : Object.values(contentPack.chapters ?? {});
  const p1Chapters = chapterRows.filter((chapter) =>
    /^CH0[1-5]$/u.test(String(chapter.chapter_id ?? ""))
  );
  const localProductionKeys = new Set();
  collectLocalProductionKeys(p1Chapters, localProductionKeys);
  for (const chapter of p1Chapters) {
    for (const key of localProductionKeys) {
      const publicPath = overridePathByKey.get(`${chapter.chapter_id}:${key}`)
        ?? manifestPathByKey.get(`${chapter.chapter_id}:${key}`);
      if (publicPath) paths.add(publicPath);
    }
  }

  return [...paths].sort();
}

async function sha256(path) {
  return createHash("sha256").update(await readFile(path)).digest("hex");
}

export async function describeP1RuntimeAssetClosure(workspaceRoot, publicAssetBaseUrl = "") {
  const publicRoot = resolve(workspaceRoot, "public");
  const paths = await collectP1RuntimeAssetPaths(workspaceRoot);
  const rows = [];
  for (const publicPath of paths) {
    const sourcePath = resolve(publicRoot, ...publicPath.split("/"));
    if (!sourcePath.startsWith(`${publicRoot}${sep}`) || !existsSync(sourcePath)) {
      throw new Error(`toss_p1_runtime_asset_missing:${publicPath}`);
    }
    const info = await stat(sourcePath);
    const path = `/${publicPath}`;
    rows.push({
      path,
      url: publicAssetBaseUrl ? `${String(publicAssetBaseUrl).replace(/\/+$/u, "")}${path}` : path,
      bytes: info.size,
      sha256: await sha256(sourcePath)
    });
  }
  return {
    schema: "donggrol.toss_p1_remote_asset_closure.v2",
    base_url: publicAssetBaseUrl ? String(publicAssetBaseUrl).replace(/\/+$/u, "") : null,
    files: rows.length,
    bytes: rows.reduce((sum, row) => sum + row.bytes, 0),
    rows
  };
}

export async function copyP1RuntimeAssetClosure(workspaceRoot, outRoot, publicAssetBaseUrl) {
  if (!String(publicAssetBaseUrl ?? "").trim()) {
    throw new Error("toss_p1_public_asset_base_url_required");
  }
  const closure = await describeP1RuntimeAssetClosure(workspaceRoot, publicAssetBaseUrl);

  const manifestPath = resolve(outRoot, "runtime-content/toss-p1-asset-closure.json");
  await mkdir(dirname(manifestPath), { recursive: true });
  await writeFile(manifestPath, `${JSON.stringify(closure, null, 2)}\n`, "utf8");
  return closure;
}


function collectArtKeysForParts(value, chapterIds, target) {
  if (Array.isArray(value)) {
    for (const item of value) collectArtKeysForParts(item, chapterIds, target);
    return;
  }
  if (!value || typeof value !== "object") return;
  if (typeof value.chapter_id === "string" && !chapterIds.has(value.chapter_id)) return;
  for (const [key, child] of Object.entries(value)) {
    if (key === "art_key" && typeof child === "string") target.add(child);
    collectArtKeysForParts(child, chapterIds, target);
  }
}

export async function collectRuntimeAssetPaths(workspaceRoot, releasedParts, options = {}) {
  const publicRoot = resolve(workspaceRoot, "public");
  const chapterIds = new Set(releasedChapterIds(releasedParts));
  const partSet = new Set(releasedParts);
  const paths = new Set();
  const audioMissing = [];
  const assetManifest = JSON.parse(await readFile(resolve(publicRoot, "runtime-content/runtime-asset-manifest.json"), "utf8"));
  const contentPack = JSON.parse(await readFile(resolve(publicRoot, "runtime-content/game-content-pack.json"), "utf8"));

  for (const mapping of assetManifest.mappings ?? []) {
    if (!chapterIds.has(mapping.chapter_id) || !mapping.art_key_final) continue;
    for (const extension of ["webp", "png", "jpg", "jpeg"]) {
      const candidate = `generated/images/${mapping.art_key_final}.${extension}`;
      if (existsSync(resolve(publicRoot, ...candidate.split("/")))) paths.add(candidate);
    }
  }

  const mediaPath = resolve(publicRoot, "runtime-content/media-pack.json");
  if (existsSync(mediaPath)) {
    const media = JSON.parse(await readFile(mediaPath, "utf8"));
    for (const row of media.assets ?? []) {
      if (partSet.has(row.part_id) || chapterIds.has(row.chapter_id)) {
        const publicPath = String(row.source_path ?? "").replace(/^public\//u, "");
        if (publicPath) paths.add(publicPath);
      }
    }
  }

  const overridePath = resolve(workspaceRoot, "packages/app-runtime/src/assets/runtimeArtOverrides.json");
  if (existsSync(overridePath)) {
    const overrides = JSON.parse(await readFile(overridePath, "utf8"));
    for (const row of overrides.mappings ?? []) {
      if (chapterIds.has(row.chapter_id) && typeof row.src === "string") paths.add(row.src.replace(/^\/+/, ""));
    }
  }

  for (const partId of releasedParts) {
    const sourceRoot = resolve(workspaceRoot, `apps/part${partId.slice(1)}/src`);
    if (!existsSync(sourceRoot)) continue;
    const sourceFiles = (await walkFiles(sourceRoot)).filter((filePath) => /\.(?:ts|tsx)$/u.test(filePath));
    for (const sourcePath of sourceFiles) {
      const source = await readFile(sourcePath, "utf8");
      for (const publicPath of collectStaticPublicPaths(source)) paths.add(publicPath);
    }
  }

  const chapterRows = Array.isArray(contentPack.chapters) ? contentPack.chapters : Object.values(contentPack.chapters ?? {});
  const artKeys = new Set();
  collectArtKeysForParts(chapterRows.filter((chapter) => chapterIds.has(chapter.chapter_id)), chapterIds, artKeys);
  for (const artKey of artKeys) {
    for (const extension of ["png", "webp", "jpg", "jpeg"]) {
      const candidate = `generated/images/${artKey}.${extension}`;
      if (existsSync(resolve(publicRoot, ...candidate.split("/")))) paths.add(candidate);
    }
  }

  if (partSet.has("P1")) {
    const lyriaPath = resolve(workspaceRoot, "Music Making/P1/manifest.json");
    if (!existsSync(lyriaPath)) {
      if (options.requireCompleteAudio === true) audioMissing.push("P1:bgm_manifest");
    } else {
      const lyria = JSON.parse(await readFile(lyriaPath, "utf8"));
      const selected = (lyria.slots ?? []).map((slot) => slot.selected_master).filter(Boolean);
      if (selected.length !== 8 && options.requireCompleteAudio === true) audioMissing.push(`P1:bgm_selected:${selected.length}/8`);
      for (const master of selected) {
        const publicPath = String(master.repo_file ?? "").replace(/^public\//u, "");
        const sourcePath = resolve(publicRoot, ...publicPath.split("/"));
        const relativePath = relative(publicRoot, sourcePath);
        if (!publicPath || relativePath === ".." || relativePath.startsWith(`..${sep}`) || isAbsolute(relativePath) || !existsSync(sourcePath)) {
          if (options.requireCompleteAudio === true) audioMissing.push(`P1:bgm:${master.runtime_id ?? "unknown"}`);
          continue;
        }
        const info = await stat(sourcePath);
        const observedSha256 = info.isFile() ? await sha256(sourcePath) : null;
        if (!info.isFile() || info.size !== master.bytes || observedSha256 !== master.sha256) {
          if (options.requireCompleteAudio === true) audioMissing.push(`P1:bgm_hash:${master.runtime_id ?? "unknown"}`);
          continue;
        }
        paths.add(publicPath);
      }
    }

    const voicePath = resolve(publicRoot, "runtime-content/voice-profiles.json");
    const voice = existsSync(voicePath) ? JSON.parse(await readFile(voicePath, "utf8")) : {};
    const anchors = (voice.anchors ?? []).filter((row) => row.part_id === "P1");
    if (anchors.length !== 14 && options.requireCompleteAudio === true) audioMissing.push(`P1:voice_anchors:${anchors.length}/14`);
    for (const row of anchors) {
      const publicPath = String(row.runtime_path ?? "").replace(/^\/+/, "");
      const sourcePath = resolve(publicRoot, ...publicPath.split("/"));
      const relativePath = relative(publicRoot, sourcePath);
      const present = publicPath
        && relativePath !== ".."
        && !relativePath.startsWith(`..${sep}`)
        && !isAbsolute(relativePath)
        && existsSync(sourcePath);
      const info = present ? await stat(sourcePath) : null;
      const observedSha256 = info?.isFile() ? await sha256(sourcePath) : null;
      const valid = row.generated === true
        && info?.isFile() === true
        && row.technical_file?.bytes === info.size
        && row.technical_file?.sha256 === observedSha256;
      if (valid) paths.add(publicPath);
      else if (options.requireCompleteAudio === true) audioMissing.push(`P1:voice:${row.anchor_id ?? "unknown"}`);
    }
  }

  const audioPath = resolve(publicRoot, "runtime-content/part2-4-audio-manifest.json");
  if (existsSync(audioPath)) {
    const audio = JSON.parse(await readFile(audioPath, "utf8"));
    const selected = ["bgm", "sfx", "voice", "scene_voice"].flatMap((channel) =>
      (audio[channel] ?? []).filter((row) => partSet.has(row.part_id)).map((row) => ({ channel, ...row }))
    );
    for (const row of selected) {
      const publicPath = String(row.runtime_path ?? "").replace(/^\/+/, "");
      const sourcePath = resolve(publicRoot, ...publicPath.split("/"));
      if (row.generated === true && existsSync(sourcePath)) paths.add(publicPath);
      else if (options.requireCompleteAudio === true) audioMissing.push(`${row.channel}:${row.asset_id}`);
    }
  }
  if (audioMissing.length > 0) throw new Error(`toss_release_audio_incomplete:${audioMissing.length}:${audioMissing.slice(0, 5).join(",")}`);
  return [...paths].sort();
}

export async function describeRuntimeAssetClosure(workspaceRoot, releasedParts, options = {}) {
  const publicRoot = resolve(workspaceRoot, "public");
  const paths = await collectRuntimeAssetPaths(workspaceRoot, releasedParts, options);
  const rows = [];
  for (const publicPath of paths) {
    const sourcePath = resolve(publicRoot, ...publicPath.split("/"));
    if (!sourcePath.startsWith(`${publicRoot}${sep}`) || !existsSync(sourcePath)) {
      throw new Error(`toss_runtime_asset_missing:${publicPath}`);
    }
    const info = await stat(sourcePath);
    rows.push({ path: `/${publicPath}`, bytes: info.size, sha256: await sha256(sourcePath) });
  }
  return {
    schema: "donggrol.toss_runtime_asset_closure.v2",
    allowed_parts: releasedParts,
    files: rows.length,
    bytes: rows.reduce((sum, row) => sum + row.bytes, 0),
    rows
  };
}

function runtimeAssetTargetPath(outRoot, rowPath) {
  const publicPath = String(rowPath ?? "").replace(/^\/+/, "");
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
  if (releasedParts.length === 1 && releasedParts[0] === "P1") {
    return copyP1RuntimeAssetClosure(
      workspaceRoot,
      outRoot,
      options.publicAssetBaseUrl ?? process.env.VITE_PUBLIC_ASSET_BASE_URL
    );
  }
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
