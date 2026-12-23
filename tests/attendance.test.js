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

test('overall planner calculates aggregate lecture counts independently of ERP percentage',()=>{
  const summary=A.summarize({erpOverall:76,subjects:[{present:36,absent:14,total:50},{present:40,absent:10,total:50}]});
  assert.equal(summary.lecturePercent,76);
  assert.equal(summary.overallPlan.miss,1);
  const different=A.summarize({erpOverall:76,subjects:[{present:70,absent:30,total:100}]});
  assert.equal(different.official,76);
  assert.equal(different.overallPlan.attend,20);
  assert.equal(different.overallPlan.miss,0);
  assert.equal(A.summarize({subjects:[]}).overallPlan.kind,'neutral');
});

test('ERP status HTML and encoded markup become safe readable labels; unrecognized statuses are neutral',()=>{
  assert.deepEqual(A.historyStatus("<span style='color: blue;'>P</span>"),{label:'Present',color:'good'});
  assert.deepEqual(A.historyStatus("<span style='color: red;'>A</span>"),{label:'Absent',color:'bad'});
  assert.deepEqual(A.historyStatus('&lt;span style="color:red;"&gt;A&lt;/span&gt;'),{label:'Absent',color:'bad'});
  assert.deepEqual(A.historyStatus('<em>OD</em>'),{label:'OD',color:'neutral'});
  assert.deepEqual(A.historyStatus('<img src=x onerror=alert(1)>'),{label:'Unknown',color:'neutral'});
});

test('history is sorted chronologically, keeps same day entries and lecture counts, and never mutates cache',()=>{
  const history=[
    {date:'01 Oct 2026',lectures:1,status:'<span>P</span>'},
    {date:'01 Sep 2026',lectures:1,status:'<span>A</span>'},
    {date:'02 Nov 2026',lectures:2,status:'P'},
    {date:'02 Nov 2026',lectures:1,status:'A'},
    {date:'07/12/2026',lectures:1,status:'P'},
    {date:'2026-12-08',lectures:1,status:'P'},
    {date:'Unknown date',lectures:1,status:'A'}
  ];
  const sorted=A.normalizeHistory(history);
  assert.deepEqual(sorted.map(r=>r.date),['2026-12-08','07/12/2026','02 Nov 2026','02 Nov 2026','01 Oct 2026','01 Sep 2026','Unknown date']);
  assert.deepEqual(sorted.slice(2,4).map(r=>[r.lectures,r.status]),[[2,'Present'],[1,'Absent']]);
  assert.equal(history[0].status,'<span>P</span>');
  assert.equal(A.historyDateKey('31 Feb 2026'),null);
});

test('ERP estimate uses uniquely inferred adjustment and verified totals, never hard-coded credits',()=>{
  const a=A.estimateERPPlan(76,{present:70,total:100,absent:30},{present:70,total:100,absent:30});
  assert.equal(a.available,true);
  assert.equal(a.effectivePresent,76);
  assert.equal(a.adjustment,6);
  assert.equal(a.plan.miss,1);
  const b=A.estimateERPPlan(77.14,{present:50,total:70,absent:20},{present:50,total:70,absent:20});
  assert.equal(b.effectivePresent,54);
  assert.equal(b.adjustment,4);
  assert.equal(b.plan.miss,2);
  const c=A.estimateERPPlan(70,{present:60,total:100,absent:40},{present:60,total:100,absent:40});
  assert.equal(c.plan.attend,20);
});

test('ERP estimate refuses missing, unreconciled, ambiguous and impossible data',()=>{
  const counts={total:100,present:70,absent:30};
  assert.equal(A.estimateERPPlan(null,counts,counts).available,false);
  assert.equal(A.estimateERPPlan(76,counts,null).available,false);
  assert.equal(A.estimateERPPlan(76,counts,{...counts,total:101}).available,false);
  assert.equal(A.estimateERPPlan(76.01,counts,counts).available,false);
  assert.equal(A.estimateERPPlan(69,counts,counts).available,false);
  const huge={total:40000,present:28000,absent:12000};
  assert.equal(A.estimateERPPlan(76,huge,huge).available,false);
});
