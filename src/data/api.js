import { isDemoMode } from '../firebase.js';
import { localApi } from './localApi.js';
import { firestoreApi } from './firestoreApi.js';

/** The active data backend: Firebase when configured, otherwise local demo. */
export const api = isDemoMode ? localApi : firestoreApi;
