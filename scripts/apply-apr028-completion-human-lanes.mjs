import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function rewrite(relativePath, transform) {
  const filePath = path.join(root, relativePath);
  const before = fs.readFileSync(filePath, "utf8");
  const after = transform(before);
  if (after === before) throw new Error(`No change produced for ${relativePath}`);
  fs.writeFileSync(filePath, after, "utf8");
  console.log(`[apr028-completion] updated ${relativePath}`);
}

function once(text, from, to, label) {
  const count = text.split(from).length - 1;
  if (count !== 1) throw new Error(`${label}: expected one match, got ${count}`);
  return text.replace(from, to);
}

rewrite("scripts/lib/wave12-part-completion-seals.mjs", (source) => {
  let next = source;
  next = once(next,
    'import path from "node:path";\n',
    'import path from "node:path";\nimport { currentAcceptedEvidenceAudit } from "../part2-4-accountable-evidence-v2.mjs";\n',
    "accountable evidence import");
  next = once(next,
    'const EXPECTED_VOICE = { P1: 14, P2: 12, P3: 11, P4: 17 };\nconst EXPECTED_BGM = { P2: 7, P3: 5, P4: 12 };',
    'const EXPECTED_VOICE = { P1: 14, P2: 12, P3: 11, P4: 17 };\nconst EXPECTED_SCENE_VOICE = { P1: 0, P2: 12, P3: 0, P4: 0 };\nconst EXPECTED_BGM = { P2: 7, P3: 5, P4: 12 };',
    "scene voice counts");
  const oldHuman = `function humanEvidenceIds(root, partId, partScore, humanSpine) {
  if (partId === "P1") {
    const statusPath = path.join(root, "docs", "ops", "PART1_MANUAL_PUBLIC_TEST_STATUS.json");
    const status = readJson(statusPath, {});
    return partScore.release_go_allowed === true
      && status.release_go_allowed === true
      && fs.existsSync(statusPath)
      ? [\`P1:\${descriptor(root, statusPath).sha256}\`]
      : [];
  }

  const accepted = (humanSpine.accepted_imports ?? []).find((row) => row.part_id === partId);
  const acceptedPath = path.join(root, "docs", "ops", \`\${partId.replace("P", "PART")}_HUMAN_EVIDENCE_IMPORT_AUDIT.json\`);
  const imported = readJson(acceptedPath, {});
  if (accepted?.present !== true
    || accepted?.valid !== true
    || !fs.existsSync(acceptedPath)
    || imported.pass !== true
    || imported.accepted_for_downstream_review !== true
    || imported.source_packet_fingerprint !== humanSpine.source_packet?.packet_fingerprint
    || imported.release_go_allowed !== false) {
    return [];
  }
  return [\`\${partId}:\${descriptor(root, acceptedPath).sha256}\`];
}`;
  const newHuman = `function lane(proven = false, evidenceIds = []) {
  return { proven, evidence_ids: proven ? [...new Set(evidenceIds)].sort() : [] };
}

function humanEvidenceBinding(root, partId, partScore, humanSpine) {
  if (partId === "P1") {
    const statusPath = path.join(root, "docs", "ops", "PART1_MANUAL_PUBLIC_TEST_STATUS.json");
    const status = readJson(statusPath, {});
    const accepted = partScore.release_go_allowed === true
      && status.release_go_allowed === true
      && fs.existsSync(statusPath);
    const ids = accepted ? [\`P1:\${descriptor(root, statusPath).sha256}\`] : [];
    const deviceRow = (partScore.items ?? []).find((item) => item.id === "950-17");
    const physical = accepted && deviceRow?.physical_device_proven === true && deviceRow?.floor_proven === true;
    return {
      ids,
      audit_descriptor: accepted ? descriptor(root, statusPath) : null,
      lanes: {
        audio: lane(accepted, ids),
        visual: lane(accepted, ids),
        blind_playtest: lane(accepted, ids),
        physical_device: lane(physical, ids),
        web_pwa: lane(physical, ids),
        toss_webview: lane(physical, ids),
        toss_ad_blackout: lane(physical, ids),
        save_restore: lane(physical, ids),
        hardware_back: lane(physical, ids)
      }
    };
  }

  const accountable = currentAcceptedEvidenceAudit(root, partId);
  if (accountable) {
    const auditDescriptor = descriptor(root, accountable.auditPath);
    return {
      ids: [\`\${partId}:accountable-v2:\${auditDescriptor.sha256}\`],
      audit_descriptor: auditDescriptor,
      lanes: accountable.audit.human_evidence_lanes
    };
  }

  const accepted = (humanSpine.accepted_imports ?? []).find((row) => row.part_id === partId);
  const acceptedPath = path.join(root, "docs", "ops", \`\${partId.replace("P", "PART")}_HUMAN_EVIDENCE_IMPORT_AUDIT.json\`);
  const imported = readJson(acceptedPath, {});
  const legacyAccepted = accepted?.present === true
    && accepted?.valid === true
    && fs.existsSync(acceptedPath)
    && imported.pass === true
    && imported.accepted_for_downstream_review === true
    && imported.source_packet_fingerprint === humanSpine.source_packet?.packet_fingerprint
    && imported.release_go_allowed === false;
  return {
    ids: legacyAccepted ? [\`\${partId}:legacy-v1:\${descriptor(root, acceptedPath).sha256}\`] : [],
    audit_descriptor: legacyAccepted ? descriptor(root, acceptedPath) : null,
    lanes: {
      audio: lane(legacyAccepted),
      visual: lane(legacyAccepted),
      blind_playtest: lane(legacyAccepted),
      physical_device: lane(false),
      web_pwa: lane(false),
      toss_webview: lane(false),
      toss_ad_blackout: lane(false),
      save_restore: lane(false),
      hardware_back: lane(false)
    }
  };
}`;
  next = once(next, oldHuman, newHuman, "human evidence binding");
  next = once(next,
    '    const audioRows = partId === "P1" ? [] : ["bgm", "sfx", "voice"].flatMap((channel) => partRows(audio[channel], partId, ids));\n    const evidenceIds = humanEvidenceIds(root, partId, partScore, human);',
    '    const audioRows = partId === "P1" ? [] : ["bgm", "sfx", "voice", "scene_voice"].flatMap((channel) => partRows(audio[channel], partId, ids).map((row) => ({ __channel: channel, ...row })));\n    const sceneVoiceRows = audioRows.filter((row) => row.__channel === "scene_voice");\n    const humanEvidence = humanEvidenceBinding(root, partId, partScore, human);\n    const evidenceIds = humanEvidence.ids;',
    "audio rows and human binding");
  next = once(next,
    '      accepted_import: (human.accepted_imports ?? []).find((row) => row.part_id === partId) ?? null,\n      evidence_ids: evidenceIds',
    '      accepted_import: (human.accepted_imports ?? []).find((row) => row.part_id === partId) ?? null,\n      evidence_ids: evidenceIds,\n      evidence_lanes: humanEvidence.lanes',
    "human projection lanes");
  next = once(next,
    '      projectionDescriptor(root, paths.human, partId, humanProjection),\n      projectionDescriptor(root, paths.visuals, partId, visualRows)',
    '      projectionDescriptor(root, paths.human, partId, humanProjection),\n      ...(humanEvidence.audit_descriptor ? [humanEvidence.audit_descriptor] : []),\n      projectionDescriptor(root, paths.visuals, partId, visualRows)',
    "human audit descriptor");
  next = once(next,
    '    if (voiceRows.length !== EXPECTED_VOICE[partId] || voiceRows.some((row) => row.release_approved !== true)) blockers.push("voice_release_approval_pending");',
    '    if (voiceRows.length !== EXPECTED_VOICE[partId] || voiceRows.some((row) => row.release_approved !== true)) blockers.push("voice_release_approval_pending");\n    if (sceneVoiceRows.length !== EXPECTED_SCENE_VOICE[partId] || sceneVoiceRows.some((row) => row.generated !== true)) blockers.push("scene_voice_generation_pending");\n    if (sceneVoiceRows.length !== EXPECTED_SCENE_VOICE[partId] || sceneVoiceRows.some((row) => row.human_listening_approved !== true)) blockers.push("scene_voice_listening_pending");\n    if (sceneVoiceRows.length !== EXPECTED_SCENE_VOICE[partId] || sceneVoiceRows.some((row) => row.casting_approved !== true)) blockers.push("scene_voice_casting_pending");\n    if (sceneVoiceRows.length !== EXPECTED_SCENE_VOICE[partId] || sceneVoiceRows.some((row) => row.release_approved !== true)) blockers.push("scene_voice_release_approval_pending");',
    "scene voice blockers");
  next = once(next,
    '        voice: sha({ profiles: voiceRows, runtime: audioRows.filter((row) => row.anchor_id) }),\n        bgm: sha(partId === "P1" ? { score_items: (partScore.items ?? []).filter((item) => ["950-11", "950-12"].includes(item.id)) } : { music: musicRows, runtime: audioRows.filter((row) => row.cue_id && row.loop === true) })',
    '        voice: sha({ profiles: voiceRows, runtime: audioRows.filter((row) => ["voice", "scene_voice"].includes(row.__channel)) }),\n        bgm: sha(partId === "P1" ? { score_items: (partScore.items ?? []).filter((item) => ["950-11", "950-12"].includes(item.id)) } : { music: musicRows, runtime: audioRows.filter((row) => row.__channel === "bgm") })',
    "manifest channel hashes");
  next = once(next,
    '      human_evidence_ids: evidenceIds,\n      score_950: score,',
    '      human_evidence_ids: evidenceIds,\n      human_evidence_lanes: humanEvidence.lanes,\n      score_950: score,',
    "seal human lanes");
  return next;
});

rewrite("scripts/lib/toss-first-release-contract.mjs", (source) => once(source,
  'function physicalEvidenceIds(seal, scorePart) {\n  const deviceRow = (scorePart?.items ?? []).find((item) => item.id === "950-17");\n  if (deviceRow?.physical_device_proven !== true || deviceRow?.floor_proven !== true) return [];\n  return (seal?.human_evidence_ids ?? []).filter((id) => /(device|mobile|toss|webview|back)/iu.test(id));\n}',
  'function physicalEvidenceIds(seal, scorePart) {\n  const deviceRow = (scorePart?.items ?? []).find((item) => item.id === "950-17");\n  const lane = seal?.human_evidence_lanes?.physical_device;\n  if (deviceRow?.physical_device_proven !== true || deviceRow?.floor_proven !== true || lane?.proven !== true) return [];\n  return Array.isArray(lane.evidence_ids) ? lane.evidence_ids.filter((id) => typeof id === "string" && id.length > 0) : [];\n}',
  "structural physical evidence"));

rewrite("schemas/part-completion-seal.schema.json", (source) => {
  let next = once(source,
    '    "human_evidence_ids",\n    "score_950",',
    '    "human_evidence_ids",\n    "human_evidence_lanes",\n    "score_950",',
    "required human lanes");
  next = once(next,
    '    "human_evidence_ids": {\n      "type": "array",\n      "uniqueItems": true,\n      "items": { "type": "string", "minLength": 1 }\n    },\n    "score_950": {',
    '    "human_evidence_ids": {\n      "type": "array",\n      "uniqueItems": true,\n      "items": { "type": "string", "minLength": 1 }\n    },\n    "human_evidence_lanes": {\n      "type": "object",\n      "additionalProperties": false,\n      "required": ["audio", "visual", "blind_playtest", "physical_device", "web_pwa", "toss_webview", "toss_ad_blackout", "save_restore", "hardware_back"],\n      "properties": {\n        "audio": { "$ref": "#/$defs/humanLane" },\n        "visual": { "$ref": "#/$defs/humanLane" },\n        "blind_playtest": { "$ref": "#/$defs/humanLane" },\n        "physical_device": { "$ref": "#/$defs/humanLane" },\n        "web_pwa": { "$ref": "#/$defs/humanLane" },\n        "toss_webview": { "$ref": "#/$defs/humanLane" },\n        "toss_ad_blackout": { "$ref": "#/$defs/humanLane" },\n        "save_restore": { "$ref": "#/$defs/humanLane" },\n        "hardware_back": { "$ref": "#/$defs/humanLane" }\n      }\n    },\n    "score_950": {',
    "human lane property");
  next = once(next,
    '  "allOf": [',
    '  "$defs": {\n    "humanLane": {\n      "type": "object",\n      "additionalProperties": false,\n      "required": ["proven", "evidence_ids"],\n      "properties": {\n        "proven": { "type": "boolean" },\n        "evidence_ids": {\n          "type": "array",\n          "uniqueItems": true,\n          "items": { "type": "string", "minLength": 1 }\n        }\n      },\n      "allOf": [{\n        "if": { "properties": { "proven": { "const": true } }, "required": ["proven"] },\n        "then": { "properties": { "evidence_ids": { "minItems": 1 } } }\n      }]\n    }\n  },\n  "allOf": [',
    "human lane definition");
  return next;
});
