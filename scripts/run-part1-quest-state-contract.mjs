#!/usr/bin/env node
import { build } from "esbuild";

const result = await build({
  entryPoints: ["scripts/test-part1-quest-state-contract.ts"],
  absWorkingDir: process.cwd(),
  bundle: true,
  write: false,
  platform: "node",
  format: "esm",
  target: "node20",
  logLevel: "silent",
});

const source = Buffer.from(result.outputFiles[0].contents).toString("base64");
try {
  await import(`data:text/javascript;base64,${source}`);
} catch (error) {
  const name = error instanceof Error ? error.name : "Error";
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[part1-quest-state-contract] FAIL ${name}: ${message.slice(0, 1000)}`);
  process.exitCode = 1;
}

