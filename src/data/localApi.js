// Local demo backend (browser localStorage). Used automatically when no
// Firebase configuration is present, so the app can be tried instantly.
// Same semantics as the Firestore backend; data stays on this device only.

const KEY = 'tt_demo_db_v1';
const listeners = new Set();
const DEMO_USER = { uid: 'demo-user', email: 'demo@local' };

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return {
    user: null,
    projects: [{ id: 'p1', user_id: DEMO_USER.uid, name: 'פרויקט לדוגמה', is_active: true, created_at: Date.now() }],
    task_types: ['פיתוח', 'בדיקות QA', 'אפיון', 'פגישות'].map((name, i) => ({
      id: `t${i + 1}`, user_id: DEMO_USER.uid, name, is_active: true, created_at: Date.now(),
    })),
    active_timer: null,
    daily_entries: {},
  };
}

let state = load();
function commit() {
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((fn) => fn());
}
// Sync between tabs of the same browser.
window.addEventListener('storage', (e) => {
  if (e.key === KEY) {
    state = load();
    listeners.forEach((fn) => fn());
  }
});
function watch(fn) {
  const run = () => fn();
  listeners.add(run);
  queueMicrotask(run);
  return () => listeners.delete(run);
}
const uid = () => DEMO_USER.uid;
const newId = () => Math.random().toString(36).slice(2, 12);
export const entryId = (userId, d, p, t) => `${userId}_${d}_${p}_${t}`;

function upsert(workDate, projectId, taskTypeId, seconds, notes) {
  const id = entryId(uid(), workDate, projectId, taskTypeId);
  const cur = state.daily_entries[id] || {
    id, user_id: uid(), work_date: workDate, project_id: projectId, task_type_id: taskTypeId, total_seconds: 0, notes: [],
  };
  cur.total_seconds += Math.max(0, Math.round(seconds));
  for (const n of notes.map((x) => (x || '').trim()).filter(Boolean)) {
    if (!cur.notes.includes(n)) cur.notes.push(n);
  }
  cur.updated_at = Date.now();
  state.daily_entries[id] = cur;
}

const clone = (x) => JSON.parse(JSON.stringify(x));

export const localApi = {
  onAuth: (cb) => watch(() => cb(state.user)),
  signIn: async (email, password) => {
    if (!email || !password) throw { code: 'auth/invalid-credential' };
    state.user = { ...DEMO_USER, email };
    commit();
  },
  signOut: async () => {
    state.user = null;
    commit();
  },

  subscribeProjects: (cb) => watch(() => cb(clone(state.projects))),
  subscribeTaskTypes: (cb) => watch(() => cb(clone(state.task_types))),
  addProject: async (name) => {
    state.projects.push({ id: newId(), user_id: uid(), name, is_active: true, created_at: Date.now() });
    commit();
  },
  addTaskType: async (name) => {
    state.task_types.push({ id: newId(), user_id: uid(), name, is_active: true, created_at: Date.now() });
    commit();
  },
  updateProject: async (id, patch) => {
    Object.assign(state.projects.find((p) => p.id === id), patch);
    commit();
  },
  updateTaskType: async (id, patch) => {
    Object.assign(state.task_types.find((p) => p.id === id), patch);
    commit();
  },

  subscribeTimer: (cb) => watch(() => cb(state.active_timer ? clone(state.active_timer) : null)),
  startTimer: async ({ project_id, task_type_id, note }) => {
    state.active_timer = { user_id: uid(), project_id, task_type_id, note: note || '', start_ms: Date.now(), is_running: true };
    commit();
  },
  updateTimer: async (patch) => {
    if (state.active_timer) Object.assign(state.active_timer, patch);
    commit();
  },
  stopTimer: async (timer, segments) => {
    segments.forEach((s) => upsert(s.date, timer.project_id, timer.task_type_id, s.seconds, [timer.note]));
    state.active_timer = null;
    commit();
  },
  discardTimer: async () => {
    state.active_timer = null;
    commit();
  },

  subscribeEntries: (start, end, cb) =>
    watch(() => cb(clone(Object.values(state.daily_entries).filter((e) => e.work_date >= start && e.work_date <= end)))),
  addTime: async (segments) => {
    segments.forEach((s) => upsert(s.date, s.projectId, s.taskTypeId, s.seconds, [s.note]));
    commit();
  },
  updateEntry: async (entry, { work_date, project_id, task_type_id, total_seconds, notes }) => {
    const id = entryId(uid(), work_date, project_id, task_type_id);
    const clean = notes.map((n) => n.trim()).filter(Boolean);
    if (id === entry.id) {
      Object.assign(state.daily_entries[id], { total_seconds: Math.max(0, Math.round(total_seconds)), notes: clean, updated_at: Date.now() });
    } else {
      delete state.daily_entries[entry.id];
      upsert(work_date, project_id, task_type_id, total_seconds, clean);
    }
    commit();
  },
  deleteEntry: async (id) => {
    delete state.daily_entries[id];
    commit();
  },
};
