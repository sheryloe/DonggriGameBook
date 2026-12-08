import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apply = process.argv.includes("--apply");

function sha256(bytes) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

function replaceOnce(source, before, after, label) {
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) {
    throw new Error(`${label}: expected exactly one source anchor`);
  }
  return `${source.slice(0, first)}${after}${source.slice(first + before.length)}`;
}

const targets = [
  {
    path: path.join(root, "packages", "app-runtime", "src", "narrative", "urgency.ts"),
    beforeSha256: "f41c57093fda6f397794b2ac02ba16ae3afe52a1dd93835aa535fe2843e03f56",
    transform(source) {
      return replaceOnce(
        source,
        "      gatePressure,\n      3,\n      6,",
        "      gatePressure,\n      3,\n      9,",
        "p2_authoritative_collapse_threshold"
      );
    }
  },
  {
    path: path.join(root, "scripts", "test-apr029-narrative-urgency.ts"),
    beforeSha256: "476ce567d87ea51157ae309d4033f8e176c0e65ae80dbc32a19407b3fbb89d9d",
    transform(source) {
      let next = replaceOnce(
        source,
        "stats: { ...base.stats, queue_pressure: 2, flood_pressure: 2, pursuit_meter: 1 }",
        "stats: { ...base.stats, queue_pressure: 3, flood_pressure: 2, pursuit_meter: 1 }",
        "p2_critical_fixture"
      );
      const detailMatches = [...next.matchAll(/^assert\.match\(p2Critical\.detail,.*$/gmu)];
      if (detailMatches.length !== 1) {
        throw new Error("p2_critical_detail: expected exactly one source line");
      }
      next = next.replace(
        /^assert\.match\(p2Critical\.detail,.*$/mu,
        `assert.equal(p2Critical.signals.find((signal) => signal.id === "p2_gate_pressure")?.value.startsWith("9"), true);`
      );
      return next;
    }
  }
];

const prepared = targets.map((target) => {
  const beforeBytes = fs.readFileSync(target.path);
  const beforeSha256 = sha256(beforeBytes);
  if (beforeSha256 !== target.beforeSha256) {
    throw new Error(`${target.path}: frozen SHA drift ${beforeSha256}`);
  }
  const afterBytes = Buffer.from(target.transform(beforeBytes.toString("utf8")), "utf8");
  return { ...target, beforeBytes, beforeSha256, afterBytes, afterSha256: sha256(afterBytes) };
});

if (apply) {
  for (const item of prepared) fs.writeFileSync(item.path, item.afterBytes);
}

console.log(JSON.stringify({
  schema: "donggrol.apr029.runtime_urgency_p2_threshold.v2",
  mode: apply ? "apply" : "check",
  applied: apply,
  rule: "gate_pressure_boundary_3_collapse_9",
  targets: prepared.map((item) => ({
    path: path.relative(root, item.path).replaceAll(path.sep, "/"),
    before_bytes: item.beforeBytes.byteLength,
    before_sha256: item.beforeSha256,
    after_bytes: item.afterBytes.byteLength,
    after_sha256: item.afterSha256
  }))
}, null, 2));
