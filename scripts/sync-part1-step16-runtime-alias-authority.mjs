import { createHash, randomUUID } from "node:crypto";
import { constants, copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const QUEUE = JSON.parse(readFileSync(path.join(ROOT, "docs/ops/PART1_STEP16_VISUAL_QUEUE.json"), "utf8"));
const PRIVATE_ALIAS = path.join(ROOT, "private/prompts/antigravity/master/RUNTIME_ART_KEY_ALIAS.json");
const PUBLIC_ALIAS = path.join(ROOT, "public/runtime-content/runtime-asset-manifest.json");
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-01\p1-9500-step16-alias-authority`;
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const chapterFor = (row) => {
  const match = /_ch(0[1-5])(?:_|$)/iu.exec(row.asset_id);
  if (match) return `CH${match[1]}`;
  if (row.category === "ending") return "CH05";
  return { boss_editing_aberration: "CH01", boss_cheongeum: "CH02", boss_glassgarden: "CH03" }[row.asset_id];
};
const selected = QUEUE.rows.filter((row) => row.disposition === "review_candidate").map((row) => ({ ...row, chapter_id: chapterFor(row), filename: `${row.asset_id}_step16_v01.webp` }));
if (selected.length !== 31 || selected.some((row) => !row.chapter_id)) throw new Error("selection_contract_drift");
const update = (manifest) => {
  const next = structuredClone(manifest);
  for (const asset of selected) {
    const projection = { chapter_id: asset.chapter_id, runtime_art_key: asset.asset_id, asset_id: asset.asset_id, art_key_final: asset.asset_id, filename_target: asset.filename };
    const existing = next.mappings.find((row) => row.chapter_id === asset.chapter_id && row.runtime_art_key === asset.asset_id);
    if (existing) Object.assign(existing, projection);
    else next.mappings.push(projection);
  }
  next.mappings.sort((a, b) => `${a.chapter_id}:${a.runtime_art_key}`.localeCompare(`${b.chapter_id}:${b.runtime_art_key}`, "en"));
  if ("mapping_count" in next) next.mapping_count = next.mappings.length;
  if ("generated_at" in next) next.generated_at = new Date().toISOString();
  if (Array.isArray(next.known_art_keys)) {
    next.known_art_keys = [...new Set([...next.known_art_keys, ...selected.map((row) => row.asset_id)])].sort((a, b) => a.localeCompare(b, "en"));
  }
  return `${JSON.stringify(next, null, 2)}\n`;
};

mkdirSync(BACKUP_ROOT, { recursive: true });
const attempt = path.join(BACKUP_ROOT, `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`);
mkdirSync(attempt, { recursive: false });
for (const source of [PRIVATE_ALIAS, PUBLIC_ALIAS]) {
  const backup = path.join(attempt, path.basename(path.dirname(source)), path.basename(source));
  mkdirSync(path.dirname(backup), { recursive: true });
  copyFileSync(source, backup, constants.COPYFILE_EXCL);
  if (sha256(readFileSync(source)) !== sha256(readFileSync(backup))) throw new Error(`backup_hash_mismatch:${source}`);
}
const privateText = update(JSON.parse(readFileSync(PRIVATE_ALIAS, "utf8")));
const publicText = update(JSON.parse(readFileSync(PUBLIC_ALIAS, "utf8")));
writeFileSync(PRIVATE_ALIAS, privateText, "utf8");
writeFileSync(PUBLIC_ALIAS, publicText, "utf8");
const report = { schema: "donggrol.p1_step16_alias_authority_sync.v1", pass: true, selected: 31, private_mappings: JSON.parse(privateText).mappings.length, public_p1_mappings: JSON.parse(publicText).mappings.filter((row) => /^CH0[1-5]$/u.test(row.chapter_id)).length, backup_dir: attempt, private_sha256: sha256(Buffer.from(privateText)), public_sha256: sha256(Buffer.from(publicText)) };
writeFileSync(path.join(attempt, "result.json"), `${JSON.stringify(report, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
console.log(JSON.stringify(report, null, 2));
