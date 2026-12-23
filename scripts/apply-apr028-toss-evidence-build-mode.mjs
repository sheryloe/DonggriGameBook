import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
function rewrite(relativePath, transform) {
  const filePath = path.join(root, relativePath);
  const before = fs.readFileSync(filePath, "utf8");
  const after = transform(before);
  if (after === before) throw new Error(`No change produced for ${relativePath}`);
  fs.writeFileSync(filePath, after, "utf8");
  console.log(`[apr028-toss-evidence] updated ${relativePath}`);
}
function once(text, from, to, label) {
  const count = text.split(from).length - 1;
  if (count !== 1) throw new Error(`${label}: expected one match, got ${count}`);
  return text.replace(from, to);
}

rewrite("apps/toss/toss-build-contract.mjs", (source) => {
  let next = once(source,
    'export const TOSS_QA_STAGING_ROOT = resolve(\n  "F:\\\\DonggriPlatform_Asset\\\\staging\\\\DonggrolGameBook\\\\qa-bundles"\n);',
    'export const TOSS_QA_STAGING_ROOT = resolve(\n  "F:\\\\DonggriPlatform_Asset\\\\staging\\\\DonggrolGameBook\\\\qa-bundles"\n);\nexport const TOSS_EVIDENCE_STAGING_ROOT = resolve(\n  "F:\\\\DonggriPlatform_Asset\\\\staging\\\\DonggrolGameBook\\\\evidence-builds"\n);',
    "evidence staging root");
  next = once(next,
    '  const productionAdGroupId = String(environment.TOSS_BANNER_AD_GROUP_ID ?? "").trim();\n',
    '  const productionAdGroupId = String(environment.TOSS_BANNER_AD_GROUP_ID ?? "").trim();\n  const buildPurpose = String(environment.TOSS_BUILD_PURPOSE ?? "part_qa_bundle").trim().toLowerCase();\n  const evidenceOnly = buildPurpose === "evidence_only";\n  if (!["part_qa_bundle", "evidence_only"].includes(buildPurpose)) {\n    throw new Error(`toss_build_purpose_invalid:${buildPurpose}`);\n  }\n',
    "build purpose");
  next = once(next,
    '  if (adMode === "production" && productionAdGroupId === TOSS_TEST_BANNER_ID) {\n    throw new Error("toss_production_ad_group_id_is_test");\n  }\n',
    '  if (adMode === "production" && productionAdGroupId === TOSS_TEST_BANNER_ID) {\n    throw new Error("toss_production_ad_group_id_is_test");\n  }\n  if (evidenceOnly && adMode !== "test") {\n    throw new Error("toss_evidence_build_requires_test_ad");\n  }\n',
    "evidence test ad guard");
  next = once(next,
    '    adGroupId: adMode === "test" ? TOSS_TEST_BANNER_ID : productionAdGroupId,\n    requiresReleaseManifest: adMode === "production"',
    '    adGroupId: adMode === "test" ? TOSS_TEST_BANNER_ID : productionAdGroupId,\n    buildPurpose,\n    evidenceOnly,\n    requiresReleaseManifest: adMode === "production"',
    "contract purpose fields");
  next = once(next,
    '  return resolve(TOSS_QA_STAGING_ROOT, lastPartId, sourceFingerprint, "toss-web");',
    '  const stagingRoot = contract.evidenceOnly ? TOSS_EVIDENCE_STAGING_ROOT : TOSS_QA_STAGING_ROOT;\n  return resolve(stagingRoot, lastPartId, sourceFingerprint, "toss-web");',
    "purpose staging selection");
  const authorityMarker = 'export function validateTossTechnicalBundleAuthority(registry, contract, sourceFingerprint) {';
  const authorityHelpers = `export function expectedTossEvidenceSourceFingerprint(registry, contract) {
  if (registry?.schema !== "donggrol.part_completion_seal_registry.v1") {
    throw new Error("toss_completion_seal_registry_schema_invalid");
  }
  const projection = contract.releasedParts.map((partId) => {
    const seal = registry.seals?.find((row) => row.part_id === partId);
    if (!seal) throw new Error(\`toss_completion_seal_missing:\${partId}\`);
    return {
      part_id: partId,
      source_fingerprint_sha256: seal.source_fingerprint?.sha256 ?? null,
      manifest_hashes: seal.manifest_hashes ?? null,
      automatic_qa_hash: seal.automatic_qa_hash ?? null
    };
  });
  return createHash("sha256").update(JSON.stringify(projection)).digest("hex");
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
    throw new Error(\`toss_evidence_build_requires_draft_no_go:\${currentPartId}\`);
  }
  return currentSeal;
}

${authorityMarker}`;
  next = once(next, authorityMarker, authorityHelpers, "evidence authority helpers");
  next = once(next,
    '  if (registry?.schema !== "donggrol.part_completion_seal_registry.v1") {\n    throw new Error("toss_completion_seal_registry_schema_invalid");\n  }\n  const currentPartId = contract.releasedParts.at(-1);',
    '  if (registry?.schema !== "donggrol.part_completion_seal_registry.v1") {\n    throw new Error("toss_completion_seal_registry_schema_invalid");\n  }\n  if (contract.evidenceOnly === true) return validateTossEvidenceBuildAuthority(registry, contract, sourceFingerprint);\n  const currentPartId = contract.releasedParts.at(-1);',
    "evidence authority route");
  next = next.replaceAll('  assertP1OnlyRuntimeClosure(releasedParts);\n', '');
  next += `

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
  const assetManifest = JSON.parse(await readFile(resolve(publicRoot, "runtime-content/runtime-asset-manifest.json"), "utf8"));
  const contentPack = JSON.parse(await readFile(resolve(publicRoot, "runtime-content/game-content-pack.json"), "utf8"));

  for (const mapping of assetManifest.mappings ?? []) {
    if (!chapterIds.has(mapping.chapter_id) || !mapping.art_key_final) continue;
    for (const extension of ["webp", "png", "jpg", "jpeg"]) {
      const candidate = \`generated/images/\${mapping.art_key_final}.\${extension}\`;
      if (existsSync(resolve(publicRoot, ...candidate.split("/")))) paths.add(candidate);
    }
  }

  const mediaPath = resolve(publicRoot, "runtime-content/media-pack.json");
  if (existsSync(mediaPath)) {
    const media = JSON.parse(await readFile(mediaPath, "utf8"));
    for (const row of media.assets ?? []) {
      if (partSet.has(row.part_id) || chapterIds.has(row.chapter_id)) {
        const publicPath = String(row.source_path ?? "").replace(/^public\\//u, "");
        if (publicPath) paths.add(publicPath);
      }
    }
  }

  const overridePath = resolve(workspaceRoot, "packages/app-runtime/src/assets/runtimeArtOverrides.json");
  if (existsSync(overridePath)) {
    const overrides = JSON.parse(await readFile(overridePath, "utf8"));
    for (const row of overrides.mappings ?? []) {
      if (chapterIds.has(row.chapter_id) && typeof row.src === "string") paths.add(row.src.replace(/^\\/+/, ""));
    }
  }

  for (const partId of releasedParts) {
    const sourceRoot = resolve(workspaceRoot, \`apps/part\${partId.slice(1)}/src\`);
    if (!existsSync(sourceRoot)) continue;
    const sourceFiles = (await walkFiles(sourceRoot)).filter((filePath) => /\\.(?:ts|tsx)$/u.test(filePath));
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
      const candidate = \`generated/images/\${artKey}.\${extension}\`;
      if (existsSync(resolve(publicRoot, ...candidate.split("/")))) paths.add(candidate);
    }
  }

  const audioPath = resolve(publicRoot, "runtime-content/part2-4-audio-manifest.json");
  if (existsSync(audioPath)) {
    const audio = JSON.parse(await readFile(audioPath, "utf8"));
    const selected = ["bgm", "sfx", "voice", "scene_voice"].flatMap((channel) =>
      (audio[channel] ?? []).filter((row) => partSet.has(row.part_id)).map((row) => ({ channel, ...row }))
    );
    const missing = [];
    for (const row of selected) {
      const publicPath = String(row.runtime_path ?? "").replace(/^\\/+/, "");
      const sourcePath = resolve(publicRoot, ...publicPath.split("/"));
      if (row.generated === true && existsSync(sourcePath)) paths.add(publicPath);
      else if (options.requireCompleteAudio === true) missing.push(\`\${row.channel}:\${row.asset_id}\`);
    }
    if (missing.length > 0) throw new Error(\`toss_evidence_audio_incomplete:\${missing.length}:\${missing.slice(0, 5).join(",")}\`);
  }
  return [...paths].sort();
}

export async function describeRuntimeAssetClosure(workspaceRoot, releasedParts, options = {}) {
  const publicRoot = resolve(workspaceRoot, "public");
  const paths = await collectRuntimeAssetPaths(workspaceRoot, releasedParts, options);
  const rows = [];
  for (const publicPath of paths) {
    const sourcePath = resolve(publicRoot, ...publicPath.split("/"));
    if (!sourcePath.startsWith(\`\${publicRoot}\${sep}\`) || !existsSync(sourcePath)) {
      throw new Error(\`toss_runtime_asset_missing:\${publicPath}\`);
    }
    const info = await stat(sourcePath);
    rows.push({ path: \`/\${publicPath}\`, bytes: info.size, sha256: await sha256(sourcePath) });
  }
  return {
    schema: "donggrol.toss_runtime_asset_closure.v2",
    allowed_parts: releasedParts,
    files: rows.length,
    bytes: rows.reduce((sum, row) => sum + row.bytes, 0),
    rows
  };
}

export async function copyRuntimeAssetClosure(workspaceRoot, outRoot, releasedParts, options = {}) {
  const publicRoot = resolve(workspaceRoot, "public");
  const closure = await describeRuntimeAssetClosure(workspaceRoot, releasedParts, options);
  for (const row of closure.rows) {
    const publicPath = row.path.slice(1);
    const sourcePath = resolve(publicRoot, ...publicPath.split("/"));
    const targetPath = resolve(outRoot, ...publicPath.split("/"));
    if (relative(outRoot, targetPath).startsWith("..")) throw new Error(\`toss_asset_target_outside_outdir:\${publicPath}\`);
    await mkdir(dirname(targetPath), { recursive: true });
    await cp(sourcePath, targetPath, { force: true });
  }
  const manifestPath = resolve(outRoot, "runtime-content/toss-runtime-asset-closure.json");
  await mkdir(dirname(manifestPath), { recursive: true });
  await writeFile(manifestPath, \`\${JSON.stringify(closure, null, 2)}\\n\`, "utf8");
  return closure;
}
`;
  return next;
});

rewrite("apps/toss/build.mjs", (source) => {
  let next = source.replace('  copyP1RuntimeAssetClosure,', '  copyRuntimeAssetClosure,');
  next = once(next,
    'if (contract.releasedParts.length !== 1 || contract.releasedParts[0] !== "P1") {\n  throw new Error(\n    `toss_runtime_content_closure_for_later_parts_pending:${contract.releasedParts.join(",")}`\n  );\n}\n',
    '',
    "remove later Part blocker");
  next = once(next,
    'let p1Closure = null;\nif (contract.releasedParts.includes("P1")) {\n  p1Closure = await copyP1RuntimeAssetClosure(workspaceRoot, outRoot);\n}',
    'const runtimeAssetClosure = await copyRuntimeAssetClosure(workspaceRoot, outRoot, contract.releasedParts, {\n  requireCompleteAudio: contract.evidenceOnly\n});',
    "generic asset closure");
  next = once(next,
    '  release_kind: "technical-build",\n  technical_only: true,\n  bundle_eligible: false,',
    '  release_kind: contract.evidenceOnly ? "evidence-only-technical-build" : "part-qa-technical-build",\n  technical_only: true,\n  evidence_only: contract.evidenceOnly,\n  bundle_eligible: false,',
    "evidence manifest kind");
  next = once(next,
    '    `p1_assets=${p1Closure?.files ?? 0} p1_asset_bytes=${p1Closure?.bytes ?? 0} ` +',
    '    `runtime_assets=${runtimeAssetClosure.files} runtime_asset_bytes=${runtimeAssetClosure.bytes} evidence_only=${contract.evidenceOnly} ` +',
    "generic closure log");
  return next;
});
