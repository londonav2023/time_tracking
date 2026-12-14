import { useState } from 'react';
import { api } from '../data/api.js';
import { isDemoMode } from '../firebase.js';
import { ThemeToggle } from '../theme.jsx';

const ERRORS = {
  'auth/invalid-credential': 'כתובת האימייל או הסיסמה שגויים.',
  'auth/wrong-password': 'כתובת האימייל או הסיסמה שגויים.',
  'auth/user-not-found': 'כתובת האימייל או הסיסמה שגויים.',
  'auth/invalid-email': 'כתובת האימייל אינה תקינה.',
  'auth/user-disabled': 'החשבון הושבת.',
  'auth/too-many-requests': 'יותר מדי ניסיונות כניסה. נסו שוב בעוד מספר דקות.',
  'auth/network-request-failed': 'אין חיבור לרשת. בדקו את החיבור ונסו שוב.',
  'auth/missing-password': 'יש להזין סיסמה.',
};

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('יש להזין אימייל וסיסמה.');
      return;
    }
    setBusy(true);
    try {
      await api.signIn(email.trim(), password);
    } catch (err) {
      setError(ERRORS[err?.code] || 'הכניסה נכשלה. נסו שוב.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center p-4">
      <ThemeToggle className="absolute top-3 left-3" />
      <form onSubmit={submit} className="card w-full max-w-sm space-y-4" noValidate>
        <div className="text-center">
          <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="mx-auto mb-3 h-14 w-14" />
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">מעקב שעות</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">כניסה לחשבון</p>
        </div>
        {isDemoMode && (
          <p className="rounded-lg bg-amber-50 dark:bg-amber-950/60 p-3 text-sm text-amber-800 dark:text-amber-200">
            מצב הדגמה: Firebase לא הוגדר. הנתונים נשמרים בדפדפן זה בלבד. הזינו כל אימייל וסיסמה.
          </p>
        )}
        <div>
          <label className="label" htmlFor="email">אימייל</label>
          <input id="email" className="input ltr-input" type="email" dir="ltr" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="password">סיסמה</label>
          <input id="password" className="input" type="password" dir="ltr" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <p role="alert" className="rounded-lg bg-red-50 dark:bg-red-950/60 p-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'מתחבר…' : 'כניסה'}</button>
      </form>
    </div>
  );
}
