import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apply = process.argv.includes("--apply");
const auditPath = path.join(root, "scripts", "audit-part1-4-visual-quality-workbench.mjs");
const packagePath = path.join(root, "package.json");
const evidencePath = path.join(root, "docs", "ops", "APR029_VISUAL_CURRENTNESS_APPLY.json");
const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const replaceOnce = (source, before, after, label) => {
  if (source.includes(after)) return source;
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + 1) >= 0) throw new Error(`${label} anchor drift`);
  return source.replace(before, after);
};

const originalAudit = fs.readFileSync(auditPath, "utf8");
let nextAudit = originalAudit;
nextAudit = replaceOnce(
  nextAudit,
  'const selfTestAutofill = process.argv.includes("--self-test-autofill");',
  `const selfTestAutofill = process.argv.includes("--self-test-autofill");
const selfTestDropCurrentRuntimeImage = process.argv.includes("--self-test-drop-current-runtime-image");
const expectedCh10ResultImages = [
  ["public/generated/images/p2_apr027_ch10_harbor_result_official_v01.png", "dcf224b561dc72647de8254ab90b9ac3dfbb45c9fe196bf8a233a53566aa23a2"],
  ["public/generated/images/p2_apr027_ch10_harbor_result_broker_v01.png", "c78991d757fb2c68a90dc86db6aa60bbab723ba2aa1f19b2fea5d999a49e4c9d"],
  ["public/generated/images/p2_apr027_ch10_harbor_result_witness_v01.png", "1e996524fd8631b6efc0b7674950587a05474bfe57e2da1dbd1e0bd8cc405a13"]
];`,
  "mutation declaration"
);
nextAudit = replaceOnce(
  nextAudit,
  'if (selfTestAutofill) report.items[0].human_visual_quality_proven = true;',
  `if (selfTestAutofill) report.items[0].human_visual_quality_proven = true;
if (selfTestDropCurrentRuntimeImage) report.items = report.items.filter((item) => item.resolved_file !== expectedCh10ResultImages[0][0]);`,
  "mutation apply"
);
nextAudit = replaceOnce(
  nextAudit,
  'const workbenchGuard = html.includes("visual_quality_human_export.v1") && html.includes("use_as_proof:false") && html.includes("observed_seconds:0") && !/fetch\\(|XMLHttpRequest|WebSocket/u.test(html);',
  `const workbenchGuard = html.includes("visual_quality_human_export.v1") && html.includes("use_as_proof:false") && html.includes("observed_seconds:0") && !/fetch\\(|XMLHttpRequest|WebSocket/u.test(html);
const currentRuntimeImageCoverage = expectedCh10ResultImages.every(([sourcePath, expectedSha256]) => {
  const matches = report.items.filter((item) => item.resolved_file === sourcePath);
  const mediaMatches = mediaPack.assets.filter((asset) => asset.source_path.replaceAll("\\\\", "/") === sourcePath);
  return matches.length === 1 && matches[0].sha256 === expectedSha256 && mediaMatches.length === 1 && mediaMatches[0].sha256 === expectedSha256;
});`,
  "coverage calculation"
);
nextAudit = replaceOnce(
  nextAudit,
  '  { id: "VISUAL-WB-006", pass: replacementContract, detail: "all high-risk, fallback, high-reuse, and low-resolution runtime assets are deterministically replacement-required" }',
  `  { id: "VISUAL-WB-006", pass: replacementContract, detail: "all high-risk, fallback, high-reuse, and low-resolution runtime assets are deterministically replacement-required" },
  { id: "VISUAL-WB-007", pass: currentRuntimeImageCoverage, detail: "current CH10 route-result runtime images appear exactly once with media-pack SHA256 parity" }`,
  "coverage check"
);
nextAudit = replaceOnce(
  nextAudit,
  'if (selfTestFalseGo || selfTestDropCh16 || selfTestAutofill) {',
  'if (selfTestFalseGo || selfTestDropCh16 || selfTestAutofill || selfTestDropCurrentRuntimeImage) {',
  "negative condition"
);
nextAudit = replaceOnce(
  nextAudit,
  '  console.log(`[part1-4-visual-workbench] negative detected ${selfTestFalseGo ? "false-go" : selfTestDropCh16 ? "missing-ch16" : "autofill"}`);',
  '  console.log(`[part1-4-visual-workbench] negative detected ${selfTestFalseGo ? "false-go" : selfTestDropCh16 ? "missing-ch16" : selfTestAutofill ? "autofill" : "missing-current-runtime-image"}`);',
  "negative log"
);

const originalPackage = fs.readFileSync(packagePath, "utf8");
const packageJson = JSON.parse(originalPackage);
const negativeName = "qa:part1-4:visual-quality-negative";
const negativeCommand = "node scripts/audit-part1-4-visual-quality-workbench.mjs --self-test-drop-current-runtime-image";
if (!packageJson.scripts[negativeName].includes(negativeCommand)) packageJson.scripts[negativeName] = `${packageJson.scripts[negativeName]} && ${negativeCommand}`;
const nextPackage = `${JSON.stringify(packageJson, null, 2)}\n`;
const checks = {
  exact_ch10_paths_and_hashes_frozen: nextAudit.includes("dcf224b561dc72647de8254ab90b9ac3dfbb45c9fe196bf8a233a53566aa23a2") && nextAudit.includes("c78991d757fb2c68a90dc86db6aa60bbab723ba2aa1f19b2fea5d999a49e4c9d") && nextAudit.includes("1e996524fd8631b6efc0b7674950587a05474bfe57e2da1dbd1e0bd8cc405a13"),
  positive_check_registered: nextAudit.includes('id: "VISUAL-WB-007"'),
  negative_mutation_registered: nextAudit.includes("--self-test-drop-current-runtime-image") && packageJson.scripts[negativeName].includes(negativeCommand),
  release_gate_unchanged: nextAudit.includes("visual_quality_proven: false, release_go_allowed: false")
};
const pass = Object.values(checks).every(Boolean);
if (!pass) throw new Error(`APR-029 visual currentness checks failed: ${JSON.stringify(checks)}`);
const evidence = {
  schema: "donggrol.apr029.visual_currentness_apply.v1",
  mode: apply ? "apply" : "plan",
  pass,
  audit_before_sha256: sha256(originalAudit),
  audit_after_sha256: sha256(nextAudit),
  package_before_sha256: sha256(originalPackage),
  package_after_sha256: sha256(nextPackage),
  checks,
  human_visual_approval_created: false,
  release_go_allowed: false
};
if (apply) {
  fs.writeFileSync(auditPath, nextAudit, "utf8");
  fs.writeFileSync(packagePath, nextPackage, "utf8");
  fs.writeFileSync(evidencePath, `${JSON.stringify(evidence, null, 2)}\n`, "utf8");
}
console.log(JSON.stringify(evidence, null, 2));
