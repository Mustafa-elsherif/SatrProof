// Only aggregate paired review timings. Use an anonymous local slot once per business.
import {readFileSync} from 'node:fs';
function valid(value){if(!value)throw Error('Use anonymous paired measurements in the documented format.');}
function exact(item,keys){
  valid(item && typeof item==='object' && Object.getPrototypeOf(item)===Object.prototype);
  valid(Object.keys(item).length===keys.length && keys.every(k=>Object.hasOwn(item,k)));
}
function integer(n,min=0,max=100000){valid(Number.isSafeInteger(n) && n>=min && n<=max);}
const rate=(a,b)=>b?Number((100*a/b).toFixed(2)):null;
function median(values){
  const sorted=values.slice().sort((a,b)=>a-b);
  return (sorted[Math.floor((sorted.length-1)/2)]+sorted[Math.floor(sorted.length/2)])/2;
}
export function pilot(businesses) {
  valid(Array.isArray(businesses) && businesses.length>0 && businesses.length<=100);
  const slots=new Set(), savings=[];
  let paidInterest=0,known=0,missed=0,falseAlerts=0,savedSeconds=0,offices=0,stores=0;
  for(const business of businesses){
    exact(business,['slot','segment','interested','pairs']);
    integer(business.slot,1,100);
    valid(!slots.has(business.slot));slots.add(business.slot);
    valid(['office','store'].includes(business.segment));
    valid(typeof business.interested==='boolean');
    business.segment==='office'?offices++:stores++;
    if(business.interested)paidInterest++;
    valid(Array.isArray(business.pairs)&&business.pairs.length===2);
    for(const row of business.pairs){
      exact(row,['before','after','known','missed','falseAlerts']);
      integer(row.before,1,86400);integer(row.after,1,86400);
      integer(row.known);integer(row.missed,0,row.known);integer(row.falseAlerts);
      known+=row.known;missed+=row.missed;falseAlerts+=row.falseAlerts;
      savedSeconds+=row.before-row.after;
      savings.push((row.before-row.after)/row.before);
    }
  }
  const gain=median(savings);
  return {offices,stores,reviews:savings.length,paidInterest,savedSeconds,
    medianTimeSavedPct:rate(gain,1),known,missed,falseAlerts,
    recallPct:rate(known-missed,known),precisionPct:rate(known-missed,known-missed+falseAlerts),
    warrantsMoreTesting:offices>=6 && stores>=4 && known>0 && missed===0 && gain>=0.3 && paidInterest>=3};
}
if(import.meta.main){
  try{
    const input=readFileSync(0);
    valid(input.length<=65536);
    console.log(JSON.stringify(pilot(JSON.parse(input)),null,2));
  }catch{
    console.error('Invalid input. Use anonymous paired timings, as in tests/pilot.test.mjs.');process.exitCode=1;
  }
}
