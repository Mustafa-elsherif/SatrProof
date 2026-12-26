import {example} from '../web/example.mjs';
import {reconcile, money} from '../web/ledger.mjs';
import assert from 'node:assert/strict';
// The reference importer assumes the pre-change, non-reserve column R,
// i.e. position 16 when the export begins at B. Empty cells default to zero.
let fixed=0, byName=0, detected=0;
for(const modern of [false,true]) for(const variant of ['ordinary','reserve','store']) {
  const reserve=variant==='reserve', shift=variant==='store';
  const g=example({modern,reserve});
  if (shift) {
    const afterDate=g[0].indexOf('Sale/Refund Date')+1;
    g.forEach((r,i)=>r.splice(afterDate,0,i===0?'Merchant ID':i<4?'0001':''));
  }
  const expected=reserve?128560:132870;
  const positional=g.slice(1,-1).reduce((sum,row)=>sum+money(row[16]||0),0);
  if(positional===expected)fixed++;
  const result=reconcile(g);
  if(result.net===expected && result.flags.length===0)byName++;
  const c=g[0].indexOf('Transferred amount');
  g[1][c]=reserve?'908.59':'958.59';
  if(reconcile(g).flags.some(f=>f.code==='net' && f.delta===-1))detected++;
}
assert.deepEqual([fixed,byName,detected],[1,6,6]);
console.log({cases:6,fixed,byName,detected});
