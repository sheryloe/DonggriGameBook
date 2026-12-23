import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { outcomePresentationKind } from "../apps/part1/src/content/outcomePresentationManifest";
import { OutcomeAccessibilityStatus, OutcomeCopyReceipt, OutcomeProgressionControl, outcomeDeltaAnnouncement } from "../apps/part1/src/components/OutcomePresentationControls";

const root = path.resolve(import.meta.dirname, "..");
const chapters = [1, 2, 3, 4, 5].map((n) => JSON.parse(fs.readFileSync(path.join(root, `private/content/data/chapters/ch${String(n).padStart(2, "0")}.json`), "utf8")));
const fixture = process.argv.find((arg) => arg.startsWith("--self-test-")) ?? null;
const failures: string[] = [];
let controls = 0, announcements = 0, forbiddenAffordances = 0, mutationRows = 0;
const escapeHtml = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#x27;");

for (const chapter of chapters) for (const event of chapter.events) {
  if (event.event_type !== "outcome") continue;
  const kind = outcomePresentationKind(event.event_id);
  if (!kind) { failures.push(`unclassified:${event.event_id}`); continue; }
  const choice = event.choices?.[0];
  const allEffects = [...(event.on_enter_effects ?? []), ...(event.on_complete_effects ?? []), ...(choice?.effects ?? [])];
  if (allEffects.length !== 0) { failures.push(`mutation:${event.event_id}`); mutationRows += 1; }
  if ((event.choices?.length ?? 0) !== 1) failures.push(`choice_count:${event.event_id}`);
  const summary = String(event.text?.summary ?? "");
  const body = (event.text?.body ?? []).map(String);
  const announcement = outcomeDeltaAnnouncement(summary, body);
  let markup = renderToStaticMarkup(<>
    {kind === "unique-emotional-beat" ? <OutcomeAccessibilityStatus summary={summary} bodyLines={body} /> : <OutcomeCopyReceipt summary={summary} bodyLines={body} />}
    <OutcomeProgressionControl kind={kind} nextEventTitle={choice?.next_event_id ?? null} disabled={false} onContinue={() => {}} />
  </>);
  if (fixture === "--self-test-missing-control" && controls === 0) markup = markup.replace(/<button[\s\S]*?<\/button>/u, "");
  if (fixture === "--self-test-fake-affordance" && controls === 0) markup += '<span class="choice-intent">공격</span>';
  if (fixture === "--self-test-missing-announcement" && announcements === 0) markup = markup.replace(' role="status" aria-live="polite"', "");
  if (fixture === "--self-test-effectful-outcome" && mutationRows === 0 && controls === 0) { failures.push(`mutation:${event.event_id}:fixture`); mutationRows += 1; }
  const buttonTags = markup.match(/<button\b[^>]*>/gu) ?? [];
  const buttonCount = buttonTags.length;
  const enabledCount = buttonTags.filter((tag) => tag.includes('data-testid="outcome-progression-control"') && !/\sdisabled(?:=|\s|>)/u.test(tag)).length;
  const statusCount = (markup.match(/role="status"/gu) ?? []).length;
  const forbiddenCount = (markup.match(/choice-intent|choice-condition|choice-risk|choice-chip/gu) ?? []).length;
  if (buttonCount !== 1 || enabledCount !== 1) failures.push(`progression_control:${event.event_id}:${buttonCount}:${enabledCount}`);
  if (statusCount !== 1 || !markup.includes('aria-live="polite"') || !markup.includes(`aria-label="${escapeHtml(announcement)}"`)) failures.push(`announcement:${event.event_id}:${statusCount}`);
  if (forbiddenCount !== 0 || !markup.includes('data-outcome-affordance="progression-only"')) failures.push(`fake_affordance:${event.event_id}:${forbiddenCount}`);
  controls += buttonCount; announcements += statusCount; forbiddenAffordances += forbiddenCount;
}

const expectedFailure = fixture === "--self-test-missing-control" ? "progression_control:" : fixture === "--self-test-fake-affordance" ? "fake_affordance:" : fixture === "--self-test-missing-announcement" ? "announcement:" : fixture === "--self-test-effectful-outcome" ? "mutation:" : null;
if (expectedFailure) {
  if (!failures.some((entry) => entry.startsWith(expectedFailure))) throw new Error(`negative_fixture_not_rejected:${fixture}:${failures.join("|")}`);
  console.log(`[part1-outcome-dom-contract] PASS negative=${fixture}`);
} else {
  const pass = failures.length === 0 && controls === 211 && announcements === 211 && forbiddenAffordances === 0 && mutationRows === 0;
  console.log(JSON.stringify({ schema: "donggrol.p1_outcome_dom_contract.v1", pass, outcomes: 211, enabled_progression_controls: controls, accessible_delta_announcements: announcements, forbidden_choice_affordances: forbiddenAffordances, branch_state_mutation_rows: mutationRows, failures }, null, 2));
  if (!pass) process.exitCode = 1;
}
