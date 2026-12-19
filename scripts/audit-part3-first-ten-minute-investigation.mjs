import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const privatePath = path.join(root, "private", "content", "data", "chapters", "ch11.json");
const runtimePath = path.join(root, "public", "runtime-content", "game-content-pack.json");
const appPath = path.join(root, "packages", "app-runtime", "src", "App.tsx");
const storePath = path.join(root, "packages", "app-runtime", "src", "store", "gameStore.ts");
const cssPath = path.join(root, "packages", "app-runtime", "src", "styles", "index.css");
const outJson = path.join(root, "docs", "ops", "PART3_FIRST_TEN_MINUTE_INVESTIGATION_AUDIT.json");
const outMd = path.join(root, "docs", "ops", "PART3_FIRST_TEN_MINUTE_INVESTIGATION_AUDIT.md");
const selfTest = process.argv.find((argument) => argument.startsWith("--self-test-")) ?? null;

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function findEvent(chapter, eventId) {
  return chapter.events.find((event) => event.event_id === eventId);
}

function findChoice(targetEvent, choiceId) {
  return targetEvent?.choices?.find((choice) => choice.choice_id === choiceId);
}

function hasEffect(choice, op, target, value = undefined) {
  return (choice?.effects ?? []).some(
    (effect) => effect.op === op && effect.target === target && (value === undefined || effect.value === value)
  );
}

function check(id, pass, detail) {
  return { id, pass: Boolean(pass), detail };
}

function caseIntegrityScore(stats) {
  const evidence = Math.max(0, Number(stats["p3.public_evidence"] ?? 0));
  const power = Math.max(0, Number(stats.power_router ?? 0));
  const sacrifice = Math.max(0, Number(stats["p3.sacrifice_load"] ?? 0));
  return Math.max(0, evidence * 2 + Math.min(power, 3) - sacrifice * 2);
}

function applyEffects(base, choice) {
  const next = { ...base };
  for (const effect of choice.effects ?? []) {
    if (!["p3.public_evidence", "power_router", "p3.sacrifice_load"].includes(effect.target)) continue;
    const direction = effect.op === "sub_stat" ? -1 : effect.op === "add_stat" ? 1 : 0;
    next[effect.target] = Number(next[effect.target] ?? 0) + direction * Number(effect.value ?? 0);
  }
  return next;
}

function investigationSurface(chapter) {
  const eventIds = [
    "EV_CH11_ENTRY",
    "EV_CH11_ROUTE",
    "EV_CH11_ROUTE_AUDIT",
    "EV_CH11_ROUTE_EVIDENCE",
    "EV_CH11_ROUTE_RESERVE",
    "EV_CH11_APPROACH",
    "EV_CH11_INVESTIGATE_CROSSCHECK",
    "EV_CH11_INVESTIGATE_PUBLISH",
    "EV_CH11_INVESTIGATE_PROTECT",
    "EV_CH11_ANCHOR",
    "EV_CH11_FIELD_HUB",
    "EV_CH11_PREP",
    "EV_CH11_BOSS"
  ];
  return {
    ui_widgets: chapter.ui_profile?.special_widgets ?? [],
    route_node_events: chapter.nodes.find((node) => node.node_id === "CH11_N02")?.event_ids ?? [],
    events: eventIds.map((eventId) => {
      const event = findEvent(chapter, eventId);
      return {
        event_id: event?.event_id,
        title: event?.title,
        conditions: event?.conditions,
        presentation: event?.presentation,
        text: event?.text,
        npc_ids: event?.npc_ids,
        choices: event?.choices
      };
    })
  };
}

const privateRoot = readJson(privatePath);
const runtimeRoot = readJson(runtimePath);
const privateChapter = clone(privateRoot);
const runtimeChapter = clone(runtimeRoot.chapters.CH11);
let appSource = fs.readFileSync(appPath, "utf8");
let storeSource = fs.readFileSync(storePath, "utf8");
let cssSource = fs.readFileSync(cssPath, "utf8");
let releaseBoundary = false;

if (selfTest === "--self-test-no-case-widget") {
  appSource = appSource.replace(/case "case_integrity":[\s\S]*?return resolveCaseIntegrityValue\(runtime\);/u, "");
}
if (selfTest === "--self-test-flat-case-formula") {
  appSource = appSource.replace("evidence * 2 + Math.min(power, 3) - sacrifice * 2", "evidence + power - sacrifice");
}
if (selfTest === "--self-test-equal-offset-positive") {
  appSource = appSource.replace("if (integrity <= 0 && sacrifice > 0)", "if (sacrifice > evidence)");
}
if (selfTest === "--self-test-p2-pressure-bleed") {
  findChoice(findEvent(privateChapter, "EV_CH11_APPROACH"), "ch11_approach_publish_deleted").effects.push({
    op: "add_stat",
    target: "queue_pressure",
    value: 1
  });
}
if (selfTest === "--self-test-same-next-approach") {
  for (const choice of findEvent(privateChapter, "EV_CH11_APPROACH").choices) choice.next_event_id = "EV_CH11_ANCHOR";
}
if (selfTest === "--self-test-callback-loss") {
  privateChapter.events = privateChapter.events.filter((event) => event.event_id !== "EV_CH11_INVESTIGATE_PUBLISH");
}
if (selfTest === "--self-test-missing-public-anchor") {
  const anchor = findEvent(privateChapter, "EV_CH11_ANCHOR");
  anchor.choices = anchor.choices.filter((choice) => choice.choice_id !== "ch11_anchor_public_finding");
}
if (selfTest === "--self-test-unguarded-subtraction") {
  findChoice(findEvent(privateChapter, "EV_CH11_APPROACH"), "ch11_approach_protect_witness").conditions = [];
}
if (selfTest === "--self-test-stale-export") findEvent(runtimeChapter, "EV_CH11_APPROACH").title = "SELF TEST STALE EXPORT";
if (selfTest === "--self-test-speaker-loss") {
  findEvent(privateChapter, "EV_CH11_INVESTIGATE_PROTECT").text.scene_blocks.find((block) => block.kind === "dialogue").speaker_id = "";
}
if (selfTest === "--self-test-same-investigation-effect") {
  const approach = findEvent(privateChapter, "EV_CH11_APPROACH");
  approach.choices[1].effects = clone(approach.choices[0].effects);
}
if (selfTest === "--self-test-false-go") releaseBoundary = true;

const entry = findEvent(privateChapter, "EV_CH11_ENTRY");
const route = findEvent(privateChapter, "EV_CH11_ROUTE");
const approach = findEvent(privateChapter, "EV_CH11_APPROACH");
const anchor = findEvent(privateChapter, "EV_CH11_ANCHOR");
const callbackIds = [
  "EV_CH11_INVESTIGATE_CROSSCHECK",
  "EV_CH11_INVESTIGATE_PUBLISH",
  "EV_CH11_INVESTIGATE_PROTECT"
];
const callbacks = callbackIds.map((eventId) => findEvent(privateChapter, eventId));
const earlyEventIds = [
  "EV_CH11_ENTRY",
  "EV_CH11_ROUTE",
  "EV_CH11_ROUTE_AUDIT",
  "EV_CH11_ROUTE_EVIDENCE",
  "EV_CH11_ROUTE_RESERVE",
  "EV_CH11_APPROACH",
  ...callbackIds,
  "EV_CH11_ANCHOR"
];
const earlyEvents = earlyEventIds.map((eventId) => findEvent(privateChapter, eventId)).filter(Boolean);
const approachSignatures = approach.choices.map((choice) =>
  JSON.stringify(
    choice.effects
      .filter((effect) => ["p3.public_evidence", "power_router", "p3.power_margin", "p3.sacrifice_load", "p3.medical_reserve"].includes(effect.target))
      .map((effect) => [effect.op, effect.target, effect.value])
      .sort()
  )
);
const anchorRouteTargets = new Set(
  anchor.choices.flatMap((choice) =>
    choice.effects.filter((effect) => effect.op === "add_stat").map((effect) => effect.target)
  )
);
const p2PressureMutations = privateChapter.events.flatMap((event) =>
  event.choices.flatMap((choice) =>
    choice.effects
      .filter((effect) => ["queue_pressure", "flood_pressure", "pursuit_meter", "stamp_auth"].includes(effect.target))
      .map((effect) => ({ event_id: event.event_id, choice_id: choice.choice_id, effect }))
  )
);
const guardedTargets = new Set(["power_router", "p3.public_evidence"]);
const guardedSubtractions = privateChapter.events.flatMap((event) =>
  event.choices.flatMap((choice) =>
    choice.effects
      .filter((effect) => effect.op === "sub_stat" && guardedTargets.has(effect.target))
      .map((effect) => ({ event, choice, effect }))
  )
);
const knownSpeakerEvents = [
  "EV_CH11_ENTRY",
  "EV_CH11_ROUTE",
  "EV_CH11_ROUTE_AUDIT",
  "EV_CH11_ROUTE_EVIDENCE",
  "EV_CH11_ROUTE_RESERVE",
  "EV_CH11_APPROACH",
  ...callbackIds,
  "EV_CH11_ANCHOR"
];
const parkIsaacBlocks = knownSpeakerEvents.flatMap((eventId) =>
  (findEvent(privateChapter, eventId)?.text?.scene_blocks ?? []).filter(
    (block) => block.kind === "dialogue" && block.speaker_label === "박이삭"
  )
);
const baselineState = { "p3.public_evidence": 1, power_router: 2, "p3.sacrifice_load": 0 };
const approachScores = approach.choices.map((choice) => caseIntegrityScore(applyEffects(baselineState, choice)));
const callbackCopySignatures = callbacks.filter(Boolean).map((event) =>
  crypto.createHash("sha256").update(JSON.stringify(event.text)).digest("hex")
);
const reserveAnchor = findChoice(anchor, "ch11_anchor_reserve_finding");
const publicAnchor = findChoice(anchor, "ch11_anchor_public_finding");
const auditAnchor = findChoice(anchor, "ch11_anchor_audit_finding");

const checks = [
  check(
    "P3-INV-001",
    entry.text.summary.includes("첫 노선을 고르는 순간")
      && entry.text.summary.includes("오류 로그를 덮어쓴다")
      && entry.text.summary.includes("현장 전력은 세 칸"),
    "opening states a deterministic overwrite deadline, the false scanner result, and the three-cell power budget"
  ),
  check(
    "P3-INV-002",
    appSource.includes('case_integrity: "사건 무결성"')
      && appSource.includes("function resolveCaseIntegrityValue")
      && appSource.includes('case "case_integrity"')
      && appSource.includes("return resolveCaseIntegrityValue(runtime)")
      && storeSource.includes('case "case_integrity"'),
    "case-integrity widget has labels plus live and result bindings"
  ),
  check(
    "P3-INV-003",
    earlyEvents.length === 10 && earlyEvents.every((event) => event.presentation.widget_overrides.includes("case_integrity")),
    `caseWidgetEvents=${earlyEvents.filter((event) => event.presentation.widget_overrides.includes("case_integrity")).length}/10`
  ),
  check(
    "P3-INV-004",
    route.choices.length === 3
      && hasEffect(findChoice(route, "ch11_route_audit"), "sub_stat", "power_router", 1)
      && findChoice(route, "ch11_route_audit").conditions.includes("power_router>=1")
      && hasEffect(findChoice(route, "ch11_route_evidence"), "add_stat", "p3.public_evidence", 1)
      && hasEffect(findChoice(route, "ch11_route_evidence"), "add_stat", "p3.sacrifice_load", 1)
      && hasEffect(findChoice(route, "ch11_route_reserve"), "add_stat", "p3.medical_reserve", 1)
      && hasEffect(findChoice(route, "ch11_route_reserve"), "add_stat", "p3.sacrifice_load", 1),
    "three route baselines expose distinct power, evidence, and protection costs"
  ),
  check(
    "P3-INV-005",
    approach.choices.length === 3
      && new Set(approach.choices.map((choice) => choice.next_event_id)).size === 3
      && new Set(approachSignatures).size === 3
      && approach.choices.every((choice) => choice.gain_label && choice.cost_label && choice.risk_label),
    `approachChoices=${approach.choices.length}, distinctNext=${new Set(approach.choices.map((choice) => choice.next_event_id)).size}, distinctEffects=${new Set(approachSignatures).size}`
  ),
  check(
    "P3-INV-006",
    callbacks.every((event) => event && event.choices.length === 1 && event.choices[0].next_event_id === "EV_CH11_ANCHOR")
      && callbackIds.every((eventId) => privateChapter.nodes.find((node) => node.node_id === "CH11_N02")?.event_ids.includes(eventId))
      && new Set(callbackCopySignatures).size === 3,
    `investigationCallbacks=${callbacks.filter(Boolean).length}/3, distinctCopy=${new Set(callbackCopySignatures).size}/3`
  ),
  check(
    "P3-INV-007",
    anchor.choices.length === 3
      && ["audit_lane", "evidence_lane", "reserve_lane"].every((target) => anchorRouteTargets.has(target))
      && anchor.choices.every((choice) => hasEffect(choice, "set_flag", "flag:ch11_anchor_secured", true))
      && auditAnchor?.conditions.includes("p3.public_evidence>=1")
      && auditAnchor?.conditions.includes("power_router>=1")
      && publicAnchor?.conditions.includes("p3.public_evidence>=2")
      && reserveAnchor?.conditions.length === 0
      && reserveAnchor?.label.includes("입증되지 않은 생존 신호")
      && !reserveAnchor?.label.includes("보호한 증언자"),
    `anchorRoutes=${[...anchorRouteTargets].filter((target) => ["audit_lane", "evidence_lane", "reserve_lane"].includes(target)).sort().join(",")}`
  ),
  check(
    "P3-INV-008",
    parkIsaacBlocks.length === 10 && parkIsaacBlocks.every((block) => block.speaker_id === "npc_park_isaac"),
    `parkIsaacBoundDialogue=${parkIsaacBlocks.filter((block) => block.speaker_id === "npc_park_isaac").length}/10`
  ),
  check(
    "P3-INV-009",
    p2PressureMutations.length === 0,
    `P2 pressure mutations inside CH11=${p2PressureMutations.length}`
  ),
  check(
    "P3-INV-010",
    guardedSubtractions.length >= 8
      && guardedSubtractions.every(({ choice, effect }) => choice.conditions.includes(`${effect.target}>=${effect.value}`)),
    `guardedSubtractions=${guardedSubtractions.filter(({ choice, effect }) => choice.conditions.includes(`${effect.target}>=${effect.value}`)).length}/${guardedSubtractions.length}`
  ),
  check(
    "P3-INV-011",
    crypto.createHash("sha256").update(JSON.stringify(investigationSurface(privateChapter))).digest("hex")
      === crypto.createHash("sha256").update(JSON.stringify(investigationSurface(runtimeChapter))).digest("hex"),
    "private/runtime CH11 investigation surfaces are hash-identical"
  ),
  check(
    "P3-INV-012",
    appSource.includes("evidence * 2 + Math.min(power, 3) - sacrifice * 2")
      && appSource.includes("if (integrity <= 0 && sacrifice > 0)")
      && storeSource.includes("if (integrity <= 0 && sacrifice > 0)")
      && appSource.includes("증거 ${evidence} / 전력 ${power} / 희생 ${sacrifice}")
      && cssSource.includes('[data-widget-id="case_integrity"]')
      && new Set(approachScores).size >= 2,
    `caseIntegrityOutcomes=${approachScores.join(",")}; component breakdown and state styling are visible`
  ),
  check(
    "P3-INV-013",
    hasEffect(findChoice(approach, "ch11_approach_crosscheck_logs"), "sub_stat", "power_router", 1)
      && hasEffect(findChoice(approach, "ch11_approach_publish_deleted"), "add_stat", "p3.public_evidence", 2)
      && hasEffect(findChoice(approach, "ch11_approach_publish_deleted"), "add_stat", "p3.sacrifice_load", 1)
      && hasEffect(findChoice(approach, "ch11_approach_protect_witness"), "sub_stat", "p3.public_evidence", 1)
      && hasEffect(findChoice(approach, "ch11_approach_protect_witness"), "add_stat", "p3.medical_reserve", 1),
    "approach outcomes separately implement verification, exposure, and witness protection"
  ),
  check(
    "P3-INV-014",
    releaseBoundary === false,
    "automatic investigation structure cannot assert blind retention, agency, fairness, physical-device proof, or release GO"
  )
];

const report = {
  schema: "donggrol.part3.first_ten_minute_investigation_audit.v1",
  generated_at: new Date().toISOString(),
  pass: checks.every((entryCheck) => entryCheck.pass),
  status: checks.every((entryCheck) => entryCheck.pass)
    ? "automatic_investigation_structure_proven_human_retention_pending"
    : "part3_investigation_structure_failure",
  checks,
  first_30_second_structure_proven: checks.slice(0, 4).every((entryCheck) => entryCheck.pass),
  first_three_minute_divergence_proven: checks.slice(4, 14).every((entryCheck) => entryCheck.pass),
  blind_retention_proven: false,
  felt_agency_proven: false,
  fairness_proven: false,
  physical_device_proven: false,
  release_go_allowed: releaseBoundary
};

if (selfTest) {
  if (report.pass) {
    console.error(`[part3-investigation] negative mutation escaped: ${selfTest}`);
    process.exit(1);
  }
  console.log(`[part3-investigation] negative mutation detected: ${selfTest}`);
  process.exit(0);
}

fs.writeFileSync(outJson, `${JSON.stringify(report, null, 2)}\n`, "utf8");
const markdown = [
  "# Part 3 First Ten-Minute Investigation Audit",
  "",
  `- pass: ${report.pass}`,
  `- status: ${report.status}`,
  "- blind retention / felt agency / fairness / physical device / release GO: false",
  "",
  "| Check | Pass | Detail |",
  "| --- | --- | --- |",
  ...checks.map((entryCheck) => `| ${entryCheck.id} | ${entryCheck.pass} | ${entryCheck.detail} |`),
  ""
].join("\n");
fs.writeFileSync(outMd, `${markdown}\n`, "utf8");
console.log(`[part3-investigation] pass=${report.pass} checks=${checks.filter((entryCheck) => entryCheck.pass).length}/${checks.length} human=false`);
if (!report.pass) process.exit(1);
