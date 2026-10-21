import { initializeApp, getApps, getApp } from "firebase/app";
import {
  initializeAuth,
  getAuth,
  indexedDBLocalPersistence,
  browserLocalPersistence,
} from "firebase/auth";
import { getFirestore, initializeFirestore, persistentLocalCache } from "firebase/firestore";

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

// Track whether this module is initializing a fresh app so we know whether
// initializeAuth (first call) or getAuth (already initialized) is needed.
const isNewApp = getApps().length === 0;
const app = isNewApp ? initializeApp(firebaseConfig) : getApp();

// initializeAuth without a popupRedirectResolver prevents Firebase from eagerly
// creating its cross-origin iframe (document.body.appendChild) at module load time,
// which throws in Firefox before DOMContentLoaded. The resolver is passed
// per-call in auth.ts instead.
const auth = isNewApp && typeof window !== "undefined"
  ? initializeAuth(app, {
      persistence: [indexedDBLocalPersistence, browserLocalPersistence],
    })
  : getAuth(app);

const db = typeof window !== "undefined"
  ? initializeFirestore(app, { localCache: persistentLocalCache() })
  : getFirestore(app);

export { app, auth, db };
