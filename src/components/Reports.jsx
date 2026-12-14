import { useMemo, useState } from 'react';
import { useEntries, useToday } from '../hooks.js';
import { buildReport } from '../lib/report.js';
import { addDays, displayDate, formatHM, hebrewDayName, hebrewMonthLabel, monthRange, parseDateStr, toDateStr, weekRange } from '../lib/time.js';
import { EntryEditor } from './Dashboard.jsx';

export default function Reports({ projects, taskTypes, onError, notify }) {
  const today = useToday();
  const [mode, setMode] = useState('week');
  const [anchor, setAnchor] = useState(today);
  const [projectFilter, setProjectFilter] = useState('');
  const [exporting, setExporting] = useState('');
  const [editing, setEditing] = useState(null);

  const range = mode === 'week' ? weekRange(anchor) : monthRange(anchor);
  const entries = useEntries(range.start, range.end, onError);
  const report = useMemo(
    () => buildReport((entries || []).filter((e) => !projectFilter || e.project_id === projectFilter), projects, taskTypes),
    [entries, projects, taskTypes, projectFilter],
  );

  const periodLabel =
    mode === 'week'
      ? `שבוע ${displayDate(range.start)} – ${displayDate(range.end)}`
      : `חודש ${hebrewMonthLabel(range.start)}`;
  const filterName = projectFilter ? projects.find((p) => p.id === projectFilter)?.name : '';
  const fullLabel = filterName ? `${periodLabel} · ${filterName}` : periodLabel;

  function move(dir) {
    if (mode === 'week') setAnchor(addDays(anchor, 7 * dir));
    else {
      const d = parseDateStr(anchor);
      setAnchor(toDateStr(new Date(d.getFullYear(), d.getMonth() + dir, 1)));
    }
  }
  const isCurrent = range.start <= today && today <= range.end;

  async function doExport(kind) {
    setExporting(kind);
    const base = `time-report_${mode === 'week' ? 'week' : 'month'}_${range.start}_${range.end}`;
    try {
      if (kind === 'xlsx') {
        const { exportExcel } = await import('../lib/exportExcel.js');
        await exportExcel(report, { title: `דוח שעות – ${fullLabel}`, fileName: `${base}.xlsx` });
      } else {
        const { exportPdf } = await import('../lib/exportPdf.js');
        await exportPdf(report, { title: 'דוח שעות', periodLabel: fullLabel, fileName: `${base}.pdf` });
      }
    } catch (e) {
      onError(e);
    } finally {
      setExporting('');
    }
  }

  return (
    <>
      <section className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="grid grid-cols-2 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 text-sm">
            {[['week', 'דוח שבועי'], ['month', 'דוח חודשי']].map(([id, l]) => (
              <button key={id} onClick={() => setMode(id)} className={`rounded-md px-4 py-2 ${mode === id ? 'bg-white dark:bg-slate-900 font-bold shadow' : 'text-slate-600 dark:text-slate-300'}`}>{l}</button>
            ))}
          </div>
          <select className="input w-auto min-w-40" value={projectFilter} onChange={(e) => setProjectFilter(e.target.value)} aria-label="סינון לפי פרויקט">
            <option value="">כל הפרויקטים</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}{p.is_active ? '' : ' (בארכיון)'}</option>)}
          </select>
        </div>
        <div className="flex items-center justify-between gap-2">
          {/* RTL: "previous" arrow is on the right */}
          <button className="btn-secondary px-3" onClick={() => move(-1)} aria-label="התקופה הקודמת">→</button>
          <div className="text-center">
            <div className="font-bold text-slate-900 dark:text-slate-100">{periodLabel}</div>
            {!isCurrent && <button className="text-sm text-teal-700 dark:text-teal-400 underline" onClick={() => setAnchor(today)}>חזרה להיום</button>}
          </div>
          <button className="btn-secondary px-3" onClick={() => move(1)} aria-label="התקופה הבאה">←</button>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <Kpi label='סה"כ שעות בתקופה' value={<span className="ltr">{formatHM(report.totalSeconds)}</span>} />
        <Kpi label="הפרויקט המוביל" value={report.topProject ? report.topProject.name : '—'} sub={report.topProject ? <span className="ltr">{formatHM(report.topProject.seconds)}</span> : null} />
        <Kpi label="ממוצע יומי (לימי עבודה)" value={<span className="ltr">{formatHM(report.dailyAverageSeconds)}</span>} sub={`${report.activeDays} ימי עבודה`} />
      </section>

      <section className="card">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">פירוט</h2>
          <div className="flex gap-2">
            <button className="btn-secondary" onClick={() => doExport('xlsx')} disabled={!!exporting || !report.rows.length}>
              {exporting === 'xlsx' ? 'מייצא…' : '📗 ייצוא ל-Excel'}
            </button>
            <button className="btn-secondary" onClick={() => doExport('pdf')} disabled={!!exporting || !report.rows.length}>
              {exporting === 'pdf' ? 'מייצא…' : '📕 ייצוא ל-PDF'}
            </button>
          </div>
        </div>
        {entries === null ? (
          <p className="text-slate-500 dark:text-slate-400">טוען…</p>
        ) : !report.rows.length ? (
          <p className="py-6 text-center text-slate-400 dark:text-slate-500">אין רישומים בתקופה זו.</p>
        ) : (
          <div className="-mx-4 overflow-x-auto sm:mx-0">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-start text-slate-500 dark:text-slate-400">
                  <th className="px-3 py-2 text-start font-medium">תאריך</th>
                  <th className="px-3 py-2 text-start font-medium">פרויקט</th>
                  <th className="px-3 py-2 text-start font-medium">סוג משימה</th>
                  <th className="px-3 py-2 text-start font-medium">הערות</th>
                  <th className="px-3 py-2 text-start font-medium">משך</th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody>
                {report.rows.map((r, i) => {
                  const newDay = i === 0 || report.rows[i - 1].date !== r.date;
                  return (
                    <tr key={r.id} className={`align-top ${newDay ? 'border-t border-slate-200 dark:border-slate-700' : ''}`}>
                      <td className="whitespace-nowrap px-3 py-2">{newDay && <><span className="ltr">{displayDate(r.date)}</span> <span className="text-slate-400 dark:text-slate-500">{hebrewDayName(r.date)}</span></>}</td>
                      <td className="px-3 py-2 font-medium">{r.project}</td>
                      <td className="px-3 py-2 text-teal-700 dark:text-teal-400">{r.taskType}</td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-300">{r.notes.map((n, j) => <div key={j}>{n}</div>)}</td>
                      <td className="px-3 py-2 font-mono font-bold tabular-nums"><span className="ltr">{formatHM(r.seconds)}</span></td>
                      <td className="px-1 py-1">
                        <button className="btn-ghost text-sm" title="עריכה" aria-label="עריכה" onClick={() => setEditing((entries || []).find((e) => e.id === r.id))}>✏️</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-300 dark:border-slate-600 font-bold">
                  <td className="px-3 py-2" colSpan={4}>סה״כ</td>
                  <td className="px-3 py-2 font-mono tabular-nums"><span className="ltr">{formatHM(report.totalSeconds)}</span></td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
      {editing && <EntryEditor entry={editing} projects={projects} taskTypes={taskTypes} onClose={() => setEditing(null)} onError={onError} notify={notify} />}
    </>
  );
}

function Kpi({ label, value, sub }) {
  return (
    <div className="card">
      <div className="text-sm text-slate-500 dark:text-slate-400">{label}</div>
      <div className="mt-1 truncate text-2xl font-bold text-slate-900 dark:text-slate-100">{value}</div>
      {sub && <div className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{sub}</div>}
    </div>
  );
}
