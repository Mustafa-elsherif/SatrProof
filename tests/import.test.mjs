import assert from 'node:assert/strict';
import test from 'node:test';
import {directory,readFile} from '../web/import.mjs';
import {example} from '../web/example.mjs';
import {reconcile} from '../web/ledger.mjs';

test('report as UTF-8 CSV retains the control totals and quoted fields',async()=>{
  const g=example();g[1][3]='"North, store"';
  const f=new File([g.map(r=>r.join(',')).join('\r\n')],'ledger.csv');
  assert.equal(reconcile(await readFile(f)).net,132870);
});

test('unsupported formats and large files stop before processing',async()=>{
  await assert.rejects(readFile(new File(['text'],'wrong.xlsm')),/workbook/);
  await assert.rejects(readFile(new File(['text'],'wrong.xlsx')),/workbook/);
  await assert.rejects(readFile({size:4000001}),/size/);
  await assert.rejects(readFile(new File([new Uint8Array([255])],'wrong.csv')));
  for(const n of [0,1,22,256])assert.throws(()=>directory(new Uint8Array(n)),/workbook/);
});
