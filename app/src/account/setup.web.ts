// Web: Firebase Auth keeps the session in the browser; Google uses a pop-up.
import type { FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, type Auth } from 'firebase/auth';

export function makeAuth(app: FirebaseApp): Auth {
  return getAuth(app);
}

/** Google sign-in, or null where this platform doesn't have it yet. */
export const googleSignIn: null | ((auth: Auth) => Promise<unknown>) = (auth) => signInWithPopup(auth, new GoogleAuthProvider());
