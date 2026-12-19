// r195m 행 38 보조: 보스 교전에서 한 판(4장)에 보스 전용(bossProfile) 카드가 몇 장 나오는지 pickEncounterPatterns 로 5000회 뽑아 센다.
// 실행: npx tsx tools/p1-lanes/measure/probe_boss_pool_r195m.mjs <outJson>
import fs from "node:fs";
import { pathToFileURL } from "node:url";
const ROOT = "G:/Donggri_DevDrive/repos/DonggrolGameBook";
const R = await import(pathToFileURL(`${ROOT}/apps/part1/src/utils/encounterResolver.ts`).href);
const P = await import(pathToFileURL(`${ROOT}/apps/part1/src/utils/encounterPatterns.ts`).href);
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
Math.random = mulberry32(195);
const bosses = [["CH01", "YD-06", "EV_CH01_BOSS_BROADCAST", "enc_ch01_boss_broadcast"], ["CH02", "NR-06", "EV_CH02_SLUICE_BOSS", "enc_ch02_boss_gate"], ["CH03", "JS-08", "EV_CH03_BOSS_GARDEN", "enc_ch03_boss_garden"], ["CH04", "MJ-05", "EV_CH04_BOSS_PICKER", "enc_ch04_boss_picker"], ["CH05", "PG-07", "EV_CH05_BOSS_LINES", "enc_ch05_boss_lines"]];
const loadouts = { empty: { weaponChance: 0, armorReduction: 0, utilityChance: 0, medicalChance: 0, labels: [] } };
const out = { patternsWithBossProfile: P.ENCOUNTER_PATTERNS.filter((p) => p.bossProfile).map((p) => ({ id: p.id, profile: p.bossProfile, label: p.label, contextIncludes: p.contextIncludes })), bosses: {} };
for (const [ch, node, ev, table] of bosses) {
  const key = `${ch} ${node} ${ev} ${table}`.toLowerCase();
  const r = { unobserved: {}, observed: {}, ruleLabel: R.bossRuleLabel(ch, table) };
  for (const observed of [false, true]) {
    const hist = {}; const ids = {};
    for (let i = 0; i < 5000; i += 1) {
      const picked = R.pickEncounterPatterns(ch, "encounter", observed, loadouts.empty, key, 0, 0);
      const n = picked.filter((p) => p.bossProfile).length;
      hist[n] = (hist[n] ?? 0) + 1;
      for (const p of picked) if (p.bossProfile) ids[p.id] = (ids[p.id] ?? 0) + 1;
    }
    r[observed ? "observed" : "unobserved"] = { offeringsWithNBossCards: hist, bossCardIds: ids, draws: 5000 };
  }
  out.bosses[ev] = r;
}
fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
console.log(JSON.stringify(out.patternsWithBossProfile.map((p) => p.id + ":" + p.profile)));
for (const [ev, r] of Object.entries(out.bosses)) console.log(ev, "rule=", r.ruleLabel, "| unobserved", JSON.stringify(r.unobserved.offeringsWithNBossCards), "| observed", JSON.stringify(r.observed.offeringsWithNBossCards), JSON.stringify(r.observed.bossCardIds));
