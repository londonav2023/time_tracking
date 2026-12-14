import { useEffect, useState } from 'react';

const KEY = 'tt_theme';
const media = () => window.matchMedia('(prefers-color-scheme: dark)');

/** Saved choice ('light' | 'dark'), or null when following the device setting. */
function saved() {
  try {
    const t = localStorage.getItem(KEY);
    return t === 'dark' || t === 'light' ? t : null;
  } catch {
    return null;
  }
}

function apply(theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#020617' : '#0f766e');
}

/** Current theme + toggle. Follows the device until the user picks one. */
export function useTheme() {
  const [theme, setTheme] = useState(() => saved() || (media().matches ? 'dark' : 'light'));
  useEffect(() => apply(theme), [theme]);
  useEffect(() => {
    const mq = media();
    const onChange = (e) => !saved() && setTheme(e.matches ? 'dark' : 'light');
    const onStorage = (e) => e.key === KEY && e.newValue && setTheme(e.newValue); // other tabs
    mq.addEventListener('change', onChange);
    window.addEventListener('storage', onStorage);
    return () => {
      mq.removeEventListener('change', onChange);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  const toggle = () =>
    setTheme((t) => {
      const next = t === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(KEY, next); } catch { /* ignore */ }
      return next;
    });
  return { theme, toggle };
}

export function ThemeToggle({ className = '' }) {
  const { theme, toggle } = useTheme();
  const dark = theme === 'dark';
  const label = dark ? 'מעבר למצב בהיר' : 'מעבר למצב כהה';
  return (
    <button type="button" onClick={toggle} className={`btn-ghost text-lg leading-none ${className}`} aria-label={label} title={label}>
      <span aria-hidden="true">{dark ? '☀️' : '🌙'}</span>
    </button>
  );
}
