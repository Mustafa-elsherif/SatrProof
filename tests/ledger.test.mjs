import test from 'node:test';
import assert from 'node:assert/strict';
import {csv,money,reconcile,decimal,exceptions} from '../web/ledger.mjs';
import {example} from '../web/example.mjs';

test('Arabic separators, Arabic and Persian digits, signed cents and grouping',()=>{
  for(const s of ['١٬٢٣٤٫٥٠','1234.5','۱۲۳۴.۵۰۰','1,234.50'])assert.equal(money(s),123450);
  assert.equal(decimal(money('−0.01')),'-0.01');
  for(const s of ['1.001','','1.0.0','1e2','10,20','1,23,000','-','--3','10000000000','NaN','1+1'])
    assert.throws(()=>money(s),/money/);
});

test('CSV interprets quotes, commas and newlines while rejecting malformed input',()=>{
  assert.deepEqual(csv('\ufeffx,y\r\n"a,\n""q""",b'),[['x','y'],['a,\n"q"','b']]);
  for(const s of ['"missing','"x"z','a"b','\0','a'.repeat(4097),','.repeat(48)])assert.throws(()=>csv(s));
});

for(const modern of [true,false])for(const reserve of [true,false])for(const shift of [true,false]){
  test('map by name '+JSON.stringify({modern,reserve,shift}),()=>{
    const g=example({modern,reserve,shift});
    const r=reconcile([...Array.from({length:10},()=>[]),...g.map(row=>['',...row])]);
    assert.equal(r.net,reserve?128560:132870);
    assert.equal(r.gross,140000);assert.equal(r.reserve,reserve?5000:0);
    assert.equal(r.layout,modern?'2027':'legacy');
    assert.equal(r.gap,null);assert.deepEqual(r.flags,[]);
  });
}

test('a matching bank deposit does not conceal commission above an entered ceiling',()=>{
  const r=reconcile(example(),{bank:'1328.70',limit:'٣٫٥٠'});
  assert.deepEqual(r.flags,[{row:3,code:'ceiling',delta:300}]);
  assert.equal(r.gap,0);
  assert.equal(reconcile(example(),{bank:'1308.70'}).gap,-2000);
  assert.throws(()=>reconcile(example(),{limit:'100.01'}));
});

test('no product references, spreadsheet formulas, or merchant names in exports',()=>{
  const g=example();
  g[2][0]='=UNSAFE()';g[2][1]=g[1][1];g[2][3]='PRIVATE';
  const result=reconcile(g);
  assert.equal(result.flags[0].code,'duplicate');
  assert.doesNotMatch(JSON.stringify(result)+exceptions(result),/UNSAFE|PRIVATE|PAY-SP|SP-101/);
});

test('inconsistent cents and total trigger distinct findings',()=>{
  const g=example();
  g[1][g[0].indexOf('Transferred amount')]='958.59';
  assert.deepEqual(reconcile(g).flags.map(f=>f.code),['net','total']);
  const t=example();t[4][t[0].indexOf('Total Fee')]='6.50';
  assert.equal(reconcile(t).flags[0].code,'summary');
});

test('stop on mixed currencies, schema drift, unknown types and ambiguous trailers',()=>{
  for(const mutate of [g=>g[0].push(' Type '),g=>g[0].splice(1,1),g=>g.pop(),
    g=>g.push(g[1]),g=>g[2][7]='KWD',g=>g[2][7]='AED',g=>g[2][6]='unknown',
    g=>g[4][5]='Other',g=>g[1][8]='@SUM(A1)',g=>g[0][3]='merchant name']){
    const g=example();mutate(g);assert.throws(()=>reconcile(g));
  }
});

test('single currency per run with explicit confirmation of denomination',()=>{
  const g=example({currency:'AED'});
  assert.equal(reconcile(g,{currency:'AED'}).currency,'AED');
  assert.throws(()=>reconcile(g,{currency:'SAR'}),/currency/);
});

test('AED fixture uses its own illustrative charges with and without reserves',()=>{
  const r=reconcile(example({currency:'AED'}),{bank:'1334.90'});
  assert.equal(r.vat,280);assert.equal(r.net,133490);assert.deepEqual(r.flags,[]);
  assert.equal(reconcile(example({currency:'AED',reserve:true})).net,129120);
});
