// Cloud Firestore backend (spec §2, §3).
import {
  collection, doc, query, where, onSnapshot, addDoc, updateDoc, setDoc, deleteDoc,
  writeBatch, increment, arrayUnion, serverTimestamp,
} from 'firebase/firestore';
import { signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth';
import { auth, db } from '../firebase.js';

const uid = () => auth.currentUser?.uid;

/** Deterministic composite key (spec §3). */
export const entryId = (userId, workDate, projectId, taskTypeId) =>
  `${userId}_${workDate}_${projectId}_${taskTypeId}`;

const snapList = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

/**
 * Daily upsert (spec §3). Instead of a read-then-write transaction we use
 * Firestore's atomic server-side operators (increment / arrayUnion) inside a
 * batched write. This gives the same guarantees (no duplicate rows, no lost
 * updates under concurrent writes from two devices) AND keeps working while
 * offline - transactions require a live connection, batches are queued.
 * Note: arrayUnion skips a note that already exists anywhere in that day's
 * list (the spec only checked the latest note); this keeps notes distinct.
 */
function addUpsert(batch, userId, workDate, projectId, taskTypeId, addedSeconds, notes) {
  const clean = notes.map((n) => (n || '').trim()).filter(Boolean);
  if (!(addedSeconds > 0) && !clean.length) return;
  const ref = doc(db, 'daily_entries', entryId(userId, workDate, projectId, taskTypeId));
  const data = {
    user_id: userId,
    work_date: workDate,
    project_id: projectId,
    task_type_id: taskTypeId,
    total_seconds: increment(Math.max(0, Math.round(addedSeconds || 0))),
    updated_at: serverTimestamp(),
  };
  if (clean.length) data.notes = arrayUnion(...clean);
  batch.set(ref, data, { merge: true });
}

function subscribeList(name, cb, onError) {
  const q = query(collection(db, name), where('user_id', '==', uid()));
  return onSnapshot(q, (s) => cb(snapList(s)), onError);
}

export const firestoreApi = {
  // ---- auth ----
  onAuth: (cb) => onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, email: u.email } : null)),
  signIn: (email, password) => signInWithEmailAndPassword(auth, email, password),
  signOut: () => signOut(auth),

  // ---- projects / task types ----
  subscribeProjects: (cb, onError) => subscribeList('projects', cb, onError),
  subscribeTaskTypes: (cb, onError) => subscribeList('task_types', cb, onError),
  addProject: (name) =>
    addDoc(collection(db, 'projects'), { user_id: uid(), name, is_active: true, created_at: serverTimestamp() }),
  addTaskType: (name) =>
    addDoc(collection(db, 'task_types'), { user_id: uid(), name, is_active: true, created_at: serverTimestamp() }),
  updateProject: (id, patch) => updateDoc(doc(db, 'projects', id), patch),
  updateTaskType: (id, patch) => updateDoc(doc(db, 'task_types', id), patch),

  // ---- active timer (single doc per user, id = user_id) ----
  subscribeTimer: (cb, onError) =>
    onSnapshot(doc(db, 'active_timer', uid()), (s) => {
      const d = s.exists() ? s.data() : null;
      cb(d && d.is_running ? { ...d, start_ms: d.start_timestamp?.toMillis?.() ?? d.start_ms } : null);
    }, onError),
  startTimer: ({ project_id, task_type_id, note }) => {
    const now = Date.now();
    return setDoc(doc(db, 'active_timer', uid()), {
      user_id: uid(),
      project_id,
      task_type_id,
      note: note || '',
      // Client clock is used on purpose: elapsed = Date.now() - start on
      // whatever device displays it, and a client value is available offline.
      start_timestamp: new Date(now),
      start_ms: now,
      is_running: true,
    });
  },
  updateTimer: (patch) => updateDoc(doc(db, 'active_timer', uid()), patch),
  /** Stop: write all day segments and clear the timer in ONE atomic batch. */
  stopTimer: async (timer, segments) => {
    const userId = uid();
    const batch = writeBatch(db);
    segments.forEach((s) =>
      addUpsert(batch, userId, s.date, timer.project_id, timer.task_type_id, s.seconds, [timer.note]),
    );
    batch.delete(doc(db, 'active_timer', userId));
    await batch.commit();
  },
  discardTimer: () => deleteDoc(doc(db, 'active_timer', uid())),

  // ---- daily entries ----
  subscribeEntries: (startDate, endDate, cb, onError) => {
    const q = query(
      collection(db, 'daily_entries'),
      where('user_id', '==', uid()),
      where('work_date', '>=', startDate),
      where('work_date', '<=', endDate),
    );
    return onSnapshot(q, (s) => cb(snapList(s)), onError);
  },
  /** segments: [{date, projectId, taskTypeId, seconds, note}] */
  addTime: async (segments) => {
    const userId = uid();
    const batch = writeBatch(db);
    segments.forEach((s) => addUpsert(batch, userId, s.date, s.projectId, s.taskTypeId, s.seconds, [s.note]));
    await batch.commit();
  },
  /**
   * Edit a consolidated entry. If date/project/task changed, the record is
   * moved to its new composite key and merged with any record already there.
   */
  updateEntry: async (entry, { work_date, project_id, task_type_id, total_seconds, notes }) => {
    const userId = uid();
    const cleanNotes = notes.map((n) => n.trim()).filter(Boolean);
    const newId = entryId(userId, work_date, project_id, task_type_id);
    if (newId === entry.id) {
      await updateDoc(doc(db, 'daily_entries', entry.id), {
        total_seconds: Math.max(0, Math.round(total_seconds)),
        notes: cleanNotes,
        updated_at: serverTimestamp(),
      });
      return;
    }
    const batch = writeBatch(db);
    batch.delete(doc(db, 'daily_entries', entry.id));
    addUpsert(batch, userId, work_date, project_id, task_type_id, total_seconds, cleanNotes);
    await batch.commit();
  },
  deleteEntry: (id) => deleteDoc(doc(db, 'daily_entries', id)),
};
