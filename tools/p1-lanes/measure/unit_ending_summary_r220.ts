// r220 (item 7): ending summary + closing scene against the run state. Enumerates the ending-deciding route stats x Kim Ara x evidence x strain,
// asks the real selectPart1Ending for the verdict, and counts sentences that claim something the state contradicts.
// Run from the repo root: npx tsx tools/p1-lanes/measure/unit_ending_summary_r220.ts > <out.json>
import fs from "node:fs";
async function main() {
  const { selectPart1Ending } = await import("file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/apps/part1/src/utils/survival");
  const ch05 = JSON.parse(fs.readFileSync("G:/Donggri_DevDrive/repos/DonggrolGameBook/private/content/data/chapters/ch05.json", "utf8"));
  const matrix = ch05.ending_matrix;
  const out: any = { combos: 0, byEnding: {} as Record<string, number>, contradictions: {} as Record<string, number>, samples: {} as Record<string, any>, distinctTexts: {} as Record<string, number> };
  const texts: Record<string, Set<string>> = {};
  const bump = (k: string, s: any) => { out.contradictions[k] = (out.contradictions[k] ?? 0) + 1; if (!out.samples[k]) out.samples[k] = s; };
  for (const truth of ["truth", "silence"]) for (const compassion of ["rescue", "pragmatic"]) for (const control of ["bypass", "lock"]) for (const underworld of ["forge", "clean"])
    for (const alive of [true, false]) for (const evidence of ["none", "hidden", "complete"]) for (const strain of [2, 9]) {
      const flags: Record<string, boolean> = {};
      if (alive) flags.ch05_kim_ara_alive = true;
      if (evidence === "hidden") flags.part1_hidden_evidence_ch05 = true;
      if (evidence === "complete") for (const n of [1, 2, 3, 4]) flags[`part1_evidence_ch0${n}`] = true;
      const state: any = { stats: { "route.truth": truth, "route.compassion": compassion, "route.control": control, "route.underworld": underworld, "route.strain": strain, injury: 10, infection: 5, contamination: 3 }, flags, failedQuestIds: [], restCount: 1, completedEvents: [] };
      let v: any; try { v = selectPart1Ending(state, matrix); } catch (e) { bump("select_throws", { truth, error: String(e).slice(0, 100) }); continue; }
      out.combos += 1; out.byEnding[v.endingId] = (out.byEnding[v.endingId] ?? 0) + 1;
      (texts[v.endingId] ??= new Set()).add(v.summary + "|" + v.closingScene.join("|"));
      const all = [v.summary, ...v.closingScene].join(" ");
      const key = { ending: v.endingId, truth, compassion, control, underworld, alive, evidence, strain };
      const evidenceAny = evidence !== "none";
      const claimsNoRescue = /구조도 .*흩어|구조를 둘 다 지킬 수는|구하지 못했다|김아라를 (잃|놓)/u.test(all);
      const claimsNoRecord = /증거도 재 속에|기록과 구조를 둘 다 지킬 수는|기록을 (다 |끝내 )?(챙기지 못|지키지 못)/u.test(all);
      const claimsRecordKept = /기록도 지켰|기록과 사람을 함께 살렸|기록과 증거를 모두|숨은 기록과 증거를 끝까지|증거를 지켰|증거는 지켰/u.test(all);
      const claimsAraAlive = /김아라는 (자신을 구한|지켜 낸|서지훈 곁)/u.test(all) || /김아라를 구해/u.test(all) || /김아라도 증거도/u.test(all);
      if (alive && claimsNoRescue) bump("says_rescue_lost_but_ara_alive", { ...key, summary: v.summary });
      if (evidence !== "none" && claimsNoRecord) bump("says_record_lost_but_evidence_complete", { ...key, summary: v.summary });
      if (!evidenceAny && claimsRecordKept && v.endingId !== "P1_END_MIRROR_WITNESS") bump("says_record_kept_without_evidence", { ...key, summary: v.summary });
      if (!alive && claimsAraAlive) bump("says_ara_alive_but_lost", { ...key, summary: v.summary });
      if (v.endingId === "P1_END_ASHEN_ESCAPE" && alive && !evidenceAny && /증거도 재 속에/.test(all) === false && /구하지 못/.test(all)) bump("ashen_alive_variant_says_not_rescued", key);
    }
  for (const [k, s] of Object.entries(texts)) out.distinctTexts[k] = s.size;
  console.log(JSON.stringify(out, null, 1));
}
main();
