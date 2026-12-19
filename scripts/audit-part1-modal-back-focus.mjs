import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const root = resolve(import.meta.dirname, "..");
const read = (p) => readFileSync(resolve(root, p), "utf8");
const sources = { toss: read("apps/toss/src/TossPartPage.tsx"), app: read("apps/part1/src/App.tsx") };
function findings(value) {
  const failures = [];
  for (const [name, source] of Object.entries(value)) {
    if (!source.includes("MODAL_BACK_FOCUS_V1")) failures.push(`${name}:marker`);
    if (!source.includes('event.key === "Escape"')) failures.push(`${name}:escape`);
    if (!source.includes('event.key !== "Tab"')) failures.push(`${name}:tab_trap`);
    if (name === "toss" && !source.includes("exitReturnFocusRef")) failures.push(`${name}:restore`);
    if (name === "app" && !source.includes("backReturnFocusRef")) failures.push(`${name}:restore`);
    if (!source.includes("querySelectorAll<HTMLElement>")) failures.push(`${name}:focusable_query`);
    if (!source.includes("aria-modal=\"true\"")) failures.push(`${name}:aria_modal`);
  }
  if (!value.toss.includes('flushCampaignSaveV2("manual_back", partId)')) failures.push("toss:save_flush");
  if (!value.toss.includes("exitDialogRef")) failures.push("toss:dialog_ref");
  if (!value.app.includes("backDialogRef")) failures.push("app:dialog_ref");
  return failures;
}
const failures = findings(sources);
const negatives = [
  ["drop_escape", { ...sources, toss: sources.toss.replace('event.key === "Escape"', 'event.key === "Never"') }],
  ["drop_restore", { ...sources, app: sources.app.replaceAll("backReturnFocusRef", "removedFocusRef") }],
  ["drop_flush", { ...sources, toss: sources.toss.replace('flushCampaignSaveV2("manual_back", partId)', "void 0") }]
].map(([name, fixture]) => ({ name, rejected: findings(fixture).length > 0 }));
if (negatives.some((entry) => !entry.rejected)) failures.push("negative_false_pass");
console.log(JSON.stringify({ schema: "donggrol.part1.modal_back_focus_audit.v1", pass: failures.length === 0, failures, negatives, preserved_modal_components: ["InventoryModal.tsx", "StatsModal.tsx"], evidence_boundary: { local_surfaces: failures.length ? "FAIL" : "PASS", all_screen_accessibility: "VERIFY", physical_native_back: "VERIFY" } }, null, 2));
if (failures.length) process.exitCode = 1;
