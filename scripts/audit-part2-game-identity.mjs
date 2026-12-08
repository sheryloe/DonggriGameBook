import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const PACK_PATH = path.join(ROOT, "public", "runtime-content", "game-content-pack.json");
const OUT_JSON = path.join(ROOT, "docs", "ops", "PART2_GAME_IDENTITY_AUDIT.json");
const OUT_MD = path.join(ROOT, "docs", "ops", "PART2_GAME_IDENTITY_AUDIT.md");
const SELF_TEST = process.argv.includes("--self-test-template-repeat");

function collectStrings(value, pointer = "", out = []) {
  if (typeof value === "string") out.push({ pointer, value });
  else if (Array.isArray(value)) value.forEach((item, index) => collectStrings(item, `${pointer}[${index}]`, out));
  else if (value && typeof value === "object") Object.entries(value).forEach(([key, item]) => collectStrings(item, pointer ? `${pointer}.${key}` : key, out));
  return out;
}

function consequenceSignature(choice) {
  return JSON.stringify(
    (choice.effects ?? [])
      .map((effect) => [effect.op, effect.target ?? "", effect.value ?? null])
      .sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)))
  );
}

const pack = JSON.parse(fs.readFileSync(PACK_PATH, "utf8").replace(/^\uFEFF/u, ""));
const ids = ["CH06", "CH07", "CH08", "CH09", "CH10"];
const chapters = ids.map((id) => pack.chapters[id]);
if (SELF_TEST) {
  const repeated = "SELF TEST: this long authored sentence must not repeat across every Part 2 chapter.";
  for (const chapter of chapters) chapter.events[0].text.summary = repeated;
}

const strings = chapters.flatMap((chapter) => collectStrings(chapter).map((entry) => ({ ...entry, chapter_id: chapter.chapter_id })));
const repeatedLongCopy = new Map();
for (const entry of strings) {
  const copy = entry.value.trim().replace(/\s+/gu, " ");
  if (copy.length < 30) continue;
  const finding = repeatedLongCopy.get(copy) ?? { copy, chapter_ids: new Set(), pointers: [] };
  finding.chapter_ids.add(entry.chapter_id);
  finding.pointers.push({ chapter_id: entry.chapter_id, pointer: entry.pointer });
  repeatedLongCopy.set(copy, finding);
}
const templateFindings = [...repeatedLongCopy.values()]
  .filter((finding) => finding.chapter_ids.size >= 4)
  .map((finding) => ({ copy: finding.copy, chapter_ids: [...finding.chapter_ids], pointers: finding.pointers }));

const requiredWidgets = new Set(["official_lane", "broker_lane", "witness_chain", "queue_pressure", "pursuit_meter", "stamp_auth", "field_actions_remaining"]);
const observedWidgets = new Set(chapters.flatMap((chapter) => chapter.events.flatMap((event) => event.presentation?.widget_overrides ?? [])));
const routeBranches = chapters.map((chapter) => {
  const route = chapter.events.find((event) => event.event_id === `EV_${chapter.chapter_id}_ROUTE`);
  return { chapter_id: chapter.chapter_id, choices: route?.choices?.length ?? 0, distinct_next: new Set((route?.choices ?? []).map((choice) => choice.next_event_id)).size };
});
const multiChoiceEvents = chapters.flatMap((chapter) => chapter.events).filter((event) => (event.choices?.length ?? 0) > 1);
const sameNextEvents = multiChoiceEvents.filter((event) => new Set(event.choices.map((choice) => choice.next_event_id)).size === 1);
const weakConvergence = sameNextEvents
  .map((event) => ({
    event_id: event.event_id,
    consequence_signatures: event.choices.map(consequenceSignature),
    previews: event.choices.map((choice) => String(choice.preview ?? "").trim())
  }))
  .filter((event) => new Set(event.consequence_signatures).size !== event.consequence_signatures.length || new Set(event.previews).size !== event.previews.length);

const checks = [
  { id: "P2-ID-001", pass: chapters.length === 5, detail: `chapters=${chapters.length}` },
  { id: "P2-ID-002", pass: chapters.every((chapter) => chapter.events.length >= 17), detail: `events=${chapters.map((chapter) => chapter.events.length).join(",")}` },
  { id: "P2-ID-003", pass: chapters.every((chapter) => Boolean(chapter.boss_event_id)), detail: "each chapter has a boss" },
  { id: "P2-ID-004", pass: routeBranches.every((route) => route.choices >= 3 && route.distinct_next >= 3), detail: JSON.stringify(routeBranches) },
  { id: "P2-ID-005", pass: [...requiredWidgets].every((widget) => observedWidgets.has(widget)), detail: `widgets=${[...observedWidgets].sort().join(",")}` },
  { id: "P2-ID-006", pass: templateFindings.length === 0, detail: `long_copy_repeated_across_4plus_chapters=${templateFindings.length}` },
  { id: "P2-ID-007", pass: multiChoiceEvents.length > 0 && weakConvergence.length === 0, detail: `sameNext=${sameNextEvents.length}/${multiChoiceEvents.length}, weakConvergence=${weakConvergence.length}` },
  { id: "P2-ID-008", pass: (chapters.at(-1).ending_matrix?.length ?? 0) >= 5, detail: `partEndings=${chapters.at(-1).ending_matrix?.length ?? 0}` }
];
const report = {
  schema: "donggrol.part2.game_identity_audit.v2",
  generated_at: new Date().toISOString(),
  pass: checks.every((check) => check.pass),
  status: checks.every((check) => check.pass) ? "automatic_checks_passed_manual_playtest_pending" : "part2_game_identity_failure",
  checks,
  template_findings: templateFindings,
  weak_convergence_findings: weakConvergence,
  same_next_ratio: sameNextEvents.length / multiChoiceEvents.length,
  felt_agency_proven: false,
  manual_quality_still_required: ["first-10-minute playtest", "fairness", "BGM/SFX/TTS", "physical mobile/Toss", "release evidence"]
};

if (SELF_TEST) {
  if (report.pass || !templateFindings.length) process.exit(1);
  console.log(`[part2-game-identity] negative template repeat detected=${templateFindings.length}`);
} else {
  fs.writeFileSync(OUT_JSON, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  const lines = ["# Part 2 Game Identity Audit", "", `- pass: ${report.pass}`, `- status: ${report.status}`, "", "| Check | Pass | Detail |", "| --- | --- | --- |", ...checks.map((check) => `| ${check.id} | ${check.pass} | ${check.detail} |`), ""];
  fs.writeFileSync(OUT_MD, `${lines.join("\n")}\n`, "utf8");
  console.log(`[part2-game-identity] pass=${report.pass} checks=${checks.filter((check) => check.pass).length}/${checks.length}`);
  if (!report.pass) process.exit(1);
}
