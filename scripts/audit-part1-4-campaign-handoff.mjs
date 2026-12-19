import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const selfTest = process.argv.includes("--self-test-missing-consumer");
const pack = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "game-content-pack.json"), "utf8"));
const serviceSource = fs.readFileSync(path.join(root, "packages", "app-runtime", "src", "services", "campaignHandoff.ts"), "utf8");
const storeSource = fs.readFileSync(path.join(root, "packages", "app-runtime", "src", "store", "gameStore.ts"), "utf8");
const part1HandoffSource = fs.readFileSync(path.join(root, "apps", "part1", "src", "utils", "campaignHandoff.ts"), "utf8");
const part1ResultSource = fs.readFileSync(path.join(root, "apps", "part1", "src", "screens", "ResultScreen.tsx"), "utf8");

const boundaries = [
  { source: "CH05", target: "CH06", targetPart: "P2", entry: "EV_CH06_ENTRY" },
  { source: "CH10", target: "CH11", targetPart: "P3", entry: "EV_CH11_ENTRY" },
  { source: "CH15", target: "CH16", targetPart: "P4", entry: "EV_CH16_ENTRY" }
].map((boundary) => {
  const sourceChapter = pack.chapters[boundary.source];
  const targetChapter = pack.chapters[boundary.target];
  const entry = targetChapter.events.find((event) => event.event_id === boundary.entry);
  const conditions = (entry?.choices ?? []).flatMap((choice) => choice.conditions ?? []);
  const carryoverKeys = [...(sourceChapter.carryover_keys ?? [])];
  if (selfTest && boundary.source === "CH10") conditions.splice(0, conditions.length, ...conditions.map((condition) => condition.replaceAll("harbor_force", "__missing__")));
  const missingConsumers = carryoverKeys.filter((key) => !conditions.some((condition) => condition.includes(key)));
  const standaloneChoices = (entry?.choices ?? []).filter((choice) => choice.choice_id.endsWith("_standalone"));
  return {
    ...boundary,
    carryover_keys: carryoverKeys,
    missing_consumers: missingConsumers,
    standalone_choice_count: standaloneChoices.length,
    pass: missingConsumers.length === 0 && standaloneChoices.length === 1
  };
});

const checks = [
  {
    id: "HANDOFF-001",
    pass: serviceSource.includes('CAMPAIGN_HANDOFF_STORAGE_KEY = "donggrol:campaign-handoff:v1"'),
    detail: "same-origin Web/PWA shared handoff key exists"
  },
  {
    id: "HANDOFF-002",
    pass: serviceSource.includes("createCampaignHandoffRecord") && serviceSource.includes("applyCampaignHandoffRecord") && serviceSource.includes("record.target_part_id !== targetPartId"),
    detail: "record creation and target-part guard are explicit"
  },
  {
    id: "HANDOFF-003",
    pass: storeSource.includes("persistCampaignHandoff(content, nextRuntime, CURRENT_PART_ID)") && (storeSource.match(/hydrateCampaignHandoff\(/gu)?.length ?? 0) >= 2,
    detail: "shared runtime terminal results persist and bootstrap/new run hydrate"
  },
  {
    id: "HANDOFF-004",
    pass: boundaries.every((boundary) => boundary.pass),
    detail: boundaries.map((boundary) => `${boundary.source}->${boundary.target}:missing=${boundary.missing_consumers.join(",") || "none"}`).join(" | ")
  },
  {
    id: "HANDOFF-005",
    pass: boundaries.every((boundary) => boundary.standalone_choice_count === 1),
    detail: "P2/P3/P4 keep one explicit standalone start path"
  },
  {
    id: "HANDOFF-006",
    pass:
      serviceSource.includes("persistCampaignHandoffRecord") &&
      part1HandoffSource.includes('source_part_id: "P1"') &&
      part1HandoffSource.includes('target_part_id: "P2"') &&
      part1HandoffSource.includes("persistCampaignHandoffRecord(record)") &&
      /persistPart1CampaignHandoff\(store,\s*ending!?\)/u.test(part1ResultSource),
    detail: "P1 custom runtime writes the shared schema from the CH05 final-result action"
  },
  {
    id: "HANDOFF-007",
    pass: (() => {
      const entry = pack.chapters.CH06.events.find((event) => event.event_id === "EV_CH06_ENTRY");
      const choices = entry?.choices ?? [];
      const inherited = choices.filter((choice) => !choice.choice_id.endsWith("_standalone"));
      const standalone = choices.find((choice) => choice.choice_id.endsWith("_standalone"));
      const categoricalNumericComparison = inherited
        .flatMap((choice) => choice.conditions ?? [])
        .some((condition) => /route\.(truth|compassion|control|underworld)\s*(?:>=|<=|>|<)/u.test(condition));
      return (
        inherited.every((choice) => (choice.conditions ?? []).includes("flag:campaign.handoff.applied")) &&
        (standalone?.conditions ?? []).includes("!flag:campaign.handoff.applied") &&
        !categoricalNumericComparison
      );
    })(),
    detail: "P2 entry gates inherited categorical routes by handoff presence and uses string comparisons"
  },
  {
    id: "HANDOFF-008",
    pass: (() => {
      const entry = pack.chapters.CH11.events.find((event) => event.event_id === "EV_CH11_ENTRY");
      const inherited = (entry?.choices ?? []).filter((choice) => !choice.choice_id.endsWith("_standalone"));
      const standalone = (entry?.choices ?? []).find((choice) => choice.choice_id.endsWith("_standalone"));
      const inheritedConditions = inherited.flatMap((choice) => choice.conditions ?? []);
      return inherited.every((choice) => (choice.conditions ?? []).includes("flag:campaign.handoff.applied"))
        && (standalone?.conditions ?? []).includes("!flag:campaign.handoff.applied")
        && inheritedConditions.some((condition) => condition.includes("queue_pressure<=8"))
        && inheritedConditions.some((condition) => condition.includes("queue_pressure>=9"));
    })(),
    detail: "P3 entry partitions low/high inherited queue pressure while preserving exclusive standalone start"
  }
];

const pass = checks.every((check) => check.pass);
if (selfTest) {
  if (pass || !boundaries.some((boundary) => boundary.missing_consumers.length > 0)) process.exit(1);
  console.log("[campaign-handoff] negative missing consumer detected");
  process.exit(0);
}

const report = {
  schema: "donggrol.part1_4.campaign_handoff_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  status: pass ? "same_origin_web_pwa_handoff_ready_toss_unproven" : "campaign_handoff_blocked",
  checks,
  boundaries,
  web_pwa_same_origin_ready: pass,
  toss_cross_container_proven: false,
  toss_requirement: "Toss/WebView needs physical-device proof or a server/account handoff contract; localStorage evidence cannot satisfy it.",
  release_go_allowed: false
};
fs.writeFileSync(path.join(root, "docs", "ops", "PART1_4_CAMPAIGN_HANDOFF_AUDIT.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
fs.writeFileSync(path.join(root, "docs", "ops", "PART1_4_CAMPAIGN_HANDOFF_AUDIT.md"), [
  "# P1-P4 Campaign Handoff Audit",
  "",
  `- pass: ${pass}`,
  `- status: ${report.status}`,
  "- Toss cross-container proven: false",
  "",
  "| Check | Pass | Detail |",
  "| --- | --- | --- |",
  ...checks.map((check) => `| ${check.id} | ${check.pass} | ${check.detail} |`),
  "",
  "| Boundary | Carryover keys | Missing consumers | Standalone path |",
  "| --- | ---: | --- | ---: |",
  ...boundaries.map((boundary) => `| ${boundary.source} -> ${boundary.target} | ${boundary.carryover_keys.length} | ${boundary.missing_consumers.join(", ") || "none"} | ${boundary.standalone_choice_count} |`),
  "",
  `> ${report.toss_requirement}`,
  ""
].join("\n"), "utf8");
console.log(`[campaign-handoff] pass=${pass} boundaries=${boundaries.filter((boundary) => boundary.pass).length}/${boundaries.length}`);
if (!pass) process.exit(1);
