import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const report = JSON.parse(fs.readFileSync("docs/ops/PART1_STEP16_VISUAL_QUEUE.json", "utf8"));
const outputRoot = "E:/DonggriPlatform_Asset/generated-images/DonggrolGameBook/2026-09-01/p1-9500-step16/review-sheets-v2";
if (fs.existsSync(outputRoot)) throw new Error(`review root already exists: ${outputRoot}`);
fs.mkdirSync(outputRoot, { recursive: true });

const groups = {
  identity: ["identity"],
  environment: ["environment"],
  paint_poster: ["paint_over", "poster"],
  aftermath_threat: ["aftermath", "threat"],
  endings: ["ending"]
};
const escapeXml = (value) => value.replace(/[&<>]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[char]);

for (const [name, categories] of Object.entries(groups)) {
  const rows = report.rows.filter((row) => categories.includes(row.category));
  const width = 300;
  const height = 210;
  const columns = 3;
  const composites = [];
  for (const [index, row] of rows.entries()) {
    const left = (index % columns) * width;
    const top = Math.floor(index / columns) * height;
    const thumb = await sharp(row.observed_path).resize({ width, height: 165, fit: "contain", background: "#111318" }).png().toBuffer();
    composites.push({ input: thumb, left, top });
    const label = Buffer.from(`<svg width="300" height="45"><rect width="300" height="45" fill="#0b0d10"/><text x="8" y="18" font-size="12" fill="#f0f0f0" font-family="Arial">${escapeXml(row.asset_id.slice(0, 38))}</text><text x="8" y="35" font-size="10" fill="#9ccfd6" font-family="Arial">${escapeXml(row.disposition)}</text></svg>`);
    composites.push({ input: label, left, top: top + 165 });
  }
  const rowsHigh = Math.ceil(rows.length / columns);
  await sharp({ create: { width: columns * width, height: rowsHigh * height, channels: 3, background: "#050708" } }).composite(composites).png().toFile(path.join(outputRoot, `${name}.png`));
}

console.log(JSON.stringify({ pass: true, output_root: outputRoot, sheets: Object.keys(groups).length }, null, 2));
