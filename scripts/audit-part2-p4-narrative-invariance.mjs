#!/usr/bin/env node

import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const authority = JSON.parse(readFileSync(join(ROOT, "docs", "ops", "PART2_P4_NARRATIVE_INVARIANCE.json"), "utf8"));
const rows = [];

for (let number = 6; number <= 20; number += 1) {
  const chapterId = `CH${String(number).padStart(2, "0")}`;
  const file = join(ROOT, "private", "content", "data", "chapters", `${chapterId.toLowerCase()}.json`);
  const raw = readFileSync(file);
  rows.push({
    file: `private/content/data/chapters/${chapterId.toLowerCase()}.json`,
    bytes: statSync(file).size,
    sha256: createHash("sha256").update(raw).digest("hex")
  });
}

const projectionSha256 = createHash("sha256").update(JSON.stringify(rows)).digest("hex");
const mismatches = rows.filter((row) => {
  const chapterId = row.file.match(/ch(\d+)\.json$/u)?.[1];
  return !chapterId || authority.file_sha256[`CH${chapterId}`] !== row.sha256;
});
const bytes = rows.reduce((sum, row) => sum + row.bytes, 0);
const pass = mismatches.length === 0
  && rows.length === authority.files
  && bytes === authority.bytes
  && projectionSha256 === authority.projection_sha256;

console.log(JSON.stringify({
  schema: "donggrol.p2_p4_narrative_invariance_audit.v1",
  pass,
  files: rows.length,
  bytes,
  projection_sha256: projectionSha256,
  mismatches
}, null, 2));
if (!pass) process.exitCode = 1;
