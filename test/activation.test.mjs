import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseActivation, beforeCleaningActivation, validActivation } from '../activation.mjs';
import { activeWarnings } from '../rule-engine.mjs';
import { schedule } from '../schedule.mjs';
import { checkEvent } from '../checklist.mjs';
import { configuration } from '../configuration.mjs';
const activation = {date:'2026-12-14',minute:730}; // 12:10
const tasks = d => schedule(d).filter(t=>t.series==='nozzle');
const warnings = (d,m,events=[],a=activation) => activeWarnings('2026-12-06',{date:d,minute:m},events,{},configuration,a).filter(w=>w.task.series==='nozzle');
test('delayed update: 32 old warnings before fix, zero at first activation',()=>{
  assert.equal(warnings('2026-12-14',730,[],null).length,32);
  assert.equal(warnings('2026-12-14',730).length,0);
  assert.equal(tasks('2026-12-14').length,16);
});
test('same day: previous slots excluded; next due +10 inclusive',()=>{
  assert.equal(warnings('2026-12-14',819).length,0);
  assert.deepEqual(warnings('2026-12-14',820).map(w=>w.task.id),['nozzle-v1-810']);
});
test('first activation exactly at a due minute includes that slot',()=>{
  const a={date:'2026-12-14',minute:810};
  assert.equal(warnings('2026-12-14',820,[],a).length,1);
  assert.equal(warnings('2026-12-14',820,[],{...a,minute:811}).length,0);
});
test('before global activation: global date still bounds schedule',()=>{
  const a={date:'2026-12-08',minute:450};
  assert.equal(warnings('2026-12-08',1439,[],a).length,0);
  assert.equal(warnings('2026-12-09',1439,[],a).length,0);
  assert.equal(warnings('2026-12-10',459,[],a).length,0);
  assert.equal(warnings('2026-12-10',460,[],a).length,1);
});
test('restart, clock back and forward keep initial marker',()=>{
  const first=chooseActivation(undefined,activation);
  for(const now of [{date:'2026-12-08',minute:0},{date:'2026-12-16',minute:1000}])assert.deepEqual(chooseActivation(first,now),activation);
  assert.equal(warnings('2026-12-13',1439,[],first).length,0);
  assert.ok(warnings('2026-12-15',460,[],first).some(w=>w.date==='2026-12-14'&&w.task.id==='nozzle-v1-810'));
});
test('next check clears due occurrence, undo restores it; prior excluded rows stay excluded',()=>{
  const day=activation.date;const next=tasks(day).find(t=>t.minute===870);
  const event=checkEvent(day,next,true,new Date('2026-12-14T14:40:00+01:00'));
  assert.equal(warnings(day,880,[event]).length,0);
  const undo={...event,checked:false};
  assert.deepEqual(warnings(day,880,[event,undo]).map(w=>w.task.minute),[810,870]);
});
test('other warning series and existing histories are unchanged',()=>{
  const now={date:'2026-12-14',minute:730};const records=[checkEvent('2026-12-08',{id:'mona',title:'Monaorder'},true)];const prior=structuredClone(records);
  const other=a=>activeWarnings('2026-12-06',now,records,{},configuration,a).filter(w=>w.task.series!=='nozzle');
  assert.deepEqual(other(activation),other(null));assert.deepEqual(records,prior);
});
test('invalid marker or missing marker with existing candidate events fails closed',()=>{
  assert.throws(()=>chooseActivation({date:'x',minute:10},activation));
  assert.throws(()=>chooseActivation(undefined,activation,[{task:'nozzle-v1-450'}]));
  assert.deepEqual(chooseActivation(undefined,activation,[{task:'nozzle-1'}]),activation);
  assert.equal(validActivation({date:'2026-12-14',minute:1440}),false);
});
test('display note eligibility is cleaning only and based on scheduled time',()=>{
  assert.equal(beforeCleaningActivation(activation.date,{series:'nozzle',minute:720},activation),true);
  assert.equal(beforeCleaningActivation(activation.date,{series:'nozzle',minute:730},activation),false);
  assert.equal(beforeCleaningActivation('2026-12-09',{series:'cbm-fill',minute:450},activation),false);
});

test('lost legacy start alone cannot erase durable cleaning warnings',()=>{
  const now={date:'2026-12-15',minute:460};
  const restored=activeWarnings(now.date,now,[],{},configuration,activation);
  assert.ok(restored.some(w=>w.date==='2026-12-14'&&w.task.id==='nozzle-v1-810'));
  assert.ok(restored.every(w=>w.date===now.date||w.task.series==='nozzle'));
});
test('invalid calendar date is rejected',()=>{
  assert.equal(validActivation({date:'2026-02-30',minute:0}),false);
});
