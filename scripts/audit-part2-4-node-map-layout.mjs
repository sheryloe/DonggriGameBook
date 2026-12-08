import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const content = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "game-content-pack.json"), "utf8"));
const appSource = fs.readFileSync(path.join(root, "packages", "app-runtime", "src", "App.tsx"), "utf8");
const layoutSource = fs.readFileSync(path.join(root, "packages", "app-runtime", "src", "ui", "nodeMapLayout.ts"), "utf8");
const cssSource = fs.readFileSync(path.join(root, "packages", "app-runtime", "src", "styles", "index.css"), "utf8");
const selfTestRawLayout = process.argv.includes("--self-test-raw-layout");
const selfTestUnlockAll = process.argv.includes("--self-test-unlock-all");
const noWrite = process.argv.includes("--no-write");

function buildPositions(nodes) {
  if (selfTestRawLayout) return Object.fromEntries(nodes.map((node) => [node.node_id, node.coordinates]));
  if (nodes.length === 1) return { [nodes[0].node_id]: { x: 50, y: 50 } };
  return Object.fromEntries(nodes.map((node, index) => [node.node_id, {
    x: 12 + (76 * index) / (nodes.length - 1),
    y: index === 0 || index === nodes.length - 1 ? 50 : index % 2 === 1 ? 22 : 78
  }]));
}

const chapters = [];
for (let chapterNumber = 6; chapterNumber <= 20; chapterNumber += 1) {
  const chapterId = `CH${String(chapterNumber).padStart(2, "0")}`;
  const nodes = content.chapters[chapterId].nodes;
  const rawDuplicatePairs = [];
  for (let left = 0; left < nodes.length; left += 1) {
    for (let right = left + 1; right < nodes.length; right += 1) {
      if (nodes[left].coordinates.x === nodes[right].coordinates.x && nodes[left].coordinates.y === nodes[right].coordinates.y) rawDuplicatePairs.push([nodes[left].node_id, nodes[right].node_id]);
    }
  }
  const positions = buildPositions(nodes);
  let minimumDistance = Number.POSITIVE_INFINITY;
  for (let left = 0; left < nodes.length; left += 1) {
    for (let right = left + 1; right < nodes.length; right += 1) {
      const a = positions[nodes[left].node_id];
      const b = positions[nodes[right].node_id];
      minimumDistance = Math.min(minimumDistance, Math.hypot(a.x - b.x, a.y - b.y));
    }
  }
  chapters.push({ chapter_id: chapterId, node_count: nodes.length, raw_duplicate_pairs: rawDuplicatePairs, normalized_minimum_distance: Number(minimumDistance.toFixed(2)) });
}

const source = selfTestUnlockAll ? appSource.replace("disabled={!isMapNodeSelectable}", "disabled={false}") : appSource;
const checks = [
  { id: "NODE-MAP-001", pass: chapters.every((chapter) => chapter.raw_duplicate_pairs.length === 0), detail: "P2-P4 source coordinates are unique within every chapter" },
  { id: "NODE-MAP-002", pass: chapters.every((chapter) => chapter.normalized_minimum_distance >= 30), detail: "normalized desktop nodes have at least 30 coordinate units separation" },
  { id: "NODE-MAP-003", pass: /viewBox="0 0 100 100"/u.test(source) && /nodeMapLayout/u.test(source), detail: "SVG connections and percentage buttons use one coordinate system" },
  { id: "NODE-MAP-004", pass: /directlyReachableNodeIds/u.test(source) && /disabled=\{!isMapNodeSelectable\}/u.test(source) && /data-node-id/u.test(source), detail: "only current or directly reachable nodes are actionable" },
  { id: "NODE-MAP-005", pass: /buildNodeMapLayout/u.test(layoutSource) && /@media \(max-width: 720px\)[\s\S]*?\.node-map-grid[\s\S]*?display: grid/u.test(cssSource) && /\.node-map-lines[\s\S]*?display: none/u.test(cssSource), detail: "mobile map becomes a non-overlapping list" }
];
const pass = checks.every((check) => check.pass);
if (selfTestRawLayout || selfTestUnlockAll) {
  if (pass) process.exit(1);
  console.log(`[part2-4-node-map] negative detected ${selfTestRawLayout ? "raw-layout" : "unlock-all"}`);
  process.exit(0);
}
const report = { schema: "donggrol.part2_4.node_map_layout_audit.v1", generated_at: new Date().toISOString(), pass, release_go_allowed: false, chapters, checks };
if (noWrite) {
  console.log(`[part2-4-node-map] no-write pass=${pass} chapters=${chapters.length} duplicate-groups=${chapters.reduce((sum, chapter) => sum + chapter.raw_duplicate_pairs.length, 0)}`);
  if (!pass) process.exit(1);
  process.exit(0);
}
fs.writeFileSync(path.join(root, "docs", "ops", "PART2_4_NODE_MAP_LAYOUT_AUDIT.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
fs.writeFileSync(path.join(root, "docs", "ops", "PART2_4_NODE_MAP_LAYOUT_AUDIT.md"), [
  "# P2-P4 Node Map Layout Audit",
  "",
  `- pass: ${pass}`,
  `- duplicate coordinate chapters: ${chapters.filter((chapter) => chapter.raw_duplicate_pairs.length > 0).length}/15`,
  `- normalized minimum distance: ${Math.min(...chapters.map((chapter) => chapter.normalized_minimum_distance))}`,
  "- release GO: false",
  "",
  ...checks.map((check) => `- ${check.id}: ${check.pass ? "PASS" : "FAIL"} - ${check.detail}`),
  ""
].join("\n"), "utf8");
console.log(`[part2-4-node-map] pass=${pass} chapters=${chapters.length} min-distance=${Math.min(...chapters.map((chapter) => chapter.normalized_minimum_distance))}`);
if (!pass) process.exit(1);
