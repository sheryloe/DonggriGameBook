import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const imageRoot = path.join(root, "public", "generated", "images");
const opsRoot = path.join(root, "docs", "ops");
const overridePath = path.join(root, "packages", "app-runtime", "src", "assets", "runtimeArtOverrides.json");

function people(startX, y, count, gap, scale = 1, fill = "#10171b") {
  return Array.from({ length: count }, (_, index) => {
    const x = startX + index * gap;
    const height = (54 + (index % 4) * 10) * scale;
    return `<circle cx="${x}" cy="${y - height}" r="${9 * scale}" fill="${fill}"/><path d="M${x - 15 * scale} ${y}L${x - 11 * scale} ${y - height + 10 * scale}Q${x} ${y - height - 2 * scale} ${x + 11 * scale} ${y - height + 10 * scale}L${x + 15 * scale} ${y}Z" fill="${fill}"/>`;
  }).join("");
}

function frame(id, palette, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900" role="img" data-scene="${id}">
<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${palette.sky}"/><stop offset="1" stop-color="${palette.horizon}"/></linearGradient>
  <linearGradient id="ground" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${palette.groundA}"/><stop offset="1" stop-color="${palette.groundB}"/></linearGradient>
  <radialGradient id="glowA"><stop stop-color="${palette.accentA}" stop-opacity=".95"/><stop offset="1" stop-color="${palette.accentA}" stop-opacity="0"/></radialGradient>
  <radialGradient id="glowB"><stop stop-color="${palette.accentB}" stop-opacity=".9"/><stop offset="1" stop-color="${palette.accentB}" stop-opacity="0"/></radialGradient>
  <filter id="blur"><feGaussianBlur stdDeviation="16"/></filter>
  <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".68" numOctaves="3" seed="20"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 .1 0"/></filter>
</defs>
<rect width="1600" height="900" fill="url(#sky)"/>
<path d="M0 360L175 306 330 342 520 275 710 334 905 250 1090 322 1282 278 1452 330 1600 292V615H0Z" fill="${palette.ridge}" opacity=".78"/>
<path d="M0 574C255 505 442 610 675 548S1085 500 1270 554s245 50 330 28V900H0Z" fill="url(#ground)"/>
${body}
<rect width="1600" height="900" filter="url(#grain)" opacity=".14"/>
</svg>`;
}

const order = { sky: "#0c1115", horizon: "#4c4140", groundA: "#243036", groundB: "#11191d", ridge: "#202a2f", accentA: "#e15249", accentB: "#f3bd51" };
const witness = { sky: "#07131d", horizon: "#30344b", groundA: "#173445", groundB: "#0b1822", ridge: "#172a38", accentA: "#7edce3", accentB: "#d76691" };
const solidarity = { sky: "#0b1516", horizon: "#405047", groundA: "#24423f", groundB: "#101c1e", ridge: "#243633", accentA: "#70d4b2", accentB: "#efb94f" };

const scenes = [
  {
    id: "ch20_route_order",
    palette: order,
    body: `<rect x="300" y="174" width="1000" height="476" fill="#172024"/><rect x="364" y="220" width="872" height="390" fill="#0c1418"/>
<path d="M520 220V610M680 220V610M840 220V610M1000 220V610M1160 220V610" stroke="#667174" stroke-width="18"/>
<path d="M364 308H1236M364 430H1236M364 552H1236" stroke="#4f5b5d" stroke-width="15"/>
<path d="M800 190V670" stroke="#d8dcda" stroke-width="9"/><path d="M795 190V670" stroke="#e15249" stroke-width="4"/>
<circle cx="566" cy="284" r="86" fill="url(#glowB)"/><circle cx="566" cy="284" r="14" fill="#f3bd51"/>
<circle cx="1036" cy="284" r="86" fill="url(#glowA)"/><circle cx="1036" cy="284" r="14" fill="#e15249"/>
<path d="M105 702H654M946 702H1495M170 756H620M980 756H1430" stroke="#8c9798" stroke-width="10"/>
<path d="M178 640V812M320 630V798M470 624V790M1130 624V790M1280 630V798M1422 640V812" stroke="#687476" stroke-width="12"/>
${people(135, 826, 11, 48, .84)}${people(960, 826, 11, 48, .84)}
<path d="M650 648L798 615 950 648" fill="none" stroke="#f3bd51" stroke-width="9" stroke-dasharray="21 16"/>`
  },
  {
    id: "ch20_route_witness",
    palette: witness,
    body: `<path d="M800 95V610M690 610L800 95 910 610M735 395H865M712 510H888" fill="none" stroke="#344e5c" stroke-width="20"/>
<circle cx="800" cy="112" r="112" fill="url(#glowA)"/><circle cx="800" cy="112" r="17" fill="#7edce3"/>
<rect x="165" y="268" width="390" height="270" fill="#12232d"/><rect x="1045" y="268" width="390" height="270" fill="#211d31"/>
<path d="M205 320H515M205 378H515M205 436H515M1085 320H1395M1085 378H1395M1085 436H1395" stroke="#7a919a" stroke-width="12"/>
<circle cx="360" cy="496" r="76" fill="url(#glowA)"/><circle cx="1240" cy="496" r="76" fill="url(#glowB)"/>
<path d="M745 205Q580 245 490 382M855 205Q1020 245 1110 382M718 165Q450 214 305 390M882 165Q1150 214 1295 390" fill="none" stroke="#8bdce2" stroke-opacity=".58" stroke-width="7"/>
<path d="M70 704L565 582 690 638M1530 704L1035 582 910 638" fill="none" stroke="#7d8f98" stroke-width="12"/>
${people(95, 824, 10, 50, .83)}${people(1055, 824, 10, 50, .83)}
<path d="M612 653L800 610 988 653" fill="none" stroke="#d76691" stroke-width="10" stroke-dasharray="18 15"/>`
  },
  {
    id: "ch20_route_solidarity",
    palette: solidarity,
    body: `<path d="M110 620L510 310 716 415 800 645 884 415 1090 310 1490 620 1320 770 972 590 800 730 628 590 280 770Z" fill="#192729"/>
<path d="M510 310L690 418M1090 310L910 418" stroke="#70d4b2" stroke-width="12"/>
<path d="M800 645V206" stroke="#d4d8c6" stroke-width="17"/><path d="M790 460L714 350M810 460L886 350" stroke="#efb94f" stroke-width="13"/>
<path d="M0 782L565 566 715 638M1600 782L1035 566 885 638" fill="none" stroke="#7fa098" stroke-width="16"/>
<path d="M85 734L590 552M1515 734L1010 552" stroke="#70d4b2" stroke-opacity=".55" stroke-width="8"/>
<circle cx="612" cy="486" r="92" fill="url(#glowA)"/><circle cx="988" cy="486" r="92" fill="url(#glowB)"/>
${people(70, 834, 13, 49, .86)}${people(930, 834, 13, 49, .86)}
${people(642, 755, 7, 52, .9, "#152123")}
<path d="M634 664Q800 590 966 664" fill="none" stroke="#efb94f" stroke-width="9" stroke-dasharray="24 15"/>`
  },
  {
    id: "ch20_result_order",
    palette: order,
    body: `<path d="M280 205H1320V690H280Z" fill="#151e22"/><path d="M360 270H1240V626H360Z" fill="#273136"/>
<path d="M470 270V626M635 270V626M800 270V626M965 270V626M1130 270V626" stroke="#899293" stroke-width="18"/>
<path d="M360 372H1240M360 492H1240" stroke="#4d585a" stroke-width="14"/>
<path d="M522 442Q800 515 1078 442" fill="none" stroke="#e15249" stroke-width="18"/><path d="M566 474Q800 540 1034 474" fill="none" stroke="#f3bd51" stroke-width="8"/>
<circle cx="540" cy="338" r="86" fill="url(#glowA)"/><circle cx="1060" cy="338" r="86" fill="url(#glowB)"/>
<path d="M85 710H625M975 710H1515" stroke="#9ca5a5" stroke-width="13"/><path d="M150 770H600M1000 770H1450" stroke="#667274" stroke-width="10"/>
${people(105, 838, 11, 49, .8)}${people(1000, 838, 11, 49, .8)}
<path d="M640 690H960" stroke="#e15249" stroke-width="12" stroke-dasharray="25 18"/>`
  },
  {
    id: "ch20_result_witness",
    palette: witness,
    body: `<rect x="315" y="202" width="970" height="470" fill="#12232d"/><rect x="375" y="260" width="350" height="340" fill="#0b171f"/><rect x="875" y="260" width="350" height="340" fill="#19192a"/>
<path d="M420 320H680M420 380H680M420 440H680M420 500H680M920 320H1180M920 380H1180M920 440H1180M920 500H1180" stroke="#7c979f" stroke-width="12"/>
<path d="M800 128V700M760 250L800 128 840 250" fill="none" stroke="#345463" stroke-width="18"/>
<circle cx="800" cy="140" r="105" fill="url(#glowA)"/><circle cx="800" cy="140" r="16" fill="#7edce3"/>
<path d="M740 208Q590 225 493 320M860 208Q1010 225 1107 320M710 174Q450 190 288 365M890 174Q1150 190 1312 365" fill="none" stroke="#7edce3" stroke-opacity=".52" stroke-width="7"/>
<circle cx="550" cy="560" r="78" fill="url(#glowA)"/><circle cx="1050" cy="560" r="78" fill="url(#glowB)"/>
${people(140, 830, 12, 50, .82)}${people(890, 830, 12, 50, .82)}
<path d="M470 708Q800 628 1130 708" fill="none" stroke="#d76691" stroke-width="10" stroke-dasharray="20 16"/>`
  },
  {
    id: "ch20_result_solidarity",
    palette: solidarity,
    body: `<path d="M270 670L475 260 704 350 800 610 896 350 1125 260 1330 670 1125 770 920 590 800 742 680 590 475 770Z" fill="#172528"/>
<path d="M475 260L705 350M1125 260L895 350" stroke="#70d4b2" stroke-width="14"/>
<path d="M800 610V148" stroke="#9eb6ad" stroke-width="20"/><path d="M800 435L730 330M800 435L870 330" stroke="#efb94f" stroke-width="14"/>
<path d="M0 824L614 566 735 650M1600 824L986 566 865 650" fill="none" stroke="#83a69d" stroke-width="17"/>
<circle cx="614" cy="510" r="94" fill="url(#glowA)"/><circle cx="986" cy="510" r="94" fill="url(#glowB)"/>
${people(60, 842, 14, 49, .86)}${people(900, 842, 14, 49, .86)}
${people(620, 774, 8, 52, .92, "#142124")}
<path d="M565 708Q800 598 1035 708" fill="none" stroke="#efb94f" stroke-width="11" stroke-dasharray="24 16"/>`
  }
];

fs.mkdirSync(imageRoot, { recursive: true });
fs.mkdirSync(opsRoot, { recursive: true });
const assets = scenes.map((scene) => {
  const source = frame(scene.id, scene.palette, scene.body);
  if (/<text\b/iu.test(source)) throw new Error(`${scene.id} contains visible text`);
  const shapeNodes = (source.match(/<(?:path|rect|circle|ellipse|line|polyline|polygon)\b/giu) ?? []).length;
  if (shapeNodes < 45) throw new Error(`${scene.id} is too sparse (${shapeNodes} shape nodes)`);
  const target = path.join(imageRoot, `${scene.id}.svg`);
  fs.writeFileSync(target, source, "utf8");
  const bytes = fs.readFileSync(target);
  return {
    asset_id: scene.id,
    part_id: "P4",
    chapter_id: "CH20",
    runtime_keys: [scene.id],
    path: path.relative(root, target).replaceAll(path.sep, "/"),
    width: 1600,
    height: 900,
    format: "svg",
    visible_text_nodes: 0,
    shape_nodes: shapeNodes,
    sha256: crypto.createHash("sha256").update(bytes).digest("hex"),
    bytes: bytes.length,
    human_visual_quality_proven: false,
    release_go_allowed: false
  };
});

const overrides = JSON.parse(fs.readFileSync(overridePath, "utf8"));
const keys = new Set(assets.map((asset) => asset.asset_id));
overrides.mappings = overrides.mappings.filter((mapping) => !mapping.runtime_art_keys.some((key) => keys.has(key)));
for (const asset of assets) {
  overrides.mappings.push({ chapter_id: "CH20", runtime_art_keys: asset.runtime_keys, src: `/generated/images/${asset.asset_id}.svg` });
}
fs.writeFileSync(overridePath, `${JSON.stringify(overrides, null, 2)}\n`, "utf8");

const report = {
  schema: "donggrol.part4.ch20_finale_assets.v1",
  generated_at: new Date().toISOString(),
  status: "route_result_assets_bound_human_visual_review_pending",
  human_visual_quality_proven: false,
  release_go_allowed: false,
  assets
};
fs.writeFileSync(path.join(opsRoot, "PART4_CH20_FINALE_ASSETS.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
fs.writeFileSync(path.join(opsRoot, "PART4_CH20_FINALE_ASSETS.md"), [
  "# P4 CH20 Finale Assets",
  "",
  `- assets: ${assets.length}`,
  "- visible production text: 0",
  "- human visual quality proven: false",
  "- release GO: false",
  "",
  "| Asset | Shapes | Bytes |",
  "| --- | ---: | ---: |",
  ...assets.map((asset) => `| \`${asset.asset_id}\` | ${asset.shape_nodes} | ${asset.bytes} |`),
  ""
].join("\n"), "utf8");
console.log(`[part4-ch20-assets] assets=${assets.length} runtime-overrides=bound human-review=pending`);
