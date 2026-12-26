import {translate as t} from './copy.mjs';
const $=id=>document.getElementById(id);
async function request(endpoint,body){
  const options=body?{method:'POST',headers:{'Content-Type':'application/json','X-Satr':'1'},body:JSON.stringify(body)}:{};
  const r=await fetch('/api/'+endpoint,{...options,mode:'same-origin',cache:'no-store'});
  if(!r.ok)throw Error(({401:'denied',409:'conflict',429:'rate'})[r.status]||'service');
  return r.json();
}
export function connect(snapshot,clear){
  const panel=$('panel');
  let session=null, locked=false;
  function lockout(){
    session=null;$('requests').replaceChildren();
    $('login').hidden=false;$('members').hidden=true;$('key').value='';
  }
  async function execute(f,opening=false){
    if(locked)return;
    locked=true;$('message').textContent='';
    try{await f();}
    catch(e){
      if(e.message==='denied'){if(session)clear();lockout();if(opening)return;}
      $('message').textContent=t(['needs','denied','conflict','rate'].includes(e.message)?e.message:'service');
    }finally{locked=false;}
  }
  async function refresh(){
    session=await request('state');
    $('login').hidden=true;$('members').hidden=false;
    $('role').textContent=t(session.role)+' · '+session.tenant.slice(0,8);
    $('submit').hidden=session.role==='reviewer';
    const target=$('requests');target.replaceChildren();
    if(!session.reviews.length)target.textContent=t('empty');
    for(const row of session.reviews){
      const item=document.createElement('article'), name=document.createElement('strong'), details=document.createElement('p');
      name.textContent=t(row.status)+' · '+row.id.slice(0,8);
      details.textContent=[new Date(row.created).toISOString().slice(0,10),row.currency,row.layout,t('count')+' '+row.flags,row.lines+' '+t('row')].join(' · ');
      item.append(name,details);target.append(item);
      function button(label,handler){
        const btn=document.createElement('button');btn.className='outline';btn.textContent=t(label);
        btn.onclick=()=>execute(async()=>{await handler();await refresh();});item.append(btn);
      }
      if(row.author!==session.member && row.status==='pending' && session.role!=='analyst'){
        for(const [label,action] of [['accept','reviewed'],['sendBack','returned']])
          button(label,async()=>request('decision',{id:row.id,action,summary:await snapshot(session.tenant)}));
      }
      if(session.role==='owner')button('erase',async()=>{if(confirm(t('confirm')))await request('erase',{id:row.id});});
    }
  }
  $('team').onclick=()=>{panel.showModal();execute(refresh,true);};
  $('close').onclick=()=>panel.close();
  panel.onclose=()=>{$('key').value='';};
  $('enter').onclick=()=>execute(async()=>{
    const key=$('key').value.trim();$('key').value='';
    await request('login',{key});await refresh();
  });
  $('key').onkeydown=e=>{if(e.key==='Enter')$('enter').click();};
  $('refresh').onclick=()=>execute(refresh);
  $('submit').onclick=()=>execute(async()=>{await request('submit',await snapshot(session.tenant));await refresh();});
  $('exit').onclick=()=>execute(async()=>{try{await request('logout',{});}finally{lockout();clear();}});
}
