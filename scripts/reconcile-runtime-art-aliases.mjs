import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const aliasPath = path.join(root, "private", "prompts", "antigravity", "master", "RUNTIME_ART_KEY_ALIAS.json");
const masterPath = path.join(root, "private", "prompts", "antigravity", "master", "MASTER_ASSET_MANIFEST.json");
const chapterRoot = path.join(root, "private", "content", "data", "chapters");
const promptRoot = path.join(root, "private", "prompts", "antigravity", "chapters");
const imageRoot = path.join(root, "public", "generated", "images");
const extensions = ["webp", "png", "jpg", "jpeg", "svg"];

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/u, ""));
}

function writeJson(file, value) {
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function hasDirectFile(runtimeKey) {
  return extensions.some((extension) => fs.existsSync(path.join(imageRoot, `${runtimeKey}.${extension}`)));
}

function chooseTarget(chapter, assets, runtimeKey) {
  const byType = (type) => assets.filter((asset) => asset.asset_type === type);
  const primary = byType("background").find((asset) => asset.asset_id.endsWith("_bg_primary")) ?? byType("background")[0];
  const secondary = byType("background").find((asset) => asset.asset_id.endsWith("_bg_secondary")) ?? primary;
  const threat = byType("threat")[0];
  const poster = byType("poster")[0] ?? primary;
  const portraits = byType("portrait");
  const cinematic = chapter.chapter_cinematic ?? {};

  if (runtimeKey.startsWith("boss_") || runtimeKey.endsWith("_boss")) return threat ?? primary;
  if (runtimeKey === cinematic.result_card_art_key || /_result$/u.test(runtimeKey)) return poster;
  if (runtimeKey === cinematic.world_map_art_key || /route|side_a|side_b|secondary/u.test(runtimeKey)) return secondary;
  if (runtimeKey.startsWith("portrait_") || runtimeKey.startsWith("npc_")) {
    if (runtimeKey === cinematic.anchor_portrait_key) return portraits[0] ?? primary;
    return portraits[1] ?? portraits[0] ?? primary;
  }
  return primary;
}

const aliases = readJson(aliasPath);
const master = readJson(masterPath);
const mappingKeys = new Set((aliases.mappings ?? []).map((entry) => `${entry.chapter_id}:${entry.runtime_art_key}`));
const added = [];

for (let chapterNo = 1; chapterNo <= 20; chapterNo += 1) {
  const chapterId = `CH${String(chapterNo).padStart(2, "0")}`;
  const chapter = readJson(path.join(chapterRoot, `${chapterId.toLowerCase()}.json`));
  const chapterAssets = (master.assets ?? []).filter((asset) => asset.chapter_id === chapterId);
  const runtimeKeys = [...new Set((chapter.events ?? []).map((event) => event.presentation?.art_key).filter(Boolean))];

  for (const runtimeKey of runtimeKeys) {
    const mappingKey = `${chapterId}:${runtimeKey}`;
    if (mappingKeys.has(mappingKey) || hasDirectFile(runtimeKey)) continue;
    const target = chooseTarget(chapter, chapterAssets, runtimeKey);
    if (!target) throw new Error(`No asset target for ${mappingKey}`);
    const mapping = {
      chapter_id: chapterId,
      runtime_art_key: runtimeKey,
      asset_id: target.asset_id,
      art_key_final: target.art_key_final,
      filename_target: target.filename_target
    };
    aliases.mappings.push(mapping);
    mappingKeys.add(mappingKey);
    target.runtime_art_keys = [...new Set([...(target.runtime_art_keys ?? []), runtimeKey])];
    added.push(mapping);
  }
}

aliases.mapping_count = aliases.mappings.length;
writeJson(aliasPath, aliases);
writeJson(masterPath, master);

const chapterDirs = fs.readdirSync(promptRoot, { withFileTypes: true }).filter((entry) => entry.isDirectory());
for (const asset of master.assets ?? []) {
  const chapterDir = chapterDirs.find((entry) => entry.name.startsWith(asset.chapter_id));
  if (!chapterDir) continue;
  const manifestPath = path.join(promptRoot, chapterDir.name, "chapter_manifest.json");
  if (!fs.existsSync(manifestPath)) continue;
  const manifest = readJson(manifestPath);
  const manifestAsset = (manifest.assets ?? []).find((entry) => entry.asset_id === asset.asset_id);
  if (!manifestAsset) continue;
  manifestAsset.runtime_art_keys = [...new Set(asset.runtime_art_keys ?? [])];
  writeJson(manifestPath, manifest);
}

console.log(`[runtime-art-alias] added=${added.length} total=${aliases.mapping_count}`);
