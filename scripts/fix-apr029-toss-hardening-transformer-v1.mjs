import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const target = path.resolve("scripts/apply-apr029-toss-source-target-hardening.mjs");
const expectedSha256 = "9e00f1e379c6dc60dcfb2f22f9a1bf86a133bc89a96f43dd4d7ce75d8f101e36";
const mode = process.argv.includes("--apply") ? "apply" : process.argv.includes("--check") ? "check" : null;
if (!mode) throw new Error("Use --check or --apply");

const input = fs.readFileSync(target);
const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
if (sha256(input) !== expectedSha256) throw new Error("transformer_before_sha256_drift:" + sha256(input));

const text = input.toString("utf8");
const label = '    "binder:self-facts"';
const labelIndex = text.indexOf(label);
if (labelIndex < 0 || text.indexOf(label, labelIndex + label.length) >= 0) throw new Error("binder_self_facts_label_boundary");
const blockStart = text.lastIndexOf("  source = replaceOnce(\n", labelIndex);
const blockEnd = text.indexOf("  source = replaceOnce(\n", labelIndex + label.length);
if (blockStart < 0 || blockEnd < 0 || blockEnd <= blockStart) throw new Error("binder_self_facts_block_boundary");

const replacement = `  source = replaceOnce(
    source,
    "    sizeClosure: { path:",
    '    runtimeTree: { path: \`\${part.staging_path}\\\\runtime-content\\\\toss-runtime-asset-target-tree.json\`, bytes: 250, sha256: "e".repeat(64) },\\n    sizeClosure: { path:',
    "binder:self-facts"
  );
`;
const output = Buffer.from(text.slice(0, blockStart) + replacement + text.slice(blockEnd), "utf8");
if (mode === "apply") fs.writeFileSync(target, output);
console.log(JSON.stringify({ mode, path: target, before_sha256: expectedSha256, after_sha256: sha256(output) }, null, 2));
