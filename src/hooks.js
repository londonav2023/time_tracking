import { useEffect, useState } from 'react';
import { api } from './data/api.js';
import { todayStr } from './lib/time.js';

/** Subscribe to the user's lookup lists and active timer. */
export function useUserData(onError) {
  const [projects, setProjects] = useState(null);
  const [taskTypes, setTaskTypes] = useState(null);
  const [timer, setTimer] = useState(undefined);
  useEffect(() => {
    const u1 = api.subscribeProjects(setProjects, onError);
    const u2 = api.subscribeTaskTypes(setTaskTypes, onError);
    const u3 = api.subscribeTimer(setTimer, onError);
    return () => { u1(); u2(); u3(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const byName = (a, b) => a.name.localeCompare(b.name, 'he');
  return {
    projects: projects ? [...projects].sort(byName) : null,
    taskTypes: taskTypes ? [...taskTypes].sort(byName) : null,
    timer,
  };
}

export function useEntries(start, end, onError) {
  const [entries, setEntries] = useState(null);
  useEffect(() => {
    setEntries(null);
    return api.subscribeEntries(start, end, setEntries, onError);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, end]);
  return entries;
}

/** Current time, re-rendering every `ms` while `active`. */
export function useNow(active, ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [active, ms]);
  return now;
}

/** Today's local date; rolls over at midnight. */
export function useToday() {
  const [today, setToday] = useState(todayStr());
  useEffect(() => {
    const id = setInterval(() => setToday(todayStr()), 30_000);
    const onVis = () => setToday(todayStr());
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', onVis); };
  }, []);
  return today;
}
