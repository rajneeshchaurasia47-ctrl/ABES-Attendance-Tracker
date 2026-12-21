'use strict';

// This entire function is serialized by chrome.scripting and runs within the
// active, already authenticated ERP page. Keep its helpers inside the function.
async function scrapeERP() {
  try {
    const clean = s => String(s ?? '').replace(/\s+/g, ' ').trim();
    const key = s => clean(s).toUpperCase().replace(/[^A-Z0-9]/g, '');
    const standard = s => /^\d{2}[A-Z]{2}\d{3}$/i.test(clean(s));
    const count = s => {
      const value = clean(s).replace(/,/g, '');
      return /^\d+$/.test(value) && Number.isSafeInteger(+value) ? +value : null;
    };
    const percentage = s => {
      const value = clean(s).replace(/%$/, '').trim();
      return /^\d+(?:\.\d+)?$/.test(value) && +value <= 100 ? +value : null;
    };
    const pick = (obj, keys) => {
      for (const k of keys) if (obj && obj[k] != null && obj[k] !== '') return obj[k];
      return '';
    };
    const parseD = json => {
      let x = json?.d ?? json;
      if (typeof x === 'string') { try { x = JSON.parse(x); } catch { return []; } }
      const value = Array.isArray(x) ? x : (x?.Table || x?.data || x?.Data || []);
      return Array.isArray(value) ? value : [];
    };
    const actionId = value => (String(value || '').match(/\bSU\d+\b/i) || [])[0] || '';
    const validCounts = (t, p, a) => t !== null && p !== null && a !== null && p + a === t;
    const isSummary = s => /^(?:GRAND)?TOTAL(?:LECTURES?)?$|^SUBTOTAL$/.test(key(s));
    const readCells = tr => Array.from(tr.cells || tr.querySelectorAll('td,th')).map(c => clean(c.innerText ?? c.textContent));
    const totals = subjects => subjects.reduce((a, s) => ({total: a.total + s.total, present: a.present + s.present, absent: a.absent + s.absent}), {total:0,present:0,absent:0});
    const equal = (a,b) => a && b && a.total === b.total && a.present === b.present && a.absent === b.absent;

    function headerColumns(cells) {
      const normalized = cells.map(key);
      const code = normalized.indexOf('SUBJECTCODE');
      const name = normalized.indexOf('SUBJECTNAME');
      const total = normalized.findIndex(x => /^(TOTALLECTURES?|TOTALCLASSES|TOTAL)$/.test(x));
      const present = normalized.indexOf('PRESENT');
      const absent = normalized.indexOf('ABSENT');
      const pct = normalized.findIndex(x => x === 'PERCENTAGE' || x === 'ATTENDANCEPERCENTAGE' || x === 'PERCENT' || x === 'ATTENDANCE' || x === '');
      if ([code,name,total,present,absent].some(i => i < 0) || new Set([code,name,total,present,absent]).size !== 5) return null;
      // The displayed (%) header becomes empty after normalization. If not explicitly
      // found, the next field after Absent is tried only if it is a valid percentage.
      const percentColumn = pct > absent ? pct : absent + 1;
      return { code, name, total, present, absent, pct: percentColumn };
    }

    function inferColumns(rows) {
      for (const { cells } of rows) {
        const ci = cells.findIndex(standard);
        if (ci < 0 || cells.length <= ci + 4) continue;
        if (validCounts(count(cells[ci+2]), count(cells[ci+3]), count(cells[ci+4]))) {
          return { code:ci, name:ci+1, total:ci+2,present:ci+3,absent:ci+4,pct:ci+5 };
        }
      }
      return null;
    }

    function parseTable(table) {
      const rows = Array.from(table.rows || table.querySelectorAll('tr')).map(tr => ({tr,cells:readCells(tr)}));
      const header = rows.map(r => headerColumns(r.cells)).find(Boolean);
      const columns = header || inferColumns(rows);
      if (!columns) return null;
      const subjects = [];
      let reported = null;
      for (const {tr,cells} of rows) {
        const {code:ci,name:ni,total:ti,present:pi,absent:ai,pct:xi} = columns;
        let code = clean(cells[ci]), name = clean(cells[ni]);
        const total = count(cells[ti]), present = count(cells[pi]), absent = count(cells[ai]);
        const ratio = percentage(cells[xi]);
        if (!validCounts(total,present,absent)) continue;
        if (isSummary(code) || isSummary(name)) {
          reported = {total,present,absent,lecturePercent:ratio};
          continue;
        }
        if (!code && !name) continue;
        // A row in the verified attendance table is identified by its column
        // structure and arithmetic, not by a specific course-code regex.
        if (ratio !== null && total > 0 && Math.abs(ratio - 100*present/total) > 0.2) continue;
        code = code || name;
        name = name || code;
        if (!key(code) || subjects.some(s => key(s.code) === key(code))) continue;
        subjects.push({code,name,total,present,absent,history:[],sid:actionId(tr.outerHTML)});
      }
      if (!subjects.length) return null;
      return {subjects,reported,score:(header?1000:0)+(reported?200:0)+subjects.length};
    }

    const text = document.body?.innerText || '';
    const officialMatch = text.match(/Attendance\s*%\s*:\s*(\d+(?:\.\d+)?)/i);
    const erpOverall = officialMatch ? percentage(officialMatch[1]) : null;
    const student = clean((text.match(/(?:Welcome|Student Name)\s*[:\-]?\s*([^\n]+)/i)||[])[1]) || 'ABES student';
    const candidates = Array.from(document.querySelectorAll('table')).map(parseTable).filter(Boolean).sort((a,b)=>b.score-a.score);
    const best = candidates[0] || {subjects:[],reported:null};
    let {subjects,reported} = best;
    const warnings = [];

    // Prefer the selected ERP semester. Do not send data to any non-ERP host.
    const selectors = Array.from(document.querySelectorAll('select'));
    const semSelect = selectors.find(s=>/^CS\d+$/i.test(clean(s.value))) || selectors.find(s=>/sem/i.test(String(s.id||'')+' '+String(s.name||''))) || selectors[0];
    const sem = clean(semSelect?.value || semSelect?.selectedOptions?.[0]?.value) || 'CS03';
    const base = location.pathname.replace(/\/$/,'');
    async function request(endpoint, payload) {
      const r = await fetch(base + '/' + endpoint, {
        method:'POST', credentials:'include',
        headers:{'Content-Type':'application/json; charset=UTF-8'},
        body:JSON.stringify({StudentDashBAL:payload}),
        signal:AbortSignal.timeout(12000)
      });
      if (!r.ok) throw new Error('ERP request failed');
      return parseD(await r.json());
    }

    // Visible ERP rows are authoritative. The endpoint is a fallback and may
    // supplement missing rows only when the ERP's displayed totals reconcile.
    let eventSubjects = [];
    try {
      const entries = await request('getEventAtt',{semid:sem,mode:'MyEventAttendance'});
      for (const o of entries) {
        const subject = clean(pick(o,['subject','Subject','SubjectName','subjectname']));
        const match = subject.match(/^(\d{2}[A-Z]{2}\d{3})\s*[~\-:]?\s*(.*)$/i);
        const code = clean(pick(o,['SubjectCode','subjectcode'])) || match?.[1] || subject;
        const name = clean(match?.[2] || subject || code);
        const total = count(pick(o,['TotalLecture','Total','total','TotLec']));
        const present = count(pick(o,['Present','present','P']));
        const absent = count(pick(o,['Absent','absent','A']));
        if (!code || isSummary(code) || isSummary(name) || !validCounts(total,present,absent)) continue;
        eventSubjects.push({code,name,total,present,absent,history:[],sid:actionId(pick(o,['SubjectId','subjectid','SubjectID','SubjectIDNo']))});
      }
    } catch { /* visible table remains usable even if the event endpoint fails */ }

    const matchSubject = (a,b) => key(a.code)===key(b.code) || (key(a.name)===key(b.name) && !!key(a.name));
    for (const s of subjects) {
      const api = eventSubjects.find(x=>matchSubject(s,x));
      if (api && !s.sid) s.sid = api.sid;
    }
    if (!subjects.length) {
      subjects = eventSubjects.filter((s,i,arr)=>arr.findIndex(x=>matchSubject(s,x))===i);
      if(subjects.length) warnings.push('Attendance table was unavailable; totals were read from the ERP endpoint.');
    } else if (reported && !equal(totals(subjects),reported)) {
      const additions = eventSubjects.filter(s=>!subjects.some(x=>matchSubject(s,x))).filter((s,i,arr)=>arr.findIndex(x=>matchSubject(s,x))===i);
      if (equal(totals([...subjects,...additions]),reported)) subjects=[...subjects,...additions];
    }
    if (reported && !equal(totals(subjects),reported)) warnings.push('Parsed lecture totals differ from the ERP table total. Check the ERP page before relying on these counts.');
    if (!subjects.length) return {error:'Attendance rows were not found. Open My Attendance and choose the semester.',subjects:[]};

    // Compatibility fallback for standard-code action links. For non-standard
    // codes, the ID associated with each actual row above takes precedence.
    const ids = {};
    for (const el of document.querySelectorAll('[onclick],a[href],button')) {
      const raw = (el.getAttribute('onclick')||'')+' '+(el.getAttribute('href')||'');
      const code = (raw.match(/\d{2}[A-Z]{2}\d{3}/i)||[])[0];
      const sid = actionId(raw);
      if (code && sid) ids[key(code)] = sid;
    }
    let historyCount=0, historyUnavailable=0;
    for (const s of subjects) {
      const sid = s.sid || ids[key(s.code)];
      delete s.sid;
      if (!sid) { s.historyAvailable=false; if(s.total>0) historyUnavailable++; continue; }
      try {
        const entries = await request('getSubjectAtt',{semid:sem,subjectid:sid,mode:'MySubjectAttendance'});
        s.history = entries.map(o=>({
          date:clean(pick(o,['AttDate','attdate','Date','date'])),
          lectures:count(pick(o,['NoOfLecture','NoOfLectures','Lecture','lecture','NoLecture'])) || 1,
          status:clean(pick(o,['Attendance','attendance','Status','status','AttStatus']))
        })).filter(x=>x.date&&x.status);
        s.historyAvailable=s.history.length>0 || s.total===0;
        historyCount += s.history.length;
        if(!s.historyAvailable) historyUnavailable++;
      } catch { s.historyAvailable=false; if(s.total>0) historyUnavailable++; }
    }
    if (historyUnavailable) warnings.push('Date-wise history unavailable for '+historyUnavailable+' subject'+(historyUnavailable===1?'':'s')+'. Lecture totals are still shown.');
    return {student,subjects,historyCount,erpOverall,erpTableTotals:reported,warnings};
  } catch(e) {
    return {error:e?.message || String(e),subjects:[]};
  }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { scrapeERP };
