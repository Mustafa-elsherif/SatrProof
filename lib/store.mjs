import { DatabaseSync } from 'node:sqlite';
import { randomBytes, createHash, randomUUID } from 'node:crypto';
import { mkdirSync, chmodSync } from 'node:fs';
import { dirname } from 'node:path';

const minute=60000, day=1440*minute;
const token=()=>randomBytes(32).toString('base64url');
const digest=value=>createHash('sha256').update(value).digest('hex');
const roleNames=['owner','analyst','reviewer'];
export function reject(status=400){throw Object.assign(new Error('Rejected'),{status});}
function check(input,keys) {
  if(!input || Object.getPrototypeOf(input)!==Object.prototype ||
     Object.keys(input).sort().join('|')!==[...keys].sort().join('|') ||
     keys.some(k=>!Object.hasOwn(input,k)))reject();
}
function validDays(n){if(!Number.isInteger(n)||n<1||n>366)reject();}
function reviewFields(data){
  check(data,['fingerprint','currency','lines','flags','layout','balanced']);
  if(!['SAR','AED'].includes(data.currency) || !['legacy','2027'].includes(data.layout) ||
    !Number.isInteger(data.lines) || data.lines<1 || data.lines>10000 ||
    !Number.isInteger(data.flags) || data.flags<0 || data.flags>100000 ||
    typeof data.balanced!=='boolean' || typeof data.fingerprint!=='string' ||
    !/^[a-f0-9]{64}$/.test(data.fingerprint))reject();
}

// An operator provisions a seat with a random key. No passwords or email database.
export function store(file, clock=Date.now) {
  if(file!==':memory:')mkdirSync(dirname(file),{recursive:true,mode:0o700});
  const db=new DatabaseSync(file);
  if(file!==':memory:')chmodSync(file,0o600);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000; PRAGMA secure_delete=ON;');
  db.exec([
    'CREATE TABLE IF NOT EXISTS workspace(id TEXT PRIMARY KEY, expires INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS seat(id TEXT PRIMARY KEY,tenant TEXT NOT NULL REFERENCES workspace ON DELETE CASCADE,role TEXT NOT NULL,secret TEXT UNIQUE NOT NULL)',
    'CREATE TABLE IF NOT EXISTS session(id TEXT PRIMARY KEY,member TEXT NOT NULL REFERENCES seat ON DELETE CASCADE,ends INTEGER NOT NULL,used INTEGER NOT NULL)',
    'CREATE TABLE IF NOT EXISTS review(id TEXT PRIMARY KEY,tenant TEXT NOT NULL REFERENCES workspace ON DELETE CASCADE,author TEXT NOT NULL,created INTEGER NOT NULL,fingerprint TEXT NOT NULL,currency TEXT NOT NULL,lines INTEGER NOT NULL,flags INTEGER NOT NULL,layout TEXT NOT NULL,balanced INTEGER NOT NULL,status TEXT NOT NULL,reviewer TEXT,updated INTEGER, UNIQUE(tenant,fingerprint))',
    'CREATE INDEX IF NOT EXISTS by_tenant ON review(tenant,created)',
    'CREATE INDEX IF NOT EXISTS by_seat ON seat(tenant)'
  ].join(';'));
  const get=(sql,...args)=>db.prepare(sql).get(...args);
  const exec=(sql,...args)=>db.prepare(sql).run(...args);
  function prune(){
    const now=clock();
    exec('DELETE FROM session WHERE ends<=? OR used<=?',now,now-30*minute);
    exec('DELETE FROM review WHERE created<=?',now-30*day);
    exec('DELETE FROM workspace WHERE expires<=?',now-30*day);
  }
  function issue(tenant,role) {
    if(!roleNames.includes(role)||!get('SELECT id FROM workspace WHERE id=? AND expires>?',tenant,clock()))reject();
    if(get('SELECT count(*) AS n FROM seat WHERE tenant=?',tenant).n>=20)reject(429);
    const key='sp_'+token(),member=randomUUID();
    exec('INSERT INTO seat VALUES(?,?,?,?)',member,tenant,role,digest(key));
    return {tenant,member,role,key};
  }
  function login(data) {
    check(data,['key']);
    if(typeof data.key!=='string' || !/^sp_[A-Za-z0-9_-]{43}$/.test(data.key))reject(401);
    const row=get('SELECT s.id FROM seat s JOIN workspace w ON w.id=s.tenant WHERE secret=? AND w.expires>?',digest(data.key),clock());
    if(!row)reject(401);
    const sid=token();
    exec('DELETE FROM session WHERE member=?',row.id);
    exec('INSERT INTO session VALUES(?,?,?,?)',digest(sid),row.id,clock()+8*60*minute,clock());
    return sid;
  }
  function identity(sid) {
    if(!sid)reject(401);
    const now=clock();
    const u=get('SELECT s.id AS member,s.tenant,s.role,w.expires FROM session x JOIN seat s ON x.member=s.id JOIN workspace w ON s.tenant=w.id WHERE x.id=? AND w.expires>? AND x.ends>? AND x.used>?',digest(sid),now,now,now-30*minute);
    if(!u)reject(401);
    if(exec('UPDATE session SET used=? WHERE id=?',now,digest(sid)).changes!==1)reject(401);
    return u;
  }
  function dispatch(sid,action,data){
    const {tenant,role,member,expires}=identity(sid);
    const now=clock();
    if(action==='state'){
      const reviews=db.prepare('SELECT id,author,created,currency,lines,flags,layout,balanced,status,reviewer,updated FROM review WHERE tenant=? AND created>? ORDER BY created DESC LIMIT 100').all(tenant,now-day*30);
      return {tenant,member,role,expires,reviews};
    }
    if(action==='logout'){
      check(data,[]);exec('DELETE FROM session WHERE id=?',digest(sid));return {};
    }
    if(action==='submit'){
      if(role==='reviewer')reject(403);
      reviewFields(data);
      if(get('SELECT count(*) AS n FROM review WHERE tenant=? AND created>?',tenant,now-30*day).n>=100)reject(429);
      const id=randomUUID();
      const r=exec("INSERT OR IGNORE INTO review VALUES(?,?,?,?,?,?,?,?,?,?,'pending',NULL,NULL)",
        id,tenant,member,now,data.fingerprint,data.currency,data.lines,data.flags,data.layout,Number(data.balanced));
      if(!r.changes)reject(409);
      return {id};
    }
    if(action==='decision'){
      check(data,['id','action','summary']);
      if(role==='analyst')reject(403);
      if(!['reviewed','returned'].includes(data.action)||typeof data.id!=='string')reject();
      reviewFields(data.summary);
      const q=data.summary;
      const r=exec("UPDATE review SET reviewer=?,status=?,updated=? WHERE id=? AND tenant=? AND author<>? AND status='pending' AND created>? AND fingerprint=? AND currency=? AND lines=? AND flags=? AND layout=? AND balanced=?",
        member,data.action,now,data.id,tenant,member,now-day*30,q.fingerprint,q.currency,q.lines,q.flags,q.layout,Number(q.balanced));
      if(!r.changes)reject(409);
      return {status:data.action};
    }
    if(action==='erase'){
      check(data,['id']);if(role!=='owner')reject(403);
      if(typeof data.id!=='string'||!exec('DELETE FROM review WHERE id=? AND tenant=?',data.id,tenant).changes)reject(404);
      return {};
    }
    reject(404);
  }
  return {
    create(days=14){validDays(days);const id=randomUUID();exec('INSERT INTO workspace VALUES(?,?)',id,clock()+days*day);return issue(id,'owner');},
    issue, login, dispatch, prune,
    seats(tenant){return db.prepare('SELECT id,role FROM seat WHERE tenant=?').all(tenant);},
    revoke(tenant,id){return exec('DELETE FROM seat WHERE tenant=? AND id=?',tenant,id).changes;},
    extend(tenant,days){validDays(days);return exec('UPDATE workspace SET expires=max(expires,?)+? WHERE id=? AND expires>?',clock(),days*day,tenant,clock()-30*day).changes;},
    delete(tenant){return exec('DELETE FROM workspace WHERE id=?',tenant).changes;},
    close(){db.close();}
  };
}
