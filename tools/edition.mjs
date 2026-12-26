// Build to a new directory using an allowlist. No seats, database or deployment keys.
import {mkdirSync,readFileSync,copyFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {example} from '../web/example.mjs';
import {reconcile} from '../web/ledger.mjs';
const [edition,target]=process.argv.slice(2);
if(!target||!['demo','solo'].includes(edition))throw Error('Supply demo or solo and a new output folder');
const sample=edition==='demo';
const dest=resolve(target);
mkdirSync(dest);mkdirSync(resolve(dest,'assets'));
const read=f=>readFileSync('web/'+f,'utf8');
const write=(f,s)=>writeFileSync(resolve(dest,f),s,{flag:'wx'});
for(const f of ['site.css','credits.txt','assets/icon.svg','assets/riyadh.jpg','assets/regular.woff2',
  'assets/bold.woff2','assets/plex.txt','assets/inter.woff2','assets/inter.txt'])copyFileSync('web/'+f,resolve(dest,f));
let html=read('index.html').replace('data-mode="workspace"','data-mode="'+edition+'"')
  .replace("connect-src 'self'","connect-src 'none'").replace(/<dialog[\s\S]+?<\/dialog>/,'')
  .replace(/<button class="primary" id="team"[^>]*><\/button>/,'');
let js=read('ui.mjs').split('  connect(async tenant=>')[0].replace("  const {connect}=await import('./team.mjs');\n",'')
  .replace("['team','template','load']","['template','load']");
if(sample){
  html=html.replace(/<label class="primary" id="load".*?<\/label>/,'')
    .replace(/<button id="template"[^>]*><\/button>/,'');
  js=js.split('if(!demo){')[0].replace("$('file').value='';","");
  const canned={};
  for(const [name,config] of Object.entries({legacy:{modern:false},modern:{},reserve:{reserve:true},emirates:{currency:'AED'}})){
    const g=example(config);
    canned[name]={...reconcile(g),sales:g.slice(1,3).map((row,i)=>{
      const lookup=key=>Math.round(100*Number(row[g[0].indexOf(key)]));
      return [i+2,lookup('Order Amount'),lookup('Refundable Commission')+lookup('Non Refundable Commission')];
    })};
  }
  write('example.mjs',"export function example({modern=true,reserve=false,currency='SAR'}={}){\n  return currency==='AED'?'emirates':reserve?'reserve':modern?'modern':'legacy';\n}\n");
  const common=read('ledger.mjs');
  const code=[
    common.split('const key =')[0],
    'const examples='+JSON.stringify(canned,null,2)+';',
    'export function reconcile(id,{bank,limit}){',
    '  const r=structuredClone(examples[id]);',
    "  const cap=normal(limit)===''?null:money(limit);",
    "  if(cap!==null && (cap<0 || cap>10000))fail('limit');",
    '  if(cap!==null)for(const [row,gross,fee] of r.sales){',
    '    const delta=fee-Math.floor((gross*cap+5000)/10000);',
    "    if(delta>0)r.flags.push({row,code:'ceiling',delta});",
    '  }',
    "  if(normal(bank)!==''){",
    '    r.deposit=money(bank);r.gap=r.deposit-r.net;',
    "    if(r.gap)r.flags.push({row:0,code:'bank',delta:r.gap});",
    '  }',
    '  return r;',
    '}',
    common.slice(common.indexOf('export function exceptions'))
  ];
  write('ledger.mjs',code.join('\n'));
}else{
  js=js.replace("t(demo?'privacyDemo':'privacyCopy')","t('privacySolo')")+'}\n';
  for(const f of ['import.mjs','ledger.mjs','example.mjs'])write(f,read(f));
}
const copy=read('copy.mjs').replace(/  loginInfo:[\s\S]*?(?=  more:)/,'');
write('copy.mjs',copy);
write('ui.mjs',js);
write('index.html',html);
if(/\/api\/|team\.mjs|<dialog|id="team"/.test(html+js) || (sample && /id="file"|readFile\(/.test(html+js)))throw Error('Private interface in static build');
