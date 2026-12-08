import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const target = path.join(process.cwd(), "package.json");
const expectedSourceSha256 = "d79e7c0ebd2d544c7b9e25152bb9dc643e5c6d79f19790008b029fd944463e0b";
const apply = process.argv.includes("--apply");
const technicalGates = [
  "qa:apr029:narrative-urgency",
  "qa:apr029:urgency-gameplay-state",
  "qa:apr029:p1-consequence-readback",
  "qa:apr029:ch20-ending-audio",
  "qa:apr029:release-score-authority",
  "qa:apr029:bgm-contract:part2-4",
  "qa:apr029:toss-evidence-build-readiness",
  "qa:apr029:toss-evidence-build-contract-negative",
];
const supersededTossGates = new Set([
  "qa:apr028:toss-evidence-build-contract",
  "qa:apr028:toss-evidence-build-contract-negative",
]);

function hash(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function parseCommands(value) {
  return value.split(" && ").map((command) => {
    const match = command.match(/^npm run (.+)$/u);
    if (!match) throw new Error(`aggregate contains non npm-run command: ${command}`);
    return match[1];
  });
}

function serialize(commands) {
  return commands.map((name) => `npm run ${name}`).join(" && ");
}

function insertAfter(commands, anchor, inserted) {
  const index = commands.indexOf(anchor);
  if (index < 0) throw new Error(`aggregate anchor missing: ${anchor}`);
  return [...commands.slice(0, index + 1), ...inserted, ...commands.slice(index + 1)];
}

const raw = fs.readFileSync(target, "utf8");
const sourceSha256 = hash(raw);
if (sourceSha256 !== expectedSourceSha256) {
  throw new Error(`package.json SHA drift expected ${expectedSourceSha256}, received ${sourceSha256}`);
}
const pkg = JSON.parse(raw);

let wave12 = parseCommands(pkg.scripts["qa:wave12:read-only"]);
wave12 = wave12.filter((name) => !technicalGates.includes(name));
wave12 = insertAfter(wave12, "typecheck:apps:negative", technicalGates);
pkg.scripts["qa:wave12:read-only"] = serialize(wave12);

let toss = parseCommands(pkg.scripts["qa:toss-first:automatic"]);
toss = toss.filter((name) => !technicalGates.includes(name)
  && name !== "qa:apr029:toss-evidence-build-contract"
  && !supersededTossGates.has(name));
toss = insertAfter(toss, "qa:toss-first:shell", technicalGates);
toss.push("qa:apr029:toss-evidence-build-contract");
pkg.scripts["qa:toss-first:automatic"] = serialize(toss);

for (const name of technicalGates) {
  if (wave12.filter((entry) => entry === name).length !== 1) throw new Error(`Wave12 duplicate/missing ${name}`);
  if (toss.filter((entry) => entry === name).length !== 1) throw new Error(`Toss duplicate/missing ${name}`);
}
if (toss.at(-1) !== "qa:apr029:toss-evidence-build-contract") throw new Error("Toss currentness gate must remain terminal");
if (toss.some((name) => supersededTossGates.has(name))) throw new Error("superseded APR-028 Toss gate remains in aggregate");

const eol = raw.includes("\r\n") ? "\r\n" : "\n";
const normalized = `${JSON.stringify(pkg, null, 2)}\n`;
const output = eol === "\r\n" ? normalized.replaceAll("\n", "\r\n") : normalized;
JSON.parse(output);
const outputSha256 = hash(output);
if (apply) fs.writeFileSync(target, output, "utf8");

console.log(JSON.stringify({
  schema: "donggrol.apr029.aggregate_gate_ordering.v1",
  target: "package.json",
  wave12_insert_after: "typecheck:apps:negative",
  toss_insert_after: "qa:toss-first:shell",
  toss_terminal_gate: "qa:apr029:toss-evidence-build-contract",
  superseded_removed_from_aggregate: [...supersededTossGates],
  source_sha256: sourceSha256,
  output_sha256: outputSha256,
  applied: apply,
}, null, 2));
