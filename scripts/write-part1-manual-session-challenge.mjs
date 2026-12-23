import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import {
  CHALLENGE_JSON,
  CHALLENGE_MD,
  buildCurrentManualSessionChallenge,
} from "./part1-manual-session-challenge.mjs";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(root, CHALLENGE_JSON);
const mdOutput = path.join(root, CHALLENGE_MD);

function markdown(challenge) {
  return [
    "# Part 1 Manual Session Challenge",
    "",
    `- generated_at: ${challenge.generated_at}`,
    `- challenge_nonce: ${challenge.challenge_nonce}`,
    `- challenge_phrase: ${challenge.challenge_phrase}`,
    `- challenge_source_hash: ${challenge.challenge_source_hash}`,
    `- public_go_allowed: ${challenge.public_go_allowed}`,
    `- manual_score_autofill_allowed: ${challenge.manual_score_autofill_allowed}`,
    "",
    "## Operator Binding Rule",
    "",
    `- Capture-visible phrase: \`${challenge.required_visible_capture_text}\``,
    "- Show or write this exact phrase during the physical mobile/Toss-like first-three-minute run.",
    "- The same phrase must appear in at least one screenshot/video proof asset and in `manual_session_challenge.mobile_capture_note`.",
    "- This challenge does not create evidence by itself; it only binds the JSON, notes, and capture proof to the same manual session.",
    "",
    "## Required Evidence Fields",
    "",
    ...challenge.required_evidence_fields.map((field) => `- \`${field}\``),
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });
const challenge = await buildCurrentManualSessionChallenge(root);
await writeFile(jsonOutput, `${JSON.stringify(challenge, null, 2)}\n`, "utf8");
await writeFile(mdOutput, markdown(challenge), "utf8");

console.log(
  JSON.stringify(
    {
      schema: challenge.schema,
      generated_at: challenge.generated_at,
      challenge_nonce: challenge.challenge_nonce,
      challenge_phrase: challenge.challenge_phrase,
      challenge_source_hash: challenge.challenge_source_hash,
      public_go_allowed: challenge.public_go_allowed,
      json: CHALLENGE_JSON,
      markdown: CHALLENGE_MD,
    },
    null,
    2,
  ),
);
