import fs from "node:fs";
import path from "node:path";

const filePath = path.join(process.cwd(), "package.json");
let source = fs.readFileSync(filePath, "utf8");
const marker = '    "qa:toss-first:runtime-surface": "node scripts/audit-toss-first-runtime-surface.mjs",';
const count = source.split(marker).length - 1;
if (count !== 1) throw new Error(`package marker count ${count}`);
source = source.replace(marker, `    "ops:apr028:toss-evidence-build-contract": "node scripts/write-apr028-toss-evidence-build-contract.mjs",
    "qa:apr028:toss-evidence-build-contract": "node scripts/audit-apr028-toss-evidence-build-contract.mjs --no-write",
    "qa:apr028:toss-evidence-build-contract-negative": "node scripts/audit-apr028-toss-evidence-build-contract.mjs --self-test-production-ad --no-write && node scripts/audit-apr028-toss-evidence-build-contract.mjs --self-test-fingerprint --no-write && node scripts/audit-apr028-toss-evidence-build-contract.mjs --self-test-release-contribution --no-write && node scripts/audit-apr028-toss-evidence-build-contract.mjs --self-test-false-allowed --no-write && node scripts/audit-apr028-toss-evidence-build-contract.mjs --self-test-legacy-path --no-write",
    "build:apr028:toss-evidence-only": "cmd.exe /d /c scripts\\run-apr028-toss-evidence-build.bat",
${marker}`);
const oldAutomatic = 'npm run qa:toss-first:shell && npm run qa:toss-first:runtime-surface:read-only';
const newAutomatic = 'npm run qa:toss-first:shell && npm run qa:apr028:toss-evidence-build-contract && npm run qa:apr028:toss-evidence-build-contract-negative && npm run qa:toss-first:runtime-surface:read-only';
if (!source.includes(oldAutomatic)) throw new Error("automatic marker missing");
source = source.replace(oldAutomatic, newAutomatic);
fs.writeFileSync(filePath, source, "utf8");
console.log("[apr028-toss-evidence] registered package aliases");
