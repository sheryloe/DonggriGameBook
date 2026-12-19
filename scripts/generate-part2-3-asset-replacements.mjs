import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const imageRoot = path.join(root, "public", "generated", "images");
const opsRoot = path.join(root, "docs", "ops");

const defs = `<defs>
  <linearGradient id="p2-sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#17191b"/><stop offset=".52" stop-color="#3b3430"/><stop offset="1" stop-color="#7a4439"/></linearGradient>
  <linearGradient id="p2-water" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#071a20"/><stop offset=".48" stop-color="#16505a"/><stop offset="1" stop-color="#0a2029"/></linearGradient>
  <linearGradient id="p2-metal" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#696966"/><stop offset=".48" stop-color="#343a3b"/><stop offset="1" stop-color="#171e21"/></linearGradient>
  <linearGradient id="p3-sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#0b1119"/><stop offset=".52" stop-color="#213b4d"/><stop offset="1" stop-color="#415866"/></linearGradient>
  <linearGradient id="p3-floor" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#111a23"/><stop offset=".55" stop-color="#294454"/><stop offset="1" stop-color="#0b121b"/></linearGradient>
  <radialGradient id="amber"><stop stop-color="#fff1aa"/><stop offset=".18" stop-color="#f0ba45" stop-opacity=".92"/><stop offset="1" stop-color="#e46b3d" stop-opacity="0"/></radialGradient>
  <radialGradient id="cyan"><stop stop-color="#e6ffff"/><stop offset=".16" stop-color="#75d5dd" stop-opacity=".9"/><stop offset="1" stop-color="#3d9db2" stop-opacity="0"/></radialGradient>
  <radialGradient id="red"><stop stop-color="#ffd8c0"/><stop offset=".15" stop-color="#e85d50" stop-opacity=".92"/><stop offset="1" stop-color="#9d2434" stop-opacity="0"/></radialGradient>
  <filter id="blur"><feGaussianBlur stdDeviation="18"/></filter>
  <filter id="glow"><feGaussianBlur stdDeviation="6"/></filter>
  <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="3" seed="23"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 .11 0"/></filter>
</defs>`;

function people(startX, baseline, count, gap, scale = 1, color = "#11171a") {
  return Array.from({ length: count }, (_, index) => {
    const x = startX + index * gap;
    const height = (58 + (index % 4) * 9) * scale;
    return `<circle cx="${x}" cy="${baseline - height}" r="${10 * scale}" fill="${color}"/><path d="M${x - 16 * scale} ${baseline}L${x - 12 * scale} ${baseline - height + 13 * scale}Q${x} ${baseline - height - 1 * scale} ${x + 12 * scale} ${baseline - height + 13 * scale}L${x + 17 * scale} ${baseline}Z" fill="${color}"/>`;
  }).join("");
}

function commonFrame(background, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900" role="img">
${defs}
<rect width="1600" height="900" fill="${background}"/>
${body}
<rect width="1600" height="900" filter="url(#grain)" opacity=".25"/>
</svg>`;
}

const scenes = [
  {
    id: "ch06_entry",
    part: "P2",
    chapter: "CH06",
    role: "entry",
    runtimeKeys: ["ch06_entry"],
    svg: commonFrame("url(#p2-sky)", `<path d="M0 260L330 190 560 246 808 170 1080 238 1320 188 1600 256V650H0Z" fill="#22292b" opacity=".9"/>
<path d="M0 595C250 535 430 637 678 574S1090 522 1600 602V900H0Z" fill="url(#p2-water)"/>
<path d="M0 680C270 616 480 735 722 654S1130 626 1600 696" fill="none" stroke="#8bdde0" stroke-opacity=".27" stroke-width="11"/>
<path d="M0 767C238 714 451 812 690 751S1120 703 1600 789" fill="none" stroke="#d8af6b" stroke-opacity=".17" stroke-width="8"/>
<rect x="244" y="176" width="86" height="518" fill="#242a2c"/><rect x="1270" y="176" width="86" height="518" fill="#242a2c"/>
<path d="M285 202H1314" stroke="#151b1d" stroke-width="64"/><path d="M322 224H1274" stroke="#b94f3f" stroke-width="11"/>
<path d="M405 252V620M615 236V592M835 220V576M1052 235V602M1220 252V630" stroke="#626968" stroke-width="19"/>
<path d="M405 270H1220M405 390H1220M405 510H1220" stroke="#3a4242" stroke-width="14"/>
<path d="M648 210L745 650H877L968 210" fill="#0b1519" opacity=".86"/>
<path d="M733 304L758 650M880 650L902 304" stroke="#d17743" stroke-width="9"/>
<circle cx="444" cy="290" r="88" fill="url(#amber)"/><circle cx="444" cy="290" r="13" fill="#ffd365"/>
<circle cx="1156" cy="290" r="88" fill="url(#red)"/><circle cx="1156" cy="290" r="13" fill="#e85349"/>
<path d="M134 470L444 410M1466 470L1156 410" stroke="#151c1e" stroke-width="30"/><path d="M142 468L446 408M1458 468L1154 408" stroke="#c47245" stroke-width="7"/>
<path d="M126 672H598M154 727H620M986 672H1478M968 728H1448" stroke="#909794" stroke-width="9" opacity=".62"/>
<path d="M172 642V810M302 618V770M438 605V758M1110 606V758M1240 620V780M1372 646V812" stroke="#697170" stroke-width="12"/>
${people(150, 824, 10, 49, .83)}${people(1088, 824, 8, 49, .83)}
<path d="M548 606L716 542 842 571 1018 518" fill="none" stroke="#efb948" stroke-width="9" stroke-dasharray="22 16"/>
<ellipse cx="800" cy="382" rx="485" ry="78" fill="#e5eee7" opacity=".1" filter="url(#blur)"/>`)
  },
  {
    id: "ch06_route",
    part: "P2",
    chapter: "CH06",
    role: "route",
    runtimeKeys: ["ch06_route"],
    svg: commonFrame("url(#p2-sky)", `<path d="M0 620L475 468 720 515 930 448 1600 590V900H0Z" fill="url(#p2-metal)"/>
<path d="M0 740L516 548 644 596 526 900H0Z" fill="#2a3030"/><path d="M1600 730L1050 518 934 565 1102 900H1600Z" fill="#252c2e"/>
<path d="M673 500L810 900H1000L868 474Z" fill="url(#p2-water)"/><path d="M742 532L868 900" stroke="#71ccd0" stroke-opacity=".35" stroke-width="10"/>
<path d="M68 850L532 606M104 895L594 638" stroke="#e3b454" stroke-width="13" stroke-dasharray="28 20"/>
<path d="M1498 862L1035 605M1555 900L986 638" stroke="#d8634e" stroke-width="13" stroke-dasharray="28 20"/>
<path d="M670 842L802 584 942 842" fill="none" stroke="#d6ddd5" stroke-width="12" stroke-dasharray="18 15"/>
<rect x="230" y="315" width="265" height="188" rx="6" fill="#192022"/><path d="M260 355H465M260 405H440M260 455H470" stroke="#858d88" stroke-width="17"/>
<circle cx="370" cy="292" r="98" fill="url(#amber)"/><circle cx="370" cy="292" r="14" fill="#f4c24f"/>
<circle cx="1262" cy="330" r="98" fill="url(#red)"/><circle cx="1262" cy="330" r="14" fill="#e3504b"/>
<path d="M183 518H565M170 574H604M1070 534H1456M1030 592H1488" stroke="#929a96" stroke-width="9" opacity=".62"/>
<path d="M215 496V715M344 472V658M482 478V634M1124 492V654M1260 488V684M1400 512V730" stroke="#687170" stroke-width="11"/>
${people(165, 795, 9, 48, .76)}${people(1130, 810, 7, 49, .78)}
<path d="M653 488L520 332M873 472L800 244M1052 517L1220 354" stroke="#1a2224" stroke-width="25"/>
<path d="M658 489L525 332" stroke="#d9a946" stroke-width="6"/><path d="M876 473L803 244" stroke="#76cbd0" stroke-width="6"/><path d="M1048 518L1216 354" stroke="#d95f50" stroke-width="6"/>
<ellipse cx="813" cy="370" rx="430" ry="70" fill="#eef1e7" opacity=".1" filter="url(#blur)"/>`)
  },
  {
    id: "ch06_boss",
    part: "P2",
    chapter: "CH06",
    role: "boss",
    runtimeKeys: ["ch06_boss"],
    svg: commonFrame("url(#p2-sky)", `<path d="M0 668C250 596 442 711 680 630S1110 572 1600 670V900H0Z" fill="url(#p2-water)"/>
<path d="M244 655L410 270H1190L1362 655 1220 786H382Z" fill="#171e21"/>
<rect x="470" y="252" width="660" height="380" fill="url(#p2-metal)"/><path d="M510 292H1092M510 372H1092M510 452H1092M510 532H1092" stroke="#1b2224" stroke-width="28"/>
<path d="M590 272V612M700 272V612M810 272V612M920 272V612M1030 272V612" stroke="#565e5c" stroke-width="13"/>
<circle cx="635" cy="394" r="126" fill="url(#red)"/><circle cx="635" cy="394" r="23" fill="#e45148"/>
<circle cx="965" cy="394" r="126" fill="url(#amber)"/><circle cx="965" cy="394" r="23" fill="#f1bd4b"/>
<path d="M390 410L148 304 72 438M1210 410L1450 302 1534 438" fill="none" stroke="#151b1e" stroke-width="53"/>
<path d="M151 307L75 440 190 512M1448 305L1530 438 1412 516" fill="none" stroke="#a4443c" stroke-width="15"/>
<path d="M440 636L270 832M1160 636L1335 832" stroke="#111719" stroke-width="66"/>
<path d="M370 687H1230M430 740H1170" stroke="#6c7572" stroke-width="18"/>
<path d="M592 565Q800 664 1008 565" fill="none" stroke="#c45b42" stroke-width="13"/>
<path d="M640 599Q800 685 960 599" fill="none" stroke="#e0ae4b" stroke-width="7"/>
${people(60, 870, 11, 47, .58)}${people(1110, 870, 9, 47, .6)}
<path d="M0 792C250 724 449 834 690 764S1130 718 1600 810" fill="none" stroke="#76d0d2" stroke-opacity=".34" stroke-width="10"/>
<ellipse cx="800" cy="230" rx="510" ry="82" fill="#f0e9db" opacity=".1" filter="url(#blur)"/>`)
  },
  {
    id: "ch11_entry",
    part: "P3",
    chapter: "CH11",
    role: "entry",
    runtimeKeys: ["ch11_entry"],
    svg: commonFrame("url(#p3-sky)", `<path d="M0 318L245 264 480 306 725 220 954 282 1210 232 1600 316V680H0Z" fill="#162430" opacity=".92"/>
<path d="M0 662L520 514 760 560 1024 494 1600 636V900H0Z" fill="url(#p3-floor)"/>
<path d="M110 900L550 523M310 900L676 538M560 900L760 552M830 900L826 548M1080 900L914 530M1320 900L1042 508M1535 900L1170 535" stroke="#6bb8c8" stroke-width="7" opacity=".55"/>
<path d="M185 900L585 532M440 900L714 545M700 900L792 550M960 900L864 541M1215 900L982 520M1455 900L1110 523" stroke="#d9eced" stroke-width="3" opacity=".35"/>
<path d="M760 500V112M690 500L760 112 836 500M716 320H806M700 414H824" fill="none" stroke="#303f49" stroke-width="20"/>
<circle cx="760" cy="132" r="98" fill="url(#cyan)"/><circle cx="760" cy="132" r="17" fill="#a3f0ee"/>
<path d="M95 432H544M1040 430H1514" stroke="#41535c" stroke-width="26"/>
<path d="M120 445H520M1065 445H1488" stroke="#a5cfd2" stroke-width="6" opacity=".7"/>
<rect x="240" y="305" width="64" height="298" fill="#263640"/><rect x="452" y="276" width="64" height="290" fill="#263640"/><rect x="1100" y="288" width="64" height="290" fill="#263640"/><rect x="1308" y="316" width="64" height="298" fill="#263640"/>
<circle cx="272" cy="352" r="67" fill="url(#amber)"/><circle cx="272" cy="352" r="10" fill="#f3c453"/>
<circle cx="1340" cy="362" r="67" fill="url(#red)"/><circle cx="1340" cy="362" r="10" fill="#dc5c55"/>
${people(155, 750, 8, 48, .72, "#11191f")}${people(1070, 760, 8, 48, .72, "#11191f")}
<path d="M0 498C260 438 450 532 672 472S1080 424 1600 505" fill="none" stroke="#dff6f3" stroke-opacity=".18" stroke-width="38" filter="url(#blur)"/>
<path d="M550 518L696 468 820 492 982 438" fill="none" stroke="#e3bd59" stroke-width="8" stroke-dasharray="20 16"/>`)
  },
  {
    id: "ch11_route",
    part: "P3",
    chapter: "CH11",
    role: "route",
    runtimeKeys: ["ch11_route"],
    svg: commonFrame("url(#p3-sky)", `<path d="M0 612L430 470 708 530 952 448 1600 598V900H0Z" fill="url(#p3-floor)"/>
<path d="M0 900L548 532 690 562 520 900Z" fill="#1c2c35"/><path d="M520 900L718 538 864 554 930 900Z" fill="#122833"/><path d="M930 900L920 522 1056 498 1600 900Z" fill="#242938"/>
<path d="M92 900L574 548M230 900L626 558M370 900L676 568" stroke="#d5e8e6" stroke-width="7" opacity=".56"/>
<path d="M590 900L744 551M720 900L792 553M846 900L842 550" stroke="#64cad2" stroke-width="9" opacity=".62"/>
<path d="M1000 900L952 528M1160 900L1002 516M1330 900L1050 506M1510 900L1095 516" stroke="#c66891" stroke-width="8" opacity=".56"/>
<circle cx="498" cy="475" r="92" fill="url(#cyan)"/><circle cx="498" cy="475" r="13" fill="#a3efec"/>
<circle cx="812" cy="493" r="92" fill="url(#amber)"/><circle cx="812" cy="493" r="13" fill="#efc15a"/>
<circle cx="1092" cy="452" r="92" fill="url(#red)"/><circle cx="1092" cy="452" r="13" fill="#da5d62"/>
<path d="M500 446L360 286M812 464L812 220M1090 423L1260 270" stroke="#1a2932" stroke-width="28"/>
<path d="M502 446L362 286" stroke="#91d9d8" stroke-width="6"/><path d="M812 464V220" stroke="#e0bc58" stroke-width="6"/><path d="M1090 423L1258 270" stroke="#cc6185" stroke-width="6"/>
<path d="M160 530H570M122 590H620M1000 522H1450M968 584H1490" stroke="#879ba2" stroke-width="9" opacity=".55"/>
${people(125, 790, 8, 49, .72, "#101820")}${people(1165, 805, 6, 50, .74, "#101820")}
<path d="M650 490Q800 385 954 472" fill="none" stroke="#e1f5f2" stroke-width="8" stroke-dasharray="19 15"/>
<ellipse cx="810" cy="370" rx="430" ry="72" fill="#e9ffff" opacity=".11" filter="url(#blur)"/>`)
  },
  {
    id: "ch11_boss",
    part: "P3",
    chapter: "CH11",
    role: "boss",
    runtimeKeys: ["ch11_boss"],
    svg: commonFrame("url(#p3-sky)", `<path d="M0 690L440 574 720 620 1010 548 1600 678V900H0Z" fill="url(#p3-floor)"/>
<path d="M420 696L520 292 690 182H922L1080 294 1198 700 1070 822H542Z" fill="#111a22"/>
<path d="M568 304L700 208H910L1034 304 972 492H626Z" fill="#263844"/>
<path d="M688 211L732 82H875L920 211" fill="#172530"/><path d="M744 100H862" stroke="#9cdef0" stroke-width="11"/>
<circle cx="620" cy="430" r="126" fill="#16242d"/><circle cx="980" cy="430" r="126" fill="#16242d"/>
<circle cx="620" cy="430" r="92" fill="url(#cyan)"/><circle cx="620" cy="430" r="24" fill="#9fe8ea"/>
<circle cx="980" cy="430" r="92" fill="url(#red)"/><circle cx="980" cy="430" r="24" fill="#df5a5a"/>
<path d="M514 496L230 360 88 506M1086 496L1368 348 1520 496" fill="none" stroke="#15212a" stroke-width="52"/>
<path d="M230 360L92 506 236 574M1368 350L1514 496 1370 580" fill="none" stroke="#6aaec0" stroke-width="14"/>
<path d="M530 674L360 842M1070 674L1245 842" stroke="#101820" stroke-width="68"/>
<path d="M610 540H990M658 598H942M708 650H892" stroke="#6e8790" stroke-width="18"/>
<path d="M702 266L800 330 900 266" fill="none" stroke="#d8b75b" stroke-width="11"/>
<path d="M742 314L800 356 858 314" fill="none" stroke="#d76568" stroke-width="7"/>
<path d="M0 815L470 672M180 900L606 704M1600 816L1130 668M1410 900L1000 704" stroke="#65c7d0" stroke-width="8" opacity=".38"/>
${people(56, 874, 10, 48, .57, "#0e171e")}${people(1120, 874, 9, 48, .58, "#0e171e")}
<ellipse cx="800" cy="250" rx="500" ry="86" fill="#e4fbfa" opacity=".12" filter="url(#blur)"/>`)
  }
];

fs.mkdirSync(imageRoot, { recursive: true });
fs.mkdirSync(opsRoot, { recursive: true });

const assets = scenes.map((scene) => {
  if (/<text\b/iu.test(scene.svg)) throw new Error(`${scene.id} contains visible text`);
  const output = path.join(imageRoot, `${scene.id}.svg`);
  fs.writeFileSync(output, scene.svg, "utf8");
  const bytes = fs.readFileSync(output);
  const shapeNodes = (scene.svg.match(/<(?:path|rect|circle|ellipse|polygon|polyline|line)\b/gu) ?? []).length;
  if (shapeNodes < 38) throw new Error(`${scene.id} is too visually thin: ${shapeNodes} shapes`);
  return {
    asset_id: scene.id,
    part_id: scene.part,
    chapter_id: scene.chapter,
    role: scene.role,
    runtime_keys: scene.runtimeKeys,
    path: path.relative(root, output).replaceAll(path.sep, "/"),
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

const report = {
  schema: "donggrol.part2_3.visual_replacements.v1",
  generated_at: new Date().toISOString(),
  status: "runtime_replacements_generated_human_visual_review_pending",
  embedded_production_copy_remaining_in_replacements: false,
  human_visual_quality_proven: false,
  release_go_allowed: false,
  assets
};
fs.writeFileSync(path.join(opsRoot, "PART2_3_VISUAL_REPLACEMENTS.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
fs.writeFileSync(path.join(opsRoot, "PART2_3_VISUAL_REPLACEMENTS.md"), [
  "# Part 2-3 Visual Replacements",
  "",
  `- assets: ${assets.length}`,
  "- embedded production copy: 0",
  "- human visual quality proven: false",
  "- release GO: false",
  "",
  "| Part | Chapter | Asset | Shapes | Bytes |",
  "| --- | --- | --- | ---: | ---: |",
  ...assets.map((asset) => `| ${asset.part_id} | ${asset.chapter_id} | \`${asset.asset_id}\` | ${asset.shape_nodes} | ${asset.bytes} |`),
  ""
].join("\n"), "utf8");
console.log(`[part2-3-visuals] assets=${assets.length} visible-text=0 human-review=pending`);
