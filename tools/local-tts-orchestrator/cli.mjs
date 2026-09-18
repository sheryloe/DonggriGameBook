#!/usr/bin/env node
import path from "node:path";
import {
  buildCanaryPlan,
  buildProductionPlan,
  doctor,
  loadAuthority,
  validateAuthority
} from "./lib/orchestrator.mjs";

const root = process.cwd();
const command = process.argv[2] ?? "verify";
const authority = loadAuthority(root);

function print(value) {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}

try {
  if (command === "verify") {
    validateAuthority(authority);
    print({ status: "PASS", command, orchestrator: authority.config.name, root: path.resolve(root), mutations: 0 });
  } else if (command === "doctor") {
    const result = doctor(authority);
    print(result);
    if (!result.ready) process.exitCode = 2;
  } else if (command === "plan-canary") {
    print(buildCanaryPlan(authority));
  } else if (command === "plan-full") {
    print(buildProductionPlan(authority, { allowProvisional: process.argv.includes("--allow-provisional") }));
  } else {
    throw new Error(`unknown_command:${command}`);
  }
} catch (error) {
  print({ status: "FAIL", command, error: error instanceof Error ? error.message : String(error), mutations: 0 });
  process.exitCode = 1;
}
