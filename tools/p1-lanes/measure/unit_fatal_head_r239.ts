// r239 (USER-20261204-P1-R239-RELEASE-STEP1, rubric 8/23): the head of the fatal line names the defeat effects as 「부상 +N」 and 「오염 +K → 감염 위험 +M」.
// For every combat event of CH01~CH05 (each choice that opens it) this lists the defeat effects the event really carries and checks that
//   - an event whose head shows the arrow has no direct 감염 위험 effect among its defeat effects (so +M is the contamination's share and nothing else),
//   - an event with a direct 감염 위험 defeat effect and no contamination is counted (the head does not name it; the rows carry the number),
//   - the head has no bracketed aside and is one of the two forms.
//   cd <repo> && npx tsx tools/p1-lanes/measure/unit_fatal_head_r239.ts [outJson]
import fs from "node:fs";
import { installPart1ContentFetchFixture } from "../../../scripts/lib/part1ContentFetchFixture";
const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => memory.set(k, v), removeItem: (k: string) => memory.delete(k), clear: () => memory.clear(), key: (i: number) => [...memory.keys()][i] ?? null, get length() { return memory.size; } } });
installPart1ContentFetchFixture();
const { contentLoader } = await import("../../../apps/part1/src/loaders/contentLoader");
const R = await import("../../../apps/part1/src/utils/encounterResolver");
const { ENCOUNTER_PATTERNS } = await import("../../../apps/part1/src/utils/encounterPatterns");
await contentLoader.loadAll();
await Promise.all(["CH02", "CH03", "CH04", "CH05"].map((c) => contentLoader.ensureChapter(c)));
const OUT = process.argv[2] ?? "";
const from = { injury: 20, infection: 10, noise: 30, stamina: 80, contamination: 10 };
const limits = { maxInjury: 100, maxInfection: 100, maxNoise: 200, maxStamina: 100 };
const loadout = R.survivalLoadoutBonus([], () => undefined);
const heads: Record<string, number> = {}; let events = 0; let arrowWithDirectInfection = 0; let directInfectionNoContamination = 0; let badForm = 0; const samples: unknown[] = [];
for (const chapterId of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
  for (const event of contentLoader.getChapter(chapterId)!.events as any[]) {
    if (!event.combat) continue;
    events += 1;
    const isBoss = /BOSS/u.test(event.event_id);
    const afterEffects = R.settlementAfterEffects(false, event, undefined) as any[];
    const targets = afterEffects.filter((e) => e.op === "add_stat" || e.op === "sub_stat").map((e) => `${e.op === "sub_stat" ? "-" : "+"}${String(e.target ?? "").replace(/^stat:/u, "")}:${e.value}`);
    const ctx = { chapterId, enemyGroupId: String(event.combat.encounter_table_id), isBoss, isHumanThreat: false, observedBonus: 0, noise: from.noise, pressurePercent: 100, injury: from.injury, infection: from.infection, loadout, stamina: from.stamina, usedPatterns: {} };
    const cards = ENCOUNTER_PATTERNS.filter((p: any) => R.canAffordEncounterPattern(p, from.stamina)).map((p: any) => ({ id: p.id, label: p.label, preview: R.previewEncounterPattern(p, ctx as any) }));
    const line = R.fatalLoseLine({ cards, from, limits, afterEffects, applies: () => true });
    if (!line) continue;
    heads[line.head] = (heads[line.head] ?? 0) + 1;
    const direct = targets.some((t) => /^\+infection:/u.test(t)); const contaminated = targets.some((t) => /^\+contamination:/u.test(t));
    if (/→ 감염 위험/u.test(line.head) && direct) { arrowWithDirectInfection += 1; samples.push({ event: event.event_id, head: line.head, targets }); }
    if (direct && !contaminated) { directInfectionNoContamination += 1; samples.push({ event: event.event_id, head: line.head, targets, note: "direct infection, not in head" }); }
    if (!/^치명이 나오면 이 조우를 잃습니다 · (카드 대가 \+ 패배 효과\([^()]+\)|패배 효과 없음, 카드 대가만)$/u.test(line.head)) { badForm += 1; samples.push({ event: event.event_id, head: line.head, note: "form" }); }
  }
}
const result = { events, heads, arrowWithDirectInfection, directInfectionNoContamination, badForm, samples: samples.slice(0, 8) };
console.log(JSON.stringify(result, null, 1));
if (OUT) fs.writeFileSync(OUT, JSON.stringify(result, null, 1));
const bad = arrowWithDirectInfection + badForm;
console.log(bad === 0 ? "[fatal-head] PASS" : `[fatal-head] FAIL ${bad}`);
process.exit(bad === 0 ? 0 : 1);
