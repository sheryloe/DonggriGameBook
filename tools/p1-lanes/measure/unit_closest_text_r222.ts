// r222: text check of the closest-ending variants over the 512 paths (summary / human cost / first relationship / carry question / coda beats vs the record's truth and evidence).
// r221: explore / verify the fallback rule of the ending selector on the 512 semantic paths of the distribution authority.
//   npx tsx tools/p1-lanes/measure/unit_ending_fallback_r221.ts [--rule=<name>] [--detail]
// Prints the distribution (count, default count) per candidate rule. The rule named `shipped` calls the real resolver in packages/app-runtime.
import fs from "node:fs";
import { checkConditions } from "../../../apps/part1/src/engine/conditions";
import { selectPart1Ending } from "../../../apps/part1/src/utils/survival";
import { getPart1EndingCoda } from "../../../apps/part1/src/content/part1EndingCoda";

const ROOT = "G:/Donggri_DevDrive/repos/DonggrolGameBook";
const authority = JSON.parse(fs.readFileSync(`${ROOT}/docs/ops/PART1_SEMANTIC_PATH_DISTRIBUTION_AUTHORITY.json`, "utf8"));
const ch05 = JSON.parse(fs.readFileSync(`${ROOT}/private/content/data/chapters/ch05.json`, "utf8"));
const matrix = ch05.ending_matrix as Array<{ ending_id: string; priority: number; conditions: string[] }>;
const axes = authority.canonicalization.axes as Array<{ key: string; domain: Array<string | boolean> }>;
const detail = process.argv.includes("--detail");
const only = process.argv.find((a) => a.startsWith("--rule="))?.split("=")[1] ?? null;

const states: Array<{ values: Record<string, string | boolean>; state: any }> = [];
function walk(i: number, values: Record<string, string | boolean>) {
  if (i < axes.length) { for (const v of axes[i].domain) walk(i + 1, { ...values, [axes[i].key]: v }); return; }
  states.push({
    values, state: {
      stats: { injury: 0, infection: 0, contamination: 0, "route.strain": values["route.strain_bucket"] === "gte7" ? 7 : 6, "route.truth": values["route.truth"], "route.compassion": values["route.compassion"], "route.control": values["route.control"], "route.underworld": values["route.underworld"] },
      flags: { part1_evidence_bundle_complete: values.part1_evidence_bundle_complete, part1_hidden_evidence_ch05: values.part1_hidden_evidence_ch05, ch05_kim_ara_alive: values.ch05_kim_ara_alive, ch05_data_first: values.ch05_data_first },
      inventory: [], completedEvents: [], failedQuestIds: [], restCount: 0,
    },
  });
}
walk(0, {});


const checks: Record<string, number> = {};
const bump = (k: string) => { checks[k] = (checks[k] ?? 0) + 1; };
const samples: Record<string, any> = {};
for (const row of states) {
  const st = { ...row.state, failedQuestIds: [], restCount: 0, completedEvents: [] };
  const v = selectPart1Ending(st as any, matrix as any);
  const text = [v.summary, ...v.closingScene].join(" ");
  const truth = st.stats["route.truth"];
  const key = `${v.endingId.replace("P1_END_", "")}|${v.basis}|truth=${truth}`;
  bump(key);
  if (v.basis === "closest") {
    if (v.endingId === "P1_END_MIRROR_WITNESS" && truth !== "truth") { if (/증언|공개|들고 나왔/u.test(text)) bump("MIRROR_NO_TRUTH_STILL_SAYS_TESTIMONY"); else bump("mirror_no_truth_ok"); const coda = getPart1EndingCoda(v.endingId, { truthUndisclosed: true })!; if (/증언을 바깥으로/u.test(coda.beats.join(" "))) bump("MIRROR_CODA_STILL_SAYS_TESTIMONY"); }
    if (v.endingId === "P1_END_CONTROLLED_PASSAGE" && truth === "truth") { if (/일부만 남긴/u.test(text)) bump("CONTROLLED_TRUTH_STILL_SAYS_PARTIAL"); else bump("controlled_truth_ok"); }
    if (v.endingId === "P1_END_SMUGGLER_TIDE" && truth === "truth") { if (/공식 기록도, 공동체의 신뢰도 거의 다 잃었다/u.test(text)) bump("SMUGGLER_TRUTH_KEEPS_AUTHORED_SUMMARY"); else bump("smuggler_truth_ok"); }
    samples[key] = { summary: v.summary, closing0: v.closingScene[0], closing1: v.closingScene[1], carry: v.closingScene.at(-1), note: v.closestNote };
  }
  if (v.basis === "conditions" && v.endingId === "P1_END_MIRROR_WITNESS") { if (/진실은 바깥에 알리지/u.test(text)) bump("MIRROR_CONDITIONS_USES_VARIANT"); }
}
const baseline = getPart1EndingCoda("P1_END_MIRROR_WITNESS")!; bump("coda_default_mirror_beat3_has_testimony=" + /증언을 바깥으로/u.test(baseline.beats[2]));
const ha = ["P1_END_MIRROR_WITNESS", "P1_END_SIGNAL_KEEPERS", "P1_END_SMUGGLER_TIDE", "P1_END_CONTROLLED_PASSAGE", "P1_END_ASHEN_ESCAPE"].map((id) => ({ id, fourthBeat: getPart1EndingCoda(id)!.beats[3] }));
console.log(JSON.stringify({ paths: states.length, checks, haHang: ha.filter((x) => /하항/u.test(x.fourthBeat)).length, fourthBeats: ha, samples }, null, 1));
