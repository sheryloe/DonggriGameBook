import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const imageDir = path.join(root, "public", "generated", "images");
const overridePath = path.join(root, "packages", "app-runtime", "src", "assets", "runtimeArtOverrides.json");
const reportJsonPath = path.join(root, "docs", "ops", "PART4_CAMPAIGN_RECALL_ASSETS.json");
const reportMdPath = path.join(root, "docs", "ops", "PART4_CAMPAIGN_RECALL_ASSETS.md");

const scenes = [
  {
    assetId: "ch20_recall_p1",
    palette: { sky: "#171a20", ground: "#292b2f", primary: "#b9c0c7", accent: "#e44f55", signal: "#f0b84c" },
    motif: "ash_signal"
  },
  {
    assetId: "ch20_recall_p2",
    palette: { sky: "#10252a", ground: "#173a41", primary: "#72c8c5", accent: "#f05b54", signal: "#f1c453" },
    motif: "flooded_manifest"
  },
  {
    assetId: "ch20_recall_p3",
    palette: { sky: "#18202c", ground: "#24364a", primary: "#b6dce7", accent: "#df5ca0", signal: "#75d39b" },
    motif: "frozen_relay"
  }
];

function hash(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function lineField(color, opacity, yStart, count, step, skew) {
  return Array.from({ length: count }, (_, index) => {
    const y = yStart + index * step;
    return `<path d="M ${-80 + index * skew} ${y} L ${1680 - index * skew} ${y + 40}" fill="none" stroke="${color}" stroke-width="${index % 4 === 0 ? 3 : 1}" opacity="${opacity}"/>`;
  }).join("\n");
}

function ashSignal(scene) {
  const { palette } = scene;
  return `
    <path d="M0 690 L220 568 L420 626 L610 500 L812 588 L1030 474 L1245 570 L1600 430 L1600 900 L0 900 Z" fill="${palette.ground}"/>
    <path d="M78 660 L350 492 L525 515 L355 676 Z" fill="#34363b" stroke="${palette.primary}" stroke-width="5" opacity=".9"/>
    <path d="M420 617 L642 462 L790 510 L615 678 Z" fill="#24272d" stroke="#747b82" stroke-width="4"/>
    <path d="M1060 560 L1260 405 L1438 474 L1230 652 Z" fill="#30343a" stroke="#757d84" stroke-width="5"/>
    <circle cx="466" cy="432" r="47" fill="#11151a" stroke="${palette.accent}" stroke-width="8"/>
    <path d="M430 490 Q466 448 502 490 L526 650 L407 650 Z" fill="#15191f" stroke="${palette.primary}" stroke-width="6"/>
    <circle cx="1018" cy="405" r="39" fill="#11151a" stroke="${palette.signal}" stroke-width="7"/>
    <path d="M986 453 Q1018 420 1050 453 L1070 596 L965 596 Z" fill="#181d23" stroke="#a9b0b7" stroke-width="5"/>
    <path d="M491 421 C690 260 835 545 1008 402" fill="none" stroke="${palette.signal}" stroke-width="9" opacity=".78"/>
    <path d="M491 421 C690 330 838 470 1008 402" fill="none" stroke="${palette.accent}" stroke-width="3" opacity=".9"/>
    ${Array.from({ length: 18 }, (_, index) => `<circle cx="${170 + index * 79}" cy="${180 + (index % 5) * 43}" r="${3 + (index % 3)}" fill="${index % 4 === 0 ? palette.accent : palette.primary}" opacity="${0.22 + (index % 4) * 0.08}"/>`).join("\n")}
  `;
}

function floodedManifest(scene) {
  const { palette } = scene;
  return `
    <path d="M0 610 C240 555 355 690 575 625 C825 548 965 686 1208 610 C1398 550 1505 598 1600 570 L1600 900 L0 900 Z" fill="${palette.ground}"/>
    <path d="M0 680 C250 615 388 746 620 668 C850 590 1032 742 1270 655 C1430 598 1536 640 1600 622" fill="none" stroke="${palette.primary}" stroke-width="12" opacity=".78"/>
    <path d="M0 762 C245 700 405 818 635 750 C880 675 1030 820 1284 735 C1425 688 1520 704 1600 690" fill="none" stroke="#3f8990" stroke-width="7" opacity=".8"/>
    <path d="M198 520 L198 254 L230 254 L230 502 M200 295 L410 295 M365 295 L365 538" fill="none" stroke="#7e9395" stroke-width="13"/>
    <path d="M1040 507 L1040 210 L1074 210 L1074 490 M1060 256 L1370 256 M1308 256 L1308 515" fill="none" stroke="#6f8589" stroke-width="14"/>
    <path d="M420 250 L742 210 L804 496 L475 535 Z" fill="#d7d0b7" stroke="#171c20" stroke-width="8" transform="rotate(-5 610 370)"/>
    <path d="M520 302 L723 277 M503 352 L738 325 M495 404 L748 378 M486 455 L758 430" stroke="#42575b" stroke-width="10" opacity=".75"/>
    <circle cx="693" cy="447" r="48" fill="none" stroke="${palette.accent}" stroke-width="15" opacity=".85"/>
    <path d="M820 270 L949 246 L1000 508 L856 530 Z" fill="#c7c1ab" stroke="#172126" stroke-width="7" transform="rotate(7 910 390)"/>
    <path d="M856 324 L958 307 M864 367 L968 350 M873 411 L978 393" stroke="#455a5e" stroke-width="8"/>
    ${Array.from({ length: 20 }, (_, index) => `<rect x="${95 + index * 72}" y="${585 + (index % 4) * 39}" width="${35 + (index % 3) * 10}" height="${8 + (index % 2) * 5}" rx="2" fill="${index % 5 === 0 ? palette.signal : palette.primary}" opacity="${0.25 + (index % 4) * 0.1}" transform="rotate(${index % 2 ? -8 : 6} ${95 + index * 72} ${585 + (index % 4) * 39})"/>`).join("\n")}
  `;
}

function frozenRelay(scene) {
  const { palette } = scene;
  return `
    <path d="M0 642 L190 580 L360 618 L560 548 L720 630 L920 520 L1115 596 L1335 500 L1600 590 L1600 900 L0 900 Z" fill="${palette.ground}"/>
    <path d="M210 596 L280 250 L350 596 M248 415 L315 415 M235 492 L330 492" fill="none" stroke="#839dae" stroke-width="18"/>
    <circle cx="280" cy="225" r="70" fill="none" stroke="${palette.primary}" stroke-width="13"/>
    <path d="M232 225 A48 48 0 0 1 328 225 M247 225 A33 33 0 0 1 313 225" fill="none" stroke="${palette.signal}" stroke-width="8"/>
    <path d="M1030 592 L1100 280 L1170 592 M1062 432 L1138 432 M1045 510 L1155 510" fill="none" stroke="#7d94a8" stroke-width="18"/>
    <circle cx="1100" cy="252" r="63" fill="none" stroke="${palette.accent}" stroke-width="11"/>
    <path d="M346 310 C565 172 766 432 1038 312" fill="none" stroke="${palette.signal}" stroke-width="9" opacity=".8"/>
    <path d="M346 346 C590 245 775 493 1038 352" fill="none" stroke="${palette.accent}" stroke-width="5" opacity=".72"/>
    <rect x="535" y="420" width="350" height="235" rx="8" fill="#111a24" stroke="${palette.primary}" stroke-width="7"/>
    <path d="M585 600 L585 510 L645 510 L645 548 L705 548 L705 472 L765 472 L765 580 L825 580 L825 448" fill="none" stroke="${palette.signal}" stroke-width="14"/>
    <path d="M545 443 L874 443 M545 490 L874 490 M545 537 L874 537 M545 584 L874 584 M545 631 L874 631" stroke="#5e7183" stroke-width="2" opacity=".45"/>
    ${Array.from({ length: 22 }, (_, index) => `<path d="M ${85 + index * 67} ${170 + (index % 6) * 52} l ${18 + (index % 4) * 7} ${25 + (index % 3) * 10} l ${-31 - (index % 2) * 8} ${11 + (index % 5) * 4}" fill="none" stroke="${index % 5 === 0 ? palette.accent : palette.primary}" stroke-width="${2 + (index % 3)}" opacity="${0.25 + (index % 4) * 0.1}"/>`).join("\n")}
  `;
}

function render(scene) {
  const motif = scene.motif === "ash_signal" ? ashSignal(scene) : scene.motif === "flooded_manifest" ? floodedManifest(scene) : frozenRelay(scene);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900" role="img" aria-label="Campaign memory scene">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${scene.palette.sky}"/><stop offset="1" stop-color="${scene.palette.ground}"/></linearGradient>
    <radialGradient id="focus" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="${scene.palette.primary}" stop-opacity=".2"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    <filter id="soft"><feGaussianBlur stdDeviation="18"/></filter>
  </defs>
  <rect width="1600" height="900" fill="url(#sky)"/>
  <ellipse cx="800" cy="390" rx="620" ry="270" fill="url(#focus)" filter="url(#soft)"/>
  ${lineField(scene.palette.primary, 0.08, 90, 16, 43, 3)}
  ${motif}
  <path d="M0 842 C320 800 520 875 820 830 C1110 786 1375 858 1600 812 L1600 900 L0 900 Z" fill="#080b0f" opacity=".88"/>
</svg>\n`;
}

fs.mkdirSync(imageDir, { recursive: true });
const assets = scenes.map((scene) => {
  const svg = render(scene);
  const fileName = `${scene.assetId}.svg`;
  const filePath = path.join(imageDir, fileName);
  fs.writeFileSync(filePath, svg, "utf8");
  return {
    asset_id: scene.assetId,
    chapter_id: "CH20",
    runtime_art_keys: [scene.assetId],
    src: `/generated/images/${fileName}`,
    width: 1600,
    height: 900,
    embedded_text_nodes: (svg.match(/<text\b/gu) ?? []).length,
    shape_nodes: (svg.match(/<(?:path|rect|circle|ellipse|polygon|line)\b/gu) ?? []).length,
    bytes: Buffer.byteLength(svg),
    sha256: hash(svg),
    human_visual_quality_proven: false
  };
});

const overrides = JSON.parse(fs.readFileSync(overridePath, "utf8"));
const keys = new Set(assets.flatMap((asset) => asset.runtime_art_keys));
overrides.mappings = [
  ...overrides.mappings.filter((mapping) => !mapping.runtime_art_keys.some((key) => keys.has(key))),
  ...assets.map((asset) => ({ chapter_id: "CH20", runtime_art_keys: asset.runtime_art_keys, src: asset.src }))
];
fs.writeFileSync(overridePath, `${JSON.stringify(overrides, null, 2)}\n`, "utf8");

const report = {
  schema: "donggrol.part4.campaign_recall_assets.v1",
  generated_at: new Date().toISOString(),
  status: "three_campaign_recall_assets_bound_human_review_pending",
  assets,
  human_visual_quality_proven: false,
  release_go_allowed: false
};
fs.writeFileSync(reportJsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
fs.writeFileSync(reportMdPath, `${[
  "# P4 Campaign Recall Assets",
  "",
  `- assets: ${assets.length}`,
  "- dimensions: `1600x900`",
  "- embedded text: `0`",
  "- human visual quality: `false`",
  "- release GO: `false`",
  "",
  "| Asset | Shapes | Bytes | SHA-256 |",
  "| --- | ---: | ---: | --- |",
  ...assets.map((asset) => `| ${asset.asset_id} | ${asset.shape_nodes} | ${asset.bytes} | \`${asset.sha256}\` |`),
  ""
].join("\n")}\n`, "utf8");

console.log(`[part4-campaign-recall-assets] assets=${assets.length} minShapes=${Math.min(...assets.map((asset) => asset.shape_nodes))} releaseGo=false`);
