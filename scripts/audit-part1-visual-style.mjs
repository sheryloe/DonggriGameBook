import { readdir, stat, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const cli = new Map(process.argv.slice(2).map((arg) => {
  const split = arg.indexOf("=");
  return split < 0 ? [arg, true] : [arg.slice(0, split), arg.slice(split + 1)];
}));
const IMAGE_ROOT = path.resolve(ROOT, String(cli.get("--root") ?? path.join("public", "generated", "images")));
const OUTPUT = path.resolve(ROOT, String(cli.get("--output") ?? path.join("output", "p1-visual-audit")));
for (const target of [IMAGE_ROOT, OUTPUT]) {
  const relative = path.relative(ROOT, target);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) throw new Error(`path_boundary:${target}`);
}
const all = (await readdir(IMAGE_ROOT)).sort();

const groups = {
  backgrounds: all.filter((name) => /^bg_ch0[1-5]_.*\.webp$/u.test(name) && !/_v01\.webp$/u.test(name)),
  posters_teasers: all.filter((name) => /^(?:poster|teaser)_ch0[1-5]_.*\.webp$/u.test(name) && !/_v01\.webp$/u.test(name)),
  portraits: all.filter((name) => /^portrait_npc_.*_ch0[1-5]_(?:anchor|support)(?:_v01)?\.webp$/u.test(name)),
  busts: all.filter((name) => /^bust_.*\.png$/u.test(name)),
  threats_scenes: all.filter((name) => (
    /^(?:threat_(?:editing|mirror|picker|sluice|vista)|boss_p1|p1_ch0[1-5]_|p1_survival_).*(?:\.webp|\.jpe?g|\.png)$/u.test(name)
    && !/_v01\.(?:webp|jpe?g|png)$/u.test(name)
  )),
};

async function contactSheet(name, files) {
  if (files.length === 0) return { name, output: null, count: 0, files: [] };
  const cellWidth = 320;
  const cellHeight = 240;
  const labelHeight = 44;
  const columns = 4;
  const rows = Math.ceil(files.length / columns);
  const composites = [];
  const records = [];
  for (let index = 0; index < files.length; index += 1) {
    const file = files[index];
    const source = path.join(IMAGE_ROOT, file);
    const metadata = await sharp(source).metadata();
    const image = await sharp(source).resize(cellWidth, cellHeight - labelHeight, { fit: "cover" }).png().toBuffer();
    const escaped = file.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    const label = Buffer.from(`<svg width="${cellWidth}" height="${labelHeight}"><rect width="100%" height="100%" fill="#0d151b"/><text x="8" y="18" fill="#e8f0ef" font-family="Arial" font-size="11">${escaped.slice(0, 46)}</text><text x="8" y="35" fill="#7fc9c4" font-family="Arial" font-size="10">${metadata.width}x${metadata.height} · ${metadata.format}</text></svg>`);
    const left = index % columns * cellWidth;
    const top = Math.floor(index / columns) * cellHeight;
    composites.push({ input: image, left, top }, { input: label, left, top: top + cellHeight - labelHeight });
    records.push({ file, bytes: (await stat(source)).size, width: metadata.width, height: metadata.height, format: metadata.format });
  }
  const output = path.join(OUTPUT, `${name}-contact.png`);
  await sharp({ create: { width: columns * cellWidth, height: rows * cellHeight, channels: 4, background: "#080d10" } }).composite(composites).png().toFile(output);
  return { name, output: path.relative(ROOT, output).replaceAll("\\", "/"), count: files.length, files: records };
}

await mkdir(OUTPUT, { recursive: true });
const reports = [];
for (const [name, files] of Object.entries(groups)) reports.push(await contactSheet(name, files));
const report = { schema: "donggrol.p1_visual_style_audit.v1", generated_at: new Date().toISOString(), groups: reports };
await writeFile(path.join(OUTPUT, "visual-inventory.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
console.log(JSON.stringify({ pass: true, groups: reports.map(({ name, output, count }) => ({ name, output, count })) }, null, 2));
