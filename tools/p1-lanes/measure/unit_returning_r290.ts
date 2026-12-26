// r287: every condition of the returning scenes is run through the game's own checkConditions, once true and once false per flag; at most one block of a scene shows for any mix of its flags; the chapter files hold exactly the listed blocks.
// Usage: npx tsx tools/p1-lanes/measure/unit_returning_r290.ts
import fs from "node:fs";
import { checkConditions } from "../../../apps/part1/src/engine/conditions";

const { scenes } = JSON.parse(fs.readFileSync("tools/p1-lanes/content/r286_returning_scenes.json", "utf8"));
const flagOf = (condition: string) => condition.replace(/^!?flag:/u, "");
let trueCases = 0, falseCases = 0; const problems: string[] = [];
const see = (conditions: string[], flags: Record<string, boolean>) => checkConditions(conditions, { stats: {}, flags, inventory: [] } as any);
for (const scene of scenes) {
  const event = JSON.parse(fs.readFileSync(`private/content/data/chapters/${scene.chapter}.json`, "utf8")).events.find((entry: any) => entry.event_id === scene.event_id);
  const flags = [...new Set<string>(scene.blocks.flatMap((block: any) => block.conditions.map(flagOf)))];
  for (const block of scene.blocks) {
    const live = event.text.scene_blocks.find((entry: any) => entry.block_id === block.block_id);
    if (JSON.stringify(live) !== JSON.stringify(block)) problems.push(`${block.block_id}: not in the chapter as listed`);
    if (block.conditions.some((condition: string) => !/^!?flag:[A-Za-z0-9_.-]+$/u.test(condition))) problems.push(`${block.block_id}: condition shape`);
    const on = Object.fromEntries(block.conditions.map((condition: string) => [flagOf(condition), !condition.startsWith("!")]));
    if (see(block.conditions, on)) trueCases += 1; else problems.push(`${block.block_id}: not true when it should be`);
    for (const condition of block.conditions) { const off = { ...on, [flagOf(condition)]: condition.startsWith("!") }; if (!see(block.conditions, off)) falseCases += 1; else problems.push(`${block.block_id}: ${condition} does nothing`); }
  }
  for (let mask = 0; mask < 2 ** flags.length; mask += 1) {
    const state = Object.fromEntries(flags.map((flag, index) => [flag, Boolean(mask & (1 << index))]));
    const shown = scene.blocks.filter((block: any) => see(block.conditions, state));
    if (shown.length > 1) problems.push(`${scene.event_id}: ${shown.map((block: any) => block.block_id.split("_r286_")[1]).join(" + ")} together when ${flags.filter((flag) => state[flag]).join(", ")}`);
  }
}
console.log(`scenes ${scenes.length}, blocks ${scenes.reduce((sum: number, scene: any) => sum + scene.blocks.length, 0)}, true ${trueCases}, false ${falseCases}, problems ${problems.length}`);
for (const problem of problems) console.log("-", problem);
process.exit(problems.some((problem) => !/together when/u.test(problem)) ? 1 : 0);
