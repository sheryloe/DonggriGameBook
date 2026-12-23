#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const CONFIRM = "--confirm-part1-outcome-dom-contract";
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-outcome-dom-contract";
const args = new Set(process.argv.slice(2));
for (const arg of args) if (!["--apply", CONFIRM, "--self-test"].includes(arg)) throw new Error(`unknown_argument:${arg}`);
const apply = args.has("--apply"), confirmed = args.has(CONFIRM), selfTest = args.has("--self-test");
if (confirmed && !apply) throw new Error("confirmation_without_apply"); if (selfTest && (apply || confirmed)) throw new Error("self_test_must_be_read_only");
const sha = (v) => crypto.createHash("sha256").update(v).digest("hex"), abs = (p) => path.join(ROOT, p), read = (p) => fs.readFileSync(abs(p));
const targets = ["apps/part1/src/components/OutcomePresentationControls.tsx", "scripts/test-part1-outcome-dom-contract.tsx", "apps/part1/src/screens/EventScreen.tsx", "package.json"];
const before = new Map(targets.map((p) => [p, fs.existsSync(abs(p)) ? read(p) : null]));
const desired = new Map();
desired.set(targets[0], read("scripts/templates/part1-outcome-dom-contract/OutcomePresentationControls.tsx"));
desired.set(targets[1], read("scripts/templates/part1-outcome-dom-contract/test-part1-outcome-dom-contract.tsx"));
let screen = before.get(targets[2]).toString("utf8");
function replaceOnce(text, oldText, newText, label) { if (text.includes(newText)) return text; const count = text.split(oldText).length - 1; if (count !== 1) throw new Error(`anchor_count:${label}:${count}`); return text.replace(oldText, newText); }
screen = replaceOnce(screen, 'import { outcomePresentationKind } from "../content/outcomePresentationManifest";', 'import { outcomePresentationKind } from "../content/outcomePresentationManifest";\nimport { OutcomeAccessibilityStatus, OutcomeCopyReceipt, OutcomeProgressionControl } from "../components/OutcomePresentationControls";', "import");
const compactOld = [
  '{isCompactOutcome ? (',
  '              <section className="outcome-copy-receipt" role="status" aria-live="polite">',
  '                {event.text.summary ? <strong>{event.text.summary}</strong> : null}',
  '                <ul>',
  '                  {bodyLines.map((line, index) => <li key={`${event.event_id}-receipt-${index}`}>{line}</li>)}',
  '                </ul>',
  '              </section>',
  '            ) : sceneBlocks.length > 0',
].join("\n");
screen = replaceOnce(screen, compactOld, `{isCompactOutcome ? (\n              <OutcomeCopyReceipt summary={event.text.summary ?? ""} bodyLines={bodyLines} />\n            ) : sceneBlocks.length > 0`, "compact-copy");
screen = replaceOnce(screen, `          </div>\n        </article>`, `          </div>\n          {isOutcome && !isCompactOutcome ? <OutcomeAccessibilityStatus summary={event.text.summary ?? ""} bodyLines={bodyLines} /> : null}\n        </article>`, "unique-status");
const controlStart = `            <section className={\`outcome-receipt outcome-receipt-\${outcomeKind ?? "unclassified"}\`} aria-label="결과 확인">`;
const start = screen.indexOf(controlStart), endToken = `            </section>\n          ) : (`, end = screen.indexOf(endToken, start);
if (start >= 0 && end >= 0) screen = `${screen.slice(0, start)}            <OutcomeProgressionControl\n              kind={outcomeKind ?? "merge-safe"}\n              nextEventTitle={nextEventTitle}\n              disabled={!revealDone || pendingChoiceId !== null}\n              onContinue={() => selectChoice(outcomeChoice)}\n            />\n${screen.slice(end + "            </section>\n".length)}`;
else if (!screen.includes("<OutcomeProgressionControl")) throw new Error(`anchor_count:progression-control:${start}:${end}`);
desired.set(targets[2], Buffer.from(screen));
let pkg = before.get(targets[3]).toString("utf8");
if (!pkg.includes('"qa:part1:outcome-dom-contract"')) { const anchor = '    "qa:part1:outcome-presentation":'; const i = pkg.indexOf(anchor); if (i < 0) throw new Error("package_anchor_missing"); pkg = pkg.slice(0, i) + '    "qa:part1:outcome-dom-contract": "npx tsx scripts/test-part1-outcome-dom-contract.tsx && npx tsx scripts/test-part1-outcome-dom-contract.tsx --self-test-missing-control && npx tsx scripts/test-part1-outcome-dom-contract.tsx --self-test-fake-affordance && npx tsx scripts/test-part1-outcome-dom-contract.tsx --self-test-missing-announcement && npx tsx scripts/test-part1-outcome-dom-contract.tsx --self-test-effectful-outcome",\n' + pkg.slice(i); }
const guardAnchor = "npm run qa:part1:agency-outcomes-negative && npm run qa:part1:ch01-first10";
if (!pkg.includes("npm run qa:part1:outcome-dom-contract")) { if (!pkg.includes(guardAnchor)) throw new Error("content_guard_anchor_missing"); pkg = pkg.replace(guardAnchor, "npm run qa:part1:agency-outcomes-negative && npm run qa:part1:outcome-dom-contract && npm run qa:part1:ch01-first10"); }
JSON.parse(pkg); desired.set(targets[3], Buffer.from(pkg));
const changed = targets.filter((p) => !before.get(p)?.equals(desired.get(p)));
const report = { schema: "donggrol.p1_outcome_dom_contract_ops.v1", approval: "APR-P1-LOCAL-CONTINUATION-002", mode: selfTest ? "self-test" : apply ? "apply" : "plan", status: selfTest ? "self-test-passed" : changed.length ? apply ? "committed-preverification" : "planned" : "already-applied-no-write", targets: changed.map((p) => ({ path: p, existed: before.get(p) !== null, before_sha256: before.get(p) ? sha(before.get(p)) : null, after_sha256: sha(desired.get(p)) })), required_apply_flags: ["--apply", CONFIRM], writes_performed: false, recovery: null };
if (apply) { if (!confirmed) throw new Error(`missing_confirmation:${CONFIRM}`); if (changed.length) { const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomUUID().slice(0, 8)}`, dir = path.join(BACKUP_ROOT, id); for (const p of changed) { const backup = path.join(dir, "files", p); fs.mkdirSync(path.dirname(backup), { recursive: true }); if (before.get(p)) { fs.writeFileSync(backup, before.get(p)); if (!fs.readFileSync(backup).equals(before.get(p))) throw new Error(`backup_readback:${p}`); } else fs.writeFileSync(`${backup}.absent`, "absent-before-apply\n"); } const manifest = Buffer.from(`${JSON.stringify({ schema: "donggrol.p1_outcome_dom_contract_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), targets: changed.map((p) => ({ path: p, existed: before.get(p) !== null, bytes: before.get(p)?.length ?? 0, sha256: before.get(p) ? sha(before.get(p)) : null })) }, null, 2)}\n`); fs.writeFileSync(path.join(dir, "prechange-manifest.json"), manifest); for (const p of changed) { fs.mkdirSync(path.dirname(abs(p)), { recursive: true }); fs.writeFileSync(abs(p), desired.get(p)); if (!read(p).equals(desired.get(p))) throw new Error(`target_readback:${p}`); } report.writes_performed = true; report.recovery = { backup_dir: dir, manifest_sha256: sha(manifest) }; fs.writeFileSync(path.join(dir, "result.json"), Buffer.from(`${JSON.stringify(report, null, 2)}\n`)); } }
console.log(JSON.stringify(report, null, 2));
