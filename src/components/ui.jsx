import { useEffect } from 'react';

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 sm:items-center" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white dark:bg-slate-900 p-5 shadow-xl sm:max-w-lg sm:rounded-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">{title}</h2>
          <button className="btn-ghost text-xl leading-none" onClick={onClose} aria-label="סגירה">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Select({ label, value, onChange, options, placeholder, disabled, id }) {
  return (
    <div>
      {label && <label className="label" htmlFor={id}>{label}</label>}
      <select id={id} className="input" value={value || ''} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
        <option value="" disabled>{placeholder || 'בחירה…'}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>{o.name}{o.is_active === false ? ' (בארכיון)' : ''}</option>
        ))}
      </select>
    </div>
  );
}

/** Hours + minutes duration input. value/onChange in seconds. */
export function DurationInput({ seconds, onChange, idPrefix = 'dur' }) {
  const h = Math.floor(seconds / 3600);
  const m = Math.round((seconds % 3600) / 60);
  const set = (hh, mm) => onChange(Math.max(0, (Number(hh) || 0) * 3600 + (Number(mm) || 0) * 60));
  return (
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label className="label" htmlFor={`${idPrefix}-h`}>שעות</label>
        <input id={`${idPrefix}-h`} className="input" type="number" inputMode="numeric" min="0" max="24" value={h} onChange={(e) => set(e.target.value, m)} />
      </div>
      <div>
        <label className="label" htmlFor={`${idPrefix}-m`}>דקות</label>
        <input id={`${idPrefix}-m`} className="input" type="number" inputMode="numeric" min="0" max="59" step="5" value={m} onChange={(e) => set(h, e.target.value)} />
      </div>
    </div>
  );
}

export function Spinner() {
  return <div className="flex justify-center p-8"><div className="h-8 w-8 animate-spin rounded-full border-4 border-teal-600 border-t-transparent" /></div>;
}
