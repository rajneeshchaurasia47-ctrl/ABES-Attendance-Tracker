'use strict';

const Dashboard = (() => {
  let data = null;
  const $ = id => document.getElementById(id);
  const element = (tag, cls, text) => {
    const node = document.createElement(tag);
    if(cls) node.className = cls;
    if(text !== undefined) node.textContent = String(text);
    return node;
  };
  const append = (parent,...children) => { parent.append(...children); return parent; };
  const showCount = v => Number.isSafeInteger(v) && v >= 0 ? String(v) : '—';
  function showMessage(message, kind='') {
    $('msg').textContent = message;
    $('msg').className = 'msg'+(kind?' '+kind:'');
  }
  function showHistory(index) {
    const subject = data?.subjects?.[index];
    if(!subject) return;
    $('htitle').textContent = subject.name || subject.code;
    $('hmeta').textContent = showCount(subject.present)+'/'+showCount(subject.total)+' present · '+Attendance.format(Attendance.pct(subject.present,subject.total),1);
    const table = element('table','hist');
    const head = append(element('tr'),element('th','','Date'),element('th','','Lectures'),element('th','','Status'));
    const body = element('tbody');
    for(const record of Attendance.normalizeHistory(subject.history)) {
      const status = Attendance.historyStatus(record.status);
      append(body,append(element('tr'),element('td','',record.date),element('td','',record.lectures),element('td',status.color,status.label)));
    }
    $('hbody').replaceChildren(append(table,append(element('thead'),head),body));
    $('history').showModal();
  }
  function render(next) {
    data = next;
    const summary = Attendance.summarize(next);
    const subjects = Array.isArray(next.subjects) ? next.subjects : [];
    $('student').textContent = next.student || 'ABES student';
    $('overall').textContent = Attendance.format(summary.official,2);
    $('lecturePercent').textContent = Attendance.format(summary.lecturePercent,2);
    $('present').textContent = showCount(summary.present);
    $('absent').textContent = showCount(summary.absent);
    $('total').textContent = showCount(summary.total);
    $('subjectCount').textContent = subjects.length;
    $('last').textContent = next.syncedAt ? new Date(next.syncedAt).toLocaleString([], {month:'short', day:'numeric',hour:'2-digit',minute:'2-digit'}) : 'Not synced';
    $('summaryNote').textContent = summary.official===null ? 'ERP overall percentage is unavailable. The lecture percentage uses present ÷ total.' : 'ERP overall is the official displayed value. Lecture % uses present ÷ total and may differ.';
    const estimate=summary.erpEstimate;
    $('erpPlanner').hidden=false;
    $('erpAdvice').className='advice '+(estimate.available?estimate.plan.kind:'neutral');
    if(estimate.available){
      const ep=estimate.plan;
      const count=ep.attend>0?ep.attend:ep.miss;
      const unit=count===1?' lecture':' lectures';
      $('erpAdvice').textContent=ep.attend>0?'Estimated lectures to attend: '+count: 'Estimated max to miss: '+count+unit;
      $('erpBasis').textContent='Inferred adjusted present: '+estimate.effectivePresent+' / '+summary.total+' (+'+estimate.adjustment+' credits). Assumes the ERP uses the same total and the adjustment stays fixed. This estimate is not official eligibility advice.';
    }else{
      $('erpAdvice').textContent='ERP skip estimate unavailable';
      $('erpBasis').textContent=estimate.reason+' The ERP calculation method is not confirmed.';
    }
    const overallPlan = summary.overallPlan;
    $('overallPlanner').hidden = overallPlan.kind === 'neutral';
    $('overallAdvice').className = 'advice '+overallPlan.kind;
    $('overallAdvice').textContent = overallPlan.text;
    $('overallBasis').textContent = 'Based on '+summary.present+' present / '+summary.total+' total lectures ('+Attendance.format(summary.lecturePercent,2)+'). Excludes any ERP adjustments. Use the ERP estimate separately.';
    const cards = $('cards');
    cards.replaceChildren();
    subjects.forEach((s,i)=>{
      const percent = Attendance.pct(s.present,s.total);
      const plan = Attendance.plan(s.total,s.present);
      const color = percent===null?'neutral':percent>=75?'good':percent>=70?'warn':'bad';
      const title = append(element('div'),element('h3','',s.name || s.code || 'Subject'),element('div','code',s.code || ''));
      const metric = append(element('div','metric'),element('span','status '+color,plan.status),element('div','pct '+color,Attendance.format(percent,1)));
      const top = append(element('div','top'),title,metric);
      const stats=element('div','stats');
      [['Present',s.present],['Absent',s.absent],['Total',s.total]].forEach(([label,v])=>append(stats,append(element('span'),element('b','',showCount(v)),document.createTextNode(label))));
      const fill = element('div','fill');fill.style.width=Math.min(100,Math.max(0,percent??0))+'%';
      const bar=append(element('div','bar'),fill);
      const advice=element('div','advice '+plan.kind,plan.text);
      const card=append(element('article','card'),top,stats,bar,advice);
      if(Array.isArray(s.history)&&s.history.length){
        const button=element('button','view','View date-wise history ('+s.history.length+' entries)');
        button.type='button'; button.addEventListener('click',()=>showHistory(i));card.append(button);
      }else if(s.total>0){
        card.append(element('p','history-note','Date-wise history unavailable for this subject.'));
      }
      cards.append(card);
    });
    const warnings=Array.isArray(next.warnings)?next.warnings:[];
    const warningBox=$('warnings');
    warningBox.hidden = warnings.length===0;
    warningBox.replaceChildren(...warnings.map(v=>element('p','',v)));
  }
  function reset() {
    data=null;
    for(const id of ['overall','lecturePercent','present','absent','total','subjectCount']) $(id).textContent='—';
    $('last').textContent='Never';$('student').textContent='ERP-connected tracker';
    $('summaryNote').textContent='ERP overall and lecture percentage will appear after syncing.';
    $('erpPlanner').hidden=true;$('erpAdvice').textContent='';$('erpBasis').textContent='';
    $('overallPlanner').hidden=true;$('overallAdvice').textContent='';$('overallBasis').textContent='';
    $('cards').replaceChildren();$('warnings').replaceChildren();$('warnings').hidden=true;
  }
  $('close').addEventListener('click',()=>$('history').close());
  return { render, reset, showMessage };
})();
