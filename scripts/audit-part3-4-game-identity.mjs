import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const pack = JSON.parse(fs.readFileSync(path.join(root, "public/runtime-content/game-content-pack.json"), "utf8"));
let appSource = fs.readFileSync(path.join(root, "packages/app-runtime/src/App.tsx"), "utf8");
const storeSource = fs.readFileSync(path.join(root, "packages/app-runtime/src/store/gameStore.ts"), "utf8");
const selfTestP3Widget = process.argv.includes("--self-test-p3-widget-alias");
const selfTestP4Endings = process.argv.includes("--self-test-p4-ending-count");
const selfTestRepeatCopy = process.argv.includes("--self-test-repeat-copy");
const selfTest = selfTestP3Widget || selfTestP4Endings || selfTestRepeatCopy;

if (selfTestP3Widget) appSource = appSource.replace('case "power_router"', 'case "__missing_power_router__"');

function chapters(from, to) {
  return Array.from({ length: to - from + 1 }, (_, index) => pack.chapters[`CH${String(from + index).padStart(2, "0")}`]);
}

function collectAuthoredStrings(chapter) {
  const values = [chapter.title];
  for (const objective of chapter.objectives ?? []) values.push(objective.text);
  for (const track of chapter.quest_tracks ?? []) values.push(track.title, track.summary);
  for (const event of chapter.events ?? []) {
    values.push(event.title, event.text?.summary, event.text?.carry_line, ...(event.text?.body ?? []));
    for (const block of event.text?.scene_blocks ?? []) values.push(block.emphasis, ...(block.lines ?? []));
    for (const choice of event.choices ?? []) {
      values.push(choice.label, choice.preview, choice.gain_label, choice.cost_label, choice.risk_label, choice.condition_hint);
    }
  }
  for (const ending of chapter.ending_matrix ?? []) values.push(ending.title, ending.summary, ending.hint);
  return values
    .filter((value) => typeof value === "string" && value.trim().length >= 30)
    .map((value) => ({ chapter_id: chapter.chapter_id, copy: value.trim().replace(/\s+/gu, " ") }));
}

function repeatedCopy(partChapters) {
  const map = new Map();
  for (const chapter of partChapters) {
    for (const row of collectAuthoredStrings(chapter)) {
      const item = map.get(row.copy) ?? { copy: row.copy, chapter_ids: new Set() };
      item.chapter_ids.add(row.chapter_id);
      map.set(row.copy, item);
    }
  }
  return [...map.values()].filter((item) => item.chapter_ids.size >= 4).map((item) => ({ copy: item.copy, chapter_ids: [...item.chapter_ids] }));
}

function effects(partChapters, targets) {
  const counts = Object.fromEntries(targets.map((target) => [target, 0]));
  for (const chapter of partChapters) for (const event of chapter.events) for (const choice of event.choices ?? []) for (const effect of choice.effects ?? []) if (effect.target in counts) counts[effect.target] += 1;
  return counts;
}

function allConditions(partChapters) {
  const values = [];
  for (const chapter of partChapters) {
    for (const event of chapter.events) {
      values.push(...(event.conditions ?? []));
      for (const choice of event.choices ?? []) values.push(...(choice.conditions ?? []));
    }
    for (const ending of chapter.ending_matrix ?? []) values.push(...(ending.conditions ?? []));
  }
  return values;
}

const p3 = chapters(11, 15);
if (selfTestRepeatCopy) for (const chapter of p3) chapter.events[0].text.summary = "SELF TEST repeated authored identity sentence across every Part chapter for detection.";
const p3Effects = effects(p3, ["p3.public_evidence", "p3.power_margin", "p3.sacrifice_load"]);
const p3Conditions = allConditions(p3);
const p3Repeats = repeatedCopy(p3);
const p3Checks = [
  { id: "P3-ID-001", pass: p3.length === 5 && p3.every((chapter) => chapter.events.length >= 17), detail: `events=${p3.map((chapter) => chapter.events.length).join(",")}` },
  { id: "P3-ID-002", pass: p3.every((chapter) => Boolean(chapter.boss_event_id)), detail: "five bosses" },
  { id: "P3-ID-003", pass: Object.values(p3Effects).every((count) => count >= 3), detail: JSON.stringify(p3Effects) },
  { id: "P3-ID-004", pass: ["p3.public_evidence", "p3.power_margin", "p3.sacrifice_load"].every((key) => p3Conditions.some((condition) => condition.includes(key))), detail: "ending/choice conditions consume all three P3 states" },
  { id: "P3-ID-005", pass: [appSource, storeSource].every((source) => source.includes('case "evidence_balance"') && source.includes('case "power_router"') && source.includes('case "sacrifice_load"')), detail: "P3 widgets resolve namespaced state in live and result UI" },
  { id: "P3-ID-006", pass: p3Repeats.length === 0, detail: `copy repeated across 4+ chapters=${p3Repeats.length}` }
];

const p4 = chapters(16, 20);
const ch19 = p4.find((chapter) => chapter.chapter_id === "CH19");
const ch20 = p4.find((chapter) => chapter.chapter_id === "CH20");
if (selfTestP4Endings) ch20.ending_matrix = ch20.ending_matrix.slice(0, 3);
const draft = ch19.events.find((event) => event.event_id === "EV_CH19_VERDICT_DRAFT");
const lockTargets = new Set((draft?.choices ?? []).flatMap((choice) => choice.effects ?? []).filter((effect) => effect.op === "set_flag").map((effect) => effect.target));
const verdict = ch20.events.find((event) => event.event_id === "EV_CH20_VERDICT");
const p4Repeats = repeatedCopy(p4);
const expectedLocks = ["flag:p4.execution_lock_order", "flag:p4.execution_lock_witness", "flag:p4.execution_lock_solidarity"];
const p4EndingAssets = (ch20.ending_matrix ?? []).map((ending) => {
  const slug = ending.ending_id.toLowerCase().replace(/_end_/u, "_");
  const art = `ending_${slug}.svg`;
  const thumb = `ending_thumb_${slug}.svg`;
  return {
    ending_id: ending.ending_id,
    art,
    thumb,
    pass: fs.existsSync(path.join(root, "public", "generated", "images", art)) && fs.existsSync(path.join(root, "public", "generated", "images", thumb))
  };
});
const p4Checks = [
  { id: "P4-ID-001", pass: p4.length === 5 && p4.every((chapter) => chapter.events.length >= 17), detail: `events=${p4.map((chapter) => chapter.events.length).join(",")}` },
  { id: "P4-ID-002", pass: p4.every((chapter) => Boolean(chapter.boss_event_id)), detail: "five bosses" },
  { id: "P4-ID-003", pass: expectedLocks.every((lock) => lockTargets.has(lock)), detail: `CH19 draft locks=${[...lockTargets].join(",")}` },
  { id: "P4-ID-004", pass: expectedLocks.every((lock) => (verdict?.choices ?? []).some((choice) => (choice.conditions ?? []).includes(lock))), detail: "CH20 verdict consumes all CH19 execution locks" },
  { id: "P4-ID-005", pass: (ch20.ending_matrix?.length ?? 0) >= 5, detail: `finale endings=${ch20.ending_matrix?.length ?? 0}` },
  { id: "P4-ID-006", pass: p4Repeats.length === 0, detail: `copy repeated across 4+ chapters=${p4Repeats.length}` },
  { id: "P4-ID-007", pass: p4EndingAssets.length >= 5 && p4EndingAssets.every((asset) => asset.pass), detail: `ending assets=${p4EndingAssets.filter((asset) => asset.pass).length}/${p4EndingAssets.length}` }
];

function write(partId, checks, repeats, extra = {}) {
  const pass = checks.every((check) => check.pass);
  const report = { schema: `donggrol.${partId.toLowerCase()}.game_identity_audit.v1`, generated_at: new Date().toISOString(), pass, status: pass ? "automatic_identity_gate_ready_manual_pending" : "hardening_required", checks, repeated_copy: repeats, release_go_allowed: false, ...extra };
  if (!selfTest) {
    const base = `PART${partId.slice(1)}_GAME_IDENTITY_AUDIT`;
    fs.writeFileSync(path.join(root, "docs/ops", `${base}.json`), `${JSON.stringify(report, null, 2)}\n`, "utf8");
    fs.writeFileSync(path.join(root, "docs/ops", `${base}.md`), [`# Part ${partId.slice(1)} Game Identity Audit`, "", `- pass: ${pass}`, `- status: ${report.status}`, "", "| Check | Pass | Detail |", "| --- | --- | --- |", ...checks.map((check) => `| ${check.id} | ${check.pass} | ${check.detail} |`), ""].join("\n"), "utf8");
  }
  return report;
}

const reports = [write("P3", p3Checks, p3Repeats, { mechanic_effects: p3Effects }), write("P4", p4Checks, p4Repeats, { execution_locks: [...lockTargets], ending_assets: p4EndingAssets })];
if (selfTest) {
  if (reports.every((report) => report.pass)) process.exit(1);
  console.log("[part3-4-game-identity] negative mutation detected");
  process.exit(0);
}
console.log(`[part3-4-game-identity] ${reports.map((report) => `${report.schema}:${report.pass}`).join(" ")}`);
