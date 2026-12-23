import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const CONTROL = "G:/Donggri_DevDrive/storage/codex-control";
const OLD_MANIFEST = `${CONTROL}/reports/DonggrolGameBook/2026-08-14/p1-cloudflare-staging-handoff/upload-manifest.json`;
const NEW_MANIFEST = `${CONTROL}/reports/DonggrolGameBook/2026-08-22/p1-web-responsive-handoff/upload-manifest.json`;
const EVIDENCE_DIR = `${CONTROL}/specs/20260821-donggrolgamebook-p1-web-noads-public-v1/evidence/DonggrolGameBook/2026-08-22/step-11-responsive-images`;
const CONFIRM = "--confirm-p1-web-noads-step11-responsive-images";
const WIDTHS = [480, 768, 1280];
const SOURCES = [
  "boss_p1_ch01_editing_room_infected.jpg",
  "p1_ch01_abandoned_broadcast_lobby.jpg",
  "p1_ch01_archive_stacks_deep.jpg",
  "p1_ch01_flooded_archive_room.jpg",
  "p1_ch01_rooftop_transmitter.jpg",
  "p1_ch01_yellow_radio_record_warning.jpg",
  "p1_ch02_market_backlane.jpg",
  "p1_ch03_atrium_upper_gallery.jpg",
  "p1_ch04_sorting_junction.jpg",
  "p1_ch05_cold_aisle.jpg",
  "p1_ch05_isolation_window.jpg",
  "p1_survival_failure_human.jpg",
  "p1_survival_failure_infected.jpg",
];
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const slash = (value) => value.replaceAll("\\", "/");
const runtimePath = (name) => `/generated/images/${name}`;
const candidateName = (source, requestedWidth) => `${source.slice(0, -4)}-${requestedWidth}w.webp`;

function requireApply() {
  const args = new Set(process.argv.slice(2));
  if (args.has("--self-test")) return "self-test";
  if (!args.has("--apply") || !args.has(CONFIRM)) {
    throw new Error(`plan_only: use --apply ${CONFIRM}`);
  }
  return "apply";
}

async function exists(file) {
  try { await stat(file); return true; } catch (error) {
    if (error?.code === "ENOENT") return false;
    throw error;
  }
}

async function atomicWrite(file, data) {
  await mkdir(path.dirname(file), { recursive: true });
  const temp = `${file}.step11-${process.pid}.tmp`;
  await writeFile(temp, data);
  await rename(temp, file);
}

async function main() {
  const mode = requireApply();
  const oldManifestBytes = await readFile(OLD_MANIFEST);
  const oldManifest = JSON.parse(oldManifestBytes.toString("utf8"));
  if (oldManifest.files !== 125 || oldManifest.closure_sha256 !== "f284197203d5ebdd7578e154f36c83a2aa5ef8ebad42ec26a74ed7894efa4e01") {
    throw new Error("step11_old_manifest_preimage_drift");
  }

  const generated = [];
  const registryRows = [];
  for (const sourceName of SOURCES) {
    const sourceFile = path.join(ROOT, "public", "generated", "images", sourceName);
    const sourceBytes = await readFile(sourceFile);
    const sourceMeta = await sharp(sourceBytes).metadata();
    if (sourceMeta.format !== "jpeg" || !sourceMeta.width || !sourceMeta.height) throw new Error(`invalid_source:${sourceName}`);
    const candidates = [];
    for (const requestedWidth of WIDTHS) {
      const outputName = candidateName(sourceName, requestedWidth);
      const buffer = await sharp(sourceBytes)
        .rotate()
        .resize({ width: requestedWidth, withoutEnlargement: true })
        .webp({ quality: 78 })
        .toBuffer();
      const meta = await sharp(buffer).metadata();
      const expectedWidth = Math.min(requestedWidth, sourceMeta.width);
      if (meta.format !== "webp" || meta.width !== expectedWidth || !meta.height) throw new Error(`invalid_candidate:${outputName}`);
      const outputFile = path.join(ROOT, "public", "generated", "images", outputName);
      generated.push({ file: outputFile, buffer, runtime_path: runtimePath(outputName), requested_width: requestedWidth, actual_width: meta.width, height: meta.height, bytes: buffer.length, sha256: sha256(buffer) });
      candidates.push({ runtime_path: runtimePath(outputName), requested_width: requestedWidth, width: meta.width, height: meta.height, bytes: buffer.length, sha256: sha256(buffer) });
    }
    if (new Set(candidates.map((row) => row.width)).size !== candidates.length) throw new Error(`duplicate_descriptor:${sourceName}`);
    registryRows.push({ source_runtime_path: runtimePath(sourceName), source_width: sourceMeta.width, source_height: sourceMeta.height, candidates });
  }
  if (generated.length !== 39 || registryRows.length !== 13) throw new Error("step11_candidate_count_mismatch");

  const rows = [
    ...oldManifest.rows.map((row) => ({ ...row })),
    ...generated.map((row) => ({ source_path: `public${row.runtime_path}`, bytes: row.bytes, sha256: row.sha256 })),
  ].sort((a, b) => a.source_path.localeCompare(b.source_path, "en"));
  const closureRows = rows.map((row) => ({ path: row.source_path.slice("public".length), url: row.source_path.slice("public".length), bytes: row.bytes, sha256: row.sha256 }));
  const closure = sha256(Buffer.from(JSON.stringify(closureRows)));
  const objectPrefix = `p1/${closure.slice(0, 16)}`;
  for (const row of rows) row.object_key = `${objectPrefix}${row.source_path.slice("public".length)}`;
  const totalBytes = rows.reduce((sum, row) => sum + row.bytes, 0);
  const newManifest = { schema: oldManifest.schema, generated_at: new Date().toISOString(), deploy_status: "not_uploaded", bucket_default: oldManifest.bucket_default, object_prefix: objectPrefix, closure_sha256: closure, files: rows.length, bytes: totalBytes, rows };
  const newManifestText = json(newManifest);
  const newManifestSha = sha256(Buffer.from(newManifestText));

  const mimeFor = (file) => ({ ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".webp": "image/webp", ".mp3": "audio/mpeg" })[path.extname(file).toLowerCase()];
  const index = {
    schema: "donggrol.p1_immutable_media_index.v1", status: "provisional-local-not-uploaded",
    generated_from: "../../storage/codex-control/reports/DonggrolGameBook/2026-08-22/p1-web-responsive-handoff/upload-manifest.json",
    source_manifest_sha256: newManifestSha, source_manifest_schema: newManifest.schema, source_deploy_status: "not_uploaded",
    object_prefix: objectPrefix, closure_sha256: closure, files: rows.length, bytes: totalBytes,
    rows: rows.map((row) => ({ runtime_path: row.source_path.slice("public".length), object_key: row.object_key, bytes: row.bytes, sha256: row.sha256, mime: mimeFor(row.source_path) })),
  };
  const registry = { schema: "donggrol.p1_responsive_image_manifest.v1", quality: 78, resize_policy: "width-no-upscale", sources: registryRows.length, candidates: generated.length, rows: registryRows };

  const closureFile = path.join(ROOT, "apps", "part1", "src", "content", "runtimeClosure.json");
  const runtimeClosure = JSON.parse(await readFile(closureFile, "utf8"));
  runtimeClosure.content_version = `${runtimeClosure.content_version.slice(0, runtimeClosure.content_version.lastIndexOf("-") + 1)}${closure.slice(0, 16)}`;
  runtimeClosure.media = { schema: index.schema, source_manifest_sha256: newManifestSha, object_prefix: objectPrefix, closure_sha256: closure, files: rows.length, bytes: totalBytes };

  const runtimeFile = path.join(ROOT, "packages", "app-runtime", "src", "assets", "runtimeMedia.tsx");
  let runtimeText = await readFile(runtimeFile, "utf8");
  runtimeText = runtimeText.replace('import { resolveRuntimeMetaUrl, resolveRuntimeVideoUrl } from "./runtimeAssetUrls";', 'import { resolveRuntimeAssetUrl, resolveRuntimeMetaUrl, resolveRuntimeVideoUrl } from "./runtimeAssetUrls";\nimport responsiveImageManifest from "./part1ResponsiveImageManifest.json";');
  const helper = [
    "",
    'const RESPONSIVE_IMAGE_SIZES = "(max-width: 560px) 100vw, (max-width: 960px) 90vw, 1280px";',
    "const responsiveImageRows = responsiveImageManifest.rows as Array<{ source_runtime_path: string; candidates: Array<{ runtime_path: string; width: number }> }> ;",
    "",
    "function responsiveImageProps(src?: string) {",
    "  if (!src) return {};",
    "  const row = responsiveImageRows.find((entry) => src.endsWith(entry.source_runtime_path));",
    "  if (!row) return {};",
    "  return {",
    '    srcSet: row.candidates.map((candidate) => `${resolveRuntimeAssetUrl(candidate.runtime_path)} ${candidate.width}w`).join(", "),',
    "    sizes: RESPONSIVE_IMAGE_SIZES,",
    "  };",
    "}",
    "",
  ].join("\n");
  runtimeText = runtimeText.replace('const metaCache = new Map<string, MediaMetaDefinition | null>();', `const metaCache = new Map<string, MediaMetaDefinition | null>();${helper}`);
  runtimeText = runtimeText.replace('<img className="art-frame-image" src={fallbackSrc} alt={displayTitle} />', '<img className="art-frame-image" src={fallbackSrc} alt={displayTitle} {...responsiveImageProps(fallbackSrc)} decoding="async" />');
  runtimeText = runtimeText.replace('<img className="art-frame-image" src={src} alt={displayTitle} onError={() => setImgFailed(true)} />', '<img className="art-frame-image" src={src} alt={displayTitle} {...responsiveImageProps(src)} decoding="async" onError={() => setImgFailed(true)} />');
  if (!runtimeText.includes("responsiveImageManifest") || !runtimeText.includes('decoding="async"')) throw new Error("runtime_patch_failed");

  const testFile = path.join(ROOT, "scripts", "test-part1-immutable-media-index.ts");
  let testText = await readFile(testFile, "utf8");
  testText = testText.replace('"2026-08-14", "p1-cloudflare-staging-handoff"', '"2026-08-22", "p1-web-responsive-handoff"');
  testText = testText.replace("assert.equal(PART1_IMMUTABLE_MEDIA_INDEX.length, 125);", "assert.equal(PART1_IMMUTABLE_MEDIA_INDEX.length, 164);");
  testText = testText.replace('const base = "https://assets.example/p1/f284197203d5ebdd";', 'const base = `https://assets.example/${source.object_prefix}`;');

  const auditFile = path.join(ROOT, "scripts", "audit-part1-responsive-images.mjs");
  const auditText = `import assert from "node:assert/strict";\nimport { createHash } from "node:crypto";\nimport { readFileSync, statSync } from "node:fs";\nimport path from "node:path";\nimport sharp from "sharp";\nconst root=process.cwd(); const sha=(b)=>createHash("sha256").update(b).digest("hex");\nconst registry=JSON.parse(readFileSync(path.join(root,"packages/app-runtime/src/assets/part1ResponsiveImageManifest.json"),"utf8"));\nassert.equal(registry.schema,"donggrol.p1_responsive_image_manifest.v1"); assert.equal(registry.sources,13); assert.equal(registry.candidates,39);\nfor(const row of registry.rows){ assert.match(row.source_runtime_path,/\\.jpg$/u); assert.equal(row.candidates.length,3); assert.equal(new Set(row.candidates.map(c=>c.width)).size,3); for(const c of row.candidates){ const f=path.join(root,"public",c.runtime_path.slice(1)); const b=readFileSync(f); const m=await sharp(b).metadata(); assert.equal(m.format,"webp"); assert.equal(m.width,c.width); assert.equal(m.height,c.height); assert.equal(statSync(f).size,c.bytes); assert.equal(sha(b),c.sha256); assert.ok(c.width<=row.source_width); }}\nconst runtime=readFileSync(path.join(root,"packages/app-runtime/src/assets/runtimeMedia.tsx"),"utf8"); assert.match(runtime,/srcSet/u); assert.match(runtime,/sizes: RESPONSIVE_IMAGE_SIZES/u); assert.match(runtime,/decoding="async"/u); assert.match(runtime,/resolveRuntimeAssetUrl\\(candidate\\.runtime_path\\)/u);\nconsole.log(JSON.stringify({pass:true,sources:registry.sources,candidates:registry.candidates,no_upscale:true},null,2));\n`;

  const packageFile = path.join(ROOT, "package.json");
  const pkg = JSON.parse(await readFile(packageFile, "utf8"));
  pkg.scripts["ops:part1:web-noads-step11-responsive-images"] = "scripts\\ops-part1-web-noads-step11-responsive-images.bat";
  pkg.scripts["qa:part1:responsive-images"] = "node scripts/audit-part1-responsive-images.mjs";
  if (!pkg.scripts["qa:part1:content-guard"].includes("qa:part1:responsive-images")) {
    pkg.scripts["qa:part1:content-guard"] = pkg.scripts["qa:part1:content-guard"].replace("npm run qa:part1:immutable-media-index", "npm run qa:part1:responsive-images && npm run qa:part1:immutable-media-index");
  }

  const writes = [
    ...generated.map((row) => [row.file, row.buffer]),
    [NEW_MANIFEST, newManifestText],
    [path.join(ROOT, "packages/app-runtime/src/assets/part1ResponsiveImageManifest.json"), json(registry)],
    [path.join(ROOT, "packages/app-runtime/src/assets/part1ImmutableMediaIndex.json"), json(index)],
    [closureFile, json(runtimeClosure)], [runtimeFile, runtimeText], [testFile, testText], [auditFile, auditText], [packageFile, json(pkg)],
  ];

  const plan = { mode, sources: SOURCES.length, generated_candidates: generated.length, resulting_files: rows.length, resulting_bytes: totalBytes, closure_sha256: closure, object_prefix: objectPrefix, source_manifest_sha256: newManifestSha, writes: writes.map(([file, data]) => ({ path: slash(file), existed: null, bytes: Buffer.byteLength(data) })) };
  if (mode === "self-test") { console.log(json({ pass: true, ...plan })); return; }

  const attemptId = `${new Date().toISOString().replace(/[-:.]/g, "").replace("Z", "Z")}-${process.pid.toString(16)}`;
  const backupRoot = `E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-22/p1-web-noads-step11-responsive-images/${attemptId}`;
  const backupRows = [];
  for (const [file] of writes) {
    const didExist = await exists(file);
    const entry = { path: slash(file), existed: didExist };
    if (didExist) {
      const relative = slash(file).replace(/^([A-Za-z]):\//u, "$1/");
      const backupFile = path.join(backupRoot, "files", relative);
      await mkdir(path.dirname(backupFile), { recursive: true });
      await copyFile(file, backupFile);
      const before = await readFile(file); const after = await readFile(backupFile);
      if (sha256(before) !== sha256(after)) throw new Error(`backup_hash_mismatch:${file}`);
      Object.assign(entry, { bytes: before.length, sha256: sha256(before), backup_path: slash(backupFile) });
    }
    backupRows.push(entry);
  }
  await mkdir(backupRoot, { recursive: true });
  await writeFile(path.join(backupRoot, "manifest.json"), json({ schema: "donggrol.p1_step11_backup.v1", attempt_id: attemptId, rows: backupRows }));
  for (const [file, data] of writes) await atomicWrite(file, data);

  const evidence = { schema: "donggrol.p1_web_noads_step11.v1", status: "committed-preverification", attempt_id: attemptId, recovery_authority: slash(backupRoot), ...plan };
  await mkdir(EVIDENCE_DIR, { recursive: true });
  await atomicWrite(path.join(EVIDENCE_DIR, `${attemptId}.json`), json(evidence));
  console.log(json(evidence));
}

main().catch((error) => { console.error(JSON.stringify({ pass: false, error: String(error?.stack ?? error) }, null, 2)); process.exitCode = 1; });
