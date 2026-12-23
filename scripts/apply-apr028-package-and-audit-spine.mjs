import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
function rewrite(relativePath, transform) {
  const filePath = path.join(root, relativePath);
  const before = fs.readFileSync(filePath, "utf8");
  const after = transform(before);
  if (after === before) throw new Error(`No change produced for ${relativePath}`);
  fs.writeFileSync(filePath, after, "utf8");
  console.log(`[apr028-spine] updated ${relativePath}`);
}
function once(text, from, to, label) {
  const count = text.split(from).length - 1;
  if (count !== 1) throw new Error(`${label}: expected one match, got ${count}`);
  return text.replace(from, to);
}

rewrite("package.json", (source) => {
  const marker = '    "voicebox:wave12:cuda-plan": "node scripts/setup-wave12-voicebox-cuda.mjs --wheel-plan",';
  const inserted = `    "ops:apr028:p2-stage-voice": "node scripts/write-part2-stage-voice-cues.mjs --write",
    "qa:apr028:p2-stage-voice": "node scripts/audit-part2-stage-voice-cues.mjs --no-write",
    "qa:apr028:p2-stage-voice-negative": "node scripts/audit-part2-stage-voice-cues.mjs --self-test-duplicate-event --no-write && node scripts/audit-part2-stage-voice-cues.mjs --self-test-source-hash --no-write && node scripts/audit-part2-stage-voice-cues.mjs --self-test-wrong-speaker --no-write && node scripts/audit-part2-stage-voice-cues.mjs --self-test-missing-scene-runtime --no-write && node scripts/audit-part2-stage-voice-cues.mjs --self-test-false-generated --no-write && node scripts/audit-part2-stage-voice-cues.mjs --self-test-false-human --no-write && node scripts/audit-part2-stage-voice-cues.mjs --self-test-resolver-collision --no-write",
    "ops:part2-4:accountable-evidence-v2": "node scripts/write-part2-4-accountable-evidence-v2.mjs",
    "ops:part2-4:import-accountable-evidence": "node scripts/import-part2-4-accountable-evidence-v2.mjs",
    "qa:part2-4:accountable-evidence-v2": "node scripts/audit-part2-4-accountable-evidence-v2.mjs",
    "qa:part2-4:accountable-evidence-v2:read-only": "node scripts/audit-part2-4-accountable-evidence-v2.mjs --no-write",
    "qa:part2-4:accountable-evidence-v2-negative": "node scripts/audit-part2-4-accountable-evidence-v2.mjs --self-test-false-human --no-write && node scripts/audit-part2-4-accountable-evidence-v2.mjs --self-test-source-drift --no-write && node scripts/audit-part2-4-accountable-evidence-v2.mjs --self-test-drop-scene-voice --no-write && node scripts/audit-part2-4-accountable-evidence-v2.mjs --self-test-forged-inherited --no-write && node scripts/audit-part2-4-accountable-evidence-v2.mjs --self-test-false-go --no-write",
    "qa:part2-4:accountable-evidence-importer": "node scripts/import-part2-4-accountable-evidence-v2.mjs --self-test-all",
    "qa:apr028:p4-voice-acoustics": "node scripts/audit-p4-voicebox-six-line-acoustics.mjs --no-write",
    "qa:apr028:p4-voice-acoustics-negative": "node scripts/audit-p4-voicebox-six-line-acoustics.mjs --self-test-silence --no-write && node scripts/audit-p4-voicebox-six-line-acoustics.mjs --self-test-clipping --no-write && node scripts/audit-p4-voicebox-six-line-acoustics.mjs --self-test-dc-offset --no-write && node scripts/audit-p4-voicebox-six-line-acoustics.mjs --self-test-hash --no-write && node scripts/audit-p4-voicebox-six-line-acoustics.mjs --self-test-format --no-write",
    "qa:apr028:p4-voice-acceptance-importer": "node scripts/import-p4-voicebox-six-line-acceptance.mjs --self-test",
    "ops:apr028:voicebox-production-plan": "node scripts/write-apr028-voicebox-production-plan.mjs",
    "qa:apr028:voicebox-production-plan": "node scripts/write-apr028-voicebox-production-plan.mjs --no-write",
${marker}`;
  let next = once(source, marker, inserted, "package APR028 aliases");
  const oldAutomatic = 'npm run qa:part2-4:toss-human-evidence-readiness && npm run qa:part2-4:toss-human-evidence-readiness-negative && npm run qa:part2:chapter-three-stage';
  const newAutomatic = 'npm run qa:part2-4:toss-human-evidence-readiness && npm run qa:part2-4:toss-human-evidence-readiness-negative && npm run qa:apr028:p2-stage-voice && npm run qa:apr028:p2-stage-voice-negative && npm run qa:apr028:p4-voice-acoustics && npm run qa:apr028:p4-voice-acoustics-negative && npm run qa:part2-4:accountable-evidence-v2:read-only && npm run qa:part2-4:accountable-evidence-v2-negative && npm run qa:part2-4:accountable-evidence-importer && npm run qa:part2:chapter-three-stage';
  next = once(next, oldAutomatic, newAutomatic, "toss automatic APR028 routing");
  return next;
});

rewrite("scripts/audit-part1-4-qa-spine.mjs", (source) => {
  let next = once(source,
    '    && audioRuntime.required_files?.voice === 40\n    && audioRuntime.present_files?.bgm === 0',
    '    && audioRuntime.required_files?.voice === 40\n    && audioRuntime.required_files?.scene_voice === 12\n    && audioRuntime.present_files?.bgm === 0',
    "qa spine required scene voice");
  next = once(next,
    '    && audioRuntime.present_files?.voice === 6\n    && audioRuntime.generation_complete === false',
    '    && audioRuntime.present_files?.voice === 6\n    && audioRuntime.present_files?.scene_voice === 0\n    && audioRuntime.generation_complete === false',
    "qa spine present scene voice");
  next = next.replace("audio v2 contract", "audio v3 contract");
  return next;
});

rewrite("scripts/audit-part2-4-current-product-score.mjs", (source) => {
  let next = source.replaceAll('"audio:required_voice_40", "audio:present_voice_6"', '"audio:required_voice_40_scene_12", "audio:present_voice_6_scene_0"');
  next = once(next,
    '  if (signalId === "required_voice_40") return source.required_files?.voice === 40;\n  if (signalId === "present_voice_6") return source.present_files?.voice === 6;',
    '  if (signalId === "required_voice_40_scene_12") return source.required_files?.voice === 40 && source.required_files?.scene_voice === 12;\n  if (signalId === "present_voice_6_scene_0") return source.present_files?.voice === 6 && source.present_files?.scene_voice === 0;',
    "product score scene voice signals");
  next = once(next,
    '  if (audio.required_files?.bgm !== 22\n    || audio.required_files?.sfx !== 18\n    || audio.required_files?.voice !== 40\n    || audio.present_files?.bgm !== 0\n    || audio.present_files?.sfx !== 18\n    || audio.present_files?.voice !== 6\n    || audio.generation_complete !== false) errors.push("audio v2 required/present file-state contract changed; rescore explicitly");',
    '  if (audio.required_files?.bgm !== 24\n    || audio.required_files?.sfx !== 18\n    || audio.required_files?.voice !== 40\n    || audio.required_files?.scene_voice !== 12\n    || audio.present_files?.bgm !== 0\n    || audio.present_files?.sfx !== 18\n    || audio.present_files?.voice !== 6\n    || audio.present_files?.scene_voice !== 0\n    || audio.generation_complete !== false) errors.push("audio v3 required/present file-state contract changed; rescore explicitly");',
    "product score v3 state");
  return next;
});

rewrite("scripts/audit-part2-4-accountable-evidence-v2.mjs", (source) => {
  let next = once(source,
    'const selfTest = process.argv.find((argument) => argument.startsWith("--self-test-")) ?? null;\n',
    'const selfTest = process.argv.find((argument) => argument.startsWith("--self-test-")) ?? null;\nconst noWrite = process.argv.includes("--no-write");\n',
    "accountable no-write flag");
  next = once(next,
    'fs.writeFileSync(path.join(ops, "PART2_4_ACCOUNTABLE_EVIDENCE_V2_AUDIT.json"), `${JSON.stringify(report, null, 2)}\\n`, "utf8");\nfs.writeFileSync(path.join(ops, "PART2_4_ACCOUNTABLE_EVIDENCE_V2_AUDIT.md"), `${[',
    'if (!noWrite) {\n  fs.writeFileSync(path.join(ops, "PART2_4_ACCOUNTABLE_EVIDENCE_V2_AUDIT.json"), `${JSON.stringify(report, null, 2)}\\n`, "utf8");\n  fs.writeFileSync(path.join(ops, "PART2_4_ACCOUNTABLE_EVIDENCE_V2_AUDIT.md"), `${[',
    "accountable write guard open");
  next = once(next,
    '].join("\\n")}\\n`, "utf8");\nconsole.log(`[accountable-evidence-v2]',
    '].join("\\n")}\\n`, "utf8");\n}\nconsole.log(`[accountable-evidence-v2]',
    "accountable write guard close");
  return next;
});
