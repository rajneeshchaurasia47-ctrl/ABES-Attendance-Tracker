'use strict';
const sample = [
  {code:'25CS301',name:'Object-Oriented Programming',total:40,present:28,absent:12},
  {code:'25CS302',name:'Operating Systems',total:45,present:36,absent:9},
  {code:'25CS303',name:'Data Structures',total:48,present:36,absent:12},
  {code:'HCL Tech.',name:'HCL Tech.',total:20,present:20,absent:0}
];
const $ = id => document.getElementById(id);
let current;
const sampleAdjustment=3;
function renderSample(){
  const summary=Attendance.summarize(current);
  current.erpTableTotals={present:summary.present,absent:summary.absent,total:summary.total};
  current.erpOverall=Number((100*Math.min(summary.total,summary.present+sampleAdjustment)/summary.total).toFixed(2));
  Dashboard.render(current);
  $('summaryNote').textContent='Fictional ERP value includes a fixed 3-credit adjustment. Both planners update as you simulate classes.';
}
function reset() {
  current = { student:'Interactive demo · fictional records',erpOverall:null,syncedAt:Date.now(),
    subjects:sample.map(s=>({...s,history:[{date:'Sample day 1',lectures:2,status:'Present'},{date:'Sample day 2',lectures:1,status:s.absent?'Absent':'Present'}]})), warnings:[] };
  renderSample();
  Dashboard.showMessage('Sample data loaded. Select a subject and simulate a class.', 'ok');
  $('course').replaceChildren(...current.subjects.map((s,i)=>{const o=document.createElement('option');o.value=i;o.textContent=s.name;return o;}));
}
function mark(present){
  const s=current.subjects[Number($('course').value)];
  if(!s)return;
  s.total++; if(present)s.present++;else s.absent++;
  s.history.push({date:'Simulated class '+(s.history.length+1),lectures:1,status:present?'Present':'Absent'});
  current.syncedAt=Date.now(); renderSample();
  Dashboard.showMessage('Simulated '+(present?'present':'absent')+' class for '+s.name+'.','ok');
}
$('sync').addEventListener('click',reset);
$('markPresent').addEventListener('click',()=>mark(true));
$('markAbsent').addEventListener('click',()=>mark(false));
reset();
