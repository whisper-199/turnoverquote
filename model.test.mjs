import test from 'node:test';
import assert from 'node:assert/strict';
import {calc} from './dist/model.mjs';
const example={hours:6,labor:25,supplies:18,travel:15,overhead:20,fee:3,fixed:.3,target:25,quote:300,tax:0};
test('fictional move-out estimate',()=>{let x=calc(example);assert.equal(x.cost,20300);assert.equal(x.breakEven,20959);assert.equal(x.targetPrice,28237);assert.equal(x.profit,8770);assert.equal(x.total,30000)});
test('fees include tax; tax is not revenue',()=>{let x=calc({...example,tax:20});assert.equal(x.revenue,30000);assert.equal(x.total,32000);assert.equal(x.profit,8710)});
test('reports a loss, disallows impossible margins',()=>{assert.ok(calc({...example,quote:180}).profit<0);assert.throws(()=>calc({...example,fee:25,target:75}));assert.throws(()=>calc({...example,hours:-1}));});
