import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const report = JSON.parse(fs.readFileSync(path.join(root, "docs", "ops", "PART1_4_VISUAL_QUALITY_WORKBENCH.json"), "utf8"));
const mediaPack = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "media-pack.json"), "utf8"));
const html = fs.readFileSync(path.join(root, "docs", "ops", "PART1_4_VISUAL_QUALITY_WORKBENCH.html"), "utf8");
const selfTestFalseGo = process.argv.includes("--self-test-false-go");
const selfTestDropCh16 = process.argv.includes("--self-test-drop-ch16");
const selfTestAutofill = process.argv.includes("--self-test-autofill");
const selfTestDropCurrentRuntimeImage = process.argv.includes("--self-test-drop-current-runtime-image");
const expectedCh10ResultImages = [
  ["public/generated/images/p2_apr027_ch10_harbor_result_official_v01.png", "dcf224b561dc72647de8254ab90b9ac3dfbb45c9fe196bf8a233a53566aa23a2"],
  ["public/generated/images/p2_apr027_ch10_harbor_result_broker_v01.png", "c78991d757fb2c68a90dc86db6aa60bbab723ba2aa1f19b2fea5d999a49e4c9d"],
  ["public/generated/images/p2_apr027_ch10_harbor_result_witness_v01.png", "1e996524fd8631b6efc0b7674950587a05474bfe57e2da1dbd1e0bd8cc405a13"]
];
if (selfTestFalseGo) report.release_go_allowed = true;
if (selfTestDropCh16) report.items = report.items.filter((item) => !item.chapters.includes("CH16"));
if (selfTestAutofill) report.items[0].human_visual_quality_proven = true;
if (selfTestDropCurrentRuntimeImage) report.items = report.items.filter((item) => item.resolved_file !== expectedCh10ResultImages[0][0]);

const filesResolve = report.items.every((item) => item.resolved_file && fs.existsSync(path.join(root, item.resolved_file)));
const partCoverage = ["P1", "P2", "P3", "P4"].every((partId) => report.part_summary.some((part) => part.part_id === partId && part.review_items > 0));
const ch16ReplacementClosed = report.runtime_override_count >= 15
  && report.items.some((item) => item.chapters.includes("CH16") && item.risk_flags.includes("wave02_human_visual_review_pending"))
  && !report.items.some((item) => item.chapters.includes("CH16") && item.risk_flags.includes("wave01_visual_rejection"));
const productionCopyDetected = report.items.some((item) => item.risk_flags.includes("embedded_production_copy"));
const acceptedByPath = new Map(
  mediaPack.assets
    .filter((asset) => asset.review_state === "human_accepted" && asset.human_visual_approval === true)
    .map((asset) => [asset.source_path.replaceAll("\\", "/"), asset])
);
const exactHumanApproval = report.items.every((item) => {
  if (!item.human_visual_quality_proven) return item.review_state !== "human_accepted";
  const accepted = acceptedByPath.get(item.resolved_file);
  return Boolean(
    accepted
      && item.review_state === "human_accepted"
      && item.sha256 === accepted.sha256
      && item.bytes === accepted.bytes
      && item.release_go_allowed === false
  );
});
const expectedAccepted = [...acceptedByPath.keys()].every((sourcePath) =>
  report.items.some((item) => item.resolved_file === sourcePath && item.human_visual_quality_proven === true)
);
const replacementContract = report.items.every((item) => {
  const mustReplace = !item.human_visual_quality_proven && (
    item.risk_score >= 70
    || item.runtime_fallback_count > 0
    || item.reuse_count >= 6
    || item.risk_flags.includes("low_background_resolution")
    || item.risk_flags.includes("missing_runtime_asset")
    || item.risk_flags.includes("portrait_uses_scene_fallback")
    || item.risk_flags.includes("result_uses_scene_fallback")
  );
  return item.replacement_required === mustReplace;
});
const noSyntheticApproval = report.visual_quality_proven === false
  && report.release_go_allowed === false
  && report.items.every((item) => item.release_go_allowed === false)
  && exactHumanApproval
  && expectedAccepted;
const workbenchGuard = html.includes("visual_quality_human_export.v1") && html.includes("use_as_proof:false") && html.includes("observed_seconds:0") && !/fetch\(|XMLHttpRequest|WebSocket/u.test(html);
const currentRuntimeImageCoverage = expectedCh10ResultImages.every(([sourcePath, expectedSha256]) => {
  const matches = report.items.filter((item) => item.resolved_file === sourcePath);
  const mediaMatches = mediaPack.assets.filter((asset) => asset.source_path.replaceAll("\\", "/") === sourcePath);
  return matches.length === 1 && matches[0].sha256 === expectedSha256 && mediaMatches.length === 1 && mediaMatches[0].sha256 === expectedSha256;
});
const checks = [
  { id: "VISUAL-WB-001", pass: report.schema === "donggrol.part1_4.visual_quality_workbench.v1" && report.items.length >= 20 && partCoverage, detail: "all Parts have reviewable assets" },
  { id: "VISUAL-WB-002", pass: filesResolve && report.path_resolution_proven === true, detail: "all selected runtime files resolve" },
  { id: "VISUAL-WB-003", pass: ch16ReplacementClosed && !productionCopyDetected, detail: "CH16 rejected runtime art is replaced and embedded production-copy risks are closed" },
  { id: "VISUAL-WB-004", pass: noSyntheticApproval, detail: "automatic risks cannot become human approval or release GO" },
  { id: "VISUAL-WB-005", pass: workbenchGuard, detail: "local-only draft/export workbench with no network write or proof autofill" },
  { id: "VISUAL-WB-006", pass: replacementContract, detail: "all high-risk, fallback, high-reuse, and low-resolution runtime assets are deterministically replacement-required" },
  { id: "VISUAL-WB-007", pass: currentRuntimeImageCoverage, detail: "current CH10 route-result runtime images appear exactly once with media-pack SHA256 parity" }
];
const pass = checks.every((check) => check.pass);
if (selfTestFalseGo || selfTestDropCh16 || selfTestAutofill || selfTestDropCurrentRuntimeImage) {
  if (pass) process.exit(1);
  console.log(`[part1-4-visual-workbench] negative detected ${selfTestFalseGo ? "false-go" : selfTestDropCh16 ? "missing-ch16" : selfTestAutofill ? "autofill" : "missing-current-runtime-image"}`);
  process.exit(0);
}
const audit = { schema: "donggrol.part1_4.visual_quality_workbench_audit.v1", generated_at: new Date().toISOString(), pass, visual_quality_proven: false, release_go_allowed: false, checks };
fs.writeFileSync(path.join(root, "docs", "ops", "PART1_4_VISUAL_QUALITY_WORKBENCH_AUDIT.json"), `${JSON.stringify(audit, null, 2)}\n`, "utf8");
console.log(`[part1-4-visual-workbench] audit=${pass} checks=${checks.filter((check) => check.pass).length}/${checks.length}`);
if (!pass) process.exit(1);
