import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const pack = JSON.parse(fs.readFileSync(path.join(root, "public/runtime-content/game-content-pack.json"), "utf8"));
const manifest = JSON.parse(fs.readFileSync(path.join(root, "public/runtime-content/runtime-asset-manifest.json"), "utf8"));
const mappings = new Map((manifest.mappings ?? []).map((mapping) => [`${mapping.chapter_id}:${mapping.runtime_art_key}`, mapping]));
const selfTest = process.argv.includes("--self-test-missing-art");
const extensions = ["webp", "png", "jpg", "jpeg", "svg"];
const packagedFolders = ["bg", "portrait", "threat", "poster", "teaser", "items", ""];

function findFile(names) {
  for (const name of names) {
    const publicPath = path.join(root, "public/generated/images", name);
    if (fs.existsSync(publicPath)) return path.relative(root, publicPath).replaceAll(path.sep, "/");
    for (const folder of packagedFolders) {
      const packagedPath = path.join(root, "private/generated/packaged/images", folder, name);
      if (fs.existsSync(packagedPath)) return path.relative(root, packagedPath).replaceAll(path.sep, "/");
    }
  }
  return null;
}

function resolveFile(runtimeKey, mapping) {
  const direct = findFile(extensions.map((extension) => `${runtimeKey}.${extension}`));
  if (direct) return direct;
  if (!mapping) return null;
  const filenameStem = String(mapping.filename_target ?? "").replace(/\.[^.]+$/u, "");
  return findFile([
    mapping.filename_target,
    ...extensions.flatMap((extension) => [`${mapping.art_key_final}.${extension}`, `${filenameStem}.${extension}`])
  ].filter(Boolean));
}

const parts = [];
for (const [partId, from, to] of [["P1", 1, 5], ["P2", 6, 10], ["P3", 11, 15], ["P4", 16, 20]]) {
  const art = new Set();
  for (let chapterNumber = from; chapterNumber <= to; chapterNumber += 1) {
    const chapterId = `CH${String(chapterNumber).padStart(2, "0")}`;
    for (const event of pack.chapters[chapterId].events) if (event.presentation?.art_key) art.add(`${chapterId}:${event.presentation.art_key}`);
  }
  if (selfTest && partId === "P4") art.add("CH20:__missing_self_test__");
  const rows = [...art].map((key) => {
    const mapping = mappings.get(key) ?? null;
    const runtimeKey = key.split(":").slice(1).join(":");
    const resolvedFile = resolveFile(runtimeKey, mapping);
    return {
      runtime_key: key,
      mapped: Boolean(mapping) || Boolean(resolvedFile),
      resolved: Boolean(resolvedFile),
      target: mapping?.filename_target ?? resolvedFile,
      resolved_file: resolvedFile
    };
  });
  parts.push({ part_id: partId, runtime_art_keys: rows.length, mapped: rows.filter((row) => row.mapped).length, resolved: rows.filter((row) => row.resolved).length, missing: rows.filter((row) => !row.resolved) });
}
const pass = parts.every((part) => part.missing.length === 0);
if (selfTest) {
  if (pass) process.exit(1);
  console.log("[part1-4-assets] negative missing art detected");
  process.exit(0);
}
const report = {
  schema: "donggrol.part1_4.asset_production_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  status: pass ? "runtime_art_paths_resolved_visual_review_separate" : "missing_runtime_art_requires_generation",
  visual_quality_proven: false,
  visual_quality_requirement: "Path resolution does not prove composition, readability, originality, or physical-device presentation quality.",
  release_go_allowed: false,
  parts
};
fs.writeFileSync(path.join(root, "docs/ops/PART1_4_ASSET_PRODUCTION_AUDIT.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
fs.writeFileSync(path.join(root, "docs/ops/PART1_4_ASSET_PRODUCTION_AUDIT.md"), ["# P1-P4 Asset Production Audit", "", `- pass: ${pass}`, `- status: ${report.status}`, "- visual quality proven: false", "- release GO: false", "", `> ${report.visual_quality_requirement}`, "", "| Part | Art keys | Mapped | Resolved | Missing |", "| --- | ---: | ---: | ---: | ---: |", ...parts.map((part) => `| ${part.part_id} | ${part.runtime_art_keys} | ${part.mapped} | ${part.resolved} | ${part.missing.length} |`), ""].join("\n"), "utf8");
console.log(`[part1-4-assets] pass=${pass} ${parts.map((part) => `${part.part_id}:${part.resolved}/${part.runtime_art_keys}`).join(" ")}`);
if (!pass) process.exit(1);
