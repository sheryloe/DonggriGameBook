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
    path: path.join(root, "packages", "app-runtime", "src", "App.tsx"),
    beforeSha256: "9d1cac4ba8b0aeb3ad7183bc1c0463dc9266988115c26f688ca7bc02a4d6aade",
    transform(source) {
      let next = replaceOnce(
        source,
        'import { resolveItemIconCandidates } from "./loaders/assetResolver";',
        'import { resolveItemIconCandidates } from "./loaders/assetResolver";\nimport { deriveNarrativeUrgency, type NarrativeUrgency } from "./narrative/urgency";',
        "urgency_import"
      );
      next = replaceOnce(
        next,
        'type NarrativeStress = "calm" | "warning" | "critical" | "combat";\n',
        "",
        "legacy_stress_type"
      );
      next = replaceOnce(
        next,
        `function deriveNarrativeStress(runtime: RuntimeSnapshot): NarrativeStress {
  if (runtime.battle_state.status === "active") {
    return "combat";
  }

  if (runtime.fail_state) {
    return "critical";
  }

  const noise = Number(runtime.stats.noise ?? 0);
  const contamination = Number(runtime.stats.contamination ?? 0);

  if (noise >= 12 || contamination >= 10) {
    return "critical";
  }

  if (noise >= 8 || contamination >= 6) {
    return "warning";
  }

  return "calm";
}`,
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
        "stress_resolver"
      );
      next = replaceOnce(
        next,
        "  const narrativeStress = deriveNarrativeStress(runtime);",
        `  const narrativeUrgency = deriveNarrativeUrgency({
    partId: CURRENT_PART_ID,
    stats: runtime.stats,
    battleStatus: runtime.battle_state.status,
    failState: runtime.fail_state,
    screen: runtime.ui_screen,
    eventType: currentEvent?.event_type,
    authoredBlackout: currentEvent?.presentation.widget_overrides?.includes("toss_ad_blackout") === true
  });
  const narrativeStress = narrativeUrgency.stress;`,
        "stress_call"
      );
      next = replaceOnce(
        next,
        '            <p className="dash-muted">{routeSummary}</p>\n            <div className="choice-actions">',
        '            <p className="dash-muted">{routeSummary}</p>\n            <NarrativeUrgencyRail urgency={narrativeUrgency} />\n            <div className="choice-actions">',
        "urgency_markup"
      );
      return next;
    }
  },
  {
    path: path.join(root, "packages", "app-runtime", "src", "styles", "index.css"),
    beforeSha256: "50a2582ecdb556518a23c16025d2b43f5f70d95376f23865635f565df3920b93",
    transform(source) {
      let next = replaceOnce(
        source,
        "@keyframes narrative-breathe {",
        `.narrative-urgency-rail {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(92px, 18%);
  gap: 14px;
  align-items: center;
  margin-top: 14px;
  padding: 13px 15px;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--warning) 44%, var(--panel-line));
  border-radius: 16px;
  background: linear-gradient(110deg, rgba(74, 50, 24, 0.78), rgba(18, 24, 24, 0.9));
}

.narrative-urgency-rail::before {
  position: absolute;
  inset: 0 auto 0 -28%;
  width: 28%;
  content: "";
  pointer-events: none;
  background: linear-gradient(90deg, transparent, rgba(255, 226, 168, 0.13), transparent);
  animation: urgency-scan 2.8s ease-in-out infinite;
}

.narrative-urgency-rail[data-level="critical"],
.narrative-urgency-rail[data-level="combat"] {
  border-color: color-mix(in srgb, var(--danger) 68%, var(--panel-line));
  background: linear-gradient(110deg, rgba(91, 30, 28, 0.88), rgba(18, 21, 24, 0.94));
  box-shadow: 0 12px 34px rgba(48, 5, 5, 0.3);
}

.narrative-urgency-copy {
  position: relative;
  z-index: 1;
  display: grid;
  gap: 3px;
  min-width: 0;
}

.narrative-urgency-copy strong,
.narrative-urgency-copy p {
  overflow-wrap: anywhere;
}

.narrative-urgency-copy p {
  margin: 0;
  color: var(--text-secondary);
  font-size: 12px;
}

.narrative-urgency-label {
  color: var(--warning);
  font-size: 11px;
  font-weight: 900;
  letter-spacing: 0.12em;
}

.narrative-urgency-rail[data-level="critical"] .narrative-urgency-label,
.narrative-urgency-rail[data-level="combat"] .narrative-urgency-label {
  color: color-mix(in srgb, var(--danger) 48%, #ffffff);
}

.narrative-urgency-meter {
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
}

.runtime-shell[data-stress="critical"] .choice-card:not(:disabled),
.runtime-shell[data-stress="combat"] .choice-card:not(:disabled) {
  border-left-color: color-mix(in srgb, var(--danger) 72%, var(--panel-line));
}

@keyframes urgency-scan {
  0%,
  28% {
    transform: translateX(0);
    opacity: 0;
  }
  45% {
    opacity: 1;
  }
  72%,
  100% {
    transform: translateX(460%);
    opacity: 0;
  }
}

@keyframes narrative-breathe {`,
        "urgency_styles"
      );
      next = replaceOnce(
        next,
        "@media (prefers-reduced-motion: reduce) {\n  .scene-block-dialogue,",
        `@media (max-width: 520px) {
  .narrative-urgency-rail {
    grid-template-columns: 1fr;
    gap: 9px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .narrative-urgency-rail::before {
    animation: none !important;
  }

  .narrative-urgency-meter span,
  .scene-block-dialogue,`,
        "urgency_reduced_motion"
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
  const afterText = target.transform(beforeBytes.toString("utf8"));
  const afterBytes = Buffer.from(afterText, "utf8");
  return { ...target, beforeBytes, beforeSha256, afterBytes, afterSha256: sha256(afterBytes) };
});

if (apply) {
  for (const item of prepared) fs.writeFileSync(item.path, item.afterBytes);
}

console.log(JSON.stringify({
  schema: "donggrol.apr029.runtime_urgency_surface_apply.v1",
  mode: apply ? "apply" : "check",
  applied: apply,
  fake_countdown_added: false,
  targets: prepared.map((item) => ({
    path: path.relative(root, item.path).replaceAll(path.sep, "/"),
    before_bytes: item.beforeBytes.byteLength,
    before_sha256: item.beforeSha256,
    after_bytes: item.afterBytes.byteLength,
    after_sha256: item.afterSha256
  }))
}, null, 2));
