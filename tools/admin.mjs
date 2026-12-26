import {store} from '../lib/store.mjs';
import {resolve} from 'node:path';
process.umask(0o077);
const [action,tenant,value]=process.argv.slice(2);
const db=store(resolve(process.env.DATA_DIR||'data','workspace.sqlite'));
try{
  db.prune();
  let result;
  switch(action){
    case 'create': result=db.create(Number(tenant||14));break;
    case 'issue': result=db.issue(tenant,value);break;
    case 'list': result=db.seats(tenant);break;
    case 'extend': result=db.extend(tenant,Number(value));break;
    case 'revoke': result=db.revoke(tenant,value);break;
    case 'delete': if(value!=='--confirm')throw Error();result=db.delete(tenant);break;
    default: throw Error();
  }
  if(!result)throw Error();
  console.log(JSON.stringify(result));
}catch{
  console.error('Use create [days], issue ID analyst|reviewer|owner, list ID, extend ID days, revoke ID SEAT or delete ID --confirm.');
  process.exitCode=1;
}finally{db.close();}
