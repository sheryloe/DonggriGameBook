import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const target = path.resolve("scripts/bind-apr029-toss-evidence-build.mjs");
const expectedSha256 = "e5dc4ad8ba94aaf891c590cf049426a67d7c2a2bdedacc1827be5b47d990fdda";
const mode = process.argv.includes("--apply") ? "apply" : process.argv.includes("--check") ? "check" : null;
if (!mode) throw new Error("Use --check or --apply");
const input = fs.readFileSync(target);
const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
if (sha256(input) !== expectedSha256) throw new Error("binder_before_sha256_drift:" + sha256(input));
const text = input.toString("utf8");
const before = '    runtimeTree: { path: `${part.staging_path}\\runtime-content\\toss-runtime-asset-target-tree.json`, bytes: 250, sha256: "e".repeat(64) },';
const after = '    runtimeTree: { path: `${part.staging_path}\\\\runtime-content\\\\toss-runtime-asset-target-tree.json`, bytes: 250, sha256: "e".repeat(64) },';
const first = text.indexOf(before);
if (first < 0 || text.indexOf(before, first + before.length) >= 0) throw new Error("binder_selftest_path_boundary");
const output = Buffer.from(text.slice(0, first) + after + text.slice(first + before.length), "utf8");
if (mode === "apply") fs.writeFileSync(target, output);
console.log(JSON.stringify({ mode, before_sha256: expectedSha256, after_sha256: sha256(output) }, null, 2));
