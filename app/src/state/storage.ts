// Phones: a small key-value store backed by SQLite.
import Storage from 'expo-sqlite/kv-store';

export const storage = {
  get: (key: string) => Storage.getItemSync(key),
  set: (key: string, value: string) => Storage.setItemSync(key, value),
};
