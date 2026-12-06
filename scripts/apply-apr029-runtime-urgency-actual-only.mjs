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
    path: path.join(root, "packages", "app-runtime", "src", "narrative", "urgency.ts"),
    beforeSha256: "bdbdafd2ace3c9ef24cd2d15583f908ec4a112fd05d85928933a280bef35609a",
    transform(source) {
      let next = replaceOnce(source, "  intensity: number;", "  stage: 0 | 1 | 2 | 3;", "urgency_stage_type");
      next = replaceOnce(
        next,
        `function intensityFor(stress: NarrativeStress, signals: NarrativeUrgencySignal[]): number {
  if (stress === "calm") return 0;
  if (stress === "combat") return 100;
  const maximumRatio = Math.max(...signals.map((signal) => signal.ratio), 0);
  if (stress === "critical") return Math.round(82 + clamp(maximumRatio, 0, 1) * 18);
  return Math.round(48 + clamp(maximumRatio, 0, 1) * 30);
}`,
        `function stageFor(stress: NarrativeStress): 0 | 1 | 2 | 3 {
  if (stress === "combat") return 3;
  if (stress === "critical") return 2;
  if (stress === "warning") return 1;
  return 0;
}`,
        "remove_synthetic_intensity"
      );
      next = replaceOnce(
        next,
        `  if (input.partId === "P3") {
    const power = readNumber(stats, "power_router") ?? 0;
    if (power <= 1) {`,
        `  if (input.partId === "P3") {
    const power = readNumber(stats, "power_router");
    if (power !== null && power <= 1) {`,
        "p3_missing_power"
      );
      next = replaceOnce(next, "  const intensity = intensityFor(stress, signals);", "  const stage = stageFor(stress);", "stage_call");
      next = replaceOnce(next, "  return { stress, label, headline, detail, intensity, signals };", "  return { stress, label, headline, detail, stage, signals };", "stage_return");
      return next;
    }
  },
  {
    path: path.join(root, "packages", "app-runtime", "src", "App.tsx"),
    beforeSha256: "2f49430e575764f17775becda44a83cb73be50085ca38779ee6239547c0695c3",
    transform(source) {
      return replaceOnce(
        source,
        `function NarrativeUrgencyRail({ urgency }: { urgency: NarrativeUrgency }) {
  if (urgency.stress === "calm") return null;

  return (
    <section
      className="narrative-urgency-rail"
      data-level={urgency.stress}
      aria-live="polite"
      aria-label={\`현장 긴박도 \${urgency.label}. \${urgency.detail}\`}
    >
      <div className="narrative-urgency-copy">
        <span className="narrative-urgency-label">{urgency.label}</span>
        <strong>{urgency.headline}</strong>
        <p>{urgency.detail}</p>
      </div>
      <div
        className="narrative-urgency-meter"
        role="progressbar"
        aria-label="현재 현장 압박"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={urgency.intensity}
      >
        <span style={{ width: \`\${urgency.intensity}%\` }} />
      </div>
    </section>
  );
}`,
        `function NarrativeUrgencyRail({ urgency }: { urgency: NarrativeUrgency }) {
  if (urgency.stress === "calm") return null;
  const stages = ["경계", "위험", "교전"] as const;

  return (
    <section className="narrative-urgency-rail" data-level={urgency.stress}>
      <div className="narrative-urgency-copy" role="status" aria-live="polite" aria-atomic="true">
        <span className="narrative-urgency-label">{urgency.label}</span>
        <strong>{urgency.headline}</strong>
        <p>{urgency.detail}</p>
      </div>
      <div className="narrative-urgency-meter" aria-hidden="true">
        {stages.map((stage, index) => (
          <span key={stage} className={index < urgency.stage ? "is-active" : ""} />
        ))}
      </div>
    </section>
  );
}`,
        "actual_only_urgency_markup"
      );
    }
  },
  {
    path: path.join(root, "packages", "app-runtime", "src", "styles", "index.css"),
    beforeSha256: "c483fa561ab9a64975deba0fa14e45e4fce1bf4be20f74df959f5aa39125081b",
    transform(source) {
      let next = replaceOnce(source, "  grid-template-columns: minmax(0, 1fr) minmax(92px, 18%);", "  grid-template-columns: minmax(0, 1fr) 76px;", "compact_grid");
      next = replaceOnce(
        next,
        `  margin: 0;
  color: var(--text-secondary);
  font-size: 12px;`,
        `  margin: 0;
  overflow: hidden;
  color: var(--text-secondary);
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;`,
        "compact_actual_detail"
      );
      next = replaceOnce(
        next,
        `.narrative-urgency-meter {
  position: relative;
  z-index: 1;
  height: 8px;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.38);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
}

.narrative-urgency-meter span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--warning), #ffd695);
  transition: width 220ms ease;
}

.narrative-urgency-rail[data-level="critical"] .narrative-urgency-meter span,
.narrative-urgency-rail[data-level="combat"] .narrative-urgency-meter span {
  background: linear-gradient(90deg, var(--danger), #ffb08f);
}`,
        `.narrative-urgency-meter {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
  height: 8px;
}

.narrative-urgency-meter span {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  transition: background 180ms ease, transform 180ms ease;
}

.narrative-urgency-meter span.is-active {
  background: linear-gradient(90deg, var(--warning), #ffd695);
  transform: translateY(-1px);
}

.narrative-urgency-rail[data-level="critical"] .narrative-urgency-meter span.is-active,
.narrative-urgency-rail[data-level="combat"] .narrative-urgency-meter span.is-active {
  background: linear-gradient(90deg, var(--danger), #ffb08f);
}`,
        "stage_meter"
      );
      next = replaceOnce(
        next,
        `@media (max-width: 520px) {
  .narrative-urgency-rail {
    grid-template-columns: 1fr;
    gap: 9px;
  }
}`,
        `@media (max-width: 520px) {
  .narrative-urgency-rail {
    grid-template-columns: minmax(0, 1fr) 66px;
    gap: 8px;
    margin-top: 10px;
    padding: 10px 11px;
  }

  .narrative-urgency-copy strong {
    font-size: 13px;
  }

  .narrative-urgency-copy p {
    font-size: 11px;
  }
}`,
        "mobile_density"
      );
      return next;
    }
  },
  {
    path: path.join(root, "scripts", "test-apr029-narrative-urgency.ts"),
    beforeSha256: "427ca6e9c2c4b1d9c7e589bd4969518964957721eee4e064ab75bc64814be091",
    transform(source) {
      let next = replaceOnce(source, "assert.equal(calm.intensity, 0);", "assert.equal(calm.stage, 0);", "calm_stage");
      next = replaceOnce(source.includes("assert.ok(p2Critical.intensity >= 82);") ? next : source, "assert.ok(p2Critical.intensity >= 82);", "assert.equal(p2Critical.stage, 2);", "critical_stage");
      next = replaceOnce(next, "assert.equal(combat.intensity, 100);", "assert.equal(combat.stage, 3);", "combat_stage");
      next = replaceOnce(
        next,
        `const p3PowerFailure = deriveNarrativeUrgency({`,
        `const p3MissingPower = deriveNarrativeUrgency({
  ...base,
  partId: "P3",
  stats: { ...base.stats }
});
assert.equal(p3MissingPower.stress, "calm");
assert.equal(p3MissingPower.signals.some((signal) => signal.id === "p3_power"), false);

const p3PowerFailure = deriveNarrativeUrgency({`,
        "missing_power_test"
      );
      next = replaceOnce(
        next,
        `assert.match(lowHp.detail, /생존력 30%/u);

console.log("[apr029-narrative-urgency] PASS cases=9 fake-countdown=0 actual-state-signals=P1/P2/P3/P4");`,
        `assert.match(lowHp.detail, /생존력 30%/u);
assert.equal("intensity" in lowHp, false);

console.log("[apr029-narrative-urgency] PASS cases=10 fake-countdown=0 synthetic-progress=0 actual-state-signals=P1/P2/P3/P4");`,
        "no_synthetic_progress_test"
      );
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
  schema: "donggrol.apr029.runtime_urgency_actual_only.v1",
  mode: apply ? "apply" : "check",
  applied: apply,
  synthetic_progress: false,
  missing_values_create_alerts: false,
  targets: prepared.map((item) => ({
    path: path.relative(root, item.path).replaceAll(path.sep, "/"),
    before_bytes: item.beforeBytes.byteLength,
    before_sha256: item.beforeSha256,
    after_bytes: item.afterBytes.byteLength,
    after_sha256: item.afterSha256
  }))
}, null, 2));
