import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const selfTest = process.argv.includes("--self-test");
const jsonOnly = process.argv.includes("--json");
const FLOOR = 48;

const PRESSURE = /(pressure|meter|risk|capacity|headcount|over_capacity|power|noise|contamination|temperature|thaw|flood|stability|load|countdown|deadline|queue|pursuit)/iu;
const LOSS = /(pressure|risk|load|sacrifice|casualty|wound|noise|contamination|thaw|overflow|pursuit|loss|debt|exposure)/iu;
const CARRY = /(p[1-4]\.|handoff|carry|mandate|verdict|ending|route|policy|evidence|sacrifice|archive|power|witness|order|solidarity)/iu;
const IRREVERSIBLE_OPS = new Set(["set_route", "set_flag", "clear_flag", "set_value"]);
const LOSS_OPS = new Set(["sub_stat", "consume_slot", "remove_item", "clear_flag"]);

function readChapter(number) {
  const chapterId = `CH${String(number).padStart(2, "0")}`;
  const relativePath = path.join("private", "content", "data", "chapters", `${chapterId.toLowerCase()}.json`);
  const absolutePath = path.join(root, relativePath);
  const raw = fs.readFileSync(absolutePath, "utf8").replace(/^\uFEFF/u, "");
  return { chapterId, relativePath: relativePath.replaceAll(path.sep, "/"), raw, data: JSON.parse(raw) };
}

function lineFor(chapter, needle) {
  const lines = chapter.raw.split(/\r?\n/u);
  const index = lines.findIndex((line) => line.includes(String(needle)));
  return `${chapter.relativePath}:${index >= 0 ? index + 1 : 1}`;
}

function evidence(chapter, needle, reason) {
  return { source: lineFor(chapter, needle), needle: String(needle), reason };
}

function eventEffects(event) {
  return [
    ...(event?.on_enter_effects ?? []),
    ...(event?.on_complete_effects ?? []),
    ...(event?.choices ?? []).flatMap((choice) => choice.effects ?? [])
  ];
}

function choiceSignature(choice) {
  return (choice.effects ?? []).map((effect) => `${effect.op}:${effect.target}:${JSON.stringify(effect.value)}`).sort().join("|");
}

function lossSignature(choice) {
  return (choice.effects ?? []).filter((effect) => LOSS_OPS.has(effect.op)
    || (effect.op === "add_stat" && LOSS.test(effect.target ?? ""))
    || /(?:locked|sacrifice|abandon|destroy|burn|cut|closure|overflow)/iu.test(`${effect.target ?? ""}:${effect.value ?? ""}`))
    .map((effect) => `${effect.op}:${effect.target}:${JSON.stringify(effect.value)}`).sort().join("|");
}

function irreversibleSignature(choice) {
  return (choice.effects ?? []).filter((effect) => IRREVERSIBLE_OPS.has(effect.op)
    && (/^(?:flag:|route\.)/u.test(effect.target ?? "") || CARRY.test(`${effect.target ?? ""}:${effect.value ?? ""}`)))
    .map((effect) => `${effect.op}:${effect.target}:${JSON.stringify(effect.value)}`).sort().join("|");
}

function eventRank(event) {
  const choices = event.choices ?? [];
  if (choices.length < 2) return -1;
  const loss = new Set(choices.map(lossSignature)).size;
  const irreversible = new Set(choices.map(irreversibleSignature)).size;
  const divergentNext = new Set(choices.map((choice) => choice.next_event_id ?? "")).size;
  const pressure = choices.flatMap((choice) => choice.effects ?? []).filter((effect) => PRESSURE.test(effect.target ?? "")).length;
  return choices.length * 3 + loss * 4 + irreversible * 4 + divergentNext * 3 + pressure;
}

function namedEffects(event, predicate) {
  return eventEffects(event).filter(predicate);
}

function scoreHook(chapter) {
  const events = chapter.data.events ?? [];
  const entry = events.find((event) => event.event_id === `EV_${chapter.chapterId}_ENTRY`) ?? events[0];
  const entryIndex = Math.max(0, events.indexOf(entry));
  const opening = events.slice(entryIndex, entryIndex + 3);
  const numeric = opening.flatMap((event) => namedEffects(event, (effect) => Number.isFinite(effect.value) && PRESSURE.test(effect.target ?? "")));
  const entryNumeric = namedEffects(entry, (effect) => Number.isFinite(effect.value) && PRESSURE.test(effect.target ?? ""));
  const widgets = new Set(opening.flatMap((event) => event.presentation?.widget_overrides ?? []));
  const visible = numeric.filter((effect) => [...widgets].some((widget) => effect.target?.includes(widget) || widget.includes(String(effect.target).replace(/^p[1-4]\./u, ""))));
  const exactValues = new Set(numeric.map((effect) => `${effect.target}:${effect.value}`));
  const immediate = (entry.choices ?? []).length >= 2
    ? entry
    : opening.find((event) => (event.choices ?? []).length >= 2);
  const escalation = opening.flatMap((event) => event.choices ?? []).flatMap((choice) => choice.effects ?? [])
    .filter((effect) => PRESSURE.test(effect.target ?? "") || IRREVERSIBLE_OPS.has(effect.op));
  const components = {
    numeric_pressure: entryNumeric.length > 0 ? 15 : numeric.length > 0 ? 10 : 0,
    visible_pressure: visible.length > 0 ? 10 : 0,
    exact_conflict: exactValues.size >= 3 ? 10 : exactValues.size === 2 ? 8 : exactValues.size === 1 ? 4 : 0,
    immediate_response: immediate === entry ? 10 : immediate ? 8 : 0,
    opening_escalation: escalation.length > 0 ? 5 : 0
  };
  const refs = [];
  if (entry) refs.push(evidence(chapter, entry.event_id, "opening event"));
  if (numeric[0]) refs.push(evidence(chapter, numeric[0].target, `numeric pressure ${numeric[0].target}=${numeric[0].value}`));
  if (numeric[1]) refs.push(evidence(chapter, numeric[1].target, `competing pressure ${numeric[1].target}=${numeric[1].value}`));
  if (visible[0]) refs.push(evidence(chapter, visible[0].target, "pressure is exposed through the opening widget set"));
  if (immediate) refs.push(evidence(chapter, immediate.event_id, `${immediate.choices.length} opening responses`));
  return { score: Object.values(components).reduce((sum, value) => sum + value, 0), components, evidence: refs };
}

function scoreDecision(chapter) {
  const events = chapter.data.events ?? [];
  const candidates = events.filter((event) => (event.choices ?? []).length >= 2).sort((left, right) => eventRank(right) - eventRank(left));
  const decision = candidates[0];
  if (!decision) return { score: 0, components: {}, evidence: [] };
  const choices = decision.choices ?? [];
  const irreversible = choices.map(irreversibleSignature);
  const losses = choices.map(lossSignature);
  const allEffects = choices.flatMap((choice) => choice.effects ?? []);
  const pressureEffects = allEffects.filter((effect) => PRESSURE.test(effect.target ?? "") || LOSS_OPS.has(effect.op));
  const nextValues = choices.map((choice) => choice.next_event_id ?? "");
  const widgetValues = decision.presentation?.widget_overrides ?? [];
  const visible = pressureEffects.some((effect) => widgetValues.some((widget) => effect.target?.includes(widget) || widget.includes(String(effect.target).replace(/^p[1-4]\./u, ""))));
  const nonemptyIrreversible = irreversible.filter(Boolean);
  const nonemptyLosses = losses.filter(Boolean);
  const components = {
    irreversible_commitment: nonemptyIrreversible.length === choices.length && new Set(irreversible).size === choices.length ? 15 : nonemptyIrreversible.length > 0 ? 10 : 0,
    differentiated_loss: nonemptyLosses.length === choices.length && new Set(losses).size === choices.length ? 12 : new Set(choices.map(choiceSignature)).size === choices.length ? 7 : 0,
    resource_pressure: pressureEffects.some((effect) => LOSS_OPS.has(effect.op)) ? 10 : pressureEffects.length > 0 ? 7 : 0,
    route_divergence: new Set(nextValues).size === choices.length || new Set(irreversible.filter((value) => value.includes("set_route"))).size === choices.length ? 8 : new Set(nextValues).size > 1 ? 5 : 0,
    visible_consequence: visible ? 5 : 0
  };
  const refs = [evidence(chapter, decision.event_id, `highest-pressure decision with ${choices.length} choices`)];
  for (const choice of choices.slice(0, 3)) {
    const effect = (choice.effects ?? []).find((row) => LOSS_OPS.has(row.op) || PRESSURE.test(row.target ?? "") || IRREVERSIBLE_OPS.has(row.op));
    refs.push(evidence(chapter, choice.choice_id, effect ? `${effect.op} ${effect.target}=${effect.value}` : "branch has no explicit loss or irreversible state"));
  }
  return { score: Object.values(components).reduce((sum, value) => sum + value, 0), components, evidence: refs, decision_event_id: decision.event_id };
}

function effectTargets(chapter) {
  return new Set((chapter.data.events ?? []).flatMap(eventEffects).map((effect) => effect.target).filter(Boolean));
}

function sourceMentions(raw, target) {
  if (!target) return false;
  const escaped = String(target).replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  return new RegExp(escaped, "u").test(raw);
}

function scorePayoff(chapter, laterChapters) {
  const events = chapter.data.events ?? [];
  const resultEvents = events.filter((event) => ["result", "outcome", "ending", "extraction"].includes(event.event_type)
    || /(?:RESULT|OUTCOME|ENDING|VERDICT|PAYOFF|EXTRACTION)/u.test(event.event_id));
  const resultRouter = resultEvents.filter((event) => (event.choices ?? []).length >= 2).sort((left, right) => (right.choices?.length ?? 0) - (left.choices?.length ?? 0))[0];
  const resultChoices = resultRouter?.choices ?? [];
  const distinctResults = new Set(resultChoices.map((choice) => choice.next_event_id ?? "")).size;
  const resultConditions = resultEvents.flatMap((event) => event.conditions ?? []);
  const resultEffects = resultEvents.flatMap(eventEffects);
  const earlierTargets = effectTargets(chapter);
  const stateReadback = resultConditions.filter((condition) => [...earlierTargets].some((target) => String(condition).includes(String(target).replace(/^flag:/u, ""))));
  const carryEffects = resultEffects.filter((effect) => CARRY.test(`${effect.target ?? ""}:${effect.value ?? ""}`));
  const laterReadbacks = carryEffects.filter((effect) => laterChapters.some((later) => sourceMentions(later.raw, effect.target) || sourceMentions(later.raw, effect.value)));
  const endingCount = chapter.data.ending_matrix?.length ?? 0;
  const explicitNamedPayoff = resultEffects.filter((effect) => /(?:ending|epilogue|verdict|result|outcome|cost|sacrifice|closed)/iu.test(`${effect.target ?? ""}:${effect.value ?? ""}`));
  const components = {
    distinct_result_branch: distinctResults >= 3 ? 12 : distinctResults === 2 ? 9 : resultEvents.length >= 2 ? 6 : 0,
    prior_state_readback: stateReadback.length >= 2 ? 12 : stateReadback.length === 1 ? 8 : 0,
    named_carryover: carryEffects.length >= 3 ? 10 : carryEffects.length > 0 ? 7 : 0,
    later_chapter_recovery: laterReadbacks.length >= 2 ? 10 : laterReadbacks.length === 1 ? 6 : 0,
    cumulative_or_ending_payoff: endingCount >= 5 || explicitNamedPayoff.length >= 3 ? 6 : explicitNamedPayoff.length > 0 ? 3 : 0
  };
  const refs = [];
  if (resultRouter) refs.push(evidence(chapter, resultRouter.event_id, `${distinctResults} distinct result destinations`));
  if (stateReadback[0]) refs.push(evidence(chapter, stateReadback[0], "result is conditioned on earlier state"));
  if (carryEffects[0]) refs.push(evidence(chapter, carryEffects[0].target, `named carryover ${carryEffects[0].target}=${carryEffects[0].value}`));
  if (laterReadbacks[0]) {
    const later = laterChapters.find((entry) => sourceMentions(entry.raw, laterReadbacks[0].target) || sourceMentions(entry.raw, laterReadbacks[0].value));
    refs.push(evidence(later, laterReadbacks[0].target ?? laterReadbacks[0].value, `later recovery of ${laterReadbacks[0].target}`));
  }
  if (endingCount > 0) refs.push(evidence(chapter, "ending_matrix", `${endingCount} ending rows`));
  return { score: Object.values(components).reduce((sum, value) => sum + value, 0), components, evidence: refs };
}

function evaluate(chapters) {
  const rows = chapters.map((chapter, index) => {
    const hook = scoreHook(chapter);
    const decision = scoreDecision(chapter);
    const payoff = scorePayoff(chapter, chapters.slice(index + 1));
    const dimensions = { Hook: hook, Decision: decision, Payoff: payoff };
    const failed = Object.entries(dimensions).filter(([, result]) => result.score < FLOOR).map(([name]) => name);
    return {
      chapter_id: chapter.chapterId,
      part_id: `P${Math.ceil(Number(chapter.chapterId.slice(2)) / 5)}`,
      scores: Object.fromEntries(Object.entries(dimensions).map(([name, result]) => [name, result.score])),
      floor: FLOOR,
      pass: failed.length === 0,
      failed_dimensions: failed,
      dimensions
    };
  });
  return {
    schema: "donggrol.apr029.urgency_gameplay_state_evaluation_b.v1",
    generated_at: new Date().toISOString(),
    evaluator: "independent_B_gameplay_state_only",
    rubric: {
      Hook: "numeric pressure 15 + visible pressure 10 + exact conflict 10 + immediate response 10 + opening escalation 5",
      Decision: "irreversible commitment 15 + differentiated loss 12 + resource pressure 10 + route divergence 8 + visible consequence 5",
      Payoff: "distinct result branch 12 + prior-state readback 12 + named carryover 10 + later recovery 10 + cumulative/ending payoff 6",
      pass_rule: "Hook, Decision, and Payoff must each be >=48/50"
    },
    pass: rows.every((row) => row.pass),
    chapters_passing: rows.filter((row) => row.pass).length,
    chapters_total: rows.length,
    rows
  };
}

const chapters = Array.from({ length: 20 }, (_, index) => readChapter(index + 1));
if (selfTest) {
  const mutated = structuredClone(chapters);
  mutated[16].data.events.find((event) => event.event_id === "EV_CH17_ENTRY").on_enter_effects = [];
  const baseline = evaluate(chapters).rows.find((row) => row.chapter_id === "CH17");
  const negative = evaluate(mutated).rows.find((row) => row.chapter_id === "CH17");
  const pass = baseline.scores.Hook > negative.scores.Hook && negative.failed_dimensions.includes("Hook");
  console.log(`[urgency-evaluation-b] self-test pass=${pass} CH17 Hook ${baseline.scores.Hook}->${negative.scores.Hook}`);
  if (!pass) process.exit(1);
  process.exit(0);
}

const report = evaluate(chapters);
if (jsonOnly) console.log(JSON.stringify(report, null, 2));
else {
  console.log(`[urgency-evaluation-b] pass=${report.pass} chapters=${report.chapters_passing}/${report.chapters_total} floor=${FLOOR}`);
  for (const row of report.rows) {
    console.log(`${row.chapter_id} Hook=${row.scores.Hook} Decision=${row.scores.Decision} Payoff=${row.scores.Payoff} ${row.pass ? "PASS" : `FAIL(${row.failed_dimensions.join(",")})`}`);
    for (const [dimension, detail] of Object.entries(row.dimensions)) {
      console.log(`  ${dimension}: ${detail.evidence.map((entry) => `${entry.source} ${entry.reason}`).join(" | ")}`);
    }
  }
}
if (!report.pass) process.exitCode = 2;
