'use strict';

const Attendance = (() => {
  const isCount = n => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
  const pct = (present, total) => isCount(present) && isCount(total) && present <= total && total > 0 ? (100 * present) / total : null;
  const format = (value, digits = 2) => typeof value === 'number' && Number.isFinite(value) ? value.toFixed(digits) + '%' : '—';

  // Integer arithmetic avoids rounding errors at the exact 75% boundary.
  function plan(total, present) {
    if (pct(present, total) === null) return { status: 'No data', kind: 'neutral', attend: null, miss: null, text: 'No lecture data yet.' };
    const deficit = 3 * total - 4 * present;
    if (deficit > 0) {
      return { status: 100 * present / total >= 70 ? 'Close' : 'Below 75%', kind: 'need', attend: deficit, miss: 0,
        text: 'Attend next ' + deficit + ' class' + (deficit === 1 ? '' : 'es') + ' to reach 75%' };
    }
    const miss = Math.max(0, Math.floor(-deficit / 3));
    return { status: 'Safe', kind: 'bunk', attend: 0, miss,
      text: miss > 0 ? 'Can miss ' + miss + ' class' + (miss === 1 ? '' : 'es') + ' and stay ≥75%' : 'Attend the next class to protect 75%' };
  }

  // ERP history sometimes includes presentation markup, such as <span>P</span>.
  // Treat all input as text: never inject markup into the extension document.
  function historyStatus(value) {
    const label = String(value ?? '')
      .replace(/&(?:lt|#0*60|#x0*3c);/gi, '<')
      .replace(/&(?:gt|#0*62|#x0*3e);/gi, '>')
      .replace(/<[^>]*>/g, '')
      .replace(/&(?:nbsp|#0*160|#x0*a0);/gi, ' ')
      .replace(/\s+/g, ' ').trim();
    if (/^(?:p|present)$/i.test(label)) return { label: 'Present', color: 'good' };
    if (/^(?:a|absent)$/i.test(label)) return { label: 'Absent', color: 'bad' };
    return { label: label || 'Unknown', color: 'neutral' };
  }

  function historyDateKey(value) {
    const date = String(value ?? '').trim();
    const months = ['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
    let year, month, day;
    let match = date.match(/^(\d{1,2})[\s-]+([A-Za-z]{3,9})[\s,-]+(\d{4})(?:\s.*)?$/);
    if (match) {
      day = +match[1]; month = months.indexOf(match[2].slice(0,3).toLowerCase()) + 1; year = +match[3];
    } else if ((match = date.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/))) {
      year = +match[1]; month = +match[2]; day = +match[3];
    } else if ((match = date.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s.*)?$/))) {
      day = +match[1]; month = +match[2]; year = +match[3];
    } else {
      return null;
    }
    if (year < 1900 || month < 1 || month > 12 || day < 1 || day > 31) return null;
    const stamp = Date.UTC(year, month - 1, day);
    const parsed = new Date(stamp);
    return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day ? stamp : null;
  }

  function normalizeHistory(history) {
    if (!Array.isArray(history)) return [];
    return history.filter(record => record && typeof record === 'object').map(record => ({
      ...record, status: historyStatus(record.status).label
    })).sort((a,b) => {
      const ak=historyDateKey(a.date), bk=historyDateKey(b.date);
      if(ak===null) return bk===null ? 0 : 1;
      if(bk===null) return -1;
      return bk-ak;
    });
  }

  function summarize(data) {
    const subjects = Array.isArray(data?.subjects) ? data.subjects : [];
    const counts = subjects.reduce((a, s) => ({
      total: a.total + (isCount(s.total) ? s.total : 0),
      present: a.present + (isCount(s.present) ? s.present : 0),
      absent: a.absent + (isCount(s.absent) ? s.absent : 0)
    }), { total: 0, present: 0, absent: 0 });
    const official = typeof data.erpOverall === 'number' && Number.isFinite(data.erpOverall) && data.erpOverall >= 0 && data.erpOverall <= 100 ? data.erpOverall : null;
    return { ...counts, official, lecturePercent: pct(counts.present, counts.total), overallPlan: plan(counts.total, counts.present) };
  }

  return { pct, format, plan, summarize, historyStatus, historyDateKey, normalizeHistory };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Attendance;
