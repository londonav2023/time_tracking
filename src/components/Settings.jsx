import { useState } from 'react';
import { api } from '../data/api.js';

export default function Settings({ projects, taskTypes, timer, notify, onError }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <ListEditor title="פרויקטים" items={projects} addLabel="שם פרויקט חדש" add={api.addProject} update={api.updateProject}
        inUseId={timer?.project_id} notify={notify} onError={onError} />
      <ListEditor title="סוגי משימות" items={taskTypes} addLabel="לדוגמה: פיתוח, בדיקות QA, אפיון, פגישות" add={api.addTaskType} update={api.updateTaskType}
        inUseId={timer?.task_type_id} notify={notify} onError={onError} />
    </div>
  );
}

function ListEditor({ title, items, addLabel, add, update, inUseId, notify, onError }) {
  const [name, setName] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const active = items.filter((i) => i.is_active);
  const archived = items.filter((i) => !i.is_active);
  const exists = (n, exceptId) => items.some((i) => i.id !== exceptId && i.name.trim() === n.trim());

  async function submit(e) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    if (exists(n)) return notify('כבר קיים פריט בשם הזה.');
    try { await add(n); setName(''); } catch (err) { onError(err); }
  }

  return (
    <section className="card">
      <h2 className="mb-3 text-lg font-bold text-slate-900 dark:text-slate-100">{title}</h2>
      <form onSubmit={submit} className="mb-3 flex gap-2">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={addLabel} maxLength={80} aria-label={`הוספה: ${title}`} />
        <button className="btn-primary shrink-0" disabled={!name.trim()}>הוספה</button>
      </form>
      {active.length === 0 && <p className="py-3 text-center text-sm text-slate-400 dark:text-slate-500">אין פריטים פעילים.</p>}
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {active.map((i) => (
          <Row key={i.id} item={i} update={update} exists={exists} notify={notify} onError={onError} inUse={i.id === inUseId} />
        ))}
      </ul>
      {archived.length > 0 && (
        <div className="mt-3 border-t border-slate-200 dark:border-slate-700 pt-3">
          <button className="text-sm text-slate-500 dark:text-slate-400 underline" onClick={() => setShowArchived(!showArchived)}>
            {showArchived ? 'הסתרת' : 'הצגת'} פריטים בארכיון ({archived.length})
          </button>
          {showArchived && (
            <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
              {archived.map((i) => (
                <Row key={i.id} item={i} update={update} exists={exists} notify={notify} onError={onError} />
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

function Row({ item, update, exists, notify, onError, inUse }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(item.name);

  async function save(e) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    if (exists(n, item.id)) return notify('כבר קיים פריט בשם הזה.');
    try { await update(item.id, { name: n }); setEditing(false); } catch (err) { onError(err); }
  }
  async function toggle() {
    if (inUse) return notify('לא ניתן להעביר לארכיון פריט שהטיימר רץ עליו כעת.');
    try { await update(item.id, { is_active: !item.is_active }); } catch (err) { onError(err); }
  }

  if (editing) {
    return (
      <li className="py-2">
        <form onSubmit={save} className="flex gap-2">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus maxLength={80} aria-label="שם חדש" />
          <button className="btn-primary shrink-0">שמירה</button>
          <button type="button" className="btn-secondary shrink-0" onClick={() => { setEditing(false); setName(item.name); }}>ביטול</button>
        </form>
      </li>
    );
  }
  return (
    <li className="flex items-center gap-2 py-2">
      <span className={`flex-1 ${item.is_active ? 'text-slate-900 dark:text-slate-100' : 'text-slate-400 dark:text-slate-500 line-through'}`}>{item.name}</span>
      {item.is_active && <button className="btn-ghost text-sm" onClick={() => setEditing(true)}>שינוי שם</button>}
      <button className="btn-ghost text-sm" onClick={toggle}>{item.is_active ? 'העברה לארכיון' : 'שחזור'}</button>
    </li>
  );
}
