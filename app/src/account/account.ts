// Accounts: sign in with Google (web) or email (everywhere), and keep
// progress in Firestore at users/{uid} so it follows the player between
// devices. Without an account everything still works and stays on the device.
import { useSyncExternalStore } from 'react';
import { initializeApp } from 'firebase/app';
import * as A from 'firebase/auth';
import { deleteDoc, doc, getDoc, getFirestore, setDoc, type Firestore } from 'firebase/firestore';
import { store } from '../state/store';
import { firebaseConfig } from './config';
import { googleSignIn, makeAuth } from './setup';
import type { AccountState } from './types';

let state: AccountState = {
  available: !!firebaseConfig,
  google: !!googleSignIn,
  why: firebaseConfig ? undefined : 'Sign-in is being set up. Your progress is saved on this device for now.',
  user: null,
  syncing: false,
  lastSync: null,
  error: null,
};
const listeners = new Set<() => void>();
const set = (patch: Partial<AccountState>) => {
  state = { ...state, ...patch };
  listeners.forEach((f) => f());
};

let auth: A.Auth | null = null;
let db: Firestore | null = null;
let stopSaving: (() => void) | null = null;

if (firebaseConfig) {
  const app = initializeApp(firebaseConfig);
  auth = makeAuth(app);
  db = getFirestore(app);
  A.onAuthStateChanged(auth, (u) => {
    if (u) {
      set({ user: { uid: u.uid, name: u.displayName, email: u.email, photo: u.photoURL }, error: null });
      startSync(u.uid);
    } else {
      stopSaving?.();
      stopSaving = null;
      set({ user: null, lastSync: null });
    }
  });
}

async function startSync(uid: string) {
  set({ syncing: true });
  try {
    const snap = await getDoc(doc(db!, 'users', uid));
    if (snap.exists()) store.mergeRemote(snap.data() as any);
    await save(uid);
  } catch {
    set({ error: 'Couldn’t reach your saved progress. It will try again when you make changes.' });
  }
  set({ syncing: false });
  let timer: ReturnType<typeof setTimeout> | null = null;
  stopSaving?.();
  stopSaving = store.subscribe(() => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => save(uid).catch(() => set({ error: 'Saving to your account failed. Your progress is still saved here.' })), 2000);
  });
}

async function save(uid: string) {
  const s = store.get();
  await setDoc(doc(db!, 'users', uid), { putts: s.putts, lessonsDone: s.lessonsDone, drills: s.drills, updatedAt: Date.now() });
  set({ lastSync: Date.now(), error: null });
}

/** Plain-English messages for the errors people actually hit. */
function explain(e: any): string | null {
  switch (e?.code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return null;
    case 'auth/popup-blocked':
    case 'auth/operation-not-supported-in-this-environment':
    case 'auth/web-storage-unsupported':
      return 'This browser blocked the Google window. Use “Sign in with email” instead.';
    case 'auth/unauthorized-domain':
      return 'Sign-in isn’t switched on for this web address yet.';
    case 'auth/invalid-email':
      return 'That email address doesn’t look right.';
    case 'auth/missing-password':
    case 'auth/weak-password':
      return 'Use a password of at least 6 characters.';
    case 'auth/email-already-in-use':
      return 'There’s already an account with that email. Choose “I have an account” and sign in.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email or password is wrong. Check them, or reset your password.';
    case 'auth/too-many-requests':
      return 'Too many tries. Wait a minute and try again.';
    case 'auth/requires-recent-login':
      return 'For safety, sign out, sign in again, then delete your account.';
    case 'auth/network-request-failed':
      return 'No connection. Try again when you have signal.';
    default:
      return 'Sign-in didn’t work. Please try again.';
  }
}

async function attempt(fn: () => Promise<unknown>) {
  set({ error: null });
  try {
    await fn();
    return true;
  } catch (e) {
    const msg = explain(e);
    if (msg) set({ error: msg });
    return false;
  }
}

export const account = {
  get: () => state,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  signIn: () => (auth && googleSignIn ? attempt(() => googleSignIn!(auth!)) : Promise.resolve(false)),
  signInEmail: (email: string, password: string, create: boolean) =>
    auth ? attempt(() => (create ? A.createUserWithEmailAndPassword(auth!, email.trim(), password) : A.signInWithEmailAndPassword(auth!, email.trim(), password))) : Promise.resolve(false),
  async resetPassword(email: string) {
    if (!auth) return false;
    const ok = await attempt(() => A.sendPasswordResetEmail(auth!, email.trim()));
    if (ok) set({ error: `We sent a reset link to ${email.trim()}.` });
    return ok;
  },
  signOut: () => (auth ? A.signOut(auth) : Promise.resolve()),
  /** Delete the account and the progress saved with it (the stores require this). */
  async deleteAccount() {
    const u = auth?.currentUser;
    if (!u) return false;
    stopSaving?.();
    stopSaving = null;
    return attempt(async () => {
      await deleteDoc(doc(db!, 'users', u.uid));
      await A.deleteUser(u);
    });
  },
};

export function useAccount() {
  return useSyncExternalStore(account.subscribe, account.get);
}
