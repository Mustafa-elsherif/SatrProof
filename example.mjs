export function example({modern=true,reserve=false,currency='SAR'}={}){
  return currency==='AED'?'emirates':reserve?'reserve':modern?'modern':'legacy';
}
