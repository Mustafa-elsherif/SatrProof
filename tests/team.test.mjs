import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {store} from '../lib/store.mjs';
import {createApp} from '../server.mjs';
const summary={fingerprint:'1'.repeat(64),currency:'SAR',layout:'2027',lines:3,flags:1,balanced:true};
const error=status=>e=>e.status===status;
function fixture(t){
  let ts=Date.now();
  const db=store(':memory:',()=>ts);
  t.after(()=>db.close());
  const owner=db.create(), reviewer=db.issue(owner.tenant,'reviewer'),analyst=db.issue(owner.tenant,'analyst'),outside=db.create();
  const login=s=>db.login({key:s.key});
  const proxy=s=>{const cookie=login(s);return (action,data)=>db.dispatch(cookie,action,data);};
  return {db,owner,reviewer,analyst,boss:proxy(owner),read:proxy(reviewer),user:proxy(analyst),other:proxy(outside),advance:d=>ts+=d};
}

test('review is tenant bound and requires a second member with the same run',t=>{
  const {boss,other,read,user}=fixture(t);
  const {id}=boss('submit',summary);
  assert.equal(other('state').reviews.length,0);
  assert.equal(read('state').reviews.length,1);
  assert.doesNotMatch(JSON.stringify(read('state')),/fingerprint|secret/);
  const action={id,action:'reviewed',summary};
  for(const act of [other,boss])assert.throws(()=>act('decision',action),error(409));
  assert.throws(()=>user('decision',action),error(403));
  assert.throws(()=>read('decision',{...action,summary:{...summary,flags:0}}),error(409));
  assert.throws(()=>read('decision',{...action,summary:{...summary,fingerprint:'f'.repeat(64)}}),error(409));
  read('decision',action);
  assert.throws(()=>read('decision',action),error(409));
  assert.equal(user('state').reviews[0].status,'reviewed');
  assert.throws(()=>other('erase',{id}),error(404));
  assert.throws(()=>user('erase',{id}),error(403));
  boss('erase',{id});
  assert.equal(boss('state').reviews.length,0);
});

test('explicit allowlist blocks customer fields, malformed claims and repeat submission',t=>{
  const {user,read,other}=fixture(t);
  assert.throws(()=>read('submit',summary),error(403));
  for(const bad of [{file:'private'}, {currency:'USD'}, {balanced:'1'}, {lines:123456}, {fingerprint:'unsafe'}, {flags:0.4}]){
    assert.throws(()=>user('submit',{...summary,...bad}),error(400));
  }
  user('submit',summary);
  assert.throws(()=>user('submit',summary),error(409));
  other('submit',summary);
  assert.equal(other('state').reviews.length,1);
});

test('one active key session, idle timeout and logout',t=>{
  const {boss,db,owner,user,advance}=fixture(t);
  const sid=db.login({key:owner.key});
  assert.throws(()=>boss('state'),error(401));
  db.dispatch(sid,'logout',{});
  assert.throws(()=>db.dispatch(sid,'state'),error(401));
  advance(30*60000);
  assert.throws(()=>user('state'),error(401));
});
test('trial expiry, renewal, seat revocation and workspace deletion',t=>{
  const {db,owner,analyst,user,read,advance}=fixture(t);
  user('submit',summary);
  assert.equal(db.revoke(owner.tenant,analyst.member),1);
  assert.throws(()=>user('state'),error(401));
  advance(14*86400000);
  assert.throws(()=>db.login({key:owner.key}),error(401));
  db.extend(owner.tenant,30);
  advance(16*86400000);db.prune();
  const sid=db.login({key:owner.key});
  assert.equal(db.dispatch(sid,'state').reviews.length,0);
  db.delete(owner.tenant);
  assert.throws(()=>db.dispatch(sid,'state'),error(401));
  assert.throws(()=>read('state'),error(401));
});

test('file store survives a restart without persisting raw seat keys or cookies',t=>{
  const dir=mkdtempSync(join(tmpdir(),'satr-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'test.sqlite');
  let db=store(path);
  const account=db.create(),sid=db.login({key:account.key});
  db.dispatch(sid,'submit',summary);db.close();
  const data=readFileSync(path);
  assert(!data.includes(account.key));assert(!data.includes(sid));
  db=store(path);assert.equal(db.dispatch(sid,'state').reviews.length,1);db.close();
});

async function httpFixture(t){
  const {db,owner}=fixture(t);
  const origin='https://workspace.example';
  const server=createApp(db,origin);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  // Exercise the TLS-terminating proxy boundary without making external requests.
  const {request}=await import('node:http');
  function call(path,data,headers={}){
    return new Promise((resolve,reject)=>{
      const req=request({port:server.address().port,host:'127.0.0.1',path,method:data?'POST':'GET',
        headers:{host:'workspace.example',origin,'x-satr':'1','content-type':'application/json',...headers}},res=>{
        let body='';res.on('data',ch=>body+=ch);
        res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body}));
      });req.on('error',reject);req.end(data?JSON.stringify(data):undefined);
    });
  }
  return {call,body:{key:owner.key}};
}

test('API isolation, request limits, session flags, no raw files or credentials in responses',async t=>{
  const {call,body}=await httpFixture(t);
  assert.equal((await call('/api/state')).status,401);
  for(const path of ['/data/workspace.sqlite','/.git/config','/../server.mjs','/lib/store.mjs'])assert.equal((await call(path)).status,404);
  assert.equal((await call('/api/login',body,{origin:'https://other.example'})).status,403);
  assert.equal((await call('/api/login',body,{'x-satr':'0'})).status,403);
  assert.equal((await call('/api/login',body,{host:'else.example'})).status,403);
  assert.equal((await call('/api/login',body,{'content-type':'text/plain'})).status,415);
  assert.equal((await call('/api/login',{key:'a'.repeat(1000)})).status,413);
  const resp=await call('/api/login',body);
  assert.equal(resp.status,200);
  const raw=resp.headers['set-cookie'][0];
  assert.match(raw,/^__Host-satr=.*HttpOnly.*Path=\/.*SameSite=Strict.*Secure/);
  assert.equal(resp.headers['cache-control'],'no-store');
  assert.match(resp.headers['content-security-policy'],/frame-ancestors 'none'/);
  assert(!resp.body.includes(body.key));
  const cookie=raw.split(';')[0];
  assert.equal((await call('/api/submit',summary,{cookie})).status,200);
  assert.equal((await call('/api/state',null,{cookie})).status,200);
  assert.equal((await call('/api/logout',{},{cookie})).status,200);
  assert.equal((await call('/api/state',null,{cookie})).status,401);
});

test('login rate cap ignores spoofed forwarding headers',async t=>{
  const {call}=await httpFixture(t);
  for(let i=0;i<12;i++)assert.equal((await call('/api/login',{key:'invalid'},{'x-forwarded-for':'192.0.2.'+i})).status,401);
  assert.equal((await call('/api/login',{key:'x'})).status,429);
});

test('production rejects cleartext configuration and development rejects public binds',t=>{
  const {db}=fixture(t);
  for(const value of ['http://site.example','https://user:pw@site.example','https://site.example/path'])
    assert.throws(()=>createApp(db,value));
  assert.throws(()=>createApp(db,'http://0.0.0.0:8888',true));
});
