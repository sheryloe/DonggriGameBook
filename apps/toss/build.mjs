import { mkdir, readdir, stat, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { build } from "vite";
import {
  assertTossTechnicalBundleAuthority,
  copyRuntimeAssetClosure,
  resolveTossBuildContract,
  resolveTossTechnicalOutRoot,
  tossPartEntryPlugin,
  writeReleasedRuntimeContentClosure
} from "./toss-build-contract.mjs";

const appRoot = dirname(fileURLToPath(import.meta.url));
const workspaceRoot = resolve(appRoot, "../..");
const partIds = ["P1", "P2", "P3", "P4"];
const contract = resolveTossBuildContract();
const publicAssetBaseUrl = process.env.VITE_PUBLIC_ASSET_BASE_URL?.trim() ?? "";
if (contract.releasedParts.includes("P1") && !publicAssetBaseUrl) {
  throw new Error("toss_p1_production_build_requires_VITE_PUBLIC_ASSET_BASE_URL");
}
const technicalSourceFingerprint = contract.evidenceOnly
  ? process.env.TOSS_EVIDENCE_PROJECTION_SHA256
  : process.env.TOSS_SEAL_SOURCE_FINGERPRINT;
if (contract.requiresReleaseManifest) {
  throw new Error("toss_production_build_requires_t111_release_manifest_authority");
}
const outRoot = resolveTossTechnicalOutRoot(contract);
await assertTossTechnicalBundleAuthority(workspaceRoot, contract);
const sharedDefines = {
  "import.meta.env.VITE_TOSS_AD_MODE": JSON.stringify(contract.adMode),
  "import.meta.env.VITE_TOSS_BANNER_AD_GROUP_ID": JSON.stringify(contract.adGroupId),
  "import.meta.env.VITE_TOSS_ACCESS_MANIFEST_SCHEMA": JSON.stringify(contract.schema),
  "import.meta.env.VITE_TOSS_RELEASE_PARTS": JSON.stringify(contract.releasedParts.join(",")),
  "import.meta.env.VITE_PUBLIC_ASSET_BASE_URL": JSON.stringify(publicAssetBaseUrl)
};

await build({
  configFile: false,
  root: appRoot,
  publicDir: false,
  base: "./",
  plugins: [react()],
  define: sharedDefines,
  build: {
    outDir: outRoot,
    emptyOutDir: false,
    rollupOptions: {
      input: resolve(appRoot, "index.html")
    }
  }
});

for (const partId of contract.releasedParts) {
  const partNumber = partId.slice(1);
  await build({
    configFile: false,
    root: appRoot,
    publicDir: false,
    base: "./",
    plugins: [tossPartEntryPlugin(partId), react()],
    define: {
      ...sharedDefines,
      "import.meta.env.VITE_PART_ID": JSON.stringify(partId),
      "import.meta.env.VITE_APP_ID": JSON.stringify(`donggrolgamebook-p${partNumber}`),
      "import.meta.env.VITE_SAVE_SLOT": JSON.stringify("main")
    },
    build: {
      outDir: resolve(outRoot, "parts", partId),
      emptyOutDir: false,
      chunkSizeWarningLimit: 650,
      rollupOptions: {
        input: resolve(appRoot, "part.html")
      }
    }
  });
}

for (const partId of partIds.filter((candidate) => !contract.releasedParts.includes(candidate))) {
  const lockedPartRoot = resolve(outRoot, "parts", partId);
  await mkdir(lockedPartRoot, { recursive: true });
  await writeFile(
    resolve(lockedPartRoot, "part.html"),
    `<!doctype html>\n<html lang="ko"><head><meta charset="UTF-8" />` +
      `<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />` +
      `<title>잠긴 Part</title></head><body><main>` +
      `<h1>${partId}는 아직 열리지 않았습니다.</h1>` +
      `<p>앞 Part를 완료한 뒤 다시 확인해 주세요.</p>` +
      `<a href="../../index.html?locked=${partId}">전체 Part로 돌아가기</a>` +
      `</main></body></html>\n`,
    "utf8"
  );
}

const runtimeContentClosure = await writeReleasedRuntimeContentClosure(
  workspaceRoot,
  outRoot,
  contract.releasedParts
);

const runtimeAssetClosure = await copyRuntimeAssetClosure(workspaceRoot, outRoot, contract.releasedParts, {
  requireCompleteAudio: true,
  publicAssetBaseUrl
});

const runtimeTechnicalManifest = {
  schema: contract.schema,
  release_kind: contract.evidenceOnly ? "evidence-only-technical-build" : "part-qa-technical-build",
  technical_only: true,
  evidence_only: contract.evidenceOnly,
  bundle_eligible: false,
  allowed_parts: contract.releasedParts,
  source_fingerprint: technicalSourceFingerprint,
  seal_source_fingerprint: contract.evidenceOnly ? null : process.env.TOSS_SEAL_SOURCE_FINGERPRINT,
  evidence_projection_sha256: process.env.TOSS_EVIDENCE_PROJECTION_SHA256,
  runtime_content_closure: {
    schema: runtimeContentClosure.schema,
    files: runtimeContentClosure.files,
    bytes: runtimeContentClosure.bytes
  },
  ad_configuration_mode: contract.adMode,
  score_delta_from_ads: 0
};
await mkdir(resolve(outRoot, "runtime-content"), { recursive: true });
await writeFile(
  resolve(outRoot, "runtime-content/toss-technical-build-manifest.json"),
  `${JSON.stringify(runtimeTechnicalManifest, null, 2)}\n`,
  "utf8"
);

async function directoryBytes(root) {
  let total = 0;
  for (const entry of await readdir(root, { withFileTypes: true })) {
    const path = resolve(root, entry.name);
    total += entry.isDirectory() ? await directoryBytes(path) : (await stat(path)).size;
  }
  return total;
}

const outputBytes = await directoryBytes(outRoot);
const internalCeiling = 90 * 1024 * 1024;
if (process.env.TOSS_ENFORCE_90_MIB === "1" && outputBytes > internalCeiling) {
  throw new Error(`toss_output_exceeds_90_mib:${outputBytes}`);
}

console.log(
  `[toss-unified-build] emitted_parts=${contract.releasedParts.length} locked_stubs=${partIds.length - contract.releasedParts.length} ` +
    `allowed_parts=${contract.releasedParts.join(",")} ` +
    `runtime_assets=${runtimeAssetClosure.files} runtime_asset_bytes=${runtimeAssetClosure.bytes} evidence_only=${contract.evidenceOnly} ` +
    `out_bytes=${outputBytes} out=${outRoot}`
);
