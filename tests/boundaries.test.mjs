import assert from 'node:assert/strict';
import test from 'node:test';
import {buildCSV} from '../tools/load-check.mjs';
import {csv,reconcile} from '../web/ledger.mjs';
import {example} from '../web/example.mjs';
import {store} from '../lib/store.mjs';

test('reject a statement just beyond the transaction limit',()=>{
  assert.throws(()=>reconcile(csv(buildCSV(10001))),/format/);
});
test('row limits, monetary precision and 10,000 independent entries',()=>{
  const input=buildCSV(10000);
  const a=reconcile(csv(input),{bank:'9585999.99',limit:'3.49'});
  assert.equal(a.flags.length,10001);
  assert.equal(a.gap,-1);
  assert.equal(a.net,958600000);
  assert(a.flags.slice(0,-1).every(f=>f.delta===10));
});
test('column permutation must not change either totals or findings',()=>{
  const data=example({reserve:true});
  const opts={bank:'25.45',limit:'2.00'};
  const expected=reconcile(data,opts);
  for(let i=0;i<data[0].length;i++){
    assert.deepEqual(reconcile(data.map(r=>r.slice(i).concat(r.slice(0,i))),opts),expected);
  }
});
test('fixture rows remain independent even with identical amounts',()=>{
  const g=example();
  g[1][0]='same';g[2][0]='same';
  assert.equal(reconcile(g).flags.length,0);
  const older=example({modern:false});older[1][0]='same';older[2][0]='same';
  assert.equal(reconcile(older).flags[0].code,'duplicate');
});
test('a continuously active session still reaches its hard end',t=>{
  let now=Date.now();
  const db=store(':memory:',()=>now);t.after(()=>db.close());
  const seat=db.create(),sid=db.login({key:seat.key});
  for(let i=0;i<24;i++){db.dispatch(sid,'state');now+=20*60000;}
  assert.throws(()=>db.dispatch(sid,'state'),e=>e.status===401);
});
test('usage caps are separated by workspace and rows age out',t=>{
  let now=Date.now();
  const db=store(':memory:',()=>now);t.after(()=>db.close());
  const a=db.create(40),b=db.create();
  for(let i=1;i<20;i++)db.issue(a.tenant,'reviewer');
  assert.throws(()=>db.issue(a.tenant,'reviewer'),e=>e.status===429);
  const sid=db.login({key:a.key});
  const row=i=>({currency:'SAR',lines:10,flags:0,layout:'legacy',balanced:true,fingerprint:String(i).padStart(64,'0')});
  for(let i=0;i<100;i++)db.dispatch(sid,'submit',row(i));
  assert.throws(()=>db.dispatch(sid,'submit',row(100)),e=>e.status===429);
  db.dispatch(db.login({key:b.key}),'submit',row(100));
  now+=31*86400000;db.prune();
  assert.equal(db.dispatch(db.login({key:a.key}),'state').reviews.length,0);
});
