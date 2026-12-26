// Keep cents as integers. A row is bounded to 10 whole digits and the sheet to 10,000 lines.
export function fail(code) { throw new Error(code); }
export function normal(value) {
  return String(value ?? '').trim().replace(/[٠-٩]/g, c => c.charCodeAt(0)-1632)
    .replace(/[۰-۹]/g, c => c.charCodeAt(0)-1776)
    .replaceAll('−','-').replaceAll('٬',',').replaceAll('٫','.');
}
export function money(input) {
  const v = normal(input);
  if (!/^-?(?:\d{1,10}|\d{1,3}(?:,\d{3}){1,3})(?:\.\d{1,2}0{0,10})?$/.test(v)) fail('money');
  const [whole, fraction=''] = v.replaceAll(',','').replace('-','').split('.');
  if (whole.length>10) fail('money');
  return (v.startsWith('-') ? -1:1) * (Number(whole)*100 + Number((fraction+'00').slice(0,2))) || 0;
}
export function decimal(cents) {
  if (!Number.isSafeInteger(cents)) fail('money');
  return (cents<0?'-':'')+Math.floor(Math.abs(cents)/100)+'.'+String(Math.abs(cents)%100).padStart(2,'0');
}

const key = s => String(s ?? '').trim().replace(/\s+/g,' ').toLowerCase();
const required=['order number','product type','type','currency','order amount','refundable commission',
  'non refundable commission','fixed fee','total fee','vat amount','total deduction','transferred amount'];
const summaryTypes=['payout fee','capital principle','capital principal','capital fee','capital advance',
  'released reserved amount','other charges'];
const allowed=['sale','refund','partial refund','adjustment','correction','direct transfer','chargeback',
  'chargeback reversed','insurance sale','body','refund body'];
const limits = {rows:10020, columns:48};
export function csv(text) {
  if (text.length>4_000_000 || text.includes('\0')) fail('size');
  const rows=[];
  let row=[], cell='', quoted=false, ended=false;
  text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
  function push(){
    if(row.length>=limits.columns || cell.length>4096)fail('size');
    row.push(cell); cell=''; ended=false;
  }
  for (let i=0;i<text.length;i++) {
    const ch=text[i];
    if(quoted){
      if(ch==='"'){
        if(text[i+1]==='"'){cell+='"'; i++;} else {quoted=false;ended=true;}
      } else cell+=ch;
    } else if(ch===',' || ch==='\n'){
      push();
      if(ch==='\n'){rows.push(row);row=[];if(rows.length>limits.rows)fail('size');}
    } else if(ch==='"' && !cell && !ended) quoted=true;
    else {if(ended || ch==='"')fail('format');cell+=ch;}
  }
  if(quoted)fail('format');
  if(cell || row.length || ended){push();rows.push(row);}
  return rows;
}

export function reconcile(grid, {bank='', limit='', currency=''}={}) {
  if(!Array.isArray(grid) || grid.length>limits.rows || grid.some(r=>!Array.isArray(r)||r.length>limits.columns))fail('size');
  const h=grid.slice(0,15).findIndex(r=>r.some(x=>key(x)==='order number'));
  if(h<0)fail('header');
  const fields=new Map();
  grid[h].forEach((x,i)=>{
    const k=key(x);
    if(!k)return;
    if(fields.has(k))fail('header');
    fields.set(k,i);
  });
  if(required.some(k=>!fields.has(k)) || fields.has('merchant name')===fields.has('store'))fail('header');
  const modern=fields.has('payment id');
  if(modern!==fields.has('store'))fail('header');
  const ceiling=normal(limit)==='' ? null : money(limit);
  if(ceiling!==null && (ceiling<0 || ceiling>10000))fail('limit');
  const deposit=normal(bank)==='' ? null : money(bank);
  const result={layout:modern?'2027':'legacy', currency:'', gross:0, fees:0, vat:0,
    reserve:0, adjustments:0, net:0, reported:null, deposit, gap:null, lines:0, flags:[], entries:[]};
  const seen=new Map(), breakdown=new Set();
  let closing=false;
  function issue(row,code,delta=null) {result.flags.push({row,code,delta});}
  for(let i=h+1;i<grid.length;i++){
    const row=grid[i], n=i+1;
    if(!row.some(key))continue;
    if(closing)fail('closing');
    const val=name=>String(row[fields.get(name)]??'').trim();
    const amount=k=>money(val(k));
    const kind=key(val('type')), product=key(val('product type'));
    const store=key(val('store') || val('merchant name'));
    const transferred=amount('transferred amount');
    if(!kind){
      const category=store==='other charges'?store:product;
      if(summaryTypes.includes(category)){
        if(val('order number') || val('payment id'))fail('format');
        if(val('currency') && val('currency').toUpperCase()!==result.currency)fail('currency');
        if(category==='payout fee' || category==='capital fee'){
          const diff=transferred+amount('total fee')+amount('vat amount');
          if(diff)issue(n,'summary',diff);
        }
        if(breakdown.has(category))issue(n,'repeat');
        breakdown.add(category);
        result.adjustments+=transferred;
        result.net+=transferred;
        result.entries.push({row:n,kind:category,net:transferred});
        continue;
      }
      if(!result.lines || category || val('order number') || val('payment id') ||
          !['','total','totals'].includes(store) || !val('order amount'))fail('format');
      result.reported=transferred;
      if(transferred!==result.net)issue(n,'total',result.net-transferred);
      if(amount('order amount')!==result.gross)issue(n,'gross',result.gross-amount('order amount'));
      closing=true;
      continue;
    }
    if(!allowed.includes(kind) || breakdown.size || ++result.lines>10000)fail('format');
    const unit=val('currency').toUpperCase();
    if(!['SAR','AED'].includes(unit) || (result.currency && result.currency!==unit) ||
        (currency && currency!==unit)) fail('currency');
    result.currency=unit;
    const gross=amount('order amount'), fees=amount('total fee'), vat=amount('vat amount');
    const deduction=amount('total deduction'), fixed=amount('fixed fee');
    const reserve=val('reserved amount') ? amount('reserved amount'):0;
    const commission=amount('refundable commission')+amount('non refundable commission');
    const payment=val('payment id'), order=val('order number');
    if(!['sale','refund','partial refund'].includes(kind))issue(n,'manual');
    if((kind==='sale' && gross<=0) || (kind.endsWith('refund') && gross>0))issue(n,'sign');
    if(modern && (!payment || /^0{8}-0{4}-0{4}-0{4}-0{12}$/.test(payment)))issue(n,'identifier');
    if(!payment && !order)issue(n,'missing');
    if((order || payment) && kind==='sale'){
      const id=payment ? JSON.stringify(['p',payment]) : JSON.stringify(['o',store,order]);
      if(seen.has(id))issue(n,'duplicate');
      seen.set(id,n);
    }
    for(const [code,delta] of [['fees',fees-commission-fixed],['tax',deduction-fees-vat],
      ['net',transferred-(gross-deduction-reserve)]]) if(delta)issue(n,code,delta);
    if(kind==='sale' && ceiling!==null && gross>0){
      // Upper bound in basis points, nearest cent, fixed component excluded.
      const budget=Number((BigInt(gross)*BigInt(ceiling)+5000n)/10000n);
      if(commission>budget)issue(n,'ceiling',commission-budget);
    }
    result.gross+=gross;result.fees+=fees;result.vat+=vat;
    result.reserve+=reserve;result.net+=transferred;
    result.entries.push({row:n,kind,net:transferred});
  }
  if(!closing || !result.lines)fail('closing');
  if(deposit!==null){
    result.gap=deposit-result.net;
    if(result.gap)issue(0,'bank',result.gap);
  }
  return result;
}

export function exceptions(result) {
  return ['row,check,currency,difference', ...result.flags.map(f=>
    [f.row||'bank',f.code,result.currency,f.delta===null?'':decimal(f.delta)].join(','))].join('\r\n')+'\r\n';
}
