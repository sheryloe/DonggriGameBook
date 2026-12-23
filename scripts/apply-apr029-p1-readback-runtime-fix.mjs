import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const apply = process.argv.includes("--apply");
const targets = [
  {
    relative: "apps/part1/src/engine/eventRunner.ts",
    sha256: "24e9305077d6ca27798e24e613fda9f51d27a2810151072c9051b0c17c80bbb2",
    transform(text) {
      text = replaceOnce(
        text,
        'import { checkConditions as conditionsMet, describeConditions, stripConditionPrefix } from "./conditions";',
        'import { checkConditions as conditionsMet, describeConditions, stripConditionPrefix } from "./conditions";\nimport { shouldApplyEffect } from "./effectConditions";',
        "eventRunner condition helper import",
      );
      return replaceOnce(
        text,
        `  private applyEffect(effect: Effect) {
    const store = useGameStore.getState();
    const target = stripConditionPrefix(effect.target);`,
        `  private applyEffect(effect: Effect) {
    const store = useGameStore.getState();
    if (!shouldApplyEffect(effect, store)) return;
    const target = stripConditionPrefix(effect.target);`,
        "eventRunner fail-closed effect condition",
      );
    },
  },
  {
    relative: "apps/part1/src/screens/EventScreen.tsx",
    sha256: "3d8a72ca683341cc36f7ed8bdb084831a0e3f336a7b0f6b8785dc3db6c0f41e5",
    transform(text) {
      text = replaceOnce(
        text,
        'import { Typewriter } from "../components/Typewriter";',
        'import { Typewriter } from "../components/Typewriter";\nimport { RouteSummaryReceipt } from "../components/RouteSummaryReceipt";',
        "EventScreen readback component import",
      );
      return replaceOnce(
        text,
        `        <aside className="event-side novel-choice-rail">
          {ch01Cue ? (`,
        `        <aside className="event-side novel-choice-rail">
          <RouteSummaryReceipt event={event} stats={stats} />

          {ch01Cue ? (`,
        "EventScreen readback DOM mount",
      );
    },
  },
  {
    relative: "apps/part1/src/index.css",
    sha256: "4d9b390a00d55f1930d4c6e2ede11e7a6d0ea6597cf21bbe1b2333f3cd41030d",
    transform(text) {
      const style = `

.route-summary-receipt {
  position: relative;
  display: grid;
  gap: 9px;
  overflow: hidden;
  padding: 14px 14px 14px 17px;
  border: 1px solid rgba(227, 75, 75, 0.38);
  border-radius: 8px;
  background:
    linear-gradient(135deg, rgba(227, 75, 75, 0.16), rgba(232, 198, 107, 0.07) 52%, rgba(5, 7, 8, 0.9)),
    rgba(5, 7, 8, 0.9);
  box-shadow: inset 0 0 24px rgba(227, 75, 75, 0.06), 0 14px 34px rgba(0, 0, 0, 0.34);
}

.route-summary-receipt::before {
  content: "";
  position: absolute;
  inset: 0 auto 0 0;
  width: 4px;
  background: linear-gradient(180deg, var(--primary-color), var(--gold-color));
}

.route-summary-receipt__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.route-summary-receipt__kicker,
.route-summary-receipt__lock {
  font-family: var(--mono-family);
  font-size: 0.64rem;
  font-weight: 900;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.route-summary-receipt__kicker {
  color: #ffc0b9;
}

.route-summary-receipt__lock {
  flex: 0 0 auto;
  padding: 3px 6px;
  border: 1px solid rgba(232, 198, 107, 0.3);
  border-radius: 999px;
  color: var(--gold-color);
  background: rgba(232, 198, 107, 0.08);
}

.route-summary-receipt p {
  color: var(--text-main);
  font-size: 0.82rem;
  font-weight: 800;
  line-height: 1.55;
  word-break: keep-all;
}

@media (max-width: 720px) {
  .route-summary-receipt {
    gap: 7px;
    padding: 12px 12px 12px 15px;
  }

  .route-summary-receipt p {
    font-size: 0.78rem;
  }
}`;
      if (text.includes(".route-summary-receipt")) throw new Error("route summary CSS already exists");
      return `${text.trimEnd()}${style}\n`;
    },
  },
];

function hash(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function replaceOnce(text, before, after, label) {
  const count = text.split(before).length - 1;
  if (count !== 1) throw new Error(`${label}: expected one match, received ${count}`);
  return text.replace(before, after);
}

const results = [];
for (const target of targets) {
  const absolute = path.join(process.cwd(), ...target.relative.split("/"));
  const raw = fs.readFileSync(absolute, "utf8");
  const sourceSha256 = hash(raw);
  if (sourceSha256 !== target.sha256) {
    throw new Error(`${target.relative}: source SHA drift expected ${target.sha256}, received ${sourceSha256}`);
  }
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  const normalized = raw.replaceAll("\r\n", "\n");
  const transformed = target.transform(normalized);
  const output = eol === "\r\n" ? transformed.replaceAll("\n", "\r\n") : transformed;
  if (apply) fs.writeFileSync(absolute, output, "utf8");
  results.push({ target: target.relative, source_sha256: sourceSha256, output_sha256: hash(output), applied: apply });
}

console.log(JSON.stringify({ schema: "donggrol.apr029.guarded_transform.v1", results }, null, 2));
