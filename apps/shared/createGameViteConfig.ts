import { fileURLToPath } from "node:url";
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, copyFileSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { defineConfig, type Plugin, type UserConfigExport } from "vite";
import react from "@vitejs/plugin-react";

type PartConfigInput = {
  appUrl: string;
  partId: "P1" | "P2" | "P3" | "P4";
  appId: string;
  outDirName: "part1" | "part2" | "part3" | "part4";
};

function normalizeModuleId(id: string): string {
  return id.replace(/\\/gu, "/");
}

function createManualChunks(id: string): string | undefined {
  const normalized = normalizeModuleId(id);

  // r169: the P1 approved-voice manifest (755 cues, ~317KB packed) was 83% of the entry chunk and changes only when a voice is promoted. In its own chunk the entry script that changes
  // with every release is ~65KB, and a returning player keeps the manifest from cache.
  if (normalized.startsWith("\0part1-runtime-json-slim:voice")) {
    return "voice-manifest";
  }

  if (normalized.includes("/node_modules/react/") || normalized.includes("/node_modules/react-dom/")) {
    return "vendor-react";
  }

  if (normalized.includes("/node_modules/react-router")) {
    return "vendor-router";
  }

  if (normalized.includes("/node_modules/zustand/")) {
    return "vendor-state";
  }

  if (normalized.includes("/node_modules/ajv/")) {
    return "vendor-ajv";
  }

  if (
    normalized.includes("/packages/app-runtime/src/loaders/contentLoader.ts") ||
    normalized.includes("/packages/app-runtime/src/assets/manifest.ts") ||
    normalized.includes("/packages/world-registry/")
  ) {
    return "runtime-content-core";
  }

  if (
    normalized.includes("/packages/app-runtime/src/assets/runtimeMedia.tsx") ||
    normalized.includes("/packages/app-runtime/src/content/")
  ) {
    return "runtime-app";
  }

  if (
    normalized.includes("/packages/app-runtime/src/App.tsx") ||
    normalized.includes("/packages/app-runtime/src/components/") ||
    normalized.includes("/packages/app-runtime/src/screens/") ||
    normalized.includes("/packages/app-runtime/src/styles/")
  ) {
    return "runtime-app";
  }

  if (
    normalized.includes("/packages/app-runtime/src/store/") ||
    normalized.includes("/packages/app-runtime/src/engine/") ||
    normalized.includes("/packages/app-runtime/src/types/") ||
    normalized.includes("/packages/app-runtime/src/app/") ||
    normalized.includes("/packages/app-runtime/src/lib/") ||
    normalized.includes("/packages/app-runtime/src/services/")
  ) {
    return "runtime-app";
  }

  return undefined;
}

function isInside(parent: string, child: string): boolean {
  const rel = relative(parent, child);
  return Boolean(rel) && !isAbsolute(rel) && !rel.startsWith("..") && !rel.startsWith(sep);
}

function mimeType(filePath: string): string {
  switch (extname(filePath).toLowerCase()) {
    case ".css": return "text/css; charset=utf-8";
    case ".html": return "text/html; charset=utf-8";
    case ".js": return "text/javascript; charset=utf-8";
    case ".json": return "application/json; charset=utf-8";
    case ".mp3": return "audio/mpeg";
    case ".wav": return "audio/wav";
    case ".webp": return "image/webp";
    case ".png": return "image/png";
    // Painted backgrounds have no alpha and compress far better as JPEG; without
    // this the dev middleware served them as octet-stream and the browser
    // refused to decode them.
    case ".jpg":
    case ".jpeg": return "image/jpeg";
    case ".svg": return "image/svg+xml";
    case ".txt": return "text/plain; charset=utf-8";
    default: return "application/octet-stream";
  }
}

function copyFile(source: string, target: string): void {
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(source, target);
}

function copyDir(source: string, target: string): void {
  if (!existsSync(source)) return;
  for (const entry of readdirSync(source, { withFileTypes: true })) {
    const sourcePath = join(source, entry.name);
    const targetPath = join(target, entry.name);
    if (entry.isDirectory()) {
      copyDir(sourcePath, targetPath);
    } else if (entry.isFile()) {
      copyFile(sourcePath, targetPath);
    }
  }
}

function copyDirFiltered(source: string, target: string, shouldCopy: (sourcePath: string) => boolean): void {
  if (!existsSync(source)) return;
  for (const entry of readdirSync(source, { withFileTypes: true })) {
    const sourcePath = join(source, entry.name);
    const targetPath = join(target, entry.name);
    if (entry.isDirectory()) {
      copyDirFiltered(sourcePath, targetPath, shouldCopy);
    } else if (entry.isFile() && shouldCopy(sourcePath)) {
      copyFile(sourcePath, targetPath);
    }
  }
}

function chapterIdsForPart(partId: PartConfigInput["partId"]): string[] {
  const offset = Number(partId.slice(1)) - 1;
  return Array.from({ length: 5 }, (_, index) => `ch${String(offset * 5 + index + 1).padStart(2, "0")}`);
}

function shouldCopyGeneratedImage(
  fileName: string,
  partId: PartConfigInput["partId"],
  manifestStems: ReadonlySet<string>
): boolean {
  const lower = fileName.toLowerCase();
  const stem = basename(lower, extname(lower)).replace(/_v01$/u, "");
  const chapterIds = chapterIdsForPart(partId);
  const partPrefix = partId.toLowerCase();
  const partOnePortraits = new Set([
    "portrait_npc_yoon_haein_ch01_anchor.webp",
    "portrait_npc_yoon_haein_ch04_support.webp",
    "portrait_npc_yoon_haein_ch05_support.webp",
    "portrait_npc_jung_noah_ch01_support.webp",
    "portrait_npc_jung_noah_ch02_anchor.webp",
    "portrait_npc_seo_jinseo_ch02_support.webp",
    "portrait_npc_ahn_bogyeong_ch03_anchor.webp",
    "portrait_npc_ryu_seon_ch03_support.webp",
    "portrait_npc_han_somyeong_ch04_anchor.webp",
    "portrait_npc_kim_ara_ch05_anchor.webp",
    "portrait_npc_cha_munsik_ch20_anchor.webp",
  ]);
  const partOneThreats = new Set([
    "threat_erosion_basic.webp",
    "threat_editing_aberration.webp",
    "threat_mirror_core_lines.webp",
    "threat_picker_prime.webp",
    "threat_sluice_sac_cheongeum.webp",
    "threat_vista_amalgam_glassgarden.webp",
    "threat_gate_mauler.webp",
    "threat_sorter.webp",
  ]);

  if (lower.includes("_v01.")) {
    return false;
  }

  if (manifestStems.has(stem)) {
    return true;
  }

  if (partId === "P1" && lower.startsWith("p1_survival_failure_")) {
    return true;
  }

  if (lower.startsWith(`ending_${partPrefix}_`) || lower.startsWith(`ending_thumb_${partPrefix}_`)) {
    return true;
  }

  if (lower.startsWith("portrait_") || lower.startsWith("threat_")) {
    if (partId === "P1") {
      return partOnePortraits.has(lower) || partOneThreats.has(lower);
    }

    return chapterIds.some((chapterId) => lower.includes(`_${chapterId}_`));
  }

  return chapterIds.some((chapterId) =>
    lower.includes(`_${chapterId}_`) ||
    lower.startsWith(`bg_${chapterId}_`) ||
    lower.startsWith(`poster_${chapterId}_`) ||
    lower.startsWith(`teaser_${chapterId}_`) ||
    lower.startsWith(`${partPrefix}_${chapterId}_`)
  );
}

function copyPartPublicAssets(
  workspaceRoot: string,
  outRoot: string,
  partId: PartConfigInput["partId"],
  remoteMediaOnly: boolean,
  sameOriginPages: boolean,
  publicAssetBaseUrl: string
): void {
  const publicRoot = resolve(workspaceRoot, "public");
  const partNumber = partId.slice(1);
  const partChapterIds = new Set(chapterIdsForPart(partId).map((chapterId) => chapterId.toUpperCase()));
  const runtimeManifestPath = join(publicRoot, "runtime-content", "runtime-asset-manifest.json");
  const manifestStems = new Set<string>();
  if (existsSync(runtimeManifestPath)) {
    const runtimeManifest = JSON.parse(readFileSync(runtimeManifestPath, "utf8")) as {
      mappings?: Array<{ chapter_id?: string; runtime_art_key?: string; art_key_final?: string; filename_target?: string }>;
    };
    for (const mapping of runtimeManifest.mappings ?? []) {
      if (!mapping.chapter_id || !partChapterIds.has(mapping.chapter_id.toUpperCase())) continue;
      for (const value of [mapping.runtime_art_key, mapping.art_key_final, mapping.filename_target]) {
        if (!value) continue;
        manifestStems.add(basename(value.toLowerCase(), extname(value)).replace(/_v01$/u, ""));
      }
    }
  }
  const runtimeOverridesPath = resolve(workspaceRoot, "packages/app-runtime/src/assets/runtimeArtOverrides.json");
  if (existsSync(runtimeOverridesPath)) {
    const runtimeOverrides = JSON.parse(readFileSync(runtimeOverridesPath, "utf8")) as {
      mappings?: Array<{ chapter_id?: string; src?: string }>;
    };
    for (const mapping of runtimeOverrides.mappings ?? []) {
      if (!mapping.chapter_id || !mapping.src || !partChapterIds.has(mapping.chapter_id.toUpperCase())) continue;
      manifestStems.add(basename(mapping.src.toLowerCase(), extname(mapping.src)));
    }
  }

  for (const fileName of ["manifest.json", "robots.txt", "_headers", "_redirects", "service-info.html", "third-party-notices.json", "media-rights.json", "favicon.ico", "apple-touch-icon.png", "icon-192.png", "icon-512.png"]) {
    const source = join(publicRoot, fileName);
    if (existsSync(source)) {
      copyFile(source, join(outRoot, fileName));
    }
  }

  if (partId === "P1" && publicAssetBaseUrl) {
    const headersPath = join(outRoot, "_headers");
    const origin = new URL(publicAssetBaseUrl).origin;
    const headers = readFileSync(headersPath, "utf8")
      .replace("img-src 'self' data:;", `img-src 'self' data: ${origin};`)
      .replace("media-src 'self' blob:;", `media-src 'self' blob: ${origin};`);
    writeFileSync(headersPath, headers, "utf8");
  }

  if (remoteMediaOnly) {
    copyDir(join(publicRoot, "runtime-content", "part1"), join(outRoot, "runtime-content", "part1"));
    if (sameOriginPages) {
      const immutable = JSON.parse(readFileSync(resolve(workspaceRoot, "packages/app-runtime/src/assets/part1ImmutableMediaIndex.json"), "utf8")) as {
        rows: Array<{ runtime_path: string; object_key: string }>;
      };
      for (const row of immutable.rows) {
        const source = resolve(publicRoot, `.${row.runtime_path}`);
        const target = resolve(outRoot, row.object_key);
        if (!isInside(publicRoot, source) || !isInside(outRoot, target) || !existsSync(source)) throw new Error(`part1_immutable_package_source_invalid:${row.runtime_path}`);
        copyFile(source, target);
      }
      console.log(`[part-public-assets] copied ${immutable.rows.length} immutable P1 objectKey media files`);
    } else {
      console.log(`[part-public-assets] copied ${partId} scoped runtime content; media remains remote`);
    }
    return;
  }
  copyDir(join(publicRoot, "runtime-content"), join(outRoot, "runtime-content"));
  copyDir(join(publicRoot, "audio"), join(outRoot, "audio"));
  const ttsSource = join(publicRoot, "generated", "audio", "tts", partId);
  const hasCompressedTts = existsSync(ttsSource) && readdirSync(ttsSource, { recursive: true }).some((entry) => String(entry).toLowerCase().endsWith(".mp3"));
  copyDirFiltered(
    ttsSource,
    join(outRoot, "generated", "audio", "tts", partId),
    (sourcePath) => (hasCompressedTts ? sourcePath.toLowerCase().endsWith(".mp3") : sourcePath.toLowerCase().endsWith(".wav")),
  );
  copyDir(join(publicRoot, "generated", "audio", "sfx", partId), join(outRoot, "generated", "audio", "sfx", partId));
  copyDir(join(publicRoot, "generated", "audio", "bgm", partId), join(outRoot, "generated", "audio", "bgm", partId));

  const imagesRoot = join(publicRoot, "generated", "images");
  const targetImagesRoot = join(outRoot, "generated", "images");
  if (existsSync(imagesRoot)) {
    for (const entry of readdirSync(imagesRoot, { withFileTypes: true })) {
      if (entry.isFile() && shouldCopyGeneratedImage(entry.name, partId, manifestStems)) {
        copyFile(join(imagesRoot, entry.name), join(targetImagesRoot, entry.name));
      }
    }
  }

  const iconsRoot = join(publicRoot, "generated", "icons");
  if (existsSync(iconsRoot)) {
    copyDir(iconsRoot, join(outRoot, "generated", "icons"));
  }

  const staleVideos = join(outRoot, "generated", "videos");
  if (existsSync(staleVideos)) {
    rmSync(staleVideos, { recursive: true, force: true });
  }

  const staleInbox = join(outRoot, "generated", "images", "inbox");
  if (existsSync(staleInbox)) {
    rmSync(staleInbox, { recursive: true, force: true });
  }

  console.log(`[part-public-assets] copied ${partId} assets for part${partNumber}`);
}

function createPartPublicAssetsPlugin(
  workspaceRoot: string,
  input: PartConfigInput,
  remoteMediaOnly: boolean,
  outRoot: string,
  sameOriginPages: boolean,
  publicAssetBaseUrl: string,
): Plugin {
  const publicRoot = resolve(workspaceRoot, "public");

  return {
    name: "part-public-assets",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const urlPath = decodeURIComponent(String(req.url ?? "").split("?")[0] ?? "");
        const shouldServe =
          urlPath.startsWith("/generated/") ||
          urlPath.startsWith("/runtime-content/") ||
          urlPath.startsWith("/audio/") ||
          ["/manifest.json", "/robots.txt", "/_headers", "/_redirects", "/service-info.html", "/third-party-notices.json", "/media-rights.json"].includes(urlPath);

        if (!shouldServe) {
          next();
          return;
        }

        const filePath = resolve(publicRoot, `.${urlPath}`);
        if (!isInside(publicRoot, filePath) || !existsSync(filePath) || !statSync(filePath).isFile()) {
          next();
          return;
        }

        res.setHeader("Content-Type", mimeType(filePath));
        createReadStream(filePath).pipe(res);
      });
    },
    closeBundle() {
      copyPartPublicAssets(workspaceRoot, outRoot, input.partId, remoteMediaOnly, sameOriginPages, publicAssetBaseUrl);
    }
  };
}

/**
 * P1 production builds inline two pinned JSON authorities into the entry chunk. In build mode the imports of
 * those two files are redirected to compact generated modules that rebuild, at module evaluation, objects with
 * exactly the same values for every field the browser reads. The source JSON files are untouched; the dev server
 * and tests still import them in full. Every generated module is decoded once at build time and compared with
 * the expected objects; any difference fails the build.
 *
 * approvedVoiceManifest.json — read by apps/part1/src/content/approvedVoiceManifest.ts and its callers
 * (contentLoader preload, EventScreen, PrologueScreen, utils/prologueVoice). Kept per cue: voiceId, eventId,
 * prologueBeatId, blockId, lineIndex, speakerId, function, runtimePath, durationSeconds; transcript only on cues
 * without blockId (event-level and prologue cues: EventScreen narration text, PrologueScreen caption; line cues are
 * never displayed from the manifest). Dropped (never read in the browser): sourceTextSha256, sha256, bytes,
 * runtimeApproved, approval (the module still spreads `approval`, which becomes an empty frozen object).
 *
 * part1ImmutableMediaIndex.json — every field is kept. Rows are packed as tuples; object_key is rebuilt as
 * object_prefix + runtime_path when that equals the stored key (otherwise the stored key is emitted).
 */
const PART1_VOICE_CUE_RUNTIME_FIELDS = ["voiceId", "eventId", "prologueBeatId", "blockId", "lineIndex", "speakerId", "function", "runtimePath", "durationSeconds"] as const;
const PART1_SLIM_JSON_SOURCES = {
  voice: "/apps/part1/src/content/approvedVoiceManifest.json",
  media: "/packages/app-runtime/src/assets/part1ImmutableMediaIndex.json",
} as const;

const PART1_VOICE_DECODER = `(head, keys, rows) => ({ ...head, cues: rows.map((row) => {
  const cue = {};
  for (let i = 0; i < keys.length; i += 1) if (row[i] !== null) cue[keys[i]] = row[i];
  if (row.length > keys.length) cue.transcript = row[keys.length];
  return cue;
}) })`;

const PART1_MEDIA_DECODER = `(head, mimes, rows) => ({ ...head, rows: rows.map((row) => ({
  runtime_path: row[0],
  object_key: row.length > 4 ? row[4] : head.object_prefix + row[0],
  bytes: row[1],
  sha256: row[2],
  mime: mimes[row[3]],
})) })`;

type JsonRecord = Record<string, unknown>;

function encodePart1VoiceManifest(raw: JsonRecord): { args: unknown[]; expected: unknown } {
  if (!Array.isArray(raw.cues)) throw new Error("part1_runtime_json_slim_voice_manifest_shape");
  const { cues, ...head } = raw as JsonRecord & { cues: JsonRecord[] };
  const keys = [...PART1_VOICE_CUE_RUNTIME_FIELDS];
  const expectedCues: JsonRecord[] = [];
  const rows = cues.map((cue) => {
    const expectedCue: JsonRecord = {};
    const row: unknown[] = keys.map((key) => {
      if (!Object.prototype.hasOwnProperty.call(cue, key)) return null;
      if (cue[key] === null) throw new Error(`part1_runtime_json_slim_voice_null_field:${key}`);
      expectedCue[key] = cue[key];
      return cue[key];
    });
    if (!cue.blockId && Object.prototype.hasOwnProperty.call(cue, "transcript")) {
      expectedCue.transcript = cue.transcript;
      row.push(cue.transcript);
    }
    expectedCues.push(expectedCue);
    return row;
  });
  return { args: [head, keys, rows], expected: { ...head, cues: expectedCues } };
}

function encodePart1MediaIndex(raw: JsonRecord): { args: unknown[]; expected: unknown } {
  if (!Array.isArray(raw.rows) || typeof raw.object_prefix !== "string") throw new Error("part1_runtime_json_slim_media_index_shape");
  const { rows, ...head } = raw as JsonRecord & { rows: JsonRecord[]; object_prefix: string };
  const mimes = [...new Set(rows.map((row) => row.mime))];
  const fields = ["runtime_path", "object_key", "bytes", "sha256", "mime"];
  const packed = rows.map((row) => {
    if (Object.keys(row).some((key) => !fields.includes(key))) throw new Error("part1_runtime_json_slim_media_row_unknown_field");
    const tuple: unknown[] = [row.runtime_path, row.bytes, row.sha256, mimes.indexOf(row.mime)];
    if (row.object_key !== head.object_prefix + String(row.runtime_path)) tuple.push(row.object_key);
    return tuple;
  });
  return { args: [head, mimes, packed], expected: raw };
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value as JsonRecord).sort().map((key) => `${JSON.stringify(key)}:${canonicalJson((value as JsonRecord)[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function emitPart1SlimModule(decoder: string, encoded: { args: unknown[]; expected: unknown }, label: string): string {
  const decoded = (new Function(`return (${decoder});`)() as (...args: unknown[]) => unknown)(...encoded.args);
  if (canonicalJson(decoded) !== canonicalJson(encoded.expected)) {
    throw new Error(`part1_runtime_json_slim_roundtrip_mismatch:${label}`);
  }
  return `export default (${decoder})(${encoded.args.map((arg) => JSON.stringify(arg)).join(",")});\n`;
}

function createPart1RuntimeJsonSlimPlugin(): Plugin {
  const virtualPrefix = "\0part1-runtime-json-slim:";
  const sourcePaths = new Map<string, string>();
  return {
    name: "part1-runtime-json-slim",
    enforce: "pre",
    apply: "build",
    async resolveId(source, importer, options) {
      if (!source.endsWith(".json") || !importer) return null;
      const resolved = await this.resolve(source, importer, { ...options, skipSelf: true });
      if (!resolved) return null;
      const path = normalizeModuleId(resolved.id).split("?")[0] ?? "";
      for (const [label, suffix] of Object.entries(PART1_SLIM_JSON_SOURCES)) {
        if (path.endsWith(suffix)) {
          sourcePaths.set(label, path);
          return `${virtualPrefix}${label}.js`;
        }
      }
      return null;
    },
    load(id) {
      if (!id.startsWith(virtualPrefix)) return null;
      const label = id.slice(virtualPrefix.length).replace(/\.js$/u, "");
      const path = sourcePaths.get(label);
      if (!path) throw new Error(`part1_runtime_json_slim_unresolved:${label}`);
      const raw = JSON.parse(readFileSync(path, "utf8")) as JsonRecord;
      if (label === "voice") return emitPart1SlimModule(PART1_VOICE_DECODER, encodePart1VoiceManifest(raw), label);
      if (label === "media") return emitPart1SlimModule(PART1_MEDIA_DECODER, encodePart1MediaIndex(raw), label);
      throw new Error(`part1_runtime_json_slim_unknown_label:${label}`);
    },
  };
}

/**
 * r171: the page named no share image (rescore r167 row 2). The share image is the approved chapter-one poster, addressed the way the player's browser addresses it: the hashed,
 * immutable object key of the media index row (object_prefix changes only when the media set changes, so a hard-coded path in index.html would rot). Production origin; build only.
 */
const PART1_OG_ORIGIN = "https://donggrolgamebook.pages.dev";
const PART1_OG_IMAGE_RUNTIME_PATH = "/generated/images/poster_ch01_yeouido_ash.webp";
function createPart1OgImagePlugin(workspaceRoot: string): Plugin {
  return {
    name: "part1-og-image",
    apply: "build",
    transformIndexHtml(html) {
      const index = JSON.parse(readFileSync(resolve(workspaceRoot, "packages/app-runtime/src/assets/part1ImmutableMediaIndex.json"), "utf8")) as { rows: Array<{ runtime_path: string; object_key: string }> };
      const row = index.rows.find((entry) => entry.runtime_path === PART1_OG_IMAGE_RUNTIME_PATH);
      if (!row) throw new Error("part1_og_image_row_missing");
      const url = `${PART1_OG_ORIGIN}/${row.object_key}`;
      const tags = [
        // r300: one address for search and sharing, also on a preview. Skipped when index.html already has the tag.
        ...(/<link\b[^>]*\brel=["']canonical["']/iu.test(html) ? [] : [`<link rel="canonical" href="${PART1_OG_ORIGIN}/" />`]),
        ...(/<meta\b[^>]*\bproperty=["']og:url["']/iu.test(html) ? [] : [`<meta property="og:url" content="${PART1_OG_ORIGIN}/" />`]),
        `<meta property="og:image" content="${url}" />`,
        `<meta property="og:image:alt" content="무너진 여의도 거리를 담은 동그롤 게임북 제1장 포스터" />`,
        `<meta name="twitter:card" content="summary" />`,
        `<meta name="twitter:image" content="${url}" />`,
      ];
      return html.replace("</head>", `    ${tags.join("\n    ")}\n  </head>`);
    },
  };
}

function resolveBuildOutDir(workspaceRoot: string, input: PartConfigInput): string {
  const defaultOutDir = resolve(workspaceRoot, `dist/${input.outDirName}`);
  const requested = input.partId === "P1"
    ? process.env.VITE_PART1_STAGING_OUT_DIR?.trim() ?? ""
    : "";
  if (!requested) return defaultOutDir;

  const stagingRoot = resolve(String.raw`F:\DonggriPlatform_Asset\staging\DonggrolGameBook\p1-production-builds`);
  const candidate = resolve(requested);
  if (!isInside(stagingRoot, candidate)) {
    throw new Error("part1_staging_out_dir_outside_approved_boundary");
  }
  if (existsSync(candidate)) {
    throw new Error("part1_staging_out_dir_must_be_fresh");
  }
  return candidate;
}

export function createGameViteConfig(input: PartConfigInput): UserConfigExport {
  const appRoot = fileURLToPath(new URL(".", input.appUrl));
  const workspaceRoot = resolve(appRoot, "../..");

  return defineConfig(({ command }) => {
    const publicAssetBaseUrl = process.env.VITE_PUBLIC_ASSET_BASE_URL?.trim() ?? "";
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
        parsedAssetBase.hash ||
        parsedAssetBase.pathname !== "/"
      ) {
        throw new Error("part1_production_build_requires_safe_https_asset_base_url");
      }
    }
    const buildOutDir = resolveBuildOutDir(workspaceRoot, input);

    return {
      root: appRoot,
      publicDir: false,
      plugins: [react(), ...(input.partId === "P1" ? [createPart1RuntimeJsonSlimPlugin(), createPart1OgImagePlugin(workspaceRoot)] : []), createPartPublicAssetsPlugin(workspaceRoot, input, remoteMediaOnly, buildOutDir, sameOriginPages, publicAssetBaseUrl)],
      define: {
        "import.meta.env.VITE_PART_ID": JSON.stringify(input.partId),
        "import.meta.env.VITE_APP_ID": JSON.stringify(input.appId),
        "import.meta.env.VITE_SAVE_SLOT": JSON.stringify("main"),
        "import.meta.env.VITE_PUBLIC_ASSET_BASE_URL": JSON.stringify(publicAssetBaseUrl),
        "import.meta.env.VITE_PART1_ASSET_DELIVERY": JSON.stringify(assetDelivery)
      },
      server: {
        fs: {
          allow: [workspaceRoot]
        }
      },
      build: {
        outDir: buildOutDir,
        emptyOutDir: true,
        chunkSizeWarningLimit: 650,
        rollupOptions: {
          output: {
            manualChunks: createManualChunks
          }
        }
      }
    };
  });
}
