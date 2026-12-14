import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../data/api.js';
import { useEntries, useNow, useToday } from '../hooks.js';
import { addDays, displayDate, formatHM, formatHMS, hebrewDayName, hmToMinutes, splitByDay, toDateStr, todayStr } from '../lib/time.js';
import { DurationInput, Modal, Select } from './ui.jsx';

const LAST_KEY = 'tt_last_selection';
const nameOf = (list, id) => list.find((x) => x.id === id)?.name ?? '—';

export default function Dashboard(props) {
  const { projects, taskTypes, goSettings } = props;
  const activeProjects = projects.filter((p) => p.is_active);
  const activeTasks = taskTypes.filter((t) => t.is_active);
  if (!activeProjects.length || !activeTasks.length) {
    return (
      <div className="card text-center">
        <h2 className="text-lg font-bold">ברוכים הבאים!</h2>
        <p className="mt-2 text-slate-600 dark:text-slate-300">כדי להתחיל, הוסיפו לפחות פרויקט אחד וסוג משימה אחד במסך ההגדרות.</p>
        <button className="btn-primary mt-4" onClick={goSettings}>למסך ההגדרות</button>
      </div>
    );
  }
  return (
    <>
      <TimerCard {...props} activeProjects={activeProjects} activeTasks={activeTasks} />
      <ManualEntry {...props} activeProjects={activeProjects} activeTasks={activeTasks} />
      <TodayEntries {...props} />
    </>
  );
}

function TimerCard({ timer, projects, taskTypes, activeProjects, activeTasks, notify, onError }) {
  const last = useMemo(() => {
    try { return JSON.parse(localStorage.getItem(LAST_KEY)) || {}; } catch { return {}; }
  }, []);
  const valid = (list, id) => (list.some((x) => x.id === id) ? id : '');
  const [projectId, setProjectId] = useState(valid(activeProjects, last.projectId) || (activeProjects.length === 1 ? activeProjects[0].id : ''));
  const [taskTypeId, setTaskTypeId] = useState(valid(activeTasks, last.taskTypeId) || '');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const running = !!timer;
  const now = useNow(running);
  const elapsed = running ? Math.max(0, Math.floor((now - timer.start_ms) / 1000)) : 0;

  // While running, the note lives in the cloud timer doc (editable on any device).
  const [runningNote, setRunningNote] = useState(timer?.note || '');
  const noteTimeout = useRef();
  useEffect(() => { setRunningNote(timer?.note || ''); }, [timer?.start_ms]); // eslint-disable-line react-hooks/exhaustive-deps
  const changeRunningNote = (v) => {
    setRunningNote(v);
    clearTimeout(noteTimeout.current);
    noteTimeout.current = setTimeout(() => api.updateTimer({ note: v }).catch(onError), 600);
  };

  useEffect(() => {
    document.title = running ? `${formatHMS(elapsed)} · מעקב שעות` : 'מעקב שעות';
  }, [running, elapsed]);

  async function start() {
    if (!projectId || !taskTypeId) {
      notify('יש לבחור פרויקט וסוג משימה.');
      return;
    }
    setBusy(true);
    try {
      localStorage.setItem(LAST_KEY, JSON.stringify({ projectId, taskTypeId }));
      await api.startTimer({ project_id: projectId, task_type_id: taskTypeId, note: note.trim() });
      setNote('');
    } catch (e) { onError(e); } finally { setBusy(false); }
  }

  async function stop() {
    setBusy(true);
    try {
      clearTimeout(noteTimeout.current);
      const segments = splitByDay(timer.start_ms, Date.now()); // midnight rollover
      await api.stopTimer({ ...timer, note: runningNote.trim() }, segments);
      const total = segments.reduce((s, x) => s + x.seconds, 0);
      notify(total > 0 ? `נשמרו ${formatHMS(total)}${segments.length > 1 ? ` (פוצל ל-${segments.length} ימים)` : ''}` : 'הטיימר נעצר (פחות משנייה — לא נשמר)', 'info');
    } catch (e) { onError(e); } finally { setBusy(false); }
  }

  async function discard() {
    if (!confirm('לבטל את הטיימר בלי לשמור את הזמן?')) return;
    try { await api.discardTimer(); } catch (e) { onError(e); }
  }

  return (
    <section className={`card ${running ? 'ring-2 ring-red-200 dark:ring-red-900' : ''}`} aria-label="טיימר">
      <div className="grid gap-3 sm:grid-cols-2">
        <Select id="timer-project" label="פרויקט" value={running ? timer.project_id : projectId} onChange={setProjectId}
          options={running ? projects : activeProjects} placeholder="בחירת פרויקט…" disabled={running} />
        <Select id="timer-task" label="סוג משימה" value={running ? timer.task_type_id : taskTypeId} onChange={setTaskTypeId}
          options={running ? taskTypes : activeTasks} placeholder="בחירת סוג משימה…" disabled={running} />
        <div className="sm:col-span-2">
          <label className="label" htmlFor="timer-note">הערה</label>
          <input id="timer-note" className="input" placeholder="על מה עובדים? (לא חובה)" maxLength={300}
            value={running ? runningNote : note} onChange={(e) => (running ? changeRunningNote(e.target.value) : setNote(e.target.value))} />
        </div>
      </div>
      <div className="mt-5 flex flex-col items-center gap-4">
        <div className={`ltr font-mono text-6xl font-bold tabular-nums tracking-tight sm:text-7xl ${running ? 'text-slate-900 dark:text-slate-100' : 'text-slate-300 dark:text-slate-600'}`} aria-live="off">
          {formatHMS(elapsed)}
        </div>
        {running && (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            התחיל ב-<span className="ltr">{new Date(timer.start_ms).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}</span>
            {new Date(timer.start_ms).toDateString() !== new Date().toDateString() && <> ({displayDate(toDateStr(timer.start_ms))})</>}
          </p>
        )}
        {running ? (
          <div className="flex w-full flex-col items-center gap-2">
            <button className="btn w-full max-w-xs bg-red-600 py-4 text-xl text-white hover:bg-red-700" onClick={stop} disabled={busy}>⏹ עצירה ושמירה</button>
            <button className="btn-ghost text-sm text-slate-500 dark:text-slate-400" onClick={discard} disabled={busy}>ביטול ללא שמירה</button>
          </div>
        ) : (
          <button className="btn w-full max-w-xs bg-green-600 py-4 text-xl text-white hover:bg-green-700" onClick={start} disabled={busy}>▶ התחלה</button>
        )}
      </div>
    </section>
  );
}

function ManualEntry({ activeProjects, activeTasks, notify, onError }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(todayStr());
  const [projectId, setProjectId] = useState('');
  const [taskTypeId, setTaskTypeId] = useState('');
  const [mode, setMode] = useState('duration');
  const [seconds, setSeconds] = useState(0);
  const [from, setFrom] = useState('09:00');
  const [to, setTo] = useState('10:00');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (open) setDate(todayStr()); }, [open]);

  async function submit(e) {
    e.preventDefault();
    if (!projectId || !taskTypeId) return notify('יש לבחור פרויקט וסוג משימה.');
    if (!date) return notify('יש לבחור תאריך.');
    let segments;
    if (mode === 'duration') {
      if (seconds <= 0) return notify('יש להזין משך גדול מאפס.');
      if (seconds > 24 * 3600) return notify('משך של יותר מ-24 שעות ביום אחד אינו אפשרי.');
      segments = [{ date, seconds }];
    } else {
      const a = hmToMinutes(from);
      const b = hmToMinutes(to);
      if (a === b) return notify('שעת הסיום זהה לשעת ההתחלה.');
      // End before start => the interval crossed midnight into the next day.
      segments = b > a ? [{ date, seconds: (b - a) * 60 }] : [{ date, seconds: (1440 - a) * 60 }, { date: addDays(date, 1), seconds: b * 60 }];
      segments = segments.filter((s) => s.seconds > 0);
    }
    setBusy(true);
    try {
      await api.addTime(segments.map((s) => ({ ...s, projectId, taskTypeId, note })));
      const total = segments.reduce((s, x) => s + x.seconds, 0);
      notify(`נוספו ${formatHM(total)} שעות`, 'info');
      setSeconds(0);
      setNote('');
      setOpen(false);
    } catch (err) { onError(err); } finally { setBusy(false); }
  }

  return (
    <section className="card">
      <button className="flex w-full items-center justify-between text-start" onClick={() => setOpen(!open)} aria-expanded={open}>
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">➕ הוספת זמן ידנית</h2>
        <span className="text-slate-400 dark:text-slate-500">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="m-date">תאריך</label>
            <input id="m-date" className="input" type="date" value={date} max={todayStr()} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="flex items-end">
            <div className="grid w-full grid-cols-2 rounded-lg bg-slate-100 dark:bg-slate-800 p-1 text-sm">
              {[['duration', 'משך'], ['range', 'שעת התחלה/סיום']].map(([id, l]) => (
                <button type="button" key={id} onClick={() => setMode(id)} className={`rounded-md py-2 ${mode === id ? 'bg-white dark:bg-slate-900 font-bold shadow' : 'text-slate-600 dark:text-slate-300'}`}>{l}</button>
              ))}
            </div>
          </div>
          <Select id="m-project" label="פרויקט" value={projectId} onChange={setProjectId} options={activeProjects} placeholder="בחירת פרויקט…" />
          <Select id="m-task" label="סוג משימה" value={taskTypeId} onChange={setTaskTypeId} options={activeTasks} placeholder="בחירת סוג משימה…" />
          <div className="sm:col-span-2">
            {mode === 'duration' ? (
              <DurationInput seconds={seconds} onChange={setSeconds} idPrefix="m-dur" />
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label" htmlFor="m-from">משעה</label><input id="m-from" className="input" type="time" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
                <div><label className="label" htmlFor="m-to">עד שעה</label><input id="m-to" className="input" type="time" value={to} onChange={(e) => setTo(e.target.value)} /></div>
              </div>
            )}
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="m-note">הערה</label>
            <input id="m-note" className="input" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="לא חובה" />
          </div>
          <div className="sm:col-span-2">
            <button className="btn-primary w-full sm:w-auto" disabled={busy}>שמירה</button>
          </div>
        </form>
      )}
    </section>
  );
}

function TodayEntries({ projects, taskTypes, onError, notify }) {
  const today = useToday();
  const entries = useEntries(today, today, onError);
  const [editing, setEditing] = useState(null);
  const rows = (entries || [])
    .filter((e) => e.total_seconds > 0 || (e.notes || []).length)
    .sort((a, b) => nameOf(projects, a.project_id).localeCompare(nameOf(projects, b.project_id), 'he'));
  const total = rows.reduce((s, e) => s + (e.total_seconds || 0), 0);

  async function remove(e) {
    if (!confirm(`למחוק את הרישום של "${nameOf(projects, e.project_id)} / ${nameOf(taskTypes, e.task_type_id)}"?`)) return;
    try { await api.deleteEntry(e.id); notify('הרישום נמחק', 'info'); } catch (err) { onError(err); }
  }

  return (
    <section className="card">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">הרישומים שלי היום</h2>
        <span className="text-sm text-slate-500 dark:text-slate-400">יום {hebrewDayName(today)}, <span className="ltr">{displayDate(today)}</span></span>
      </div>
      {entries === null ? (
        <p className="text-slate-500 dark:text-slate-400">טוען…</p>
      ) : rows.length === 0 ? (
        <p className="py-6 text-center text-slate-400 dark:text-slate-500">עדיין אין רישומים היום.</p>
      ) : (
        <>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map((e) => (
              <li key={e.id} className="flex items-start gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-slate-900 dark:text-slate-100">{nameOf(projects, e.project_id)}</div>
                  <div className="text-sm text-teal-700 dark:text-teal-400">{nameOf(taskTypes, e.task_type_id)}</div>
                  {(e.notes || []).length > 0 && <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">{e.notes.join(' · ')}</div>}
                </div>
                <div className="ltr pt-0.5 font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">{formatHMS(e.total_seconds)}</div>
                <div className="flex shrink-0 gap-0.5">
                  <button className="btn-ghost" onClick={() => setEditing(e)} aria-label="עריכה" title="עריכה">✏️</button>
                  <button className="btn-ghost" onClick={() => remove(e)} aria-label="מחיקה" title="מחיקה">🗑️</button>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex justify-between border-t border-slate-200 dark:border-slate-700 pt-3 font-bold">
            <span>סה״כ היום</span>
            <span className="ltr font-mono tabular-nums">{formatHMS(total)}</span>
          </div>
        </>
      )}
      {editing && <EntryEditor entry={editing} projects={projects} taskTypes={taskTypes} onClose={() => setEditing(null)} onError={onError} notify={notify} />}
    </section>
  );
}

export function EntryEditor({ entry, projects, taskTypes, onClose, onError, notify }) {
  const [date, setDate] = useState(entry.work_date);
  const [projectId, setProjectId] = useState(entry.project_id);
  const [taskTypeId, setTaskTypeId] = useState(entry.task_type_id);
  const [seconds, setSeconds] = useState(entry.total_seconds);
  const [notes, setNotes] = useState((entry.notes || []).join('\n'));
  const [busy, setBusy] = useState(false);
  const opts = (list, cur) => list.filter((x) => x.is_active || x.id === cur);

  async function save(e) {
    e.preventDefault();
    if (seconds <= 0) return notify('משך חייב להיות גדול מאפס (למחיקה השתמשו בכפתור המחיקה).');
    setBusy(true);
    try {
      await api.updateEntry(entry, { work_date: date, project_id: projectId, task_type_id: taskTypeId, total_seconds: seconds, notes: notes.split('\n') });
      notify('הרישום עודכן', 'info');
      onClose();
    } catch (err) { onError(err); } finally { setBusy(false); }
  }

  return (
    <Modal title="עריכת רישום" onClose={onClose}>
      <form onSubmit={save} className="space-y-3">
        <div><label className="label" htmlFor="e-date">תאריך</label><input id="e-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></div>
        <Select id="e-project" label="פרויקט" value={projectId} onChange={setProjectId} options={opts(projects, entry.project_id)} />
        <Select id="e-task" label="סוג משימה" value={taskTypeId} onChange={setTaskTypeId} options={opts(taskTypes, entry.task_type_id)} />
        <DurationInput seconds={seconds} onChange={setSeconds} idPrefix="e-dur" />
        <div>
          <label className="label" htmlFor="e-notes">הערות (שורה לכל הערה)</label>
          <textarea id="e-notes" className="input min-h-24" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">שינוי תאריך / פרויקט / סוג משימה יאחד את הרישום עם רישום קיים לאותו שילוב, אם יש כזה.</p>
        <div className="flex gap-2 pt-1">
          <button className="btn-primary flex-1" disabled={busy}>שמירה</button>
          <button type="button" className="btn-secondary" onClick={onClose}>ביטול</button>
        </div>
      </form>
    </Modal>
  );
}
