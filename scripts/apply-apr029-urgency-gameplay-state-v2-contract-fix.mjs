import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const target = path.join(process.cwd(), "scripts", "audit-apr029-urgency-gameplay-state-v2.mjs");
const expectedSha256 = "80afb566170f32024617ad219432c86b3262c0083b000d9043330f20d19b528e";
const apply = process.argv.includes("--apply");

const raw = fs.readFileSync(target, "utf8");
const actualSha256 = crypto.createHash("sha256").update(raw).digest("hex");
if (actualSha256 !== expectedSha256) {
  throw new Error(`source SHA drift: expected ${expectedSha256}, received ${actualSha256}`);
}

const eol = raw.includes("\r\n") ? "\r\n" : "\n";
let next = raw.replaceAll("\r\n", "\n");

function replaceExact(before, after, label) {
  const count = next.split(before).length - 1;
  if (count !== 1) throw new Error(`${label}: expected one match, received ${count}`);
  next = next.replace(before, after);
}

replaceExact(
  'const ENDING_TARGET = /(?:^|\\.)(?:ending_id|ending_epilogue_key|ending_audio_key|ending_voice_key)$/iu;',
  'const ENDING_TARGET = /(?:^|\\.)(?:ending_id|ending_epilogue_key|ending_audio_key|ending_voice_key|ending_voice_anchor)$/iu;',
  "ending voice anchor contract"
);

replaceExact(
  `  const idBonus = /VERDICT/u.test(event.event_id) ? 40
    : /DECISION/u.test(event.event_id) ? 35
      : /(?:ROUTE|HEARING|VOTE)/u.test(event.event_id) ? 30
        : /(?:ACTION|APPROACH|BOSS)/u.test(event.event_id) ? 20
          : 0;`,
  `  const idBonus = /VERDICT/u.test(event.event_id) ? 1000
    : /DECISION/u.test(event.event_id) ? 900
      : /HEARING/u.test(event.event_id) ? 800
        : /VOTE/u.test(event.event_id) ? 750
          : /ROUTE/u.test(event.event_id) ? 700
            : /ACTION/u.test(event.event_id) ? 600
              : /APPROACH/u.test(event.event_id) ? 500
                : /BOSS/u.test(event.event_id) ? 300
                  : 0;`,
  "semantic decision priority"
);

replaceExact(
  `  const matrixIds = [...new Set((chapter.data.ending_matrix ?? []).map((ending) => ending.ending_id).filter(Boolean))];
  const choiceEndingIds = choices.map((choice) => (choice.effects ?? []).find((effect) => /(?:^|\\.)ending_id$/iu.test(effect.target ?? ""))?.value ?? null);`,
  `  const endings = chapter.data.ending_matrix ?? [];
  const matrixIds = [...new Set(endings.map((ending) => ending.ending_id).filter(Boolean))];
  const endingConditionKeys = new Map(endings.map((ending) => [
    ending.ending_id,
    new Set((ending.conditions ?? []).flatMap((rawCondition) => conditionAtoms({ raw: rawCondition }).map((atom) => atom.key)))
  ]));
  const choiceEndingIds = choices.map((choice) => {
    const direct = (choice.effects ?? []).find((effect) => /(?:^|\\.)ending_id$/iu.test(effect.target ?? ""))?.value;
    if (direct) return direct;
    const setFlags = new Set((choice.effects ?? [])
      .filter((effect) => effect.op === "set_flag" && effect.value === true)
      .map((effect) => effect.target));
    const matches = matrixIds.filter((endingId) => [...setFlags].some((flag) => endingConditionKeys.get(endingId)?.has(flag)));
    return matches.length === 1 ? matches[0] : null;
  });`,
  "ending flag to matrix mapping"
);

const output = eol === "\r\n" ? next.replaceAll("\n", "\r\n") : next;
const outputSha256 = crypto.createHash("sha256").update(output).digest("hex");
if (apply) fs.writeFileSync(target, output, "utf8");

console.log(JSON.stringify({
  schema: "donggrol.apr029.guarded_transform.v1",
  target: path.relative(process.cwd(), target).replaceAll(path.sep, "/"),
  source_sha256: actualSha256,
  output_sha256: outputSha256,
  applied: apply
}, null, 2));
