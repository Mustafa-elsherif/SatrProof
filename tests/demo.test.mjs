import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const site=join(mkdtempSync(join(tmpdir(),'satr-')),'site');
execFileSync(process.execPath,['tools/edition.mjs','demo',site]);
const load=name=>import(pathToFileURL(join(site,name)).href);
const {reconcile,exceptions}=await load('ledger.mjs');
const {example}=await load('example.mjs');
test('trial data stays separate from the workspace',()=>{
  const names=readdirSync(site);
  for(const name of names.filter(x=>/\.(html|mjs)$/.test(x))){
    const s=readFileSync(join(site,name),'utf8');
    assert.doesNotMatch(s,/\bfetch\(|\/api\/|type="file"|\bXMLHttpRequest|localStorage|sessionStorage|sendBeacon|<iframe|<form/i);
  }
  assert.match(readFileSync(join(site,'index.html'),'utf8'),/connect-src 'none'/);
});
test('changing the deposit resolves only the bank difference',()=>{
  for(const [config,net] of [[{},132870],[{modern:false},132870],[{reserve:true},128560],[{currency:'AED'},133490]]){
    const r=reconcile(example(config),{bank:'١٣٠٨٫٧٠',limit:'3.50'});
    assert.equal(r.net,net);
    assert.deepEqual(r.flags.map(x=>x.code),['ceiling','bank']);
    const exact=reconcile(example(config),{bank:(net/100).toFixed(2),limit:'3.50'});
    assert.deepEqual(exact.flags,[{row:3,code:'ceiling',delta:300}]);
    assert.doesNotMatch(exceptions(exact),/SP-101|PAY-/);
    assert.throws(()=>reconcile(example(config),{bank:'1.456',limit:'0'}));
  }
});
