// Firestore security-rules tests. Run with: npm run test:rules
// (starts the Firestore emulator, runs this file, stops the emulator)
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, increment, query, setDoc, updateDoc, where, writeBatch, arrayUnion } from 'firebase/firestore';

let env;
const ALICE = 'alice';
const BOB = 'bob';

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-time-tracking',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
  });
});
afterAll(() => env?.cleanup());
beforeEach(() => env.clearFirestore());

const db = (uid) => (uid ? env.authenticatedContext(uid).firestore() : env.unauthenticatedContext().firestore());
const entryKey = (u, d = '2026-12-14', p = 'p1', t = 't1') => `${u}_${d}_${p}_${t}`;
const upsert = (u, seconds, note, key = entryKey(u)) =>
  setDoc(doc(db(u), 'daily_entries', key), {
    user_id: u, work_date: '2026-12-14', project_id: 'p1', task_type_id: 't1',
    total_seconds: increment(seconds), notes: arrayUnion(note), updated_at: new Date(),
  }, { merge: true });

describe('projects / task_types', () => {
  it('owner can create, list, update; others cannot', async () => {
    await assertSucceeds(setDoc(doc(db(ALICE), 'projects', 'p1'), { user_id: ALICE, name: 'A', is_active: true }));
    await assertSucceeds(getDocs(query(collection(db(ALICE), 'projects'), where('user_id', '==', ALICE))));
    await assertSucceeds(updateDoc(doc(db(ALICE), 'projects', 'p1'), { is_active: false }));
    await assertFails(getDocs(query(collection(db(BOB), 'projects'), where('user_id', '==', ALICE))));
    await assertFails(getDocs(collection(db(BOB), 'projects')));
    await assertFails(updateDoc(doc(db(BOB), 'projects', 'p1'), { name: 'hacked' }));
    await assertFails(updateDoc(doc(db(ALICE), 'projects', 'p1'), { user_id: BOB }));
    await assertFails(setDoc(doc(db(BOB), 'task_types', 't1'), { user_id: ALICE, name: 'x', is_active: true }));
    await assertFails(setDoc(doc(db(null), 'task_types', 't1'), { user_id: ALICE, name: 'x', is_active: true }));
  });
});

describe('active_timer', () => {
  it('only own doc', async () => {
    await assertSucceeds(getDoc(doc(db(ALICE), 'active_timer', ALICE))); // not existing yet
    await assertSucceeds(setDoc(doc(db(ALICE), 'active_timer', ALICE), { user_id: ALICE, is_running: true }));
    await assertFails(getDoc(doc(db(BOB), 'active_timer', ALICE)));
    await assertFails(deleteDoc(doc(db(BOB), 'active_timer', ALICE)));
    await assertSucceeds(deleteDoc(doc(db(ALICE), 'active_timer', ALICE)));
  });
});

describe('daily_entries', () => {
  it('upsert create + accumulate via merge', async () => {
    await assertSucceeds(upsert(ALICE, 60, 'a'));
    await assertSucceeds(upsert(ALICE, 30, 'b'));
    const snap = await getDoc(doc(db(ALICE), 'daily_entries', entryKey(ALICE)));
    if (snap.data().total_seconds !== 90) throw new Error('expected 90, got ' + snap.data().total_seconds);
  });
  it('batch: upsert + clear timer atomically', async () => {
    await setDoc(doc(db(ALICE), 'active_timer', ALICE), { user_id: ALICE, is_running: true });
    const a = db(ALICE);
    const b = writeBatch(a);
    b.set(doc(a, 'daily_entries', entryKey(ALICE)), { user_id: ALICE, work_date: '2026-12-14', project_id: 'p1', task_type_id: 't1', total_seconds: increment(5) }, { merge: true });
    b.delete(doc(a, 'active_timer', ALICE));
    await assertSucceeds(b.commit());
  });
  it('get of own missing key ok; other user key denied', async () => {
    await assertSucceeds(getDoc(doc(db(ALICE), 'daily_entries', entryKey(ALICE, '2026-01-01'))));
    await assertFails(getDoc(doc(db(BOB), 'daily_entries', entryKey(ALICE, '2026-01-01'))));
  });
  it('isolation and key integrity', async () => {
    await upsert(ALICE, 60, 'a');
    await assertSucceeds(getDocs(query(collection(db(ALICE), 'daily_entries'), where('user_id', '==', ALICE), where('work_date', '>=', '2026-12-01'), where('work_date', '<=', '2026-12-31'))));
    await assertFails(getDocs(query(collection(db(BOB), 'daily_entries'), where('user_id', '==', ALICE))));
    await assertFails(getDoc(doc(db(BOB), 'daily_entries', entryKey(ALICE))));
    await assertFails(upsert(BOB, 60, 'x', entryKey(ALICE))); // bob writing alice's key
    await assertFails(deleteDoc(doc(db(BOB), 'daily_entries', entryKey(ALICE))));
    // key must match fields
    await assertFails(setDoc(doc(db(ALICE), 'daily_entries', entryKey(ALICE, '2026-12-15')), { user_id: ALICE, work_date: '2026-12-14', project_id: 'p1', task_type_id: 't1', total_seconds: 1 }));
    // negative / non-int durations rejected
    await assertFails(updateDoc(doc(db(ALICE), 'daily_entries', entryKey(ALICE)), { total_seconds: -5 }));
    await assertFails(updateDoc(doc(db(ALICE), 'daily_entries', entryKey(ALICE)), { total_seconds: 1.5 }));
    await assertSucceeds(updateDoc(doc(db(ALICE), 'daily_entries', entryKey(ALICE)), { total_seconds: 120, notes: ['fixed'] }));
    await assertSucceeds(deleteDoc(doc(db(ALICE), 'daily_entries', entryKey(ALICE))));
  });
});
