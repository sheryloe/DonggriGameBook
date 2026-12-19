import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apply = process.argv.includes("--apply");

function sha256(bytes) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

function replaceOnce(source, before, after, label) {
  const first = source.indexOf(before);
  if (first < 0 || source.indexOf(before, first + before.length) >= 0) {
    throw new Error(`${label}: expected exactly one source anchor`);
  }
  return `${source.slice(0, first)}${after}${source.slice(first + before.length)}`;
}

const targets = [
  {
    path: path.join(root, "packages", "app-runtime", "src", "store", "gameStore.ts"),
    beforeSha256: "bf63cea43354d125e40ea4acc0006fcc1b985ac55d50d847db5e19e1687ba9f2",
    transform(source) {
      let next = replaceOnce(
        source,
        "          asExtendedRuntime(nextRuntime).fail_state = {\n            source_event_id: sourceEventId,",
        "          const failState: FailStateSnapshot = {\n            source_event_id: sourceEventId,",
        "capture_fail_state"
      );
      next = replaceOnce(
        next,
        "            localWarnings\n          );\n        }\n\n        set({\n          runtime: nextRuntime,",
        "            localWarnings\n          );\n          if (!nextRuntime.chapter_outcome && nextRuntime.current_event_id) {\n            asExtendedRuntime(nextRuntime).fail_state = failState;\n          }\n        }\n\n        set({\n          runtime: nextRuntime,",
        "restore_failure_after_route"
      );
      return next;
    }
  },
  {
    path: path.join(root, "packages", "app-runtime", "src", "narrative", "urgency.ts"),
    beforeSha256: "f7b779ae2020d502b6e50322d3c38c4352d1db364689aa5bd7ff8cf2eeb5a61c",
    transform(source) {
      let next = replaceOnce(
        source,
        "  failState?: unknown;",
        "  failState?: { reason?: \"fail\" | \"setback\" } | null;",
        "typed_fail_state"
      );
      next = replaceOnce(
        next,
        `  if (input.failState) {\n    signals.push({ id: "fail", label: "작전선", value: "붕괴", level: "critical", ratio: 1 });\n  }`,
        `  const failReason = input.failState?.reason;\n  if (failReason === "fail" || failReason === "setback") {\n    signals.push({\n      id: failReason,\n      label: failReason === "setback" ? "후퇴 대가" : "작전 실패",\n      value: failReason === "setback" ? "손실 확정" : "경로 폐쇄",\n      level: "critical",\n      ratio: 1\n    });\n  }`,
        "honest_failure_signal"
      );
      next = replaceOnce(
        next,
        `  if (input.partId === "P3") {`,
        `  if (input.partId === "P3" && input.screen !== "chapter_briefing") {`,
        "suppress_p3_boot_default"
      );
      next = replaceOnce(
        next,
        `  const headline = stress === "combat"`,
        `  const carriedFailureHeadline = lead?.id === "setback"\n    ? "후퇴 비용이 다음 장면까지 남았습니다."\n    : lead?.id === "fail"\n      ? "작전 실패가 다음 선택 경로를 닫았습니다."\n      : null;\n  const headline = carriedFailureHeadline ?? (stress === "combat"`,
        "failure_headline_open"
      );
      next = replaceOnce(
        next,
        `        : "현장 긴박도 안정";\n  const label = stress === "combat"`,
        `        : "현장 긴박도 안정");\n  const label = stress === "combat"`,
        "failure_headline_close"
      );
      return next;
    }
  },
  {
    path: path.join(root, "scripts", "test-apr029-narrative-urgency.ts"),
    beforeSha256: "281d2a33a84e41d012b00fdf9abb0bd92ac4bcde591349398dd34e9204b01f07",
    transform(source) {
      let next = replaceOnce(
        source,
        `const p3MissingPower = deriveNarrativeUrgency({`,
        `const p3BriefingDefaults = deriveNarrativeUrgency({\n  ...base,\n  partId: "P3",\n  screen: "chapter_briefing",\n  stats: { ...base.stats, power_router: 0, "p3.sacrifice_load": 0 }\n});\nassert.equal(p3BriefingDefaults.stress, "calm");\nassert.equal(p3BriefingDefaults.signals.some((signal) => signal.id === "p3_power"), false);\n\nconst p3MissingPower = deriveNarrativeUrgency({`,
        "p3_real_boot_shape"
      );
      next = replaceOnce(
        next,
        `const combat = deriveNarrativeUrgency({ ...base, partId: "P4", screen: "boss_intro", eventType: "boss" });`,
        `const carriedSetback = deriveNarrativeUrgency({ ...base, failState: { reason: "setback" } });\nassert.equal(carriedSetback.stress, "critical");\nassert.equal(carriedSetback.signals[0]?.id, "setback");\nassert.equal(carriedSetback.stage, 2);\n\nconst carriedFailure = deriveNarrativeUrgency({ ...base, failState: { reason: "fail" } });\nassert.equal(carriedFailure.stress, "critical");\nassert.equal(carriedFailure.signals[0]?.id, "fail");\n\nconst combat = deriveNarrativeUrgency({ ...base, partId: "P4", screen: "boss_intro", eventType: "boss" });`,
        "failure_cases"
      );
      next = replaceOnce(
        next,
        "PASS cases=10 fake-countdown=0 synthetic-progress=0",
        "PASS cases=13 fake-countdown=0 synthetic-progress=0 defeat-carry=1 p3-briefing-false-alert=0",
        "case_count"
      );
      return next;
    }
  }
];

const prepared = targets.map((target) => {
  const beforeBytes = fs.readFileSync(target.path);
  const beforeSha256 = sha256(beforeBytes);
  if (beforeSha256 !== target.beforeSha256) {
    throw new Error(`${target.path}: frozen SHA drift ${beforeSha256}`);
  }
  const afterBytes = Buffer.from(target.transform(beforeBytes.toString("utf8")), "utf8");
  return { ...target, beforeBytes, beforeSha256, afterBytes, afterSha256: sha256(afterBytes) };
});

if (apply) {
  for (const item of prepared) fs.writeFileSync(item.path, item.afterBytes);
}

console.log(JSON.stringify({
  schema: "donggrol.apr029.defeat_urgency_lifetime.v1",
  mode: apply ? "apply" : "check",
  applied: apply,
  rules: {
    defeat_state_visible_until_next_choice: true,
    chapter_outcome_does_not_retain_failure: true,
    p3_briefing_default_zero_is_not_failure: true,
    fail_and_setback_copy_distinct: true
  },
  targets: prepared.map((item) => ({
    path: path.relative(root, item.path).replaceAll(path.sep, "/"),
    before_bytes: item.beforeBytes.byteLength,
    before_sha256: item.beforeSha256,
    after_bytes: item.afterBytes.byteLength,
    after_sha256: item.afterSha256
  }))
}, null, 2));
