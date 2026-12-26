import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
import {example} from '../web/example.mjs';
import {reconcile,csv,decimal} from '../web/ledger.mjs';

export function buildCSV(count){
  const [header,first,,,,total]=example();
  const rows=[header.join(',')];
  for(let i=0;i<count;i++){
    const row=[...first];row[0]='test-'+i;row[1]='payment-'+i;
    rows.push(row.join(','));
  }
  for(const [k,n] of Object.entries({'Order Amount':100000,'Refundable Commission':2500,
    'Non Refundable Commission':1000,'Fixed Fee':100,'Total Fee':3600,
    'VAT Amount':540,'Total Deduction':4140,'Transferred amount':95860}))
    total[header.indexOf(k)]=decimal(n*count);
  rows.push(total.join(','));
  return rows.join('\r\n');
}
if(import.meta.main){
  const rows=10000, data=buildCSV(rows);
  const measurements=[];
  for(let i=0;i<13;i++){
    const start=performance.now();
    const result=reconcile(csv(data),{bank:decimal(95860*rows),limit:'3.50'});
    const elapsed=performance.now()-start;
    assert.equal(result.lines,rows);assert.equal(result.net,95860*rows);
    assert.equal(result.gap,0);assert.equal(result.flags.length,0);
    if(i>=2)measurements.push(elapsed);
  }
  measurements.sort((a,b)=>a-b);
  console.log(JSON.stringify({node:process.version,rows,bytes:Buffer.byteLength(data),
    warmups:2,runs:measurements.length,median_ms:+measurements[5].toFixed(2),slowest_ms:+measurements.at(-1).toFixed(2)},null,2));
}
