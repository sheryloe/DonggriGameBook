#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { build } from "vite";
import {
  copyP1RuntimeAssetClosure,
  tossPartEntryPlugin,
  writeReleasedRuntimeContentClosure,
} from "../apps/toss/toss-build-contract.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const appRoot = path.join(root, "apps", "toss");
const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes("--confirm-part1-toss-technical-verification");
if (apply !== confirmed) throw new Error("apply_requires_exact_confirmation");
const remoteBaseUrl = "https://assets.invalid/donggrolgamebook-p1";
const attempt = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
const outRoot = path.resolve("F:\\DonggriPlatform_Asset\\staging\\DonggrolGameBook\\technical-verification\\P1", attempt, "toss-web");
const evidenceRoot = path.resolve("E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-13\\p1-encounter-agency\\ops-attempts\\toss-technical-verification", attempt);
const sha256 = (bytes) => createHash("sha256").update(bytes).digest("hex");

async function walk(directory, base = directory) {
  const rows = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`output_symlink_forbidden:${absolute}`);
    if (entry.isDirectory()) rows.push(...await walk(absolute, base));
    else if (entry.isFile()) {
      const bytes = await readFile(absolute);
      rows.push({ path: path.relative(base, absolute).replaceAll("\\", "/"), bytes: bytes.length, sha256: sha256(bytes) });
    }
  }
  return rows.sort((left, right) => left.path.localeCompare(right.path));
}

const report = {
  schema: "donggrol.p1_toss_technical_verification.v1",
  mode: apply ? "apply" : "plan",
  pass: true,
  outputRoot: outRoot,
  evidenceRoot,
  outputExistsBefore: existsSync(outRoot),
  remoteAssetBaseUrl: remoteBaseUrl,
  technicalOnly: true,
  deployed: false,
  releaseGoAllowed: false,
  result: null,
};
if (report.outputExistsBefore) throw new Error(`fresh_output_required:${outRoot}`);

if (apply) {
  await mkdir(evidenceRoot, { recursive: true });
  await writeFile(path.join(evidenceRoot, "preflight.json"), `${JSON.stringify({ schema: "donggrol.p1_toss_technical_preflight.v1", created_at: new Date().toISOString(), output_root: outRoot, output_absent: true, technical_only: true, deployed: false, release_go_allowed: false }, null, 2)}\n`, "utf8");
  const defines = {
    "import.meta.env.VITE_TOSS_AD_MODE": JSON.stringify("disabled"),
    "import.meta.env.VITE_TOSS_BANNER_AD_GROUP_ID": JSON.stringify(""),
    "import.meta.env.VITE_TOSS_ACCESS_MANIFEST_SCHEMA": JSON.stringify("donggrol.p1_toss_technical_verification.v1"),
    "import.meta.env.VITE_TOSS_RELEASE_PARTS": JSON.stringify("P1"),
    "import.meta.env.VITE_PUBLIC_ASSET_BASE_URL": JSON.stringify(remoteBaseUrl),
    "import.meta.env.VITE_PART_ID": JSON.stringify("P1"),
    "import.meta.env.VITE_APP_ID": JSON.stringify("donggrolgamebook-p1"),
    "import.meta.env.VITE_SAVE_SLOT": JSON.stringify("main"),
  };
  await build({
    configFile: false,
    root: appRoot,
    publicDir: false,
    base: "./",
    plugins: [tossPartEntryPlugin("P1"), react()],
    define: defines,
    build: {
      outDir: outRoot,
      emptyOutDir: false,
      chunkSizeWarningLimit: 650,
      rollupOptions: { input: path.join(appRoot, "part.html") },
    },
  });
  const contentClosure = await writeReleasedRuntimeContentClosure(root, outRoot, ["P1"]);
  const assetClosure = await copyP1RuntimeAssetClosure(root, outRoot, remoteBaseUrl);
  const beforeManifest = await walk(outRoot);
  const media = beforeManifest.filter((row) => /\.(?:png|jpe?g|webp|gif|svg|mp3|wav|ogg|m4a|aac|flac)$/iu.test(row.path));
  if (media.length !== 0) throw new Error(`toss_technical_media_binary_count:${media.length}`);
  const manifest = {
    schema: "donggrol.p1_toss_technical_verification_manifest.v1",
    generated_at: new Date().toISOString(),
    source: "apps/toss/src/part1-main.tsx",
    output_root: outRoot,
    remote_asset_base_url: remoteBaseUrl,
    runtime_content_closure: { schema: contentClosure.schema, files: contentClosure.files, bytes: contentClosure.bytes },
    remote_asset_closure: { schema: assetClosure.schema, files: assetClosure.files, bytes: assetClosure.bytes },
    output_files_before_manifest: beforeManifest,
    media_binary_files: 0,
    technical_only: true,
    deployed: false,
    release_go_allowed: false,
  };
  const manifestPath = path.join(outRoot, "runtime-content", "p1-toss-technical-verification.json");
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  const rows = await walk(outRoot);
  const bytes = rows.reduce((sum, row) => sum + row.bytes, 0);
  report.result = {
    files: rows.length,
    bytes,
    mediaBinaryFiles: 0,
    remoteAssetFiles: assetClosure.files,
    remoteAssetBytes: assetClosure.bytes,
    runtimeContentFiles: contentClosure.files,
    runtimeContentBytes: contentClosure.bytes,
    manifestSha256: sha256(await readFile(manifestPath)),
  };
  await writeFile(path.join(evidenceRoot, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify(report, null, 2));
