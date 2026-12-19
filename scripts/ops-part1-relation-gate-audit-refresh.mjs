#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-relation-gate-audit-refresh");
const APPROVAL = "APR-P1-RELATION-GATE-AUDIT-RETRY-001";
const TARGET = "scripts/audit-part1-relation-gates.mjs";
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-relation-gate-audit-refresh";
const readBuffer = (relative) => readFileSync(path.resolve(ROOT, relative));
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const jsonText = (value) => `${JSON.stringify(value, null, 2)}\n`;
const replaceOnce = (source, before, after, label) => {
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) throw new Error(`anchor_not_exactly_once:${label}`);
  return source.slice(0, first) + after + source.slice(first + before.length);
};
const insertOnce = (source, anchor, insertion, marker, label) => source.includes(marker) ? source : replaceOnce(source, anchor, `${anchor}${insertion}`, label);

const parserInsertion = `
function parseCallArguments(source, functionName) {
  const calls = [];
  const needle = \`\${functionName}(\`;
  let cursor = 0;
  while ((cursor = source.indexOf(needle, cursor)) >= 0) {
    const lineStart = source.lastIndexOf("\\n", cursor) + 1;
    if (source.slice(lineStart, cursor).includes("private ")) { cursor += needle.length; continue; }
    const args = [];
    let current = "";
    let depth = 1;
    let quote = null;
    let escaped = false;
    let index = cursor + needle.length;
    for (; index < source.length && depth > 0; index += 1) {
      const char = source[index];
      if (quote) {
        current += char;
        if (escaped) escaped = false;
        else if (char === "\\\\") escaped = true;
        else if (char === quote) quote = null;
        continue;
      }
      if (char === '"' || char === "'" || char === "\`") { quote = char; current += char; continue; }
      if (char === "(") { depth += 1; current += char; continue; }
      if (char === ")") {
        depth -= 1;
        if (depth === 0) { if (current.trim() || args.length) args.push(current.trim()); break; }
        current += char;
        continue;
      }
      if (char === "," && depth === 1) { args.push(current.trim()); current = ""; continue; }
      current += char;
    }
    if (depth !== 0) throw new Error(\`unterminated_call:\${functionName}:\${cursor}\`);
    calls.push(args);
    cursor = index;
  }
  return calls;
}
`;
const parserAnchor = `function walkChoices(chapters) {
  const choices = new Map();
  for (const chapter of chapters.values()) for (const event of chapter.events) for (const choice of event.choices ?? []) choices.set(choice.choice_id, choice);
  return choices;
}
`;
const fixtureInsertion = `
if (mode === "--self-test-missing-suppress-arg") runner = runner.replace("this.applyEffectsUntilFailure(event.on_enter_effects ?? [], wasRepeatAttempt)", "this.applyEffectsUntilFailure(event.on_enter_effects ?? [])");
if (mode === "--self-test-defeat-call-drift") runner = runner.replace("this.applyEffectsUntilFailure(event.combat?.defeat_effects ?? [], wasRepeatAttempt, undefined, \\"combat.defeat_effects\\")", "this.applyEffectsUntilFailure(event.combat?.defeat_effects ?? [], false, undefined, \\"combat.defeat_effects\\")");
`;
const fixtureAnchor = `if (mode === "--self-test-repeat-regression") runner = runner.replace("if (suppressRelationship && isRelationshipEffectOp(effect.op)) return;", "");
`;
const oldAudit = `const repeatApplySites = (runner.match(/applyEffectsUntilFailure\\([^\\n]*,\\s*wasRepeatAttempt(?:,\\s*"[^"]+")?\\)/gu) ?? []).length;
if (!runner.includes("isRelationshipEffectOp") || !runner.includes("if (suppressRelationship && isRelationshipEffectOp(effect.op)) return;") || repeatApplySites !== 7) failures.push("repeat_relationship_mute_wiring_missing");`;
const newAudit = `const repeatCalls = parseCallArguments(runner, "applyEffectsUntilFailure");
const repeatApplySites = repeatCalls.length;
const repeatSuppressSecondArgSites = repeatCalls.filter((args) => args[1] === "wasRepeatAttempt").length;
const defeatCall = repeatCalls.find((args) => args[0] === "event.combat?.defeat_effects ?? []");
const defeatFailurePathWired = Boolean(defeatCall && defeatCall.length === 4 && defeatCall[1] === "wasRepeatAttempt" && defeatCall[2] === "undefined" && defeatCall[3] === '"combat.defeat_effects"');
const relationshipSkipWired = runner.includes("isRelationshipEffectOp") && runner.includes("if (suppressRelationship && isRelationshipEffectOp(effect.op)) return;");
if (!relationshipSkipWired || repeatApplySites !== 7 || repeatSuppressSecondArgSites !== 7 || !defeatFailurePathWired) failures.push("repeat_relationship_mute_wiring_missing");`;
const oldOutput = `repeat_apply_sites: repeatApplySites }, null, 2)}`;
const newOutput = `repeat_apply_sites: repeatApplySites, repeat_suppress_second_arg_sites: repeatSuppressSecondArgSites, defeat_failure_path_wired: defeatFailurePathWired, relationship_skip_wired: relationshipSkipWired }, null, 2)}`;

let desired = readBuffer(TARGET).toString("utf8");
desired = insertOnce(desired, parserAnchor, parserInsertion, "function parseCallArguments", "call-parser");
desired = insertOnce(desired, fixtureAnchor, fixtureInsertion, "--self-test-missing-suppress-arg", "negative-fixtures");
if (desired.includes(oldAudit)) desired = replaceOnce(desired, oldAudit, newAudit, "repeat-audit");
else if (!desired.includes(newAudit)) throw new Error("repeat_audit_anchor_drift");
if (desired.includes(oldOutput)) desired = replaceOnce(desired, oldOutput, newOutput, "audit-output");
else if (!desired.includes(newOutput)) throw new Error("audit_output_anchor_drift");

const before = readBuffer(TARGET);
const after = Buffer.from(desired);
const changed = !before.equals(after);
const report = {
  schema: "donggrol.p1_relation_gate_audit_refresh_ops.v1",
  approval: APPROVAL,
  mode: APPLY ? "apply" : "plan",
  status: changed ? (APPLY ? "committed-preverification" : "planned") : "already-applied-no-write",
  required_apply_flags: ["--apply", "--confirm-part1-relation-gate-audit-refresh"],
  structural_contract: { expected_call_sites: 7, suppress_relationship_argument_index: 1, defeat_call_arguments: ["event.combat?.defeat_effects ?? []", "wasRepeatAttempt", "undefined", '"combat.defeat_effects"'], negative_fixtures: ["missing-suppress-arg", "defeat-call-drift", "repeat-regression"] },
  target: { relative: TARGET, before_bytes: before.length, before_sha256: sha256(before), after_bytes: after.length, after_sha256: sha256(after), changed },
  excluded: ["runtime", "content", "package.json", "P2-P4", "SDD", "other audits", "git", "delete", "deploy"],
  writes_performed: false,
  recovery: null,
};

if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation:--confirm-part1-relation-gate-audit-refresh");
  if (!changed) { console.log(JSON.stringify(report, null, 2)); process.exit(0); }
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, id);
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(BACKUP_ROOT, { recursive: true });
  mkdirSync(backupDir, { recursive: false });
  const destination = path.join(backupDir, "files", TARGET);
  mkdirSync(path.dirname(destination), { recursive: true });
  copyFileSync(path.resolve(ROOT, TARGET), destination);
  const copied = readFileSync(destination);
  if (!copied.equals(before)) throw new Error("backup_readback_mismatch");
  const manifest = jsonText({ schema: "donggrol.p1_relation_gate_audit_refresh_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), approval: APPROVAL, files: [{ relative: TARGET, bytes: before.length, sha256: sha256(before) }] });
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  writeFileSync(path.resolve(ROOT, TARGET), after);
  if (sha256(readBuffer(TARGET)) !== sha256(after)) throw new Error("write_readback_mismatch");
  report.writes_performed = true;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) };
  writeFileSync(path.join(backupDir, "result.json"), jsonText(report));
}

console.log(JSON.stringify(report, null, 2));
