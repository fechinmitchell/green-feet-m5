// Phones: Firebase Auth keeps the session in AsyncStorage, so people stay
// signed in between launches. Email sign-in works now; Google sign-in in the
// phone apps needs the store build's Google client IDs (see app/STORES.md).
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { FirebaseApp } from 'firebase/app';
import { getAuth, initializeAuth, type Auth } from 'firebase/auth';

export function makeAuth(app: FirebaseApp): Auth {
  // The React Native build of firebase/auth has getReactNativePersistence;
  // the web typings don't list it.
  const { getReactNativePersistence } = require('firebase/auth') as any;
  try {
    return initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch {
    return getAuth(app); // already initialised (fast refresh)
  }
}

export const googleSignIn: null | ((auth: Auth) => Promise<unknown>) = null;
