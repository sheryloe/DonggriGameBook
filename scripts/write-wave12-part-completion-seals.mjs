import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  PART_RANGES,
  buildCompletionRegistry,
  comparableRegistry
} from "./lib/wave12-part-completion-seals.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputPath = path.join(root, "docs", "ops", "PART1_4_COMPLETION_SEALS.json");

function parseArgs(argv) {
  const args = { partId: null, bundlePath: null, bundleHash: null };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--seal-bundle") args.partId = argv[++index] ?? null;
    else if (token === "--bundle-path") args.bundlePath = argv[++index] ?? null;
    else if (token === "--bundle-hash") args.bundleHash = argv[++index] ?? null;
    else throw new Error(`Unknown argument: ${token}`);
  }
  const requested = [args.partId, args.bundlePath, args.bundleHash].filter(Boolean).length;
  if (requested !== 0 && requested !== 3) throw new Error("--seal-bundle, --bundle-path, and --bundle-hash must be provided together");
  if (args.partId && !PART_RANGES[args.partId]) throw new Error(`Unknown Part: ${args.partId}`);
  if (args.bundleHash && !/^[a-f0-9]{64}$/u.test(args.bundleHash)) throw new Error("--bundle-hash must be a lowercase SHA256");
  return args;
}

const args = parseArgs(process.argv.slice(2));
const previous = fs.existsSync(outputPath) ? JSON.parse(fs.readFileSync(outputPath, "utf8")) : null;
const bundleOverride = args.partId ? {
  part_id: args.partId,
  bundle_path: path.resolve(args.bundlePath),
  bundle_hash: args.bundleHash
} : null;
const next = buildCompletionRegistry(root, { previousRegistry: previous, bundleOverride });

for (const oldSeal of previous?.seals ?? []) {
  const nextSeal = next.seals.find((seal) => seal.part_id === oldSeal.part_id);
  if (oldSeal.seal_state === "sealed" && nextSeal?.seal_state !== "sealed") {
    throw new Error(`Refusing to overwrite drifted sealed evidence for ${oldSeal.part_id}; run the audit and preserve the existing registry`);
  }
}
if (bundleOverride) {
  const target = next.seals.find((seal) => seal.part_id === bundleOverride.part_id);
  if (target?.seal_state !== "sealed") {
    throw new Error(`${bundleOverride.part_id} bundle was not sealed; non-bundle blockers or bundle verification remain`);
  }
}

fs.writeFileSync(outputPath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
const roundTrip = JSON.parse(fs.readFileSync(outputPath, "utf8"));
if (JSON.stringify(comparableRegistry(roundTrip)) !== JSON.stringify(comparableRegistry(next))) {
  throw new Error("Completion seal registry round-trip mismatch");
}

console.log(JSON.stringify({
  schema: "donggrol.part_completion_seal_writer.v2",
  output: path.relative(root, outputPath).replaceAll(path.sep, "/"),
  seal_mode: next.seal_mode,
  parts: next.seals.map((seal) => ({
    part_id: seal.part_id,
    seal_state: seal.seal_state,
    go_status: seal.go_status,
    score_950: seal.score_950,
    items_48_plus: seal.items_48_plus,
    blockers: seal.blockers
  })),
  campaign_970_proven: next.campaign_970_proven,
  integrated_ait_generation_allowed: next.integrated_ait_generation_allowed
}, null, 2));
