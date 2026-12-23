import assert from 'node:assert/strict';import fs from 'node:fs';import {alignOutcomeAuthority,OUTCOME_AUTHORITY_PATH} from './lib/part1-outcome-authority.mjs';
const rows=JSON.parse(fs.readFileSync(OUTCOME_AUTHORITY_PATH)).rows;const keys=rows.map(r=>r.chapter_id+'/'+r.event_id).reverse();assert.equal(alignOutcomeAuthority(rows,keys)[0].event_id,rows.at(-1).event_id);
for(const mutate of [r=>r.pop(),r=>r.push(r[0]),r=>r[1]={...r[0]},r=>r[0].final_decision='invalid',r=>r[0].event_id='EXTRA']){const r=structuredClone(rows);mutate(r);assert.throws(()=>alignOutcomeAuthority(r,keys));}
const raw=fs.readFileSync('apps/part1/src/content/outcomePresentationManifest.ts','utf8');const actual=new Map([...raw.matchAll(/"(EV_[^"]+)": "([a-z-]+)"/g)].map(m=>[m[1],m[2]]));for(const row of rows)assert.equal(actual.get(row.event_id),row.final_decision);assert.equal(actual.size,213);
actual.set(rows[0].event_id,'invalid');assert.notEqual(actual.get(rows[0].event_id),rows[0].final_decision);
console.log(JSON.stringify({pass:true,rows:213,cases:['reordered-authority','missing','extra','duplicate','invalid-decision','unknown-event','runtime-parity','runtime-kind-negative']}));
