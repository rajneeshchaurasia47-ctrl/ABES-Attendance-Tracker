'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../attendance');

test('target formula matches simulated attend/skip counts for 11,475 input pairs',()=>{
  let tested=0;
  for(let total=1;total<=150;total++) for(let present=0;present<=total;present++){
    const plan=A.plan(total,present);tested++;
    if(4*present<3*total){
      let needed=0;while(4*(present+needed)<3*(total+needed))needed++;
      assert.equal(plan.attend,needed);
      assert.equal(plan.miss,0);
    }else{
      let allowed=0;while(4*present>=3*(total+allowed+1))allowed++;
      assert.equal(plan.miss,allowed);
      assert.equal(plan.attend,0);
    }
  }
  assert.equal(tested,11475);
});
test('zero lectures, exact target, zero present and 100% boundary',()=>{
  assert.equal(A.plan(0,0).status,'No data');
  assert.equal(A.plan(40,30).miss,0);
  assert.equal(A.plan(40,0).attend,120);
  assert.equal(A.plan(40,40).miss,13);
});
test('official ERP overall and lecture ratio remain distinct; missing official stays unavailable',()=>{
  const data={erpOverall:77.7,subjects:[{total:40,present:28,absent:12},{total:20,present:20,absent:0}]};
  assert.equal(A.summarize(data).official,77.7);
  assert.equal(A.summarize(data).lecturePercent,80);
  assert.equal(A.summarize({...data,erpOverall:null}).official,null);
});
