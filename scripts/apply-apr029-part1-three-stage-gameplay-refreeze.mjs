import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const target = path.join(process.cwd(), "scripts", "harden-part1-toss-three-stage.mjs");
const expectedSourceSha256 = "87fc1b76efa8768264326b9a6a0b83d904f7f01f10c726d810fb5524128bcb35";
const apply = process.argv.includes("--apply");
const expectedGameplayHashes = {
  CH01: "7f4355d9d96dccfbb8f006da5a4b5599bbc240ea50cd754ee375b612fe923a6a",
  CH02: "9725aa5da76b7e50abb24d9884b281ea926e76803817509657153e34c18a3f12",
  CH03: "f1895cfb3cd3d72233ad88b6daf93721d2445d6510b412d2d192068dd2a9fe00",
  CH04: "493bcd0ed85a155c4a10c0a0e32f71c700912f858a184d82bfe5b177d7ea810e",
  CH05: "4dc930a47775d427af991d7c082876791914f559f6e0230295d8f21b161dd8f1",
};

function hash(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

const raw = fs.readFileSync(target, "utf8");
const sourceSha256 = hash(raw);
if (sourceSha256 !== expectedSourceSha256) {
  throw new Error(`source SHA drift expected ${expectedSourceSha256}, received ${sourceSha256}`);
}

const blockPattern = /export const EXPECTED_GAMEPLAY_HASHES = \{\r?\n(?:  CH\d{2}: "[a-f0-9]{64}",?\r?\n){5}\};/u;
const matches = raw.match(new RegExp(blockPattern.source, "gu")) ?? [];
if (matches.length !== 1) throw new Error(`expected one gameplay hash block, received ${matches.length}`);
const eol = raw.includes("\r\n") ? "\r\n" : "\n";
const nextBlock = [
  "export const EXPECTED_GAMEPLAY_HASHES = {",
  ...Object.entries(expectedGameplayHashes).map(([chapterId, value], index, rows) => `  ${chapterId}: "${value}"${index < rows.length - 1 ? "," : ""}`),
  "};",
].join(eol);
const output = raw.replace(blockPattern, nextBlock);
const outputSha256 = hash(output);
if (apply) fs.writeFileSync(target, output, "utf8");

console.log(JSON.stringify({
  schema: "donggrol.apr029.gameplay_hash_refreeze.v1",
  target: "scripts/harden-part1-toss-three-stage.mjs",
  chapters: Object.keys(expectedGameplayHashes),
  identity_hashes_changed: false,
  source_sha256: sourceSha256,
  output_sha256: outputSha256,
  applied: apply,
}, null, 2));
