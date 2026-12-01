// Everything is saved on the phone (no signal needed on the practice green).
import { useSyncExternalStore } from 'react';
import { storage } from './storage';
import type { Calibration, Side } from '../core';

const KEY = 'greenfeet.app.v1';

export type Speed = 'slow' | 'medium' | 'fast' | 'glassy';
export type Outcome = 'holed' | 'high' | 'low' | 'short' | 'long' | 'skipped';

export type Putt = {
  at: number;
  distanceM: number;
  speed: Speed;
  guess: { band: string; breaks: string } | null;
  readings: { cross: number; along: number }[];
  aim: { cross: number; along: number; cups?: number; balls?: number; breaks: string } | null;
  outcome: Outcome | null;
  demo: boolean;
  source?: 'sticks' | 'feel';
};

export type DrillResult = { at: number; score: number; total: number; passed: boolean };

export type State = {
  settings: {
    practiceOk: boolean;
    path: 'read' | 'learn' | null; // first-launch choice
    speed: Speed;
    guessFirst: boolean;
    holeWeight: number;
    breakScale: number;
    putterM: number;
    units: 'cups' | 'cm';
    speak: boolean;
    session: 'green' | 'round';
    onboarded: boolean;
    distUnit: 'm' | 'ft';
    hideSignIn: boolean; // the player dismissed the sign-in nudge on Home
    stimp: number | null; // a Stimp reading, if the player knows it; otherwise `speed` is used
  };
  calibration: Partial<Record<Side, Calibration>>;
  putts: Putt[];
  lessonsDone: Record<string, number>; // lesson id -> when
  drills: Record<string, DrillResult[]>; // module id -> results
};

const defaults: State = {
  settings: {
    practiceOk: false,
    path: null,
    speed: 'medium',
    guessFirst: false,
    holeWeight: 2 / 3,
    breakScale: 1,
    putterM: 0.86,
    units: 'cups',
    speak: true,
    session: 'green',
    onboarded: false,
    distUnit: 'm',
    hideSignIn: false,
    stimp: null,
  },
  calibration: {},
  putts: [],
  lessonsDone: {},
  drills: {},
};

function read(): State {
  try {
    const raw = storage.get(KEY);
    if (!raw) return structuredClone(defaults);
    const data = JSON.parse(raw);
    return { ...structuredClone(defaults), ...data, settings: { ...defaults.settings, ...data.settings } };
  } catch {
    return structuredClone(defaults);
  }
}

let state: State = read();
const listeners = new Set<() => void>();

function write() {
  try {
    storage.set(KEY, JSON.stringify(state));
  } catch {
    /* keep working in memory */
  }
  listeners.forEach((fn) => fn());
}

export const store = {
  get: () => state,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  setSettings(patch: Partial<State['settings']>) {
    state = { ...state, settings: { ...state.settings, ...patch } };
    write();
  },
  setCalibration(cal: State['calibration']) {
    state = { ...state, calibration: cal };
    write();
  },
  addPutt(putt: Putt) {
    state = { ...state, putts: [...state.putts, putt].slice(-500) };
    write();
  },
  lessonDone(id: string) {
    state = { ...state, lessonsDone: { ...state.lessonsDone, [id]: Date.now() } };
    write();
  },
  addDrill(moduleId: string, r: DrillResult) {
    state = { ...state, drills: { ...state.drills, [moduleId]: [...(state.drills[moduleId] || []), r].slice(-20) } };
    write();
  },
  /** Fold in progress saved to the player's account (from another device). */
  mergeRemote(remote: Partial<Pick<State, 'putts' | 'lessonsDone' | 'drills'>>) {
    const byAt = new Map<number, Putt>();
    for (const p of [...(remote.putts || []), ...state.putts]) byAt.set(p.at, p);
    const putts = [...byAt.values()].sort((a, b) => a.at - b.at).slice(-500);
    const drills: State['drills'] = { ...state.drills };
    for (const [k, list] of Object.entries(remote.drills || {})) {
      const seen = new Set((drills[k] || []).map((r) => r.at));
      drills[k] = [...(drills[k] || []), ...list.filter((r) => !seen.has(r.at))].sort((a, b) => a.at - b.at).slice(-20);
    }
    state = { ...state, putts, lessonsDone: { ...(remote.lessonsDone || {}), ...state.lessonsDone }, drills };
    write();
  },
  clearHistory() {
    state = { ...state, putts: [], lessonsDone: {}, drills: {} };
    write();
  },
};

export function useStore(): State {
  return useSyncExternalStore(store.subscribe, store.get);
}
