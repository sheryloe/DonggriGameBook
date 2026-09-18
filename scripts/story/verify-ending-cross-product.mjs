import fs from "node:fs";

const load = (chapter) => JSON.parse(fs.readFileSync(`private/content/data/chapters/${chapter}.json`, "utf8"));
const ch05 = load("ch05");
const ch20 = load("ch20");
const failures = [];

const p1Endings = (ch05.ending_matrix ?? []).map((row) => row.ending_id);
const p4Endings = (ch20.ending_matrix ?? []).map((row) => row.ending_id);
if (p1Endings.length !== 5 || new Set(p1Endings).size !== 5) failures.push(`p1_endings=${p1Endings.length}`);
if (p4Endings.length !== 5 || new Set(p4Endings).size !== 5) failures.push(`p4_endings=${p4Endings.length}`);

const recall = (ch20.events ?? []).find((event) => event.event_id === "EV_CH20_RECALL_P1");
const recallConditions = (recall?.choices ?? []).flatMap((choice) => choice.conditions ?? []);
for (const endingId of p1Endings) {
  if (!recallConditions.some((condition) => condition.includes(`campaign.P1.ending_id=${endingId}`))) {
    failures.push(`p1_recall_missing:${endingId}`);
  }
}

const verdict = (ch20.events ?? []).find((event) => event.event_id === "EV_CH20_VERDICT");
const verdictText = JSON.stringify(verdict ?? {});
for (const flag of ["p4.recall_p1_trusted_alive", "p4.recall_p1_distant_alive", "p4.recall_p1_absent"]) {
  if (!verdictText.includes(`flag:${flag}`)) failures.push(`kim_ara_receipt_missing:${flag}`);
}

const signatureTargets = ["p4.ending_epilogue_key", "p4.ending_audio_key", "p4.ending_voice_anchor"];
const endingSignatures = (verdict?.choices ?? [])
  .map((choice) => signatureTargets.map((target) => choice.effects?.find((effect) => effect.target === target)?.value ?? null))
  .filter((signature) => signature.some(Boolean));
if (endingSignatures.length !== 5 || endingSignatures.some((signature) => signature.some((value) => !value))) {
  failures.push("p4_ending_media_signature_incomplete");
}
if (new Set(endingSignatures.map((signature) => JSON.stringify(signature))).size !== 5) failures.push("p4_ending_media_signature_not_unique");

const pairs = p1Endings.flatMap((p1) => p4Endings.map((p4) => `${p1}->${p4}`));
if (pairs.length !== 25 || new Set(pairs).size !== 25) failures.push(`cross_product=${pairs.length}`);

console.log(JSON.stringify({
  schema: "donggrol.ending_cross_product_audit.v1",
  pass: failures.length === 0,
  p1_endings: p1Endings.length,
  p4_endings: p4Endings.length,
  structural_pairs: pairs.length,
  conditional_kim_ara_receipts: 3,
  failures
}, null, 2));
process.exit(failures.length ? 1 : 0);
