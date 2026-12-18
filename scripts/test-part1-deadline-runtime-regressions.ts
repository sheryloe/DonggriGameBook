import assert from 'node:assert/strict';
import fs from 'node:fs';
import { installPart1ContentFetchFixture } from './lib/part1ContentFetchFixture';
import { effectiveQuestReceipt, applyChoiceQuestReceipts } from '../apps/part1/src/utils/questReceipt';
import { getQuestStates } from '../apps/part1/src/utils/questState';
import { expireDeadlinesForState, PART1_DEADLINES } from '../apps/part1/src/utils/survival';
import { DEADLINE_EVENT_ROUTES, expiredDeadlineEventRoute } from '../apps/part1/src/utils/deadlineEventPolicy';
const memory=new Map<string,string>();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,v:string)=>memory.set(k,v),removeItem:(k:string)=>memory.delete(k)}});
installPart1ContentFetchFixture();
const {contentLoader}=await import('../apps/part1/src/loaders/contentLoader');
const {useGameStore}=await import('../apps/part1/src/store/gameStore');
const {eventRunner}=await import('../apps/part1/src/engine/eventRunner');
await contentLoader.loadAll();
for (const id of ['CH01','CH02','CH03','CH04','CH05']) await contentLoader.ensureChapter(id);
Object.defineProperty(globalThis,'window',{configurable:true,value:{setTimeout,clearTimeout,dispatchEvent:()=>true,addEventListener:()=>{},removeEventListener:()=>{}}});
Object.defineProperty(globalThis,'document',{configurable:true,value:{baseURI:'http://localhost/',hidden:true,visibilityState:'hidden',addEventListener:()=>{},removeEventListener:()=>{}}});
const initial=structuredClone(Object.fromEntries(Object.entries(useGameStore.getState()).filter(([,v])=>typeof v!=='function')));
const S=()=>useGameStore.getState();
const rows:any[]=[];
function check(name:string,fn:()=>void){try{fn();rows.push({name,pass:true});}catch(e){(e as Error).message=name+': '+(e as Error).message;throw e;}}
function fresh(chapterId:string,elapsedHours=0){useGameStore.setState({...structuredClone(initial),currentChapterId:chapterId,currentScreenId:'EVENT',prologueSeen:true,elapsedHours,chapterEnteredAt:{[chapterId]:0},questReceiptSchemaVersion:3,stats:{...initial.stats as any,mental:50,injury:0,infection:0,noise:0,contamination:0}} as any);}
function expire(questId:string,chapterId:string,at:number){useGameStore.setState({elapsedHours:at,deadlineFlags:{[questId]:'expired'},failedQuestIds:[questId],questTerminalStates:{[questId]:{status:'failed',reason:'deadline',chapterId,elapsedHours:at}}});}
const protectedSnapshot=()=>JSON.stringify({stats:S().stats,flags:S().flags,inventory:S().inventory,receipts:S().questResolutionReceipts,completed:S().completedEvents,elapsed:S().elapsedHours,node:S().currentNodeId});
for(const d of PART1_DEADLINES){
 const chapter=contentLoader.getChapter(d.chapterId)!;
 const event=chapter.events.find(e=>e.event_id===d.completionEventId)!;
 const route=DEADLINE_EVENT_ROUTES.find(r=>r.questId===d.questId)!;
 check(d.questId+'.boundary_resolves',()=>{assert(route);for(const id of route.blockedEventIds){const e=chapter.events.find(x=>x.event_id===id);assert(e,id);assert(!e.combat,'current dedicated deadline opportunities must not contain combat');}if(route.nextEventId)assert(chapter.events.some(x=>x.event_id===route.nextEventId));});
 check(d.questId+'.late_receipt_rejected_and_expired_absorbing',()=>{
  fresh(d.chapterId);expire(d.questId,d.chapterId,d.hoursAfterChapterEntry);S().completeEvent(event.event_id);
  const choice=event.choices!.find(x=>x.quest_receipts?.some(r=>r.quest_track_id===d.questId))!;
  assert(choice);const p=applyChoiceQuestReceipts(S(),event,choice,d.chapterId);assert(!p.questResolutionReceipts[d.questId]);
  useGameStore.setState({questResolutionReceipts:{[d.questId]:{outcome:'successful',eventId:event.event_id,choiceId:choice.choice_id,chapterId:d.chapterId,elapsedHours:d.hoursAfterChapterEntry+8}}});
  assert.equal(getQuestStates(chapter,S()).find(x=>x.quest.quest_track_id===d.questId)?.status,'failed');
  assert.equal(expireDeadlinesForState(S()).deadlineFlags[d.questId],'expired');
 });
 check(d.questId+'.earlier_receipt_wins_stale_terminal_ties_fail_closed',()=>{
  fresh(d.chapterId);expire(d.questId,d.chapterId,8);
  const receipt={outcome:'successful' as const,eventId:event.event_id,choiceId:'historical-valid',chapterId:d.chapterId,elapsedHours:7};
  useGameStore.setState({questResolutionReceipts:{[d.questId]:receipt}});assert.equal(effectiveQuestReceipt(d.questId,S()),receipt);assert.equal(getQuestStates(chapter,S()).find(x=>x.quest.quest_track_id===d.questId)?.status,'completed');assert.equal(expiredDeadlineEventRoute(event.event_id,S()),null);
  useGameStore.setState({questResolutionReceipts:{[d.questId]:{...receipt,elapsedHours:8}}});assert.equal(effectiveQuestReceipt(d.questId,S()),undefined);assert.equal(getQuestStates(chapter,S()).find(x=>x.quest.quest_track_id===d.questId)?.status,'failed');
 });
 check(d.questId+'.raw_expired_without_terminal_not_resurrected',()=>{
  fresh(d.chapterId,d.hoursAfterChapterEntry+3);useGameStore.setState({deadlineFlags:{[d.questId]:'expired'}});
  const choice=event.choices!.find(x=>x.quest_receipts?.some(r=>r.quest_track_id===d.questId))!;
  assert(!applyChoiceQuestReceipts(S(),event,choice,d.chapterId).questResolutionReceipts[d.questId]);
  useGameStore.setState({questResolutionReceipts:{[d.questId]:{outcome:'successful',choiceId:choice.choice_id,eventId:event.event_id,chapterId:d.chapterId,elapsedHours:d.hoursAfterChapterEntry+1}}});
  assert.equal(effectiveQuestReceipt(d.questId,S()),undefined);assert.equal(getQuestStates(chapter,S()).find(x=>x.quest.quest_track_id===d.questId)?.status,'failed');assert(expiredDeadlineEventRoute(event.event_id,S()));
 });
 for(const eventId of route.blockedEventIds)check(d.questId+'.late_event_no_rewards:'+eventId,()=>{
  fresh(d.chapterId);expire(d.questId,d.chapterId,d.hoursAfterChapterEntry);
  const blocked=chapter.events.find(e=>e.event_id===eventId)!;useGameStore.setState({currentEventId:eventId,currentNodeId:blocked.node_id,flags:{ch02_route_cold:true,rescued_writer:true}});
  const before=protectedSnapshot();assert.equal(eventRunner.canOpenEvent(eventId),false);assert.equal(eventRunner.canSelectChoice(blocked.choices![0]),false);eventRunner.selectChoice(blocked.choices![0]);assert.equal(protectedSnapshot(),before);assert.notEqual(S().currentEventId,eventId);
 });
 check(d.questId+'.timely_choice_before_clock_boundary',()=>{
  fresh(d.chapterId,d.hoursAfterChapterEntry-1);useGameStore.setState({currentNodeId:event.node_id,flags:{ch02_route_cold:true}});
  const choice=event.choices!.find(x=>x.quest_receipts?.some(r=>r.quest_track_id===d.questId&&r.outcome==='successful'))!;
  assert(choice);eventRunner.triggerEvent(event.event_id);assert.equal(S().currentEventId,event.event_id);assert(eventRunner.canSelectChoice(choice));eventRunner.selectChoice(choice);
  assert.equal(S().questResolutionReceipts[d.questId]?.outcome,'successful');assert.equal(S().questResolutionReceipts[d.questId]?.elapsedHours,d.hoursAfterChapterEntry-1);assert.equal(S().deadlineFlags[d.questId],'resolved');
 });
 const decline=event.choices?.find(x=>x.quest_receipts?.some(r=>r.quest_track_id===d.questId&&r.outcome==='declined'));
 if(decline)check(d.questId+'.timely_decline',()=>{fresh(d.chapterId);useGameStore.setState({currentNodeId:event.node_id});eventRunner.triggerEvent(event.event_id);assert(eventRunner.canSelectChoice(decline));eventRunner.selectChoice(decline);assert.equal(getQuestStates(chapter,S()).find(x=>x.quest.quest_track_id===d.questId)?.status,'declined');});
}
check('ch01.shared_lobby_and_cache_not_blocked',()=>{fresh('CH01');expire('qt_ch01_writer','CH01',24);for(const id of ['EV_CH01_LOBBY_SEARCH','EV_CH01_CACHE_SEARCH'])assert.equal(expiredDeadlineEventRoute(id,S()),null);});
check('ch01.failed_writer_no_synthetic_left_or_rescue',()=>{fresh('CH01');expire('qt_ch01_writer','CH01',24);useGameStore.setState({currentEventId:'EV_CH01_WRITER_RESCUE',currentNodeId:'YD-04'});eventRunner.resumeExpiredDeadlineEvent();assert(!S().flags.rescued_writer);assert(!S().flags.left_writer);assert(!S().completedEvents.includes('EV_CH01_WRITER_RESCUE'));assert.equal(S().questTerminalStates.qt_ch01_writer?.status,'failed');});
check('ch02.loss_route_requires_real_travel_and_preserves_escape',()=>{
 fresh('CH02');S().advanceTime(31,'fixture elapsed before decision');S().clearDeadlineEvent();useGameStore.setState({currentNodeId:'NR-06',currentEventId:'EV_CH02_SLUICE_DIAGNOSTIC'});eventRunner.resumeExpiredDeadlineEvent();
 assert.equal(S().currentNodeId,'NR-06');assert.equal(S().elapsedHours,31);assert.equal(S().currentScreenId,'CHAPTER_MAP');assert.equal(S().pendingTravel?.targetNodeId,'NR-07');assert.equal(S().pendingTravel?.eventId,'EV_CH02_SLICE_ESCAPE');assert(!S().flags.ch02_sluice_diagnosed);assert(!S().flags.chapter_02_escape_ready);
 eventRunner.enterNode('NR-07');assert.equal(S().currentNodeId,'NR-07');assert.equal(S().elapsedHours,33);assert.equal(S().currentEventId,'EV_CH02_SLICE_ESCAPE');
 const ch=contentLoader.getChapter('CH02')!;const choose=(id:string)=>{const ev=ch.events.find(e=>e.event_id===S().currentEventId)!;const c=ev.choices!.find(x=>x.choice_id===id)!;assert(c);eventRunner.selectChoice(c);};
 choose('ch02_escape_land');choose('ch02_escape_land_continue');
 // The exit event stays locked without the boss clue (r102/r110), so the route ends through the map's explicit loss exit.
 assert.equal(S().currentScreenId,'CHAPTER_MAP');assert(!S().completedEvents.includes('EV_CH02_EXTRACTION'));
 for(let i=0;i<6&&S().currentScreenId!=='RESULT';i++){eventRunner.enterNode('NR-07');while(S().currentScreenId==='EVENT'){const ev=ch.events.find(e=>e.event_id===S().currentEventId)!;const c=ev.choices!.find(x=>eventRunner.canSelectChoice(x))!;assert(c);eventRunner.selectChoice(c);}}
 assert.equal(S().currentScreenId,'RESULT');assert.equal(S().questTerminalStates.qt_ch02_sluice?.status,'failed');assert(!S().flags.ch02_sluice_diagnosed);
});
check('ch02.scan_branch_preserved_no_route_invented',()=>{fresh('CH02');expire('qt_ch02_scan','CH02',18);assert.equal(expiredDeadlineEventRoute('EV_CH02_TIDE_SCAN',S())?.nextEventId,null);S().setFlag('ch02_route_blackmarket',true);assert.equal(expiredDeadlineEventRoute('EV_CH02_TIDE_SCAN',S())?.nextEventId,'EV_CH02_BLACKMARKET');});
check('stale_writer_callback_after_redirect_cannot_apply_to_merge',()=>{fresh('CH01');expire('qt_ch01_writer','CH01',24);const choice=contentLoader.getChapter('CH01')!.events.find(e=>e.event_id==='EV_CH01_WRITER_RESCUE')!.choices![0];useGameStore.setState({currentEventId:'EV_CH01_WRITER_RESCUE',currentNodeId:'YD-04'});eventRunner.selectChoice(choice);const before=protectedSnapshot();eventRunner.selectChoice(choice);assert.equal(protectedSnapshot(),before);assert(!S().flags.rescued_writer);});
check('current_authored_choice_wins_reused_choice_id',()=>{fresh('CH02');const c=contentLoader.getChapter('CH02')!;const old=c.events.find(e=>e.event_id==='EV_CH02_SLUICE_DIAGNOSTIC')!.choices![0];useGameStore.setState({currentNodeId:'NR-06',currentEventId:'EV_CH02_SLUICE_OVERRIDE'});eventRunner.selectChoice(old);assert.equal(S().flags.ch02_gate_key,true);assert(!S().flags.ch02_sluice_diagnosed);});
check('rest.current_safe_node_preserves_onward_pending_travel',()=>{
 fresh('CH04');const pending={chapterId:'CH04',eventId:'EV_CH04_ROUTE_SELECTION',targetNodeId:'MJ-04',sourceEventId:'EV_CH04_VENDOR_BARTER_OUTCOME_CH04_VENDOR_TRADE'};useGameStore.setState({currentScreenId:'CHAPTER_MAP',currentNodeId:'MJ-03',visitedNodes:['MJ-03'],pendingTravel:pending});const before=protectedSnapshot();eventRunner.enterNode('MJ-03');assert.equal(S().currentScreenId,'SAFEHOUSE');assert.deepEqual(S().pendingTravel,pending);assert.equal(protectedSnapshot(),before);S().setScreen('CHAPTER_MAP');assert.deepEqual(S().pendingTravel,pending);
});
check('rest.no_pending_existing_rest_unchanged',()=>{fresh('CH04');useGameStore.setState({currentScreenId:'CHAPTER_MAP',currentNodeId:'MJ-03',visitedNodes:['MJ-03']});const before=protectedSnapshot();eventRunner.enterNode('MJ-03');assert.equal(S().currentScreenId,'SAFEHOUSE');assert.equal(protectedSnapshot(),before);});
check('rest.pending_arrival_here_resumes_event',()=>{fresh('CH04');const event=contentLoader.getChapter('CH04')!.events.find(e=>e.event_id==='EV_CH04_VENDOR_BARTER')!;useGameStore.setState({currentScreenId:'CHAPTER_MAP',currentNodeId:'MJ-03',visitedNodes:['MJ-03'],pendingTravel:{chapterId:'CH04',eventId:event.event_id,targetNodeId:'MJ-03',sourceEventId:'fixture'}});eventRunner.enterNode('MJ-03');assert.equal(S().currentScreenId,'EVENT');assert.equal(S().currentEventId,event.event_id);assert.equal(S().pendingTravel,null);});
check('completed_decision_does_not_invent_unselected_sibling',()=>{
 fresh('CH04');const ch=contentLoader.getChapter('CH04')!,parent=ch.events.find(e=>e.event_id==='EV_CH04_LINE_DECISION')!;
 useGameStore.setState({currentNodeId:'MJ-05',completedEvents:[parent.event_id,'EV_CH04_LINE_DECISION_OUTCOME_CH04_LINE_OFF'],lastChoiceReceipt:null});const before=protectedSnapshot();eventRunner.triggerEvent(parent.event_id);assert.equal(protectedSnapshot(),before);assert.equal(S().pendingTravel?.eventId,'EV_CH04_TUNNEL_CACHE');assert.notEqual(S().currentEventId,'EV_CH04_LINE_DECISION_OUTCOME_CH04_LINE_ON');
});
check('completed_decision_without_branch_witness_returns_map',()=>{fresh('CH04');useGameStore.setState({currentNodeId:'MJ-05',completedEvents:['EV_CH04_LINE_DECISION'],lastChoiceReceipt:null});eventRunner.triggerEvent('EV_CH04_LINE_DECISION');assert.equal(S().currentScreenId,'CHAPTER_MAP');assert.equal(S().currentEventId,null);assert.equal(S().pendingTravel,null);});
check('completed_decision_last_receipt_resumes_selected_unfinished_outcome',()=>{fresh('CH04');useGameStore.setState({currentNodeId:'MJ-05'});const parent=contentLoader.getChapter('CH04')!.events.find(e=>e.event_id==='EV_CH04_LINE_DECISION')!;eventRunner.triggerEvent(parent.event_id);eventRunner.selectChoice(parent.choices!.find(c=>c.choice_id==='ch04_line_off')!);assert.equal(S().currentEventId,'EV_CH04_LINE_DECISION_OUTCOME_CH04_LINE_OFF');S().setEvent(null);eventRunner.triggerEvent(parent.event_id);assert.equal(S().currentEventId,'EV_CH04_LINE_DECISION_OUTCOME_CH04_LINE_OFF');});
check('completed_sibling_conflict_accepts_only_common_merge',()=>{fresh('CH04');useGameStore.setState({currentNodeId:'MJ-05',completedEvents:['EV_CH04_LINE_DECISION','EV_CH04_LINE_DECISION_OUTCOME_CH04_LINE_OFF','EV_CH04_LINE_DECISION_OUTCOME_CH04_LINE_ON'],lastChoiceReceipt:null});eventRunner.triggerEvent('EV_CH04_LINE_DECISION');assert.equal(S().pendingTravel?.eventId,'EV_CH04_TUNNEL_CACHE');});
check('completed_branch_conflict_without_common_merge_returns_map',()=>{fresh('CH04');useGameStore.setState({currentNodeId:'MJ-05',completedEvents:['EV_CH04_LINE_DECISION','EV_CH04_LINE_DECISION_OUTCOME_CH04_LINE_OFF','EV_CH04_BOSS_PICKER'],lastChoiceReceipt:null});eventRunner.triggerEvent('EV_CH04_LINE_DECISION');assert.equal(S().currentScreenId,'CHAPTER_MAP');assert.equal(S().pendingTravel,null);});
console.log(JSON.stringify({status:'PASS',checks:rows.length,rows}));
