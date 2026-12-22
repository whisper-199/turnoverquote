import {calc,money} from './model.mjs';
const $=id=>document.getElementById(id), ids=['hours','labor','supplies','travel','overhead','fee','fixed','target','business','customer','base','tax','scope'];
const extras=[['oven','Inside oven'],['fridge','Inside refrigerator'],['cabinets','Inside cabinets'],['windows','Interior windows']];
const fields=['hours','labor','supplies','travel','overhead','fee','fixed','target'];
const labels={hours:'Worker-hours',labor:'Labor cost per hour',supplies:'Supplies',travel:'Travel and parking',overhead:'Other job costs',fee:'Payment fee',fixed:'Fixed payment fee',target:'Target margin',base:'Base move-out clean',tax:'Tax amount',...Object.fromEntries(extras.map(([id,label])=>[id+'-value',label+' price']))};
let output=null;
function el(tag,txt){const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e;}
for(const [id,label] of extras){
  const row=el('div');row.className='addrow';
  const wrap=el('label'),check=el('input');check.type='checkbox';check.id=id;
  wrap.append(check,el('span',label));const value=el('input');value.type='number';value.id=id+'-value';value.min='0';value.max='99999';value.step='.01';value.placeholder='0.00';value.required=true;value.disabled=true;value.setAttribute('aria-label',label+' price in dollars');
  row.append(wrap,value);$('addons').append(row);
}
const n=id=>{
  const input=$(id),value=input.value.trim(),label=labels[id];
  if(input.validity.badInput||input.validity.rangeOverflow||input.validity.rangeUnderflow||(id!=='hours'&&input.validity.stepMismatch))throw Error(`${label}: use a nonnegative amount within the allowed range, with no more than two decimal places for prices and rates.`);
  if(value===''){
    if(id==='tax')return 0;
    throw Error(`${label} is required. Enter 0 if it does not apply.`);
  }
  const number=Number(value);
  if(!Number.isFinite(number)||number<0)throw Error(`${label}: enter a valid nonnegative number.`);
  return number;
};
const textOf=id=>$(id).value.trim();
function job(){
  const list=[['Base move-out clean',n('base')]];
  for(const [id,label] of extras){if($(id).checked)list.push([label,n(id+'-value')]);}
  return list.map(([label,value])=>[label,Math.round(100*value)]);
}
function render(){
  const destinations=['cost','break-even','target-price','profit','margin'];
  $('copy-fallback').hidden=true;$('copy-fallback').value='';$('action-msg').textContent='';
  // Keep extra price controls in sync even when another required input is missing.
  for(const [id] of extras)$(id+'-value').disabled=!$(id).checked;
  try{
    const input=Object.fromEntries(fields.map(id=>[id,n(id)])),list=job();
    const quote=list.reduce((s,[,v])=>s+v,0)/100;
    const r=calc({...input,quote,tax:n('tax')});
    const quoteLines=r.tax?[...list,['Tax',r.tax]]:list;
    const label=[textOf('business'),textOf('customer')].filter(Boolean).join(' · ');
    const scope=textOf('scope');
    $('client-label').textContent=label;
    $('lines').replaceChildren(...quoteLines.map(([name,value])=>{const li=el('li');li.append(el('span',name),el('span',money(value)));return li;}));
    $('total').textContent=money(r.total);$('preview-scope').textContent=scope;
    output=r.revenue>0?['MOVE-OUT CLEANING ESTIMATE',label,...quoteLines.map(([name,value])=>name+': '+money(value)),'Estimated total: '+money(r.total),scope].filter(Boolean).join('\n'):null;
    const validMargin=r.revenue>0;
    const pct=r.margin===null?'—':new Intl.NumberFormat('en-US',{style:'percent',maximumFractionDigits:1}).format(r.margin);
    const values=[money(r.cost),money(r.breakEven),money(r.targetPrice),validMargin?money(r.profit):'—',validMargin?pct:'—'];
    destinations.forEach((id,i)=>$(id).textContent=values[i]);
    $('error').hidden=true;
    const warning=validMargin&&r.profit<0,under=validMargin&&r.revenue<r.targetPrice,zeroLabor=input.hours>0&&input.labor===0;
    $('verdict').classList.toggle('warn',!!(warning||under||zeroLabor));
    $('verdict').textContent=validMargin?(warning?'This estimate is below break-even.':under?'This estimate is below your target margin.':zeroLabor?'Review your labor cost before using this margin.':'This estimate meets your target margin.'):'Enter a quote above $0 to check the margin.';
    if(zeroLabor)$('verdict').textContent+=' Labor cost is explicitly $0 per hour; these results exclude the value of your worker-hours.';
  }catch(e){
    output=null;
    destinations.forEach(id=>$(id).textContent='—');$('total').textContent='—';$('lines').replaceChildren();$('client-label').textContent='';$('preview-scope').textContent='';
    $('error').hidden=false;$('error').textContent=e.message;$('verdict').textContent='Fix the entries above to recalculate.';$('verdict').classList.add('warn');
  }
  $('copy').disabled=$('print').disabled=!output;
}
$('quote').addEventListener('submit',e=>e.preventDefault());$('quote').addEventListener('input',render);
$('example').addEventListener('click',()=>{
  if($('quote').dataset.edited==='yes'&&!confirm('Replace the current draft with a fictional example?'))return;
  const v=[6,25,18,15,20,3,.30,25,'Bright Door Cleaning','Willow apartment',265,0,'Includes kitchen surfaces, bathrooms, floors, and the inside of the oven. Wall washing and carpet shampoo are excluded.'];
  ids.forEach((id,i)=>$(id).value=v[i]);for(const [id] of extras){$(id).checked=id==='oven';$(id+'-value').value=id==='oven'?35:'';}
  $('example-note').hidden=false;$('quote').dataset.edited='no';render();
});$('quote').addEventListener('input',()=>$('quote').dataset.edited='yes');
$('copy').addEventListener('click',async()=>{if(!output)return;const estimate=output;try{await navigator.clipboard.writeText(estimate);if(output!==estimate)return;$('action-msg').textContent='Customer estimate copied.';}catch{if(output!==estimate)return;$('copy-fallback').hidden=false;$('copy-fallback').value=estimate;$('copy-fallback').focus();$('copy-fallback').select();$('action-msg').textContent='Select and copy the estimate below.';}});
$('print').addEventListener('click',()=>{if(output)window.print();});render();
