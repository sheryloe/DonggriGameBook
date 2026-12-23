import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const media = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "media-pack.json"), "utf8"));
const overrides = JSON.parse(fs.readFileSync(path.join(root, "packages", "app-runtime", "src", "assets", "runtimeArtOverrides.json"), "utf8"));
const candidates = (media.assets ?? []).filter((asset) => String(asset.logical_id).startsWith("p4.wave12."));
const acceptedWave11 = (media.assets ?? []).filter((asset) => String(asset.logical_id).startsWith("p4.wave11."));
const expectedAccepted = new Map([
  ["p4.wave11.ch18.hearing.canary.v01", "aacf45ba1e81b02c7c04db525b2ed538c792ec8ebf318699f7f3663b2fa1fbb1"],
  ["p4.wave11.cha_munsik.portrait.canary.v01", "76739a99a80d3890d726403a26507c932b10721dda7e9e6d526d2eab72b9ad80"],
  ["p4.wave11.gate_warden.canary.v01", "161b64d29c77108f9f7ef8ac0fb854ead69dce4551ea9740510143a71d29b9de"]
]);

if (process.argv.includes("--self-test-false-human")) candidates[0].human_visual_approval = true;
if (process.argv.includes("--self-test-hash-drift")) candidates[1].sha256 = "0".repeat(64);
if (process.argv.includes("--self-test-unbound")) candidates[2].runtime_override_bound = false;

const checks = [];
const add = (id, pass, detail) => checks.push({ id, pass, detail });
add("P4-IMG-001", candidates.length === 16, `candidates=${candidates.length}/16`);
add("P4-IMG-002", candidates.every((asset) => {
  const absolute = path.join(root, asset.source_path);
  if (!fs.existsSync(absolute)) return false;
  const bytes = fs.readFileSync(absolute);
  const isLandscape = String(asset.logical_id).includes(".background.");
  const dimensionsPass = isLandscape
    ? asset.width >= 1600 && asset.height >= 900
    : asset.width >= 1200 && asset.height >= 1200;
  return bytes.byteLength === asset.bytes
    && crypto.createHash("sha256").update(bytes).digest("hex") === asset.sha256
    && dimensionsPass
    && asset.format === "png";
}), "all candidate bytes, role-aware dimensions, format, and SHA256 match");
add("P4-IMG-003", candidates.every((asset) =>
  asset.technical_review === "passed"
  && asset.human_visual_approval === false
  && asset.review_state === "candidate_unreviewed"
  && asset.release_approved !== true),
  "technical import remains separate from human and release approval");
add("P4-IMG-004", candidates.every((asset) => {
  const mapping = (overrides.mappings ?? []).find((row) => row.src === `/${asset.source_path.replace(/^public\//u, "")}`);
  return asset.runtime_override_bound === true
    && mapping
    && JSON.stringify(mapping.runtime_art_keys) === JSON.stringify(asset.runtime_targets);
}), "candidate runtime mappings are exact and bound");
add("P4-IMG-005", acceptedWave11.length === 3
  && acceptedWave11.every((asset) =>
    expectedAccepted.get(asset.logical_id) === asset.sha256
    && asset.human_visual_approval === true
    && asset.review_state === "human_accepted"),
  "three accepted Wave 11 canaries remain exact-hash preserved");
add("P4-IMG-006", media.release_ready === false, "media pack release remains false");

const report = {
  schema: "donggrol.wave12.p4_image_runtime_audit.v1",
  pass: checks.every((check) => check.pass),
  checks,
  candidate_count: candidates.length,
  human_visual_approval: false,
  release_ready: false
};
console.log(JSON.stringify(report, null, 2));
const negative = process.argv.some((arg) => arg.startsWith("--self-test-"));
process.exit(negative ? (report.pass ? 1 : 0) : (report.pass ? 0 : 1));
