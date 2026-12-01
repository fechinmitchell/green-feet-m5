export type User = { uid: string; name: string | null; email: string | null; photo: string | null };
export type AccountState = { available: boolean; google: boolean; why?: string; user: User | null; syncing: boolean; lastSync: number | null; error: string | null };
