import test from 'node:test';
import assert from 'node:assert/strict';
import { saveGame, loadGame, clearGame } from './dist/game-storage.mjs';
import { createResultLadder } from './dist/ladder-engine.mjs';
import { createCardRound, revealCard } from './dist/card-engine.mjs';
import { createRoulette, planSpin, finishSpin } from './dist/roulette-engine.mjs';
import { createSlots, planSlotSpin, finishSlotSpin } from './dist/slot-engine.mjs';
import { createRace, stepRace } from './dist/pinball-engine.mjs';
const names=['A','B','C'];
const memory=()=>{const data=new Map();return {setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k)??null,removeItem:k=>data.delete(k)};};
const state=round=>({names,groups:[names],groupLabels:['Team'],groupResults:[['Prize','No','No']],active:0,rounds:[round]});
const ladder=()=>({ladder:createResultLadder(names,['Prize','No','No'],{losingOutcome:'No'}),revealed:new Set([0]),lastRevealed:0,done:false});
test('ladder keeps exact paths, custom outcomes and revealed people across navigation',()=>{
 const store=memory(),original=state(ladder());original.rounds[0].pendingStart=1;
 assert.equal(saveGame(store,'ladder',original),true);
 const restored=loadGame(store,'ladder');
 assert.deepEqual(restored.rounds[0].ladder,original.rounds[0].ladder);
 assert.deepEqual([...restored.rounds[0].revealed],[0,1]);
 assert.equal(restored.rounds[0].lastRevealed,1);
 assert.deepEqual(restored.groupLabels,['Team']);
});
test('cards keep their hidden assignments and can continue revealing after restoration',()=>{
 const store=memory(),cards=createCardRound(names,1);revealCard(cards,0);
 saveGame(store,'cards',state({cards,ladder:{names,paths:cards.cards},done:false}));
 const restored=loadGame(store,'cards').rounds[0];
 assert.deepEqual(restored.cards,cards);
 revealCard(restored.cards,1);revealCard(restored.cards,2);
 assert.equal(restored.cards.done,true);assert.equal(restored.cards.cards.filter(c=>c.winner).length,1);
});
for(const [kind,create,plan,finish,field] of [['roulette',createRoulette,planSpin,finishSpin,'wheel'],['slots',createSlots,planSlotSpin,finishSlotSpin,'slots']]){
 test(kind+' preserves an in-flight winner and allows the next draw without duplicates',()=>{
  const store=memory(),draw=create(names,2),pending=plan(draw),winner=pending.name??pending.winner;
  saveGame(store,kind,state({[field]:draw,ladder:{names,paths:[]},done:false}));
  const restored=loadGame(store,kind).rounds[0];
  assert.deepEqual(restored[field].winners,[winner]);assert.equal(restored[field].pending,null);
  finish(restored[field],plan(restored[field]));assert.equal(new Set(restored[field].winners).size,2);
  restored.done=true;saveGame(store,kind,state(restored));
  const completed=loadGame(store,kind).rounds[0];assert.equal(completed.done,true);
  assert.equal(completed.ladder.paths.filter(p=>p.winner).length,2);
 });
}
test('pinball restores physics sets and shared finished-ball references',()=>{
 const store=memory(),race=createRace(names,'garden','short');
 for(let i=0;i<600;i++)stepRace(race);
 race.balls[0].finished=true;race.finished=[race.balls[0]];
 saveGame(store,'pinball',state({race,winners:1,ladder:{names,paths:[]},done:false}));
 const restored=loadGame(store,'pinball').rounds[0].race;
 assert.equal(restored.time,race.time);assert.ok(restored.balls[0].dramaHits instanceof Set);
 assert.equal(restored.finished[0],restored.balls[0]);stepRace(restored);
});
test('starting a new game clears only that game and missing or corrupt saves fail safely',()=>{
 const store=memory();saveGame(store,'ladder',state(ladder()));saveGame(store,'cards',state({cards:createCardRound(names,1),ladder:{names,paths:[]},done:false}));
 clearGame(store,'ladder');assert.equal(loadGame(store,'ladder'),null);assert.ok(loadGame(store,'cards'));
 store.setItem('luckybox.game.v1.cards','broken');assert.equal(loadGame(store,'cards'),null);
 store.setItem('luckybox.game.v1.cards','{"version":1,"rounds":[{}]}');assert.equal(loadGame(store,'cards'),null);
 const blocked={getItem(){throw Error('blocked')},setItem(){throw Error('quota')}};
 assert.equal(loadGame(blocked,'cards'),null);assert.equal(saveGame(blocked,'ladder',state(ladder())),false);
});
