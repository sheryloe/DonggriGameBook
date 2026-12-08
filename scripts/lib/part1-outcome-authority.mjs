export const OUTCOME_AUTHORITY_PATH="../../storage/codex-control/reports/DonggrolGameBook/2026-09-08/p1-codex-takeover/reviews/reviewer-d-outcome-adjudication.v4.json";
export const OUTCOME_AUTHORITY_SHA256="f91b615f583ab3df75eb5f3cc63bca0ad782f0849cb322e3509b2d479fd41953";
export function alignOutcomeAuthority(rows, keys) {
 const allowed=new Set(["unique-emotional-beat","numeric-only-receipt","merge-safe"]);
 if(rows.length!==213||keys.length!==213||new Set(keys).size!==keys.length)throw Error("outcome_authority_count");
 const map=new Map(),rowIds=new Set();
 for(const row of rows){const key=row.chapter_id+"/"+row.event_id;if(map.has(key)||rowIds.has(row.row_id)||!allowed.has(row.final_decision))throw Error("outcome_authority_duplicate_or_decision:"+key);map.set(key,row);rowIds.add(row.row_id);}
 if(keys.some(key=>!map.has(key))||[...map.keys()].some(key=>!keys.includes(key)))throw Error("outcome_authority_missing_or_extra");
 return keys.map(key=>map.get(key));
}
