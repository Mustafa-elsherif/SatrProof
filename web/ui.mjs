import {example} from './example.mjs';
import {reconcile,decimal,exceptions,money} from './ledger.mjs';
import {translate as t} from './copy.mjs';
const $=id=>document.getElementById(id);
const demo=document.documentElement.dataset.mode==='demo';
const pdf=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const amount=n=>pdf.format(n/100);
const colored=['#08766a','#d5813a','#8b68b1','#748497','#c24d2d'];
let grid=example(), file=null, result, dirty=false, error='', loadSequence=0, busy=false;
let findings=12, entries=15;

function node(parent,tag,text,cls=''){
  const child=document.createElement(tag);
  child.textContent=text;child.className=cls;parent.append(child);
  return child;
}
function download(filename,content){
  const link=document.createElement('a');
  link.download=filename;link.href=URL.createObjectURL(new Blob([content],{type:'text/csv;charset=utf-8'}));
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
function options(selected){
  const pick=$('version');pick.replaceChildren();
  for(const k of ['modern','legacy','reserve','emirates'])pick.add(new Option(t(k),k));
  pick.value=selected;pick.disabled=!!file;
}
function renderRows(){
  const list=$('findings');list.replaceChildren();
  for(const f of result.flags.slice(0,findings)){
    const line=node(list,'div','','issue');
    node(line,'small',f.row?t('row')+' '+f.row:t('deposit'));
    node(line,'span',t('f-'+f.code));
    node(line,'bdi',f.delta===null?'—':amount(f.delta)).dir='ltr';
  }
  if(findings<result.flags.length)node(list,'button',t('more'),'text').onclick=()=>{findings+=50;renderRows();};
  const tbody=$('body');tbody.replaceChildren();
  for(const r of result.entries.slice(0,entries)){
    const tr=node(tbody,'tr','');
    node(tr,'td',r.row);node(tr,'td',t(r.kind));node(tr,'td',amount(r.net)).dir='ltr';
  }
  if(result.entries.length>entries){
    const td=node(node(tbody,'tr',''),'td','');td.colSpan=3;
    node(td,'button',t('more'),'text').onclick=()=>{entries+=100;renderRows();};
  }
}
function display(){
  $('source').textContent=t(file?'local':'source');
  $('unit').textContent=result.currency;
  $('net').textContent=amount(result.net);
  const rows=[['gross',result.gross],['fees',-result.fees],['vat',-result.vat],['reserveLine',-result.reserve],['adjustments',result.adjustments]];
  $('waterfall').replaceChildren();$('segments').replaceChildren();
  const slices=[result.net,...rows.slice(1).map(r=>-r[1])];
  const showChart=!slices.some(n=>n<0) && result.gross>0 && slices.reduce((a,b)=>a+b,0)===result.gross;
  $('segments').classList.toggle('hide',!showChart);
  $('segments').setAttribute('aria-label',rows.map(([k,v])=>t(k)+' '+amount(v)).join(', '));
  let x=0;
  rows.forEach(([k,v],i)=>{
    if(showChart){
      const rect=document.createElementNS('http://www.w3.org/2000/svg','rect');
      const width=slices[i]*1000/result.gross;
      for(const [attr,val] of Object.entries({x,width,height:18,fill:colored[i]}))rect.setAttribute(attr,val);
      $('segments').append(rect);x+=width;
    }
    if(!v && i>=3)return;
    const line=node($('waterfall'),'div','','bar flow part'+i);
    node(line,'span',t(k));node(line,'bdi',amount(v)).dir='ltr';
  });
  const gap=$('bankDiff');gap.replaceChildren();
  gap.className='bar '+(result.gap?'alert':'ok');
  node(gap,'strong',t(result.gap===null?'none':result.gap>0?'positive':result.gap<0?'negative':'zero'));
  if(result.gap!==null)node(gap,'bdi',amount(Math.abs(result.gap))+' '+result.currency).dir='ltr';
  $('feedback').textContent=result.flags.length?t('count')+' · '+result.flags.length:t('noFlags');
  $('align').hidden=!!file;
  $('try').hidden=!!file;
  $('download').disabled=dirty || busy;
  if(dirty){$('bankDiff').textContent=t('stale');$('feedback').textContent=t('stale');}
  $('error').textContent=error;
  if(dirty)$('feedback').textContent=t('stale');
  renderRows();
}
function translate(){
  document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t));
  const ar=document.documentElement.lang==='ar';
  $('language').textContent=ar?'English':'عربي';$('language').lang=ar?'en':'ar';
  $('intro').textContent=t(demo?'demoIntro':'intro');$('scope').textContent=t(demo?'demoScope':'scope');
  $('privacyCopy').textContent=t(demo?'privacyDemo':'privacyCopy');
  $('try').className=demo?'primary':'text';
  options($('version').value||'modern');
  display();
}
function calculate(){
  try{
    result=reconcile(grid,{bank:$('bank').value,limit:$('limit').value});
    dirty=false;error='';findings=12;entries=15;
  }catch(e){dirty=true;error=t(e.message)+' '+t('stale');}
  display();
}
function reset(){
  ++loadSequence;file=null;busy=false;grid=example();$('file').value='';
  $('bank').value='1308.70';$('limit').value='3.50';$('entries').open=false;
  options('modern');calculate();
}
$('version').onchange=()=>{
  if(file)return;
  const v=$('version').value, currency=v==='emirates'?'AED':'SAR';
  if(result.currency!==currency)$('bank').value=currency==='AED'?'1314.90':'1308.70';
  grid=example({modern:v!=='legacy',reserve:v==='reserve',currency});calculate();
};
$('language').onclick=()=>{
  const root=document.documentElement;
  root.lang=root.lang==='ar'?'en':'ar';root.dir=root.lang==='ar'?'rtl':'ltr';
  error=dirty?t('stale'):'';translate();
};
for(const key of ['bank','limit']){
  $(key).oninput=()=>{dirty=true;$('download').disabled=true;$('bankDiff').textContent=t('stale');$('feedback').textContent=t('stale');};
  $(key).onkeydown=e=>{if(e.key==='Enter')calculate();};
}
$('run').onclick=calculate;
$('reset').onclick=reset;
$('try').onclick=()=>{if(file)reset();};
$('align').onclick=()=>{if(!file){$('bank').value=decimal(result.net);calculate();}};
$('download').onclick=()=>{if(!dirty && !busy)download('satrproof-findings.csv',exceptions(result));};
$('public').hidden=!demo;
reset();translate();

if(!demo){
  const {readFile}=await import('./import.mjs');
  const {connect}=await import('./team.mjs');
  for(const key of ['team','template','load'])$(key).hidden=false;
  $('template').onclick=()=>download('satrproof-example.csv',example().map(r=>r.join(',')).join('\r\n')+'\r\n');
  $('file').onchange=async e=>{
    const pending=e.target.files[0];e.target.value='';if(!pending)return;
    const seq=++loadSequence;busy=true;$('download').disabled=true;
    try{
      const parsed=await readFile(pending);
      if(seq!==loadSequence)return;
      const r=reconcile(parsed);
      file=pending;grid=parsed;result=r;error='';dirty=false;entries=15;findings=12;
      $('bank').value='';$('limit').value='';$('entries').open=false;
      options(r.layout==='2027'?'modern':'legacy');
      if(parsed.some(row=>row.some(k=>String(k).trim().toLowerCase()==='reserved amount'))){
        $('version').selectedOptions[0].textContent+=' · '+t('reserve');
      }
      $('review').scrollIntoView();
    }catch(e){
      if(seq!==loadSequence)return;
      const reason=t(e.message);error=t('badImport')+' '+(reason===e.message?t('format'):reason);
      dirty=true;
    }finally{
      if(seq===loadSequence){busy=false;display();if(error)$('error').scrollIntoView({block:'center'});}
    }
  };
  connect(async tenant=>{
    if(dirty || busy || !file || result.deposit===null)throw Error('needs');
    const limit=$('limit').value.trim();
    const params=JSON.stringify([tenant,result.deposit,limit?money(limit):null]);
    const data=new Blob([params,file]);
    const digest=await crypto.subtle.digest('SHA-256',await data.arrayBuffer());
    const fingerprint=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
    return {currency:result.currency,layout:result.layout,flags:result.flags.length,lines:result.lines,
      balanced:result.gap===0,fingerprint};
  },reset);
}
