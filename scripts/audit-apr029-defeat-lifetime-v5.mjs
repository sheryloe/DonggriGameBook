import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root=process.cwd();
const normalize=(source)=>source.replaceAll("\r\n","\n");
const storePath=path.join(root,"packages","app-runtime","src","store","gameStore.ts");
const urgencyPath=path.join(root,"packages","app-runtime","src","narrative","urgency.ts");

function audit(rawStore,rawUrgency){
 const store=normalize(rawStore);const urgency=normalize(rawUrgency);
 const start=store.indexOf(`} else if (turnResult.outcome === "defeat") {`);const end=store.indexOf("\n        set({\n          runtime: nextRuntime,",start);assert.ok(start>=0&&end>start);
 const branch=store.slice(start,end);const route=branch.indexOf("nextRuntime = continueFromNextTarget(");const assignments=[...branch.matchAll(/asExtendedRuntime\(nextRuntime\)\.fail_state = failState;/gu)].map((match)=>match.index);
 assert.equal(assignments.length,2);assert.ok(assignments[0]<route&&assignments[1]>route);
 assert.match(branch,/if \(!nextRuntime\.chapter_outcome && nextRuntime\.current_event_id\)/u);
 const noTargetStart=store.indexOf("  if (!targetEventId) {");const noTargetEnd=store.indexOf("\n  }",noTargetStart);const noTarget=store.slice(noTargetStart,noTargetEnd);
 assert.match(noTarget,/const nextRuntime = structuredClone\(runtime\);/u);assert.doesNotMatch(noTarget,/fail_state\s*=\s*null/u);
 assert.match(store,/asExtendedRuntime\(nextRuntime\)\.fail_state = null;\s+recordEventStory\(nextRuntime, event, "choice"/u);
 assert.match(store,/extendedRuntime\.chapter_result_payload = chapterResultPayload;\s+extendedRuntime\.fail_state = null;/u);
 assert.match(urgency,/failReason === "fail" \|\| failReason === "setback"/u);assert.match(urgency,/lead\?\.id === "setback"/u);
}

const store=fs.readFileSync(storePath,"utf8");const urgency=fs.readFileSync(urgencyPath,"utf8");audit(store,urgency);
let combats=0;for(let number=1;number<=20;number+=1){const id=String(number).padStart(2,"0");const chapter=JSON.parse(fs.readFileSync(path.join(root,"private","content","data","chapters",`ch${id}.json`),"utf8"));combats+=chapter.events.filter((event)=>event.combat).length;}
assert.equal(combats,46);
const negatives=[
 ()=>audit(store.replace("          asExtendedRuntime(nextRuntime).fail_state = failState;","          void failState;"),urgency),
 ()=>audit(store.replace("const nextRuntime = structuredClone(runtime);\r\n    nextRuntime.current_event_id","const nextRuntime = structuredClone(runtime);\r\n    asExtendedRuntime(nextRuntime).fail_state = null;\r\n    nextRuntime.current_event_id"),urgency),
 ()=>audit(store.replace("            asExtendedRuntime(nextRuntime).fail_state = failState;","            void failState;"),urgency),
 ()=>audit(store.replace("asExtendedRuntime(nextRuntime).fail_state = null;\r\n  recordEventStory(nextRuntime, event, \"choice\"","void nextRuntime;\r\n  recordEventStory(nextRuntime, event, \"choice\""),urgency),
 ()=>audit(store,urgency.replace(`lead?.id === "setback"`,`lead?.id === "fail"`))
];
let detected=0;for(const negative of negatives){try{negative();}catch{detected+=1;}}assert.equal(detected,negatives.length);
console.log(`[apr029-defeat-lifetime] PASS combats=${combats}/${combats} pre-route=1 post-route=1 no-target-preserve=1 negative=${detected}/${negatives.length}`);
