#!/usr/bin/env node
import { build } from "esbuild";

const result = await build({
  entryPoints: ["scripts/test-part1-quest-terminal-witnesses.ts"],
  absWorkingDir: process.cwd(),
  bundle: true,
  write: false,
  platform: "node",
  format: "esm",
  target: "node20",
  define: {
    "import.meta.env.VITE_PUBLIC_ASSET_BASE_URL": '""',
    "import.meta.env.VITE_PART1_ASSET_DELIVERY": '""',
    "import.meta.env.VITE_PUBLIC_DOMAIN_ROOT": '""',
    "import.meta.env.VITE_PART_ID": '"P1"',
    "import.meta.env.VITE_APP_ID": '"donggrolgamebook-p1"',
    "import.meta.env.VITE_SAVE_SLOT": '"quest-terminal-witness-test"',
    "import.meta.env.PROD": "false",
  },
  logLevel: "silent",
});

const source = Buffer.from(result.outputFiles[0].contents).toString("base64");
try {
  await import(`data:text/javascript;base64,${source}`);
} catch (error) {
  const name = error instanceof Error ? error.name : "Error";
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[part1-quest-terminal-witnesses] FAIL ${name}: ${message.slice(0, 1200)}`);
  process.exitCode = 1;
}
