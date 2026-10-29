import { readFileSync } from "node:fs";
import { build } from "esbuild";

const files = {
  types: "apps/part1/src/types/game.ts",
  store: "apps/part1/src/store/gameStore.ts",
  runner: "apps/part1/src/engine/eventRunner.ts",
  selector: "apps/part1/src/utils/lastChoiceSelector.ts",
  component: "apps/part1/src/components/LastChoiceReceiptPanel.tsx",
  authority: "apps/part1/src/content/part1RelationGateAuthority.ts",
  pairedTest: "scripts/test-part1-actionable-outcome-receipt.ts",
};
const text = Object.fromEntries(Object.entries(files).map(([key, path]) => [key, readFileSync(path, "utf8")]));
const checks = {
  persistV7: text.store.includes("version: 7") && text.store.includes("lastChoiceReceipt: null") && text.store.includes("lastChoiceSequence: 0"),
  noLogParse: !text.runner.includes("survivalLog.find") && !text.runner.includes("survivalLog.filter"),
  explicitSources: ["choice.effects", "event.on_complete_effects", "combat.victory_effects"].every((value) => text.runner.includes(`\"${value}\"`)),
  transactionBoundary: text.runner.includes("beginLastChoiceTransaction") && text.runner.includes("commitLastChoice(\"interrupted_failure\")"),
  defaultRowsSeven: text.selector.includes("maxRows = 7") && text.component.includes("data-selector-row"),
  gateAuthoritySeven: (text.authority.match(/^  \{ chapterId:/gmu) ?? []).length === 7,
  disclosure: text.component.includes("aria-expanded") && text.component.includes("개 더 있음"),
  semanticBinding: text.selector.includes("authority?: LastChoiceContentAuthority") && text.component.includes("buildLastChoiceSelectorModel(chapter, state, 7, contentLoader)") && text.store.includes("validateLastChoiceReceipt(normalized, chapter, contentLoader)"),
  noRawFallback: !text.component.includes("?? mutation.itemId") && !text.component.includes("?? key") && text.component.includes("resolveChoiceTargetLabel"),
  outcomeDoesNotRecord: text.runner.includes('event?.event_type !== "outcome"'),
  paired211: text.pairedTest.includes("rows.length, 213") && text.pairedTest.includes("receipt_overwrites: 0") && text.pairedTest.includes("87380cbf6c759c113e4f7b8ccc1d661cb64707aa80500f7d02a75ac0ea2141b7"),
};
const pass = Object.values(checks).every(Boolean);
console.log(JSON.stringify({ pass, checks, files }, null, 2));
if (!pass) process.exit(1);
if (process.argv.includes("--paired-runtime")) {
  const result = await build({ entryPoints: [files.pairedTest], absWorkingDir: process.cwd(), bundle: true, write: false, platform: "node", format: "esm", target: "node24", define: { "import.meta.env": JSON.stringify({ VITE_PUBLIC_ASSET_BASE_URL: "", VITE_PUBLIC_DOMAIN_ROOT: "", VITE_PART1_ASSET_DELIVERY: "same-origin-pages", VITE_PART_ID: "part1", VITE_APP_ID: "donggrolgamebook", VITE_SAVE_SLOT: "step02-paired-runtime", DEV: true, PROD: false, MODE: "test" }) }, logLevel: "silent" });
  const source = Buffer.from(result.outputFiles[0].contents).toString("base64");
  await import("data:text/javascript;base64," + source);
}
