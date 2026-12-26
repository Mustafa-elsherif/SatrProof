// Entirely fictional examples. The public demo never needs a merchant file.
export function example({modern=true,currency='SAR',reserve=false,shift=false}={}) {
  const names=['Order Number','Sale/Refund Date','Merchant Name','Merchant Code','Product Type','Type',
    'Currency','Order Amount','Commission Rate','Refundable Commission','Non Refundable Commission',
    'Fixed Fee','Total Fee','VAT Amount','VAT Rate','Total Deduction','Transferred amount','Transfer Date'];
  const data=[
    ['SP-101','03/11/2026','A','1','Plan','sale',currency,'1000','3.50','25','10','1','36','5.40','0.15','41.40','958.60','05/11/2026'],
    ['SP-102','03/11/2026','A','1','Plan','sale',currency,'600','4.00','18','6','1','25','3.75','0.15','28.75','571.25','05/11/2026'],
    ['SP-101','04/11/2026','A','1','Plan','partial refund',currency,'-200','3.50','-5','0','0','-5','-0.75','0.15','-5.75','-194.25','05/11/2026'],
    ['','','','','Payout fee','','','','','','','','6','0.90','0.15','','-6.90',''],
    ['','','','','','','','1400','','38','16','2','56','8.40','','64.40','1328.70','']
  ];
  if(currency==='AED'){
    // A separate illustrative fee scenario. No tax or contract inference.
    const values=[['1.80','0.05','37.80','962.20'],['1.25','0.05','26.25','573.75'],
      ['-0.25','0.05','-5.25','-194.75'],['0.30','0.05','','-6.30'],['2.80','','58.80','1334.90']];
    data.forEach((r,i)=>r.splice(13,4,...values[i]));
  }
  if(modern){
    names[2]='Store';names.splice(1,0,'Payment ID');
    data.forEach(r=>r.splice(1,0,r[0]?'PAY-'+r[0]:''));
  }
  if(reserve){
    const col=names.indexOf('Transferred amount');
    names.splice(col,0,'Reserved amount');
    data.splice(3,1);
    data[0][col]=currency==='AED'?'912.20':'908.60';data.at(-1)[col]=currency==='AED'?'1291.20':'1285.60';
    data.forEach((r,i)=>r.splice(col,0,i===0 || i===3?'50':'0'));
  }
  if(shift){names.unshift('Merchant ID');data.forEach(row=>row.unshift(''));}
  return [names,...data];
}
