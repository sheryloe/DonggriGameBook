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
    path: path.join(root, "packages", "app-runtime", "src", "narrative", "urgency.ts"),
    beforeSha256: "15a62054f571784b8ec9b5ddb8bb98b501b7717d96c46d616f42b8752fa763b5",
    transform(source) {
      let next = replaceOnce(source, "  authoredBlackout?: boolean;", "  authoredBlackout?: boolean;\n  chapterInitialized?: boolean;", "input_initialization");
      next = replaceOnce(
        next,
        `  if (input.partId === "P3" && input.screen !== "chapter_briefing") {`,
        `  if (input.partId === "P3" && input.chapterInitialized !== false) {`,
        "p3_entry_flag_gate"
      );
      return next;
    }
  },
  {
    path: path.join(root, "packages", "app-runtime", "src", "App.tsx"),
    beforeSha256: "21bff36670ff1c8909a4bf7f4a59fc26a6126b258cc37be6b9adb40708ec3c77",
    transform(source) {
      let next = replaceOnce(
        source,
        `  const p3Power = Number(runtime.stats.power_router ?? 0);\n  const powerState =\n    CURRENT_PART_ID !== "P3" || runtime.ui_screen === "chapter_briefing"`,
        `  const p3Power = Number(runtime.stats.power_router ?? 0);\n  const currentChapterEntryFlag = \`flag:\${runtime.current_chapter_id.toLowerCase()}_entry\`;\n  const currentChapterInitialized = runtime.flags[currentChapterEntryFlag] === true;\n  const powerState =\n    CURRENT_PART_ID !== "P3" || !currentChapterInitialized`,
        "app_p3_entry_gate"
      );
      next = replaceOnce(
        next,
        `    authoredBlackout: currentEvent?.presentation.widget_overrides?.includes("toss_ad_blackout") === true\n  });`,
        `    authoredBlackout: currentEvent?.presentation.widget_overrides?.includes("toss_ad_blackout") === true,\n    chapterInitialized: currentChapterInitialized\n  });`,
        "derive_initialization_input"
      );
      return next;
    }
  },
  {
    path: path.join(root, "scripts", "test-apr029-narrative-urgency.ts"),
    beforeSha256: "cded18d95ac657a416d267658cc916ec53f8e7b4ce495f2d5dae12e9a664a06b",
    transform(source) {
      let next = replaceOnce(
        source,
        `  screen: "chapter_briefing",\n  stats: { ...base.stats, power_router: 0, "p3.sacrifice_load": 0 }`,
        `  screen: "chapter_briefing",\n  chapterInitialized: false,\n  stats: { ...base.stats, power_router: 0, "p3.sacrifice_load": 0 }`,
        "briefing_uninitialized"
      );
      next = replaceOnce(
        next,
        `const p3MissingPower = deriveNarrativeUrgency({`,
        `const p3PreEntryRoute = deriveNarrativeUrgency({\n  ...base,\n  partId: "P3",\n  screen: "route_select",\n  chapterInitialized: false,\n  stats: { ...base.stats, power_router: 0 }\n});\nassert.equal(p3PreEntryRoute.stress, "calm");\nassert.equal(p3PreEntryRoute.signals.some((signal) => signal.id === "p3_power"), false);\n\nconst p3MissingPower = deriveNarrativeUrgency({`,
        "route_select_pre_entry_case"
      );
      next = replaceOnce(
        next,
        `  partId: "P3",\n  stats: { ...base.stats, power_router: 0, "p3.sacrifice_load": 0 }\n});\nassert.equal(p3PowerFailure.stress, "critical");`,
        `  partId: "P3",\n  chapterInitialized: true,\n  stats: { ...base.stats, power_router: 0, "p3.sacrifice_load": 0 }\n});\nassert.equal(p3PowerFailure.stress, "critical");`,
        "post_entry_power_case"
      );
      next = replaceOnce(next, "PASS cases=14", "PASS cases=15", "case_count");
      next = replaceOnce(next, "p3-briefing-false-alert=0", "p3-pre-entry-false-alert=0", "log_contract");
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
  schema: "donggrol.apr029.p3_entry_initialization_gate.v4",
  mode: apply ? "apply" : "check",
  applied: apply,
  gate: "flag:<current_chapter_lower>_entry",
  pre_entry_screens: ["chapter_briefing", "route_select", "world_map"],
  targets: prepared.map((item) => ({ path: path.relative(root, item.path).replaceAll(path.sep, "/"), before_bytes: item.beforeBytes.byteLength, before_sha256: item.beforeSha256, after_bytes: item.afterBytes.byteLength, after_sha256: item.afterSha256 }))
}, null, 2));
