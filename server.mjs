import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {store,reject} from './lib/store.mjs';

const mime={html:'text/html; charset=utf-8',mjs:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',
  woff2:'font/woff2',jpg:'image/jpeg',txt:'text/plain; charset=utf-8',svg:'image/svg+xml'};
const files=['index.html','site.css','ui.mjs','ledger.mjs','import.mjs','example.mjs','copy.mjs','team.mjs',
  'assets/riyadh.jpg','assets/inter.woff2','assets/regular.woff2','assets/bold.woff2','assets/plex.txt','assets/inter.txt','assets/icon.svg','credits.txt'];
const policy="default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'";
const endpoints=new Set(['login','logout','submit','decision','erase','state']);
export function createApp(db,origin,dev=false) {
  const url=new URL(origin);
  if(origin!==url.origin || (dev ? !/^http:\/\/127\.0\.0\.1:\d+$/.test(origin) : url.protocol!=='https:'))throw Error('Check PUBLIC_ORIGIN');
  const cookie=dev?'local_satr':'__Host-satr';
  const rates=new Map();
  function throttle(ip,login){
    const key=ip+(login?'-login':'-all'), now=Date.now();
    const entry=rates.get(key)??{count:0,end:now+60000};
    if(entry.end<=now){entry.count=0;entry.end=now+60000;}
    if(++entry.count>(login?12:240) || (rates.size>20000&&!rates.has(key)))reject(429);
    rates.set(key,entry);
  }
  const server=createServer({maxHeaderSize:8192,requestTimeout:15000,headersTimeout:10000},async(req,res)=>{
    const send=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(body));};
    res.setHeader('Content-Security-Policy',policy);
    res.setHeader('X-Frame-Options','DENY');res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Cache-Control','no-store');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    res.setHeader('Permissions-Policy','geolocation=(),camera=(),microphone=(),payment=()');
    if(!dev)res.setHeader('Strict-Transport-Security','max-age=31536000');
    try{
      if(req.headers.host!==url.host)reject(403);
      if(req.url==='/health'&&req.method==='GET')return send(200,{ok:true});
      if(!req.url.startsWith('/api/')){
        const file=req.url==='/'?'index.html':req.url.slice(1);
        if(!['GET','HEAD'].includes(req.method)||!files.includes(file))reject(404);
        const bytes=readFileSync(new URL('./web/'+file,import.meta.url));
        res.writeHead(200,{'Content-Type':mime[file.split('.').at(-1)]});
        return res.end(req.method==='HEAD'?undefined:bytes);
      }
      const action=req.url.slice(5);
      if(!endpoints.has(action))reject(404);
      if(req.headers['sec-fetch-site'] && req.headers['sec-fetch-site']!=='same-origin')reject(403);
      if(req.method!==(action==='state'?'GET':'POST'))reject(405);
      const ip=req.socket.remoteAddress;
      throttle(ip,false);
      let data={};
      if(req.method==='POST'){
        if(req.headers.origin!==origin || req.headers['x-satr']!=='1')reject(403);
        if(req.headers['content-type']!=='application/json')reject(415);
        if(!req.headers['content-length'] || Number(req.headers['content-length'])>900)reject(413);
        const chunks=[];
        for await(const chunk of req)chunks.push(chunk);
        try{data=JSON.parse(Buffer.concat(chunks).toString());}catch{reject();}
      }
      const sid=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookie+'='))?.slice(cookie.length+1);
      const set=(value,seconds)=>res.setHeader('Set-Cookie',cookie+'='+value+'; HttpOnly; Path=/; SameSite=Strict; Max-Age='+seconds+(dev?'':'; Secure'));
      if(action==='login'){
        throttle(ip,true);set(db.login(data),28800);return send(200,{ok:true});
      }
      const result=db.dispatch(sid,action,data);
      if(action==='logout')set('',0);
      send(200,result);
    }catch(e){
      const status=Number.isInteger(e.status)?e.status:500;
      send(status,{error:status});
    }
  });
  db.prune();
  const tick=setInterval(()=>{
    for(const [k,v] of rates)if(v.end<Date.now())rates.delete(k);
    db.prune();
  },60000).unref();
  server.on('close',()=>clearInterval(tick));
  return server;
}
if(import.meta.main){
  process.umask(0o077);
  const dev=process.env.LOCAL_ONLY==='1', port=Number(process.env.PORT||8787);
  const origin=dev?'http://127.0.0.1:'+port:process.env.PUBLIC_ORIGIN;
  if(!origin)throw Error('PUBLIC_ORIGIN is required. For local development set LOCAL_ONLY=1.');
  const db=store(resolve(process.env.DATA_DIR||'data','workspace.sqlite'));
  const server=createApp(db,origin,dev);
  server.listen(port,dev?'127.0.0.1':process.env.BIND||'127.0.0.1',()=>console.log('Ready on '+origin));
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close(()=>db.close()));
}
