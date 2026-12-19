import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const mode = process.argv.find((value) => value.startsWith("--self-test-")) ?? "normal";
const registry = JSON.parse(readFileSync(resolve(ROOT, "private/content/data/npc.registry.json"), "utf8"));
let canonical = readFileSync(resolve(ROOT, "packages/app-runtime/src/content/canonical.ts"), "utf8");
let relation = readFileSync(resolve(ROOT, "apps/part1/src/utils/relationshipLedger.ts"), "utf8");
let bible = readFileSync(resolve(ROOT, "private/story/concept_arc_01_05/NPC_BIBLE_01_05.md"), "utf8");

if (mode === "--self-test-merge") canonical = canonical.replace('canonical_id: "npc_han_yeji"', 'canonical_id: "npc_support_writer"');
if (mode === "--self-test-text-only") canonical = canonical.replace('canonical_id: "npc_oh_taesik"', 'canonical_id: "text_only_oh_taesik"');
if (mode === "--self-test-name") relation = relation.replace('label: "류세온"', 'label: "류선"');
if (mode === "--self-test-baek") bible = bible.replace("CH02에서 구금 또는 추방으로 물리적 역할이 끝나며", "반복적으로 도망치며");

const failures = [];
const p1 = registry.npcs.filter((npc) => /^CH0[1-5]$/u.test(npc.first_chapter));
const expectedIds = [
  "npc_ahn_bogyeong", "npc_baek_dohyeong", "npc_han_somyeong", "npc_han_yeji", "npc_jung_noah",
  "npc_kim_ara", "npc_oh_taesik", "npc_ryu_seon", "npc_seo_jinseo", "npc_support_writer", "npc_yoon_haein",
];
const observedIds = p1.map((npc) => npc.npc_id).sort();
if (JSON.stringify(observedIds) !== JSON.stringify(expectedIds)) failures.push("p1_registry_population_drift");
const checks = [
  [canonical.includes('source_name: "한예지"') && canonical.includes('canonical_id: "npc_han_yeji"'), "han_yeji_authority_missing"],
  [canonical.includes('source_name: "강민재"') && canonical.includes('canonical_id: "npc_support_writer"'), "kang_minjae_authority_missing"],
  [canonical.includes('source_name: "오태식"') && canonical.includes('canonical_id: "npc_oh_taesik"') && !canonical.includes('canonical_id: "text_only_oh_taesik"'), "oh_taesik_authority_drift"],
  [relation.includes('{ key: "trust.npc_ryu_seon", kind: "trust", label: "류세온"'), "ryu_seon_display_drift"],
  [bible.includes("CH02에서 구금 또는 추방으로 물리적 역할이 끝나며") && !bible.includes("반복적으로 도망치는 소형 빌런"), "baek_physical_closure_drift"],
];
for (const [pass, failure] of checks) if (!pass) failures.push(failure);
const selfTest = mode !== "normal";
const pass = selfTest ? failures.length > 0 : failures.length === 0;
console.log(JSON.stringify({
  schema: "donggrol.p1_canon_authority_audit.v1",
  mode,
  pass,
  expected_rejected: selfTest,
  p1_registry_population: p1.length,
  core_cast: 10,
  supporting_cast: 1,
  failures,
}, null, 2));
process.exitCode = pass ? 0 : 1;
