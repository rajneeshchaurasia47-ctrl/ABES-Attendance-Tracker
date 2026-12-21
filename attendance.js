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

  function summarize(data) {
    const subjects = Array.isArray(data?.subjects) ? data.subjects : [];
    const counts = subjects.reduce((a, s) => ({
      total: a.total + (isCount(s.total) ? s.total : 0),
      present: a.present + (isCount(s.present) ? s.present : 0),
      absent: a.absent + (isCount(s.absent) ? s.absent : 0)
    }), { total: 0, present: 0, absent: 0 });
    const official = typeof data.erpOverall === 'number' && Number.isFinite(data.erpOverall) && data.erpOverall >= 0 && data.erpOverall <= 100 ? data.erpOverall : null;
    return { ...counts, official, lecturePercent: pct(counts.present, counts.total) };
  }

  return { pct, format, plan, summarize };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Attendance;
