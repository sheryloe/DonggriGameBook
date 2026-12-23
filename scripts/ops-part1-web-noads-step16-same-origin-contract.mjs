import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT=process.cwd(),CONFIRM="--confirm-p1-web-noads-step16-same-origin-contract",args=new Set(process.argv.slice(2));
const json=v=>`${JSON.stringify(v,null,2)}\n`,sha=b=>createHash("sha256").update(b).digest("hex");
const configFile=path.join(ROOT,"apps/shared/createGameViteConfig.ts"),runtimeFile=path.join(ROOT,"packages/app-runtime/src/assets/part1RuntimeAssetUrls.ts"),envFile=path.join(ROOT,"packages/app-runtime/src/vite-env.d.ts"),packageFile=path.join(ROOT,"package.json");
const configBefore=await readFile(configFile,"utf8"),runtimeBefore=await readFile(runtimeFile,"utf8"),envBefore=await readFile(envFile,"utf8"),packageBefore=await readFile(packageFile,"utf8");
const oldConfig=`    const publicAssetBaseUrl = process.env.VITE_PUBLIC_ASSET_BASE_URL?.trim() ?? "";
    const remoteMediaOnly = command === "build" && input.partId === "P1";
    if (remoteMediaOnly && !publicAssetBaseUrl) {
      throw new Error("part1_production_build_requires_VITE_PUBLIC_ASSET_BASE_URL");
    }
    if (remoteMediaOnly) {
      let parsedAssetBase: URL;
      try {
        parsedAssetBase = new URL(publicAssetBaseUrl);
      } catch {
        throw new Error("part1_production_build_requires_valid_asset_base_url");
      }
      if (
        parsedAssetBase.protocol !== "https:" ||
        parsedAssetBase.username ||
        parsedAssetBase.password ||
        parsedAssetBase.search ||
        parsedAssetBase.hash
      ) {
        throw new Error("part1_production_build_requires_safe_https_asset_base_url");
      }
    }`;
const newConfig=`    const publicAssetBaseUrl = process.env.VITE_PUBLIC_ASSET_BASE_URL?.trim() ?? "";
    const assetDelivery = process.env.VITE_PART1_ASSET_DELIVERY?.trim() ?? "";
    const sameOriginPages = assetDelivery === "same-origin-pages";
    const remoteMediaOnly = command === "build" && input.partId === "P1";
    if (remoteMediaOnly && assetDelivery && !sameOriginPages) {
      throw new Error("part1_production_build_asset_delivery_mode_invalid");
    }
    if (remoteMediaOnly && Boolean(publicAssetBaseUrl) === sameOriginPages) {
      throw new Error("part1_production_build_requires_exactly_one_asset_delivery_mode");
    }
    if (remoteMediaOnly && publicAssetBaseUrl) {
      let parsedAssetBase: URL;
      try {
        parsedAssetBase = new URL(publicAssetBaseUrl);
      } catch {
        throw new Error("part1_production_build_requires_valid_asset_base_url");
      }
      if (
        parsedAssetBase.protocol !== "https:" ||
        parsedAssetBase.username ||
        parsedAssetBase.password ||
        parsedAssetBase.search ||
        parsedAssetBase.hash
      ) {
        throw new Error("part1_production_build_requires_safe_https_asset_base_url");
      }
    }`;
let configAfter=configBefore.replace(oldConfig,newConfig).replace('        "import.meta.env.VITE_PUBLIC_ASSET_BASE_URL": JSON.stringify(publicAssetBaseUrl)','        "import.meta.env.VITE_PUBLIC_ASSET_BASE_URL": JSON.stringify(publicAssetBaseUrl),\n        "import.meta.env.VITE_PART1_ASSET_DELIVERY": JSON.stringify(assetDelivery)');
if(configAfter===configBefore||!configAfter.includes("same-origin-pages"))throw new Error("vite_config_preimage_mismatch");
let runtimeAfter=runtimeBefore.replace('const PART1_PUBLIC_ASSET_BASE_URL = normalizePart1AssetBaseUrl(import.meta.env.VITE_PUBLIC_ASSET_BASE_URL) ?? PUBLIC_ASSET_BASE_URL;','const PART1_SAME_ORIGIN_PAGES = import.meta.env.VITE_PART1_ASSET_DELIVERY === "same-origin-pages";\nconst PART1_PUBLIC_ASSET_BASE_URL = PART1_SAME_ORIGIN_PAGES\n  ? null\n  : normalizePart1AssetBaseUrl(import.meta.env.VITE_PUBLIC_ASSET_BASE_URL) ?? PUBLIC_ASSET_BASE_URL;').replace(' * P1 is CDN-only in production, while the Vite development server may serve\n * the same public paths from the local workspace.',' * P1 production media is either an explicit HTTPS CDN base or the exact\n * same-origin Pages package mode. Development keeps local public paths.').replace('  if (import.meta.env.PROD && !PART1_PUBLIC_ASSET_BASE_URL) {','  if (import.meta.env.PROD && !PART1_PUBLIC_ASSET_BASE_URL && !PART1_SAME_ORIGIN_PAGES) {');
if(runtimeAfter===runtimeBefore||!runtimeAfter.includes("PART1_SAME_ORIGIN_PAGES"))throw new Error("runtime_preimage_mismatch");
const envAfter=envBefore.replace('  readonly VITE_SAVE_SLOT?: string;','  readonly VITE_SAVE_SLOT?: string;\n  readonly VITE_PUBLIC_ASSET_BASE_URL?: string;\n  readonly VITE_PUBLIC_DOMAIN_ROOT?: string;\n  readonly VITE_PART1_ASSET_DELIVERY?: "same-origin-pages" | "";');
if(envAfter===envBefore)throw new Error("vite_env_preimage_mismatch");
const packageJson=JSON.parse(packageBefore);packageJson.scripts["ops:part1:web-noads-step16-same-origin-contract"]="scripts\\ops-part1-web-noads-step16-same-origin-contract.bat";packageJson.scripts["ops:part1:web-noads-step16-core-build"]="scripts\\ops-part1-web-noads-step16-core-build.bat";const packageAfter=json(packageJson);
const outputs=[[configFile,configAfter],[runtimeFile,runtimeAfter],[envFile,envAfter],[packageFile,packageAfter]];
if(!args.has("--apply")||!args.has(CONFIRM)){console.log(json({pass:true,mode:"plan",outputs:outputs.map(([f])=>path.relative(ROOT,f).replaceAll("\\","/"))}));process.exit(0);}
const attemptId=`${new Date().toISOString().replace(/[-:.]/g,"")}-${process.pid.toString(16)}`,backup=`E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-22/p1-web-noads-step16-same-origin-contract/${attemptId}`,rows=[];
for(const [file]of outputs){const b=await readFile(file),dest=path.join(backup,"files",path.relative(ROOT,file));await mkdir(path.dirname(dest),{recursive:true});await copyFile(file,dest);if(sha(b)!==sha(await readFile(dest)))throw new Error(`backup_hash_mismatch:${file}`);rows.push({path:path.relative(ROOT,file).replaceAll("\\","/"),bytes:b.length,sha256:sha(b),backup_path:dest.replaceAll("\\","/")});}
await writeFile(path.join(backup,"manifest.json"),json({schema:"donggrol.p1_step16_same_origin_backup.v1",rows}));for(const [file,data]of outputs)await writeFile(file,data);
const evidence={schema:"donggrol.p1_step16_same_origin_contract.v1",status:"committed-preverification",attempt_id:attemptId,recovery_authority:backup,mode:"same-origin-pages",absolute_preview_host_in_bundle:false};const dir="G:/Donggri_DevDrive/storage/codex-control/specs/20260821-donggrolgamebook-p1-web-noads-public-v1/evidence/DonggrolGameBook/2026-08-22/step-16-core-build";await mkdir(dir,{recursive:true});await writeFile(path.join(dir,`${attemptId}-contract.json`),json(evidence));console.log(json(evidence));
