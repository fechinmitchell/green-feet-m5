// Phones: Google sign-in needs the store build (it uses the native Google
// sign-in SDK), so for now progress stays on the device.
import { useSyncExternalStore } from 'react';
import type { AccountState } from './types';

const state: AccountState = {
  available: false,
  why: 'Google sign-in arrives with the App Store and Play Store version. Your progress is saved on this phone.',
  user: null,
  syncing: false,
  lastSync: null,
  error: null,
};
export const account = {
  get: () => state,
  subscribe: (_fn: () => void) => () => {},
  async signIn() {},
  async signOut() {},
};
export function useAccount() {
  return useSyncExternalStore(account.subscribe, account.get);
}
