'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {scrapeERP}=require('../erp');
const {summarize}=require('../attendance');

const header=['Subject Code','Subject Name','Total Lecture','Present','Absent','(%)','Action'];
const row=(values,sid='')=>({cells:values.map(x=>({innerText:String(x)})),outerHTML:'<tr><button onclick="details(\''+sid+'\')"></button></tr>'});
const table=rows=>({rows});
function fixture(tables,{text='Attendance % : 77.7',event=[],failEvent=false,history={}}={}){
  global.document={body:{innerText:text},querySelectorAll(q){
    if(q==='table')return tables;
    if(q==='select')return [{value:'CS03'}];
    return [];
  }};
  global.location={pathname:'/ERP/Dashboard/Student/Attendance/Default.aspx'};
  global.fetch=async(url,options)=>{
    assert.ok(url.startsWith('/ERP/Dashboard/Student/Attendance/Default.aspx/'));
    const payload=JSON.parse(options.body).StudentDashBAL;
    if(url.endsWith('/getEventAtt')){
      if(failEvent)throw Error('ERP endpoint unavailable');
      return {ok:true,json:async()=>({d:JSON.stringify(event)})};
    }
    return {ok:true,json:async()=>({d:JSON.stringify(history[payload.subjectid]||[])})};
  };
}

test('header-aware parser retains plain special course codes, zero absent, and exact ERP total',async()=>{
  fixture([table([
    row(header),row(['25CS301','Programming',40,28,12,70,''], 'SU101'),
    row(['HCL Tech.','HCL Tech.',20,20,0,100,''],'SU102'),
    row(['X-TRAINING','Training',10,0,10,0,'']),
    row(['','Total:-',70,48,22,68.57,''])
  ])],{history:{SU102:[{AttDate:'2026-10-01',NoOfLecture:2,Attendance:'Present'}]},event:[
    {SubjectCode:'25CS301',SubjectName:'Programming',TotalLecture:99,Present:99,Absent:0},
    {SubjectCode:'HCL Tech',SubjectName:'HCL Tech.',TotalLecture:20,Present:20,Absent:0}
  ]});
  const r=await scrapeERP();
  assert.equal(r.subjects.length,3);
  assert.equal(r.subjects[1].code,'HCL Tech.');
  assert.equal(r.subjects[1].absent,0);
  assert.equal(r.subjects[1].history[0].lectures,2);
  assert.equal(r.subjects[0].total,40,'visible table totals are authoritative');
  assert.deepEqual(r.erpTableTotals,{total:70,present:48,absent:22,lecturePercent:68.57});
  assert.equal(summarize(r).total,70);
  assert.ok(!r.warnings.some(w=>w.includes('differ from')));
});

test('headerless table supports special code alongside standard anchor; unrelated table is ignored',async()=>{
  fixture([table([row(['Label','Other',50,20,30,40,''])]),table([
    row(['1','25CS301','Programming',40,28,12,70,'']),
    row(['2','HCL Tech.','HCL Tech.',20,20,0,100,'']),
    row(['3','','Total:-',60,48,12,80,''])
  ])],{failEvent:true,text:'No official attendance displayed'});
  const r=await scrapeERP();assert.equal(r.subjects.length,2);assert.equal(summarize(r).total,60);assert.equal(r.erpOverall,null);
});

test('special-only table with proper headers and zero-count subjects works',async()=>{
  fixture([table([row(header),row(['TRAIN.','Training',0,0,0,'','']),row(['HCL Tech.','HCL Tech.',20,20,0,100,'']),row(['','Total:-',20,20,0,100,''])])]);
  const r=await scrapeERP();assert.equal(r.subjects.length,2);assert.equal(r.subjects[0].total,0);assert.equal(summarize(r).absent,0);
});

test('endpoint fills a missing row only if it reconciles with shown totals',async()=>{
  fixture([table([row(header),row(['25CS301','Programming',40,28,12,70,'']),row(['','Total:-',60,48,12,80,''])])],{event:[{SubjectCode:'HCL Tech.',SubjectName:'HCL Tech.',TotalLecture:20,Present:20,Absent:0}]});
  assert.equal((await scrapeERP()).subjects.length,2);
  fixture([table([row(header),row(['25CS301','Programming',40,28,12,70,'']),row(['','Total:-',60,48,12,80,''])])],{event:[{SubjectCode:'WRONG',SubjectName:'Wrong semester',TotalLecture:25,Present:25,Absent:0}]});
  const r=await scrapeERP();assert.equal(r.subjects.length,1);assert.ok(r.warnings.some(w=>w.includes('differ from')));
});

test('valid ERP endpoint is fallback when table is unavailable; no data returns actionable error',async()=>{
  fixture([],{event:[{SubjectCode:'HCL Tech.',SubjectName:'Training',TotalLecture:20,Present:20,Absent:0}]});
  const r=await scrapeERP();assert.equal(r.subjects.length,1);assert.ok(r.warnings.some(w=>w.includes('endpoint')));
  fixture([],{failEvent:true});assert.match((await scrapeERP()).error,/Attendance rows were not found/);
});

test('duplicate totals and malformed rows are excluded',async()=>{
  fixture([table([row(header),row(['25CS301','Programming',40,28,12,70,'']),row(['25CS301','Programming',40,28,12,70,'']),row(['BAD','Broken',40,28,10,70,'']),row(['NOPE','Inconsistent percent',10,8,2,92,'']),row(['','Total:-',40,28,12,70,''])])]);
  const r=await scrapeERP();assert.equal(r.subjects.length,1);assert.equal(summarize(r).present,28);
});
