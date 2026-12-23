import fs from "node:fs";

const chapters = [];
for (let chapterNumber = 1; chapterNumber <= 20; chapterNumber += 1) {
  const chapterId = `ch${String(chapterNumber).padStart(2, "0")}`;
  chapters.push(JSON.parse(fs.readFileSync(`private/content/data/chapters/${chapterId}.json`, "utf8")));
}

const written = new Set();
const conditionReads = new Set();
const metadataReads = new Set();
const noteKeys = (text, target) => {
  for (const match of String(text ?? "").matchAll(/(p[1-4]\.[a-z0-9_.]+)/gu)) target.add(match[1]);
};

for (const chapter of chapters) {
  const blob = JSON.stringify(chapter);
  for (const match of blob.matchAll(/"(p[1-4]\.[a-z0-9_.]+)"/gu)) written.add(match[1]);
  for (const event of chapter.events ?? []) {
    noteKeys(JSON.stringify(event.conditions ?? []), conditionReads);
    for (const choice of event.choices ?? []) noteKeys(JSON.stringify(choice.conditions ?? []), conditionReads);
    const effects = [
      ...(event.on_enter_effects ?? []),
      ...(event.on_complete_effects ?? []),
      ...(event.choices ?? []).flatMap((choice) => choice.effects ?? [])
    ];
    for (const effect of effects) noteKeys(effect.meta?.if, metadataReads);
  }
  noteKeys(JSON.stringify(chapter.ending_matrix ?? []), conditionReads);
}

const runtimeConsumerFiles = [
  "packages/app-runtime/src/narrative/atmosphere.ts",
  "packages/app-runtime/src/audio/runtimeAudioManifest.ts",
  "packages/app-runtime/src/engine/soundManager.ts"
];
const runtimeConsumers = new Set();
for (const file of runtimeConsumerFiles) {
  const source = fs.readFileSync(file, "utf8");
  for (const key of written) {
    if (source.includes(`"${key}"`) || source.includes(`'${key}'`) || source.includes(`\`${key}\``)) runtimeConsumers.add(key);
  }
}

const conditionConsumed = (key) => conditionReads.has(key) || [...conditionReads].some((read) => read.startsWith(`${key}_`));
const liveConsumed = (key) => conditionConsumed(key)
  || metadataReads.has(key)
  || [...metadataReads].some((read) => read.startsWith(`${key}_`))
  || runtimeConsumers.has(key);
const historicalWriteOnly = [...written].filter((key) => !conditionConsumed(key)).sort();
const scannerOmissions = historicalWriteOnly.filter(liveConsumed).sort();
const genuineOrphans = historicalWriteOnly.filter((key) => !liveConsumed(key)).sort();

const expectedConsumed = [
  "p4.ending_audio_key",
  "p4.ending_epilogue_key",
  "p4.ending_voice_anchor",
  "p4.hearing_procedure_choice",
  "p4.locked_verdict_key",
  "p4.successor_mandate"
].sort();
const expectedOrphans = [
  "p4.gate_actual_headcount",
  "p4.gate_capacity_limit",
  "p4.gate_closure_policy",
  "p4.gate_manifest_headcount",
  "p4.gate_over_capacity",
  "p4.hearing_verdict_seed"
].sort();
const historicalReport = JSON.parse(fs.readFileSync("docs/story/canon-data-agreement.json", "utf8"));
const historicalFinding = historicalReport.findings?.find((finding) => finding.clause === "8-3");
const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);

const checks = [
  { id: "S05A-001", pass: historicalWriteOnly.length === 12, detail: `historical=${historicalWriteOnly.length}` },
  { id: "S05A-002", pass: same(scannerOmissions, expectedConsumed), detail: `consumed=${scannerOmissions.length} ${scannerOmissions.join("|")}` },
  { id: "S05A-003", pass: same(genuineOrphans, expectedOrphans), detail: `genuine=${genuineOrphans.length} ${genuineOrphans.join("|")}` },
  { id: "S05A-004", pass: String(historicalFinding?.actual) === "12", detail: `historical-report-actual=${historicalFinding?.actual ?? "missing"}` },
  { id: "S05A-005", pass: runtimeConsumerFiles.every((file) => fs.existsSync(file)), detail: `runtime-consumer-files=${runtimeConsumerFiles.length}` }
];

for (const check of checks) console.log(`[${check.pass ? "PASS" : "FAIL"}] ${check.id} ${check.detail}`);
process.exit(checks.every((check) => check.pass) ? 0 : 1);
