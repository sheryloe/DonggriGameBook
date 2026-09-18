import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ACTIVE = "apps/part1/src/screens/PrologueScreen.tsx";
const CONSUMERS = [
  ACTIVE,
  "scripts/templates/part1-cinematic-prologue/PrologueScreen.tsx",
  "scripts/templates/part1-video-free-cinematic/PrologueScreen.tsx",
];
const OLD_COPY = "마지막 송신 기록을 회수하고, 살아 있는 호출의 출처를 확인한다.";
const BINDING = 'const missionObjectives = contentLoader.getChapter("CH01")?.objectives.filter((objective) => objective.required).map((objective) => objective.text) ?? [];';
const RENDER = '{missionObjectives.join(" · ")}';
const fixture = process.argv.find((arg) => arg.startsWith("--self-test-")) ?? null;
const readJson = (relative) => JSON.parse(readFileSync(resolve(ROOT, relative), "utf8"));

const sourceChapter = readJson("private/content/data/chapters/ch01.json");
const runtime = readJson("public/runtime-content/game-content-pack.json");
const sources = Object.fromEntries(CONSUMERS.map((relative) => [relative, readFileSync(resolve(ROOT, relative), "utf8")]));

if (fixture === "--self-test-old-copy") sources[ACTIVE] += OLD_COPY;
if (fixture === "--self-test-missing-binding") sources[ACTIVE] = sources[ACTIVE].replace(BINDING, "");
if (fixture === "--self-test-wrong-chapter") sources[ACTIVE] = sources[ACTIVE].replace('getChapter("CH01")', 'getChapter("CH02")');
if (fixture === "--self-test-template-drift") sources[CONSUMERS[1]] = sources[CONSUMERS[1]].replace(RENDER, "fixture template drift");

const failures = [];
const required = sourceChapter.objectives.filter((objective) => objective.required).map((objective) => objective.text);
const runtimeRequired = runtime.chapters.CH01.objectives.filter((objective) => objective.required).map((objective) => objective.text);
if (JSON.stringify(required) !== JSON.stringify(runtimeRequired)) failures.push("source_runtime_objective_drift");
if (required.length !== 3) failures.push(`required_objective_count:${required.length}`);
for (const [relative, source] of Object.entries(sources)) {
  if (!source.includes(BINDING)) failures.push(`binding_missing:${relative}`);
  if (!source.includes(RENDER)) failures.push(`render_missing:${relative}`);
  if (source.includes(OLD_COPY)) failures.push(`divergent_copy:${relative}`);
}

if (fixture) {
  if (!failures.length) throw new Error(`negative_fixture_false_pass:${fixture}`);
  console.log(JSON.stringify({ pass: true, fixture, detected: failures }, null, 2));
  process.exit(0);
}
if (failures.length) throw new Error(`first_mission_objectives_failed:${failures.join(",")}`);
console.log(JSON.stringify({
  pass: true,
  chapter_id: "CH01",
  required_objectives: required,
  consumers: CONSUMERS,
  briefing_authority: "contentLoader.getChapter(currentChapterId).objectives.filter(required)",
  blind_human_gate: "not claimed; 5 players and 4/5 full recall remain required",
}, null, 2));
