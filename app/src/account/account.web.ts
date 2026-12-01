// Web: Google sign-in with Firebase, and progress saved to Firestore
// (users/{uid}), so it follows the player between devices.
import { useSyncExternalStore } from 'react';
import { store } from '../state/store';
import { firebaseConfig } from './config';
import type { AccountState } from './types';

let state: AccountState = {
  available: !!firebaseConfig,
  why: firebaseConfig ? undefined : 'Sign-in is being set up. Your progress is saved in this browser for now.',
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

type Fb = {
  auth: import('firebase/auth').Auth;
  db: import('firebase/firestore').Firestore;
  authMod: typeof import('firebase/auth');
  fsMod: typeof import('firebase/firestore');
};
let fbPromise: Promise<Fb> | null = null;
function fb(): Promise<Fb> {
  if (!fbPromise)
    fbPromise = (async () => {
      const [{ initializeApp }, authMod, fsMod] = await Promise.all([import('firebase/app'), import('firebase/auth'), import('firebase/firestore')]);
      const app = initializeApp(firebaseConfig!);
      return { auth: authMod.getAuth(app), db: fsMod.getFirestore(app), authMod, fsMod };
    })();
  return fbPromise;
}

let stopSaving: (() => void) | null = null;

async function startSync(uid: string) {
  const { db, fsMod } = await fb();
  const ref = fsMod.doc(db, 'users', uid);
  set({ syncing: true, error: null });
  try {
    const snap = await fsMod.getDoc(ref);
    if (snap.exists()) store.mergeRemote(snap.data() as any);
    await save(uid);
  } catch (e: any) {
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
  const { db, fsMod } = await fb();
  const s = store.get();
  await fsMod.setDoc(fsMod.doc(db, 'users', uid), { putts: s.putts, lessonsDone: s.lessonsDone, drills: s.drills, updatedAt: Date.now() });
  set({ lastSync: Date.now(), error: null });
}

if (firebaseConfig) {
  fb().then(({ auth, authMod }) =>
    authMod.onAuthStateChanged(auth, (u) => {
      if (u) {
        set({ user: { uid: u.uid, name: u.displayName, email: u.email, photo: u.photoURL } });
        startSync(u.uid);
      } else {
        stopSaving?.();
        stopSaving = null;
        set({ user: null, lastSync: null });
      }
    }),
  );
}

export const account = {
  get: () => state,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  async signIn() {
    if (!firebaseConfig) return;
    const { auth, authMod } = await fb();
    try {
      await authMod.signInWithPopup(auth, new authMod.GoogleAuthProvider());
    } catch (e: any) {
      if (e?.code !== 'auth/popup-closed-by-user') set({ error: 'Google sign-in didn’t finish. Please try again.' });
    }
  },
  async signOut() {
    const { auth, authMod } = await fb();
    await authMod.signOut(auth);
  },
};

export function useAccount() {
  return useSyncExternalStore(account.subscribe, account.get);
}
