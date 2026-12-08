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

function replacePatternOnce(source, pattern, after, label) {
  const matches = [...source.matchAll(pattern)];
  if (matches.length !== 1) throw new Error(`${label}: expected exactly one pattern anchor`);
  return source.replace(pattern, after);
}

const targets = [
  {
    path: path.join(root, "packages", "app-runtime", "src", "store", "gameStore.ts"),
    beforeSha256: "bf63cea43354d125e40ea4acc0006fcc1b985ac55d50d847db5e19e1687ba9f2",
    transform(source) {
      const eol = source.includes("\r\n") ? "\r\n" : "\n";
      let next = replaceOnce(
        source,
        "          asExtendedRuntime(nextRuntime).fail_state = {",
        "          const failState: FailStateSnapshot = {",
        "capture_fail_state"
      );
      const routeClose = [
        "            localWarnings",
        "          );",
        "        }",
        "",
        "        set({",
        "          runtime: nextRuntime,"
      ].join(eol);
      const restoredClose = [
        "            localWarnings",
        "          );",
        "          if (!nextRuntime.chapter_outcome && nextRuntime.current_event_id) {",
        "            asExtendedRuntime(nextRuntime).fail_state = failState;",
        "          }",
        "        }",
        "",
        "        set({",
        "          runtime: nextRuntime,"
      ].join(eol);
      next = replaceOnce(next, routeClose, restoredClose, "restore_failure_after_route");
      return next;
    }
  },
  {
    path: path.join(root, "packages", "app-runtime", "src", "narrative", "urgency.ts"),
    beforeSha256: "f7b779ae2020d502b6e50322d3c38c4352d1db364689aa5bd7ff8cf2eeb5a61c",
    transform(source) {
      const eol = source.includes("\r\n") ? "\r\n" : "\n";
      let next = replaceOnce(
        source,
        "  failState?: unknown;",
        "  failState?: { reason?: \"fail\" | \"setback\" } | null;",
        "typed_fail_state"
      );
      next = replacePatternOnce(
        next,
        /  if \(input\.failState\) \{\r?\n    signals\.push\(\{ id: "fail", label: "[^"]+", value: "[^"]+", level: "critical", ratio: 1 \}\);\r?\n  \}/gu,
        [
          "  const failReason = input.failState?.reason;",
          "  if (failReason === \"fail\" || failReason === \"setback\") {",
          "    signals.push({",
          "      id: failReason,",
          "      label: failReason === \"setback\" ? \"후퇴 대가\" : \"작전 실패\",",
          "      value: failReason === \"setback\" ? \"손실 확정\" : \"경로 폐쇄\",",
          "      level: \"critical\",",
          "      ratio: 1",
          "    });",
          "  }"
        ].join(eol),
        "honest_failure_signal"
      );
      next = replaceOnce(
        next,
        `  if (input.partId === "P3") {`,
        `  if (input.partId === "P3" && input.screen !== "chapter_briefing") {`,
        "suppress_p3_boot_default"
      );
      next = replaceOnce(next, `  const headline = stress === "combat"`, `  const baseHeadline = stress === "combat"`, "base_headline");
      next = replaceOnce(
        next,
        `  const label = stress === "combat"`,
        [
          `  const headline = lead?.id === "setback"`,
          `    ? "후퇴 비용이 다음 장면까지 남았습니다."`,
          `    : lead?.id === "fail"`,
          `      ? "작전 실패가 다음 선택 경로를 닫았습니다."`,
          `      : baseHeadline;`,
          `  const label = stress === "combat"`
        ].join(eol),
        "failure_specific_headline"
      );
      return next;
    }
  },
  {
    path: path.join(root, "scripts", "test-apr029-narrative-urgency.ts"),
    beforeSha256: "281d2a33a84e41d012b00fdf9abb0bd92ac4bcde591349398dd34e9204b01f07",
    transform(source) {
      const eol = source.includes("\r\n") ? "\r\n" : "\n";
      let next = replaceOnce(
        source,
        `const p3MissingPower = deriveNarrativeUrgency({`,
        [
          `const p3BriefingDefaults = deriveNarrativeUrgency({`,
          `  ...base,`,
          `  partId: "P3",`,
          `  screen: "chapter_briefing",`,
          `  stats: { ...base.stats, power_router: 0, "p3.sacrifice_load": 0 }`,
          `});`,
          `assert.equal(p3BriefingDefaults.stress, "calm");`,
          `assert.equal(p3BriefingDefaults.signals.some((signal) => signal.id === "p3_power"), false);`,
          ``,
          `const p3MissingPower = deriveNarrativeUrgency({`
        ].join(eol),
        "p3_real_boot_shape"
      );
      next = replaceOnce(
        next,
        `const combat = deriveNarrativeUrgency({ ...base, partId: "P4", screen: "boss_intro", eventType: "boss" });`,
        [
          `const carriedSetback = deriveNarrativeUrgency({ ...base, failState: { reason: "setback" } });`,
          `assert.equal(carriedSetback.stress, "critical");`,
          `assert.equal(carriedSetback.signals[0]?.id, "setback");`,
          `assert.equal(carriedSetback.stage, 2);`,
          ``,
          `const carriedFailure = deriveNarrativeUrgency({ ...base, failState: { reason: "fail" } });`,
          `assert.equal(carriedFailure.stress, "critical");`,
          `assert.equal(carriedFailure.signals[0]?.id, "fail");`,
          ``,
          `const combat = deriveNarrativeUrgency({ ...base, partId: "P4", screen: "boss_intro", eventType: "boss" });`
        ].join(eol),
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

if (apply) for (const item of prepared) fs.writeFileSync(item.path, item.afterBytes);

console.log(JSON.stringify({
  schema: "donggrol.apr029.defeat_urgency_lifetime.v2",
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
