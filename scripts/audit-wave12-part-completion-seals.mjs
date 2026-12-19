import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import {
  SEAL_STATES,
  buildCompletionRegistry,
  comparableRegistry
} from "./lib/wave12-part-completion-seals.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ops = path.join(root, "docs", "ops");
const registryPath = path.join(ops, "PART1_4_COMPLETION_SEALS.json");
const noWrite = process.argv.includes("--no-write");
if (!fs.existsSync(registryPath)) throw new Error("Completion seal registry missing; run ops:wave12:completion-seals first");

const current = JSON.parse(fs.readFileSync(registryPath, "utf8"));
const expected = buildCompletionRegistry(root, { previousRegistry: current });
const mediaManifest = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "media-pack.json"), "utf8"));
const mutated = structuredClone(current);
const selfTest = process.argv.find((arg) => arg.startsWith("--self-test-")) ?? null;

if (selfTest === "--self-test-fabricated-human") {
  Object.assign(mutated.seals[1], {
    human_evidence_ids: ["made-up-P2"],
    score_950: 950,
    items_48_plus: 20,
    blockers: [],
    seal_state: "sealed",
    bundle_path: "F:\\fabricated\\P2.zip",
    bundle_hash: "a".repeat(64),
    bundle_bytes: 100,
    go_status: "GO"
  });
} else if (selfTest === "--self-test-bundle-before-go") {
  Object.assign(mutated.seals[2], {
    bundle_path: "F:\\fabricated\\P3.zip",
    bundle_hash: "b".repeat(64),
    bundle_bytes: 100
  });
} else if (selfTest === "--self-test-hash-drift") {
  mutated.seals[3].manifest_hashes.content = "c".repeat(64);
} else if (selfTest === "--self-test-campaign-970") {
  mutated.campaign_970_proven = true;
  mutated.final_ait_blockers = [];
  mutated.integrated_ait_generation_allowed = true;
} else if (selfTest === "--self-test-state-transition") {
  mutated.seals[0].blockers.push("web_qa_bundle_pending");
} else if (selfTest === "--self-test-image-file-drop") {
  const p2 = mutated.seals.find((seal) => seal.part_id === "P2");
  const imageFile = p2?.source_fingerprint?.files?.find((file) => file.path.startsWith("public/generated/images/"));
  if (!imageFile) throw new Error("P2 image descriptor unavailable for negative mutation");
  p2.source_fingerprint.files = p2.source_fingerprint.files.filter((file) => file.path !== imageFile.path);
} else if (selfTest === "--self-test-p1-lyria-manifest-drop") {
  const p1 = mutated.seals.find((seal) => seal.part_id === "P1");
  p1.source_fingerprint.files = p1.source_fingerprint.files.filter((file) => file.path !== "Music Making/P1/manifest.json");
} else if (selfTest === "--self-test-p1-lyria-bgm-hash") {
  const p1 = mutated.seals.find((seal) => seal.part_id === "P1");
  p1.manifest_hashes.bgm = "d".repeat(64);
} else if (selfTest === "--self-test-p1-runtime-source-drop") {
  const p1 = mutated.seals.find((seal) => seal.part_id === "P1");
  p1.source_fingerprint.files = p1.source_fingerprint.files.filter((file) => file.path !== "apps/part1/src/utils/audio.ts");
} else if (selfTest === "--self-test-p1-human-lane-fanout") {
  const p1 = mutated.seals.find((seal) => seal.part_id === "P1");
  p1.human_evidence_ids = ["P1:single-status:forged"];
  p1.human_evidence_lanes = Object.fromEntries(Object.keys(p1.human_evidence_lanes).map((lane) => [lane, { proven: true, evidence_ids: ["P1:single-status:forged"] }]));
} else if (selfTest) {
  throw new Error(`Unknown self-test: ${selfTest}`);
}

const shaPattern = /^[a-f0-9]{64}$/u;
const sealSchema = JSON.parse(fs.readFileSync(path.join(root, "schemas", "part-completion-seal.schema.json"), "utf8"));
const validateSeal = new Ajv2020({ allErrors: true, strict: false, validateFormats: false }).compile(sealSchema);
const schemaResults = mutated.seals.map((seal) => ({ part_id: seal.part_id, pass: Boolean(validateSeal(seal)) }));
const exact = JSON.stringify(comparableRegistry(mutated)) === JSON.stringify(comparableRegistry(expected));
const stateContract = mutated.seals.every((seal) => {
  if (seal.seal_state === "draft") {
    return seal.go_status === "NO_GO"
      && seal.bundle_path === null
      && seal.bundle_hash === null
      && seal.bundle_bytes === 0
      && seal.blockers.length > 0
      && !seal.blockers.includes("web_qa_bundle_pending");
  }
  if (seal.seal_state === "bundle_eligible") {
    return seal.go_status === "NO_GO"
      && seal.bundle_path === null
      && seal.bundle_hash === null
      && seal.bundle_bytes === 0
      && JSON.stringify(seal.blockers) === JSON.stringify(["web_qa_bundle_pending"]);
  }
  return seal.seal_state === "sealed"
    && seal.go_status === "GO"
    && typeof seal.bundle_path === "string"
    && shaPattern.test(seal.bundle_hash ?? "")
    && seal.bundle_bytes > 0
    && seal.blockers.length === 0;
});
const terminalParts = mutated.seals.filter((seal) => seal.seal_state === "sealed").map((seal) => seal.part_id);
const eligibleParts = mutated.seals.filter((seal) => seal.seal_state === "bundle_eligible").map((seal) => seal.part_id);
const expectedAitBlockers = [
  ...mutated.seals.filter((seal) => seal.seal_state !== "sealed").map((seal) => `${seal.part_id}_not_sealed`),
  ...(mutated.campaign_970_proven ? [] : ["campaign_970_pending"])
];
const imageFingerprintContract = mutated.seals.every((seal) => {
  const files = seal.source_fingerprint?.files ?? [];
  const fileByPath = new Map(files.map((file) => [file.path, file]));
  const mediaRows = (mediaManifest.assets ?? []).filter((row) => row.part_id === seal.part_id);
  const candidateManifestRequired = ["P1", "P2", "P3"].includes(seal.part_id);
  return files.some((file) => file.path === `public/runtime-content/media-pack.json#${seal.part_id}-projection`)
    && files.some((file) => file.path === `packages/app-runtime/src/assets/runtimeArtOverrides.json#${seal.part_id}-projection`)
    && (!candidateManifestRequired || files.some((file) => file.path === `docs/ops/WAVE12_${seal.part_id}_IMAGE_CANDIDATES.json`))
    && mediaRows.length > 0
    && mediaRows.every((row) => {
      const descriptor = fileByPath.get(row.source_path);
      return descriptor?.bytes === row.bytes && descriptor?.sha256 === row.sha256;
    });
});
const p1Seal = mutated.seals.find((seal) => seal.part_id === "P1");
const p1LyriaManifest = JSON.parse(fs.readFileSync(path.join(root, "Music Making", "P1", "manifest.json"), "utf8"));
const p1Files = new Map((p1Seal?.source_fingerprint?.files ?? []).map((file) => [file.path, file]));
const p1SelectedPaths = (p1LyriaManifest.slots ?? [])
  .map((slot) => slot.selected_master?.repo_file)
  .filter((value) => typeof value === "string");
const p1SelectionsClosed = p1SelectedPaths.length === 8
  && p1LyriaManifest.human_state?.accepted_slot_count === 8
  && p1LyriaManifest.human_state?.full_length_listening_complete === true;
const p1LyriaDirectBinding = p1Files.has("Music Making/P1/manifest.json")
  && p1Files.has("apps/part1/src/utils/bgm.ts")
  && (!p1SelectionsClosed || p1SelectedPaths.every((file) => p1Files.has(file)))
  && (p1SelectionsClosed
    ? !p1Seal?.blockers?.some((blocker) => blocker.startsWith("p1_lyria_bgm_selection_pending:"))
    : p1Seal?.blockers?.some((blocker) => blocker.startsWith("p1_lyria_bgm_selection_pending:")) === true);
const sealSource = fs.readFileSync(path.join(root, "scripts", "lib", "wave12-part-completion-seals.mjs"), "utf8");
const p1RuntimeSourceBinding = [
  "apps/part1/src/utils/audio.ts",
  "apps/part1/src/utils/resultReceipt.ts",
  "apps/toss/src/Part1TossSurfaceBridge.tsx",
  "apps/toss/src/part1TossAdPolicy.ts",
  "apps/toss/build.mjs",
  "apps/toss/toss-build-contract.mjs",
  "package.json",
  "package-lock.json",
].every((file) => p1Files.has(file));
const p1AccountableHumanBinding = !sealSource.includes("PART1_MANUAL_PUBLIC_TEST_STATUS.json")
  && (p1Seal?.human_evidence_ids?.length > 0
    ? Object.values(p1Seal.human_evidence_lanes ?? {}).every((lane) => lane.proven === true && lane.evidence_ids.length > 0)
    : Object.values(p1Seal?.human_evidence_lanes ?? {}).every((lane) => lane.proven === false && lane.evidence_ids.length === 0));
const checks = [
  {
    id: "SEAL-001",
    pass: mutated.schema === "donggrol.part_completion_seal_registry.v1"
      && mutated.seal_mode === "three_state_guarded"
      && mutated.seals?.map((seal) => seal.part_id).join(",") === "P1,P2,P3,P4"
      && schemaResults.every((result) => result.pass),
    detail: `mode=${mutated.seal_mode}, parts=${mutated.seals?.length ?? 0}`
  },
  {
    id: "SEAL-002",
    pass: exact,
    detail: "registry exactly matches current private/runtime/media/QA inputs and verified bundle evidence"
  },
  {
    id: "SEAL-003",
    pass: mutated.seals.every((seal) => SEAL_STATES.includes(seal.seal_state)) && stateContract,
    detail: "draft, bundle_eligible, and sealed transitions enforce distinct blocker and bundle contracts"
  },
  {
    id: "SEAL-004",
    pass: mutated.seals.every((seal) => seal.source_fingerprint?.files?.filter((file) => file.path.startsWith("private/content/data/chapters/")).length === 5
      && shaPattern.test(seal.source_fingerprint?.sha256 ?? "")
      && Object.values(seal.manifest_hashes ?? {}).every((value) => shaPattern.test(value))
      && shaPattern.test(seal.automatic_qa_hash ?? "")),
    detail: "each Part seals five private chapters plus content/image/voice/BGM/automatic-QA hashes"
  },
  {
    id: "SEAL-005",
    pass: mutated.seals.every((seal) => !("campaign_970_proven" in seal))
      && JSON.stringify(mutated.terminal_parts) === JSON.stringify(terminalParts)
      && JSON.stringify(mutated.bundle_generation_allowed_parts) === JSON.stringify(eligibleParts),
    detail: "campaign 970 is registry-only; terminal and bundle-eligible Part lists are derived"
  },
  {
    id: "SEAL-006",
    pass: JSON.stringify(mutated.final_ait_blockers) === JSON.stringify(expectedAitBlockers)
      && mutated.integrated_ait_generation_allowed === (expectedAitBlockers.length === 0),
    detail: "integrated AIT requires four sealed Parts and campaign 970"
  },
  {
    id: "SEAL-007",
    pass: mutated.seals.every((seal) => !seal.blockers.includes("voice_generation_listening_or_casting_pending")
      && !seal.blockers.includes("bgm_generation_or_listening_pending")),
    detail: "generation, listening, casting, and release state remain independently blocked"
  },
  {
    id: "SEAL-008",
    pass: imageFingerprintContract,
    detail: "Part media projection, runtime overrides, candidate provenance, and exact runtime image bytes are sealed"
  },
  {
    id: "SEAL-009",
    pass: p1LyriaDirectBinding,
    detail: `P1 seal directly binds Lyria candidate manifest, selected master files when closed, review state, and runtime BGM mapping; selectionsClosed=${p1SelectionsClosed}`
  },
  {
    id: "SEAL-010",
    pass: p1RuntimeSourceBinding,
    detail: "P1 source fingerprint includes Part1 runtime, Toss bridge/build contract, package metadata, and lockfile"
  },
  {
    id: "SEAL-011",
    pass: p1AccountableHumanBinding,
    detail: "P1 accountable evidence is lane-specific and a single legacy status cannot fan out across human lanes"
  }
];
const pass = checks.every((check) => check.pass);
const audit = {
  schema: "donggrol.part_completion_seal_audit.v3",
  generated_at: new Date().toISOString(),
  pass,
  checks,
  seal_states: Object.fromEntries(mutated.seals.map((seal) => [seal.part_id, seal.seal_state])),
  terminal_parts: terminalParts,
  bundle_generation_allowed_parts: eligibleParts,
  campaign_970_proven: mutated.campaign_970_proven,
  integrated_ait_generation_allowed: mutated.integrated_ait_generation_allowed
};

if (selfTest) {
  if (pass) {
    console.error(`[wave12-completion-seals] negative mutation escaped: ${selfTest}`);
    process.exit(1);
  }
  console.log(`[wave12-completion-seals] negative mutation detected: ${selfTest}`);
  process.exit(0);
}

if (!noWrite) {
  fs.writeFileSync(path.join(ops, "PART1_4_COMPLETION_SEAL_AUDIT.json"), `${JSON.stringify(audit, null, 2)}\n`, "utf8");
  fs.writeFileSync(path.join(ops, "PART1_4_COMPLETION_SEAL_AUDIT.md"), `${[
  "# P1-P4 Completion Seal Audit",
  "",
  `- pass: ${pass}`,
  `- campaign 970 proven: ${audit.campaign_970_proven}`,
  `- integrated AIT allowed: ${audit.integrated_ait_generation_allowed}`,
  "",
  "| Part | State | GO | Blockers |",
  "| --- | --- | --- | ---: |",
  ...mutated.seals.map((seal) => `| ${seal.part_id} | ${seal.seal_state} | ${seal.go_status} | ${seal.blockers.length} |`),
  "",
  "| Check | Pass | Detail |",
  "| --- | --- | --- |",
  ...checks.map((check) => `| ${check.id} | ${check.pass} | ${check.detail} |`),
  ""
  ].join("\n")}\n`, "utf8");
}
console.log(`[wave12-completion-seals] pass=${pass} states=${mutated.seals.map((seal) => `${seal.part_id}:${seal.seal_state}`).join(",")} campaign970=${mutated.campaign_970_proven} ait=${mutated.integrated_ait_generation_allowed}`);
if (!pass) process.exit(1);
