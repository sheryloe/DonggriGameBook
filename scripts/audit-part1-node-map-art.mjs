import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const content = JSON.parse(
  fs.readFileSync(
    path.join(root, "public", "runtime-content", "game-content-pack.json"),
    "utf8",
  ),
);
const layoutSource = fs.readFileSync(
  path.join(root, "packages", "app-runtime", "src", "ui", "nodeMapLayout.ts"),
  "utf8",
);
const appSource = fs.readFileSync(
  path.join(root, "packages", "app-runtime", "src", "App.tsx"),
  "utf8",
);
const cssSource = fs.readFileSync(
  path.join(root, "packages", "app-runtime", "src", "styles", "index.css"),
  "utf8",
);
const part1MapSource = fs.readFileSync(
  path.join(root, "apps", "part1", "src", "screens", "ChapterMapScreen.tsx"),
  "utf8",
);
const part1CssSource = fs.readFileSync(
  path.join(root, "apps", "part1", "src", "index.css"),
  "utf8",
);
const overrides = JSON.parse(
  fs.readFileSync(
    path.join(
      root,
      "packages",
      "app-runtime",
      "src",
      "assets",
      "runtimeArtOverrides.json",
    ),
    "utf8",
  ),
);
const runtimeManifest = JSON.parse(
  fs.readFileSync(
    path.join(root, "public", "runtime-content", "runtime-asset-manifest.json"),
    "utf8",
  ),
);

const mapAssets = [
  ["CH01", "map_p1_ch01", "map_ch01_yeouido_routes_v02.webp", "CH01_yeouido_ash"],
  ["CH02", "map_p1_ch02", "map_ch02_flooded_market_routes_v02.webp", "CH02_flooded_market"],
  ["CH03", "map_p1_ch03", "map_ch03_jamsil_vertical_routes_v02.webp", "CH03_jamsil_vertical"],
  ["CH04", "map_p1_ch04", "map_ch04_munjeong_logistics_routes_v02.webp", "CH04_munjeong_logistics"],
  ["CH05", "map_p1_ch05", "map_ch05_pangyo_server_routes_v02.webp", "CH05_pangyo_server"],
];
const responsiveWidths = [
  [480, 480, 270],
  [768, 768, 432],
  [1280, 1280, 720],
];

const assetResults = [];
for (const [chapterId, artKey, filename, promptChapter] of mapAssets) {
  const expectedSrc = `/generated/images/${filename}`;
  const overrideHits = overrides.mappings.filter(
    (row) =>
      row.chapter_id === chapterId && row.runtime_art_keys.includes(artKey),
  );
  assert.equal(overrideHits.length, 1, `${artKey} override must be unique`);
  assert.deepEqual(overrideHits[0].runtime_art_keys, [artKey]);
  assert.equal(overrideHits[0].src, expectedSrc);

  const manifestHits = runtimeManifest.mappings.filter(
    (row) => row.chapter_id === chapterId && row.runtime_art_key === artKey,
  );
  assert.equal(manifestHits.length, 1, `${artKey} manifest row must be unique`);
  assert.equal(manifestHits[0].asset_id, `${chapterId.toLowerCase()}_map_world`);
  assert.equal(manifestHits[0].art_key_final, filename.replace(/\.webp$/u, ""));
  assert.equal(manifestHits[0].filename_target, filename);
  assert.match(
    part1MapSource,
    new RegExp(
      `${chapterId}: \\{[\\s\\S]*?src: ["']/generated/images/${filename.replaceAll(".", "\\.")}["']`,
      "u",
    ),
    `${chapterId} actual P1 map screen must use ${filename}`,
  );
  assert.match(
    part1MapSource,
    new RegExp(
      `${chapterId}: \\{[\\s\\S]*?candidates: \\[[\\s\\S]*?\\{ src: ["']/generated/images/${filename.replaceAll(".", "\\.")}["'], width: 1672 \\}`,
      "u",
    ),
    `${chapterId} must expose the 1672w source plate to high-density screens`,
  );

  const assetPath = path.join(root, "public", "generated", "images", filename);
  const bytes = fs.readFileSync(assetPath);
  const metadata = await sharp(bytes).metadata();
  assert.equal(metadata.format, "webp");
  assert.equal(metadata.width, 1672);
  assert.equal(metadata.height, 941);

  const candidates = [];
  for (const [label, width, height] of responsiveWidths) {
    const candidateFilename = filename.replace(/\.webp$/u, `-${label}w.webp`);
    assert.match(
      part1MapSource,
      new RegExp(`/generated/images/${candidateFilename.replaceAll(".", "\\.")}`, "u"),
      `${chapterId} must expose the ${label}w map candidate`,
    );
    const candidatePath = path.join(
      root,
      "public",
      "generated",
      "images",
      candidateFilename,
    );
    const candidateBytes = fs.readFileSync(candidatePath);
    const candidateMetadata = await sharp(candidateBytes).metadata();
    assert.equal(candidateMetadata.format, "webp");
    assert.equal(candidateMetadata.width, width);
    assert.equal(candidateMetadata.height, height);
    candidates.push({
      filename: candidateFilename,
      bytes: candidateBytes.length,
      dimensions: [candidateMetadata.width, candidateMetadata.height],
      sha256: createHash("sha256").update(candidateBytes).digest("hex"),
    });
  }

  const promptPath = path.join(
    root,
    "private",
    "prompts",
    "antigravity",
    "chapters",
    promptChapter,
    "background",
    "map_world.md",
  );
  const prompt = fs.readFileSync(promptPath, "utf8");
  assert.match(prompt, new RegExp(artKey, "u"));
  assert.match(prompt, new RegExp(filename.replaceAll(".", "\\."), "u"));
  assetResults.push({
    chapter_id: chapterId,
    art_key: artKey,
    filename,
    bytes: bytes.length,
    dimensions: [metadata.width, metadata.height],
    sha256: createHash("sha256").update(bytes).digest("hex"),
    candidates,
  });
}

const chapters = Array.from({ length: 5 }, (_, index) => {
  const chapterId = `CH${String(index + 1).padStart(2, "0")}`;
  const nodes = content.chapters[chapterId].nodes;
  const coordinateKeys = nodes.map(
    (node) => `${node.coordinates.x}:${node.coordinates.y}`,
  );
  assert.ok(
    nodes.every(
      (node) =>
        Number.isFinite(node.coordinates.x) &&
        Number.isFinite(node.coordinates.y) &&
        node.coordinates.x >= 0 &&
        node.coordinates.x <= 100 &&
        node.coordinates.y >= 0 &&
        node.coordinates.y <= 100,
    ),
    `${chapterId} has an invalid authored coordinate`,
  );
  assert.equal(
    new Set(coordinateKeys).size,
    nodes.length,
    `${chapterId} has duplicate authored coordinates`,
  );
  return { chapter_id: chapterId, node_count: nodes.length };
});

assert.match(
  layoutSource,
  /preferAuthoredCoordinates[\s\S]*nodes\.every\(\(node\) => isAuthoredPosition\(node\.coordinates\)\)[\s\S]*node\.coordinates\.x[\s\S]*node\.coordinates\.y/u,
  "layout must preserve valid authored coordinates when requested",
);
assert.match(
  appSource,
  /buildNodeMapLayout\([\s\S]*chapter\.nodes,[\s\S]*CURRENT_PART_ID === "P1"/u,
  "P1 must request authored coordinates",
);
assert.match(
  appSource,
  /className="node-map-grid"[\s\S]*className="node-map-art"[\s\S]*<ArtFrame[\s\S]*artKey=\{mapArtKey\}[\s\S]*className="node-map-lines"/u,
  "map art must render inside the grid before the connection SVG",
);
assert.match(cssSource, /\.node-map-art\s*\{[\s\S]*z-index:\s*0/u);
assert.match(cssSource, /\.node-map-lines\s*\{[\s\S]*z-index:\s*1/u);
assert.match(cssSource, /\.map-node\s*\{[\s\S]*z-index:\s*2/u);
assert.match(
  part1MapSource,
  /className="map-canvas"[\s\S]*className="map-canvas-raster"[\s\S]*className="map-canvas-grid"[\s\S]*className="map-lines"/u,
  "actual P1 map canvas must render raster and readability veil before SVG lines",
);
assert.match(
  part1MapSource,
  /const mapImage = mapAsset \? resolvePart1RuntimeAssetUrl\(mapAsset\.src\) : undefined/u,
  "actual P1 map plates must pass through immutable media enforcement",
);
assert.match(
  part1MapSource,
  /mapAsset\?\.candidates[\s\S]*resolvePart1RuntimeAssetUrl\(candidate\.src\)[\s\S]*className="map-canvas-raster"[\s\S]*srcSet=\{mapSrcSet\}[\s\S]*sizes="[^"]+"[\s\S]*aria-hidden="true"[\s\S]*decoding="async"[\s\S]*draggable=\{false\}/u,
  "actual P1 raster and responsive candidates must be immutable, noninteractive, and hidden from accessibility output",
);
assert.match(
  part1MapSource,
  /compactLandscape[\s\S]*max-height: 600px[\s\S]*orientation: landscape[\s\S]*behavior: reduceMotion \|\| compactLandscape \? "auto" : "smooth"/u,
  "short landscape maps must immediately reveal the focused route instead of leaving every action below the fold",
);
assert.match(
  part1CssSource,
  /\.map-canvas-raster\s*\{[\s\S]*z-index:\s*0[\s\S]*pointer-events:\s*none/u,
);
assert.match(part1CssSource, /\.map-canvas-grid\s*\{[\s\S]*z-index:\s*1[\s\S]*pointer-events:\s*none/u);
assert.match(part1CssSource, /\.map-lines\s*\{[\s\S]*z-index:\s*2/u);
assert.match(
  part1CssSource,
  /\.map-canvas \.map-node\s*\{[\s\S]*z-index:\s*3/u,
);

console.log(
  JSON.stringify(
    {
      pass: true,
      chapters,
      authored_coordinates: true,
      map_art_layer_order: ["art", "readability-veil", "connections", "nodes"],
      actual_part1_map_screen: true,
      responsive_widths: responsiveWidths.map(([label]) => label),
      assets: assetResults,
    },
    null,
    2,
  ),
);
