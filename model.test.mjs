import test from 'node:test';
import assert from 'node:assert/strict';
import {calc} from './dist/model.mjs';

const example={hours:6,labor:25,supplies:18,travel:15,overhead:20,fee:3,fixed:.3,target:25,quote:300,tax:0};
const required=Object.keys(example);

test('fictional move-out estimate retains the existing amounts and margin',()=>{
  const x=calc(example);
  assert.equal(x.cost,20300);
  assert.equal(x.breakEven,20959);
  assert.equal(x.targetPrice,28237);
  assert.equal(x.profit,8770);
  assert.equal(x.total,30000);
  assert.equal(x.margin,8770/30000);
});

test('fees include tax; tax is not revenue',()=>{
  const x=calc({...example,tax:20});
  assert.equal(x.revenue,30000);
  assert.equal(x.tax,2000);
  assert.equal(x.total,32000);
  assert.equal(x.profit,8710);
  assert.equal(x.margin,8710/30000);
});

test('a quote below break-even reports a loss',()=>{
  const x=calc({...example,quote:180});
  assert.equal(x.profit,-2870);
  assert.ok(x.margin<0);
});

test('rejects each omitted required field instead of returning incomplete arithmetic',()=>{
  for(const field of required){
    const input={...example};
    delete input[field];
    assert.throws(()=>calc(input),undefined,field);
  }
});

test('rejects blank, whitespace, null, undefined and other nonnumeric field values',()=>{
  for(const field of required){
    for(const value of ['', '   ', null, undefined, '0', '25', false, true, [], {}]){
      assert.throws(()=>calc({...example,[field]:value}),undefined,field+': '+String(value));
    }
  }
});

test('rejects nonfinite values in every required field',()=>{
  for(const field of required){
    for(const value of [NaN, Infinity, -Infinity]){
      assert.throws(()=>calc({...example,[field]:value}),undefined,field);
    }
  }
});

test('rejects missing or non-object input and inherited-only required fields',()=>{
  for(const input of [undefined, null, 0, 'quote', [], Object.create(example)]){
    assert.throws(()=>calc(input));
  }
});

test('six worker-hours and a $300 quote reject missing labor instead of assuming zero',()=>{
  const input={...example,supplies:0,travel:0,overhead:0,fee:0,fixed:0};
  for(const labor of ['', ' ', null, undefined]){
    assert.throws(()=>calc({...input,labor}));
  }
  const withoutLabor={...input};
  delete withoutLabor.labor;
  assert.throws(()=>calc(withoutLabor));
  const x=calc(input);
  assert.equal(x.cost,15000);
  assert.equal(x.profit,15000);
  assert.equal(x.margin,.5);
});

test('explicit zero non-labor costs and rates remain valid',()=>{
  const x=calc({...example,supplies:0,travel:0,overhead:0,fee:0,fixed:0,target:0,tax:0});
  assert.equal(x.cost,15000);
  assert.equal(x.breakEven,15000);
  assert.equal(x.targetPrice,15000);
  assert.equal(x.profit,15000);
  assert.equal(x.margin,.5);
});

test('an explicitly entered zero labor rate remains distinct from missing labor',()=>{
  const x=calc({...example,labor:0,supplies:0,travel:0,overhead:0,fee:0,fixed:0});
  assert.equal(x.cost,0);
  assert.equal(x.profit,30000);
  assert.equal(x.margin,1);
});

test('zero revenue has no margin and remains finite elsewhere',()=>{
  const x=calc({...example,quote:0});
  assert.equal(x.margin,null);
  assert.equal(x.profit,-20330);
  assert.equal(x.total,0);
  assert.equal(x.breakEven,20959);
});

test('rejects negative values in every required field',()=>{
  for(const field of required){
    assert.throws(()=>calc({...example,[field]:-1}),/Check values/,field);
  }
});

test('preserves existing numeric upper bounds',()=>{
  for(const [field,value] of [['hours',10000],['fee',100],['target',100],['labor',500001],['quote',500001]]){
    assert.throws(()=>calc({...example,[field]:value}),/Check values/,field);
  }
});

test('rejects fee and target margin combinations at or above 100 percent',()=>{
  assert.throws(()=>calc({...example,fee:25,target:75}),/together must be below 100/);
  assert.throws(()=>calc({...example,fee:26,target:75}),/together must be below 100/);
});
