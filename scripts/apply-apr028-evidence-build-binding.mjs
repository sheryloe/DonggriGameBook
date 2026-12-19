import fs from "node:fs";
import path from "node:path";

const filePath = path.join(process.cwd(), "scripts", "part2-4-accountable-evidence-v2.mjs");
let source = fs.readFileSync(filePath, "utf8");
function once(from, to, label) {
  const count = source.split(from).length - 1;
  if (count !== 1) throw new Error(`${label}: expected one match, got ${count}`);
  source = source.replace(from, to);
}

once(
  '  "visual_hash_or_path_mismatch"\n]);',
  '  "visual_hash_or_path_mismatch",\n  "technical_build_fingerprint_mismatch",\n  "technical_build_manifest_asset_unknown",\n  "technical_build_manifest_contract_mismatch"\n]);',
  "record error codes"
);

once(
  '  for (const row of template.lanes.visual_review.rows) {\n    const inherited = approvals.get(row.resolved_file) ?? null;\n    row.inherited_exact_hash_approval = inherited;\n    if (inherited) row.decision = "inherited_approve";\n  }\n  return { template, context };',
  '  for (const row of template.lanes.visual_review.rows) {\n    const inherited = approvals.get(row.resolved_file) ?? null;\n    row.inherited_exact_hash_approval = inherited;\n    if (inherited) row.decision = "inherited_approve";\n  }\n  for (const session of template.lanes.physical_device.sessions) {\n    session.technical_build = {\n      purpose: session.platform_mode === "toss_webview" ? "evidence_only" : "web_pwa_physical",\n      source_fingerprint: "",\n      manifest_evidence_asset_id: ""\n    };\n  }\n  return { template, context };',
  "technical build template"
);

const summaryMarker = 'function laneEvidenceSummary(data, legacy, inheritedPass) {';
const bindingFunction = `function technicalBuildBindingResult(data, context, root) {
  const errors = [];
  const assets = new Map((data.evidence_assets ?? []).map((asset) => [asset.asset_id, asset]));
  const sessions = data.lanes?.physical_device?.sessions ?? [];
  const contractPath = path.join(root, "docs", "ops", "APR028_TOSS_EVIDENCE_BUILD_CONTRACT.json");
  const buildContract = fs.existsSync(contractPath) ? readJson(contractPath) : null;
  const partContract = (buildContract?.parts ?? []).find((row) => row.part_id === data.part_id);
  for (const session of sessions) {
    const binding = session.technical_build;
    if (!binding || !binding.source_fingerprint || !binding.manifest_evidence_asset_id) {
      errors.push({ lane: "physical_device", code: "technical_build_binding_missing", detail: session.session_id ?? session.platform_mode });
      continue;
    }
    const expectedPurpose = session.platform_mode === "toss_webview" ? "evidence_only" : "web_pwa_physical";
    const expectedFingerprint = session.platform_mode === "toss_webview"
      ? partContract?.source_fingerprint
      : context.source_binding.part_projection_sha256;
    if (binding.purpose !== expectedPurpose || binding.source_fingerprint !== expectedFingerprint) {
      errors.push({ lane: "physical_device", code: "technical_build_fingerprint_mismatch", detail: session.session_id ?? session.platform_mode });
      continue;
    }
    const asset = assets.get(binding.manifest_evidence_asset_id);
    if (!asset || asset.media_type !== "application/json" || !asset.lane_ids?.includes("physical_device")) {
      errors.push({ lane: "physical_device", code: "technical_build_manifest_asset_unknown", detail: binding.manifest_evidence_asset_id });
      continue;
    }
    try {
      const manifest = readJson(asset.absolute_path);
      const tossValid = session.platform_mode !== "toss_webview" || (manifest.release_kind === "evidence-only-technical-build"
        && manifest.evidence_only === true
        && manifest.technical_only === true
        && manifest.bundle_eligible === false
        && manifest.ad_configuration_mode === "test"
        && manifest.score_delta_from_ads === 0
        && manifest.source_fingerprint === expectedFingerprint);
      const webValid = session.platform_mode !== "web_pwa" || (manifest.purpose === "web_pwa_physical"
        && manifest.part_id === data.part_id
        && manifest.source_projection_sha256 === expectedFingerprint
        && manifest.release_go_allowed === false);
      if (!tossValid || !webValid) errors.push({ lane: "physical_device", code: "technical_build_manifest_contract_mismatch", detail: binding.manifest_evidence_asset_id });
    } catch {
      errors.push({ lane: "physical_device", code: "technical_build_manifest_contract_mismatch", detail: binding.manifest_evidence_asset_id });
    }
  }
  return { pass: sessions.length === 2 && errors.length === 0, errors };
}

function laneEvidenceSummary(data, legacy, inheritedPass, technicalBuildPass) {`;
once(summaryMarker, bindingFunction, "technical build validator");
once(
  '  const devicePass = legacy.lanes?.physical_device?.pass === true;',
  '  const devicePass = legacy.lanes?.physical_device?.pass === true && technicalBuildPass;',
  "device build gate"
);
once(
  '  const inherited = inheritedVisualResult(data, template, root);\n  const prepared = legacyValidationInput(data, context, template);',
  '  const inherited = inheritedVisualResult(data, template, root);\n  const technicalBuild = technicalBuildBindingResult(data, context, root);\n  const prepared = legacyValidationInput(data, context, template);',
  "evaluate technical build"
);
once(
  '  const allErrors = [...basicErrors, ...legacy.errors, ...inherited.errors];',
  '  const allErrors = [...basicErrors, ...legacy.errors, ...inherited.errors, ...technicalBuild.errors];',
  "merge build errors"
);
once(
  '    && legacy.pass === true\n    && inherited.pass === true;\n  const humanEvidenceLanes = laneEvidenceSummary(data, legacy, inherited.pass);',
  '    && legacy.pass === true\n    && inherited.pass === true\n    && technicalBuild.pass === true;\n  const humanEvidenceLanes = laneEvidenceSummary(data, legacy, inherited.pass, technicalBuild.pass);',
  "quality build requirement"
);

fs.writeFileSync(filePath, source, "utf8");
console.log("[apr028-accountable] bound physical sessions to exact technical build manifests");
