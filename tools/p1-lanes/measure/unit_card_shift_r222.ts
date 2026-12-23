// r222 (USER-20261128-P1-R222-EVAL-GAPS): same table, reference = the resolver's pick (new one-computation rule). r215: the chapter-5 choice card line (choiceEndingShiftLine) and the briefing line against an independent calculation, for every multi-choice CH05 card and every
// route / strain / Kim Ara (unmet-not-passed, unmet-passed, alive) / evidence / seen combination. Read-only.
// Run from the repo root: npx tsx F:/temp/r215/unit_card_shift_after.ts > F:/temp/r215/out/unit_card_shift_after.json
import fs from "node:fs";
const store: Record<string, string> = {};
async function main() {
(globalThis as any).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } };
const R = "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook";
const { choiceEndingShiftLine, closestEndingBriefingLine, endingIfEndedNowLine, settledFinalChapterFlags, choiceClosedFlags } = await import(`${R}/apps/part1/src/components/EndingCompass`);
const { checkConditions } = await import(`${R}/apps/part1/src/engine/conditions`);
const { shouldApplyEffect } = await import(`${R}/apps/part1/src/engine/effectConditions`);
const { resolvePart1EndingRule } = await import(`${R}/packages/app-runtime/src/content/part1EndingResolver`);
const { hasCompletePart1Evidence } = await import(`${R}/packages/app-runtime/src/services/campaignHandoff`);
const { routeValueLabel } = await import(`${R}/apps/part1/src/utils/koreanLabels`);
const ch05 = JSON.parse(fs.readFileSync("G:/Donggri_DevDrive/repos/DonggrolGameBook/private/content/data/chapters/ch05.json", "utf8"));
const matrix = ch05.ending_matrix as any[];
const TITLES: Record<string, string> = Object.fromEntries(matrix.map((r) => [r.ending_id, r.title]));
const cards: Array<{ ev: any; choice: any; id: string; label: string; effects: any[] }> = [];
for (const e of ch05.events) { const ch = e.choices ?? []; if (ch.length < 2) continue; for (const c of ch) cards.push({ ev: e, choice: c, id: c.choice_id, label: c.label, effects: c.effects ?? [] }); }
const mkState = (stats: any, flags: any) => ({ stats, flags: { ...flags, part1_evidence_bundle_complete: hasCompletePart1Evidence(flags) }, inventory: [], completedEvents: [], currentEventId: null, currentChapterId: "CH05" }) as any;
const metOf = (rule: any, stats: any, flags: any) => (rule.conditions ?? []).filter((c: string) => checkConditions([String(c)], mkState(stats, flags))).length;
const resolved = (stats: any, flags: any): string => { const st = mkState(stats, flags); const r: any = resolvePart1EndingRule(matrix, (c: string) => checkConditions([c], st)); return r.rule.ending_id; };
// r269 (check M1, Fable check recommendation): the forecast leaves a chapter 5 flag condition out of every rule until its scene is passed, then runs the same resolver. Written here from the rule, not from EndingCompass.
const forecastResolved = (stats: any, flags: any, settledIndep: boolean): string => { const st = mkState(stats, flags); const open = matrix.map((r) => ({ ...r, conditions: r.conditions.filter((c: string) => !/ch05_/u.test(c) || settledIndep) })).filter((r) => r.conditions.length > 0); const r: any = resolvePart1EndingRule(open, (c: string) => checkConditions([c], st)); return r.rule.ending_id; };
const applyEngine = (effects: any[], stats: any, flags: any) => {
  const s = { ...stats }, f = { ...flags };
  for (const ef of effects) {
    if (!shouldApplyEffect(ef, { stats: s, flags: f, inventory: [] } as any)) continue;
    const t = String(ef.target ?? "");
    if (ef.op === "set_value" || ef.op === "set_route") s[t] = ef.value;
    else if (ef.op === "add_stat") s[t] = Number(s[t] ?? 0) + Number(ef.value ?? 0);
    else if (ef.op === "set_flag") f[t.replace(/^flag:/u, "")] = ef.value === undefined ? true : Boolean(ef.value);
    else if (ef.op === "clear_flag") f[t.replace(/^flag:/u, "")] = false;
  }
  return { s, f };
};
// independent "this card can never set flag X while a sibling can"
const siblingOnlyFlags = (c: { ev: any; choice: any }, stats: any, flags: any): Set<string> => {
  const out = new Set<string>();
  if (c.ev.repeatable) return out;
  const setsOf = (effects: any[]) => effects.filter((ef) => ef.op === "set_flag" && (ef.value === undefined || ef.value) && shouldApplyEffect(ef, { stats, flags, inventory: [] } as any)).map((ef) => String(ef.target).replace(/^flag:/u, ""));
  const own = new Set([...setsOf(c.choice.effects ?? []), ...setsOf(c.ev.on_enter_effects ?? []), ...setsOf(c.ev.on_complete_effects ?? [])]);
  for (const sib of c.ev.choices) { if (sib.choice_id === c.choice.choice_id) continue; for (const n of setsOf(sib.effects ?? [])) if (!own.has(n)) out.add(n); }
  return out;
};
const dom = { truth: ["truth", "silence", null], control: ["lock", "bypass", null], compassion: ["rescue", "pragmatic", null], underworld: ["clean", "forge", "force", null], strain: [0, 5, 6, 7, 15], ara: ["open", "waited", "alive"], hidden: [false, true] };
const out: any = { cards: cards.length, states: 0, lines: 0, silent: 0, textKinds: {} as Record<string, number>, verdictWrongCount: 0, verdictWrong: [] as any[], silentWrongCount: 0, referenceDiffersFromBriefing: 0, referenceDiffersSamples: [] as any[], referenceDiffersFromIndependent: 0, lintHits: 0, lintSamples: [] as any[], strainRefRed: 0, nullLines: 0, endedNowWrong: 0, endedNowSamples: [] as any[], endedNowKinds: {} as Record<string, number>, araCardKinds: {} as Record<string, number>, briefingSamples: [] as string[] };
const briefName = (line: string | null) => line ? (/결말: (.*?) · 조건/u.exec(line)?.[1] ?? line) : null;
for (const seenAll of [false, true]) {
  store["donggri-part1-endings-seen-v1"] = JSON.stringify(seenAll ? matrix.map((r) => r.ending_id) : []);
  for (const truth of dom.truth) for (const control of dom.control) for (const compassion of dom.compassion) for (const underworld of dom.underworld) for (const strain of dom.strain) for (const ara of dom.ara) for (const hidden of dom.hidden) {
    const stats: any = { "route.strain": strain }; if (truth) stats["route.truth"] = truth; if (control) stats["route.control"] = control; if (compassion) stats["route.compassion"] = compassion; if (underworld) stats["route.underworld"] = underworld;
    const flags: any = {}; if (ara === "alive") flags.ch05_kim_ara_alive = true; if (hidden) flags.part1_hidden_evidence_ch05 = true;
    const completed = ara === "open" ? [] : ["EV_CH05_KIM_ARA"];
    out.states += 1;
    const settled = settledFinalChapterFlags(matrix, ch05.events, completed, flags);
    const brief = closestEndingBriefingLine(matrix, stats, flags, [], settled);
    // r222 independent reference: the ending the result screen would pick now (resolver only; no EndingCompass code), with the same "ch05 flag counts only when settled" decidable rule for the displayed count.
    const settledIndep = ara !== "open";
    // r269: the reference is the forecast pick (undecided chapter 5 conditions left out), no longer the whole-record pick.
    const endNowRule = matrix.find((r) => r.ending_id === forecastResolved(stats, flags, settledIndep));
    out.forecastNames ??= {}; if (ara === "open" && !seenAll) out.forecastNames[endNowRule.title] = (out.forecastNames[endNowRule.title] ?? 0) + 1;
    let best: any = null;
    { const r = endNowRule; const decidable = r.conditions.filter((c: string) => !/ch05_/u.test(c) || settledIndep); if (decidable.length > 0) best = { r, m: decidable.filter((c: string) => checkConditions([String(c)], mkState(stats, flags))).length, t: decidable.length }; }
    const endNow = resolved(stats, flags);
    // "이대로 끝나면" against the resolver
    const nowLine = endingIfEndedNowLine(matrix, stats, flags, [], settled);
    const wantNow = TITLES[endNow];
    const nowKind = nowLine ? nowLine.replace(/「.*?」/u, "「T」").replace(/[가-힣 ·]+ 쪽 결말/u, "쪽 결말") : "null";
    out.endedNowKinds[nowKind] = (out.endedNowKinds[nowKind] ?? 0) + 1;
    // r268/r269: the pointed ending carries its title whether or not this browser has seen it; before the rescue scene the line says so (r269).
    if (!nowLine || !nowLine.includes(`「${wantNow}」`) || nowLine.includes("김아라 구조 장면 전 기준") !== (ara === "open")) { out.endedNowWrong += 1; if (out.endedNowSamples.length < 6) out.endedNowSamples.push({ stats, flags, nowLine, wantNow }); }
    // r269 (check M2): a pointed name carries the route words of met conditions only.
    for (const line of [brief, nowLine]) { const words = /([가-힣 ·]+) 쪽 결말/u.exec(line ?? "")?.[1]; if (!words) continue; const st = mkState(stats, flags); const held = new Set<string>(); for (const c of matrix.flatMap((r) => r.conditions)) { const m = /^route\.([a-z_]+)=([a-z_]+)$/u.exec(String(c)); if (m && checkConditions([String(c)], st)) held.add(m[2]); } const heldLabels = new Set([...held].map((v) => routeValueLabel(v))); for (const word of words.split(" · ").map((w) => w.trim())) if (word !== "누적 부담" && !heldLabels.has(word)) { out.unmetWordInName = (out.unmetWordInName ?? 0) + 1; if ((out.unmetWordSamples ??= []).length < 6) out.unmetWordSamples.push({ stats, line }); } }
    if (out.briefingSamples.length < 3 && !seenAll) out.briefingSamples.push(String(brief));
    // r269: before the rescue scene the forecast leaves 김아라 open and 「지금 이대로 끝나면」 does not, so the two are compared only once that scene is passed.
    if (brief && nowLine && ara !== "open") { const bn = briefName(brief); const nn = (/^지금 이대로 끝나면: (.*?)( · 조건을| · 가까운|$)/u.exec(nowLine)?.[1] ?? null)?.replace(/ 결말$/u, "") ?? null; out.briefVsNowChecked = (out.briefVsNowChecked ?? 0) + 1; if (bn !== nn) { out.briefVsNowDiffer = (out.briefVsNowDiffer ?? 0) + 1; if ((out.briefVsNowSamples ??= []).length < 6) out.briefVsNowSamples.push({ stats, flags, ara, brief, nowLine }); } }
    for (const c of cards) {
      const closedFlags = choiceClosedFlags(c.ev, c.choice, stats, flags, []);
      const got = choiceEndingShiftLine(matrix, stats, flags, [], c.effects, { settledFlags: settled, closedFlags });
      if (!got) { out.nullLines += 1; continue; }
      out.lines += 1;
      // reference name the card uses vs the briefing line
      const cardRef = got.endingName;
      if (briefName(brief) !== cardRef) { out.referenceDiffersFromBriefing += 1; if (out.referenceDiffersSamples.length < 8) out.referenceDiffersSamples.push({ seenAll, stats, flags, ara, briefing: brief, cardRef }); }
      if (!best) continue;
      const refTitle = TITLES[best.r.ending_id];
      if (!cardRef.endsWith(`「${refTitle}」`)) { out.referenceDiffersFromIndependent += 1; }
      // independent verdict
      const metAllBefore = metOf(best.r, stats, flags);
      const { s, f } = applyEngine(c.effects, stats, flags);
      const metAllAfter = metOf(best.r, s, f);
      const sib = siblingOnlyFlags(c, stats, flags);
      const closes = best.r.conditions.some((cond: string) => !cond.includes("|") && cond.startsWith("flag:") && !checkConditions([cond], mkState(stats, flags)) && sib.has(cond.slice(5)));
      let want: string = closes || metAllAfter < metAllBefore ? "farther" : metAllAfter > metAllBefore ? "closer" : "same";
      const strainRef = best.r.conditions.some((cond: string) => /^route\.strain>=/u.test(cond));
      const wantStyled = strainRef ? "same" : want;
      const wantSilent = want === "same" && !c.effects.length ? true : false; // refined below
      if (got.verdict !== wantStyled) { out.verdictWrongCount += 1; if (out.verdictWrong.length < 12) out.verdictWrong.push({ seenAll, stats, flags, ara, card: c.id, line: got.text, got: got.verdict, want: wantStyled, ref: refTitle }); }
      if (strainRef && got.verdict !== "same") out.strainRefRed += 1;
      if (got.silent) {
        out.silent += 1;
        // a silent card must change nothing the line would name: no route/strain change that applies, no flag condition of the ref changing, distance same
        if (want !== "same") out.silentWrongCount += 1;
      }
      const kind = got.text.replace(/\d+/gu, "N").replace(/\((.*?)\)/u, "(R)");
      out.textKinds[kind] = (out.textKinds[kind] ?? 0) + 1;
      // text lint: no 「X 경로를 X(으)로」 repeats, no 「경로를 바꾸지 않음」, no bare 「누적 부담 +N」
      if (/([가-힣]+) 경로를 \1(으로|로)/u.test(got.text) || got.text.includes("경로를 바꾸지 않음") || /누적 부담 [+-]\d/u.test(got.text) || /에서 멀어짐/u.test(got.text) !== (got.verdict === "farther" || (strainRef && want === "farther"))) { out.lintHits += 1; if (out.lintSamples.length < 8) out.lintSamples.push({ line: got.text, verdict: got.verdict }); }
      if (c.id === "ch05_ara_first" || c.id === "ch05_ara_wait") { const k = `${c.id}|${ara}|ref=${strainRef ? "strain" : refTitle}|${got.silent ? "(silent)" : got.text.replace(/\((.*?)\)/u, "(R)")}|${got.verdict}`; out.araCardKinds[k] = (out.araCardKinds[k] ?? 0) + 1; }
    }
  }
}
console.log(JSON.stringify(out, null, 1));
}
main();
