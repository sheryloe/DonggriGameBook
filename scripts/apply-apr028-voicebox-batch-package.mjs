import fs from "node:fs";
import path from "node:path";

const filePath = path.join(process.cwd(), "package.json");
let source = fs.readFileSync(filePath, "utf8");
const marker = '    "voicebox:wave12:cuda-plan": "node scripts/setup-wave12-voicebox-cuda.mjs --wheel-plan",';
if ((source.split(marker).length - 1) !== 1) throw new Error("voicebox package marker drift");
source = source.replace(marker, `    "voicebox:apr028:batch-plan": "node scripts/generate-apr028-voicebox-batch.mjs --plan",
    "voicebox:apr028:batch-self-test": "node scripts/generate-apr028-voicebox-batch.mjs --self-test",
    "voicebox:apr028:batch-generate": "cmd.exe /d /c scripts\\run-apr028-voicebox-batch.bat --generate --confirm-batch",
    "qa:apr028:voicebox-batches": "node scripts/generate-apr028-voicebox-batch.mjs --batch B1_P4_REMAINING_11 --self-test && node scripts/generate-apr028-voicebox-batch.mjs --batch B2_P3_11 --self-test && node scripts/generate-apr028-voicebox-batch.mjs --batch B3_P2_24 --self-test && node scripts/generate-apr028-voicebox-batch.mjs --batch B4_P1_14 --self-test",
    "ops:part2-4:promote-accountable-human-state": "node scripts/promote-part2-4-accountable-human-state.mjs",
    "qa:part2-4:promote-accountable-human-state": "node scripts/promote-part2-4-accountable-human-state.mjs --self-test",
${marker}`);
const oldAutomatic = 'npm run qa:apr028:p4-voice-acoustics && npm run qa:apr028:p4-voice-acoustics-negative && npm run qa:part2-4:accountable-evidence-v2:read-only';
const newAutomatic = 'npm run qa:apr028:p4-voice-acoustics && npm run qa:apr028:p4-voice-acoustics-negative && npm run qa:apr028:voicebox-batches && npm run qa:part2-4:promote-accountable-human-state && npm run qa:part2-4:accountable-evidence-v2:read-only';
if (!source.includes(oldAutomatic)) throw new Error("automatic voicebox marker drift");
source = source.replace(oldAutomatic, newAutomatic);
fs.writeFileSync(filePath, source, "utf8");
console.log("[apr028-voicebox] registered batch and human-state aliases");
