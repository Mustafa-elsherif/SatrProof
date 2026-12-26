import {fail,csv} from './ledger.mjs';
const decode=bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes);
const sheet='xl/worksheets/sheet1.xml', shared='xl/sharedStrings.xml';
const maxBytes=4_000_000;
function ensure(cond){if(!cond)fail('workbook');}

// Only read the two XML parts needed for a single-sheet report. No extraction to disk.
export function directory(data){
  const v=new DataView(data.buffer,data.byteOffset,data.byteLength);
  const u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
  const end=data.length-22;
  ensure(end>=0 && end<maxBytes && u32(end)===0x06054b50 && !u16(end+20));
  const length=u16(end+10),start=u32(end+16);
  ensure(!u32(end+4) && length===u16(end+8) && length<=100 && start+u32(end+12)===end);
  let p=start, budget=0;
  const map=new Map();
  for(let i=0;i<length;i++){
    ensure(p+46<=end && u32(p)===0x02014b50);
    const flags=u16(p+8),method=u16(p+10),size=u32(p+24),compressed=u32(p+20),pos=u32(p+42);
    const name=decode(data.subarray(p+46,p+46+u16(p+28)));
    budget+=size;
    ensure(budget<=24_000_000 && size<=12_000_000 && name.length<180);
    ensure(!(flags&1) && [0,8].includes(method) && !map.has(name));
    ensure(!name.startsWith('/') && !name.includes('..') && !name.includes('\\'));
    ensure(!/(vbaproject|externallinks|embeddings|macrosheets|\.bin$|connections\.xml)/i.test(name));
    ensure(!/^xl\/worksheets\/[^/]+\.xml$/i.test(name) || name===sheet);
    ensure(pos+30<=start && u32(pos)===0x04034b50 && u16(pos+8)===method && u16(pos+6)===flags);
    const from=pos+30+u16(pos+26)+u16(pos+28);
    ensure(from+compressed<=start && decode(data.subarray(pos+30,pos+30+u16(pos+26)))===name);
    map.set(name,{method,size,bytes:data.subarray(from,from+compressed)});
    p+=46+u16(p+28)+u16(p+30)+u16(p+32);
  }
  ensure(p===end && map.has(sheet) && map.has('xl/workbook.xml'));
  return map;
}

async function xml({method,size,bytes}){
  let raw=bytes;
  if(method===8){
    const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
    raw=new Uint8Array(size);
    let used=0;
    try{
      for(;;){
        const {done,value}=await reader.read();
        if(done)break;
        ensure(used+value.length<=size);
        raw.set(value,used);used+=value.length;
      }
      ensure(used===size);
    }finally{await reader.cancel();}
  }
  ensure(raw.length===size);
  const str=decode(raw);
  ensure(!/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(str));
  const doc=new DOMParser().parseFromString(str,'application/xml');
  ensure(!doc.querySelector('parsererror'));
  return doc;
}

const all=(elem,tag)=>Array.from(elem.getElementsByTagNameNS('*',tag));
const content=elem=>all(elem,'t').map(c=>c.textContent).join('');
async function xlsx(data){
  const files=directory(data);
  const workbook=await xml(files.get('xl/workbook.xml')), sheets=all(workbook,'sheet');
  ensure(sheets.length===1 && sheets[0].getAttribute('name')==='SR');
  const strings=files.has(shared)?all(await xml(files.get(shared)),'si').map(content):[];
  const doc=await xml(files.get(sheet));
  if(all(doc,'f').length)fail('formula');
  const grid=[];
  for(const row of all(doc,'row')){
    const number=Number(row.getAttribute('r'));
    ensure(Number.isInteger(number) && number>0 && number<=10020 && number>grid.length);
    while(grid.length<number)grid.push([]);
    const values=grid[number-1];
    for(const cell of all(row,'c')){
      const match=/^([A-Z]{1,2})([0-9]{1,5})$/.exec(cell.getAttribute('r'));
      ensure(match && Number(match[2])===number);
      const index=[...match[1]].reduce((a,c)=>a*26+c.charCodeAt(0)-64,0)-1;
      ensure(index>=0 && index<48 && !Object.hasOwn(values,index));
      const kind=cell.getAttribute('t')||'n';
      const value=all(cell,'v')[0]?.textContent ?? '';
      ensure(['s','inlineStr','str','n','d','b'].includes(kind));
      if(kind==='s')ensure(/^\d+$/.test(value) && +value<strings.length);
      const s=kind==='inlineStr'?content(cell):kind==='s'?strings[+value]:value;
      ensure(s.length<=4096);
      values[index]=s;
    }
  }
  return grid;
}

export async function readFile(file){
  if(!file || !file.size || file.size>maxBytes)fail('size');
  const data=new Uint8Array(await file.arrayBuffer());
  if(/\.csv$/i.test(file.name))return csv(decode(data));
  if(!/\.xlsx$/i.test(file.name))fail('workbook');
  try{return await xlsx(data);}
  catch(e){if(e.message==='formula')throw e;fail('workbook');}
}
