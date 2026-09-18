import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apply = process.argv.includes("--apply");
const check = process.argv.includes("--check");
if (apply === check) throw new Error("Specify exactly one of --check or --apply");

function sha256(bytes) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

function stripGuardedPrefixBlock(source, startMarker, endMarker, expectedLines, label) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start + startMarker.length);
  if (start < 0 || end < 0) throw new Error(`correction_anchor_missing:${label}`);
  const blockStart = start + 1;
  const block = source.slice(blockStart, end);
  const lines = block.split("\n");
  if (lines.length !== expectedLines || lines.some((line) => !line.startsWith("+"))) {
    throw new Error(`correction_scope_mismatch:${label}:lines=${lines.length}`);
  }
  const corrected = lines.map((line) => line.slice(1)).join("\n");
  return `${source.slice(0, blockStart)}${corrected}${source.slice(end)}`;
}

const targets = [
  {
    path: path.join(root, "apps", "toss", "src", "TossPageFrame.tsx"),
    beforeSha256: "a4a024294870ebd50cc1111400c167fb4538adeeedb8d99f0ae94c926de0a28f",
    transform(source) {
      return stripGuardedPrefixBlock(
        source,
        "\n+type TossDecisionCueMode",
        "\n  const [safeArea, setSafeArea]",
        104,
        "tsx_decision_hook"
      );
    }
  },
  {
    path: path.join(root, "apps", "toss", "src", "styles.css"),
    beforeSha256: "f5ca1168063f7861105e065b8f84c4d842da577f9778c50576c5777ee76ea702",
    transform(source) {
      return stripGuardedPrefixBlock(
        source,
        "\n+  z-index: 29;",
        "\n  z-index: 30;",
        57,
        "css_decision_rail"
      );
    }
  }
];

const prepared = targets.map((target) => {
  const beforeBytes = fs.readFileSync(target.path);
  const beforeSha256 = sha256(beforeBytes);
  if (beforeSha256 !== target.beforeSha256) throw new Error(`source_sha_drift:${target.path}:${beforeSha256}`);
  const raw = beforeBytes.toString("utf8");
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  const source = raw.replaceAll("\r\n", "\n");
  const transformed = target.transform(source);
  const afterBytes = Buffer.from(eol === "\r\n" ? transformed.replaceAll("\n", "\r\n") : transformed, "utf8");
  return { ...target, beforeBytes: beforeBytes.byteLength, beforeSha256, afterBytes, afterSha256: sha256(afterBytes) };
});

if (apply) {
  for (const item of prepared) fs.writeFileSync(item.path, item.afterBytes);
}

console.log(JSON.stringify({
  schema: "donggrol.apr029_toss_decision_cue_correction.v1",
  mode: apply ? "apply" : "check",
  applied: apply,
  targets: prepared.map((item) => ({
    path: item.path,
    before_bytes: item.beforeBytes,
    before_sha256: item.beforeSha256,
    after_bytes: item.afterBytes.byteLength,
    after_sha256: item.afterSha256
  }))
}, null, 2));
