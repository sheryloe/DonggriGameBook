import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apply = process.argv.includes("--apply");
const generatorPath = path.join(root, "scripts", "generate-apr028-voicebox-batch.mjs");
const packagePath = path.join(root, "package.json");
const evidencePath = path.join(root, "docs", "ops", "APR029_VOICEBOX_BATCH_ACOUSTIC_APPLY.json");
const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");

const originalGenerator = fs.readFileSync(generatorPath, "utf8");
let nextGenerator = originalGenerator;
if (!nextGenerator.includes('import { auditPcm16File } from "./lib/pcm16-wav-audit.mjs";')) {
  const anchor = 'import { spawnSync } from "node:child_process";';
  if (!nextGenerator.includes(anchor)) throw new Error("generator import anchor drift");
  nextGenerator = nextGenerator.replace(anchor, `${anchor}\nimport { auditPcm16File } from "./lib/pcm16-wav-audit.mjs";`);
}

const oldGenerated = `  const generated = rows.flatMap((row) => fs.existsSync(row.attempt_output) ? [{
    ...row,
    attempt_bytes: fs.statSync(row.attempt_output).size,
    attempt_sha256: sha256File(row.attempt_output)
  }] : []);
  const pass = result.status === 0 && generated.length === rows.length && generated.every((row) => row.attempt_bytes > 44);`;
const newGenerated = `  const generated = rows.flatMap((row) => {
    if (!fs.existsSync(row.attempt_output)) return [];
    const technical = auditPcm16File(row.attempt_output);
    return [{
      ...row,
      attempt_bytes: technical.metrics.bytes,
      attempt_sha256: technical.metrics.sha256,
      technical_audit: technical
    }];
  });
  const pass = result.status === 0 && generated.length === rows.length && generated.every((row) => row.technical_audit.pass);`;
if (nextGenerator.includes(oldGenerated)) nextGenerator = nextGenerator.replace(oldGenerated, newGenerated);
else if (!nextGenerator.includes(newGenerated)) throw new Error("generator technical block drift");

const oldCopy = `    fs.copyFileSync(row.attempt_output, row.repo_output, fs.constants.COPYFILE_EXCL);
    row.repo_bytes = fs.statSync(row.repo_output).size;
    row.repo_sha256 = sha256File(row.repo_output);
    if (row.repo_bytes !== row.attempt_bytes || row.repo_sha256 !== row.attempt_sha256) throw new Error(\`repo_import_hash_mismatch:\${row.item_id}\`);`;
const newCopy = `    fs.copyFileSync(row.attempt_output, row.repo_output, fs.constants.COPYFILE_EXCL);
    const repoTechnical = auditPcm16File(row.repo_output, { bytes: row.attempt_bytes, sha256: row.attempt_sha256 });
    if (!repoTechnical.pass) throw new Error(\`repo_import_acoustic_or_hash_mismatch:\${row.item_id}\`);
    row.repo_bytes = repoTechnical.metrics.bytes;
    row.repo_sha256 = repoTechnical.metrics.sha256;
    row.repo_technical_audit = repoTechnical;`;
if (nextGenerator.includes(oldCopy)) nextGenerator = nextGenerator.replace(oldCopy, newCopy);
else if (!nextGenerator.includes(newCopy)) throw new Error("generator repo-copy block drift");

const originalPackage = fs.readFileSync(packagePath, "utf8");
const packageJson = JSON.parse(originalPackage);
const aliases = {
  "voicebox:apr028:batch-self-test": "node scripts/generate-apr028-voicebox-batch.mjs --batch B1_P4_REMAINING_11 --self-test",
  "qa:apr029:voicebox-batch-acoustics": "node scripts/audit-apr029-voicebox-batch-acoustic-contract.mjs",
  "qa:apr029:voicebox-batch-acoustics-negative": "node scripts/audit-apr029-voicebox-batch-acoustic-contract.mjs --self-test-silence && node scripts/audit-apr029-voicebox-batch-acoustic-contract.mjs --self-test-clipping && node scripts/audit-apr029-voicebox-batch-acoustic-contract.mjs --self-test-dc-offset && node scripts/audit-apr029-voicebox-batch-acoustic-contract.mjs --self-test-format && node scripts/audit-apr029-voicebox-batch-acoustic-contract.mjs --self-test-hash && node scripts/audit-apr029-voicebox-batch-acoustic-contract.mjs --self-test-edge-silence"
};
for (const [name, command] of Object.entries(aliases)) packageJson.scripts[name] = command;
const chainName = "qa:wave12:read-only";
for (const command of ["npm run qa:apr029:voicebox-batch-acoustics", "npm run qa:apr029:voicebox-batch-acoustics-negative"]) {
  if (!packageJson.scripts[chainName].includes(command)) packageJson.scripts[chainName] = `${packageJson.scripts[chainName]} && ${command}`;
}
const nextPackage = `${JSON.stringify(packageJson, null, 2)}\n`;
const checks = {
  generator_imports_shared_auditor: nextGenerator.includes('import { auditPcm16File } from "./lib/pcm16-wav-audit.mjs";'),
  attempt_audit_before_copy: nextGenerator.indexOf("auditPcm16File(row.attempt_output") >= 0 && nextGenerator.indexOf("auditPcm16File(row.attempt_output") < nextGenerator.indexOf("fs.copyFileSync(row.attempt_output"),
  repo_audit_after_copy: nextGenerator.includes("auditPcm16File(row.repo_output"),
  bytes_only_gate_removed: !nextGenerator.includes("row.attempt_bytes > 44"),
  package_aliases_exact: Object.entries(aliases).every(([name, command]) => packageJson.scripts[name] === command),
  read_only_chain_registered: ["qa:apr029:voicebox-batch-acoustics", "qa:apr029:voicebox-batch-acoustics-negative"].every((name) => packageJson.scripts[chainName].includes(name))
};
const pass = Object.values(checks).every(Boolean);
if (!pass) throw new Error(`APR-029 acoustic apply checks failed: ${JSON.stringify(checks)}`);
const evidence = {
  schema: "donggrol.apr029.voicebox_batch_acoustic_apply.v1",
  mode: apply ? "apply" : "plan",
  pass,
  generator_before_sha256: sha256(originalGenerator),
  generator_after_sha256: sha256(nextGenerator),
  package_before_sha256: sha256(originalPackage),
  package_after_sha256: sha256(nextPackage),
  checks,
  human_listening_approved: false,
  release_go_allowed: false
};
if (apply) {
  fs.writeFileSync(generatorPath, nextGenerator, "utf8");
  fs.writeFileSync(packagePath, nextPackage, "utf8");
  fs.writeFileSync(evidencePath, `${JSON.stringify(evidence, null, 2)}\n`, "utf8");
}
console.log(JSON.stringify(evidence, null, 2));
