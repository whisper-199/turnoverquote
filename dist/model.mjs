export const money = x => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(x/100);
export function calc(a){
  const required=['hours','labor','supplies','travel','overhead','fee','fixed','target','quote','tax'];
  if(a===null||typeof a!=='object'||Array.isArray(a)||required.some(key=>!Object.hasOwn(a,key)||!Number.isFinite(a[key])))throw Error('Complete all cost, rate, quote and tax values with numbers. Enter 0 only for known zero amounts.');
  for(const [key,n] of Object.entries(a)){
    const max=key==='hours'?9999:['fee','target'].includes(key)?99:500000;
    if(!Number.isFinite(n)||n<0||n>max)throw Error('Check values: amounts must be positive or zero, and rates below 100%.');
  }
  if(a.fee+a.target>=100)throw Error('Payment fee and target margin together must be below 100%.');
  const cost=Math.round((a.hours*a.labor+a.supplies+a.travel+a.overhead)*100);
  const revenue=Math.round(a.quote*100), tax=Math.round(a.tax*100), fixed=Math.round(a.fixed*100);
  const percent=a.fee/100;
  const chargedFee=Math.round((revenue+tax)*percent)+fixed;
  const profit=revenue-cost-chargedFee;
  const needed=margin=>Math.ceil((cost+fixed+tax*percent)/(1-percent-margin)-1e-9);
  return {cost,revenue,tax,profit,total:revenue+tax,margin:revenue===0?null:profit/revenue,breakEven:needed(0),targetPrice:needed(a.target/100)};
}
