// Putter Control: the types, the roll estimate, coaching words and the saved state.
// The stroke maths runs on the stick (firmware/src/putter.cpp); this side turns
// its numbers into advice, keeps the history and tunes the distance estimate.
import { useSyncExternalStore } from 'react';
import { frictionForStimp } from '../core';
import { storage } from '../state/storage';
import { store as appStore, type Speed } from '../state/store';

export type Hand = 'L' | 'R';
export type Phase = 'idle' | 'ready' | 'back' | 'through' | 'follow';
export type LivePkt = { type: 'live'; phase: Phase; theta: number; face: number; speed: number; ms: number; lean: number; lie: number };
export type ResultPkt = { type: 'result'; valid: boolean; left: boolean; n: number; tempo: number; backMs: number; downMs: number; face: number; path: number; speed: number; backM: number; thruM: number; lean: number };
export type TracePkt = { type: 'trace'; n: number; first: number; points: { theta: number; face: number }[] };
export type CalPkt = { type: 'cal'; stage: number; pct: number; lie: number; aim: number; quality: number; ok: boolean; hand: string; armed: boolean };
export type PuttPkt = LivePkt | ResultPkt | TracePkt | CalPkt;

export type Stroke = {
  at: number;
  n: number;
  tempo: number;
  backMs: number;
  downMs: number;
  face: number; // degrees at impact, + = open
  path: number; // degrees, + = in to out
  speed: number; // head speed at impact, m/s
  backM: number;
  thruM: number;
  lean: number;
  rollM: number; // estimated roll when it was hit
  actualM?: number; // what the player said it rolled
  targetM?: number; // distance ladder target
  drill: Drill;
  demo: boolean;
  trace?: { theta: number; face: number }[];
};
export type Drill = 'free' | 'tempo' | 'face' | 'ladder' | 'lag';
/** Phone: the live picture and numbers on the phone. Stick: phone in the pocket, everything on the stick. */
export type View = 'phone' | 'stick';

export type PutterState = {
  hand: Hand | null;
  setupAt: number | null; // when the twirl + square set-up last finished
  lie: number | null;
  rp: number; // pivot to head, metres (from the backswing-to-a-tee step)
  rollK: number; // tunes the roll estimate from "it went ..." answers (1 = physics as is)
  tempoGoal: number;
  strokes: Stroke[];
  sessionStart: number;
  breaks?: number[]; // every time the player started a new session by hand
  view?: View;
  lagBest?: number; // best lag game score
};

const KEY = 'greenfeet.putter.v1';
const defaults: PutterState = { hand: null, setupAt: null, lie: null, rp: 1.15, rollK: 1, tempoGoal: 2, strokes: [], sessionStart: 0, breaks: [], view: 'phone' };

function read(): PutterState {
  try {
    const raw = storage.get(KEY);
    return raw ? { ...defaults, ...JSON.parse(raw) } : { ...defaults };
  } catch {
    return { ...defaults };
  }
}
let state = read();
const listeners = new Set<() => void>();
function write() {
  try {
    storage.set(KEY, JSON.stringify(state));
  } catch {
    /* keep working in memory */
  }
  listeners.forEach((f) => f());
}

export const putterStore = {
  get: () => state,
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
  set(patch: Partial<PutterState>) {
    state = { ...state, ...patch };
    write();
  },
  addStroke(s: Stroke) {
    state = { ...state, strokes: [...state.strokes, s].slice(-600) };
    write();
  },
  updateStroke(at: number, patch: Partial<Stroke>) {
    state = { ...state, strokes: state.strokes.map((s) => (s.at === at ? { ...s, ...patch } : s)) };
    write();
  },
  newSession() {
    const now = Date.now();
    state = { ...state, sessionStart: now, breaks: [...(state.breaks ?? []), now].slice(-200) };
    write();
  },
  /** Delete every putt in a session (one from allSessions). */
  deleteSession(id: number) {
    const gone = new Set(allSessions().find((x) => x.id === id)?.strokes.map((s) => s.at) ?? []);
    if (!gone.size) return;
    state = { ...state, strokes: state.strokes.filter((s) => !gone.has(s.at)) };
    write();
  },
};

export function usePutter() {
  return useSyncExternalStore(putterStore.subscribe, putterStore.get);
}

export function sessionStrokes(p: PutterState = state) {
  return p.strokes.filter((s) => s.at >= p.sessionStart);
}

/** The last session that has putts in it (a gap of 2 hours starts a new one). */
export function lastSession(p: PutterState = state) {
  const list = p.strokes;
  if (!list.length) return [];
  let i = list.length - 1;
  while (i > 0 && list[i].at - list[i - 1].at < 2 * 3600e3 && list[i - 1].at >= p.sessionStart) i--;
  return list[i].at >= p.sessionStart ? list.slice(i) : [];
}

export type Session = { id: number; strokes: Stroke[] };

/**
 * Every session, newest first. A new one starts after a 2 hour gap or wherever the
 * player pressed "Start a new session". Its id is the time of its first putt.
 */
export function allSessions(p: PutterState = state): Session[] {
  const breaks = [...(p.breaks ?? []), p.sessionStart].filter((b) => b > 0);
  const out: Session[] = [];
  let cur: Stroke[] = [];
  p.strokes.forEach((s, i) => {
    const prev = p.strokes[i - 1];
    if (prev && (s.at - prev.at >= 2 * 3600e3 || breaks.some((b) => b > prev.at && b <= s.at))) {
      out.push({ id: cur[0].at, strokes: cur });
      cur = [];
    }
    cur.push(s);
  });
  if (cur.length) out.push({ id: cur[0].at, strokes: cur });
  return out.reverse();
}

// ---- distance ----
const SMASH = 1.6; // ball speed / head speed for a putter hitting a ball at its sweet spot
const STIMP_FOR: Record<Speed, number> = { slow: 8, medium: 10, fast: 11.5, glassy: 13 };

export function greenStimp() {
  const st = appStore.get().settings;
  return st.stimp ?? STIMP_FOR[st.speed] ?? 10;
}

/** Roll (m) = k * head speed^2. The physics part: v_ball^2 / (2 * friction), the rest is learnt. */
export function rollCoef(p: PutterState = state) {
  const decel = frictionForStimp(greenStimp());
  return (p.rollK * SMASH * SMASH) / (2 * decel);
}
export function rollFor(speed: number, p: PutterState = state) {
  return rollCoef(p) * speed * speed;
}

/** "It went 3.8 m": nudge the estimate a third of the way toward what happened. */
export function learnRoll(stroke: Stroke, actualM: number) {
  if (!(stroke.speed > 0.2) || !(actualM > 0.2)) return;
  const predicted = rollFor(stroke.speed);
  const ratio = Math.min(1.6, Math.max(0.6, actualM / predicted));
  const k = state.rollK * Math.pow(ratio, 1 / 3);
  putterStore.set({ rollK: Math.min(2.5, Math.max(0.4, k)) });
}

// ---- lag putting game ----
export const LAG_PUTTS = 10;
export const LAG_MAX = 3 * LAG_PUTTS;

/** A new distance for the next lag putt, in metres (whole paces, 3 to 12), not the same as the last. */
export function lagTarget(prev?: number) {
  let t = prev ?? 0;
  while (t === prev || !t) t = 3 + Math.floor(Math.random() * 10);
  return t;
}

/** Points for a lag putt: 3 inside half a pace, 2 inside a pace, 1 inside two. */
export function lagPoints(rolledM: number, targetM: number): number {
  const err = Math.abs(rolledM - targetM);
  return err <= 0.5 ? 3 : err <= 1 ? 2 : err <= 2 ? 1 : 0;
}

// ---- coaching words ----
export type Grade = 'good' | 'warn' | 'bad';
export const gradeTempo = (t: number, goal = 2): Grade => (Math.abs(t - goal) <= 0.35 ? 'good' : Math.abs(t - goal) <= 0.8 ? 'warn' : 'bad');
export const gradeFace = (f: number): Grade => (Math.abs(f) <= 1 ? 'good' : Math.abs(f) <= 2.5 ? 'warn' : 'bad');
export const gradePath = (p: number): Grade => (Math.abs(p) <= 2 ? 'good' : Math.abs(p) <= 4 ? 'warn' : 'bad');

export const faceWord = (f: number) => (Math.abs(f) < 0.05 ? 'square' : f > 0 ? 'open' : 'shut');
export const pathWord = (p: number) => (Math.abs(p) < 0.05 ? 'straight' : p > 0 ? 'in to out' : 'out to in');

/** How far a face angle starts the ball off line over a distance (ball follows the face about 80%). */
export function startOffsetCm(face: number, distanceM: number) {
  return Math.tan((face * 0.8 * Math.PI) / 180) * distanceM * 100;
}

/** One plain sentence about a stroke. */
export function verdict(s: Stroke, goal = 2) {
  const t = gradeTempo(s.tempo, goal), f = gradeFace(s.face), p = gradePath(s.path);
  if (t === 'good' && f === 'good' && p === 'good') return 'Great stroke. Square, smooth, on line.';
  if (f !== 'good') return `${f === 'bad' ? 'Face well' : 'Face a touch'} ${faceWord(s.face)}${t === 'good' ? ', nice rhythm' : ''}.`;
  if (t !== 'good') return s.tempo > goal ? 'Square face. Through a bit quick: let it swing.' : 'Square face. Back a bit quick: slow the takeaway.';
  return `Square face. Path ${pathWord(s.path)} ${Math.abs(s.path).toFixed(1)}°.`;
}

/** Spot a pattern over a set of strokes (used for the session headline). */
export function sessionInsight(list: Stroke[], goal = 2) {
  if (list.length < 3) return { title: 'Hit a few more putts', text: 'After three or more, you’ll see patterns here.' };
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const sd = (a: number[]) => Math.sqrt(mean(a.map((x) => (x - mean(a)) ** 2)));
  const tempos = list.map((s) => s.tempo), faces = list.map((s) => s.face);
  const square = list.filter((s) => Math.abs(s.face) <= 1).length / list.length;
  const longOnes = list.filter((s) => s.backM >= 0.25), shortOnes = list.filter((s) => s.backM < 0.25);
  const tempoOk = Math.abs(mean(tempos) - goal) < 0.35 && sd(tempos) < 0.25;
  if (longOnes.length >= 2 && shortOnes.length >= 2) {
    const diff = mean(longOnes.map((s) => s.face)) - mean(shortOnes.map((s) => s.face));
    if (diff > 0.8) return { title: `${tempoOk ? 'Tempo is locked in. ' : ''}Your face opens on longer putts.`, text: 'Try the Square face drill from 6 m next time.' };
    if (diff < -0.8) return { title: `${tempoOk ? 'Tempo is locked in. ' : ''}Your face shuts on longer putts.`, text: 'Try the Square face drill from 6 m next time.' };
  }
  if (square >= 0.8 && tempoOk) return { title: 'Square and smooth. A really solid session.', text: 'Move to the distance ladder to work on pace.' };
  if (mean(faces) > 0.8) return { title: 'The face tends to arrive open.', text: 'Feel the toe release a little through the ball.' };
  if (mean(faces) < -0.8) return { title: 'The face tends to arrive shut.', text: 'Keep the hands quiet; let the shoulders rock.' };
  if (sd(tempos) >= 0.3) return { title: 'Your rhythm varies from putt to putt.', text: 'Try the Tempo trainer: the stick beeps the beat.' };
  return { title: tempoOk ? 'Tempo is locked in.' : `Tempo averages ${mean(tempos).toFixed(1)} to 1.`, text: `${Math.round(square * 100)}% of faces were within 1° of square.` };
}

export function stats(list: Stroke[]) {
  const n = list.length;
  const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const sd = (a: number[]) => Math.sqrt(mean(a.map((x) => (x - mean(a)) ** 2)));
  const withActual = list.filter((s) => s.actualM);
  const distErr = withActual.length ? mean(withActual.map((s) => Math.abs((s.rollM - s.actualM!) / s.actualM!))) : null;
  return {
    n,
    tempo: mean(list.map((s) => s.tempo)),
    tempoSd: sd(list.map((s) => s.tempo)),
    faceSd: Math.sqrt(mean(list.map((s) => s.face * s.face))),
    face: mean(list.map((s) => s.face)),
    path: mean(list.map((s) => s.path)),
    square: list.filter((s) => Math.abs(s.face) <= 1).length,
    distErr,
  };
}
