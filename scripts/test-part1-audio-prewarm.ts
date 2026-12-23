import assert from "node:assert/strict";
let constructed=0,resumed=0,fail=true;
class Context {state="suspended";constructor(){constructed++;if(fail)throw Error("unavailable");}async resume(){resumed++;this.state="running";}}
Object.assign(globalThis,{window:{AudioContext:Context,localStorage:{getItem(){return null;}},dispatchEvent(){},addEventListener(){},removeEventListener(){},location:{href:"https://example.test"}},document:{hidden:false},CustomEvent:class {constructor(public type:string,public detail:unknown){}}});
const audio=await import("../apps/part1/src/utils/audio");
assert.equal(audio.prepareAudioForInitialUserGesture(),false);
fail=false;assert.equal(audio.prepareAudioForInitialUserGesture(),true);
assert.equal(audio.prepareAudioForInitialUserGesture(),true);
assert.equal(constructed,2);assert.equal(resumed,0);
assert.equal(await audio.primeAudioForInitialUserGesture(),true);
assert.equal(constructed,2);assert.equal(resumed,1);
(globalThis.document as any).hidden=true;assert.equal(audio.prepareAudioForInitialUserGesture(),false);
console.log(JSON.stringify({pass:true,cases:["failed-construction-retry","single-shared-context","no-resume-before-gesture","gesture-resumes-prepared-context","hidden-page-no-prewarm"]}));
