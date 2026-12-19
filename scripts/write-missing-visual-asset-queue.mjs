import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const audit = JSON.parse(fs.readFileSync(path.join(root, "docs", "ops", "PART1_4_ASSET_PRODUCTION_AUDIT.json"), "utf8"));
const runtimeManifest = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "runtime-asset-manifest.json"), "utf8"));
const master = JSON.parse(fs.readFileSync(path.join(root, "private", "prompts", "antigravity", "master", "MASTER_ASSET_MANIFEST.json"), "utf8"));
const mappingByKey = new Map((runtimeManifest.mappings ?? []).map((mapping) => [`${mapping.chapter_id}:${mapping.runtime_art_key}`, mapping]));
const assetByArtKey = new Map((master.assets ?? []).map((asset) => [asset.art_key_final, asset]));
const seen = new Set();
const tasks = [];

for (const part of audit.parts ?? []) {
  for (const missing of part.missing ?? []) {
    const mapping = mappingByKey.get(missing.runtime_key);
    if (!mapping || seen.has(mapping.art_key_final)) continue;
    seen.add(mapping.art_key_final);
    const asset = assetByArtKey.get(mapping.art_key_final);
    tasks.push({
      task_id: `visual:${mapping.art_key_final}`,
      part_id: part.part_id,
      chapter_id: mapping.chapter_id,
      runtime_art_keys: (runtimeManifest.mappings ?? []).filter((entry) => entry.chapter_id === mapping.chapter_id && entry.art_key_final === mapping.art_key_final).map((entry) => entry.runtime_art_key),
      asset_type: asset?.asset_type ?? "unknown",
      art_key_final: mapping.art_key_final,
      filename_target: mapping.filename_target,
      prompt_file: asset?.prompt_file ?? null,
      ratio: asset?.ratio ?? null,
      inbox_target: asset ? `${asset.drop_inbox_path}/${asset.filename_target}` : null,
      packaged_target: asset ? `${asset.sync_target_path}${asset.filename_target}` : null,
      public_runtime_target: `public/generated/images/${mapping.art_key_final}.webp`,
      status: "generation_required",
      human_art_review_required: true,
      generated_claim: false
    });
  }
}

const report = {
  schema: "donggrol.part1_4.missing_visual_asset_queue.v1",
  generated_at: new Date().toISOString(),
  status: tasks.length ? "generation_required" : "no_missing_runtime_visuals",
  task_count: tasks.length,
  tasks,
  release_go_allowed: false
};
fs.writeFileSync(path.join(root, "docs", "ops", "PART1_4_MISSING_VISUAL_ASSET_QUEUE.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
fs.writeFileSync(path.join(root, "docs", "ops", "PART1_4_MISSING_VISUAL_ASSET_QUEUE.md"), [
  "# P1-P4 Missing Visual Asset Queue",
  "",
  `- status: ${report.status}`,
  `- tasks: ${tasks.length}`,
  "- release GO: false",
  "",
  "| Part | Chapter | Art key | Runtime keys | Target | Status |",
  "| --- | --- | --- | --- | --- | --- |",
  ...tasks.map((task) => `| ${task.part_id} | ${task.chapter_id} | ${task.art_key_final} | ${task.runtime_art_keys.join(", ")} | ${task.filename_target} | ${task.status} |`),
  "",
  "Generated files require visual inspection, sync, hash capture, runtime binding audit, and a new production build before they can count as evidence.",
  ""
].join("\n"), "utf8");
console.log(`[missing-visual-assets] tasks=${tasks.length} status=${report.status}`);
