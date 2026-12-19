#!/usr/bin/env node
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { AUTHORITY_PATH, ROOT, buildCombatRewardAuthority, readJson, validateCombatRewardAuthority } from "./part1-combat-reward-authority-lib.mjs";

const authorityFile = resolve(ROOT, AUTHORITY_PATH);
if (!existsSync(authorityFile)) {
  console.error(`[part1-combat-reward-closure] FAIL authority_missing=${AUTHORITY_PATH}`);
  process.exit(1);
}

const original = readJson(AUTHORITY_PATH);
const mode = process.argv.find((arg) => arg.startsWith("--self-test-"));
if (!mode) {
  const result = validateCombatRewardAuthority(original);
  if (!result.pass) {
    console.error(`[part1-combat-reward-closure] FAIL ${result.failures.join(",")}`);
    process.exit(1);
  }
  console.log(`[part1-combat-reward-closure] PASS battles=31 reward-battles=28 effects=51 immediate=5 empty=3 projection=${original.authority_projection_sha256}`);
  process.exit(0);
}

const candidate = structuredClone(original);
let runtime;
switch (mode) {
  case "--self-test-missing-battle": candidate.battles.pop(); break;
  case "--self-test-duplicate-effect": candidate.battles.find((row) => row.reward_effects.length > 0).reward_effects.push(structuredClone(candidate.battles.find((row) => row.reward_effects.length > 0).reward_effects[0])); break;
  case "--self-test-unreachable": candidate.battles[0].reachability.node_reachable = false; break;
  case "--self-test-payload-drift": candidate.battles.find((row) => row.reward_effects.length > 0).reward_effects[0].value = 999; break;
  case "--self-test-empty-exclusion": candidate.battles.find((row) => row.excluded_empty_reward).reward_effects.push({ effect_index: 0, op: "set_flag", target: "forbidden_fixture", value: true, meta: null, effect_fingerprint_sha256: "fixture" }); break;
  case "--self-test-runtime-drift": {
    runtime = readJson("public/runtime-content/game-content-pack.json");
    const event = runtime.chapters.CH01.events.find((entry) => entry.combat?.victory_effects?.length);
    event.combat.victory_effects[0].value = false;
    break;
  }
  case "--self-test-p2-p4-drift": runtime = readJson("public/runtime-content/game-content-pack.json"); runtime.chapters.P2 = { fixture: true }; break;
  default: console.error(`[part1-combat-reward-closure] FAIL unknown_self_test=${mode}`); process.exit(2);
}

let rejected = false;
try {
  rejected = !validateCombatRewardAuthority(candidate, runtime).pass;
} catch {
  rejected = true;
}
if (!rejected) {
  console.error(`[part1-combat-reward-closure] FAIL mutation_not_rejected=${mode}`);
  process.exit(1);
}
console.log(`[part1-combat-reward-closure] SELF-TEST PASS rejected=${mode}`);
