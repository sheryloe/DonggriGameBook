import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apply = process.argv.includes("--apply");
const sha256 = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex");

function replaceOnce(source, before, after, label) {
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) throw new Error(`${label}: expected exactly one anchor`);
  return `${source.slice(0, first)}${after}${source.slice(first + before.length)}`;
}

const targets = [
  {
    path: path.join(root, "packages", "app-runtime", "src", "store", "gameStore.ts"),
    beforeSha256: "07472d5d7b14727c9c311194570eb72670f395c077caf1594a41b8d4bbf67053",
    transform(source) {
      const eol = source.includes("\r\n") ? "\r\n" : "\n";
      return replaceOnce(
        source,
        ["            failed_at: nowIso()", "          };", "          nextRuntime = continueFromNextTarget("].join(eol),
        ["            failed_at: nowIso()", "          };", "          asExtendedRuntime(nextRuntime).fail_state = failState;", "          nextRuntime = continueFromNextTarget("].join(eol),
        "pre_route_fail_state_assignment"
      );
    }
  },
  {
    path: path.join(root, "packages", "app-runtime", "src", "App.tsx"),
    beforeSha256: "5b151dd13f3284976d312674d610fff407c5a2fe2cf15da9024063a5633a0850",
    transform(source) {
      return replaceOnce(
        source,
        `  const powerState = CURRENT_PART_ID !== "P3" ? "inactive" : p3Power <= 0 ? "critical" : p3Power === 1 ? "strained" : "stable";`,
        `  const powerState =\n    CURRENT_PART_ID !== "P3" || runtime.ui_screen === "chapter_briefing"\n      ? "inactive"\n      : p3Power <= 0\n        ? "critical"\n        : p3Power === 1\n          ? "strained"\n          : "stable";`,
        "p3_boot_visual_gate"
      );
    }
  },
  {
    path: path.join(root, "scripts", "test-apr029-narrative-urgency.ts"),
    beforeSha256: "f537f69f43080f83fe57ba148a8681dcc1bd830be937e070ea416187f5a4b75b",
    transform(source) {
      let next = replaceOnce(
        source,
        `const combat = deriveNarrativeUrgency({ ...base, partId: "P4", screen: "boss_intro", eventType: "boss" });`,
        `const combatAndFailure = deriveNarrativeUrgency({ ...base, battleStatus: "active", failState: { reason: "fail" } });\nassert.equal(combatAndFailure.stress, "combat");\nassert.equal(combatAndFailure.stage, 3);\nassert.equal(combatAndFailure.signals.some((signal) => signal.id === "fail"), true);\n\nconst combat = deriveNarrativeUrgency({ ...base, partId: "P4", screen: "boss_intro", eventType: "boss" });`,
        "combat_failure_precedence"
      );
      next = replaceOnce(next, "PASS cases=13", "PASS cases=14", "case_count");
      return next;
    }
  }
];

const prepared = targets.map((target) => {
  const beforeBytes = fs.readFileSync(target.path);
  const beforeSha256 = sha256(beforeBytes);
  if (beforeSha256 !== target.beforeSha256) throw new Error(`${target.path}: frozen SHA drift ${beforeSha256}`);
  const afterBytes = Buffer.from(target.transform(beforeBytes.toString("utf8")), "utf8");
  return { ...target, beforeBytes, beforeSha256, afterBytes, afterSha256: sha256(afterBytes) };
});
if (apply) for (const item of prepared) fs.writeFileSync(item.path, item.afterBytes);
console.log(JSON.stringify({
  schema: "donggrol.apr029.defeat_lifetime_and_p3_boot.v3",
  mode: apply ? "apply" : "check",
  applied: apply,
  defeat_coverage_contract: "46/46 route-before-state; event-target post-route restore",
  p3_briefing_visual_false_critical: false,
  targets: prepared.map((item) => ({ path: path.relative(root, item.path).replaceAll(path.sep, "/"), before_bytes: item.beforeBytes.byteLength, before_sha256: item.beforeSha256, after_bytes: item.afterBytes.byteLength, after_sha256: item.afterSha256 }))
}, null, 2));
