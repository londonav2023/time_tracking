import { initializeApp } from 'firebase/app';
import { getAuth, setPersistence, browserLocalPersistence, connectAuthEmulator } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator } from 'firebase/firestore';

import { firebaseConfig } from './firebaseConfig.js';

const env = import.meta.env;
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY || firebaseConfig.apiKey,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN || firebaseConfig.authDomain,
  projectId: env.VITE_FIREBASE_PROJECT_ID || firebaseConfig.projectId,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || firebaseConfig.storageBucket,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || firebaseConfig.messagingSenderId,
  appId: env.VITE_FIREBASE_APP_ID || firebaseConfig.appId,
};

/** True when forced (VITE_DEMO=true) or no config -> local demo mode. */
export const isDemoMode = env.VITE_DEMO === 'true' || !config.apiKey || !config.projectId;

export let app = null;
export let auth = null;
export let db = null;

if (!isDemoMode) {
  app = initializeApp(config);
  auth = getAuth(app);
  // Persistence: LOCAL - stay signed in on trusted devices (spec §4.1).
  setPersistence(auth, browserLocalPersistence);
  // Offline persistence + multi-tab support (spec §1).
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  // Local development against the Firebase emulators (npm run emulators).
  if (import.meta.env.VITE_USE_EMULATORS === 'true') {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
  }
}
