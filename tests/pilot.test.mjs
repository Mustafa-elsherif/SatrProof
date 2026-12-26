import assert from 'node:assert/strict';
import test from 'node:test';
import {pilot} from '../tools/pilot.mjs';
const row=()=>({before:100,after:70,known:2,missed:0,falseAlerts:0});
const batch=()=>Array.from({length:10},(_,i)=>({slot:i+1,segment:i<6?'office':'store',interested:i<3,pairs:[row(),row()]}));

test('two measurements per organization cannot inflate buying interest',()=>{
  const data=batch();
  assert.equal(pilot(data).warrantsMoreTesting,true);
  assert.equal(pilot(data).paidInterest,3);
  data[2].interested=false;
  assert.equal(pilot(data).warrantsMoreTesting,false);
});
test('no known differences cannot pass the pilot gate',()=>{
  const data=batch();
  for(const firm of data)for(const pair of firm.pairs)pair.known=0;
  const r=pilot(data);
  assert.equal(r.recallPct,null);assert.equal(r.precisionPct,null);assert(!r.warrantsMoreTesting);
});
test('a missed check fails the gate, time losses stay visible',()=>{
  const data=batch();
  Object.assign(data[0].pairs[0],{missed:1,falseAlerts:1,after:1000});
  const r=pilot(data);
  assert.equal(r.precisionPct,97.5);assert.equal(r.recallPct,97.5);
  assert.equal(r.savedSeconds,-330);assert.equal(r.medianTimeSavedPct,30);
  assert(!r.warrantsMoreTesting);
});
test('reject identifiers, repeated slots, invalid counts, and unpaired evidence',()=>{
  for(const edit of [d=>d[0].company='private',d=>d[0].pairs[0].email='address',
    d=>d[0].pairs[0].missed=3,d=>d[0].slot=2,d=>d[3].pairs.pop(),d=>d[0].pairs[0].before=0]){
    const d=batch();edit(d);assert.throws(()=>pilot(d));
  }
});
