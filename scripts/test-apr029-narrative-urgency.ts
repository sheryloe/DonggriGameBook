import assert from "node:assert/strict";
import { deriveNarrativeUrgency, type NarrativeUrgencyInput } from "../packages/app-runtime/src/narrative/urgency";

const base: NarrativeUrgencyInput = {
  partId: "P1",
  stats: { hp: 100, max_hp: 100, noise: 0, contamination: 0 },
  battleStatus: "idle",
  failState: null,
  screen: "event_dialogue",
  eventType: "choice",
  authoredBlackout: false
};

const calm = deriveNarrativeUrgency(base);
assert.equal(calm.stress, "calm");
assert.equal(calm.stage, 0);

const p2Warning = deriveNarrativeUrgency({
  ...base,
  partId: "P2",
  stats: { ...base.stats, queue_pressure: 1, flood_pressure: 1, pursuit_meter: 0 }
});
assert.equal(p2Warning.stress, "warning");
assert.match(p2Warning.detail, /관문 압력 3/u);

const p2Critical = deriveNarrativeUrgency({
  ...base,
  partId: "P2",
  stats: { ...base.stats, queue_pressure: 3, flood_pressure: 2, pursuit_meter: 1 }
});
assert.equal(p2Critical.stress, "critical");
assert.equal(p2Critical.stage, 2);
assert.equal(p2Critical.signals.find((signal) => signal.id === "p2_gate_pressure")?.value.startsWith("9"), true);

const p3BriefingDefaults = deriveNarrativeUrgency({
  ...base,
  partId: "P3",
  screen: "chapter_briefing",
  chapterInitialized: false,
  stats: { ...base.stats, power_router: 0, "p3.sacrifice_load": 0 }
});
assert.equal(p3BriefingDefaults.stress, "calm");
assert.equal(p3BriefingDefaults.signals.some((signal) => signal.id === "p3_power"), false);

const p3PreEntryRoute = deriveNarrativeUrgency({
  ...base,
  partId: "P3",
  screen: "route_select",
  chapterInitialized: false,
  stats: { ...base.stats, power_router: 0 }
});
assert.equal(p3PreEntryRoute.stress, "calm");
assert.equal(p3PreEntryRoute.signals.some((signal) => signal.id === "p3_power"), false);

const p3MissingPower = deriveNarrativeUrgency({
  ...base,
  partId: "P3",
  stats: { ...base.stats }
});
assert.equal(p3MissingPower.stress, "calm");
assert.equal(p3MissingPower.signals.some((signal) => signal.id === "p3_power"), false);

const p3PowerFailure = deriveNarrativeUrgency({
  ...base,
  partId: "P3",
  chapterInitialized: true,
  stats: { ...base.stats, power_router: 0, "p3.sacrifice_load": 0 }
});
assert.equal(p3PowerFailure.stress, "critical");
assert.match(p3PowerFailure.headline, /현장 전력/u);

const p3Sacrifice = deriveNarrativeUrgency({
  ...base,
  partId: "P3",
  stats: { ...base.stats, power_router: 2, "p3.sacrifice_load": 1 }
});
assert.equal(p3Sacrifice.stress, "warning");
assert.match(p3Sacrifice.detail, /희생 부담 1/u);

const p4Capacity = deriveNarrativeUrgency({
  ...base,
  partId: "P4",
  stats: { ...base.stats, capacity_pressure: 5 }
});
assert.equal(p4Capacity.stress, "critical");
assert.match(p4Capacity.headline, /수용 압박/u);

const carriedSetback = deriveNarrativeUrgency({ ...base, failState: { reason: "setback" } });
assert.equal(carriedSetback.stress, "critical");
assert.equal(carriedSetback.signals[0]?.id, "setback");
assert.equal(carriedSetback.stage, 2);

const carriedFailure = deriveNarrativeUrgency({ ...base, failState: { reason: "fail" } });
assert.equal(carriedFailure.stress, "critical");
assert.equal(carriedFailure.signals[0]?.id, "fail");

const combatAndFailure = deriveNarrativeUrgency({ ...base, battleStatus: "active", failState: { reason: "fail" } });
assert.equal(combatAndFailure.stress, "combat");
assert.equal(combatAndFailure.stage, 3);
assert.equal(combatAndFailure.signals.some((signal) => signal.id === "fail"), true);

const combat = deriveNarrativeUrgency({ ...base, partId: "P4", screen: "boss_intro", eventType: "boss" });
assert.equal(combat.stress, "combat");
assert.equal(combat.stage, 3);

const authoredPressure = deriveNarrativeUrgency({ ...base, partId: "P2", authoredBlackout: true });
assert.equal(authoredPressure.stress, "warning");
assert.doesNotMatch(authoredPressure.headline, /초|countdown|타이머/iu);

const lowHp = deriveNarrativeUrgency({ ...base, stats: { hp: 30, max_hp: 100 } });
assert.equal(lowHp.stress, "critical");
assert.match(lowHp.detail, /생존력 30%/u);
assert.equal("intensity" in lowHp, false);

console.log("[apr029-narrative-urgency] PASS cases=15 fake-countdown=0 synthetic-progress=0 defeat-carry=1 p3-pre-entry-false-alert=0 actual-state-signals=P1/P2/P3/P4");
