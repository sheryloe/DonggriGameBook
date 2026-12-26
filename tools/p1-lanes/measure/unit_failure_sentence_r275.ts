// r275: the sentence that says what ended the record, and which way back leads. The two functions are read out of FailureScreen.tsx (the file imports CSS and cannot be loaded here).
import fs from "node:fs";
import ts from "typescript";
import { withObjectParticle, withSubjectParticle } from "../../../apps/part1/src/utils/koreanLabels";

const source = fs.readFileSync("apps/part1/src/screens/FailureScreen.tsx", "utf8").replace(/\r\n/g, "\n");
const from = source.indexOf("const CAUSE_CLAUSE"), to = source.indexOf("import { stopEmergencyHum");
const from2 = source.indexOf("type Vitals"), to2 = source.indexOf("export const FailureScreen");
if (from < 0 || to < from || from2 < 0 || to2 < from2) throw new Error("functions not found in FailureScreen.tsx");
const js = ts.transpile((source.slice(from, to) + source.slice(from2, to2)).replace(/^export /gmu, ""), { target: ts.ScriptTarget.ES2022 });
const { failureCauseSentence, recommendedRestart } = new Function("withSubjectParticle", "withObjectParticle", `${js}; return { failureCauseSentence, recommendedRestart };`)(withSubjectParticle, withObjectParticle);

let bad = 0, checks = 0;
const eq = (name: string, got: unknown, want: unknown) => { checks += 1; if (got !== want) { bad += 1; console.log(`FAIL ${name}\n  got  ${got}\n  want ${want}`); } };
const say = (sourceType: string, riskSignal: string, axis: string, before: number, delta: number) => failureCauseSentence({ source: { sourceType, riskSignal }, exactCause: { axis, before, delta, after: before + delta, limit: 100 } });
eq("capped hit (evaluation A)", say("combat_exposure", "대응 실패 부상 +49", "injury", 63, 37), "조우에서 낸 카드가 실패해 부상 63%에 49가 더해졌습니다. 한계인 100%에 닿아 기록이 끝났습니다.");
eq("partial", say("combat_exposure", "대응 부분 성공 부상 +15", "injury", 95, 5), "조우에서 낸 카드가 부분 성공에 그쳐 부상 95%에 15가 더해졌습니다. 한계인 100%에 닿아 기록이 끝났습니다.");
eq("infection in a fight", say("combat_exposure", "대응 실패 감염 +8", "infection", 96, 4), "조우에서 낸 카드가 실패해 감염 위험 96%에 8이 더해졌습니다. 한계인 100%에 닿아 기록이 끝났습니다.");
eq("map move", say("travel_contamination", "이동 오염 1", "infection", 99, 1), "오염 구간을 지나면서 오염이 1 올라 감염 위험 99%에 1이 더해졌습니다. 한계인 100%에 닿아 기록이 끝났습니다.");
eq("map move, larger", say("travel_contamination", "이동 오염 20", "infection", 97, 3), "오염 구간을 지나면서 오염이 20 올라 감염 위험 97%에 5가 더해졌습니다. 한계인 100%에 닿아 기록이 끝났습니다.");
eq("choice", say("choice_effect", "injury +23", "injury", 90, 10), "고른 카드의 대가로 부상 90%에 23이 더해졌습니다. 한계인 100%에 닿아 기록이 끝났습니다.");
eq("choice contamination", say("choice_effect", "contamination +12", "infection", 98, 2), "고른 카드의 대가로 오염이 12 올라 감염 위험 98%에 3이 더해졌습니다. 한계인 100%에 닿아 기록이 끝났습니다.");
eq("unknown signal", say("combat_defeat_postcheck", "", "injury", 100, 0), "조우가 끝난 뒤 부상이 한계인 100%에 닿았습니다.");
eq("no fight point", recommendedRestart(null, { injury: 40, infection: 20 }), "chapter");
eq("nothing kept", recommendedRestart(null, null), "fresh");
eq("healthy before the fight", recommendedRestart({ injury: 45, infection: 10 }, { injury: 20, infection: 10 }), "battle");
eq("hurt before the fight", recommendedRestart({ injury: 84, infection: 10 }, { injury: 37, infection: 10 }), "chapter");
eq("infected before the fight", recommendedRestart({ injury: 10, infection: 88 }, { injury: 37, infection: 30 }), "chapter");
eq("chapter start no better", recommendedRestart({ injury: 84, infection: 10 }, { injury: 85, infection: 10 }), "battle");
console.log(`unit_failure_sentence_r275 ${bad ? "FAIL" : "PASS"} checks=${checks} bad=${bad}`);
process.exit(bad ? 1 : 0);
