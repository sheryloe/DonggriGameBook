import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const imageRoot = path.join(root, "public", "generated", "images");
const opsRoot = path.join(root, "docs", "ops");

const defs = `<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#101820"/><stop offset="0.58" stop-color="#49565a"/><stop offset="1" stop-color="#b15f4c"/></linearGradient>
  <linearGradient id="water" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#071b24"/><stop offset="0.52" stop-color="#12404a"/><stop offset="1" stop-color="#09141b"/></linearGradient>
  <linearGradient id="concrete" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#727779"/><stop offset="0.55" stop-color="#3d4547"/><stop offset="1" stop-color="#20282b"/></linearGradient>
  <linearGradient id="rust" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#df8b42"/><stop offset="1" stop-color="#772f2b"/></linearGradient>
  <radialGradient id="lamp"><stop stop-color="#fff4b6"/><stop offset="0.2" stop-color="#f5bb55" stop-opacity="0.95"/><stop offset="1" stop-color="#e46a3d" stop-opacity="0"/></radialGradient>
  <filter id="fog"><feGaussianBlur stdDeviation="18"/></filter>
  <filter id="glow"><feGaussianBlur stdDeviation="7"/></filter>
  <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="3" seed="16"/><feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 .12 0"/></filter>
</defs>`;

const silhouettes = (startX, y, count, gap, scale = 1) => Array.from({ length: count }, (_, index) => {
  const x = startX + index * gap;
  const h = (62 + (index % 4) * 9) * scale;
  return `<circle cx="${x}" cy="${y - h}" r="${11 * scale}" fill="#101518"/><path d="M${x - 17 * scale} ${y} L${x - 13 * scale} ${y - h + 12 * scale} Q${x} ${y - h - 2 * scale} ${x + 13 * scale} ${y - h + 12 * scale} L${x + 18 * scale} ${y}Z" fill="#141b1e"/>`;
}).join("");

function frame(body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900" role="img">
${defs}
<rect width="1600" height="900" fill="url(#sky)"/>
<path d="M0 390L135 338 252 369 390 302 538 354 682 285 820 342 980 276 1115 336 1260 295 1420 353 1600 303V540H0Z" fill="#1f2b30" opacity=".82"/>
<path d="M0 465C240 408 390 508 625 441S1010 402 1240 455s250 21 360-4V900H0Z" fill="url(#water)"/>
<path d="M0 543C220 492 418 596 640 516s385-65 584-6 282 70 376 39" fill="none" stroke="#8bd2cc" stroke-opacity=".18" stroke-width="8"/>
${body}
<rect width="1600" height="900" filter="url(#grain)" opacity=".28"/>
</svg>`;
}

const scenes = [
  {
    id: "ch16_fracture_entry_v2",
    runtimeKeys: ["ch16_entry", "briefing_p4_ch16"],
    body: `<path d="M0 690L340 555 670 584 930 522 1600 620V900H0Z" fill="url(#concrete)"/>
<path d="M0 775L410 645 727 681 1004 604 1600 704" fill="none" stroke="#11191c" stroke-width="22"/>
<path d="M738 518L804 900 916 900 861 515Z" fill="#07171d"/><path d="M802 557L850 900" stroke="#8ed9d0" stroke-opacity=".38" stroke-width="7"/>
<rect x="285" y="178" width="58" height="471" rx="8" fill="#252d31"/><rect x="1232" y="155" width="58" height="492" rx="8" fill="#252d31"/>
<path d="M311 202H1261" stroke="#20282c" stroke-width="46"/><path d="M335 215H1234" stroke="#a64038" stroke-width="9"/>
<circle cx="420" cy="230" r="72" fill="url(#lamp)"/><circle cx="420" cy="230" r="13" fill="#ffd46d"/>
<circle cx="1158" cy="230" r="72" fill="url(#lamp)"/><circle cx="1158" cy="230" r="13" fill="#ffd46d"/>
<path d="M120 152V545M120 173L574 314M120 174L498 144" stroke="#172226" stroke-width="18"/><path d="M120 170L562 312" stroke="#c36a40" stroke-width="6"/>
<path d="M1040 316L1450 285 1512 592" fill="none" stroke="#192327" stroke-width="20"/><path d="M1040 316L1450 285" stroke="#d17a42" stroke-width="6"/>
<path d="M158 663H665M173 710H620M1037 654H1455M1090 707H1480" stroke="#9ca5a3" stroke-width="8" opacity=".65"/>
<path d="M221 640V758M355 616V722M507 592V694M1120 611V720M1278 628V746M1412 644V770" stroke="#727d7d" stroke-width="10"/>
${silhouettes(210, 760, 9, 49, .86)}${silhouettes(1090, 774, 7, 52, .88)}
<path d="M650 492L790 435 916 484 1043 432" fill="none" stroke="#edb84f" stroke-width="9" stroke-dasharray="22 18"/>
<ellipse cx="805" cy="407" rx="352" ry="64" fill="#d8e5df" opacity=".12" filter="url(#fog)"/>`
  },
  {
    id: "ch16_fracture_route_v2",
    runtimeKeys: ["ch16_route", "ch16_approach", "ch16_anchor", "map_p4_ch16"],
    body: `<path d="M0 636L535 478 747 520 986 445 1600 596V900H0Z" fill="url(#concrete)"/>
<path d="M690 494L838 900H1042L892 470Z" fill="#061a22"/><path d="M760 505L902 900" stroke="#6fc9c1" stroke-opacity=".32" stroke-width="10"/>
<path d="M0 798L548 586 681 612 536 900H0Z" fill="#2a3336"/><path d="M1600 732L1025 530 930 564 1115 900H1600Z" fill="#30383a"/>
<path d="M545 578L676 611M1028 526L931 560" stroke="#df7b44" stroke-width="14"/>
<circle cx="1268" cy="606" r="102" fill="#171f22"/><circle cx="1268" cy="606" r="61" fill="#394245"/><path d="M1268 515V744M1174 606H1365M1201 539L1336 674M1334 540L1201 675" stroke="#141b1e" stroke-width="25"/>
<path d="M1268 705C1230 790 1120 792 1090 900" fill="none" stroke="#12191c" stroke-width="36"/><path d="M1090 336V550M1090 350L1460 446M1090 352L1408 315" stroke="#172126" stroke-width="20"/>
<path d="M1090 350L1452 444" stroke="#c9683e" stroke-width="7"/>
<circle cx="526" cy="514" r="82" fill="url(#lamp)"/><circle cx="526" cy="514" r="12" fill="#ffd56d"/>
<circle cx="1007" cy="478" r="78" fill="url(#lamp)"/><circle cx="1007" cy="478" r="11" fill="#ef6953"/>
<path d="M146 700L583 560M195 760L610 620M1110 586L1510 687M1068 640L1454 770" stroke="#909a99" stroke-width="8" opacity=".58"/>
${silhouettes(110, 836, 8, 50, .72)}${silhouettes(1380, 840, 4, 48, .74)}
<path d="M718 552L819 576 861 672 914 642 961 724" fill="none" stroke="#d6aa50" stroke-width="8" stroke-dasharray="16 14"/>
<ellipse cx="835" cy="415" rx="410" ry="72" fill="#d8ebe6" opacity=".13" filter="url(#fog)"/>`
  },
  {
    id: "ch16_fracture_queue_v2",
    runtimeKeys: ["ch16_field", "ch16_queue", "ch16_scavenge"],
    body: `<path d="M85 232H1515V760H85Z" fill="#222b2e" opacity=".9"/><path d="M85 232L420 112H1195L1515 232" fill="#182226"/>
<path d="M198 254V754M462 220V754M730 205V754M1000 212V754M1270 230V754M1450 256V754" stroke="#626b6c" stroke-width="20"/>
<path d="M116 340H1484M116 505H1484" stroke="#384345" stroke-width="18"/>
<path d="M150 760L430 524 690 612 897 505 1212 609 1500 760V900H150Z" fill="url(#concrete)"/>
<path d="M0 830C274 760 459 860 700 798s420-20 900 38V900H0Z" fill="#0a2933"/>
<path d="M210 681H615M197 739H650M914 644H1382M950 711H1405" stroke="#aab0ab" stroke-width="9" opacity=".58"/>
<path d="M240 650V808M365 615V766M505 584V734M974 616V768M1122 586V740M1283 610V782" stroke="#778080" stroke-width="11"/>
${silhouettes(205, 818, 11, 48, .82)}${silhouettes(930, 826, 10, 48, .84)}
<rect x="690" y="396" width="232" height="121" rx="8" fill="#10181b"/><circle cx="748" cy="454" r="54" fill="url(#lamp)"/><circle cx="748" cy="454" r="10" fill="#ffd36a"/><circle cx="865" cy="454" r="54" fill="url(#lamp)"/><circle cx="865" cy="454" r="10" fill="#df5547"/>
<path d="M662 517L570 673M950 517L1058 676" stroke="#a44538" stroke-width="12"/>
<path d="M462 220L730 205 1000 212" fill="none" stroke="#d17a43" stroke-width="7"/>
<ellipse cx="800" cy="300" rx="520" ry="74" fill="#d6e4dd" opacity=".1" filter="url(#fog)"/>`
  },
  {
    id: "ch16_fracture_broadcast_v2",
    runtimeKeys: ["ch16_broadcast", "ch16_prep"],
    body: `<path d="M0 690L420 562 725 617 1050 532 1600 655V900H0Z" fill="url(#concrete)"/>
<rect x="594" y="425" width="412" height="272" rx="12" fill="#1a2427"/><rect x="642" y="478" width="132" height="86" rx="8" fill="#0d171a"/><rect x="810" y="478" width="148" height="86" rx="8" fill="#0d171a"/>
<circle cx="680" cy="521" r="55" fill="url(#lamp)"/><circle cx="680" cy="521" r="9" fill="#efb94f"/><circle cx="908" cy="521" r="55" fill="url(#lamp)"/><circle cx="908" cy="521" r="9" fill="#d65348"/>
<path d="M800 415V92M715 414L800 92 885 414M752 270H848M730 352H870" fill="none" stroke="#273236" stroke-width="18"/>
<circle cx="800" cy="113" r="18" fill="#e45649"/><circle cx="800" cy="113" r="72" fill="url(#lamp)" opacity=".55"/>
<path d="M746 188Q612 225 543 338M854 188Q988 225 1057 338" fill="none" stroke="#d6b05a" stroke-width="8" opacity=".72"/>
<path d="M713 161Q514 204 412 371M887 161Q1086 204 1188 371" fill="none" stroke="#d6b05a" stroke-width="5" opacity=".38"/>
<path d="M600 617C418 634 351 720 182 706M1002 620C1181 603 1282 711 1474 687" fill="none" stroke="#11191c" stroke-width="24"/>
<path d="M600 650C433 676 390 787 241 790M1002 655C1186 656 1261 795 1446 802" fill="none" stroke="#bd593d" stroke-width="8"/>
<rect x="113" y="556" width="290" height="158" rx="12" fill="#20292c"/><path d="M143 588H370M143 630H342M143 672H360" stroke="#687474" stroke-width="13"/>
<rect x="1190" y="545" width="290" height="168" rx="12" fill="#20292c"/><circle cx="1270" cy="628" r="32" fill="#12353b"/><circle cx="1392" cy="628" r="32" fill="#6d342f"/>
${silhouettes(430, 820, 7, 52, .8)}${silhouettes(1048, 822, 6, 54, .82)}
<ellipse cx="800" cy="360" rx="470" ry="70" fill="#d5e4df" opacity=".12" filter="url(#fog)"/>`
  },
  {
    id: "ch16_fracture_boss_v2",
    runtimeKeys: ["ch16_boss", "boss_harbor_reclaimer"],
    body: `<path d="M0 714C250 625 420 744 654 654s480-92 946 30V900H0Z" fill="url(#water)"/>
<path d="M330 694L521 382 790 306 1064 387 1260 704 1126 820H465Z" fill="#11191d"/>
<path d="M515 393L669 178H932L1065 388 925 460 668 452Z" fill="#202a2d"/>
<path d="M657 184L705 74H896L935 184" fill="#151d20"/><path d="M715 90H887" stroke="#c0563d" stroke-width="12"/>
<circle cx="611" cy="420" r="118" fill="#151d20"/><circle cx="982" cy="420" r="118" fill="#151d20"/>
<circle cx="611" cy="420" r="56" fill="#3a4547"/><circle cx="982" cy="420" r="56" fill="#3a4547"/>
<circle cx="611" cy="420" r="21" fill="#f0b84d"/><circle cx="611" cy="420" r="88" fill="url(#lamp)" opacity=".68"/>
<circle cx="982" cy="420" r="21" fill="#d44f45"/><circle cx="982" cy="420" r="88" fill="url(#lamp)" opacity=".55"/>
<path d="M502 508L246 372 134 503M1088 505L1360 350 1510 482" fill="none" stroke="#181f22" stroke-width="47"/>
<path d="M248 374L147 507 270 574M1358 352L1495 485 1360 570" fill="none" stroke="#9d4b38" stroke-width="15"/>
<path d="M449 696L310 833M1153 694L1295 833" stroke="#141b1e" stroke-width="62"/>
<path d="M548 555L1045 555M604 618L988 618" stroke="#687173" stroke-width="18"/>
<path d="M699 238L795 291 895 237" fill="none" stroke="#dd8441" stroke-width="12"/>
${silhouettes(90, 862, 10, 48, .58)}${silhouettes(1115, 864, 8, 48, .6)}
<path d="M300 792C524 746 688 839 886 772s370-41 714 47" fill="none" stroke="#74c8c1" stroke-opacity=".33" stroke-width="10"/>
<ellipse cx="800" cy="260" rx="490" ry="82" fill="#e0e8df" opacity=".12" filter="url(#fog)"/>`
  },
  {
    id: "ch16_fracture_result_v2",
    runtimeKeys: ["ch16_result", "result_p4_ch16"],
    body: `<path d="M0 650L438 526 742 574 1017 492 1600 602V900H0Z" fill="url(#concrete)"/>
<path d="M0 816C266 743 470 852 692 791s441-65 908 33V900H0Z" fill="#0a2933"/>
<path d="M360 530H1235L1448 769H155L360 530Z" fill="#252e31"/><path d="M464 568H1138L1260 728H340Z" fill="#11191c"/>
<path d="M600 590L511 728M800 571V728M1000 580L1090 728" stroke="#4d5859" stroke-width="16"/>
<rect x="576" y="298" width="20" height="294" fill="#2c3638"/><rect x="790" y="250" width="20" height="341" fill="#2c3638"/><rect x="1004" y="298" width="20" height="294" fill="#2c3638"/>
<circle cx="586" cy="295" r="26" fill="#5ba9bb"/><circle cx="586" cy="295" r="93" fill="url(#lamp)" opacity=".28"/>
<circle cx="800" cy="247" r="26" fill="#efb94f"/><circle cx="800" cy="247" r="104" fill="url(#lamp)" opacity=".45"/>
<circle cx="1014" cy="295" r="26" fill="#cf5145"/><circle cx="1014" cy="295" r="93" fill="url(#lamp)" opacity=".34"/>
<path d="M586 325L535 790M800 277V812M1014 325L1074 790" stroke="#d9d2a6" stroke-opacity=".24" stroke-width="44"/>
${silhouettes(548, 735, 11, 50, .8)}
<path d="M173 316V572M173 328L456 398M173 328L398 290" stroke="#172126" stroke-width="19"/><path d="M1420 280V570M1420 292L1182 376M1420 292L1238 254" stroke="#172126" stroke-width="19"/>
<path d="M0 474C245 426 420 507 631 458s406-63 969 5" fill="none" stroke="#d8e7e1" stroke-opacity=".2" stroke-width="34" filter="url(#fog)"/>
<path d="M334 728H1265" stroke="#ce7440" stroke-width="8" stroke-dasharray="25 18"/>`
  }
];

fs.mkdirSync(imageRoot, { recursive: true });
fs.mkdirSync(opsRoot, { recursive: true });
const assets = scenes.map((scene) => {
  const output = path.join(imageRoot, `${scene.id}.svg`);
  const source = frame(scene.body);
  if (/<text\b/iu.test(source)) throw new Error(`${scene.id} contains visible text`);
  fs.writeFileSync(output, source, "utf8");
  const bytes = fs.readFileSync(output);
  return {
    asset_id: scene.id,
    runtime_keys: scene.runtimeKeys,
    path: path.relative(root, output).replaceAll(path.sep, "/"),
    width: 1600,
    height: 900,
    format: "svg",
    visible_text_nodes: 0,
    sha256: crypto.createHash("sha256").update(bytes).digest("hex"),
    bytes: bytes.length,
    human_visual_quality_proven: false,
    release_go_allowed: false
  };
});

const report = {
  schema: "donggrol.part4.ch16_visual_replacements.v1",
  generated_at: new Date().toISOString(),
  status: "runtime_replacements_generated_human_visual_review_pending",
  rejected_production_copy_selected_by_runtime: false,
  human_visual_quality_proven: false,
  release_go_allowed: false,
  assets
};
fs.writeFileSync(path.join(opsRoot, "PART4_CH16_VISUAL_REPLACEMENTS.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
fs.writeFileSync(path.join(opsRoot, "PART4_CH16_VISUAL_REPLACEMENTS.md"), [
  "# P4 CH16 Visual Replacements",
  "",
  `- assets: ${assets.length}`,
  "- visible production text: 0",
  "- human visual quality proven: false",
  "- release GO: false",
  "",
  "| Asset | Runtime keys | Bytes |",
  "| --- | --- | ---: |",
  ...assets.map((asset) => `| \`${asset.asset_id}\` | ${asset.runtime_keys.join(", ")} | ${asset.bytes} |`),
  ""
].join("\n"), "utf8");
console.log(`[part4-ch16-visuals] assets=${assets.length} visible-text=0 human-review=pending`);
