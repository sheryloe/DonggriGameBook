import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const workspaceRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const distRoot = resolve(workspaceRoot, "dist/toss");
const webDistRoot = existsSync(resolve(distRoot, "web/index.html")) ? resolve(distRoot, "web") : distRoot;
const sourceMediaPackPath = resolve(workspaceRoot, "public/runtime-content/media-pack.json");
const docsRoot = resolve(workspaceRoot, "docs/ops");
const jsonReportPath = resolve(docsRoot, "WAVE11_TOSS_SAVE_AUDIT.json");
const markdownReportPath = resolve(docsRoot, "WAVE11_TOSS_SAVE_AUDIT.md");
const maxBundleBytes = 90 * 1024 * 1024;

class MemoryStorage {
  #values = new Map();

  constructor(entries = {}) {
    for (const [key, value] of Object.entries(entries)) this.#values.set(key, value);
  }

  getItem(key) {
    return this.#values.get(key) ?? null;
  }

  setItem(key, value) {
    this.#values.set(key, String(value));
  }
}

function check(name, pass, detail) {
  return { name, pass: Boolean(pass), detail };
}

async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

async function listFiles(root) {
  if (!existsSync(root)) return [];
  const files = [];
  for (const entry of await readdir(root, { withFileTypes: true })) {
    const path = resolve(root, entry.name);
    if (entry.isDirectory()) files.push(...await listFiles(path));
    if (entry.isFile()) files.push(path);
  }
  return files;
}

async function sha256(path) {
  return createHash("sha256").update(await readFile(path)).digest("hex");
}

const vite = await createServer({
  configFile: false,
  root: workspaceRoot,
  appType: "custom",
  server: { middlewareMode: true }
});

let saveModule;
let catalogModule;
let mediaModule;
try {
  saveModule = await vite.ssrLoadModule("/packages/app-runtime/src/services/campaignSaveV2.ts");
  catalogModule = await vite.ssrLoadModule("/packages/app-runtime/src/services/partCatalog.ts");
  mediaModule = await vite.ssrLoadModule("/packages/app-runtime/src/services/mediaPackManifest.ts");
} finally {
  await vite.close();
}

const catalog = await readJson(resolve(workspaceRoot, "public/runtime-content/part-catalog.json"));
const saveTemplate = await readJson(resolve(workspaceRoot, "public/runtime-content/campaign-save-v2.json"));
const mediaPack = await readJson(sourceMediaPackPath);
const checks = [];
const mutations = [];

checks.push(check("part_catalog_valid", catalogModule.isPartCatalog(catalog), "single app, ordered P1-P4"));
checks.push(check("campaign_save_template_valid", saveModule.isCampaignSaveV2(saveTemplate), "public V2 template"));
checks.push(check("media_pack_valid", mediaModule.isMediaPackManifest(mediaPack), `${mediaPack.assets.length} assets`));
const mediaFileChecks = await Promise.all(mediaPack.assets.map(async (asset) => {
  const path = resolve(workspaceRoot, asset.source_path);
  if (!existsSync(path)) return false;
  return (await stat(path)).size === asset.bytes && await sha256(path) === asset.sha256;
}));
checks.push(check(
  "media_pack_files_hash_bound",
  mediaFileChecks.every(Boolean),
  `${mediaFileChecks.filter(Boolean).length}/${mediaFileChecks.length}`
));
const runtimeTargets = new Set(mediaPack.assets.flatMap((asset) => asset.runtime_targets));
checks.push(check(
  "canary_review_boundary",
  ["ch18_hearing", "portrait_cha_munsik", "ch20_boss", "boss_gate_executor", "threat_dokdo_gate_warden"].every((target) => runtimeTargets.has(target)) &&
    mediaPack.assets.every((asset) =>
      asset.technical_review === "passed" &&
      asset.human_visual_approval === true &&
      asset.runtime_override_bound === true &&
      asset.review_state === "human_accepted" &&
      asset.fallback_policy === "runtime-fallback" &&
      asset.fallback_until === "human-accepted"
    ),
  "runtime override bound; technical passed; exact assets human accepted; release remains false"
));

let save = saveModule.createInitialCampaignSaveV2("2026-07-28T00:00:00.000Z");
checks.push(check(
  "initial_unlock_only_p1",
  save.unlocked_part_ids.join(",") === "P1",
  save.unlocked_part_ids.join(",")
));

const expectedUnlocks = ["P1,P2", "P1,P2,P3", "P1,P2,P3,P4", "P1,P2,P3,P4"];
const endingIds = [
  "P1_END_MIRROR_WITNESS",
  "P2_END_WITNESS_FERRY",
  "P3_END_PUBLIC_BREACH",
  "P4_END_LAST_RECEIVER"
];
for (let index = 0; index < catalogModule.CAMPAIGN_PART_IDS.length; index += 1) {
  const partId = catalogModule.CAMPAIGN_PART_IDS[index];
  save = saveModule.completeCampaignPart(
    save,
    partId,
    endingIds[index],
    `2026-07-28T00:00:0${index + 1}.000Z`
  );
  checks.push(check(
    `sequential_unlock_${partId}`,
    save.unlocked_part_ids.join(",") === expectedUnlocks[index],
    save.unlocked_part_ids.join(",")
  ));
}
checks.push(check(
  "p4_ending_preserved",
  save.current_p4_ending_id === "P4_END_LAST_RECEIVER" && save.p4_ending_ids.length === 1,
  save.current_p4_ending_id
));

const legacyLineage = {
  schema: "donggrol.campaign_lineage.v1",
  completed_part_ids: ["P1", "P2", "P3"],
  ending_ids: {
    P1: "P1_END_MIRROR_WITNESS",
    P2: "P2_END_WITNESS_FERRY",
    P3: "P3_END_PUBLIC_BREACH"
  },
  stats: {
    "route.truth": 3,
    "p3.public_evidence": 2
  },
  flags: {
    "campaign.lineage.P1": true,
    "campaign.lineage.P2": true,
    "campaign.lineage.P3": true
  },
  relationships: {
    "trust.cha_munsik": 1
  },
  updated_at: "2026-07-28T00:00:00.000Z"
};
const validHandoff = {
  schema: "donggrol.campaign_handoff.v1",
  source_part_id: "P3",
  source_chapter_id: "CH15",
  target_part_id: "P4",
  campaign_lineage: legacyLineage
};
const migrated = saveModule.migrateLegacyCampaignSave(
  new MemoryStorage({
    [saveModule.LEGACY_HANDOFF_STORAGE_KEY]: JSON.stringify(validHandoff)
  }),
  "2026-07-28T00:00:10.000Z"
);
checks.push(check(
  "handoff_v1_migrates_to_p4",
  migrated?.active_part_id === "P4" && migrated.completed_part_ids.join(",") === "P1,P2,P3",
  migrated?.active_part_id ?? "null"
));

const runtimeMigration = saveModule.migrateLegacyCampaignSave(
  new MemoryStorage({
    "donggrolgamebook:donggrolgamebook-p1:main:runtime-v3": JSON.stringify({
      state: {
        runtime: {
          current_chapter_id: "CH05",
          chapter_outcome: {
            campaign_complete: true,
            ending_id: "P1_END_SIGNAL_KEEPERS"
          }
        }
      }
    })
  }),
  "2026-07-28T00:00:11.000Z"
);
checks.push(check(
  "runtime_v3_migrates_sequentially",
  runtimeMigration?.completed_part_ids.join(",") === "P1" && runtimeMigration.unlocked_part_ids.join(",") === "P1,P2",
  runtimeMigration?.unlocked_part_ids.join(",") ?? "null"
));

const validLast = saveModule.createInitialCampaignSaveV2("2026-07-28T00:00:12.000Z");
const fallbackLoad = saveModule.loadCampaignSaveV2(
  new MemoryStorage({
    [saveModule.CAMPAIGN_SAVE_V2_STORAGE_KEY]: JSON.stringify({ schema: "broken" }),
    [saveModule.CAMPAIGN_SAVE_V2_LAST_VALID_KEY]: JSON.stringify(validLast)
  }),
  "2026-07-28T00:00:13.000Z"
);
checks.push(check(
  "corrupt_active_restores_last_valid",
  fallbackLoad.source === "last_valid_v2" && fallbackLoad.warnings.includes("restored_last_valid_v2"),
  fallbackLoad.source
));

const nonSequential = structuredClone(saveTemplate);
nonSequential.completed_part_ids = ["P2"];
nonSequential.unlocked_part_ids = ["P1", "P2", "P3"];
nonSequential.lineage.completed_part_ids = ["P2"];
nonSequential.part_progress.P2.status = "completed";
mutations.push(check(
  "reject_nonsequential_completion",
  !saveModule.isCampaignSaveV2(nonSequential),
  "P2 cannot complete before P1"
));

const falseUnlock = structuredClone(saveTemplate);
falseUnlock.unlocked_part_ids = ["P1", "P2"];
mutations.push(check(
  "reject_false_unlock",
  !saveModule.isCampaignSaveV2(falseUnlock),
  "P2 locked before P1 completion"
));

const secretLineage = structuredClone(validHandoff);
secretLineage.campaign_lineage.stats["secret.token"] = "forbidden";
mutations.push(check(
  "reject_secret_lineage",
  saveModule.migrateLegacyCampaignSave(
    new MemoryStorage({
      [saveModule.LEGACY_HANDOFF_STORAGE_KEY]: JSON.stringify(secretLineage)
    })
  ) === null,
  "unknown lineage key fails closed"
));

const unknownEnding = saveModule.completeCampaignPart(
  saveModule.completeCampaignPart(
    saveModule.completeCampaignPart(
      saveModule.completeCampaignPart(
        saveModule.createInitialCampaignSaveV2(),
        "P1",
        "P1_END_MIRROR_WITNESS"
      ),
      "P2",
      "P2_END_WITNESS_FERRY"
    ),
    "P3",
    "P3_END_PUBLIC_BREACH"
  ),
  "P4",
  "P4_END_UNKNOWN"
);
mutations.push(check(
  "reject_unknown_p4_ending",
  unknownEnding.completed_part_ids.join(",") === "P1,P2,P3",
  unknownEnding.completed_part_ids.join(",")
));

const duplicateCatalog = structuredClone(catalog);
duplicateCatalog.parts[1].part_id = "P1";
mutations.push(check(
  "reject_duplicate_or_misordered_catalog",
  !catalogModule.isPartCatalog(duplicateCatalog),
  "four exact ordered Part IDs required"
));

const falseReleaseMedia = structuredClone(mediaPack);
falseReleaseMedia.release_ready = true;
mutations.push(check(
  "reject_agent_authored_media_release",
  !mediaModule.isMediaPackManifest(falseReleaseMedia),
  "release_ready must remain false"
));

const contradictoryReviewMedia = structuredClone(mediaPack);
contradictoryReviewMedia.assets[0].review_state = "generated_unreviewed";
mutations.push(check(
  "reject_human_approval_without_acceptance",
  !mediaModule.isMediaPackManifest(contradictoryReviewMedia),
  "human approval and human_accepted must be equivalent"
));

const failedAcceptedMedia = structuredClone(mediaPack);
failedAcceptedMedia.assets[0].technical_review = "failed";
mutations.push(check(
  "reject_failed_asset_as_human_accepted",
  !mediaModule.isMediaPackManifest(failedAcceptedMedia),
  "human_accepted requires technical pass, runtime binding, hash, and positive bytes"
));

const distFiles = await listFiles(distRoot);
const distBytes = (await Promise.all(distFiles.map(async (path) => (await stat(path)).size)))
  .reduce((sum, bytes) => sum + bytes, 0);
const requiredDistFiles = [
  "index.html",
  "parts/P1/part.html",
  "parts/P2/part.html",
  "parts/P3/part.html",
  "parts/P4/part.html",
  "runtime-content/part-catalog.json",
  "runtime-content/campaign-save-v2.json",
  "runtime-content/media-pack.json"
];
checks.push(check(
  "unified_toss_bundle_complete",
  requiredDistFiles.every((path) => existsSync(resolve(webDistRoot, path))),
  `${requiredDistFiles.filter((path) => existsSync(resolve(webDistRoot, path))).length}/${requiredDistFiles.length}`
));
checks.push(check(
  "bundle_under_90_mib",
  distFiles.length > 0 && distBytes < maxBundleBytes,
  `${distBytes} bytes`
));
const sourceMediaPackHash = await sha256(sourceMediaPackPath);
const bundleMediaPackPaths = [
  resolve(distRoot, "runtime-content/media-pack.json"),
  resolve(distRoot, "web/runtime-content/media-pack.json")
].filter((path) => existsSync(path));
const bundleMediaPackHashes = Object.fromEntries(
  await Promise.all(bundleMediaPackPaths.map(async (path) => [
    relative(workspaceRoot, path).replaceAll("\\", "/"),
    await sha256(path)
  ]))
);
checks.push(check(
  "bundle_media_pack_matches_frozen_source",
  bundleMediaPackPaths.length > 0 &&
    Object.values(bundleMediaPackHashes).every((hash) => hash === sourceMediaPackHash),
  `${Object.values(bundleMediaPackHashes).filter((hash) => hash === sourceMediaPackHash).length}/${bundleMediaPackPaths.length} copies match ${sourceMediaPackHash}`
));

const graniteSource = await readFile(resolve(workspaceRoot, "apps/toss/granite.config.ts"), "utf8");
const tossShellSource = await readFile(resolve(workspaceRoot, "apps/toss/src/TossCampaignShell.tsx"), "utf8");
const appContextSource = await readFile(resolve(workspaceRoot, "packages/app-runtime/src/app/appContext.ts"), "utf8");
const tossViteSource = await readFile(resolve(workspaceRoot, "apps/toss/vite.config.ts"), "utf8");
checks.push(check(
  "one_toss_app_identity",
  (graniteSource.match(/appName:/gu) ?? []).length === 1 && graniteSource.includes('appName: "donggrolgamebook"'),
  "donggrolgamebook"
));
checks.push(check(
  "browser_back_contract",
  tossShellSource.includes("window.history.back()") &&
    tossShellSource.includes("/part.html?part=${entry.part_id}") &&
    appContextSource.includes("readTossDevPartId") &&
    tossViteSource.includes('publicDir: resolve(workspaceRoot, "public")'),
  "shell closes active Part through history and sandbox dev resolves selected Part plus runtime content"
));

const passedChecks = checks.filter((entry) => entry.pass).length;
const passedMutations = mutations.filter((entry) => entry.pass).length;
const overallPass = passedChecks === checks.length && passedMutations === mutations.length;
const sourcePaths = [
  "apps/toss/src/TossCampaignShell.tsx",
  "apps/toss/vite.config.ts",
  "packages/app-runtime/src/app/appContext.ts",
  "packages/app-runtime/src/services/campaignSaveV2.ts",
  "packages/app-runtime/src/services/partCatalog.ts",
  "packages/app-runtime/src/services/mediaPackManifest.ts",
  "public/runtime-content/part-catalog.json",
  "public/runtime-content/campaign-save-v2.json",
  "public/runtime-content/media-pack.json"
];
const sourceHashes = Object.fromEntries(
  await Promise.all(sourcePaths.map(async (path) => [path, await sha256(resolve(workspaceRoot, path))]))
);

const report = {
  schema: "donggrol.wave11_toss_save_audit.v1",
  generated_at: new Date().toISOString(),
  overall_pass: overallPass,
  release_go: false,
  human_device_evidence: false,
  checks: {
    passed: passedChecks,
    total: checks.length,
    items: checks
  },
  mutations: {
    detected: passedMutations,
    total: mutations.length,
    items: mutations
  },
  bundle: {
    path: relative(workspaceRoot, distRoot).replaceAll("\\", "/"),
    web_path: relative(workspaceRoot, webDistRoot).replaceAll("\\", "/"),
    files: distFiles.length,
    bytes: distBytes,
    max_bytes: maxBundleBytes,
    under_limit: distBytes > 0 && distBytes < maxBundleBytes,
    media_pack_source_sha256: sourceMediaPackHash,
    media_pack_copy_sha256: bundleMediaPackHashes
  },
  source_hashes: sourceHashes,
  remaining_gates: [
    "Apps-in-Toss console appName ownership verification",
    "sandbox and QR physical-device Back/audio/storage/lifecycle evidence",
    "streamed media-pack production binding and real-person review"
  ]
};

const markdown = [
  "# Wave 11 Unified Toss / CampaignSaveV2 Audit",
  "",
  `- Result: **${overallPass ? "PASS" : "FAIL"}**`,
  `- Contract checks: ${passedChecks}/${checks.length}`,
  `- Mutation detections: ${passedMutations}/${mutations.length}`,
  `- Bundle: ${distBytes.toLocaleString("en-US")} bytes / ${maxBundleBytes.toLocaleString("en-US")} bytes`,
  "- Release GO: false",
  "- Human physical-device evidence: false",
  "",
  "## Checks",
  "",
  ...checks.map((entry) => `- ${entry.pass ? "PASS" : "FAIL"} ${entry.name}: ${entry.detail}`),
  "",
  "## Mutation gates",
  "",
  ...mutations.map((entry) => `- ${entry.pass ? "DETECTED" : "MISSED"} ${entry.name}: ${entry.detail}`),
  "",
  "## Remaining gates",
  "",
  ...report.remaining_gates.map((entry) => `- ${entry}`),
  ""
].join("\n");

await mkdir(docsRoot, { recursive: true });
await writeFile(jsonReportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(markdownReportPath, markdown, "utf8");

console.log(`[wave11-toss-save] ${overallPass ? "PASS" : "FAIL"} checks=${passedChecks}/${checks.length} mutations=${passedMutations}/${mutations.length} bundle=${distBytes}`);
if (!overallPass) process.exitCode = 1;
