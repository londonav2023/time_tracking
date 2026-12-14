import { useCallback, useEffect, useState } from 'react';
import { api } from './data/api.js';
import { isDemoMode } from './firebase.js';
import { useUserData } from './hooks.js';
import Login from './components/Login.jsx';
import Dashboard from './components/Dashboard.jsx';
import Reports from './components/Reports.jsx';
import Settings from './components/Settings.jsx';
import { Spinner } from './components/ui.jsx';
import { ThemeToggle } from './theme.jsx';

const TABS = [
  { id: 'dashboard', label: 'טיימר', icon: '⏱' },
  { id: 'reports', label: 'דוחות', icon: '📊' },
  { id: 'settings', label: 'הגדרות', icon: '⚙' },
];

export default function App() {
  const [user, setUser] = useState(undefined);
  useEffect(() => api.onAuth(setUser), []);
  if (user === undefined) return <Spinner />;
  if (!user) return <Login />;
  return <Main user={user} />;
}

function Main({ user }) {
  const [tab, setTab] = useState(() => (location.hash.slice(1) in { dashboard: 1, reports: 1, settings: 1 } ? location.hash.slice(1) : 'dashboard'));
  const [toast, setToast] = useState(null);
  const notify = useCallback((msg, kind = 'error') => {
    setToast({ msg, kind, id: Date.now() });
  }, []);
  const onError = useCallback((err) => {
    console.error(err);
    notify(err?.code === 'permission-denied' ? 'אין הרשאה לגשת לנתונים (בדקו את חוקי האבטחה ב-Firestore).' : `שגיאה: ${err?.message || err}`);
  }, [notify]);
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(id);
  }, [toast]);
  useEffect(() => { location.hash = tab; }, [tab]);

  const data = useUserData(onError);
  const ctx = { ...data, notify, onError, user };
  const ready = data.projects && data.taskTypes && data.timer !== undefined;

  return (
    <div className="mx-auto min-h-screen max-w-5xl pb-24 sm:pb-8">
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 backdrop-blur">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="h-8 w-8" />
            <span className="text-lg font-bold text-slate-900 dark:text-slate-100">מעקב שעות</span>
          </div>
          <nav className="hidden gap-1 sm:flex">
            {TABS.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} className={`btn px-3 py-2 ${tab === t.id ? 'bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-300' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'}`}>
                {t.label}
              </button>
            ))}
          </nav>
          <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
            <span className="hidden max-w-48 truncate md:inline" dir="ltr">{user.email}</span>
            <ThemeToggle />
            <button className="btn-ghost text-sm" onClick={() => api.signOut()}>יציאה</button>
          </div>
        </div>
        {isDemoMode && (
          <div className="bg-amber-100 dark:bg-amber-900/70 px-4 py-1.5 text-center text-xs text-amber-900 dark:text-amber-100">
            מצב הדגמה — הנתונים נשמרים מקומית בדפדפן זה בלבד ואינם מסונכרנים לענן.
          </div>
        )}
      </header>

      <main className="space-y-4 p-3 sm:p-4">
        {!ready ? <Spinner /> : tab === 'dashboard' ? <Dashboard {...ctx} goSettings={() => setTab('settings')} /> : tab === 'reports' ? <Reports {...ctx} /> : <Settings {...ctx} />}
      </main>

      {/* Bottom tab bar for one-handed mobile use */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pb-[env(safe-area-inset-bottom)] sm:hidden">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`flex flex-col items-center gap-0.5 py-2.5 text-xs ${tab === t.id ? 'text-teal-700 dark:text-teal-400 font-bold' : 'text-slate-500 dark:text-slate-400'}`}>
            <span className="text-xl leading-none">{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>

      {toast && (
        <div role="status" className={`fixed inset-x-4 bottom-20 z-50 mx-auto max-w-md rounded-xl px-4 py-3 text-center text-sm text-white shadow-lg sm:bottom-6 ${toast.kind === 'error' ? 'bg-red-600' : 'bg-slate-800 dark:bg-slate-700'}`}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}
